/**
 * Stored reports cannot be multiplied (2026-12-04).
 *
 * A security review: posting the SAME sealed result twice to /api/reports
 * gave two ids — the seal carries no time and no nonce, so one result could
 * be stored again and again, each copy kept a year. And /api/audit-url-page
 * looked a page up by the hash of the address exactly as typed, so `?rt1`,
 * `?rt2`, `#a`, `#b` … each started a browser and stored another report.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RATE_LIMITS } from "#config";

const tmpDir = mkdtempSync(join(tmpdir(), "stored-report-growth-"));
process.env.DB_PATH = join(tmpDir, "audit.db");

let db: (typeof import("../db/sqlite.js"))["default"];
let reports: (typeof import("../routes/reports.js"))["default"];
let sealReport: (typeof import("../services/reportSeal.js"))["sealReport"];
let pageIdentity: (typeof import("../routes/audit-url-page.js"))["pageIdentity"];

beforeAll(async () => {
  db = (await import("../db/sqlite.js")).default;
  reports = (await import("../routes/reports.js")).default;
  ({ sealReport } = await import("../services/reportSeal.js"));
  ({ pageIdentity } = await import("../routes/audit-url-page.js"));
});

function handlerOf(r: any, path: string, method: string) {
  const layer = r.stack.find((l: any) => l.route?.path === path && l.route?.methods?.[method]);
  return layer.route.stack[layer.route.stack.length - 1].handle;
}
function makeRes() {
  const res: any = {
    _status: 200,
    _json: undefined as any,
    status(c: number) {
      res._status = c;
      return res;
    },
    json(b: unknown) {
      res._json = b;
      return res;
    },
  };
  return res;
}
const result = (filename: string, score: number) =>
  sealReport({
    filename,
    overallScore: score,
    grade: "B",
    fileType: "pdf",
    pageCount: 3,
    categories: [],
  } as any);
const rows = () =>
  (db.prepare("SELECT COUNT(*) AS n FROM shared_reports").get() as any).n as number;

describe("POST /api/reports: one result, one link", () => {
  it("the same sealed result posted again returns the link that already exists", () => {
    const post = handlerOf(reports, "/reports", "post");
    const sealed = result("budget.pdf", 84);

    const first = makeRes();
    post({ body: { report: sealed } }, first);
    expect(first._status).toBe(200);
    expect(first._json.id).toMatch(/^[a-f0-9]{32}$/);
    expect(rows()).toBe(1);

    for (let i = 0; i < 5; i++) {
      const again = makeRes();
      post({ body: { report: sealed } }, again);
      expect(again._status).toBe(200);
      expect(again._json.id).toBe(first._json.id);
      expect(again._json.expiresAt).toBe(first._json.expiresAt);
    }
    expect(rows()).toBe(1);
  });

  it("a different result gets its own link", () => {
    const post = handlerOf(reports, "/reports", "post");
    const before = rows();
    const a = makeRes();
    post({ body: { report: result("budget.pdf", 85) } }, a);
    const b = makeRes();
    post({ body: { report: result("minutes.pdf", 84) } }, b);
    expect(a._json.id).not.toBe(b._json.id);
    expect(rows()).toBe(before + 2);
  });

  it("an expired copy is not handed out again: the result is stored afresh", () => {
    const post = handlerOf(reports, "/reports", "post");
    const sealed = result("old.pdf", 70);
    const first = makeRes();
    post({ body: { report: sealed } }, first);
    db.prepare("UPDATE shared_reports SET expires_at = ? WHERE id = ?").run(
      new Date(Date.now() - 1000).toISOString(),
      first._json.id,
    );
    const second = makeRes();
    post({ body: { report: sealed } }, second);
    expect(second._json.id).not.toBe(first._json.id);
  });

  it("what is remembered is a hash of the seal, marked so it cannot be taken for a document's hash; the seal itself is not stored", () => {
    const row = db
      .prepare("SELECT content_hash, report_json FROM shared_reports ORDER BY created_at LIMIT 1")
      .get() as { content_hash: string; report_json: string };
    expect(row.content_hash).toMatch(/^seal:[a-f0-9]{64}$/);
    expect(JSON.parse(row.report_json).seal).toBeUndefined();
  });

  it("a forged or unsealed result is still refused", () => {
    const post = handlerOf(reports, "/reports", "post");
    const forged = { ...result("budget.pdf", 84), overallScore: 100 };
    const res = makeRes();
    post({ body: { report: forged } }, res);
    expect(res._status).toBe(400);
  });
});

describe("a web page has one identity however its address is typed", () => {
  it("the part after # and the order of the query do not make a new page", () => {
    const base = pageIdentity("https://icjia.illinois.gov/about");
    expect(pageIdentity("https://icjia.illinois.gov/about#team")).toBe(base);
    expect(pageIdentity("https://ICJIA.illinois.gov:443/about#x")).toBe(base);
    expect(pageIdentity("https://icjia.illinois.gov/a?b=2&a=1#x")).toBe(
      pageIdentity("https://icjia.illinois.gov/a?a=1&b=2"),
    );
  });

  it("a different query is a different page", () => {
    expect(pageIdentity("https://icjia.illinois.gov/doc?id=7")).not.toBe(
      pageIdentity("https://icjia.illinois.gov/doc?id=8"),
    );
  });

  it("something that is not an address is passed through for the validator to refuse", () => {
    expect(pageIdentity("not a url")).toBe("not a url");
  });

  it("the route looks a page up by its identity, still finds reports stored under the old hash, and has its own allowance", () => {
    const src = readFileSync(join(__dirname, "../routes/audit-url-page.ts"), "utf8");
    expect(src).toContain("const contentHash = sha256(pageIdentity(url));");
    expect(src).toContain("const legacyHash = sha256(url);");
    expect(src).toMatch(/content_hash IN \(\?, \?\)/);
    expect(src).toMatch(/analyzeLimiter,[\s\S]{0,400}pageAuditLimiter,/);
    expect(RATE_LIMITS.pageAudit.anon).toBe(30);
    expect(RATE_LIMITS.pageAudit.anon).toBeLessThan(RATE_LIMITS.analyze.anon);
  });
});
