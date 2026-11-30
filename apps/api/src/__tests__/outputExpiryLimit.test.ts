/**
 * A repaired PDF never outlives REMEDIATION.OUTPUT_TTL_MS (data-retention
 * review 2026-11-30). The 5-minute sweep used to be the only thing enforcing
 * the limit, so a file could sit on disk for up to 35 minutes against a
 * published 30. expireOutputs runs every EXPIRY_CHECK_INTERVAL_MS and deletes
 * whatever would pass its limit before the next check.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmpDir = mkdtempSync(join(tmpdir(), "output-expiry-"));
process.env.DB_PATH = join(tmpDir, "test.db");
process.env.ACTIVITY_LOG_DIR = join(tmpDir, "logs");

let cleanup: typeof import("../services/remediationCleanup.js");
let jobs: typeof import("../services/remediationJobs.js");
let events: typeof import("../services/remediationEvents.js");
let REMEDIATION: (typeof import("#config"))["REMEDIATION"];

beforeAll(async () => {
  ({ REMEDIATION } = await import("#config"));
  cleanup = await import("../services/remediationCleanup.js");
  jobs = await import("../services/remediationJobs.js");
  events = await import("../services/remediationEvents.js");
});
afterAll(() => {
  cleanup.stopCleanupInterval();
  rmSync(tmpDir, { recursive: true, force: true });
});

function completedJob(): { id: string; file: string; completedAt: number } {
  const { job } = jobs.createJob({
    inputFilename: "a.pdf",
    contentHash: "0".repeat(64),
    pageCount: 1,
  });
  const dir = join(tmpDir, "out");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${job.id}.pdf`);
  writeFileSync(file, "%PDF-1.7 repaired");
  const before = Date.now();
  jobs.setComplete(job.id, file);
  return { id: job.id, file, completedAt: before };
}

describe("the 30-minute limit on a repaired PDF is a true maximum", () => {
  it("the published numbers: 30 minutes, checked every 30 seconds", () => {
    expect(REMEDIATION.OUTPUT_TTL_MS).toBe(30 * 60_000);
    expect(REMEDIATION.EXPIRY_CHECK_INTERVAL_MS).toBe(30_000);
    expect(REMEDIATION.EXPIRY_CHECK_INTERVAL_MS).toBeLessThan(REMEDIATION.CLEANUP_INTERVAL_MS);
  });

  it("a check well before the limit leaves the file alone", async () => {
    const j = completedJob();
    const r = await cleanup.expireOutputs(j.completedAt + 10 * 60_000);
    expect(r.expired).toBe(0);
    expect(existsSync(j.file)).toBe(true);
    rmSync(j.file);
  });

  it("the last check before the limit deletes it — so no check ever finds it past 30 minutes", async () => {
    const j = completedJob();
    const limit = jobs.getJob(j.id)!.expiresAt;
    // One check interval is the longest gap between two looks. A check that
    // lands anywhere in the final interval must already delete the file.
    const lastCheck = limit - REMEDIATION.EXPIRY_CHECK_INTERVAL_MS + 1;
    const r = await cleanup.expireOutputs(lastCheck);
    expect(r.expired).toBeGreaterThanOrEqual(1);
    expect(existsSync(j.file)).toBe(false);
    expect(jobs.getJob(j.id)!.status).toBe("expired");
    const names = events.getEventsForJob(j.id).map((e) => e.event);
    expect(names).toEqual(expect.arrayContaining(["output_deleted", "verified_absent", "expired"]));
  });

  it("and the check just before THAT one does not (the window is cut by at most one interval)", async () => {
    const j = completedJob();
    const limit = jobs.getJob(j.id)!.expiresAt;
    const r = await cleanup.expireOutputs(limit - REMEDIATION.EXPIRY_CHECK_INTERVAL_MS - 1000);
    expect(r.expired).toBe(0);
    expect(existsSync(j.file)).toBe(true);
    rmSync(j.file);
  });

  it("the full sweep still runs the same step", async () => {
    const j = completedJob();
    const realNow = Date.now;
    Date.now = () => realNow() + REMEDIATION.OUTPUT_TTL_MS;
    try {
      const result = await cleanup.runCleanup();
      expect(result.expiredOutputs).toBeGreaterThanOrEqual(1);
    } finally {
      Date.now = realNow;
    }
    expect(existsSync(j.file)).toBe(false);
  });
});
