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
function store(hash: string | null, label: string, engine: string | null = "1.0.0"): string {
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

describe("the retention sweep keeps a document's reports from its two newest engine versions", () => {
  it("is set to two", () => {
    expect(SHARED_REPORTS.KEEP_PER_DOCUMENT).toBe(2);
  });

  it("removes the reports from older versions of a document, and nothing else", async () => {
    for (const v of ["1.1.0", "1.2.0", "1.3.0", "1.4.0", "1.5.0"]) store("hash-A", `A-${v}`, v);
    store("hash-B", "B-1.4.0", "1.4.0");
    store("hash-B", "B-1.5.0", "1.5.0");
    store("hash-C", "C-only", "1.1.0");

    const result = await cleanup.runCleanup();

    expect(result.errors).toEqual([]);
    expect(result.supersededReports).toBe(3);
    expect(left()).toEqual(["A-1.4.0", "A-1.5.0", "B-1.4.0", "B-1.5.0", "C-only"]);
    expect(cleanup.summarizeCleanup(result)).toContain("superseded reports removed: 3");
  });

  it("several reports from the SAME version are all kept: adding rows cannot push a report out", async () => {
    // The fleet's two reports of a document…
    store("hash-F", "fleet-1.4.0", "1.4.0");
    store("hash-F", "fleet-1.5.0", "1.5.0");
    // …and then someone adds the same document again and again. Every row
    // they can add carries the version that is running.
    for (let i = 0; i < 6; i++) store("hash-F", `added-${i}`, "1.5.0");

    const result = await cleanup.runCleanup();

    expect(result.supersededReports).toBe(0);
    expect(left()).toContain("fleet-1.4.0");
    expect(left()).toContain("fleet-1.5.0");
    expect(left()).toHaveLength(8);
  });

  it("a report from a NEW version retires the oldest version, which is the rule working", async () => {
    store("hash-G", "g-1.3.0", "1.3.0");
    store("hash-G", "g-1.4.0", "1.4.0");
    store("hash-G", "g-1.5.0", "1.5.0");
    await cleanup.runCleanup();
    expect(left()).toEqual(["g-1.4.0", "g-1.5.0"]);
  });

  it("a report from before versions were recorded counts as a version of its own", async () => {
    // Production on 2026-12-04: every stored report was one of these.
    for (const i of [1, 2, 3, 4, 5]) store("hash-H", `h-old-${i}`, null);
    await cleanup.runCleanup();
    expect(left()).toEqual(["h-old-4", "h-old-5"]);
  });

  it("old and new together: the two newest win, whichever kind they are", async () => {
    store("hash-I", "i-old-1", null);
    store("hash-I", "i-old-2", null);
    store("hash-I", "i-1.5.0", "1.5.0");
    await cleanup.runCleanup();
    expect(left()).toEqual(["i-old-2", "i-1.5.0"]);
  });

  it("never touches a report someone saved by hand, or an old row with no fingerprint", async () => {
    let v = 0;
    for (const i of [1, 2, 3]) store("seal:" + "a".repeat(64), `saved-${i}`, `1.${v++}.0`);
    for (const i of [1, 2, 3]) store(null, `no-hash-${i}`, `1.${v++}.0`);
    for (const i of [1, 2, 3]) store("", `empty-hash-${i}`, `1.${v++}.0`);

    const result = await cleanup.runCleanup();

    expect(result.supersededReports).toBe(0);
    expect(left()).toHaveLength(9);
  });

  it("a web page's reports follow the same rule, and requests arriving together cannot push one out", async () => {
    // Older page reports, stored before page audits recorded a version.
    store("page-hash", "page-old-1", null);
    store("page-hash", "page-old-2", null);
    // Five requests for the same page at once, each storing a report: all
    // carry the running version, so they are ONE version.
    for (let i = 0; i < 5; i++) store("page-hash", `page-now-${i}`, "1.9.0");
    await cleanup.runCleanup();
    expect(left()).toContain("page-old-2");
    expect(left()).not.toContain("page-old-1");
    expect(left().filter((l) => l.startsWith("page-now-"))).toHaveLength(5);
  });

  it("the page-audit route records the version it stored a report with", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(join(__dirname, "../routes/audit-url-page.ts"), "utf8");
    expect(src).toMatch(
      /INSERT INTO shared_reports \(id, filename, report_json, content_hash, expires_at, engine_version\)/,
    );
    expect(src).toMatch(/reportExpiresAt,\s+engineVersion\(\),/);
  });

  it("takes at most one batch per sweep and finishes over the next ones", async () => {
    const many = SHARED_REPORTS.SUPERSEDED_BATCH + 40;
    for (let i = 0; i < many + 2; i++) store("hash-big", `big-${i}`, `1.${i}.0`);

    const first = await cleanup.runCleanup();
    expect(first.supersededReports).toBe(SHARED_REPORTS.SUPERSEDED_BATCH);
    const second = await cleanup.runCleanup();
    expect(second.supersededReports).toBe(40);
    const third = await cleanup.runCleanup();
    expect(third.supersededReports).toBe(0);
    expect(left()).toEqual([`big-${many}`, `big-${many + 1}`]);
  });

  it("decides from the index alone — it does not read the reports to choose", () => {
    const plan = db
      .prepare(
        `EXPLAIN QUERY PLAN
         SELECT content_hash, COALESCE(engine_version, 'unversioned-' || rowid) AS version,
                DENSE_RANK() OVER (PARTITION BY content_hash ORDER BY MAX(rowid) DESC) AS place
           FROM shared_reports
          WHERE content_hash IS NOT NULL AND content_hash != '' AND content_hash NOT LIKE 'seal:%'
          GROUP BY content_hash, COALESCE(engine_version, 'unversioned-' || rowid)`,
      )
      .all() as { detail: string }[];
    expect(plan.map((p) => p.detail).join(" | ")).toMatch(
      /COVERING INDEX idx_shared_reports_versions/,
    );
  });
});

describe("/api/bulk-from-inventory reuses the report this version already stored", () => {
  it("looks for one before storing, and stores only when there is none", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(join(__dirname, "../routes/bulk-from-inventory.ts"), "utf8");
    expect(src).toMatch(/WHERE content_hash = \? AND expires_at > \? AND engine_version = \?/);
    expect(src).toMatch(/const id = already\?\.id \?\? crypto\.randomBytes/);
    expect(src).toMatch(/if \(!already\)\s+db\s*\.prepare\(/);
  });
});
