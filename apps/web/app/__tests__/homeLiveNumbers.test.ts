/**
 * The count of checks is reported to the state and compared with the status
 * page by auditors (2026-12-01): the home and trust pages show what /status
 * says, or say that it could not be read. Never an older figure.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as vue from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { fillLive, liveCounts, liveText, LIVE_KEYS } from "~/utils/liveNumbers";
import { TRUST_BODY } from "~/data/trustBody";
import stats from "../../../../scripts/brief-stats.json";

const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const body = (total: number, over: object = {}) => ({
  database: "ok",
  checked_at_chicago: "Dec 1, 2026, 9:00:00 AM CST",
  documents_audited: { total, last_30d: 318 },
  document_progress_30d: { reaudited: 10, reached_a: 3 },
  ...over,
});

const request = vi.fn();
const g = globalThis as Record<string, unknown>;
g.useState = (_k: string, init: () => unknown) => vue.ref(init());
g.useRequestFetch = () => request;
const { useLiveCounts } = await import("~/composables/useLiveCounts");
g.useLiveCounts = useLiveCounts;
const { default: Tiles } = await import("~/components/HomeLiveNumbers.vue");

let hidden = false;
beforeEach(() => {
  vi.useFakeTimers();
  request.mockReset();
  hidden = false;
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => (hidden ? "hidden" : "visible"),
  });
});
afterEach(() => vi.useRealTimers());
const tile = (w: ReturnType<typeof mount>) =>
  w.get('[data-testid="live-number-checkups"]').text().replace(/\s+/g, " ");
const tick = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await flushPromises();
};

describe("reading a /status body", () => {
  it("takes the figures as they are, zero included", () => {
    expect(liveCounts(body(13019))).toEqual({
      total: 13019,
      last30d: 318,
      reaudited: 10,
      reachedA: 3,
      asOf: "Dec 1, 2026, 9:00:00 AM CST",
    });
    expect(liveCounts(body(0))?.total).toBe(0);
  });

  it("null for anything that is not a reading", () => {
    for (const b of [
      null,
      "<html>",
      {},
      body(5, { database: "down" }),
      body(5, { documents_audited: {} }),
      body(5, { documents_audited: { total: "5", last_30d: 1 } }),
      body(5, { document_progress_30d: undefined }),
      body(-1),
      body(1.5),
    ]) {
      expect(liveCounts(b), JSON.stringify(b)).toBeNull();
    }
  });
});

describe("the home page's count", () => {
  it("shows what /status says, when it was read, and what it counts", async () => {
    request.mockResolvedValue(body(13019));
    const w = mount(Tiles);
    await flushPromises();
    expect(tile(w)).toContain("13,019 Documents checked");
    expect(tile(w)).toContain("as of Dec 1, 2026, 9:00:00 AM CST");
    expect(tile(w)).toContain("The same document checked again counts again");
    expect(request.mock.calls[0]![0]).toBe("/status?format=json");
    w.unmount();
  });

  it("follows every 15 seconds", async () => {
    request.mockResolvedValue(body(100));
    const w = mount(Tiles);
    await flushPromises();
    request.mockResolvedValue(body(101));
    await tick(14_000);
    expect(tile(w)).toContain("100 Documents checked");
    await tick(1_000);
    expect(tile(w)).toContain("101 Documents checked");
    w.unmount();
  });

  it("no figure before the first reading: never the release's", async () => {
    request.mockReturnValue(new Promise(() => {}));
    const w = mount(Tiles);
    expect(tile(w)).toContain("— Documents checked");
    expect(tile(w)).not.toContain(stats.cache.audits_total.toLocaleString("en-US"));
    expect(tile(w)).not.toMatch(/\d/);
    await tick(10_000);
    expect(tile(w)).toContain("Count unavailable right now");
    w.unmount();
  });

  it.each([
    ["a failed request", () => Promise.reject(new Error("offline"))],
    ["a limiter's answer", () => Promise.resolve({ error: "Too many" })],
    ["an unreadable database", () => Promise.resolve(body(0, { database: "down" }))],
    ["a status page that says the API is down", () => Promise.resolve({ status: "down" })],
  ])("clears the figure after %s, and recovers", async (_n, fail) => {
    request.mockResolvedValue(body(100));
    const w = mount(Tiles);
    await flushPromises();
    request.mockImplementation(fail);
    await tick(15_000);
    expect(tile(w)).toContain("Count unavailable right now");
    expect(tile(w)).not.toMatch(/\d/);
    expect(w.get('[data-testid="live-number-checkups"] a').attributes("href")).toBe("/status");
    request.mockImplementation(() => Promise.resolve(body(102)));
    await tick(15_000);
    expect(tile(w)).toContain("102 Documents checked");
    w.unmount();
  });

  it("a slow earlier answer cannot replace a later one", async () => {
    let late!: (v: unknown) => void;
    request.mockReturnValueOnce(new Promise((r) => (late = r)));
    const w = mount(Tiles);
    request.mockResolvedValue(body(200));
    document.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();
    late(body(199));
    await flushPromises();
    expect(tile(w)).toContain("200 Documents checked");
    w.unmount();
  });

  it("rests while hidden, reads at once when seen again, and stops when closed", async () => {
    request.mockResolvedValue(body(1));
    const w = mount(Tiles);
    await flushPromises();
    hidden = true;
    await tick(60_000);
    expect(request).toHaveBeenCalledTimes(1);
    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();
    expect(request).toHaveBeenCalledTimes(2);
    w.unmount();
    await tick(60_000);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("reads the body of a 503 too (an engine can be down while the count is good)", async () => {
    request.mockResolvedValue(body(7));
    const w = mount(Tiles);
    await flushPromises();
    expect(request.mock.calls[0]![1]).toMatchObject({ ignoreResponseError: true, retry: 0 });
    w.unmount();
  });

  it("is read while the page is rendered on the server", () => {
    expect(read("composables/useLiveCounts.ts")).toMatch(
      /onServerPrefetch\(async \(\) => \{\s*const counts = await read\(SERVER_WAIT_MS\);\s*if \(counts\) reading\.value = \{ counts, state: "live" \};/,
    );
    expect(read("components/HomeLiveNumbers.vue")).not.toMatch(/stats\.cache/);
  });

  it("the tiles sit in the home page's What This Tool Does grid, in its own type", () => {
    const index = read("pages/index.vue");
    const section = index.slice(index.indexOf("What This Tool Does"));
    expect(section).toContain("<HomeLiveNumbers />");
    const tiles = read("components/HomeLiveNumbers.vue");
    const numeral = "pk-display font-black text-6xl sm:text-7xl text-[var(--text-heading)] mb-5";
    expect(index).toContain(numeral);
    expect(tiles.split(numeral).length - 1).toBe(3);
    expect(tiles).toContain('toLocaleString("en-US")');
    // /status is a server route, not a Vue page: a plain <a>, never NuxtLink.
    expect(tiles).toMatch(/<a href="\/status"/);
  });
});

describe("the trust page's counts", () => {
  const counts = liveCounts(body(24680))!;

  it("every count from /status is live, wherever it is written", () => {
    const keys = [...TRUST_BODY.matchAll(/data-live="([a-z_0-9]+)"/g)].map((m) => m[1]!);
    expect(new Set(keys)).toEqual(new Set(Object.keys(LIVE_KEYS)));
    expect(keys.filter((k) => k === "audits_total")).toHaveLength(2);
    const html = fillLive(TRUST_BODY, counts);
    expect(html.match(/24,680/g)).toHaveLength(2);
    // Nothing from the day the page was generated is left standing.
    expect(html).not.toContain(stats.cache.audits_total.toLocaleString("en-US"));
  });

  it("unread is a dash, never the generated figure", () => {
    const html = fillLive(TRUST_BODY, null);
    expect(html).not.toContain(stats.cache.audits_total.toLocaleString("en-US"));
    expect(html).toContain('<span data-live="audits_total">—</span>');
    expect(liveText("no_such_key", counts)).toBe("—");
    expect(liveText("constructor", counts)).toBe("—");
  });

  it("changes nothing else in the page", () => {
    const strip = (s: string) => s.replace(/(data-live="[a-z_0-9]+">)[^<]*/g, "$1");
    expect(strip(fillLive(TRUST_BODY, counts))).toBe(strip(TRUST_BODY));
  });
});
