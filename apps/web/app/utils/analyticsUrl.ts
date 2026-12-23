/**
 * The page path reported to the self-hosted Plausible instance.
 *
 * Per-id routes collapse to their base route: every shared report lives
 * at /report/<hash>,
 * and every page audit at /page-report/<hash>, so the stock
 * auto-tracking script filled the dashboard's Top Pages with
 * single-visit rows for individual files (user screenshots, 2026-08-15
 * and 2026-08-18). The route is the meaningful unit of analytics; which
 * file's report was open is not the dashboard's business.
 *
 * /page-report must precede /report only if the patterns overlap — they
 * don't (each is anchored) — but keep every dynamic route listed here:
 * analyticsUrl.test.ts walks pages/ and fails on any [param] route this
 * function does not collapse.
 *
 * Pure function — callers pass a router path (never location.href), so
 * query strings and fragments are out of scope by construction.
 */
export function analyticsPagePath(path: string): string {
  // The repair page is gone (v1.208.0); an old bookmark still carries a job id.
  if (/^\/remediate(\/|$)/.test(path)) return "/remediate";
  if (/^\/report(\/|$)/.test(path)) return "/report";
  if (/^\/page-report(\/|$)/.test(path)) return "/page-report";
  return path;
}

/**
 * The referrer the analytics script may read.
 *
 * Plausible's script sends `document.referrer` with every pageview, and this
 * app cannot pass it a different one. When a visitor opens a second tab from
 * a shared report, that tab's referrer is the first tab's whole address,
 * the report id included. A same-site referrer is
 * therefore reduced to origin + route (the same collapsing analyticsPagePath
 * does for the page itself); a referrer from another site is not ours to
 * change and is returned as it is.
 */
export function analyticsReferrer(referrer: string, origin: string): string {
  if (!referrer) return referrer;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return referrer;
  }
  if (url.origin !== origin) return referrer;
  return origin + analyticsPagePath(url.pathname);
}
