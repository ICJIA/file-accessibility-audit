import { pageTitle } from "~/utils/pageTitle";

/**
 * Head and HTTP status for the two shared-report pages
 * (pages/report/[id].vue and pages/page-report/[id].vue).
 *
 * Both are UNLISTED links: anyone holding the URL can read the report, and
 * nothing else should lead to it. Neither page used to set any of this, so
 * each inherited the site-wide head from nuxt.config.ts — the home page's
 * title, the home page's canonical URL, and no robots directive — and a
 * missing or expired report was served as `200 OK`.
 */

type MaybeFetchError = { statusCode?: number; status?: number } | null | undefined;

/**
 * The real HTTP status for a report that could not be shown: 404 (no such
 * report) or 410 (expired). Null for anything else — a transient upstream
 * failure is not a statement about the report, and the page is left as it is.
 *
 * 400 counts as 404. The API answers 400 for an id that is not shaped like a
 * report id at all (/report/abc), which is exactly what a mistyped or
 * cut-short link looks like: the page used to answer 200 and say "Please try
 * again later", sending the reader to retry a link that can never work.
 */
export function sharedReportErrorStatus(error: MaybeFetchError): 404 | 410 | null {
  const code = error?.statusCode ?? error?.status;
  if (code === 400 || code === 404) return 404;
  return code === 410 ? 410 : null;
}

export const REPORT_NOT_FOUND_MESSAGE =
  "This report was not found. It may have been removed or the link may be incorrect.";

/** What the "Report Not Available" state says, by the API's answer. */
export function sharedReportErrorMessage(error: MaybeFetchError): string {
  if (!error) return "";
  const status = sharedReportErrorStatus(error);
  if (status === 410) return "This report link has expired.";
  if (status === 404) return REPORT_NOT_FOUND_MESSAGE;
  return "Unable to load this report. Please try again later.";
}

/** What the same state says when the stored report cannot be shown: its
 *  contents are not in the form this page reads. Waiting will not change
 *  that, so it does not say "try again later". */
export const REPORT_UNREADABLE_MESSAGE =
  "This report cannot be shown. It was saved in a form this page cannot read. Check the document again to get a new report.";

/**
 * A stored timestamp as an unambiguous ISO string.
 *
 * The API hands back `createdAt` exactly as SQLite keeps it:
 * "2026-12-04 16:34:51". That is UTC, but nothing in the text says so, and
 * JavaScript reads a date-time with no zone as LOCAL time. So the server and
 * each reader's browser placed the same report at different moments: "Shared
 * on" was off by the reader's distance from UTC, and whenever that crossed
 * midnight the page's two renders disagreed (a hydration mismatch; found
 * 2026-12 by loading a report with the browser set to Pago Pago).
 * A zone-less SQLite date-time gets its "Z"; anything else is left alone.
 */
export function storedTimeToIso(value: string): string;
export function storedTimeToIso(value: unknown): unknown;
export function storedTimeToIso(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)$/.exec(value.trim());
  return m ? `${m[1]}T${m[2]}Z` : value;
}

/**
 * The date a shared report shows, on a page that is rendered on the server and
 * then again in the browser. A date written in "whoever is running the code"'s
 * time zone differs between the two whenever the report was shared in the
 * evening, US time — the server (UTC) says the next day — and Vue reports the
 * difference as a hydration mismatch. So: UTC, and labelled as UTC, for the
 * server render and the first browser render; the reader's own time zone once
 * the page has mounted (`hydrated`).
 */
export function sharedReportDate(dateStr: string, hydrated: boolean, timeZone?: string): string {
  const date = new Date(storedTimeToIso(dateStr));
  if (Number.isNaN(date.getTime())) return "";
  const text = date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...(hydrated ? (timeZone ? { timeZone } : {}) : { timeZone: "UTC" }),
  });
  return hydrated ? text : `${text} (UTC)`;
}

/**
 * The head for a shared-report page. `title` is plain text — it reaches the
 * document through useHead, which escapes it; it is never placed as HTML.
 *
 *   - robots: noindex, nofollow — an unlisted link stays out of search;
 *   - referrer: no-referrer — the address is never passed on to another page;
 *   - canonical / og:url: the report's OWN address, replacing the home-page
 *     values the site-wide head would otherwise leave on it;
 *   - og/twitter title: the same title, so a pasted link's preview names the
 *     report instead of the tool's home page.
 */
export interface SharedReportHead {
  title: string;
  meta: Array<
    | { name: "robots" | "twitter:title" | "referrer"; content: string }
    | { property: "og:title" | "og:url"; content: string }
  >;
  link: Array<{ rel: "canonical"; href: string }>;
}

export function sharedReportHead(name: string, selfUrl: string): SharedReportHead {
  // Ends with the site's name, like every other page's title.
  const title = pageTitle(name);
  return {
    title,
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      // The address IS the key to this report: it is never sent as a referrer.
      // The response header says the same (nuxt.config.ts routeRules); this
      // covers a visit that arrives by client-side navigation, with no
      // response of its own.
      { name: "referrer", content: "no-referrer" },
      { property: "og:title", content: title },
      { property: "og:url", content: selfUrl },
      { name: "twitter:title", content: title },
    ],
    link: [{ rel: "canonical", href: selfUrl }],
  };
}
