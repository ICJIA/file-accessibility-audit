/**
 * The application's retention sweep. Runs on API startup and on an interval
 * (RETENTION.SWEEP_INTERVAL_MS). In order:
 *
 *   1. Old repair records. Until v1.203.0 this service could also repair a
 *      PDF; that feature was removed in v1.208.0, and nothing writes these
 *      any more. What it left is still deleted at the published limits:
 *      job rows after OLD_REPAIR_JOB_DAYS, event rows after
 *      OLD_REPAIR_EVENT_DAYS, a file name in an event as soon as its job's
 *      row is gone, and any job folder still on disk.
 *   2. audit_log rows past AUDIT_LOG_RETENTION_DAYS.
 *   3. Saved reports that newer engine versions have replaced, then
 *      shared_reports rows past EXPIRY_DAYS + PURGE_GRACE_DAYS. The grace
 *      window keeps the read gate's 410 "link has expired" answer alive for a
 *      while before the row is deleted for good.
 *   4. The daily activity export — one CSV per complete local day of
 *      audit_log rows, into <repo-root>/logs — then pruning of activity files
 *      past AUDIT_LOG_RETENTION_DAYS and error logs past
 *      ERROR_LOG_RETENTION_DAYS (services/activityExport.ts). After step 2 so
 *      both see one cutoff.
 *   5. Temp copies of documents older than TEMP_FILES.MAX_AGE_MS (analyzer
 *      tempDir.ts). Each copy is deleted the moment its tool finishes; this
 *      removes the ones a killed process left.
 *   6. A checkpoint of the write-ahead log when rows were deleted.
 *
 * Each step is idempotent, and a failure in one does not stop the next.
 */
import { readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import db from "../db/sqlite.js";
import { ACTIVITY_EXPORT, DEPLOY, RETENTION, SHARED_REPORTS, TEMP_FILES } from "#config";
import { purgeAuditTempFiles, purgeLegacyJavaTempFiles } from "@file-audit/analyzer/tempDir";
import { runActivityExport } from "./activityExport.js";
import { activityLogDir } from "./dataDir.js";
import { pruneErrorLogs } from "./errorLog.js";

// Any status: no worker exists to finish a job, so none is "in progress".
const purgeOldJobs = db.prepare(
  `DELETE FROM remediation_jobs WHERE COALESCE(completed_at, created_at) < ?`,
);

const purgeOldEvents = db.prepare(`DELETE FROM remediation_events WHERE occurred_at < ?`);

// Saved reports of one document from all but its newest N ENGINE VERSIONS
// (SHARED_REPORTS.KEEP_PER_DOCUMENT). "One document" is one stored
// fingerprint: a content hash, or a web page's address hash.
//
// By engine version, not by counting rows — the first version of this rule
// counted rows, and an automated review of that commit pointed out the hole:
// anyone who can add a row for a document could then push an older report
// out, and the bulk-inventory route added one on every call. A caller cannot
// make up an engine version: every row they add carries the version that is
// running, which is at most one of the two kept. Several reports from the
// same version are all kept.
//
// Reports saved by hand carry a "seal:" fingerprint that is unique to each
// and are left out, as are the few old rows with no fingerprint at all.
//
// A row from before versions were recorded (migration 17, 2026-11-12) counts
// as a version of its own. On 2026-12-04 that was EVERY row in production —
// 18,611, the fleet not having re-run since — so counting them together
// would have removed nothing; one document had 19 of them. The safety
// argument still holds for these: no route can add an un-versioned report of
// a document any more (the fleet and bulk routes always record the version;
// and since the same day page audits do too — before that a page report
// carried none, and several requests for one page arriving together could
// each have stored one).
// "Newest version" is the one whose newest row was stored last (the row id
// only ever grows). The choice is made from the index on (content_hash,
// engine_version) alone, without reading a report. At most the batch size is
// deleted per sweep.
const purgeSupersededReports = db.prepare(
  `DELETE FROM shared_reports
    WHERE rowid IN (
      SELECT s.rowid
        FROM shared_reports s
        JOIN (
          SELECT content_hash,
                 COALESCE(engine_version, 'unversioned-' || rowid) AS version,
                 DENSE_RANK() OVER (
                   PARTITION BY content_hash ORDER BY MAX(rowid) DESC
                 ) AS place
            FROM shared_reports
           WHERE content_hash IS NOT NULL
             AND content_hash != ''
             AND content_hash NOT LIKE 'seal:%'
           GROUP BY content_hash, COALESCE(engine_version, 'unversioned-' || rowid)
        ) v
          ON v.content_hash = s.content_hash
         AND v.version = COALESCE(s.engine_version, 'unversioned-' || s.rowid)
       WHERE v.place > ?
       LIMIT ?
    )`,
);

// The "received" event records the file's name, and events are kept for
// OLD_REPAIR_EVENT_DAYS (seven years) while the job's own row — the other
// place the name is — goes after OLD_REPAIR_JOB_DAYS (30 days). A file
// name can name a person. Once a job's row is gone, the name is taken out of
// its event too; the event itself (that a file of this size and page count
// was received, and when) stays for the full period (2026-12-04).
const blankOrphanEventFilenames = db.prepare(
  `UPDATE remediation_events
      SET details = json_remove(details, '$.filename')
    WHERE event = 'received'
      AND details IS NOT NULL
      AND json_valid(details)
      AND json_extract(details, '$.filename') IS NOT NULL
      AND job_id NOT IN (SELECT id FROM remediation_jobs)`,
);

// v1.20.1+: audit_log retention. Without it the table grows unbounded — the
// slow-burn DoS vector flagged as P2.3 in the v1.20.1 red/blue review.
// created_at is stored as a SQLite TEXT timestamp (DATETIME DEFAULT
// CURRENT_TIMESTAMP): "YYYY-MM-DD HH:MM:SS", UTC, a SPACE between date and
// time. The cutoff is therefore built by SQLite in that same format, from
// epoch seconds. It used to be an ISO string from JavaScript
// ("YYYY-MM-DDTHH:MM:SS.sssZ"): compared as text, a space sorts before "T",
// so EVERY row dated the cutoff's calendar day counted as older than the
// cutoff and was purged up to 24 hours early.
const purgeOldAuditLog = db.prepare(
  `DELETE FROM audit_log WHERE created_at < datetime(?, 'unixepoch')`,
);

// v1.51.0: shared_reports physical retention. expires_at is an ISO-8601 TEXT
// column (every writer stores `new Date(...).toISOString()`), so lexicographic
// comparison against an ISO cutoff is chronological — the same convention the
// read gate and the dedup lookups already rely on.
const purgeExpiredSharedReports = db.prepare(`DELETE FROM shared_reports WHERE expires_at < ?`);

export interface CleanupResult {
  /** Folders of old repair jobs deleted from disk. */
  oldRepairDirs: number;
  purgedJobs: number;
  purgedEvents: number;
  /** v1.20.1+: audit_log rows purged past AUDIT_LOG_RETENTION_DAYS. */
  purgedAuditLog: number;
  /** v1.51.0: shared_reports rows purged past EXPIRY_DAYS + PURGE_GRACE_DAYS. */
  purgedSharedReports: number;
  /** v1.88.0: daily activity files written / pruned by step 4. */
  activityFilesWritten: number;
  activityFilesPruned: number;
  /** v1.88.0: error-log files pruned by step 4. */
  errorLogFilesPruned: number;
  /** Temp copies of documents deleted by step 5 (left by a killed process). */
  tempFilesPurged: number;
  /** Saved reports removed in step 3 because two newer ones exist. */
  supersededReports?: number;
  /** "received" events whose file name was removed in step 1c. */
  eventFilenamesBlanked?: number;
  /** Whether step 6 folded the write-ahead log back into the database. */
  walCheckpointed?: boolean;
  errors: Array<{ step: string; message: string }>;
}

/** A repair job's folder was named for its id. */
const JOB_DIR_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Delete what the removed repair feature left on disk: folders named for a
 * job, in the directory it used, and nothing else there. A repaired PDF was
 * deleted within 30 minutes while the feature ran, so this normally finds
 * nothing. Returns how many folders were deleted.
 */
export function purgeOldRepairDirs(dir: string = resolve(RETENTION.OLD_REPAIR_DIR)): number {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return 0; // never existed here
  }
  let deleted = 0;
  for (const name of names) {
    if (!JOB_DIR_PATTERN.test(name)) continue;
    const path = join(dir, name);
    if (!statSync(path).isDirectory()) continue;
    rmSync(path, { recursive: true, force: true });
    deleted++;
  }
  return deleted;
}

/** Purged rows whose overwrite may still be only in the write-ahead log. */
let checkpointOwed = false;

export async function runCleanup(): Promise<CleanupResult> {
  const now = Date.now();
  const result: CleanupResult = {
    oldRepairDirs: 0,
    purgedJobs: 0,
    purgedEvents: 0,
    purgedAuditLog: 0,
    purgedSharedReports: 0,
    activityFilesWritten: 0,
    activityFilesPruned: 0,
    errorLogFilesPruned: 0,
    tempFilesPurged: 0,
    eventFilenamesBlanked: 0,
    supersededReports: 0,
    walCheckpointed: false,
    errors: [],
  };

  /* 1. What the removed repair feature left behind. */
  try {
    result.oldRepairDirs = purgeOldRepairDirs();
  } catch (e) {
    result.errors.push({ step: "old_repair_dirs", message: (e as Error).message });
  }

  /* 1b. Repair job rows past OLD_REPAIR_JOB_DAYS */
  try {
    const cutoff = now - RETENTION.OLD_REPAIR_JOB_DAYS * 86_400_000;
    const info = purgeOldJobs.run(cutoff);
    result.purgedJobs = info.changes;
  } catch (e) {
    result.errors.push({
      step: "purge_jobs",
      message: (e as Error).message,
    });
  }

  /* 1c. Take the file name out of the events of jobs whose row is gone. */
  try {
    result.eventFilenamesBlanked = blankOrphanEventFilenames.run().changes;
  } catch (e) {
    result.errors.push({ step: "blank_event_filenames", message: (e as Error).message });
  }

  /* 1d. Repair event rows past OLD_REPAIR_EVENT_DAYS */
  try {
    const cutoff = now - RETENTION.OLD_REPAIR_EVENT_DAYS * 86_400_000;
    const info = purgeOldEvents.run(cutoff);
    result.purgedEvents = info.changes;
  } catch (e) {
    result.errors.push({
      step: "purge_events",
      message: (e as Error).message,
    });
  }

  /* 2. Purge audit_log rows past AUDIT_LOG_RETENTION_DAYS (v1.20.1+).
   *    audit_log uses SQLite TEXT timestamps (DATETIME DEFAULT
   *    CURRENT_TIMESTAMP), so the cutoff is passed as epoch seconds and
   *    formatted by SQLite — see purgeOldAuditLog. */
  try {
    const cutoffMs = now - SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS * 86_400_000;
    const info = purgeOldAuditLog.run(Math.floor(cutoffMs / 1000));
    result.purgedAuditLog = info.changes;
  } catch (e) {
    result.errors.push({
      step: "purge_audit_log",
      message: (e as Error).message,
    });
  }

  /* 3. Saved reports that newer engine versions have replaced: keep each
   *     document's reports from its newest SHARED_REPORTS.KEEP_PER_DOCUMENT
   *     engine versions (2026-12-04). */
  try {
    result.supersededReports = purgeSupersededReports.run(
      SHARED_REPORTS.KEEP_PER_DOCUMENT,
      SHARED_REPORTS.SUPERSEDED_BATCH,
    ).changes;
  } catch (e) {
    result.errors.push({ step: "superseded_reports", message: (e as Error).message });
  }

  /* 3b. Purge shared_reports past expiry + grace (v1.51.0). Rows inside the
   *    grace window survive so GET /api/reports/:id can keep answering the
   *    informative 410 before the id finally goes 404. */
  try {
    const cutoffMs = now - SHARED_REPORTS.PURGE_GRACE_DAYS * 86_400_000;
    const info = purgeExpiredSharedReports.run(new Date(cutoffMs).toISOString());
    result.purgedSharedReports = info.changes;
  } catch (e) {
    result.errors.push({
      step: "purge_shared_reports",
      message: (e as Error).message,
    });
  }

  /* 4. Daily activity export (v1.88.0): one CSV per complete local day,
   *    derived from audit_log; pruned on the same 365-day window as step 2.
   *    The directory is logs/ at the repository root (activityLogDir —
   *    ACTIVITY_LOG_DIR overrides), which on the production host shares the
   *    volume the /status disk probe watches. Any failure — including a
   *    missing ICU zone — is recorded here rather than falling back silently.
   *    The export and the error-log prune run under their OWN try/catch
   *    blocks: a failure in one (e.g. a bad time zone rejected by the export)
   *    must never stop the other from running. */
  try {
    const r = runActivityExport({
      db,
      dir: activityLogDir(),
      nowMs: now,
      retentionDays: SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS,
      graceMinutes: ACTIVITY_EXPORT.GRACE_MINUTES,
      timeZone: DEPLOY.LOCAL_TIME_ZONE,
    });
    result.activityFilesWritten = r.written;
    result.activityFilesPruned = r.pruned;
  } catch (e) {
    result.errors.push({ step: "activityExport", message: (e as Error).message });
  }

  try {
    result.errorLogFilesPruned = pruneErrorLogs(
      activityLogDir(),
      now,
      ACTIVITY_EXPORT.ERROR_LOG_RETENTION_DAYS,
      DEPLOY.LOCAL_TIME_ZONE,
    );
  } catch (e) {
    result.errors.push({ step: "errorLogPrune", message: (e as Error).message });
  }

  /* 5. Temp copies of documents older than TEMP_FILES.MAX_AGE_MS. Only files
   *    this service names (<uuid>.pdf) in its own temp directory. */
  try {
    result.tempFilesPurged = purgeAuditTempFiles(TEMP_FILES.MAX_AGE_MS, now);
  } catch (e) {
    result.errors.push({ step: "tempFiles", message: (e as Error).message });
  }

  /* 6. Fold the write-ahead log back into the database file when this sweep
   *     deleted or blanked any row (2026-12-04). SQLite overwrites a deleted
   *     row with zeros (secure_delete), but in WAL mode that overwrite sits
   *     in the -wal file until a checkpoint: a review found a purged row's
   *     text still readable in the main file — which is the file a whole-disk
   *     backup copies — until one ran. Nothing ran one on purpose.
   *     A checkpoint does not throw when another connection is reading: it
   *     answers busy = 1 and the overwrite may still be in the -wal file. So
   *     the answer is read, and one still owed is tried again at every sweep
   *     until it has been done (2026-12-21). */
  if (
    checkpointOwed ||
    result.purgedJobs +
      result.purgedEvents +
      result.purgedAuditLog +
      result.purgedSharedReports +
      (result.supersededReports ?? 0) +
      (result.eventFilenamesBlanked ?? 0) >
      0
  ) {
    checkpointOwed = true;
    try {
      const [answer] = db.pragma("wal_checkpoint(TRUNCATE)") as Array<{ busy: number }>;
      if (answer?.busy === 0) {
        checkpointOwed = false;
        result.walCheckpointed = true;
      }
    } catch (e) {
      result.errors.push({ step: "walCheckpoint", message: (e as Error).message });
    }
  }

  return result;
}

/**
 * One line describing what a sweep did (v1.88.1). Activity files first: "did
 * the first materialisation after a deploy run?" is the question an operator
 * reading `pm2 logs` actually has.
 */
export function summarizeCleanup(r: CleanupResult): string {
  const errors =
    r.errors.length === 0
      ? "0"
      : `${r.errors.length} (${r.errors.map((e) => `${e.step}: ${e.message}`).join("; ")})`;
  return (
    `[sweep] activity files: ${r.activityFilesWritten} written, ${r.activityFilesPruned} pruned` +
    ` · error logs pruned: ${r.errorLogFilesPruned}` +
    ` · audit_log rows purged: ${r.purgedAuditLog}` +
    ` · shared reports purged: ${r.purgedSharedReports}` +
    ` · superseded reports removed: ${r.supersededReports ?? 0}` +
    ` · temp files purged: ${r.tempFilesPurged}` +
    ` · old repair records: ${r.oldRepairDirs} folders, ${r.purgedJobs} jobs, ${r.purgedEvents} events purged` +
    ` · errors: ${errors}`
  );
}

function didSomething(r: CleanupResult): boolean {
  return (
    r.oldRepairDirs +
      r.purgedJobs +
      r.purgedEvents +
      r.purgedAuditLog +
      r.purgedSharedReports +
      r.activityFilesWritten +
      r.activityFilesPruned +
      r.errorLogFilesPruned +
      r.tempFilesPurged >
      0 || r.errors.length > 0
  );
}

/**
 * Report a sweep's result (v1.88.1). Every captured step error goes to
 * stderr — so it reaches logs/errors-*.log and PM2 — and the summary line to
 * stdout when the sweep did anything, or always (the startup sweep, so a
 * restart's `pm2 logs` always shows one). An idle 5-minute sweep stays silent.
 */
export function logCleanupResult(r: CleanupResult, opts: { always: boolean }): void {
  for (const e of r.errors) console.error(`[sweep] step ${e.step} failed: ${e.message}`);
  if (opts.always || didSomething(r)) console.log(summarizeCleanup(r));
}

/**
 * The one entry point index.ts (startup) and the interval share: run the
 * sweep, report it, never reject. `run` is injectable for tests.
 */
export async function runScheduledSweep(
  opts: { always: boolean },
  run: () => Promise<CleanupResult> = runCleanup,
): Promise<void> {
  try {
    logCleanupResult(await run(), opts);
  } catch (e) {
    console.error("Retention sweep failed:", e);
  }
}

let intervalHandle: NodeJS.Timeout | null = null;

/**
 * Schedule the periodic sweep. Safe to call repeatedly; a second call is
 * a no-op (existing interval stays in place).
 */
export function startCleanupInterval(): void {
  if (intervalHandle) return;
  intervalHandle = setInterval(() => {
    void runScheduledSweep({ always: false });
  }, RETENTION.SWEEP_INTERVAL_MS);
  // Don't keep the event loop alive on its own account
  intervalHandle.unref?.();
}

export function stopCleanupInterval(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

/* CLI entry point: `pnpm tsx src/services/retentionSweep.ts` */
const isMain = (() => {
  try {
    return (
      process.argv[1] !== undefined &&
      resolve(process.argv[1]) === resolve(import.meta.filename ?? "")
    );
  } catch {
    return false;
  }
})();

if (isMain) {
  runCleanup().then(
    (r) => {
      console.log("Cleanup result:", JSON.stringify(r, null, 2));
      process.exit(r.errors.length > 0 ? 1 : 0);
    },
    (e) => {
      console.error("Cleanup failed:", e);
      process.exit(2);
    },
  );
}

/**
 * Startup purge of the temp directory: delete the temp copies of documents a
 * previous process left behind when it was killed mid-audit. Synchronous —
 * index.ts runs it before the server starts listening. Everything older than
 * TEMP_FILES.BOOT_PURGE_MIN_AGE_MS goes (see that constant for why not
 * everything); the periodic sweep's step 5 removes the rest. Returns the
 * number of files deleted; never throws.
 */
export function purgeTempFilesAtBoot(nowMs: number = Date.now()): number {
  try {
    return purgeAuditTempFiles(TEMP_FILES.BOOT_PURGE_MIN_AGE_MS, nowMs);
  } catch {
    return 0;
  }
}

/**
 * Startup, once: what the Java tools wrote to the SHARED system temp
 * directory before each run had a folder of its own (2026-12-04; see
 * tempDir.ts). Nothing writes there now, so this finds something only on a
 * server updated from an older version. Returns how many files were
 * deleted; never throws.
 */
export function purgeLegacyJavaLeftoversAtBoot(): number {
  try {
    return purgeLegacyJavaTempFiles();
  } catch {
    return 0;
  }
}
