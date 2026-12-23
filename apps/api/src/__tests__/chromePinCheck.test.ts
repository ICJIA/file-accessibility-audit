/**
 * `pnpm chrome-pin` (2026-12-23): the weekly check that the browser this
 * service installs is still a current one. The rule, on real release dates,
 * and that GitHub really runs it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareVersions, judgeChromePin } from "../../../../scripts/lib/chromePin.js";

// Chrome's stable channel for Linux, as its own history service lists it.
const releases = [
  { version: "157.0.8103.78", serving: { startTime: "2026-11-11T21:45:02Z" } },
  { version: "158.0.8127.36", serving: { startTime: "2026-11-17T18:56:40Z" } },
  { version: "158.0.8127.88", serving: { startTime: "2026-11-23T20:45:37Z" } },
  { version: "158.0.8127.107", serving: { startTime: "2026-12-01T19:42:46Z" } },
];
const judge = (pinned: string, now: string, stable = "158.0.8127.107", list = releases) =>
  judgeChromePin({ pinned, stable, releases: list, now: Date.parse(now), graceDays: 14 });

describe("the rule", () => {
  it("compares versions as numbers, not as text", () => {
    expect(compareVersions("159.0.8154.9", "159.0.8154.112")).toBeLessThan(0);
    expect(compareVersions("99.0.0.0", "100.0.0.0")).toBeLessThan(0);
    expect(compareVersions("158.0.8127.88", "158.0.8127.88")).toBe(0);
    expect(() => compareVersions("stable", "158.0.8127.88")).toThrow();
  });

  it("passes on the current build, and on one newer than the listed stable", () => {
    expect(judge("158.0.8127.107", "2027-06-01T00:00:00Z").ok).toBe(true);
    expect(judge("159.0.0.1", "2027-06-01T00:00:00Z").ok).toBe(true);
  });

  it("allows 14 days after the first newer build, then fails", () => {
    expect(judge("158.0.8127.36", "2026-12-07T20:00:00Z").ok).toBe(true);
    const late = judge("158.0.8127.36", "2026-12-09T00:00:00Z");
    expect(late.ok).toBe(false);
    expect(late.message).toContain("158.0.8127.107");
  });

  it("counts from the first newer build: weekly releases do not restart the clock", () => {
    // The newest build is 7 days old here, the first one missed is 21.
    expect(judge("157.0.8103.78", "2026-12-08T20:00:00Z").ok).toBe(false);
  });

  it("does not pass when a newer build exists and its date is unknown", () => {
    expect(judge("158.0.8127.36", "2026-12-02T00:00:00Z", "158.0.8127.107", []).ok).toBe(false);
  });
});

describe("WIRING", () => {
  const read = (p: string) => readFileSync(new URL(`../../../../${p}`, import.meta.url), "utf8");

  it("runs every week on GitHub, through the package script", () => {
    const workflow = read(".github/workflows/chrome-pin.yml");
    expect(workflow).toMatch(/cron: "\d+ \d+ \* \* 1"/);
    expect(workflow).toMatch(/run: pnpm chrome-pin/);
    expect(JSON.parse(read("package.json")).scripts["chrome-pin"]).toContain(
      "scripts/check-chrome-pin.ts",
    );
  });

  it("uses the same pinned actions as the main CI", () => {
    const pins = (s: string) => [...s.matchAll(/uses: (\S+@[0-9a-f]{40})/g)].map((m) => m[1]!);
    const ci = new Set(pins(read(".github/workflows/ci.yml")));
    const mine = pins(read(".github/workflows/chrome-pin.yml"));
    expect(mine.length).toBe(3);
    for (const p of mine) expect(ci).toContain(p);
  });
});
