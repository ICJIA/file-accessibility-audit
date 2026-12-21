/**
 * The application's retention sweep. Runs on API startup and on an interval
 * — ALWAYS, regardless of REMEDIATION.ENABLED (since v1.51.0; the interval
 * previously early-returned when remediation was off, which silently
 * disabled steps 6–7 too — retention must not hang off a feature flag).
 * Does nine things, in order:
 *
 *   1. Expire outputs at expires_at (delete file, mark row expired, record
 *      verified_absent for the auditor), then delete-and-verify the rest of
 *      the job's directory. This step ALSO runs on its own timer every
 *      REMEDIATION.EXPIRY_CHECK_INTERVAL_MS (expireOutputs), which is what
 *      keeps a repaired PDF from outliving OUTPUT_TTL_MS.
 *   2. Mark stuck jobs failed — a worker dispatched more than 10 min ago that
 *      never finished, or a job that waited in the queue longer than
 *      REMEDIATION.MAX_QUEUE_WAIT_MS — and delete-and-verify the job's whole
 *      directory (scratch copies of the document included). Then start any
 *      queued jobs the freed slots allow.
 *   3. Walk the output directory: delete-and-verify the directory of every
 *      job in a terminal state (failed / expired), the leftover scratch of a
 *      complete one, and any directory with no matching DB row (orphans).
 *      (Review 2026-11-12: this step used to skip every directory whose job
 *      row was under 7 days old, and step 2 deleted nothing — so a worker
 *      killed by its master timeout left the document on disk for about a
 *      week against a published 30-minute bound. No document bytes may
 *      outlive REMEDIATION.OUTPUT_TTL_MS in any terminal state.)
 *   4. Purge job rows past JOB_ROW_RETENTION_DAYS (terminal states only).
 *   5. Purge event rows past EVENT_LOG_RETENTION_DAYS.
 *   6. Purge audit_log rows past AUDIT_LOG_RETENTION_DAYS.
 *   7. Purge shared_reports rows past EXPIRY_DAYS + PURGE_GRACE_DAYS
 *      (v1.51.0). The grace window keeps the read gate's 410 "link has
 *      expired" response alive for a while after expiry before the row —
 *      and its up-to-1MB report_json — is deleted for good.
 *   8. Write the daily activity export — one CSV per complete local day of
 *      audit_log rows, into <repo-root>/logs — and prune activity files past
 *      AUDIT_LOG_RETENTION_DAYS and error-log files past
 *      ERROR_LOG_RETENTION_DAYS (v1.88.0, services/activityExport.ts). Runs
 *      after step 6 so both see one cutoff.
 *   9. Delete temp copies of documents older than TEMP_FILES.MAX_AGE_MS from
 *      the dedicated temp directory (packages/analyzer tempDir.ts). qpdf and
 *      veraPDF read from a file; each copy is deleted the moment its tool
 *      finishes, and this step removes the ones a killed process left.
 *
 * Steps 1–4 are no-ops on a deployment that has never run remediation
 * (queries over empty tables; the orphan scan guards on the output dir
 * existing). Each step is idempotent. Failures in one step do not block
 * later steps. Returns a structured result so callers (and the CLI entry
 * point) can log what happened.
 */
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import db from "../db/sqlite.js";
import { ACTIVITY_EXPORT, DEPLOY, REMEDIATION, SHARED_REPORTS, TEMP_FILES } from "#config";
import { purgeAuditTempFiles, purgeLegacyJavaTempFiles } from "@file-audit/analyzer/tempDir";
import { runActivityExport } from "./activityExport.js";
import { activityLogDir } from "./dataDir.js";
import { pruneErrorLogs } from "./errorLog.js";
import { deleteAndVerify, purgeJobDir, recordEvent } from "./remediationEvents.js";
import { getJob, setExpired, setFailed } from "./remediationJobs.js";
import { dispatchQueuedJobs, endJobFromOutside, reconcileWorkers } from "./remediationQueue.js";
import { killWorkerGroup } from "./workerGroup.js";

const STUCK_RUNNING_MS = 10 * 60_000;

/**
 * A directory with no job row younger than this is left alone for one more
 * sweep: POST /api/remediate writes the upload into the job's directory a
 * moment BEFORE it inserts the row, and that window must not look like an
 * orphan.
 */
const ORPHAN_GRACE_MS = 2 * 60_000;

interface ExpiringRow {
  id: string;
  output_path: string | null;
}

const selectExpiring = db.prepare(
  `SELECT id, output_path FROM remediation_jobs
   WHERE status = 'complete' AND expires_at < ?`,
);

// A job that HOLDS A WORKER SLOT and has for too long: running (measured from
// dispatch; from creation on rows that predate started_at), or dispatched but
// never picked up by its worker. Queued jobs (pending, started_at NULL) are
// not "stuck" — they have their own, separate limit below.
const selectStuckRunning = db.prepare(
  `SELECT id FROM remediation_jobs
   WHERE (status = 'running' AND COALESCE(started_at, created_at) < ?)
      OR (status = 'pending' AND started_at IS NOT NULL AND started_at < ?)`,
);

const selectQueueExpired = db.prepare(
  `SELECT id FROM remediation_jobs
   WHERE status = 'pending' AND started_at IS NULL AND created_at < ?`,
);

const purgeOldJobs = db.prepare(
  `DELETE FROM remediation_jobs
   WHERE status IN ('complete','failed','expired')
     AND COALESCE(completed_at, created_at) < ?`,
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
// EVENT_LOG_RETENTION_DAYS (seven years) while the job's own row — the other
// place the name is — goes after JOB_ROW_RETENTION_DAYS (30 days). A file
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

// v1.20.1+: audit_log retention. audit_log is the canonical "this
// content has been audited" record used by the /api/remediate
// audit-gate. Without retention it grows unbounded — the slow-burn
// DoS vector flagged as P2.3 in the v1.20.1 red/blue review.
// created_at is stored as a SQLite TEXT timestamp (DATETIME DEFAULT
// CURRENT_TIMESTAMP): "YYYY-MM-DD HH:MM:SS", UTC, a SPACE between date and
// time. The cutoff is therefore built by SQLite in that same format, from
// epoch seconds — the convention hasRecentAudit (services/auditLog.ts)
// already uses. It used to be an ISO string from JavaScript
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
  expiredOutputs: number;
  stuckJobs: number;
  /** Jobs failed because they waited in the queue past MAX_QUEUE_WAIT_MS. */
  queueExpiredJobs: number;
  /** Directories of failed / expired jobs (and leftover scratch of complete
   *  ones) deleted-and-verified by step 3. */
  jobDirsPurged: number;
  orphanDirs: number;
  purgedJobs: number;
  purgedEvents: number;
  /** v1.20.1+: audit_log rows purged past AUDIT_LOG_RETENTION_DAYS. */
  purgedAuditLog: number;
  /** v1.51.0: shared_reports rows purged past EXPIRY_DAYS + PURGE_GRACE_DAYS. */
  purgedSharedReports: number;
  /** v1.88.0: daily activity files written / pruned by step 8. */
  activityFilesWritten: number;
  activityFilesPruned: number;
  /** v1.88.0: error-log files pruned by step 8. */
  errorLogFilesPruned: number;
  /** Temp copies of documents deleted by step 9 (left by a killed process). */
  tempFilesPurged: number;
  /** Saved reports removed in step 6b because two newer ones exist. */
  supersededReports?: number;
  /** "received" events whose file name was removed in step 4b. */
  eventFilenamesBlanked?: number;
  /** Whether step 10 folded the write-ahead log back into the database. */
  walCheckpointed?: boolean;
  errors: Array<{ step: string; message: string }>;
}

/**
 * Step 1 on its own: delete every repaired PDF that has reached its limit —
 * or will before the next check (REMEDIATION.EXPIRY_CHECK_INTERVAL_MS) — mark
 * its row expired, record verified_absent for the auditor, then
 * delete-and-verify the rest of the job's directory.
 *
 * Runs inside the full sweep and, more often, from its own timer
 * (startCleanupInterval). The look-ahead is what makes OUTPUT_TTL_MS a true
 * maximum: a check never leaves behind a file that would pass its limit
 * before the next check looks.
 */
export async function expireOutputs(
  now: number = Date.now(),
): Promise<{ expired: number; errors: Array<{ step: string; message: string }> }> {
  const out = { expired: 0, errors: [] as Array<{ step: string; message: string }> };
  const outputRoot = resolve(REMEDIATION.OUTPUT_DIR);
  try {
    const expiring = selectExpiring.all(
      now + REMEDIATION.EXPIRY_CHECK_INTERVAL_MS,
    ) as ExpiringRow[];
    for (const row of expiring) {
      try {
        if (row.output_path && existsSync(row.output_path)) {
          await deleteAndVerify(row.id, row.output_path, "ttl_expired");
        }
        setExpired(row.id);
        recordEvent(row.id, "expired", { reason: "ttl" });
        // Then the rest of the job's directory — whatever is in it. (It used
        // to be removed only when already empty.)
        purgeJobDir(row.id, join(outputRoot, row.id), "ttl_expired");
        out.expired++;
      } catch (e) {
        out.errors.push({ step: "expire", message: `${row.id}: ${(e as Error).message}` });
      }
    }
  } catch (e) {
    out.errors.push({ step: "expire_query", message: (e as Error).message });
  }
  return out;
}

/** Purged rows whose overwrite may still be only in the write-ahead log. */
let checkpointOwed = false;

export async function runCleanup(): Promise<CleanupResult> {
  const now = Date.now();
  const result: CleanupResult = {
    expiredOutputs: 0,
    stuckJobs: 0,
    queueExpiredJobs: 0,
    jobDirsPurged: 0,
    orphanDirs: 0,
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
  const outputRoot = resolve(REMEDIATION.OUTPUT_DIR);

  /* 1. Expire outputs at their limit (see expireOutputs). */
  {
    const r = await expireOutputs(now);
    result.expiredOutputs = r.expired;
    result.errors.push(...r.errors);
  }

  /* 2a. Rows whose worker process no longer exists (a restart tree-killed
   *     it, the OOM killer took it): end them now rather than after the
   *     10-minute stuck window. Also run synchronously at boot (index.ts). */
  try {
    result.stuckJobs += reconcileWorkers(now);
  } catch (e) {
    result.errors.push({ step: "reconcile", message: (e as Error).message });
  }

  /* 2. Mark stuck running jobs failed */
  try {
    const stuckCutoff = now - STUCK_RUNNING_MS;
    const stuck = selectStuckRunning.all(stuckCutoff, stuckCutoff) as {
      id: string;
    }[];
    for (const row of stuck) {
      try {
        // Kill the worker's process group and wait for it to be gone, THEN
        // fail the row (freeing its slot), THEN delete and verify the job
        // directory — its input / normalized / tagged copies — with the same
        // events a completed job's deletion records. If the group will not
        // die the row is left active and the next sweep tries again.
        if (
          endJobFromOutside(
            row.id,
            "stuck_running",
            "worker timeout (stuck > 10 min)",
            "marked failed by cleanup sweep",
          )
        ) {
          result.stuckJobs++;
        }
      } catch (e) {
        result.errors.push({
          step: "stuck",
          message: `${row.id}: ${(e as Error).message}`,
        });
      }
    }
  } catch (e) {
    result.errors.push({
      step: "stuck_query",
      message: (e as Error).message,
    });
  }

  /* 2b. Jobs that waited in the queue too long: fail them and delete the
   *     upload they were holding. */
  try {
    const expired = selectQueueExpired.all(now - REMEDIATION.MAX_QUEUE_WAIT_MS) as {
      id: string;
    }[];
    for (const row of expired) {
      try {
        setFailed(row.id, "waited too long for a free remediation slot");
        recordEvent(row.id, "error", {
          error_type: "queue_timeout",
          message: "failed by cleanup sweep after waiting in the queue",
        });
        purgeJobDir(row.id, join(outputRoot, row.id), "cleanup");
        result.queueExpiredJobs++;
      } catch (e) {
        result.errors.push({
          step: "queue_expired",
          message: `${row.id}: ${(e as Error).message}`,
        });
      }
    }
  } catch (e) {
    result.errors.push({ step: "queue_expired_query", message: (e as Error).message });
  }

  /* 2c. Slots freed above (or by workers this process never saw exit) go to
   *     the queue. Only while the feature is on: a queue left over from
   *     before it was switched off must not start work. */
  if (REMEDIATION.ENABLED) {
    try {
      dispatchQueuedJobs();
    } catch (e) {
      result.errors.push({ step: "dispatch", message: (e as Error).message });
    }
  }

  /* 3. Walk OUTPUT_DIR. Each directory is named for its job id, and what
   *    happens to it is decided by that job's CURRENT row — any age:
   *      no row            → orphan: delete (after a short grace)
   *      failed / expired  → nothing of it belongs on disk: delete + verify
   *      complete          → only its output file does: delete leftover scratch
   *      pending / running → in use: leave it alone */
  try {
    if (existsSync(outputRoot)) {
      for (const entry of readdirSync(outputRoot)) {
        const entryPath = join(outputRoot, entry);
        try {
          const s = statSync(entryPath);
          if (!s.isDirectory()) continue;
          const job = getJob(entry);
          if (!job) {
            if (now - s.mtimeMs < ORPHAN_GRACE_MS) continue;
            rmSync(entryPath, { recursive: true, force: true });
            result.orphanDirs++;
          } else if (job.status === "failed" || job.status === "expired") {
            // Never delete under a process that could write it back: if any
            // of this job's worker group is somehow still alive, kill it and
            // leave the directory for the next sweep unless it is confirmed
            // gone.
            const dead = killWorkerGroup({
              jobId: job.id,
              pid: job.workerPid,
              startedAt: job.startedAt,
            });
            if (!dead) continue;
            purgeJobDir(job.id, entryPath, "cleanup");
            result.jobDirsPurged++;
          } else if (job.status === "complete") {
            const scratch = join(entryPath, "work");
            if (existsSync(scratch)) {
              purgeJobDir(job.id, scratch, "cleanup");
              result.jobDirsPurged++;
            }
          }
        } catch (e) {
          result.errors.push({
            step: "orphan",
            message: `${entry}: ${(e as Error).message}`,
          });
        }
      }
    }
  } catch (e) {
    result.errors.push({
      step: "orphan_scan",
      message: (e as Error).message,
    });
  }

  /* 4. Purge job rows past JOB_ROW_RETENTION_DAYS */
  try {
    const cutoff = now - REMEDIATION.JOB_ROW_RETENTION_DAYS * 86_400_000;
    const info = purgeOldJobs.run(cutoff);
    result.purgedJobs = info.changes;
  } catch (e) {
    result.errors.push({
      step: "purge_jobs",
      message: (e as Error).message,
    });
  }

  /* 4b. Take the file name out of the events of jobs whose row is gone. */
  try {
    result.eventFilenamesBlanked = blankOrphanEventFilenames.run().changes;
  } catch (e) {
    result.errors.push({ step: "blank_event_filenames", message: (e as Error).message });
  }

  /* 5. Purge event rows past EVENT_LOG_RETENTION_DAYS */
  try {
    const cutoff = now - REMEDIATION.EVENT_LOG_RETENTION_DAYS * 86_400_000;
    const info = purgeOldEvents.run(cutoff);
    result.purgedEvents = info.changes;
  } catch (e) {
    result.errors.push({
      step: "purge_events",
      message: (e as Error).message,
    });
  }

  /* 6. Purge audit_log rows past AUDIT_LOG_RETENTION_DAYS (v1.20.1+).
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

  /* 6b. Saved reports that newer engine versions have replaced: keep each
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

  /* 7. Purge shared_reports past expiry + grace (v1.51.0). Rows inside the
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

  /* 8. Daily activity export (v1.88.0): one CSV per complete local day,
   *    derived from audit_log; pruned on the same 365-day window as step 6.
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

  /* 9. Temp copies of documents older than TEMP_FILES.MAX_AGE_MS. Only files
   *    this service names (<uuid>.pdf) in its own temp directory. */
  try {
    result.tempFilesPurged = purgeAuditTempFiles(TEMP_FILES.MAX_AGE_MS, now);
  } catch (e) {
    result.errors.push({ step: "tempFiles", message: (e as Error).message });
  }

  /* 10. Fold the write-ahead log back into the database file when this sweep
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
    ` · remediation: ${r.expiredOutputs} expired, ${r.stuckJobs} stuck, ${r.orphanDirs} orphans,` +
    ` ${r.queueExpiredJobs} queue-expired, ${r.jobDirsPurged} job dirs purged,` +
    ` ${r.purgedJobs} jobs purged, ${r.purgedEvents} events purged` +
    ` · errors: ${errors}`
  );
}

function didSomething(r: CleanupResult): boolean {
  return (
    r.expiredOutputs +
      r.stuckJobs +
      r.queueExpiredJobs +
      r.jobDirsPurged +
      r.orphanDirs +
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
    console.error("Remediation cleanup sweep failed:", e);
  }
}

let intervalHandle: NodeJS.Timeout | null = null;
let expiryHandle: NodeJS.Timeout | null = null;

/**
 * Schedule the periodic sweep. Safe to call repeatedly; a second call is
 * a no-op (existing interval stays in place).
 *
 * Deliberately NOT gated on REMEDIATION.ENABLED (v1.51.0). It used to be,
 * on the reasoning "when disabled, there's nothing to clean up" — true in
 * v1.18, false ever since the audit_log purge (v1.20.1), the JTI backstop,
 * and the shared_reports purge moved in: turning the remediation flag off
 * (or restarting PM2 from a shell without /etc/environment, which defaults
 * it off) would silently stop ALL retention until the next process restart.
 * The remediation-specific steps are cheap no-ops when the feature is off.
 */
export function startCleanupInterval(): void {
  if (intervalHandle) return;
  intervalHandle = setInterval(() => {
    void runScheduledSweep({ always: false });
  }, REMEDIATION.CLEANUP_INTERVAL_MS);
  // Don't keep the event loop alive on its own account
  intervalHandle.unref?.();
  // The output limit gets a check of its own, far more often than the full
  // sweep, so a repaired PDF never outlives OUTPUT_TTL_MS (expireOutputs).
  expiryHandle = setInterval(() => {
    expireOutputs().then(
      (r) => {
        for (const e of r.errors) console.error(`[sweep] step ${e.step} failed: ${e.message}`);
      },
      (e) => console.error("Remediation output expiry check failed:", e),
    );
  }, REMEDIATION.EXPIRY_CHECK_INTERVAL_MS);
  expiryHandle.unref?.();
}

export function stopCleanupInterval(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
  if (expiryHandle) {
    clearInterval(expiryHandle);
    expiryHandle = null;
  }
}

/* CLI entry point: `pnpm tsx src/services/remediationCleanup.ts` */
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
 * everything); the periodic sweep's step 9 removes the rest. Returns the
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
