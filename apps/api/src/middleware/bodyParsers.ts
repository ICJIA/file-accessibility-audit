import express, { type RequestHandler } from "express";
import { BULK_INVENTORY, REQUEST_BODY } from "#config";
import { ipKey } from "./rateLimiter.js";
import { guardKey } from "./uploadGuard.js";

/**
 * The API's request-body parsers, mounted in app.ts (JSON) and on the bulk
 * route (text), and driven
 * directly by compressedBodyTrailingBytes.test.ts, so the test exercises the
 * parsers production runs rather than a copy of their options.
 *
 * Both accept compressed bodies (body-parser's default `inflate: true`).
 * Below body-parser 1.20.9 that let one anonymous request end the process:
 * a gzip body followed by trailing bytes was answered normally, then the
 * late bytes reached the finished decoder and threw outside Express
 * (GHSA-27r3-jxmh-p828; fixed by the 1.20.9 floor, v1.166.2).
 */
const bigJson = express.json({ limit: BULK_INVENTORY.JSON_BODY_LIMIT_BYTES });
const smallJson = express.json({ limit: REQUEST_BODY.SMALL_JSON_BYTES });

/** The two routes whose JSON is a whole report or inventory, as Express
 *  matches them: without regard to case or a final slash. */
const LARGE_JSON_PATH = /^\/api\/(reports|bulk-from-inventory)\/?$/i;

/** 64 KB of JSON — mounted for every route, AFTER the global rate limiter. The
 *  two large routes are left alone here and read their own (largeBody). */
export const jsonParser: RequestHandler = (req, res, next) => {
  if (req.method === "POST" && LARGE_JSON_PATH.test(req.path)) next();
  else smallJson(req, res, next);
};

/**
 * 1 MB of JSON, for those two routes only, after their OWN limiter — and only
 * so many arriving at once. A limit on the number of requests does not bound
 * the memory held by requests that never finish (reviews of 2026-11-30).
 */
const arriving = new Map<string, number>();
let arrivingTotal = 0;

/** Test seam. */
export const arrivingLargeBodies = (): number => arrivingTotal;

export const largeBodyGuard: RequestHandler = (req, res, next) => {
  const key = guardKey(ipKey(req));
  const mine = arriving.get(key) ?? 0;
  const full = arrivingTotal >= REQUEST_BODY.MAX_LARGE_ARRIVING;
  if (full || mine >= REQUEST_BODY.MAX_LARGE_ARRIVING_PER_CALLER) {
    res.setHeader("Retry-After", "5");
    res.setHeader("Connection", "close");
    res.status(full ? 503 : 429).json(
      full
        ? {
            error: "The server is busy receiving other requests. Please try again shortly.",
            code: "SERVER_BUSY",
          }
        : {
            error: "Too many large requests at once. Please try again shortly.",
            code: "RATE_LIMITED",
          },
    );
    return;
  }
  arrivingTotal += 1;
  arriving.set(key, mine + 1);
  let held = true;
  const startedAt = Date.now();
  const startBytes = req.socket?.bytesRead ?? 0;
  let lastBytes = startBytes;
  let lastProgress = startedAt;
  // Reads the socket's counter: a "data" listener would start the stream
  // before the parser has attached.
  const timer = setInterval(() => {
    const bytes = req.socket?.bytesRead ?? 0;
    const now = Date.now();
    if (bytes !== lastBytes) {
      lastBytes = bytes;
      lastProgress = now;
    }
    const elapsed = now - startedAt;
    const stalled = now - lastProgress >= REQUEST_BODY.LARGE_IDLE_MS;
    const slow =
      elapsed >= REQUEST_BODY.LARGE_GRACE_MS &&
      ((bytes - startBytes) * 1000) / elapsed < REQUEST_BODY.LARGE_MIN_BYTES_PER_SECOND;
    if (!stalled && !slow) return;
    release();
    if (!res.headersSent) {
      res.setHeader("Connection", "close");
      res.status(408).json({ error: "The request body did not arrive in time.", code: "TIMEOUT" });
    }
    req.destroy();
  }, 1_000);
  timer.unref?.();
  const release = (): void => {
    if (!held) return;
    held = false;
    clearInterval(timer);
    arrivingTotal -= 1;
    const left = (arriving.get(key) ?? 1) - 1;
    if (left > 0) arriving.set(key, left);
    else arriving.delete(key);
  };
  req.once("end", release);
  req.once("close", release);
  res.once("close", release);
  next();
};

export const largeJson: RequestHandler = bigJson;

/**
 * 5 MB of text/plain — for bulk-from-inventory's piped NDJSON, and mounted
 * on THAT ROUTE ONLY, after its own limiter (red/blue review, 2026-11-30).
 * It used to be mounted for every path, ahead of every rate limiter: any
 * address could open connections to any URL — one that does not exist would
 * do — send 5 MB of text on each and never finish, and the API held it all
 * without counting a single request. About 155 such connections took the
 * process past its memory limit and restarted it.
 */
export const textParser: RequestHandler = express.text({
  limit: BULK_INVENTORY.MAX_INVENTORY_BYTES,
  type: "text/plain",
});

/**
 * A request body — on any method — must have fully arrived within `ms`, or
 * the request is cut off (408). File uploads (multipart) are not timed here — they have
 * their own limits while arriving (middleware/uploadGuard.ts).
 */
export function bodyDeadline(ms: number): RequestHandler {
  return (req, res, next) => {
    // Decided by whether a body is coming, never by the method: the JSON
    // parser reads a body on a GET as readily as on a POST.
    const type = String(req.headers["content-type"] ?? "");
    const length = Number(req.headers["content-length"]);
    const hasBody =
      (Number.isFinite(length) && length > 0) || req.headers["transfer-encoding"] !== undefined;
    if (!hasBody || /^multipart\//i.test(type)) {
      next();
      return;
    }
    const timer = setTimeout(() => {
      if (req.complete) return;
      if (!res.headersSent) {
        res.setHeader("Connection", "close");
        res.status(408).json({ error: "The request body did not arrive in time." });
      }
      req.destroy();
    }, ms);
    timer.unref?.();
    const clear = (): void => clearTimeout(timer);
    req.once("end", clear);
    req.once("close", clear);
    res.once("close", clear);
    next();
  };
}

/** Both parsers, for the tests that drive them directly. The application
 *  mounts them separately — see app.ts and routes/bulk-from-inventory.ts. */
export const bodyParsers: RequestHandler[] = [bigJson, textParser];
