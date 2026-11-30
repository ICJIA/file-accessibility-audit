/**
 * Limits on an upload WHILE ITS BODY IS ARRIVING (red/blue review,
 * 2026-11-30).
 *
 * The upload routes take a place in the analyzer's line before they read the
 * body (services/uploadSlots.ts, routes/analyzeJob.ts) — which is right, but
 * it meant a place was held for as long as the body took to arrive, and
 * nothing bounded that except Node's 5-minute request timeout. One caller
 * could open a dozen connections, send a few hundred bytes on each and then
 * nothing — or one byte every few seconds — and hold every place: everyone
 * else was told "the server is busy" for as long as the connections were
 * kept open, at a request rate far under the rate limits. Enough unfinished
 * 50 MB uploads at once also took the process past its memory limit.
 *
 *   1. PER CALLER: at most UPLOAD_GUARD.MAX_RECEIVING_PER_CALLER uploads from
 *      one address may be arriving at once. Released the moment the body has
 *      fully arrived (not when the audit finishes), so an office behind one
 *      address is limited only in how many uploads it can START in the same
 *      few seconds. An IPv6 caller is counted by its /56, the block an
 *      ordinary connection is given, so rotating addresses inside it does
 *      not help. Past the limit: 429 + Retry-After, and no place is taken.
 *   2. ALL CALLERS TOGETHER: the bytes of every upload still arriving
 *      (taken from Content-Length; the route's maximum when it is absent)
 *      may not pass UPLOAD_GUARD.MAX_RECEIVING_BYTES (503), and one address
 *      may hold only UPLOAD_GUARD.MAX_RECEIVING_BYTES_PER_CALLER of it (429)
 *      — otherwise one caller's few uploads could fill the total for
 *      everyone.
 *   3. STALLED: no bytes at all for UPLOAD_GUARD.BODY_IDLE_TIMEOUT_MS → 408.
 *   4. TOO SLOW TO BE AN UPLOAD: after UPLOAD_GUARD.RATE_GRACE_MS, a body
 *      arriving slower on average than UPLOAD_GUARD.MIN_BYTES_PER_SECOND →
 *      408. A trickle of one byte every few seconds is never "stalled"; this
 *      is what stops it. The floor is far below any real connection.
 *
 * The service token is exempt from 1, 3 and 4 (not from 2 — memory is
 * memory).
 *
 * The checks read the socket's byte counter on a timer. They must NOT listen
 * for "data": that would start the stream flowing before multer has
 * attached, and the upload would be lost.
 *
 * Mount BEFORE the capacity middleware and before multer.
 */
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { UPLOAD_GUARD } from "#config";
import { apiErrorBody } from "../services/apiError.js";
import { setBusyRetryAfter } from "../services/busy.js";
import { ipKey, isPrivilegedRequest } from "./rateLimiter.js";

const receiving = new Map<string, number>();
const receivingBytesBy = new Map<string, number>();
let receivingBytes = 0;

/** Test hooks. */
export function _receivingFor(key: string): number {
  return receiving.get(key) ?? 0;
}
export function _receivingBytes(): number {
  return receivingBytes;
}
export function _resetUploadGuard(): void {
  receiving.clear();
  receivingBytesBy.clear();
  receivingBytes = 0;
}

/**
 * The key uploads are counted under. An IPv4 address is itself; an IPv6
 * caller (keyed "a:b:c:d::/64" by services/clientKey.ts) is widened to its
 * /56.
 */
export function guardKey(key: string): string {
  const m = /^([0-9a-f]+):([0-9a-f]+):([0-9a-f]+):([0-9a-f]+)::\/64$/.exec(key);
  if (!m) return key;
  const fourth = parseInt(m[4]!, 16) & 0xff00;
  return `${m[1]}:${m[2]}:${m[3]}:${fourth.toString(16)}::/56`;
}

function refuse(res: Response, status: 408 | 429 | 503, error: string, details: string): void {
  if (res.headersSent) return;
  if (status === 503) setBusyRetryAfter(res);
  else if (status === 429) res.setHeader("Retry-After", "5");
  else res.setHeader("Connection", "close");
  const code = status === 429 ? "RATE_LIMITED" : status === 503 ? "SERVER_BUSY" : "TIMEOUT";
  res.status(status).json(apiErrorBody(status, { error, details }, code));
}

/** The guard for a route whose largest accepted upload is `maxBytes`. */
export function uploadGuardFor(maxBytes: number): RequestHandler {
  return function uploadGuard(req: Request, res: Response, next: NextFunction): void {
    const privileged = isPrivilegedRequest(req);
    const key = guardKey(ipKey(req));

    if (!privileged && (receiving.get(key) ?? 0) >= UPLOAD_GUARD.MAX_RECEIVING_PER_CALLER) {
      refuse(
        res,
        429,
        "Too many uploads at once.",
        "Several files from your network are still being received. Wait a few seconds and try again.",
      );
      return;
    }

    // What this upload may add to memory while it arrives.
    const declared = Number(req.headers["content-length"]);
    const weight =
      Number.isFinite(declared) && declared > 0 ? Math.min(declared, maxBytes) : maxBytes;
    // One address may hold only a share of the total (the service token is
    // exempt, as it is from the per-caller count).
    const mine = receivingBytesBy.get(key) ?? 0;
    if (!privileged && mine > 0 && mine + weight > UPLOAD_GUARD.MAX_RECEIVING_BYTES_PER_CALLER) {
      refuse(
        res,
        429,
        "Too many uploads at once.",
        "Files from your network are still being received. Wait a few seconds and try again.",
      );
      return;
    }
    if (receivingBytes + weight > UPLOAD_GUARD.MAX_RECEIVING_BYTES && receivingBytes > 0) {
      refuse(
        res,
        503,
        "The server is busy receiving other files.",
        "Please wait a moment and try again.",
      );
      return;
    }

    let counted = true;
    receivingBytes += weight;
    if (!privileged) {
      receiving.set(key, (receiving.get(key) ?? 0) + 1);
      receivingBytesBy.set(key, mine + weight);
    }
    const uncount = (): void => {
      if (!counted) return;
      counted = false;
      receivingBytes = Math.max(0, receivingBytes - weight);
      if (privileged) return;
      const b = (receivingBytesBy.get(key) ?? weight) - weight;
      if (b <= 0) receivingBytesBy.delete(key);
      else receivingBytesBy.set(key, b);
      const n = (receiving.get(key) ?? 1) - 1;
      if (n <= 0) receiving.delete(key);
      else receiving.set(key, n);
    };

    const startedAt = Date.now();
    const startBytes = req.socket?.bytesRead ?? 0;
    let lastBytes = startBytes;
    let lastProgress = startedAt;
    const tick = Math.max(250, Math.min(5_000, Math.floor(UPLOAD_GUARD.BODY_IDLE_TIMEOUT_MS / 4)));
    const cutOff = (details: string): void => {
      done();
      refuse(res, 408, "The upload stopped arriving.", details);
      // The rest of the body is not coming; do not wait for it.
      req.destroy();
    };
    const timer = setInterval(() => {
      const bytes = req.socket?.bytesRead ?? 0;
      const now = Date.now();
      if (bytes !== lastBytes) {
        lastBytes = bytes;
        lastProgress = now;
      } else if (!privileged && now - lastProgress >= UPLOAD_GUARD.BODY_IDLE_TIMEOUT_MS) {
        cutOff("No data was received for a while, so the upload was cancelled. Try again.");
        return;
      }
      const elapsed = now - startedAt;
      if (!privileged && elapsed >= UPLOAD_GUARD.RATE_GRACE_MS) {
        const rate = ((bytes - startBytes) * 1000) / elapsed;
        if (rate < UPLOAD_GUARD.MIN_BYTES_PER_SECOND) {
          cutOff("The file was arriving too slowly to finish, so the upload was cancelled.");
        }
      }
    }, tick);
    timer.unref?.();

    const done = (): void => {
      clearInterval(timer);
      uncount();
    };
    // "end": the whole body has arrived. "close": the connection went away
    // first. Neither listener makes the stream flow.
    req.once("end", done);
    req.once("close", done);
    res.once("close", done);
    next();
  };
}
