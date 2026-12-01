import crypto from "node:crypto";
import path from "node:path";
import db from "../db/sqlite.js";
import { FILENAME, STATUS } from "#config";
import { AUDIT_FAILURE_REASONS, type AuditFailureReason } from "./auditFailure.js";

/**
 * Shared writer for the audit_log table.
 *
 * audit_log is the canonical "this content has been audited" record.
 * Every audit path (browser upload, URL submit, fleet bulk, audit-url
 * persist) calls this so a single SQL query against (content_hash,
 * created_at) can answer "has this PDF been audited recently?" — used
 * by /api/remediate to gate remediation behind a prior audit.
 *
 * The function is best-effort. A logging failure must not block the
 * audit response that produced the event. The caller decides whether
 * to surface a warning if the row didn't write.
 */

export interface RecordAuditInput {
  filename: string;
  score: number | null;
  grade: string | null;
  contentHash?: string | null;
  /** Event type label. Default: 'analyze'. */
  eventType?: string;
  /**
   * Which rate-limit tier the request came through: true = privileged
   * (API_PRIVILEGED_TOKEN), false = public. REQUIRED, not defaulted, so a new
   * call site cannot silently mis-record the tier by forgetting it — the same
   * enforce-at-the-writer reasoning as the filename clamp below. It records a
   * property of the shared service token, never identity.
   */
  privileged: boolean;
}

export function sha256Hex(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

const insertStmt = db.prepare(
  `INSERT INTO audit_log
     (event_type, filename, score, grade, content_hash, privileged, reason)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
);

type AuditRow = [
  string,
  string,
  number | null,
  string | null,
  string | null,
  number,
  string | null,
];

/**
 * Records the database refused (locked past its timeout, disk full), kept in
 * MEMORY until it takes them: every completed check must be counted. /status
 * reports "audit_log" while any is waiting, or if any had to be dropped.
 * Lost if the process dies before then, and no more than PENDING_MAX are kept.
 */
const PENDING_MAX = 5_000;
const RETRY_MS = 5_000;
let pending: { row: AuditRow; at: number }[] = [];
let dropped = 0;
let retryTimer: NodeJS.Timeout | null = null;

const insertAtStmt = db.prepare(
  `INSERT INTO audit_log
     (event_type, filename, score, grade, content_hash, privileged, reason, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, datetime(?, 'unixepoch'))`,
);

export const pendingAuditWrites = (): number => pending.length + dropped;

/** Try every waiting record again. One that still fails keeps its place. */
export function retryPendingAudits(): void {
  pending = pending.filter(({ row, at }) => {
    try {
      insertAtStmt.run(...row, Math.floor(at / 1000));
      return false;
    } catch {
      return true;
    }
  });
  if (pending.length > 0) scheduleRetry();
}

function scheduleRetry(): void {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    retryPendingAudits();
  }, RETRY_MS);
  retryTimer.unref?.();
}

// A restart (pm2) is the common end of the process: one last try.
process.once("exit", () => {
  if (pending.length > 0) retryPendingAudits();
});

function writeRow(...row: AuditRow): void {
  try {
    insertStmt.run(...row);
  } catch (err) {
    if (pending.length < PENDING_MAX) pending.push({ row, at: Date.now() });
    else dropped += 1;
    scheduleRetry();
    throw err;
  }
}

/** Test seam. */
export function _resetPendingAudits(): void {
  pending = [];
  dropped = 0;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
}

/**
 * Hard length cap applied at the writer, not at the call sites.
 *
 * `filename` is attacker-controlled on every request — it comes from the
 * multipart Content-Disposition header — and is not bounded by anything
 * upstream. Clamping here means a new caller cannot reintroduce the gap by
 * forgetting, which is exactly how the rejection path acquired it (see
 * recordRejectedUpload).
 *
 * Length ONLY, no character filtering: audit-url-page deliberately stores a
 * URL in the filename column, and stripping `:` and `/` would mangle it.
 * Character sanitising belongs at the callers that know they hold a filename.
 */
const MAX_FILENAME_CHARS = 512;

function clamp(value: string | null | undefined, max: number): string | null {
  if (value === null || value === undefined) return null;
  return value.length > max ? value.slice(0, max) : value;
}

/**
 * Reduce an uploaded filename to the safe subset before storage: basename
 * only, length-capped, and restricted to FILENAME.ALLOWED_CHARS. Mirrors the
 * sanitiser routes/analyze.ts already applies on the success path — the point
 * of exporting it is that the two paths cannot drift.
 *
 * Only for values known to be filenames. Do NOT apply it to the URL that
 * audit-url-page stores in the same column.
 */
export function sanitizeStoredFilename(raw: unknown): string {
  // Collapse ALL whitespace to a plain space FIRST. FILENAME.ALLOWED_CHARS
  // permits `\s`, which matches \n, \r and \t as well as the ordinary space —
  // so on its own the allow-list lets line breaks through into a stored value
  // (red/blue audit 2026-08-05, finding R2). A filename is a single line by
  // definition, and anything downstream that renders these rows line-by-line
  // or exports them as delimited text would inherit the gap. Fixed here rather
  // than by narrowing the shared config regex, which routes/remediate.ts also
  // uses to build on-disk names.
  //
  // TOTAL (review 2026-11-12): the parameter is `unknown` on purpose. Callers
  // pass values parsed from client JSON (an inventory entry's `filename`),
  // and a number or an object there used to throw `raw.replace is not a
  // function` — outside every best-effort try/catch, turning one bad entry
  // into a 500 for the whole request. Anything that is not a string is "no
  // usable name".
  const text = typeof raw === "string" ? raw : "";
  const singleLine = text.replace(/\s/g, " ");
  const base = path.basename(singleLine).slice(0, FILENAME.MAX_LENGTH);
  const cleaned = base.replace(
    new RegExp(`[^${FILENAME.ALLOWED_CHARS.source.slice(1, -1)}]`, "g"),
    "_",
  );
  return cleaned.trim() || "unnamed_file";
}

/** Event types whose "filename" is the address of a web PAGE, not a file. */
const URL_LABEL_EVENTS: ReadonlySet<string> = new Set(["audit-url-page"]);

/**
 * An address made fit to be stored as a label: one line, and without the two
 * parts of a URL that are never needed to say which page or document was
 * checked — sign-in details written into the address (`user:password@`) and
 * the fragment. The query string stays: it is often what tells two pages
 * apart. An address with nothing to remove is returned exactly as given.
 */
export function storedUrlLabel(raw: unknown): string {
  const text = (typeof raw === "string" ? raw : "").replace(/\s/g, " ").trim();
  try {
    const u = new URL(text);
    if (!u.username && !u.password && !u.hash) return text;
    u.username = "";
    u.password = "";
    u.hash = "";
    return u.toString();
  } catch {
    return text.replace(/\/\/[^/@\s]*@/, "//");
  }
}

/**
 * THE writer for a completed audit's row. The name is cleaned HERE, not by
 * the caller (data-retention review 2026-11-30): the policy says the
 * sanitizer lives inside the writer so a new caller cannot skip it, and for
 * a while that was true only of the failure and refusal writers below — the
 * link-audit routes passed a name taken from the address straight through.
 * sanitizeStoredFilename is idempotent, so a caller that already cleaned the
 * name changes nothing.
 */
export function recordAudit(input: RecordAuditInput): void {
  try {
    const eventType = input.eventType ?? "analyze";
    const filename = URL_LABEL_EVENTS.has(eventType)
      ? storedUrlLabel(input.filename)
      : sanitizeStoredFilename(input.filename);
    // The whole row is metadata ABOUT the audit event — file name, score,
    // grade, timestamp, content hash. Deliberately nothing about WHO:
    // v1.68.0 removed identity storage (no email, no IP address, no
    // user-agent), and this writer is where that guarantee is enforced for
    // every current and future call site.
    writeRow(
      eventType,
      clamp(filename, MAX_FILENAME_CHARS) ?? "",
      input.score,
      input.grade,
      input.contentHash ?? null,
      // Stored as 1/0 (SQLite has no boolean). Never NULL from this writer —
      // NULL is reserved for rows that predate the column (unknown tier).
      input.privileged ? 1 : 0,
      // reason belongs to failed audits only (recordAuditFailure); NULL here.
      null,
    );
  } catch (err) {
    // Don't block the response on a logging failure — the audit
    // result has already been computed. Log to stderr so operators
    // can spot persistent issues.
    console.error("audit_log write failed:", err);
  }
}

/**
 * Records an upload the tool REFUSED — a legacy Office binary, a CSV, or any
 * other unauditable file. Separate from recordAudit's callers by event type
 * (STATUS.REJECTION_EVENT_TYPES), so refusals never inflate documents_audited
 * and never land in the grade distribution.
 *
 * Never writes a content_hash. The remediation audit-gate matches on
 * content_hash with no event_type filter, so a hash here would let
 * "this content was refused" satisfy a check that means "this content was
 * audited". Passing nothing means the column is NULL, which cannot match.
 * (The multer filter has no buffer to hash at that point anyway — the
 * guarantee and the mechanics agree.)
 *
 * Best-effort like recordAudit: a logging failure must never turn a clean 400
 * into a 500.
 */
export function recordRejectedUpload(input: { filename: string; privileged: boolean }): void {
  recordAudit({
    eventType: STATUS.REJECTION_EVENT_TYPES[0],
    privileged: input.privileged,
    // Sanitised HERE rather than at the callers. The multer file filter had
    // been passing file.originalname straight through, so a 4 kB filename
    // carrying raw markup was persisted verbatim. Doing it in the writer
    // means the guarantee holds for every call site including future ones,
    // instead of depending on each one remembering — the same reasoning as
    // the NULL content_hash above.
    filename: sanitizeStoredFilename(input.filename),
    score: null,
    grade: null,
    contentHash: null,
  });
}

/** The audit paths that can fail. The writer appends "-failed" itself, so a
 *  call site cannot misspell the twin; auditLogFailure.test.ts pins that every
 *  result is in STATUS.FAILURE_EVENT_TYPES. */
export type FailureEventBase =
  "analyze" | "analyze-url" | "audit-url" | "audit-url-page" | "bulk-from-inventory";

export interface RecordAuditFailureInput {
  eventType: FailureEventBase;
  privileged: boolean;
  /** The uploaded file's name, or the URL for the URL / page audits. */
  filename: string;
  reason: AuditFailureReason;
}

/** Events whose `filename` is a real file name and gets the full sanitiser.
 *  The others carry a URL, which sanitizeStoredFilename would mangle
 *  (basename, `:` and `/` stripped) — they get single-line + clamp only. */
const FILE_NAME_EVENTS: ReadonlySet<FailureEventBase> = new Set(["analyze", "bulk-from-inventory"]);

/**
 * Records an audit the tool ATTEMPTED and could not complete (v1.88.0) as a
 * `<type>-failed` row: the same fields as a successful audit, score / grade /
 * content_hash NULL, plus a one-word reason from the closed set in
 * services/auditFailure.ts. Failure event types are outside every counting
 * allow-list in services/status.ts, so they inflate nothing; the NULL hash
 * means a failure can never satisfy the remediation audit-gate (same reasoning
 * as recordRejectedUpload). Capacity (503) and refusals are not failures —
 * classifyAuditFailure answers null for them and callers record nothing.
 *
 * Best-effort like the other writers: a logging failure never changes the
 * HTTP response.
 */
export function recordAuditFailure(input: RecordAuditFailureInput): void {
  // Belt and braces on top of the type: the column is described to readers as
  // a fixed code, so an unexpected value degrades to "internal", never to text.
  const reason: AuditFailureReason = (AUDIT_FAILURE_REASONS as readonly string[]).includes(
    input.reason,
  )
    ? input.reason
    : "internal";
  try {
    // Inside the try (review 2026-11-12): "best-effort, never changes the HTTP
    // response" has to cover deriving the name too, not just the INSERT.
    const filename = FILE_NAME_EVENTS.has(input.eventType)
      ? sanitizeStoredFilename(input.filename)
      : storedUrlLabel(input.filename);
    writeRow(
      `${input.eventType}-failed`,
      clamp(filename, MAX_FILENAME_CHARS) ?? "",
      null,
      null,
      null,
      input.privileged ? 1 : 0,
      reason,
    );
  } catch (err) {
    console.error("audit_log failure write failed:", err);
  }
}

/**
 * "Has this content been audited within the window?" Used by POST
 * /api/remediate to enforce the audit-before-remediate gate.
 *
 * Content-hash only (v1.68.0): identity storage is gone, so the gate binds
 * to the BYTES — remediation still requires that these exact bytes passed
 * through an audit recently (any path: browser upload, URL submit, fleet
 * bulk), which is the property that stops callers bypassing the audit
 * pipeline's rate limit by jumping straight to remediation. The per-caller
 * daily cap that used to ride the same identity lives in
 * services/remediationCap.ts (in-memory, transient).
 */
const findRecentAuditStmt = db.prepare(
  `SELECT 1 FROM audit_log
    WHERE content_hash = ?
      AND created_at > datetime(?, 'unixepoch')
    LIMIT 1`,
);

export function hasRecentAudit(contentHash: string, windowMs: number): boolean {
  const sinceUnixSec = Math.floor((Date.now() - windowMs) / 1000);
  const row = findRecentAuditStmt.get(contentHash, sinceUnixSec);
  return !!row;
}
