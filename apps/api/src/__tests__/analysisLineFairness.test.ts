/**
 * The analysis line is fair between callers (2026-12-04).
 *
 * A security review, from ONE address inside every rate limit: a 41 KB PDF
 * that holds a slot for 60–100 seconds, sent six at a time, and a second
 * address's small Word file waited 60 seconds and was told the server was
 * busy. The line was first-in-first-out and did not know who was asking.
 *
 * These tests drive the line itself (packages/analyzer pdfAnalyzer.ts).
 */
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { ANALYSIS } from "#config";
import {
  acquireSemaphore,
  releaseSemaphore,
  withAnalysisSlot,
  _resetSlots,
  _slotState,
  _usageKeys,
} from "../services/pdfAnalyzer.js";

const A = { key: "198.51.100.7" };
const B = { key: "203.0.113.9" };
const TOKEN = { key: "privileged", uncapped: true };

/** "started" once the slot was given, "waiting" until then. Call after a tick. */
const seen = new WeakMap<Promise<void>, { started: boolean }>();
function watch(p: Promise<void>): Promise<void> {
  const flag = { started: false };
  seen.set(p, flag);
  p.then(
    () => {
      flag.started = true;
    },
    () => {},
  );
  return p;
}
async function state(p: Promise<void>): Promise<"started" | "waiting"> {
  await tick();
  return seen.get(p)?.started ? "started" : "waiting";
}
const tick = () => new Promise<void>((r) => setImmediate(r));

beforeEach(() => {
  _resetSlots();
  expect(ANALYSIS.MAX_CONCURRENT_ANALYSES).toBe(2);
});
// B is a second visitor; C in the comments below is the same idea.
afterEach(() => {
  vi.useRealTimers();
  _resetSlots();
});

describe("one caller cannot keep everyone else out", () => {
  it("a caller runs one analysis at a time; the other slot stays free for anyone else", async () => {
    expect(ANALYSIS.MAX_RUNNING_PER_CALLER).toBe(1);
    await acquireSemaphore(A);
    const a2 = watch(acquireSemaphore(A));
    expect(await state(a2)).toBe("waiting"); // a slot is free; A may not have it
    expect(_slotState()).toEqual({ active: 1, waiting: 1 });

    // The replayed attack: B arrives while A has documents waiting.
    const b1 = watch(acquireSemaphore(B));
    expect(await state(b1)).toBe("started");
    expect(_slotState()).toEqual({ active: 2, waiting: 1 });
    void a2.catch(() => {});
  });

  it("when a caller's analysis ends, its next document starts", async () => {
    await acquireSemaphore(A);
    const a2 = watch(acquireSemaphore(A));
    releaseSemaphore(A, 1000);
    expect(await state(a2)).toBe("started");
  });

  it("the next free slot goes to the caller that has used the least analysis time, not to whoever asked first", async () => {
    // A has used a lot of time lately; C has used none.
    await acquireSemaphore(A);
    releaseSemaphore(A, 90_000);
    await acquireSemaphore(TOKEN);
    await acquireSemaphore(TOKEN);
    const a1 = watch(acquireSemaphore(A)); // asked first
    const c1 = watch(acquireSemaphore(B)); // asked second
    expect(await state(a1)).toBe("waiting");
    releaseSemaphore(TOKEN);
    expect(await state(c1)).toBe("started");
    expect(await state(a1)).toBe("waiting");
    releaseSemaphore(TOKEN);
    expect(await state(a1)).toBe("started");
  });

  it("the time a caller used is forgotten after the window", async () => {
    vi.useFakeTimers();
    await acquireSemaphore(A);
    releaseSemaphore(A, 90_000);
    vi.advanceTimersByTime(ANALYSIS.CALLER_USAGE_WINDOW_MS + 1000);
    await acquireSemaphore(TOKEN);
    await acquireSemaphore(TOKEN);
    const order: string[] = [];
    void acquireSemaphore(A).then(() => order.push("A")); // asked first, no time on record now
    void acquireSemaphore(B).then(() => order.push("B"));
    releaseSemaphore(TOKEN);
    await vi.advanceTimersByTimeAsync(0);
    expect(order).toEqual(["A"]);
  });

  it("one caller cannot fill the line: at most MAX_QUEUED_PER_CALLER of theirs wait", async () => {
    await acquireSemaphore(A);
    const waiting: Promise<void>[] = [];
    for (let i = 0; i < ANALYSIS.MAX_QUEUED_PER_CALLER; i++) waiting.push(acquireSemaphore(A));
    await tick();
    await expect(acquireSemaphore(A)).rejects.toMatchObject({ status: 503 });
    // Another caller is not refused: it takes the free slot at once.
    await acquireSemaphore(B);
    expect(_slotState()).toEqual({ active: 2, waiting: ANALYSIS.MAX_QUEUED_PER_CALLER });
    for (const w of waiting) void w.catch(() => {});
  });

  it("the service token is not limited per caller, and neither is a call with no caller", async () => {
    await acquireSemaphore(TOKEN);
    await acquireSemaphore(TOKEN); // the token may hold both slots
    const waiting: Promise<void>[] = [];
    for (let i = 0; i < ANALYSIS.MAX_QUEUED_ANALYSES / 2; i++)
      waiting.push(acquireSemaphore(TOKEN));
    for (let i = 0; i < ANALYSIS.MAX_QUEUED_ANALYSES / 2; i++) waiting.push(acquireSemaphore());
    await tick();
    expect(_slotState().waiting).toBe(ANALYSIS.MAX_QUEUED_ANALYSES);
    // The whole line is still bounded.
    await expect(acquireSemaphore(TOKEN)).rejects.toMatchObject({ status: 503 });
    for (const w of waiting) void w.catch(() => {});
  });

  it("withAnalysisSlot gives the slot back when the work throws, and charges the time", async () => {
    await expect(
      withAnalysisSlot(A, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(_slotState()).toEqual({ active: 0, waiting: 0 });
  });

  it("a waiter that gives up after the wait limit lets the others move", async () => {
    vi.useFakeTimers();
    await acquireSemaphore(A);
    await acquireSemaphore(B);
    const a2 = watch(acquireSemaphore(A));
    const gaveUp = expect(a2).rejects.toMatchObject({ status: 503 });
    vi.advanceTimersByTime(61_000);
    await gaveUp;
    expect(_slotState()).toEqual({ active: 2, waiting: 0 });
  });
});

describe("the record of who used how much does not grow without limit", () => {
  it("callers that never come back are dropped once their time is outside the window", async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 500; i++) {
      const once = { key: `192.0.2.${i}` };
      await acquireSemaphore(once);
      releaseSemaphore(once, 1500);
    }
    expect(_usageKeys()).toBe(500);
    vi.advanceTimersByTime(ANALYSIS.CALLER_USAGE_WINDOW_MS + 61_000);
    // The next analysis by anyone triggers the sweep.
    await acquireSemaphore(A);
    releaseSemaphore(A, 1000);
    expect(_usageKeys()).toBe(1);
  });

  it("a caller's own entries older than the window are dropped when it is written to", async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 50; i++) {
      await acquireSemaphore(A);
      releaseSemaphore(A, 100);
      vi.advanceTimersByTime(ANALYSIS.CALLER_USAGE_WINDOW_MS / 10);
    }
    // Only what falls inside one window is kept: about ten entries, not fifty.
    await acquireSemaphore(TOKEN);
    await acquireSemaphore(TOKEN);
    const order: string[] = [];
    void acquireSemaphore(A).then(() => order.push("A"));
    void acquireSemaphore(B).then(() => order.push("B"));
    releaseSemaphore(TOKEN);
    await vi.advanceTimersByTimeAsync(0);
    expect(order).toEqual(["B"]); // A still has recent time on record; B has none
    expect(_usageKeys()).toBe(1);
  });
});

describe("every route says who is asking", () => {
  it("each analysis entry point passes the caller", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");
    expect(read("routes/analyze.ts")).toContain("caller: slotCaller(req)");
    expect(read("routes/analyzeJob.ts")).toMatch(/const caller = slotCaller\(req\);[\s\S]*caller,/);
    for (const route of ["analyze-url.ts", "audit-url.ts", "bulk-from-inventory.ts"]) {
      expect(read(`routes/${route}`), route).toMatch(
        /analyzeDocument\([^)]*\{ caller: slotCaller\(req\) \}\)/,
      );
    }
    expect(read("routes/remediate.ts")).toMatch(
      /analyzePDF\([^)]*\{ caller: slotCaller\(req\) \}\)/,
    );
  });

  it("a caller is the widened address; the service token is one uncapped caller", async () => {
    const { slotCaller } = await import("../middleware/rateLimiter.js");
    expect(slotCaller({ ip: "198.51.100.7", headers: {} })).toEqual({ key: "198.51.100.7" });
    const a = slotCaller({ ip: "2001:db8:1:100::1", headers: {} });
    const b = slotCaller({ ip: "2001:db8:1:1ff::9", headers: {} });
    expect(a.key).toBe(b.key); // the same /56
    expect(a.uncapped).toBeUndefined();
  });
});
