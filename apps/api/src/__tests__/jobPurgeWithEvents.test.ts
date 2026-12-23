/**
 * The retention sweep's purge of old repair jobs (rows past
 * OLD_REPAIR_JOB_DAYS) had failed on every run since remediation_events
 * gained rows: the events table carried a FOREIGN KEY to remediation_jobs,
 * the API runs with foreign_keys = ON, and the events are kept for
 * OLD_REPAIR_EVENT_DAYS (7 years), so any job old enough to purge still
 * had events and SQLite rejected the whole DELETE. Nothing reported it until
 * v1.88.1's sweep summary did (production, 2026-08-23: "purge_jobs: FOREIGN
 * KEY constraint failed"; 62 finished jobs, the oldest 97 days old against a
 * 30-day policy).
 *
 * Migration 15 rebuilds remediation_events without the constraint: the events
 * ARE the standalone audit trail the policy describes and outlive their job
 * by design. This pins the outcome end to end against the real sweep on a
 * real file-backed database: the job row goes, its events stay, the summary
 * line comes back clean.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmpDir = mkdtempSync(join(tmpdir(), "job-purge-events-"));
process.env.DB_PATH = join(tmpDir, "test.db");
process.env.ACTIVITY_LOG_DIR = join(tmpDir, "logs");

let cleanup: typeof import("../services/retentionSweep.js");
let db: (typeof import("../db/sqlite.js"))["default"];
let RETENTION: (typeof import("#config"))["RETENTION"];

beforeAll(async () => {
  ({ RETENTION } = await import("#config"));
  cleanup = await import("../services/retentionSweep.js");
  db = (await import("../db/sqlite.js")).default;
});
afterAll(() => {
  cleanup.stopCleanupInterval();
  rmSync(tmpDir, { recursive: true, force: true });
});

const DAY = 86_400_000;

function insertJob(id: string, status: "expired" | "failed" | "complete", ageDays: number): void {
  const at = Date.now() - ageDays * DAY;
  db.prepare(
    `INSERT INTO remediation_jobs (id, input_filename, status, created_at, completed_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, `${id}.pdf`, status, at, at, at + DAY);
  for (const event of ["received", "processing_started", "verified_absent"]) {
    db.prepare(
      `INSERT INTO remediation_events (job_id, event, occurred_at, details) VALUES (?, ?, ?, ?)`,
    ).run(id, event, at, JSON.stringify({ note: `${id}:${event}` }));
  }
}

const eventsFor = (id: string): number =>
  (
    db.prepare(`SELECT COUNT(*) AS c FROM remediation_events WHERE job_id = ?`).get(id) as {
      c: number;
    }
  ).c;
const jobExists = (id: string): boolean =>
  db.prepare(`SELECT 1 FROM remediation_jobs WHERE id = ?`).get(id) !== undefined;

describe("retention sweep: old repair jobs purge even though their events are kept", () => {
  it("removes a job past OLD_REPAIR_JOB_DAYS, keeps its events, and reports no error", async () => {
    insertJob("old-expired", "expired", RETENTION.OLD_REPAIR_JOB_DAYS + 10);
    insertJob("old-failed", "failed", RETENTION.OLD_REPAIR_JOB_DAYS + 60);
    insertJob("recent-complete", "complete", 1);
    expect(eventsFor("old-expired")).toBe(3);

    const result = await cleanup.runCleanup();

    expect(result.errors.filter((e) => e.step === "purge_jobs")).toEqual([]);
    expect(result.purgedJobs).toBe(2);
    expect(jobExists("old-expired")).toBe(false);
    expect(jobExists("old-failed")).toBe(false);
    expect(jobExists("recent-complete")).toBe(true);
    // The audit trail outlives the job by policy (OLD_REPAIR_EVENT_DAYS).
    expect(eventsFor("old-expired")).toBe(3);
    expect(eventsFor("old-failed")).toBe(3);
    expect(cleanup.summarizeCleanup(result)).toMatch(/· errors: 0$/);
  });

  it("a job that never finished goes too: no worker exists to finish it", async () => {
    const at = Date.now() - (RETENTION.OLD_REPAIR_JOB_DAYS + 1) * DAY;
    db.prepare(
      `INSERT INTO remediation_jobs (id, input_filename, status, created_at, expires_at)
       VALUES ('left-running', 'x.pdf', 'running', ?, ?)`,
    ).run(at, at);
    expect((await cleanup.runCleanup()).purgedJobs).toBe(1);
    expect(jobExists("left-running")).toBe(false);
  });

  it("a job folder still on disk is deleted, and nothing else in that directory is", async () => {
    // Beside the test database, where RETENTION.OLD_REPAIR_DIR points.
    const dir = join(tmpDir, "remediation");
    expect(RETENTION.OLD_REPAIR_DIR).toBe(dir);
    const job = join(dir, "0f8b7a52-6d1c-4e0b-9a53-2f4f7c1d9e10");
    mkdirSync(join(job, "work"), { recursive: true });
    writeFileSync(join(job, "work", "input.pdf"), "%PDF-1.4");
    mkdirSync(join(dir, "something-else"));
    writeFileSync(join(dir, "notes.txt"), "kept");
    const result = await cleanup.runCleanup();
    expect(result.errors).toEqual([]);
    expect(result.oldRepairDirs).toBe(1);
    expect(readdirSync(dir).sort()).toEqual(["notes.txt", "something-else"]);
  });

  it("the next sweep purges nothing new and stays clean", async () => {
    const result = await cleanup.runCleanup();
    expect(result.purgedJobs).toBe(0);
    expect(result.errors).toEqual([]);
  });
});
