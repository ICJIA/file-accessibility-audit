import { describe, it, expect, vi } from "vitest";
import { detectFileType } from "../services/analyzer.js";

// ---------------------------------------------------------------------------
// /api/audit-url: two behaviours of the REAL route handler that need a
// prepared database row or a prepared analysis result — a dedup hit is
// regraded before its scores are read, and a report is sanitized before it is
// stored. Everything else about the route (the approved list, the response,
// dedup, force, file names, error mapping) is in urlRoutesReal.test.ts.
// ---------------------------------------------------------------------------

vi.mock("../db/sqlite.js", () => ({
  default: { prepare: vi.fn(() => ({ get: vi.fn(), run: vi.fn() })) },
}));

vi.mock("../services/pdfAnalyzer.js", () => ({
  analyzePDF: vi.fn(),
}));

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

function makeReq(overrides: Record<string, unknown> = {}): any {
  return {
    body: {},
    query: {},
    get: vi.fn(() => undefined),
    ...overrides,
  };
}

// Express stores each router.post(path, mw1, mw2, handler) registration as a
// Layer whose `.route.stack` is the ordered list of per-handler Layers;
// `.handle` on the LAST one is the actual async route handler function
// (authMiddleware / analyzeLimiter are the earlier ones). This exercises the
// REAL route module for the F3 store-sanitize test below — not a
// reimplementation — while staying supertest-free.
function extractHandler(router: unknown, path: string): (req: any, res: any) => Promise<void> {
  const stack = (router as { stack: any[] }).stack;
  const layer = stack.find((l) => l.route?.path === path);
  if (!layer) throw new Error(`extractHandler: no route registered for ${path}`);
  const routeStack = layer.route.stack;
  return routeStack[routeStack.length - 1].handle;
}

// db.prepare/.run double that records every .run() call's args keyed by the
// exact SQL text — lets the F3 test below find the shared_reports INSERT's
// args specifically (the dedup SELECT and auditLog's audit_log INSERT also
// go through the same mocked db.prepare during the same request).
function makeSqlCapturingDb() {
  const runCallsBySql: Record<string, unknown[][]> = {};
  const prepare = vi.fn((sql: string) => ({
    get: vi.fn(() => undefined), // no dedup hit — forces the fresh-audit path
    run: vi.fn((...args: unknown[]) => {
      (runCallsBySql[sql] ??= []).push(args);
    }),
  }));
  return { db: { prepare }, runCallsBySql };
}

// ---------------------------------------------------------------------------
// What used to be here, and where it went (2026-12-04)
// ---------------------------------------------------------------------------
// About thirty tests that could not fail were removed from this file: local
// copies of extractProfileScore and buildReportUrl (both had drifted from the
// route's signatures), a local deriveFilename, a local force-flag lambda,
// SHA-256 of "hello" compared with itself, a "dedup SQL" test asserting on a
// literal array for a query that has had no email column since v1.68.0,
// property checks on object literals, and five "error mapping" tests that
// called res.status(n) themselves and then expected n.
//
// The behaviour they named is tested for real in urlRoutesReal.test.ts: the
// whole app behind a listener, with the real urlPolicy, safeFetch and
// database. Who may ask for which host, the response fields, the report link,
// dedup, force, the file name from the final address, the unsupported-type
// 422, and the timeout / disabled / unreadable mappings. Dedup against the
// engine version is in auditUrlEngineVersion.test.ts; password-protected and
// corrupt PDFs by URL are in urlAnalyzeErrors.test.ts.
// ---------------------------------------------------------------------------

describe("audit-url: unsupported-type gate, with the real detectFileType", () => {
  it("detectFileType returns null for content that matches no supported format", async () => {
    expect(await detectFileType(Buffer.from("<html>not a document</html>"))).toBeNull();
  });

  it("detectFileType identifies a real PDF header (gate is not triggered for PDFs)", async () => {
    const pdfBuf = Buffer.from("%PDF-1.4\n%rest of a pdf");
    expect(await detectFileType(pdfBuf)).toBe("pdf");
  });
});

// ---------------------------------------------------------------------------
// F3 [LOW, defense-in-depth] pre-merge re-audit finding: reports.ts's
// POST /api/reports runs sanitizeStoredReport() on a report before it is
// ever written to shared_reports (strips unsafe helpLinks[].url anywhere in
// the payload — a stored-XSS guard on the public /report/:id page).
// audit-url.ts's own shared_reports INSERT skipped that call. No exploit
// today (analyzeDocument's output isn't attacker-shaped), but the fix
// applies the SAME sanitizer here for store-boundary consistency. This
// invokes the REAL route handler (via extractHandler above), not a
// reimplementation, so it pins the actual source.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Dedup hits serve the CURRENT scoring model, not the score frozen at
// store time. The live failure (2026-08-16): the fleet-audit tool re-checked
// its inventory through this endpoint and every dedup hit returned the score
// as stored on the original audit date — pre-rework numbers — while the
// reportUrl in the SAME response leads to /report/:id, which regrades on
// read (reports.ts). One response, two eras of scoring: the fleet published
// F/30 beside a link whose page says 47/100. regradeStoredReport's contract
// is "applied wherever a stored audit is served"; this branch was the missed
// serving site. Invokes the REAL route handler against the REAL stored
// payload of "2006 Annual Report.pdf" (mvtpc) as read from production on
// 2026-08-16, reduced to its score-bearing fields — a stub would recompute
// to a different number (see severityGradeCap.test.ts's fixture note).
// ---------------------------------------------------------------------------

describe("audit-url: dedup hit regrades the stored report before extracting scores", () => {
  // Stored 2026-05-21 under the pre-2026-08-07 model as 30/F. The current
  // model recomputes 47/F: alt_text and color_contrast are notAssessed
  // (excluded), the three null-score categories count as passing, and the
  // Critical findings cap at 69 — pinned by the tsx spot-check against
  // production's served value before this test was written.
  const storedMvtpcReport = () => ({
    fileType: "pdf",
    filename: "2006%20Annual%20Report.pdf",
    pageCount: 20,
    audited: "2026-05-21T15:53:36.201Z",
    overallScore: 30,
    grade: "F",
    isScanned: false,
    executiveSummary:
      "This PDF has 2 critical issues (Heading Structure, Reading Order) and 3 moderate issues.",
    conformance: { status: "fail" },
    categories: [
      {
        id: "text_extractability",
        score: 50,
        weight: 0.2,
        notAssessed: null,
        severity: "Moderate",
      },
      { id: "title_language", score: 50, weight: 0.15, notAssessed: null, severity: "Moderate" },
      { id: "heading_structure", score: 0, weight: 0.15, notAssessed: null, severity: "Critical" },
      { id: "alt_text", score: null, weight: 0.15, notAssessed: true, severity: null },
      { id: "bookmarks", score: 45, weight: 0.05, notAssessed: null, severity: "Moderate" },
      { id: "table_markup", score: null, weight: 0.1, notAssessed: null, severity: null },
      { id: "color_contrast", score: null, weight: 0, notAssessed: true, severity: null },
      { id: "link_quality", score: null, weight: 0.05, notAssessed: null, severity: null },
      { id: "reading_order", score: 0, weight: 0.1, notAssessed: null, severity: "Critical" },
      { id: "form_accessibility", score: null, weight: 0.05, notAssessed: null, severity: null },
    ],
    scoreProfiles: {
      strict: {
        overallScore: 30,
        grade: "F",
        categories: [
          {
            id: "text_extractability",
            score: 50,
            weight: 0.2,
            notAssessed: null,
            severity: "Moderate",
          },
          {
            id: "title_language",
            score: 50,
            weight: 0.15,
            notAssessed: null,
            severity: "Moderate",
          },
          {
            id: "heading_structure",
            score: 0,
            weight: 0.15,
            notAssessed: null,
            severity: "Critical",
          },
          { id: "alt_text", score: null, weight: 0.15, notAssessed: true, severity: null },
          { id: "bookmarks", score: 45, weight: 0.05, notAssessed: null, severity: "Moderate" },
          { id: "table_markup", score: null, weight: 0.1, notAssessed: null, severity: null },
          { id: "color_contrast", score: null, weight: 0, notAssessed: true, severity: null },
          { id: "link_quality", score: null, weight: 0.05, notAssessed: null, severity: null },
          { id: "reading_order", score: 0, weight: 0.1, notAssessed: null, severity: "Critical" },
          {
            id: "form_accessibility",
            score: null,
            weight: 0.05,
            notAssessed: null,
            severity: null,
          },
        ],
      },
    },
  });

  it("returns the regraded strict score on a dedup hit, not the score frozen at store time", async () => {
    vi.resetModules();
    const dedupRow = {
      id: "a412e64aeccc2325baf799706231f901",
      report_json: JSON.stringify(storedMvtpcReport()),
      filename: "2006 Annual Report.pdf",
      expires_at: "2027-05-21T15:53:36.201Z",
    };
    vi.doMock("../db/sqlite.js", () => ({
      default: { prepare: vi.fn(() => ({ get: vi.fn(() => dedupRow), run: vi.fn() })) },
    }));
    vi.doMock("../services/analyzer.js", () => ({
      detectFileType: vi.fn().mockResolvedValue("pdf"),
      // A dedup hit must never re-analyze; throwing here pins that this
      // test exercised the cached branch and not the fresh-audit path.
      analyzeDocument: vi.fn().mockRejectedValue(new Error("dedup hit must not analyze")),
    }));
    vi.doMock("../services/safeFetch.js", () => ({
      safeFetch: vi.fn().mockResolvedValue({
        ok: true,
        buffer: Buffer.from("%PDF-1.4 minimal"),
        finalUrl: "https://icjia.illinois.gov/files/2006%20Annual%20Report.pdf",
      }),
      SafeFetchError: class SafeFetchError extends Error {},
    }));
    vi.doMock("../services/urlPolicy.js", () => ({
      isAllowedUrl: vi.fn(() => ({ ok: true })),
      sendSafeFetchError: vi.fn(),
      validateUrlForFetch: vi.fn(),
      validateUrlPublic: vi.fn(),
      FETCH_TIMEOUT_MS: 30_000,
      MAX_PDF_BYTES: 15 * 1024 * 1024,
    }));
    try {
      const { default: router } = await import("../routes/audit-url.js");
      const handler = extractHandler(router, "/audit-url");
      const req = makeReq({
        body: { url: "https://icjia.illinois.gov/files/2006%20Annual%20Report.pdf" },
      });
      const res = makeRes();
      res.locals = {};

      await handler(req, res);

      expect(res._json?.cached).toBe(true);
      expect(res._json?.reportId).toBe(dedupRow.id);
      // 2026-11-04: flagged for the privileged analyze-budget refund.
      expect(res.locals.servedFromStore).toBe(true);
      // The pinned regraded pair — what /report/:id serves for this same row.
      // Serving the stored 30 here is the bug.
      expect(res._json?.strict).toEqual({ score: 47, grade: "F" });
      expect(res._json?.practical).toEqual({ score: 47, grade: "F" });
    } finally {
      vi.doUnmock("../db/sqlite.js");
      vi.doUnmock("../services/analyzer.js");
      vi.doUnmock("../services/safeFetch.js");
      vi.doUnmock("../services/urlPolicy.js");
      vi.resetModules();
    }
  });
});

describe("audit-url: sanitizeStoredReport applied before shared_reports insert (F3, store-boundary hardening)", () => {
  it("neutralizes an unsafe helpLinks URL in the analysis result before it is persisted", async () => {
    vi.resetModules();
    const { db, runCallsBySql } = makeSqlCapturingDb();
    vi.doMock("../db/sqlite.js", () => ({ default: db }));
    vi.doMock("../services/analyzer.js", () => ({
      detectFileType: vi.fn().mockResolvedValue("pdf"),
      analyzeDocument: vi.fn().mockResolvedValue({
        overallScore: 91,
        grade: "A",
        categories: [
          {
            id: "alt_text",
            helpLinks: [{ label: "Evil", url: "javascript:alert(document.domain)" }],
          },
        ],
      }),
    }));
    vi.doMock("../services/safeFetch.js", () => ({
      safeFetch: vi.fn().mockResolvedValue({
        ok: true,
        buffer: Buffer.from("%PDF-1.4 minimal"),
        finalUrl: "https://example.gov/a.pdf",
      }),
      SafeFetchError: class SafeFetchError extends Error {},
    }));
    vi.doMock("../services/urlPolicy.js", () => ({
      isAllowedUrl: vi.fn(() => ({ ok: true })),
      sendSafeFetchError: vi.fn(),
      validateUrlForFetch: vi.fn(),
      validateUrlPublic: vi.fn(),
      FETCH_TIMEOUT_MS: 30_000,
      MAX_PDF_BYTES: 15 * 1024 * 1024,
    }));
    try {
      const { default: router } = await import("../routes/audit-url.js");
      const handler = extractHandler(router, "/audit-url");
      const req = makeReq({ body: { url: "https://example.gov/a.pdf" } });
      const res = makeRes();

      await handler(req, res);

      // Sanity: the request actually succeeded down the fresh-audit path
      // (not an error branch) before checking what got persisted.
      expect(res._json?.reportId).toBeTruthy();

      const sql = Object.keys(runCallsBySql).find((s) => s.includes("INSERT INTO shared_reports"));
      expect(sql).toBeTruthy();
      const insertArgs = runCallsBySql[sql!][0];
      // INSERT INTO shared_reports (id, filename, report_json, content_hash, expires_at)
      const storedReportJson = insertArgs[2] as string;
      const stored = JSON.parse(storedReportJson);
      expect(stored.categories[0].helpLinks).toEqual([]);
      expect(storedReportJson).not.toContain("javascript:");
    } finally {
      vi.doUnmock("../db/sqlite.js");
      vi.doUnmock("../services/analyzer.js");
      vi.doUnmock("../services/safeFetch.js");
      vi.doUnmock("../services/urlPolicy.js");
      vi.resetModules();
    }
  });

  it("a report with no unsafe URLs is stored unchanged (sanitization is a no-op on safe data)", async () => {
    vi.resetModules();
    const { db, runCallsBySql } = makeSqlCapturingDb();
    vi.doMock("../db/sqlite.js", () => ({ default: db }));
    vi.doMock("../services/analyzer.js", () => ({
      detectFileType: vi.fn().mockResolvedValue("pdf"),
      analyzeDocument: vi.fn().mockResolvedValue({
        overallScore: 100,
        grade: "A",
        categories: [
          { id: "alt_text", helpLinks: [{ label: "WCAG", url: "https://www.w3.org/WAI/" }] },
        ],
      }),
    }));
    vi.doMock("../services/safeFetch.js", () => ({
      safeFetch: vi.fn().mockResolvedValue({
        ok: true,
        buffer: Buffer.from("%PDF-1.4 minimal"),
        finalUrl: "https://example.gov/clean.pdf",
      }),
      SafeFetchError: class SafeFetchError extends Error {},
    }));
    vi.doMock("../services/urlPolicy.js", () => ({
      isAllowedUrl: vi.fn(() => ({ ok: true })),
      sendSafeFetchError: vi.fn(),
      validateUrlForFetch: vi.fn(),
      validateUrlPublic: vi.fn(),
      FETCH_TIMEOUT_MS: 30_000,
      MAX_PDF_BYTES: 15 * 1024 * 1024,
    }));
    try {
      const { default: router } = await import("../routes/audit-url.js");
      const handler = extractHandler(router, "/audit-url");
      const req = makeReq({ body: { url: "https://example.gov/clean.pdf" } });
      const res = makeRes();

      await handler(req, res);

      const sql = Object.keys(runCallsBySql).find((s) => s.includes("INSERT INTO shared_reports"));
      const stored = JSON.parse(runCallsBySql[sql!][0][2] as string);
      expect(stored.categories[0].helpLinks).toEqual([
        { label: "WCAG", url: "https://www.w3.org/WAI/" },
      ]);
    } finally {
      vi.doUnmock("../db/sqlite.js");
      vi.doUnmock("../services/analyzer.js");
      vi.doUnmock("../services/safeFetch.js");
      vi.doUnmock("../services/urlPolicy.js");
      vi.resetModules();
    }
  });
});
