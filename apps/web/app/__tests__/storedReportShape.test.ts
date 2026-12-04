import { describe, it, expect } from "vitest";
import { isDocumentReport, isPageReport } from "../utils/storedReportShape";

// What the shared-report pages check before they render a stored row. Rows
// saved before the v1.168.0 seal can hold any JSON a caller posted.
const CATEGORY = {
  id: "alt_text",
  label: "Alt Text on Images",
  weight: 0.2,
  score: 40,
  grade: "F",
  severity: "Critical",
  findings: ["3 images have no alternative text"],
  explanation: "Images need a text alternative.",
  helpLinks: [{ label: "WCAG 1.1.1", url: "https://www.w3.org/WAI/WCAG21/Understanding/" }],
};
const DOCUMENT = {
  filename: "report.pdf",
  pageCount: 12,
  overallScore: 71,
  grade: "C",
  isScanned: false,
  executiveSummary: "Some issues.",
  categories: [CATEGORY],
};
const PAGE = {
  url: "https://example.test/",
  pageTitle: "Example",
  audited: "2026-08-15T21:48:49.400Z",
  score: 87,
  grade: "B",
  violationCount: 1,
  violations: [{ id: "link-name", impact: "serious", nodes: [{ target: ["a"] }] }],
};

describe("isDocumentReport", () => {
  it("accepts a real result, and an old one that lacks the optional fields", () => {
    expect(isDocumentReport(DOCUMENT)).toBe(true);
    expect(
      isDocumentReport({
        filename: "old.pdf",
        overallScore: 90,
        grade: "A",
        categories: [{ id: "x", label: "X", score: null, severity: null, findings: [] }],
      }),
    ).toBe(true);
    // Word files often carry no page count.
    expect(isDocumentReport({ ...DOCUMENT, pageCount: null })).toBe(true);
  });

  it("refuses findings that are not text (the row that answered 500)", () => {
    expect(isDocumentReport({ ...DOCUMENT, categories: [{ ...CATEGORY, findings: [123] }] })).toBe(
      false,
    );
    expect(
      isDocumentReport({
        ...DOCUMENT,
        scoreProfiles: { strict: { categories: [{ ...CATEGORY, findings: [null] }] } },
      }),
    ).toBe(false);
  });

  it("refuses a field of the wrong kind, wherever it is", () => {
    expect(isDocumentReport({ ...DOCUMENT, filename: 7 })).toBe(false);
    expect(isDocumentReport({ ...DOCUMENT, overallScore: "71" })).toBe(false);
    expect(isDocumentReport({ ...DOCUMENT, pageCount: "12" })).toBe(false);
    expect(isDocumentReport({ ...DOCUMENT, categories: {} })).toBe(false);
    expect(isDocumentReport({ ...DOCUMENT, categories: [null] })).toBe(false);
    expect(isDocumentReport({ ...DOCUMENT, warnings: [{}] })).toBe(false);
    expect(isDocumentReport({ ...DOCUMENT, pdfUaVerdict: "pass" })).toBe(false);
    expect(isDocumentReport({ ...DOCUMENT, categories: [{ ...CATEGORY, helpLinks: [5] }] })).toBe(
      false,
    );
  });

  it("refuses a web-page audit and anything that is not an object", () => {
    expect(isDocumentReport(PAGE)).toBe(false);
    for (const v of [null, undefined, "text", 5, [], true]) expect(isDocumentReport(v)).toBe(false);
  });
});

describe("isPageReport", () => {
  it("accepts a page audit, and an old one with no violation lists", () => {
    expect(isPageReport(PAGE)).toBe(true);
    expect(isPageReport({ url: "https://example.test/", score: 100, grade: "A" })).toBe(true);
  });

  it("refuses a document report and wrongly typed fields", () => {
    expect(isPageReport(DOCUMENT)).toBe(false);
    expect(isPageReport({ ...PAGE, url: 5 })).toBe(false);
    expect(isPageReport({ ...PAGE, violations: [123] })).toBe(false);
    expect(isPageReport({ ...PAGE, incomplete: "none" })).toBe(false);
    expect(isPageReport({ ...PAGE, violations: [{ id: "x", nodes: [{ target: "a" }] }] })).toBe(
      false,
    );
    for (const v of [null, undefined, "text", []]) expect(isPageReport(v)).toBe(false);
  });
});
