/**
 * A finished report nobody collects leaves server memory at its limit even
 * when nothing else touches the store (data-retention review 2026-11-30).
 * The sweep used to run only on access, so on a quiet server the policy's
 * "at most 10 minutes" depended on the next visitor arriving.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});
afterEach(() => vi.useRealTimers());

describe("analyze-job store: the limit is enforced by a timer, not by traffic", () => {
  it("an uncollected finished job is gone by its limit, with no access at all", async () => {
    const store = await import("../services/analyzeJobs.js");
    const job = store.createAnalyzeJob(true)!;
    store.finishJob(job.id, { result: { overallScore: 90 } as never });
    expect(store._jobCountNoSweep()).toBe(1);

    await vi.advanceTimersByTimeAsync(store.JOB_TTL_MS - 2 * 60_000);
    expect(store._jobCountNoSweep()).toBe(1);

    // By the limit itself — not a minute after it — the job is gone.
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(store._jobCountNoSweep()).toBe(0);
    expect(store.JOB_TTL_MS).toBe(10 * 60_000);
  });
});
