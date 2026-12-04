/**
 * How much uploaded data the API is holding in memory at once (2026-12-04).
 *
 * An upload is a buffer from the moment it has arrived until its analysis
 * ends. Two separate counts limited how MANY could be held (12 places for
 * /api/analyze, 16 unfinished jobs for /api/analyze-job), neither knew how
 * BIG they were or whose they were, and a job kept its buffer while it
 * waited up to two minutes for a busy line. A review sent 28 files of 25 MB
 * from one address and took the process from 103 MB to 801 MB, past the
 * 768 MB at which PM2 restarts it. A restart drops every audit in progress.
 *
 * One budget now covers both routes, counted in bytes from arrival until the
 * analysis ends:
 *
 *   UPLOAD_GUARD.MAX_HELD_BYTES              everyone together
 *   UPLOAD_GUARD.MAX_HELD_BYTES_PER_CALLER   one caller
 *
 * A document over either is refused with the ordinary "busy" answer (503 +
 * Retry-After) and nothing is kept. The service token is not limited per
 * caller but counts toward the total. Keys are the same widened address key
 * the analysis line uses; in memory only, never logged.
 */
import { UPLOAD_GUARD } from "#config";

let total = 0;
const heldBy = new Map<string, number>();

/**
 * Take `bytes` from the budget for `caller`. Returns the function that gives
 * them back (safe to call more than once), or null when the budget is full.
 */
export function holdDocument(
  caller: { key: string; uncapped?: boolean },
  bytes: number,
): (() => void) | null {
  const size = Math.max(0, Math.floor(bytes));
  if (total + size > UPLOAD_GUARD.MAX_HELD_BYTES) return null;
  const mine = heldBy.get(caller.key) ?? 0;
  if (!caller.uncapped && mine + size > UPLOAD_GUARD.MAX_HELD_BYTES_PER_CALLER) return null;
  total += size;
  heldBy.set(caller.key, mine + size);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    total = Math.max(0, total - size);
    const left = (heldBy.get(caller.key) ?? 0) - size;
    if (left > 0) heldBy.set(caller.key, left);
    else heldBy.delete(caller.key);
  };
}

/** Test hooks. */
export function _heldBytes(): number {
  return total;
}
export function _heldBytesFor(key: string): number {
  return heldBy.get(key) ?? 0;
}
export function _resetHeld(): void {
  total = 0;
  heldBy.clear();
}
