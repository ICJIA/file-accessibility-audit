/**
 * The global Express error handler, extracted from index.ts (v1.88.0) so it
 * can be tested: a client-side outcome (4xx, incl. multer's LIMIT_FILE_SIZE →
 * 413) logs ONE line; a server fault (5xx) keeps the full error with stack.
 * Responses are byte-identical to before. Neither line carries an IP, a
 * token, a user agent or a body.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { ANALYSIS } from "#config";
import {
  CLIENT_ERROR_LINES_PER_MINUTE,
  errorHandler,
  logHandledError,
  resetClientErrorLog,
  statusOf,
} from "../middleware/errorHandler.js";

function makeRes() {
  const res: any = {
    _status: 200,
    _json: null as any,
    status(code: number) {
      res._status = code;
      return res;
    },
    json(body: any) {
      res._json = body;
      return res;
    },
  };
  return res;
}
const req: any = {
  method: "POST",
  path: "/api/analyze",
  ip: "198.51.100.7",
  headers: { authorization: "Bearer leaky-token", "user-agent": "SecretAgent/9" },
  body: { url: "https://private.example/doc.pdf" },
};

afterEach(() => vi.restoreAllMocks());

describe("statusOf", () => {
  it("maps LIMIT_FILE_SIZE to 413, passes through any status value, defaults to 500", () => {
    expect(statusOf({ code: "LIMIT_FILE_SIZE" })).toBe(413);
    expect(statusOf({ status: 400 })).toBe(400);
    expect(statusOf({ status: 503 })).toBe(503);
    expect(statusOf({ status: 200 })).toBe(200);
    expect(statusOf({ status: "404" })).toBe("404");
    expect(statusOf({ status: 0 })).toBe(500);
    expect(statusOf(new Error("boom"))).toBe(500);
    expect(statusOf(undefined)).toBe(500);
  });

  it("maps every other multer rejection to 400 — the caller's malformed upload, not a server fault", () => {
    // MulterError carries a `code` and no `status`, so every code except
    // LIMIT_FILE_SIZE used to fall through to 500. That included the two
    // multer 2.3.0 raises for the v1.156.4 advisories, which would have
    // logged each crafted request as a crash, stack and all.
    const multerError = (code: string) => ({ name: "MulterError", code, message: code });
    expect(statusOf(multerError("LIMIT_FIELD_ARRAY_INDEX"))).toBe(400);
    expect(statusOf(multerError("INVALID_FIELD_NAME"))).toBe(400);
    expect(statusOf(multerError("LIMIT_UNEXPECTED_FILE"))).toBe(400);
    expect(statusOf(multerError("LIMIT_FILE_COUNT"))).toBe(400);
    // The size code keeps its own status and its own guidance.
    expect(statusOf(multerError("LIMIT_FILE_SIZE"))).toBe(413);
  });
});

describe("logHandledError", () => {
  it("a flood of refused requests is capped and counted, and a real fault still gets through", () => {
    resetClientErrorLog();
    vi.useFakeTimers();
    try {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const bad = { status: 400, name: "URIError" };
      for (let i = 0; i < CLIENT_ERROR_LINES_PER_MINUTE + 25; i++) {
        logHandledError(bad, { method: "GET", path: `/x/${i}` });
      }
      expect(warn).toHaveBeenCalledTimes(CLIENT_ERROR_LINES_PER_MINUTE);
      logHandledError(new Error("boom"), req);
      expect(error).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(60_000);
      logHandledError(bad, { method: "GET", path: "/later" });
      const last = warn.mock.calls.slice(-2).map((c) => String(c[0]));
      expect(last[0]).toContain("25 more refused requests");
      expect(last[1]).toBe("[api] 400 URIError GET /later");
    } finally {
      vi.useRealTimers();
      resetClientErrorLog();
    }
  });

  it("a 413 logs one warn line naming status, code, method and path — and nothing about the caller", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    logHandledError(Object.assign(new Error("File too large"), { code: "LIMIT_FILE_SIZE" }), req);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0].map(String).join(" ");
    expect(line).toBe("[api] 413 LIMIT_FILE_SIZE POST /api/analyze");
    expect(line).not.toContain("198.51.100.7");
    expect(line).not.toContain("leaky-token");
    expect(line).not.toContain("SecretAgent");
    expect(line).not.toContain("private.example");
    expect(error).not.toHaveBeenCalled();
  });

  it("a 2xx status logs one warn line; the response status and log classification agree", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    logHandledError({ status: 200, message: "odd" }, { method: "GET", path: "/x" });
    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0].map(String).join(" ");
    expect(line).toBe("[api] 200 error GET /x");
    expect(error).not.toHaveBeenCalled();
  });

  it("a 5xx keeps the full error (with stack) on console.error", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("boom");
    logHandledError(err, req);
    expect(warn).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(err);
  });

  it("a refused field name logs one warn line — and never the field name, which the caller wrote", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = Object.assign(new Error("Field name array index too large"), {
      name: "MulterError",
      code: "LIMIT_FIELD_ARRAY_INDEX",
      field: "items[4294967294]",
    });
    logHandledError(err, req);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0].map(String).join(" ");
    expect(line).toBe("[api] 400 LIMIT_FIELD_ARRAY_INDEX POST /api/analyze");
    expect(line).not.toContain("4294967294");
    expect(error).not.toHaveBeenCalled();
  });

  it("the Error.name fallback labels a 400 error with its name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    logHandledError(Object.assign(new Error("URL not allowed"), { status: 400 }), req);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0].map(String).join(" ");
    expect(line).toBe("[api] 400 Error POST /api/analyze");
  });
});

describe("errorHandler responses are unchanged", () => {
  it("LIMIT_FILE_SIZE → 413 with the size-reduction guidance", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = makeRes();
    errorHandler({ code: "LIMIT_FILE_SIZE" }, req, res, vi.fn());
    expect(res._status).toBe(413);
    expect(res._json.error).toBe(
      `This file is too large. The maximum upload size is ${ANALYSIS.MAX_FILE_SIZE_MB} MB.`,
    );
    expect(res._json.details).toMatch(/Reduced Size PDF/);
  });

  it("an error with a status echoes its message; a bare error is a generic 500", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r1 = makeRes();
    errorHandler(Object.assign(new Error("URL not allowed"), { status: 400 }), req, r1, vi.fn());
    expect(r1._status).toBe(400);
    expect(r1._json).toEqual({ error: "URL not allowed", code: "INVALID_REQUEST" });

    const r2 = makeRes();
    errorHandler(new Error("disk on fire at /srv/secret"), req, r2, vi.fn());
    expect(r2._status).toBe(500);
    expect(r2._json).toEqual({ error: "Internal server error", code: "INTERNAL" });
  });

  it("body-parser's own 413 (no multer code) keeps its own message, not the multer upload guidance", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = makeRes();
    const next = vi.fn();
    errorHandler(
      Object.assign(new Error("request entity too large"), { status: 413 }),
      req,
      res,
      next,
    );
    expect(res._status).toBe(413);
    expect(res._json).toEqual({ error: "request entity too large", code: "FILE_TOO_LARGE" });
    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0].map(String).join(" ");
    expect(line).toBe("[api] 413 Error POST /api/analyze");
  });
});
