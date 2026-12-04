/**
 * Saved reports of one document: the newest two are kept (owner's decision,
 * 2026-12-04).
 *
 * /api/audit-url stores a report per document PER ENGINE VERSION, each kept
 * about 395 days, so every release followed by a fleet re-run added the whole
 * fleet again. Production held 18,610 reports for 9,563 documents (770 MB of
 * report text; one document had 19) when this was measured.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmpDir = mkdtempSync(join(tmpdir(), "superseded-reports-"));
process.env.DB_PATH = join(tmpDir, "test.db");
process.env.ACTIVITY_LOG_DIR = join(tmpDir, "logs");
process.env.REMEDIATION_ENABLED = "false";

let cleanup: typeof import("../services/remediationCleanup.js");
let db: (typeof import("../db/sqlite.js"))["default"];
let SHARED_REPORTS: (typeof import("#config"))["SHARED_REPORTS"];

beforeAll(async () => {
  ({ SHARED_REPORTS } = await import("#config"));
  cleanup = await import("../services/remediationCleanup.js");
  db = (await import("../db/sqlite.js")).default;
});
afterAll(() => {
  cleanup.stopCleanupInterval();
  rmSync(tmpDir, { recursive: true, force: true });
});
beforeEach(() => db.exec("DELETE FROM shared_reports"));

let n = 0;
function store(hash: string | null, label: string, engine = "1.0.0"): string {
  const id = (n++).toString(16).padStart(32, "0");
  db.prepare(
    `INSERT INTO shared_reports (id, filename, report_json, content_hash, expires_at, engine_version)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    `${label}.pdf`,
    JSON.stringify({ filename: `${label}.pdf`, label }),
    hash,
    new Date(Date.now() + 300 * 86_400_000).toISOString(),
    engine,
  );
  return id;
}
const left = (): string[] =>
  (
    db.prepare("SELECT filename FROM shared_reports ORDER BY rowid").all() as { filename: string }[]
  ).map((r) => r.filename.replace(".pdf", ""));

describe("the retention sweep keeps the newest two reports of each document", () => {
  it("is set to two", () => {
    expect(SHARED_REPORTS.KEEP_PER_DOCUMENT).toBe(2);
  });

  it("removes the older reports of a document that has more than two, and nothing else", async () => {
    for (const v of ["v1", "v2", "v3", "v4", "v5"]) store("hash-A", `A-${v}`, v);
    store("hash-B", "B-v1");
    store("hash-B", "B-v2");
    store("hash-C", "C-only");

    const result = await cleanup.runCleanup();

    expect(result.errors).toEqual([]);
    expect(result.supersededReports).toBe(3);
    expect(left()).toEqual(["A-v4", "A-v5", "B-v1", "B-v2", "C-only"]);
    expect(cleanup.summarizeCleanup(result)).toContain("superseded reports removed: 3");
  });

  it("never touches a report someone saved by hand, or an old row with no fingerprint", async () => {
    // Hand-saved reports each carry their own "seal:" fingerprint; even three
    // that somehow shared one are not this rule's business.
    for (const i of [1, 2, 3]) store("seal:" + "a".repeat(64), `saved-${i}`);
    for (const i of [1, 2, 3]) store(null, `no-hash-${i}`);
    for (const i of [1, 2, 3]) store("", `empty-hash-${i}`);

    const result = await cleanup.runCleanup();

    expect(result.supersededReports).toBe(0);
    expect(left()).toHaveLength(9);
  });

  it("a web page's reports follow the same rule (their fingerprint is the page's address)", async () => {
    for (const i of [1, 2, 3, 4]) store("page-hash", `page-run-${i}`);
    await cleanup.runCleanup();
    expect(left()).toEqual(["page-run-3", "page-run-4"]);
  });

  it("takes at most one batch per sweep and finishes over the next ones", async () => {
    const many = SHARED_REPORTS.SUPERSEDED_BATCH + 40;
    for (let i = 0; i < many + 2; i++) store("hash-big", `big-${i}`);

    const first = await cleanup.runCleanup();
    expect(first.supersededReports).toBe(SHARED_REPORTS.SUPERSEDED_BATCH);
    const second = await cleanup.runCleanup();
    expect(second.supersededReports).toBe(40);
    const third = await cleanup.runCleanup();
    expect(third.supersededReports).toBe(0);
    expect(left()).toEqual([`big-${many}`, `big-${many + 1}`]);
  });

  it("chooses from the index alone — it does not read the reports to decide", () => {
    const plan = db
      .prepare(
        `EXPLAIN QUERY PLAN
         SELECT rowid FROM (
           SELECT rowid, ROW_NUMBER() OVER (PARTITION BY content_hash ORDER BY rowid DESC) AS place
             FROM shared_reports
            WHERE content_hash IS NOT NULL AND content_hash != '' AND content_hash NOT LIKE 'seal:%'
         ) WHERE place > 2`,
      )
      .all() as { detail: string }[];
    const text = plan.map((p) => p.detail).join(" | ");
    expect(text).toMatch(/COVERING INDEX idx_shared_reports_dedup/);
  });
});
