/**
 * In-memory job store for the progress-model audit (v1.100.0).
 *
 * PRIVACY POSTURE — the reason this is a Map and not a table: an audit
 * stores nothing, and the progress variant must not change that. A job here
 * holds step states and, once finished, the SAME result JSON the synchronous
 * endpoint would have returned — in process memory only, never on disk,
 * never in the database, and only until a minute after the page collects it or
 * a short TTL expires. The uploaded buffer itself is released the moment the pipeline
 * finishes, exactly as on the synchronous path. A restart forgets everything
 * (the page then falls back to a plain re-upload).
 *
 * ADDRESSING — the remediation precedent: jobs carry no owner identity, so
 * an unguessable id plus a bearer token is the only key. The raw token is
 * returned once at creation and stored only as its SHA-256; lookups compare
 * hashes with timingSafeEqual, and a wrong id or wrong token both answer
 * 404 — a bad key must not even confirm the job exists.
 */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { AnalysisResult } from "@file-audit/analyzer";
import { AUDIT_TIMEOUT_MESSAGE } from "@file-audit/shared";
import type { AnalyzeStep, MappedAnalyzeError } from "./analyzeCore.js";
import { ANALYZE_JOB } from "#config";

export type JobStepState = "pending" | "running" | "done" | "skipped";

export interface AnalyzeJobStatus {
  done: boolean;
  steps: Record<AnalyzeStep, { state: JobStepState; startedAt?: number; endedAt?: number }>;
  /** How far the reading of a PDF has got (2026-12-03): pdf.js reads every
   *  page twice, its text and then what it paints. Absent until it starts,
   *  and for Office files. */
  pages?: { pass: 1 | 2; page: number; of: number };
  /** Present once the audit is done, until the job is dropped. */
  result?: AnalysisResult;
  /** Present once the audit has failed — the same body the
   *  synchronous endpoint would have sent, with its HTTP status. */
  error?: MappedAnalyzeError;
}

interface AnalyzeJob {
  id: string;
  tokenHash: Buffer;
  createdAt: number;
  /** Set when the outcome is first handed over; starts COLLECT_GRACE_MS. */
  collected?: boolean;
  status: AnalyzeJobStatus;
}

// Bounds: a job lives until delivered or TTL; the cap is a DoS backstop far
// above real concurrency (uploads are rate-limited and the analysis
// semaphore admits two at a time).
// Re-exported from the root config so the browser's resume window and the
// server's sweep can never drift apart (see ANALYZE_JOB there).
export const JOB_TTL_MS = ANALYZE_JOB.TTL_MS;
export const JOB_HARD_TIMEOUT_MS = ANALYZE_JOB.HARD_TIMEOUT_MS;
export const MAX_JOBS = 100;

const jobs = new Map<string, AnalyzeJob>();

function sha256(raw: string): Buffer {
  return createHash("sha256").update(raw).digest();
}

/** Drop expired jobs; called on every access (no timer to keep alive). */
function sweep(now = Date.now()): void {
  for (const [id, job] of jobs) {
    if (now - job.createdAt > JOB_TTL_MS) jobs.delete(id);
    else if (!job.status.done && now - job.createdAt > JOB_HARD_TIMEOUT_MS) {
      // A pipeline that somehow never settled (every inner step has its own
      // timeout, so this is a backstop): fail the job honestly rather than
      // letting the page poll a zombie forever.
      job.status.done = true;
      job.status.error = { status: 504, body: { ...AUDIT_TIMEOUT_MESSAGE, code: "TIMEOUT" } };
    }
  }
}

// The sweep above runs on every access — and, since the data-retention
// review of 2026-11-30, on a timer as well. Without one, a finished report
// nobody collected stayed in memory past its limit for as long as the server
// went unvisited: the policy's "at most 10 minutes" depended on traffic.
// unref'd, so it never keeps the process alive.
const SWEEP_INTERVAL_MS = 60_000;
// Each run looks one interval AHEAD, so a job is dropped at its limit or up
// to a minute before it — never after.
const sweepTimer = setInterval(() => sweep(Date.now() + SWEEP_INTERVAL_MS), SWEEP_INTERVAL_MS);
sweepTimer.unref?.();

/** Test seam: how many jobs the store holds right now, WITHOUT sweeping. */
export function _jobCountNoSweep(): number {
  return jobs.size;
}

// Uploads that passed the capacity check and are being received, but have no
// job yet. Counted in every capacity test: without it, N simultaneous uploads
// all passed the check before any of them had registered a job, and all N
// bodies were buffered (review 2026-11-12, second pass).
let reservedUploads = 0;

/** Jobs still holding their uploaded buffer (the audit has not settled). */
function unfinishedJobs(): number {
  let n = 0;
  for (const job of jobs.values()) if (!job.status.done) n++;
  return n;
}

/**
 * Make room for one more job by dropping the OLDEST finished jobs whose
 * result was never collected.
 *
 * Security review 2026-11-18 (Medium): 100 tiny uploads that are never
 * polled finish in milliseconds and then sat in the store for the full
 * 10-minute TTL, so the store refused every visitor (503) for 10 minutes —
 * about 600 requests an hour kept the site's upload down. A finished,
 * uncollected job holds only its result JSON (the upload buffer is already
 * released), and a page whose job is gone falls back to a plain re-upload,
 * as it does after a restart. So under pressure those go first, oldest
 * first. Unfinished jobs are never evicted: they are bounded separately by
 * MAX_UNFINISHED_JOBS, and real visitors poll every second, so a real
 * result is collected long before ~100 newer jobs could push it out (the
 * upload rate limit stands in the way of that).
 *
 * Deliberately NOT a per-caller cap: progress jobs carry no owner identity
 * (data-retention policy § 2), and this needs none.
 */
function evictFinishedForRoom(): void {
  if (jobs.size + reservedUploads < MAX_JOBS) return;
  // Map iteration is insertion order, i.e. oldest first.
  for (const [id, job] of jobs) {
    if (jobs.size + reservedUploads < MAX_JOBS) return;
    if (job.status.done) jobs.delete(id);
  }
}

function hasRoom(): boolean {
  evictFinishedForRoom();
  return (
    jobs.size + reservedUploads < MAX_JOBS &&
    unfinishedJobs() + reservedUploads < ANALYZE_JOB.MAX_UNFINISHED_JOBS
  );
}

/** Whether a new job would be admitted right now. */
export function hasAnalyzeJobCapacity(): boolean {
  sweep();
  return hasRoom();
}

/**
 * Check capacity AND take a place in one step — for the pre-upload check in
 * routes/analyzeJob.ts, which runs before the body is read. Returns a release
 * function (idempotent), or null when there is no room. The caller releases
 * the place when its job is registered, or when the request ends without one.
 */
export function reserveAnalyzeJobSlot(): (() => void) | null {
  sweep();
  if (!hasRoom()) return null;
  reservedUploads++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    reservedUploads--;
  };
}

/** Test hook: places currently reserved by in-flight uploads. */
export function _reservedUploads(): number {
  return reservedUploads;
}

/** Create a job; null when the store is at its cap (caller answers 503). */
export function createAnalyzeJob(isPdf: boolean): { id: string; token: string } | null {
  sweep();
  if (!hasRoom()) return null;
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const skippedVera: JobStepState = isPdf ? "pending" : "skipped";
  jobs.set(id, {
    id,
    tokenHash: sha256(token),
    createdAt: Date.now(),
    status: {
      done: false,
      steps: {
        analysis: { state: "pending" },
        veraPdfUa: { state: skippedVera },
        veraPdfWcag: { state: skippedVera },
      },
    },
  });
  return { id, token };
}

/** Token-gated lookup: wrong id and wrong token are indistinguishable. */
function authorized(id: string, token: string): AnalyzeJob | null {
  sweep();
  const job = jobs.get(id);
  if (!job) return null;
  const offered = sha256(token);
  if (offered.length !== job.tokenHash.length || !timingSafeEqual(offered, job.tokenHash)) {
    return null;
  }
  return job;
}

/** Record a real observed step transition. */
export function markStep(id: string, step: AnalyzeStep, state: "running" | "done"): void {
  const job = jobs.get(id);
  if (!job) return;
  const s = job.status.steps[step];
  if (state === "running" && s.state === "pending") {
    s.state = "running";
    s.startedAt = Date.now();
  } else if (state === "done" && s.state !== "done") {
    s.state = "done";
    s.endedAt = Date.now();
  }
}

/** Record how far a PDF's reading has got. Numbers only — nothing from the
 *  document. */
export function markPages(id: string, pass: 1 | 2, page: number, of: number): void {
  const job = jobs.get(id);
  if (!job || job.status.done) return;
  job.status.pages = { pass, page, of };
}

/** A veraPDF step the run decided not to perform (feature off / non-PDF). */
export function markStepSkipped(id: string, step: AnalyzeStep): void {
  const job = jobs.get(id);
  if (!job) return;
  if (job.status.steps[step].state === "pending") job.status.steps[step].state = "skipped";
}

export function finishJob(
  id: string,
  outcome: { result: AnalysisResult } | { error: MappedAnalyzeError },
): void {
  const job = jobs.get(id);
  if (!job) return;
  // First outcome wins. The sweep fails a job that ran past
  // JOB_HARD_TIMEOUT_MS with a 504; if its pipeline then settled after all,
  // a late call here used to attach a result to that already-failed job, and
  // the page received `error` and `result` together.
  if (job.status.done) return;
  job.status.done = true;
  if ("result" in outcome) job.status.result = outcome.result;
  else job.status.error = outcome.error;
}

/**
 * Poll a job. Step states are returned as often as asked. The first response
 * that carries the RESULT (or error) starts a one-minute clock
 * (ANALYZE_JOB.COLLECT_GRACE_MS): the page may ask again if that response was
 * lost on the way, and then the job is deleted. Asking again does not restart
 * the clock.
 */
export function pollAnalyzeJob(id: string, token: string): AnalyzeJobStatus | null {
  const job = authorized(id, token);
  if (!job) return null;
  const status = job.status;
  if (status.done && !job.collected) {
    job.collected = true;
    setTimeout(() => jobs.delete(id), ANALYZE_JOB.COLLECT_GRACE_MS).unref?.();
  }
  return status;
}

/** Test hook: reset the store completely. */
export function _resetAnalyzeJobs(): void {
  reservedUploads = 0;
  jobs.clear();
}

/** Test hook: current live job count (also used by tests for the cap). */
export function _jobCount(): number {
  sweep();
  return jobs.size;
}
