import express, { type RequestHandler } from "express";
import { BULK_INVENTORY, REQUEST_BODY } from "#config";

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
const largeJson = express.json({ limit: BULK_INVENTORY.JSON_BODY_LIMIT_BYTES });
const smallJson = express.json({ limit: REQUEST_BODY.SMALL_JSON_BYTES });

/** The two routes whose JSON is a whole report or inventory. Express matches
 *  paths without regard to case or a final slash, so this does too. */
const LARGE_JSON_PATH = /^\/api\/(reports|bulk-from-inventory)\/?$/i;

/** JSON — mounted for every route, AFTER the global rate limiter: 1 MB where a
 *  body is a report or an inventory, 64 KB everywhere else. */
export const jsonParser: RequestHandler = (req, res, next) =>
  (LARGE_JSON_PATH.test(req.path) ? largeJson : smallJson)(req, res, next);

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
export const bodyParsers: RequestHandler[] = [jsonParser, textParser];
