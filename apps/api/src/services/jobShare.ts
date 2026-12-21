/**
 * How many unfinished audit jobs each caller has (2026-12-21).
 *
 * POST /api/analyze-job had ANALYZE_JOB.MAX_UNFINISHED_JOBS places and no
 * per-caller share. The analysis line behind it is fair between callers
 * (2026-12-04), but a job refused by the line keeps its place while it waits
 * and asks again, for up to two minutes. So one address sending a small slow
 * PDF held all 16 places, and other visitors were refused before their file
 * was read: 9 of 11 in the replay.
 *
 * Counted here and not on the job: a job carries no owner (data-retention
 * policy § 2). This is a number per widened address key, in memory only,
 * dropped when it reaches zero, never logged — like services/heldDocuments.ts.
 */
import { ANALYZE_JOB } from "#config";

const unfinished = new Map<string, number>();

/** Take a place in the caller's share: its (idempotent) release, or null. */
export function takeJobShare(caller: { key: string; uncapped?: boolean }): (() => void) | null {
  if (caller.uncapped) return () => {};
  const mine = unfinished.get(caller.key) ?? 0;
  if (mine >= ANALYZE_JOB.MAX_UNFINISHED_JOBS_PER_CALLER) return null;
  unfinished.set(caller.key, mine + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (unfinished.get(caller.key) ?? 1) - 1;
    if (left > 0) unfinished.set(caller.key, left);
    else unfinished.delete(caller.key);
  };
}

/** Test hooks. */
export function _jobsOf(key: string): number {
  return unfinished.get(key) ?? 0;
}
export function _resetJobShares(): void {
  unfinished.clear();
}
