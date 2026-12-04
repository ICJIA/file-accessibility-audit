/**
 * POST /api/audit-url and POST /api/analyze-url, as a caller meets them.
 *
 * Why this file exists. audit-url.test.ts and analyze-url.test.ts held about
 * forty tests that could not fail: local copies of route helpers (two already
 * different from the route's), `res.status(502)` followed by
 * `expect(res._status).toBe(502)`, properties of object literals. Meanwhile
 * the route's one access decision — `!privileged && !check.ok` — could be
 * inverted and every test passed, because each handler test replaced
 * isAllowedUrl with a stub that said yes.
 *
 * Here the whole app is assembled (app.ts) behind a real listener, with the
 * real urlPolicy, the real safeFetch, the real pipeline, the real database
 * (a new empty one for this file) and the real rate limiter. Two things are
 * stood in for, neither of them under test:
 *   - the network: DNS answers a public address and the connection is pointed
 *     at a local HTTP server that plays the remote host (the arrangement
 *     safeFetchDeadline.test.ts uses);
 *   - the analysis itself: analyzeDocument returns a fixed result, or throws
 *     what a test asks for. detectFileType stays real.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

const { target, analyzeDocument } = vi.hoisted(() => ({
  target: { port: 0 },
  analyzeDocument: vi.fn(),
}));

vi.mock("node:dns/promises", () => ({
  default: { lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]) },
}));

// Both schemes are dialled as plain HTTP to the local stand-in server.
vi.mock("node:http", async (importActual) => {
  const actual = await importActual<typeof import("node:http")>();
  const request = (opts: any, cb: any) =>
    actual.request({ ...opts, host: "127.0.0.1", port: target.port }, cb);
  return { ...actual, default: { ...actual, request }, request };
});
vi.mock("node:https", async (importActual) => {
  const actual = await importActual<typeof import("node:https")>();
  const http = await vi.importActual<typeof import("node:http")>("node:http");
  const request = (opts: any, cb: any) => {
    const { servername: _servername, ...rest } = opts;
    return http.request({ ...rest, host: "127.0.0.1", port: target.port }, cb);
  };
  return { ...actual, default: { ...actual, request }, request };
});

vi.mock("../services/analyzer.js", async (importActual) => ({
  ...(await importActual<typeof import("../services/analyzer.js")>()),
  analyzeDocument,
}));

import { DEPLOY, URL_FETCH } from "#config";
import { AUDIT_TIMEOUT_MESSAGE } from "@file-audit/shared";
import { buildReportUrl, extractProfileScore } from "../routes/audit-url.js";

const TOKEN = "url-routes-test-token-0123456789abcdef";
const PDF = (marker: string) => Buffer.from(`%PDF-1.4\n% ${marker}\n%%EOF\n`);

let remote: Server;
let api: Server;
let baseUrl = "";
let db: (typeof import("../db/sqlite.js"))["default"];
/** Every request the stand-in remote host received: "<host> <path>". */
const remoteHits: string[] = [];

beforeAll(async () => {
  const http = await vi.importActual<typeof import("node:http")>("node:http");
  remote = http.createServer((req, res) => {
    remoteHits.push(`${req.headers.host} ${req.url}`);
    const path = req.url ?? "/";
    if (path === "/go/short") {
      res.writeHead(302, { location: "/files/annual-2022.pdf" });
      res.end();
      return;
    }
    if (path === "/go/elsewhere") {
      res.writeHead(302, { location: "https://not-on-the-list.example/files/doc.pdf" });
      res.end();
      return;
    }
    if (path === "/missing.pdf") {
      res.writeHead(404);
      res.end("no");
      return;
    }
    if (path === "/page.html") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<html><body>not a document</body></html>");
      return;
    }
    if (path === "/huge.pdf") {
      res.writeHead(200, { "content-type": "application/pdf" });
      res.end(Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(25 * 1024 * 1024)]));
      return;
    }
    res.writeHead(200, { "content-type": "application/pdf" });
    // The bytes depend on the path, so two addresses are two documents.
    res.end(PDF(path));
  });
  await new Promise<void>((r) => remote.listen(0, "127.0.0.1", r));
  target.port = (remote.address() as AddressInfo).port;

  db = (await import("../db/sqlite.js")).default;
  const { createApp } = await import("../app.js");
  await new Promise<void>((r) => {
    api = createApp({ isDraining: () => false }).listen(0, "127.0.0.1", r);
  });
  baseUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
});

afterAll(async () => {
  api.closeAllConnections();
  remote.closeAllConnections();
  await new Promise((r) => api.close(r));
  await new Promise((r) => remote.close(r));
});

const RESULT = {
  fileType: "pdf",
  pageCount: 12,
  overallScore: 49,
  grade: "F",
  isScanned: false,
  categories: [],
  scoreProfiles: { strict: { mode: "strict", overallScore: 49, grade: "F", categories: [] } },
};

beforeEach(() => {
  remoteHits.length = 0;
  delete process.env.API_PRIVILEGED_TOKEN;
  db.exec("DELETE FROM audit_log; DELETE FROM shared_reports;");
  analyzeDocument.mockReset();
  analyzeDocument.mockImplementation(async (_buf: Buffer, filename: string) => ({
    ...RESULT,
    filename,
  }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

interface Reply {
  status: number;
  json: any;
}

async function post(
  path: string,
  body: unknown,
  opts: { token?: string; query?: string } = {},
): Promise<Reply> {
  const res = await fetch(`${baseUrl}${path}${opts.query ?? ""}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

const ON_LIST = "https://icjia.illinois.gov/files/report.pdf";
const OFF_LIST = "https://not-on-the-list.example/files/report.pdf";
const auditRows = () =>
  db.prepare("SELECT event_type, reason, score FROM audit_log ORDER BY id").all() as Array<{
    event_type: string;
    reason: string | null;
    score: number | null;
  }>;
const reportRows = () =>
  (db.prepare("SELECT COUNT(*) AS n FROM shared_reports").get() as { n: number }).n;

// ---------------------------------------------------------------------------
// Who may ask for which host
// ---------------------------------------------------------------------------

describe("the approved list, with the real urlPolicy", () => {
  it("the two hosts these tests rely on are what they claim to be", () => {
    const onList = (host: string) =>
      URL_FETCH.APPROVED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
    expect(onList("icjia.illinois.gov")).toBe(true);
    expect(onList("not-on-the-list.example")).toBe(false);
  });

  it("audit-url: an anonymous caller is refused a host off the list, and nothing is fetched", async () => {
    const r = await post("/api/audit-url", { url: OFF_LIST });
    expect(r.status).toBe(400);
    expect(r.json.code).toBe("URL_NOT_ALLOWED");
    expect(r.json.error).toBe("URL not allowed");
    expect(r.json.details).toContain("not in the allowlist");
    expect(remoteHits).toEqual([]);
    expect(analyzeDocument).not.toHaveBeenCalled();
    expect(reportRows()).toBe(0);
  });

  it("audit-url: the service token is allowed a host off the list", async () => {
    process.env.API_PRIVILEGED_TOKEN = TOKEN;
    const r = await post("/api/audit-url", { url: OFF_LIST }, { token: TOKEN });
    expect(r.status).toBe(200);
    expect(r.json.cached).toBe(false);
    expect(remoteHits).toEqual(["not-on-the-list.example /files/report.pdf"]);
    expect(reportRows()).toBe(1);
  });

  it("audit-url: an anonymous caller is allowed a host on the list", async () => {
    const r = await post("/api/audit-url", { url: ON_LIST });
    expect(r.status).toBe(200);
    expect(r.json.cached).toBe(false);
    expect(remoteHits).toEqual(["icjia.illinois.gov /files/report.pdf"]);
    expect(reportRows()).toBe(1);
  });

  it("audit-url: a WRONG token is an anonymous caller", async () => {
    process.env.API_PRIVILEGED_TOKEN = TOKEN;
    const r = await post("/api/audit-url", { url: OFF_LIST }, { token: `${TOKEN}x` });
    expect(r.status).toBe(400);
    expect(r.json.code).toBe("URL_NOT_ALLOWED");
    expect(remoteHits).toEqual([]);
  });

  it("audit-url: a token sent to a server that has none configured is an anonymous caller", async () => {
    const r = await post("/api/audit-url", { url: OFF_LIST }, { token: TOKEN });
    expect(r.status).toBe(400);
    expect(remoteHits).toEqual([]);
  });

  it("analyze-url: the same three answers", async () => {
    const refused = await post("/api/analyze-url", { url: OFF_LIST });
    expect(refused.status).toBe(400);
    expect(refused.json.code).toBe("URL_NOT_ALLOWED");
    expect(remoteHits).toEqual([]);

    const allowed = await post("/api/analyze-url", { url: ON_LIST });
    expect(allowed.status).toBe(200);
    expect(allowed.json.overallScore).toBe(49);

    process.env.API_PRIVILEGED_TOKEN = TOKEN;
    const privileged = await post("/api/analyze-url", { url: OFF_LIST }, { token: TOKEN });
    expect(privileged.status).toBe(200);
    expect(remoteHits).toEqual([
      "icjia.illinois.gov /files/report.pdf",
      "not-on-the-list.example /files/report.pdf",
    ]);
  });

  it.each(["/api/audit-url", "/api/analyze-url"])(
    "%s: an approved host that redirects OFF the list is refused at the redirect",
    async (path) => {
      const r = await post(path, { url: "https://icjia.illinois.gov/go/elsewhere" });
      expect(r.status).toBe(400);
      expect(r.json.code).toBe("URL_NOT_ALLOWED");
      // The first hop was made; the second never was.
      expect(remoteHits).toEqual(["icjia.illinois.gov /go/elsewhere"]);
      expect(analyzeDocument).not.toHaveBeenCalled();
    },
  );

  it.each(["/api/audit-url", "/api/analyze-url"])(
    "%s: the token does not open a private address",
    async (path) => {
      process.env.API_PRIVILEGED_TOKEN = TOKEN;
      const r = await post(path, { url: "http://172.31.4.4/doc.pdf" }, { token: TOKEN });
      expect(r.status).toBe(400);
      expect(r.json.code).toBe("URL_NOT_ALLOWED");
      expect(remoteHits).toEqual([]);
    },
  );
});

// ---------------------------------------------------------------------------
// The request body
// ---------------------------------------------------------------------------

describe("input validation", () => {
  it.each(["/api/audit-url", "/api/analyze-url"])("%s: no url → 400", async (path) => {
    for (const body of [{}, { url: "" }, { url: 42 }, { url: null }]) {
      const r = await post(path, body);
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect(r.json.error).toBe("Missing required field: url");
    }
    expect(remoteHits).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// What the remote host can answer
// ---------------------------------------------------------------------------

describe("what the fetch brings back", () => {
  it.each(["/api/audit-url", "/api/analyze-url"])(
    "%s: a 404 from the remote host → 502",
    async (path) => {
      const r = await post(path, { url: "https://icjia.illinois.gov/missing.pdf" });
      expect(r.status).toBe(502);
      expect(r.json.error).toBe("fetch returned 404");
      expect(analyzeDocument).not.toHaveBeenCalled();
    },
  );

  it.each(["/api/audit-url", "/api/analyze-url"])(
    "%s: a web page instead of a document → 422 UNSUPPORTED_TYPE, naming the four formats",
    async (path) => {
      const r = await post(path, { url: "https://icjia.illinois.gov/page.html" });
      expect(r.status).toBe(422);
      expect(r.json.code).toBe("UNSUPPORTED_TYPE");
      expect(r.json.error).toBe("Fetched content is not a supported document.");
      for (const name of ["PDF", "Word (.docx)", "PowerPoint (.pptx)", "Excel (.xlsx)"]) {
        expect(r.json.details).toContain(name);
      }
      expect(analyzeDocument).not.toHaveBeenCalled();
    },
  );

  it.each(["/api/audit-url", "/api/analyze-url"])(
    "%s: a document over the 25 MB limit → 413, and it is never analysed",
    async (path) => {
      const r = await post(path, { url: "https://icjia.illinois.gov/huge.pdf" });
      expect(r.status).toBe(413);
      expect(analyzeDocument).not.toHaveBeenCalled();
    },
  );
});

// ---------------------------------------------------------------------------
// The file name
// ---------------------------------------------------------------------------

describe("the file name comes from the FINAL address", () => {
  const analysedAs = () => analyzeDocument.mock.calls.map((c) => c[1]);

  it("the last path segment", async () => {
    const r = await post("/api/audit-url", {
      url: "https://icjia.illinois.gov/reports/annual-2022.pdf",
    });
    expect(r.json.filename).toBe("annual-2022.pdf");
    expect(analysedAs()).toEqual(["annual-2022.pdf"]);
  });

  it("a short link that redirects is named after where it leads, on both routes", async () => {
    const a = await post("/api/audit-url", { url: "https://icjia.illinois.gov/go/short" });
    expect(a.status).toBe(200);
    expect(a.json.filename).toBe("annual-2022.pdf");
    const b = await post("/api/analyze-url", { url: "https://icjia.illinois.gov/go/short" });
    expect(b.json.filename).toBe("annual-2022.pdf");
    expect(analysedAs()).toEqual(["annual-2022.pdf", "annual-2022.pdf"]);
  });

  it("an address with no file name falls back to remote.<detected type>", async () => {
    const r = await post("/api/audit-url", { url: "https://icjia.illinois.gov/" });
    expect(r.status).toBe(200);
    expect(r.json.filename).toBe("remote.pdf");
  });

  it("a name longer than 200 characters is cut to 200", async () => {
    const r = await post("/api/audit-url", {
      url: `https://icjia.illinois.gov/${"a".repeat(500)}.pdf`,
    });
    expect(r.status).toBe(200);
    expect(r.json.filename).toBe("a".repeat(200));
  });
});

// ---------------------------------------------------------------------------
// audit-url: the response the fleet inventory reads, and the stored report
// ---------------------------------------------------------------------------

describe("audit-url: the response", () => {
  it("every field the fleet CSV reads, with the types it reads them as", async () => {
    const before = Date.now();
    const r = await post("/api/audit-url", { url: ON_LIST });
    expect(r.status).toBe(200);
    expect(Object.keys(r.json).sort()).toEqual(
      [
        "audited",
        "cached",
        "filename",
        "pageCount",
        "practical",
        "reportExpiresAt",
        "reportId",
        "reportUrl",
        "strict",
      ].sort(),
    );
    expect(r.json.filename).toBe("report.pdf");
    expect(r.json.pageCount).toBe(12);
    expect(r.json.strict).toEqual({ score: 49, grade: "F" });
    // `practical` is an alias of `strict` since v1.21.0.
    expect(r.json.practical).toEqual({ score: 49, grade: "F" });
    expect(r.json.cached).toBe(false);
    expect(r.json.reportId).toMatch(/^[a-f0-9]{32}$/);
    expect(Date.parse(r.json.audited)).toBeGreaterThanOrEqual(before - 1000);
    // Kept for a year.
    const days = (Date.parse(r.json.reportExpiresAt) - Date.parse(r.json.audited)) / 86_400_000;
    expect(Math.round(days)).toBe(365);
  });

  it("the report link is the stored row's id on the site's own address", async () => {
    const r = await post("/api/audit-url", { url: ON_LIST });
    const row = db.prepare("SELECT id, filename, content_hash FROM shared_reports").get() as {
      id: string;
      filename: string;
      content_hash: string;
    };
    expect(row.id).toBe(r.json.reportId);
    expect(row.filename).toBe("report.pdf");
    expect(row.content_hash).toMatch(/^[a-f0-9]{64}$/);
    // Not production in a test run, so the development address.
    expect(r.json.reportUrl).toBe(`${DEPLOY.DEV_FRONTEND_URL}/report/${row.id}`);
    // And the stored report can be read back at that id.
    const read = await fetch(`${baseUrl}/api/reports/${row.id}`);
    expect(read.status).toBe(200);
  });

  it("the same document asked for twice is answered from the store: one row, one analysis, cached: true", async () => {
    const first = await post("/api/audit-url", { url: ON_LIST });
    const second = await post("/api/audit-url", { url: ON_LIST });
    expect(second.status).toBe(200);
    expect(second.json.cached).toBe(true);
    expect(second.json.reportId).toBe(first.json.reportId);
    expect(second.json.reportUrl).toBe(first.json.reportUrl);
    expect(second.json.strict).toEqual({ score: 49, grade: "F" });
    expect(reportRows()).toBe(1);
    expect(analyzeDocument).toHaveBeenCalledTimes(1);
  });

  it("the same BYTES at another address are the same document; other bytes are another", async () => {
    const first = await post("/api/audit-url", { url: ON_LIST });
    // Same path on another approved host: the stand-in serves the same bytes.
    const sameBytes = await post("/api/audit-url", {
      url: "https://www.illinois.gov/files/report.pdf",
    });
    expect(sameBytes.json.cached).toBe(true);
    expect(sameBytes.json.reportId).toBe(first.json.reportId);

    const other = await post("/api/audit-url", { url: "https://icjia.illinois.gov/files/b.pdf" });
    expect(other.json.cached).toBe(false);
    expect(other.json.reportId).not.toBe(first.json.reportId);
    expect(reportRows()).toBe(2);
  });

  it("an expired stored report is not a hit", async () => {
    const first = await post("/api/audit-url", { url: ON_LIST });
    db.prepare("UPDATE shared_reports SET expires_at = ?").run("2020-01-01T00:00:00.000Z");
    const second = await post("/api/audit-url", { url: ON_LIST });
    expect(second.json.cached).toBe(false);
    expect(second.json.reportId).not.toBe(first.json.reportId);
  });

  it("force is for the service token only: an anonymous force is answered from the store", async () => {
    const first = await post("/api/audit-url", { url: ON_LIST });
    for (const attempt of [
      () => post("/api/audit-url", { url: ON_LIST, force: true }),
      () => post("/api/audit-url", { url: ON_LIST, force: "true" }),
      () => post("/api/audit-url", { url: ON_LIST }, { query: "?force=true" }),
    ]) {
      const r = await attempt();
      expect(r.json.cached).toBe(true);
      expect(r.json.reportId).toBe(first.json.reportId);
    }
    expect(reportRows()).toBe(1);
  });

  it("with the token, force audits again and stores a new report — in all three spellings", async () => {
    process.env.API_PRIVILEGED_TOKEN = TOKEN;
    const first = await post("/api/audit-url", { url: ON_LIST }, { token: TOKEN });
    const ids = new Set([first.json.reportId]);
    for (const attempt of [
      () => post("/api/audit-url", { url: ON_LIST, force: true }, { token: TOKEN }),
      () => post("/api/audit-url", { url: ON_LIST, force: "true" }, { token: TOKEN }),
      () => post("/api/audit-url", { url: ON_LIST }, { token: TOKEN, query: "?force=true" }),
    ]) {
      const r = await attempt();
      expect(r.json.cached).toBe(false);
      ids.add(r.json.reportId);
    }
    expect(ids.size).toBe(4);
    expect(reportRows()).toBe(4);

    // Anything else is not a force.
    for (const force of [false, "false", 1, "yes"]) {
      const r = await post("/api/audit-url", { url: ON_LIST, force }, { token: TOKEN });
      expect(r.json.cached, `force: ${JSON.stringify(force)}`).toBe(true);
    }
    expect(reportRows()).toBe(4);
  });
});

// ---------------------------------------------------------------------------
// When the analysis fails
// ---------------------------------------------------------------------------

describe("when the analysis fails", () => {
  const failWith = (err: unknown) => analyzeDocument.mockRejectedValue(err);
  const BOTH = ["/api/audit-url", "/api/analyze-url"];

  it.each(BOTH)("%s: a timed-out analysis → 504 with the shared timeout message", async (path) => {
    failWith(Object.assign(new Error("spawnSync qpdf ETIMEDOUT"), { code: "ETIMEDOUT" }));
    const r = await post(path, { url: ON_LIST });
    expect(r.status).toBe(504);
    expect(r.json.error).toBe(AUDIT_TIMEOUT_MESSAGE.error);
    expect(r.json.details).toBe(AUDIT_TIMEOUT_MESSAGE.details);
  });

  it.each(BOTH)("%s: a killed analysis process with no code → 504 as well", async (path) => {
    failWith(Object.assign(new Error("killed"), { killed: true }));
    const r = await post(path, { url: ON_LIST });
    expect(r.status).toBe(504);
    expect(r.json.error).toBe(AUDIT_TIMEOUT_MESSAGE.error);
  });

  it.each(BOTH)("%s: a format that is switched off → 415", async (path) => {
    failWith(Object.assign(new Error("off"), { code: "DOCX_DISABLED" }));
    const r = await post(path, { url: ON_LIST });
    expect(r.status).toBe(415);
  });

  it.each(BOTH)("%s: an Office file that cannot be parsed → 422", async (path) => {
    failWith(Object.assign(new Error("bad zip"), { code: "PPTX_PARSE_FAILED" }));
    const r = await post(path, { url: ON_LIST });
    expect(r.status).toBe(422);
  });

  it.each(BOTH)(
    "%s: an unexpected failure → a fixed 422 that says nothing about what went wrong inside",
    async (path) => {
      // The old tests here asserted a 500 "Internal server error" — written
      // against a local `res`, so they kept passing after the route stopped
      // answering that way for an analysis failure.
      const secret = "/etc/secret/internal-library-path leaked here";
      failWith(new Error(secret));
      const r = await post(path, { url: ON_LIST });
      expect(r.status).toBe(422);
      expect(r.json.code).toBe("FILE_UNREADABLE");
      expect(r.json.error).toBe("This file could not be analyzed.");
      expect(JSON.stringify(r.json)).not.toContain("secret");
      expect(JSON.stringify(r.json)).not.toContain("leaked");
    },
  );

  it("audit-url: a failure OUTSIDE the analysis → 500 'Internal server error', nothing else", async () => {
    // The report cannot be stored: the table is gone for this one request.
    db.exec("ALTER TABLE shared_reports RENAME TO shared_reports_away");
    try {
      const r = await post("/api/audit-url", { url: ON_LIST });
      expect(r.status).toBe(500);
      expect(r.json.error).toBe("Internal server error");
      expect(JSON.stringify(r.json)).not.toMatch(/shared_reports|no such table|sqlite/i);
    } finally {
      db.exec("ALTER TABLE shared_reports_away RENAME TO shared_reports");
    }
  });

  // auditFailureWiring.test.ts proves the routes CALL recordAuditFailure, on
  // a mocked audit log. These read the rows the real one wrote.
  it.each([
    ["/api/audit-url", "audit-url-failed"],
    ["/api/analyze-url", "analyze-url-failed"],
  ])(
    "%s: a timed-out analysis is recorded as %s / timeout, and as nothing else",
    async (path, eventType) => {
      failWith(Object.assign(new Error("spawnSync qpdf ETIMEDOUT"), { code: "ETIMEDOUT" }));
      await post(path, { url: ON_LIST });
      expect(auditRows()).toEqual([{ event_type: eventType, reason: "timeout", score: null }]);
    },
  );

  it.each([
    ["/api/audit-url", "audit-url-failed"],
    ["/api/analyze-url", "analyze-url-failed"],
  ])("%s: a remote 404 is recorded as %s / fetch-failed", async (path, eventType) => {
    await post(path, { url: "https://icjia.illinois.gov/missing.pdf" });
    expect(auditRows()).toEqual([{ event_type: eventType, reason: "fetch-failed", score: null }]);
  });

  it("a successful audit is recorded with its score, and a refused host is not recorded as an audit", async () => {
    await post("/api/audit-url", { url: ON_LIST });
    expect(auditRows()).toEqual([{ event_type: "audit-url", reason: null, score: 49 }]);
    db.exec("DELETE FROM audit_log");
    await post("/api/audit-url", { url: OFF_LIST });
    expect(auditRows().filter((r) => r.event_type === "audit-url")).toEqual([]);
  });

  it("audit-url: a failed analysis stores no report", async () => {
    failWith(Object.assign(new Error("bad zip"), { code: "PPTX_PARSE_FAILED" }));
    await post("/api/audit-url", { url: ON_LIST });
    expect(reportRows()).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// The two helpers, as the route exports them
// ---------------------------------------------------------------------------

describe("extractProfileScore (the route's own)", () => {
  it("reads the strict profile", () => {
    expect(
      extractProfileScore({
        overallScore: 10,
        grade: "F",
        scoreProfiles: {
          strict: { overallScore: 49, grade: "F" },
          remediation: { overallScore: 72, grade: "C" },
        },
      }),
    ).toEqual({ score: 49, grade: "F" });
  });

  it("falls back to the top-level score on a payload from before profiles existed", () => {
    expect(extractProfileScore({ overallScore: 85, grade: "B" })).toEqual({
      score: 85,
      grade: "B",
    });
  });

  it("a strict profile without a numeric score is not used", () => {
    expect(
      extractProfileScore({
        overallScore: 85,
        grade: "B",
        scoreProfiles: { strict: { overallScore: "49", grade: "F" } },
      }),
    ).toEqual({ score: 85, grade: "B" });
  });

  it("a score of 0 is a score, not a missing one", () => {
    expect(
      extractProfileScore({ scoreProfiles: { strict: { overallScore: 0, grade: "F" } } }),
    ).toEqual({ score: 0, grade: "F" });
    expect(extractProfileScore({ overallScore: 0, grade: "F" })).toEqual({ score: 0, grade: "F" });
  });

  it("a missing grade is null; a payload with neither shape is a null pair", () => {
    expect(extractProfileScore({ scoreProfiles: { strict: { overallScore: 50 } } })).toEqual({
      score: 50,
      grade: null,
    });
    expect(extractProfileScore({})).toEqual({ score: null, grade: null });
    expect(extractProfileScore(null)).toEqual({ score: null, grade: null });
    expect(extractProfileScore(undefined)).toEqual({ score: null, grade: null });
  });
});

describe("buildReportUrl (the route's own)", () => {
  const before = process.env.NODE_ENV;
  afterAll(() => {
    process.env.NODE_ENV = before;
  });

  it("the production address in production, the development address otherwise", () => {
    process.env.NODE_ENV = "production";
    expect(buildReportUrl("abc123")).toBe("https://audit.icjia.app/report/abc123");
    expect(buildReportUrl("abc123")).toBe(`${DEPLOY.PRODUCTION_URL}/report/abc123`);
    process.env.NODE_ENV = "development";
    expect(buildReportUrl("abc123")).toBe("http://localhost:5102/report/abc123");
    process.env.NODE_ENV = "test";
    expect(buildReportUrl("abc123")).toBe(`${DEPLOY.DEV_FRONTEND_URL}/report/abc123`);
  });
});
