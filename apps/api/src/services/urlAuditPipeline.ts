/**
 * Shared URL-audit pipeline for /api/analyze-url and /api/audit-url.
 *
 * Both routes fetch a remote document, sniff its type, derive a filename,
 * and hash it before doing anything route-specific. This function is that
 * common prefix: validated URL in, SSRF-hardened fetch, format detection,
 * filename derivation, and a content hash out. It intentionally stops
 * BEFORE calling analyzeDocument()/analyzeDocument-adjacent persistence:
 * audit-url.ts's hash-dedup cache must be able to short-circuit WITHOUT
 * ever running analysis on a cache hit, so analyzeDocument, recordAudit,
 * and any DB persistence stay in each route, which also keeps this
 * function decoupled from the two routes' differing privileged/response
 * shapes.
 *
 * Security notes (see safeFetch.ts / urlPolicy.ts for the full rationale):
 * - `validateUrl` (validateUrlForFetch, or validateUrlPublic for a
 *   privileged caller) is re-checked by safeFetch on every redirect hop —
 *   scheme, SSRF/private-IP block, and (unless privileged) the hostname
 *   allowlist.
 * - Size cap on fetched content matches the direct-upload cap
 *   (ANALYSIS.MAX_FILE_SIZE_MB via MAX_PDF_BYTES), enforced during
 *   streaming so an oversized body never fully buffers.
 * - Content-type detection uses detectFileType(), which sniffs the
 *   fetched bytes against all four supported formats (PDF, Word .docx,
 *   PowerPoint .pptx, Excel .xlsx) — not a hardcoded %PDF- magic-byte
 *   check.
 */
import type { Response } from "express";
import { detectFileType, detectLegacyFormat, type DetectedFileType } from "./analyzer.js";
import { unsupportedFormatMessage } from "@file-audit/shared";
import { sha256Hex, recordRejectedUpload, recordAuditFailure } from "./auditLog.js";
import { safeFetch, SafeFetchError } from "./safeFetch.js";
import type { SlotCaller } from "@file-audit/analyzer";
import { holdDocument } from "./heldDocuments.js";
import { setBusyRetryAfter } from "./busy.js";
import { UPLOAD_BUSY_BODY } from "./uploadSlots.js";
import {
  MAX_PDF_BYTES,
  FETCH_TIMEOUT_MS,
  sendSafeFetchError,
  validateUrlForFetch,
  validateUrlPublic,
} from "./urlPolicy.js";

export interface RunUrlAuditInput {
  /** Already validated as a non-empty string by the caller. */
  url: string;
  /** Whether the caller presented a valid API_PRIVILEGED_TOKEN. */
  privileged: boolean;
  /** Whose memory budget the document counts in (services/heldDocuments.ts). */
  caller: SlotCaller;
  /**
   * Which route is calling (v1.88.0). A fetch that fails is recorded as
   * `<eventType>-failed` / fetch-failed here — this is the only place fetch
   * errors are caught, so the routes' own catch blocks never see them.
   */
  eventType: "analyze-url" | "audit-url";
  /**
   * Used to write the HTTP response directly on every early-exit failure
   * path (400/502/422, or whatever sendSafeFetchError maps a
   * SafeFetchError to) — mirrors the sendSafeFetchError(res, err) pattern
   * already used elsewhere, so failures look exactly like they did when
   * this logic was inlined in each route.
   */
  res: Response;
}

export type UrlAuditOutcome =
  | { ok: false }
  | {
      ok: true;
      buf: Buffer;
      filename: string;
      fileType: DetectedFileType;
      contentHash: string;
      /** Gives the document's bytes back to the budget. The route calls it in
       *  a `finally`, once the analysis has ended. Safe to call twice. */
      release: () => void;
    };

/**
 * Fetch → detect → derive filename → hash. Returns `{ ok: false }` after
 * already writing the appropriate error response to `res` when the URL
 * can't be fetched or the fetched content isn't a supported document type;
 * callers should just `return` in that case. Any exception this function
 * doesn't handle itself (e.g. a non-SafeFetchError thrown by safeFetch)
 * propagates to the caller's own try/catch, unchanged from today.
 */
export async function runUrlAudit(input: RunUrlAuditInput): Promise<UrlAuditOutcome> {
  // A fetched document is in memory exactly as an uploaded one is, and was
  // not counted (2026-12-21): one address could have as many 25 MB fetches
  // under way as its request limit allowed. Its full possible size is taken
  // from the budget before the fetch, and cut to the real size after it. The
  // service token takes only the real size, so that a fleet run fetching
  // several files does not use up the room visitors' uploads need.
  let release = holdDocument(input.caller, input.caller.uncapped ? 0 : MAX_PDF_BYTES);
  const busy = (): UrlAuditOutcome => {
    setBusyRetryAfter(input.res);
    input.res.status(503).json(UPLOAD_BUSY_BODY);
    return { ok: false };
  };
  if (!release) return busy();
  let kept = false;
  try {
    const found = await fetchAndIdentify(input);
    if (!found.ok) return found;
    release();
    release = holdDocument(input.caller, found.buf.length);
    if (!release) return busy();
    kept = true;
    return { ...found, release };
  } finally {
    if (!kept) release?.();
  }
}

type Identified = { ok: false } | Omit<Extract<UrlAuditOutcome, { ok: true }>, "release">;

async function fetchAndIdentify(input: RunUrlAuditInput): Promise<Identified> {
  const { url, privileged, res, eventType } = input;

  // SSRF-hardened fetch. safeFetch handles:
  //   - URL allowlist (re-checked on every redirect hop)
  //   - DNS resolution + private-IP rejection on every hop
  //   - Manual redirect handling (max 3 hops, no fetch-internal
  //     blind follow)
  //   - Size cap enforced during streaming (no oversized buffer)
  //   - Timeout
  // SafeFetchError carries a structured code that maps to the right
  // HTTP status via sendSafeFetchError.
  //   - Overall deadline (URL_FETCH.TOTAL_TIMEOUT_MS) — FETCH_TIMEOUT_MS is
  //     only the per-hop idle timeout
  //   - Abort when the client that asked has disconnected
  const abort = new AbortController();
  const onClose = (): void => {
    // 'close' before the response was written = the connection dropped.
    if (!res.writableEnded) abort.abort();
  };
  if (typeof res.on === "function") res.on("close", onClose);
  let fetched;
  try {
    fetched = await safeFetch(url, {
      timeoutMs: FETCH_TIMEOUT_MS,
      maxBytes: MAX_PDF_BYTES,
      validateUrl: privileged ? validateUrlPublic : validateUrlForFetch,
      signal: abort.signal,
    });
  } catch (err) {
    if (err instanceof SafeFetchError && err.code === "aborted") {
      // Not a failed audit of the document — the caller left. Record nothing.
      sendSafeFetchError(res, err);
      return { ok: false };
    }
    if (err instanceof SafeFetchError) {
      recordAuditFailure({ eventType, privileged, filename: url, reason: "fetch-failed" });
      sendSafeFetchError(res, err);
      return { ok: false };
    }
    throw err;
  } finally {
    if (typeof res.off === "function") res.off("close", onClose);
  }

  if (!fetched.ok) {
    recordAuditFailure({ eventType, privileged, filename: url, reason: "fetch-failed" });
    // The status NUMBER only. The reason phrase beside it is text the remote
    // host chose, and since v1.180.0 that host can be anyone's (red-team
    // review 2026-11-25): it was being relayed to the caller verbatim.
    res.status(502).json({
      error: `fetch returned ${Number(fetched.status) || 0}`,
    });
    return { ok: false };
  }

  const buf = fetched.buffer;

  // Detect PDF vs DOCX vs PPTX vs XLSX from the fetched content (not the URL extension).
  const fileType = await detectFileType(buf);
  if (!fileType) {
    // Inventory sweeps are where legacy formats show up in bulk — a whole
    // agency's back catalogue of .doc can otherwise come back as a wall of
    // identical generic failures with no indication that one action fixes
    // all of them.
    // Counted like an upload refusal so inventory sweeps show up in the
    // rejection figures — that is where legacy formats arrive in bulk.
    recordRejectedUpload({
      filename: new URL(fetched.finalUrl).pathname.split("/").pop()?.slice(0, 200) || "remote",
      privileged,
    });

    const legacy = detectLegacyFormat(buf);
    if (legacy) {
      res.status(422).json({
        error: "The fetched file is a legacy format that cannot be audited.",
        details: unsupportedFormatMessage(legacy),
        code: "UNSUPPORTED_TYPE",
      });
      return { ok: false };
    }
    res.status(422).json({
      error: "Fetched content is not a supported document.",
      details:
        "The URL must point directly at a PDF, Word (.docx), PowerPoint (.pptx), or Excel (.xlsx) file — the fetched content matches none of these formats.",
      code: "UNSUPPORTED_TYPE",
    });
    return { ok: false };
  }

  // Derive a safe filename from the final URL's path (after any followed
  // redirects). safeFetch returns finalUrl so we use the redirect target's
  // filename rather than the original.
  const finalPath = new URL(fetched.finalUrl).pathname;
  const rawName = finalPath.split("/").pop() ?? `remote.${fileType}`;
  const filename = rawName.slice(0, 200) || `remote.${fileType}`;

  const contentHash = sha256Hex(buf);

  return { ok: true, buf, filename, fileType, contentHash };
}
