/**
 * scripts/check-chrome-pin.ts — is the Chrome this service installs still a
 * current one?
 *
 *   pnpm chrome-pin
 *
 * The web-page audit opens live pages in the build named in .puppeteerrc.cjs.
 * `pnpm audit` covers packages, not that browser: it once stayed two months
 * behind, without the fix for a flaw that was being used in attacks (v1.202.1).
 * GitHub runs this every Monday (.github/workflows/chrome-pin.yml), and a
 * failed run sends an email.
 *
 * Two public Google addresses, no key and nothing about this project sent.
 */
import { createRequire } from "node:module";
import { judgeChromePin, type ChromeRelease } from "./lib/chromePin.js";

const GRACE_DAYS = 14;
const DOWNLOADS =
  "https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions.json";
const HISTORY =
  "https://versionhistory.googleapis.com/v1/chrome/platforms/linux/channels/stable/versions/all/releases";

async function getJson(url: string): Promise<any> {
  let last: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
  throw new Error(`${new URL(url).host} did not answer: ${(last as Error).message}`);
}

const pinned: string = createRequire(import.meta.url)("../.puppeteerrc.cjs").chrome.version;
try {
  const stable: string = (await getJson(DOWNLOADS)).channels.Stable.version;
  const query = new URLSearchParams({
    filter: `version>${pinned}`,
    order_by: "starttime asc",
    page_size: "50",
  });
  const releases: ChromeRelease[] = (await getJson(`${HISTORY}?${query}`)).releases ?? [];
  const verdict = judgeChromePin({
    pinned,
    stable,
    releases,
    now: Date.now(),
    graceDays: GRACE_DAYS,
  });
  console.log(`${verdict.ok ? "PASS" : "FAIL"}  ${verdict.message}`);
  if (!verdict.ok) {
    console.log(
      `\nTo fix: put ${stable} in .puppeteerrc.cjs and in chromePin.test.ts, run \`pnpm install\` and\n` +
        "`pnpm --filter api exec puppeteer browsers install chrome`, then release and deploy.",
    );
    process.exitCode = 1;
  }
} catch (e) {
  console.log(`FAIL  The check could not run: ${(e as Error).message}`);
  process.exitCode = 1;
}
