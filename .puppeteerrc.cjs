/**
 * Which Chrome puppeteer downloads and starts. Read by the API (page audits),
 * `pnpm e2e` and CI, from any directory inside the repository.
 *
 * WHY IT IS NAMED HERE (2026-12-23). Puppeteer pins a build of its own, and
 * between its releases that build falls behind Chrome's security fixes. The
 * page audit opens live web pages, without Chromium's sandbox, so it must run
 * the current STABLE build. `pnpm audit` covers packages, not the browser one
 * of them downloads, so `pnpm chrome-pin` watches this line: every Monday on
 * GitHub, failing once a newer stable build has been out for 14 days.
 *
 * TO UPDATE: take "Stable" from
 *   https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions.json
 * and keep puppeteer (apps/api/package.json) on the release made for the same
 * Chrome milestone. rebuild.sh and CI download the build named here.
 *
 * @type {import("puppeteer").Configuration}
 */
module.exports = {
  chrome: { version: "159.0.8154.112" },
  // Never started by this project.
  "chrome-headless-shell": { skipDownload: true },
};
