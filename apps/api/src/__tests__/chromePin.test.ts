/**
 * The browser the page audit runs is the one .puppeteerrc.cjs names
 * (2026-12-23). Puppeteer pins a Chrome build of its own, and between its
 * releases that build falls behind: the one shipped until today predated the
 * fix for CVE-2026-125350, which was being used in attacks.
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import puppeteer from "puppeteer";

const require = createRequire(import.meta.url);
const configPath = fileURLToPath(new URL("../../../../.puppeteerrc.cjs", import.meta.url));

const parts = (v: string): number[] => v.split(".").map(Number);
function atLeast(version: string, floor: string): boolean {
  const [a, b] = [parts(version), parts(floor)];
  for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
  return true;
}

describe("the pinned Chrome", () => {
  const pinned: string = require(configPath).chrome.version;

  it("is a full build number, not a channel or a milestone", () => {
    // "stable" would make two installs of one commit run different browsers.
    expect(pinned).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
  });

  it("is not older than the last build raised for a security fix", () => {
    // Raise this with the pin. 159.0.8154.112: CVE-2026-155242 (critical).
    expect(atLeast(pinned, "159.0.8154.112")).toBe(true);
  });

  it("is the build puppeteer starts from this package's directory", async () => {
    // Found by searching upward from the working directory, as PM2 starts the
    // API (ecosystem.config.cjs). Not found = puppeteer's own older default.
    expect(await puppeteer.executablePath()).toContain(pinned);
  });
});
