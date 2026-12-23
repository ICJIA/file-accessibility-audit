/** The decision behind `pnpm chrome-pin`, apart from the network calls. */

export interface ChromeRelease {
  version: string;
  serving: { startTime: string };
}

export interface ChromePinVerdict {
  ok: boolean;
  message: string;
}

const VERSION = /^\d+\.\d+\.\d+\.\d+$/;

/** Negative when `a` is the older version. */
export function compareVersions(a: string, b: string): number {
  if (!VERSION.test(a) || !VERSION.test(b)) throw new Error(`not a version: ${a} / ${b}`);
  const [x, y] = [a.split(".").map(Number), b.split(".").map(Number)];
  for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
  return 0;
}

/**
 * Chrome releases a new stable build about once a week, most with security
 * fixes. Failing on the first day would mean a mail every week, which is soon
 * ignored. So the check fails once a NEWER stable build has been out for more
 * than `graceDays`: the time is counted from the first build after the pinned
 * one, not from the newest, or weekly releases would restart the clock.
 */
export function judgeChromePin(input: {
  pinned: string;
  /** The current stable build that can be downloaded. */
  stable: string;
  /** Stable releases of Chrome, any order. Only newer ones than the pin count. */
  releases: ChromeRelease[];
  now: number;
  graceDays: number;
}): ChromePinVerdict {
  const { pinned, stable, releases, now, graceDays } = input;
  if (compareVersions(pinned, stable) >= 0) {
    return { ok: true, message: `Chrome ${pinned} is the current stable build.` };
  }
  const starts = releases
    .filter((r) => compareVersions(r.version, pinned) > 0)
    .map((r) => Date.parse(r.serving.startTime))
    .filter((t) => Number.isFinite(t));
  if (starts.length === 0) {
    // Newer exists, but nobody can say since when: do not pass in silence.
    return {
      ok: false,
      message: `Chrome ${pinned} is behind the stable build ${stable}, and its release date is not known.`,
    };
  }
  const days = Math.floor((now - Math.min(...starts)) / 86_400_000);
  const behind = `Chrome ${pinned} has been behind for ${days} day${days === 1 ? "" : "s"}; stable is ${stable}.`;
  return days > graceDays
    ? { ok: false, message: behind }
    : {
        ok: true,
        message: `${behind} Update it within ${graceDays} days of the first newer build.`,
      };
}
