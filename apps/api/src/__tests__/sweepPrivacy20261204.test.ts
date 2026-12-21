/**
 * Two things the retention sweep did not do (privacy review, 2026-12-04).
 *
 * 1. The "received" event of a repair records the file's name, and events
 *    are kept seven years while the job's row goes after 30 days. The policy
 *    said the name was deleted on the shorter schedule. Once a job's row is
 *    gone, the name is now removed from its event.
 * 2. A purged row is overwritten with zeros, but in WAL mode the overwrite
 *    sits in the -wal file until a checkpoint, and nothing ran one on
 *    purpose: the review found a purged row's text still in the main file.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmpDir = mkdtempSync(join(tmpdir(), "sweep-privacy-"));
const dbFile = join(tmpDir, "test.db");
process.env.DB_PATH = dbFile;
process.env.ACTIVITY_LOG_DIR = join(tmpDir, "logs");
process.env.REMEDIATION_ENABLED = "false";

let cleanup: typeof import("../services/remediationCleanup.js");
let db: (typeof import("../db/sqlite.js"))["default"];
let REMEDIATION: (typeof import("#config"))["REMEDIATION"];

beforeAll(async () => {
  ({ REMEDIATION } = await import("#config"));
  cleanup = await import("../services/remediationCleanup.js");
  db = (await import("../db/sqlite.js")).default;
});
afterAll(() => {
  cleanup.stopCleanupInterval();
  rmSync(tmpDir, { recursive: true, force: true });
});

const DAY = 86_400_000;
const NAME = "ZZMARKER-Pat-Example-benefits-letter.pdf";

function insertJob(id: string, ageDays: number, filename: string): void {
  const at = Date.now() - ageDays * DAY;
  db.prepare(
    `INSERT INTO remediation_jobs (id, input_filename, status, created_at, completed_at, expires_at)
     VALUES (?, ?, 'expired', ?, ?, ?)`,
  ).run(id, filename, at, at, at + DAY);
  db.prepare(
    `INSERT INTO remediation_events (job_id, event, occurred_at, details) VALUES (?, 'received', ?, ?)`,
  ).run(id, at, JSON.stringify({ filename, size_bytes: 12345, page_count: 7, input_score: 61 }));
  db.prepare(
    `INSERT INTO remediation_events (job_id, event, occurred_at, details) VALUES (?, 'verified_absent', ?, ?)`,
  ).run(id, at, JSON.stringify({ path_kind: "output" }));
}
const received = (id: string): Record<string, unknown> =>
  JSON.parse(
    (
      db
        .prepare(`SELECT details FROM remediation_events WHERE job_id = ? AND event = 'received'`)
        .get(id) as { details: string }
    ).details,
  );

describe("the retention sweep", () => {
  it("takes the file name out of a purged job's event and keeps the rest of the event", async () => {
    insertJob("old-job", REMEDIATION.JOB_ROW_RETENTION_DAYS + 5, NAME);
    insertJob("recent-job", 1, "recent-" + NAME);

    const result = await cleanup.runCleanup();

    expect(result.errors).toEqual([]);
    expect(result.purgedJobs).toBe(1);
    expect(result.eventFilenamesBlanked).toBe(1);
    // The old job: its row is gone, its event stays, without the name.
    expect(received("old-job")).toEqual({ size_bytes: 12345, page_count: 7, input_score: 61 });
    // A job whose row still exists keeps its name: the report page shows it.
    expect(received("recent-job").filename).toBe("recent-" + NAME);
    // Other events of the old job are untouched.
    expect(
      (
        db
          .prepare(`SELECT COUNT(*) AS c FROM remediation_events WHERE job_id = 'old-job'`)
          .get() as { c: number }
      ).c,
    ).toBe(2);
  });

  it("after the sweep the purged name is in neither the database file nor its write-ahead log", async () => {
    const result = await cleanup.runCleanup(); // nothing left to purge: no checkpoint needed
    expect(result.walCheckpointed).toBe(false);

    insertJob("second-old", REMEDIATION.JOB_ROW_RETENTION_DAYS + 5, "SECOND-" + NAME);
    const swept = await cleanup.runCleanup();
    expect(swept.walCheckpointed).toBe(true);

    const main = readFileSync(dbFile).toString("latin1");
    let wal = "";
    try {
      wal = readFileSync(dbFile + "-wal").toString("latin1");
    } catch {
      // truncated away: nothing to read
    }
    expect(main).not.toContain("SECOND-ZZMARKER");
    expect(wal).not.toContain("SECOND-ZZMARKER");
    // The first job's name went the same way in the first sweep.
    expect(main.split("recent-" + NAME).join("")).not.toContain("ZZMARKER-Pat-Example");
  });

  it("a second sweep finds nothing more to blank", async () => {
    expect((await cleanup.runCleanup()).eventFilenamesBlanked).toBe(0);
  });

  it("a checkpoint another reader held up is owed, and done at the next sweep that can", async () => {
    // It does not throw: it answers busy = 1. The sweep used to record it as
    // done, and tried again only when a later sweep deleted something.
    const Database = (await import("better-sqlite3")).default;
    const reader = new Database(dbFile, { readonly: true });
    const wait = db.pragma("busy_timeout", { simple: true });
    db.pragma("busy_timeout = 50");
    try {
      insertJob("held-up", REMEDIATION.JOB_ROW_RETENTION_DAYS + 5, "held-up-" + NAME);
      reader.exec("BEGIN");
      reader.prepare("SELECT COUNT(*) FROM remediation_jobs").get();
      const blocked = await cleanup.runCleanup();
      expect(blocked.purgedJobs).toBe(1);
      expect(blocked.walCheckpointed).toBeFalsy();
      reader.exec("COMMIT");

      const next = await cleanup.runCleanup();
      expect(next.purgedJobs).toBe(0); // nothing new to delete
      expect(next.walCheckpointed).toBe(true);
      expect(readFileSync(dbFile).includes("held-up-" + NAME)).toBe(false);
      expect((await cleanup.runCleanup()).walCheckpointed).toBeFalsy(); // nothing owed
    } finally {
      reader.close();
      db.pragma(`busy_timeout = ${wait}`);
    }
  });
});
