import { describe, it, expect } from "vitest";
import {
  REPORT_NOT_FOUND_MESSAGE,
  sharedReportDate,
  sharedReportErrorMessage,
  sharedReportErrorStatus,
  sharedReportHead,
} from "../utils/sharedReportHead";

describe("sharedReportErrorStatus", () => {
  it("passes through 404 and 410, from either field a fetch error may carry", () => {
    expect(sharedReportErrorStatus({ statusCode: 404 })).toBe(404);
    expect(sharedReportErrorStatus({ status: 410 })).toBe(410);
  });

  // /report/abc: the API answers 400 for an id that is not shaped like one.
  // That is a mistyped link, and it used to be served as 200 "try again later".
  it("treats the API's 400 (an id that is not a report id) as not found", () => {
    expect(sharedReportErrorStatus({ statusCode: 400 })).toBe(404);
    expect(sharedReportErrorStatus({ status: 400 })).toBe(404);
  });

  it("makes no statement about the report for anything else", () => {
    expect(sharedReportErrorStatus(null)).toBeNull();
    expect(sharedReportErrorStatus(undefined)).toBeNull();
    expect(sharedReportErrorStatus({})).toBeNull();
    expect(sharedReportErrorStatus({ statusCode: 500 })).toBeNull();
    expect(sharedReportErrorStatus({ statusCode: 429 })).toBeNull();
    expect(sharedReportErrorStatus({ statusCode: 200 })).toBeNull();
  });
});

describe("sharedReportHead", () => {
  const head = sharedReportHead("Accessibility report: a.pdf", "https://x.test/report/1");

  it("keeps an unlisted link out of search", () => {
    expect(head.meta).toContainEqual({ name: "robots", content: "noindex, nofollow" });
  });

  it("points canonical and og:url at the report itself", () => {
    expect(head.link).toEqual([{ rel: "canonical", href: "https://x.test/report/1" }]);
    expect(head.meta).toContainEqual({ property: "og:url", content: "https://x.test/report/1" });
  });

  it("uses the one title everywhere a title shows", () => {
    // Every page's title ends with the site's name (utils/pageTitle.ts).
    expect(head.title).toBe("Accessibility report: a.pdf — Accessibility Audit");
    expect(head.meta).toContainEqual({ property: "og:title", content: head.title });
    expect(head.meta).toContainEqual({ name: "twitter:title", content: head.title });
  });
});

describe("sharedReportErrorMessage", () => {
  it("says the link may be incorrect for 404 and for 400", () => {
    expect(sharedReportErrorMessage({ statusCode: 404 })).toBe(REPORT_NOT_FOUND_MESSAGE);
    expect(sharedReportErrorMessage({ statusCode: 400 })).toBe(REPORT_NOT_FOUND_MESSAGE);
    expect(REPORT_NOT_FOUND_MESSAGE).toContain("link may be incorrect");
  });

  it("says expired for 410, and asks to try again only when the fault may pass", () => {
    expect(sharedReportErrorMessage({ statusCode: 410 })).toContain("expired");
    expect(sharedReportErrorMessage({ statusCode: 502 })).toContain("try again later");
    expect(sharedReportErrorMessage({ statusCode: 400 })).not.toContain("try again later");
    expect(sharedReportErrorMessage(null)).toBe("");
  });
});

// The date on a server-rendered report. The server (UTC) and the browser must
// write the same text on the first render, wherever either of them runs.
describe("sharedReportDate", () => {
  // 21:48 UTC on the 15th: already the 16th in Tokyo and Kiritimati, still
  // the 15th in Chicago and Pago Pago.
  const iso = "2026-08-15T21:48:49.400Z";

  it("before mount it is the UTC day, labelled, whatever zone the code runs in", () => {
    expect(sharedReportDate(iso, false)).toBe("August 15, 2026 (UTC)");
    // A zone passed in is ignored until the page has mounted.
    expect(sharedReportDate(iso, false, "Pacific/Kiritimati")).toBe("August 15, 2026 (UTC)");
  });

  it("after mount it is the reader's own day, unlabelled", () => {
    expect(sharedReportDate(iso, true, "Pacific/Kiritimati")).toBe("August 16, 2026");
    expect(sharedReportDate(iso, true, "Asia/Tokyo")).toBe("August 16, 2026");
    expect(sharedReportDate(iso, true, "UTC")).toBe("August 15, 2026");
    expect(sharedReportDate(iso, true, "America/Chicago")).toBe("August 15, 2026");
    expect(sharedReportDate(iso, true, "Pacific/Pago_Pago")).toBe("August 15, 2026");
  });

  it("with no zone given it uses the zone the code runs in", () => {
    const local = new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    expect(sharedReportDate(iso, true)).toBe(local);
  });

  it("a value that is not a date gives no text, not 'Invalid Date'", () => {
    expect(sharedReportDate("not a date", false)).toBe("");
    expect(sharedReportDate("not a date", true)).toBe("");
  });
});
