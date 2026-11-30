/**
 * How many feedback emails may be sent (red team, 2026-11-30).
 *
 * Kept in memory, with the TIMES alone — never an address — copied to a small
 * file, because a restart otherwise cleared the shared limits, and holding
 * unfinished requests open could force one. The per-address counts are memory
 * only, like every rate-limit bucket.
 */
import { closeSync, openSync, readFileSync, renameSync, writeSync } from "node:fs";
import path from "node:path";
import { FEEDBACK } from "#config";
import { defaultDataDir } from "./dataDir.js";

interface Slot {
  at: number;
  /** Rate-limit buckets: the address (or /64), and for IPv6 its /48. Empty
   *  for a time read back from the file. */
  who: string;
  net: string;
}

export interface FeedbackLimits {
  take(who: string, now: number): { release: () => void } | { waitMs: number };
  /** After an answer that says "stop calling": no calls for a while. */
  pause(now: number): void;
}

/** "a:b:c:d::/64" → its /48. An IPv4 address has no wider group. */
export function widerNetwork(who: string): string {
  const m = /^([0-9a-f]+:[0-9a-f]+:[0-9a-f]+):[0-9a-f]+::\/64$/.exec(who);
  return m ? `${m[1]}::/48` : "";
}

export function timesFile(): string {
  return path.join(defaultDataDir(), "feedback-times.json");
}

function readTimes(file: string, now: number): Slot[] {
  try {
    const list: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(list)) return [];
    return list
      .filter((t): t is number => typeof t === "number" && Number.isFinite(t))
      .slice(-FEEDBACK.TOTAL_PER_DAY)
      .map((t) => ({ at: Math.min(t, now), who: "", net: "" }));
  } catch {
    return [];
  }
}

export function createFeedbackLimits(file: string | null, startedAt = Date.now()): FeedbackLimits {
  let slots: Slot[] = file ? readTimes(file, startedAt) : [];
  /** Every call to the mail service, accepted or not: never given back. */
  let calls: number[] = [];
  let pausedUntil = 0;

  function save(): void {
    if (!file) return;
    try {
      const fd = openSync(`${file}.tmp`, "w", 0o600);
      try {
        writeSync(fd, JSON.stringify(slots.map((s) => s.at)));
      } finally {
        closeSync(fd);
      }
      renameSync(`${file}.tmp`, file);
    } catch {
      console.warn("[feedback] the send times could not be saved; a restart will clear the limits");
    }
  }

  function take(who: string, now: number): { release: () => void } | { waitMs: number } {
    // A clock set back must not free places: later times count as now.
    for (const s of slots) if (s.at > now) s.at = now;
    calls = calls.map((t) => Math.min(t, now)).filter((t) => now - t < FEEDBACK.DAY_MS);
    slots = slots.filter((s) => now - s.at < FEEDBACK.DAY_MS);
    pausedUntil = Math.min(pausedUntil, now + FEEDBACK.PAUSE_MS);
    const net = widerNetwork(who);
    const within = (list: number[], ms: number) => list.filter((t) => now - t < ms);
    const times = slots.map((s) => s.at);
    const waits: number[] = pausedUntil > now ? [pausedUntil - now] : [];
    const limit = (list: number[], max: number, ms: number) => {
      // Room returns when enough of the oldest have passed out of the window.
      const recent = within(list, ms).sort((a, b) => a - b);
      if (recent.length >= max) waits.push(recent[recent.length - max]! + ms - now);
    };
    const mine = slots.filter((s) => s.who === who).map((s) => s.at);
    limit(mine, FEEDBACK.PER_ADDRESS_PER_DAY, FEEDBACK.DAY_MS);
    if (net) {
      const near = slots.filter((s) => s.net === net).map((s) => s.at);
      limit(near, FEEDBACK.PER_NETWORK_PER_DAY, FEEDBACK.DAY_MS);
    }
    limit(times, FEEDBACK.TOTAL_PER_HOUR, FEEDBACK.HOUR_MS);
    limit(times, FEEDBACK.TOTAL_PER_DAY, FEEDBACK.DAY_MS);
    limit(calls, FEEDBACK.CALLS_PER_HOUR, FEEDBACK.HOUR_MS);
    limit(calls, FEEDBACK.CALLS_PER_DAY, FEEDBACK.DAY_MS);
    if (waits.length > 0) return { waitMs: Math.max(...waits) };

    const slot = { at: now, who, net };
    slots.push(slot);
    calls.push(now);
    save();
    return {
      release() {
        slots = slots.filter((s) => s !== slot);
        save();
      },
    };
  }

  return {
    take,
    pause(now) {
      pausedUntil = now + FEEDBACK.PAUSE_MS;
    },
  };
}
