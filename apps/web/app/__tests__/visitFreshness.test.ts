import { describe, it, expect } from "vitest";
import { markLeft, startVisit } from "~/utils/visitFreshness";
import { readAuditSession, saveFinishedAudit, saveRunningAudit } from "~/utils/auditSession";
import { readBatchSession, saveBatchSession } from "~/utils/batchSession";
import { readPreviousResult, savePreviousResult } from "~/utils/comparePrevious";
import type { SessionStore } from "~/utils/auditSession";
import { BROWSER_SESSION } from "../../../../audit.config";

/** An in-memory sessionStorage. A browser gives a reopened or duplicated tab
 *  a COPY of the closed tab's store, which is what these tests stand in for. */
function makeStore(failWrites = false): SessionStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failWrites) throw new Error("QuotaExceededError");
      map.set(k, v);
    },
    removeItem: (k: string) => void map.delete(k),
  };
}

const V = "1.192.2";
const LIMIT = 60_000;
const T0 = 1_800_000_000_000;
const R = { filename: "a.pdf", grade: "A", categories: [] };
const report = { filename: "a.pdf", categories: [] } as never;

/** Everything the page keeps for a tab: a finished report, a finished batch
 *  and the earlier report of a re-check. */
function fillStore(st: SessionStore) {
  saveFinishedAudit({ result: report, filename: "a.pdf", savedAt: T0, appVersion: V }, st);
  saveBatchSession(
    {
      items: [
        { id: "1", filename: "a.pdf", fileSize: 1, status: "done", result: R, error: null },
        { id: "2", filename: "b.pdf", fileSize: 1, status: "done", result: R, error: null },
      ],
      activeIndex: 0,
      savedAt: T0,
      appVersion: V,
    },
    st,
  );
  savePreviousResult({ result: { filename: "a.pdf", categories: [] }, appVersion: V }, st);
}

function whatIsLeft(st: SessionStore, now: number) {
  return {
    audit: readAuditSession({ now, appVersion: V, ttlMs: 600_000 }, st),
    batch: readBatchSession({ now, appVersion: V, ttlMs: 12 * 3_600_000 }, st),
    previous: readPreviousResult({ appVersion: V }, st),
  };
}

describe("visitFreshness — a visit that begins more than a minute after the last one starts empty", () => {
  it("the limit in audit.config.ts is one minute", () => {
    // Written out on purpose: changing it is a decision (owner, 2026-12-07).
    expect(BROWSER_SESSION.AWAY_LIMIT_MS).toBe(60_000);
  });

  it("keeps everything across a reload (left a moment ago)", () => {
    const st = makeStore();
    fillStore(st);
    markLeft(T0, st);
    expect(startVisit({ now: T0 + 800, limitMs: LIMIT }, st)).toBe("kept");
    const left = whatIsLeft(st, T0 + 800);
    expect(left.audit?.kind).toBe("result");
    expect(left.batch?.items).toHaveLength(2);
    expect(left.previous).not.toBeNull();
  });

  it("keeps everything at exactly the limit", () => {
    const st = makeStore();
    fillStore(st);
    markLeft(T0, st);
    expect(startVisit({ now: T0 + LIMIT, limitMs: LIMIT }, st)).toBe("kept");
    expect(whatIsLeft(st, T0 + LIMIT).audit).not.toBeNull();
  });

  it("wipes the report, the batch and the earlier report when a closed tab is reopened later", () => {
    const st = makeStore();
    fillStore(st);
    markLeft(T0, st);
    expect(startVisit({ now: T0 + LIMIT + 1, limitMs: LIMIT }, st)).toBe("wiped");
    expect(whatIsLeft(st, T0 + LIMIT + 1)).toEqual({ audit: null, batch: null, previous: null });
    // Nothing of the old visit is left in the store at all.
    expect(st.map.size).toBe(0);
  });

  it("wipes a job that was still running, too", () => {
    const st = makeStore();
    saveRunningAudit(
      {
        jobId: "j",
        token: "t",
        filename: "a.pdf",
        fileType: "pdf",
        startedAt: T0,
        appVersion: V,
      },
      st,
    );
    markLeft(T0, st);
    startVisit({ now: T0 + 2 * LIMIT, limitMs: LIMIT }, st);
    expect(whatIsLeft(st, T0 + 2 * LIMIT).audit).toBeNull();
  });

  it("wipes when no leaving time was recorded (a duplicated tab, a crash)", () => {
    const st = makeStore();
    fillStore(st);
    expect(startVisit({ now: T0, limitMs: LIMIT }, st)).toBe("wiped");
    expect(st.map.size).toBe(0);
  });

  it("wipes when the leaving time is unreadable or in the future", () => {
    for (const bad of ["soon", "", "NaN", String(T0 + 5_000)]) {
      const st = makeStore();
      fillStore(st);
      st.setItem("fa:left-at:v1", bad);
      expect(startVisit({ now: T0, limitMs: LIMIT }, st)).toBe("wiped");
      expect(whatIsLeft(st, T0).audit).toBeNull();
    }
  });

  it("uses a leaving time once: a later in-page return cannot be judged by an old one", () => {
    const st = makeStore();
    fillStore(st);
    markLeft(T0, st);
    startVisit({ now: T0 + 500, limitMs: LIMIT }, st);
    expect(st.getItem("fa:left-at:v1")).toBeNull();
  });

  it("a store that refuses writes breaks nothing", () => {
    const st = makeStore(true);
    expect(() => markLeft(T0, st)).not.toThrow();
    expect(() => startVisit({ now: T0, limitMs: LIMIT }, st)).not.toThrow();
  });
});
