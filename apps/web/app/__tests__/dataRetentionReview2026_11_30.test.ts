/**
 * Data-retention policy v1.23 — the 2026-11-30 full review against the code.
 *
 * The review found limits the software did not strictly keep, things the
 * policy left out, and descriptions that had gone stale. The behaviour is
 * pinned beside the code (apps/api: analyzeJobSweepTimer, backupSetAsideAge,
 * secureDelete, auditLogSanitize, tempFiles). These tests pin the WORDS to the same facts, so the page and
 * the software cannot drift apart again without one of them failing.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { ANALYZE_JOB, RETENTION, TEMP_FILES } from "../../../../audit.config";

const ROOT = resolve(__dirname, "../../../..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf-8").replace(/\s+/g, " ");
const sec = (n: string) => read(`apps/web/app/components/dataRetention/${n}.vue`);
const PAGE = read("apps/web/app/pages/data-retention.vue");
const S1 = sec("Section01Scope");
const S2 = sec("Section02AuditFlow");
const S7 = sec("Section07RetentionTable");
const S8 = sec("Section08Stored");
const S8A = sec("Section08aStorageVerification");

describe("review dates", () => {
  it("the header shows a last-reviewed date, and § 8a carries the same one", () => {
    const reviewed = PAGE.match(/const POLICY_REVIEWED = "(\d{4}-\d{2}-\d{2})"/)?.[1];
    expect(reviewed).toBe("2026-11-30");
    expect(PAGE).toMatch(/Last reviewed against the code[\s\S]{0,160}POLICY_REVIEWED/);
    expect(PAGE).toContain(`(re-verified ${reviewed})`);
    expect(S8A).toContain(`re-verified ${reviewed} against tool`);
    expect(S8A).toContain(`re-run ${reviewed}`);
  });
});

describe("limits the page states are the limits the software keeps", () => {
  it("uncollected report: 10 minutes, enforced by a timer", () => {
    expect(ANALYZE_JOB.TTL_MS).toBe(10 * 60_000);
    expect(S2).toMatch(/at most 10 minutes/);
    expect(S2).toMatch(/a timer enforces that limit/);
  });

  it("leftover temp copy: 15 minutes old at a 5-minute sweep — 'about 20 minutes'", () => {
    expect(TEMP_FILES.MAX_AGE_MS + RETENTION.SWEEP_INTERVAL_MS).toBe(20 * 60_000);
    expect(S2).toMatch(/gone within about 20 minutes/);
    expect(S2).toMatch(/ran past its time or memory limit/);
  });

  it("other copies of the database: 5 days, the script's default", () => {
    const script = read("scripts/backup-db.sh");
    expect(script).toMatch(/BACKUP_SET_ASIDE_MAX_AGE_DAYS:-5/);
    expect(S7).toMatch(/BACKUP_SET_ASIDE_MAX_AGE_DAYS/);
    expect(S7).toMatch(/none older than 5 days/);
    expect(read("rebuild.sh")).toMatch(/REBUILD_SNAPSHOT_KEEP:-3/);
    expect(S7).toMatch(/3 newest pre-update snapshots/);
  });

  it("the sweep's task count matches the code's own list", () => {
    const sweep = read("apps/api/src/services/retentionSweep.ts");
    // Each task runs in its own try block and names itself in the result.
    const steps = new Set([...sweep.matchAll(/step: "(\w+)"/g)].map((m) => m[1]!));
    steps.delete("walCheckpoint"); // finishes the deletions; not a task of its own
    expect(steps.size).toBe(10);
    expect(S7).toMatch(/performs ten tasks/);
  });

  it("process-log retention matches the runbook's setting", () => {
    expect(read("docs/runbook.md")).toMatch(/pm2-logrotate:retain 14/);
    expect(S7).toMatch(/14 rotations/);
  });
});

describe("things the page now accounts for", () => {
  it("§ 1 and § 7 name the hosting provider's whole-disk backups; nothing says no backup leaves the server", () => {
    expect(S1).toMatch(/backed up daily by the hosting provider/);
    expect(S7).toMatch(/Whole-server disk backups \(DigitalOcean/);
    // The period the owner stated on 2026-11-30: daily, each kept 7 days.
    expect(S7).toMatch(/each is kept 7 days/);
    expect(S1).toMatch(/each backup kept 7 days/);
    for (const s of [S1, S7, S8, S8A]) {
      expect(s).not.toMatch(/No content is replicated to external storage/);
      expect(s).not.toMatch(/>No backups leave the server</);
    }
  });

  it("§ 2 covers documents and pages checked by address, and the browser profile folder", () => {
    expect(S2).toMatch(/checked by address/);
    expect(S2).toMatch(/temporary profile folder/);
    expect(S8A).toMatch(/temporary profile folder/);
  });

  it("§ 8 lists what the browser's local storage keeps", () => {
    expect(S8).toMatch(/local storage/);
    expect(S8).toMatch(/announcement banners you have dismissed/);
    expect(S8).toMatch(/light or dark theme/);
    // …and the keys really are in local storage.
    expect(read("apps/web/app/components/AnnouncementBanner.vue")).toMatch(/localStorage\.setItem/);
  });

  it("§ 7 says a purged row is overwritten, and the code turns that on", () => {
    expect(S7).toMatch(/overwrites a deleted row with zeros/);
    expect(read("apps/api/src/db/sqlite.ts")).toMatch(/enableSecureDelete\(db\)/);
    expect(read("apps/api/src/index.ts")).toMatch(/compactOnce\(db\)/);
  });
});

describe("descriptions corrected", () => {
  it("§ 8a no longer says no log line carries an address", () => {
    expect(S8A).not.toMatch(/none interpolates a filename, an address/);
    expect(S8A).toMatch(/never its token/);
  });
});
