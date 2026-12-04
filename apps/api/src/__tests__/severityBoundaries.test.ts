/**
 * The severity bands, at their edges, in the engine.
 *
 * Why this file exists. Moving the Moderate floor from 40 to 41 was caught by
 * one web label test and by nothing in the engine or the API: the existing
 * checks tried 39 and 69, one step inside each band, never the edge itself.
 * The band decides a category's label and, through the severity ceiling, the
 * document's grade (Critical holds a document at D, Moderate at C, Minor at B)
 * — so a category at exactly 40 is the difference between a C and a D.
 *
 * The published bands, written out:
 *     100        No issues found
 *     70 – 99    Minor
 *     40 – 69    Moderate
 *      0 – 39    Critical
 */
import { describe, it, expect } from "vitest";
import {
  SEVERITY_THRESHOLDS,
  GRADE_THRESHOLDS,
  severityForScore,
  gradeForScore,
  capScoreBySeverity,
  maxScoreForGrade,
} from "@file-audit/shared";
import { scoreDocument } from "../services/scorer.js";
import type { QpdfResult } from "../services/qpdfService.js";
import type { PdfjsResult } from "../services/pdfjsService.js";

/** The bands, independently of SEVERITY_THRESHOLDS. */
const published = (score: number) =>
  score >= 100 ? "No issues found" : score >= 70 ? "Minor" : score >= 40 ? "Moderate" : "Critical";

describe("severity bands — the table and the shared helper", () => {
  it("the table is exactly the published one", () => {
    expect(SEVERITY_THRESHOLDS).toEqual([
      { min: 100, severity: "No issues found" },
      { min: 70, severity: "Minor" },
      { min: 40, severity: "Moderate" },
      { min: 0, severity: "Critical" },
    ]);
  });

  it.each([
    [100, "No issues found"],
    [99, "Minor"],
    [70, "Minor"],
    [69, "Moderate"],
    [41, "Moderate"],
    [40, "Moderate"],
    [39, "Critical"],
    [1, "Critical"],
    [0, "Critical"],
  ])("a category at %i is %s", (score, severity) => {
    expect(severityForScore(score)).toBe(severity);
  });

  it("every whole score from 0 to 100 falls in its published band", () => {
    for (let s = 0; s <= 100; s++) expect(severityForScore(s), String(s)).toBe(published(s));
    expect(severityForScore(null)).toBeNull();
  });

  it("the grade bands at their edges: 90 A, 80 B, 70 C, 60 D", () => {
    expect(GRADE_THRESHOLDS.map((t) => [t.min, t.grade])).toEqual([
      [90, "A"],
      [80, "B"],
      [70, "C"],
      [60, "D"],
      [0, "F"],
    ]);
    for (const [score, grade] of [
      [100, "A"],
      [90, "A"],
      [89, "B"],
      [80, "B"],
      [79, "C"],
      [70, "C"],
      [69, "D"],
      [60, "D"],
      [59, "F"],
      [0, "F"],
    ] as const) {
      expect(gradeForScore(score), String(score)).toBe(grade);
    }
  });

  it("the ceiling each band puts on a document: Critical 69, Moderate 79, Minor 89", () => {
    expect(maxScoreForGrade("D")).toBe(69);
    expect(maxScoreForGrade("C")).toBe(79);
    expect(maxScoreForGrade("B")).toBe(89);
    // One category, at the edge of its band, against a raw average of 100.
    const capped = (score: number) =>
      capScoreBySeverity(100, [{ score, severity: severityForScore(score) }]);
    expect(capped(39)).toBe(69);
    expect(capped(40)).toBe(79);
    expect(capped(69)).toBe(79);
    expect(capped(70)).toBe(89);
    expect(capped(99)).toBe(89);
    expect(capped(100)).toBe(100);
  });
});

// ---------------------------------------------------------------------------
// The engine's own labelling, through the real PDF scorer
// ---------------------------------------------------------------------------

function qpdf(over: Partial<QpdfResult>): QpdfResult {
  return {
    hasStructTree: true,
    hasLang: true,
    lang: "en-US",
    hasOutlines: true,
    outlineCount: 5,
    outlineTitles: [],
    hasAcroForm: false,
    formFields: [],
    images: [],
    imageObjectCount: 0,
    headings: [
      { level: "H1", tag: "/H1" },
      { level: "H2", tag: "/H2" },
    ],
    tables: [],
    lists: [],
    paragraphCount: 0,
    hasMarkInfo: true,
    isMarkedContent: true,
    hasRoleMap: false,
    roleMapEntries: [],
    tabOrderPages: 20,
    totalPageCount: 20,
    langSpans: [],
    fonts: [],
    hasPdfUaIdentifier: true,
    pdfUaPart: "1",
    artifactCount: 4,
    actualTextCount: 1,
    expansionTextCount: 1,
    isEncrypted: false,
    accessibilityAllowed: null,
    displayDocTitle: true,
    hasXfa: false,
    needsRendering: false,
    suspectsFlag: false,
    structTreeDepth: 4,
    contentOrder: [0, 1, 2, 3, 4, 5],
    structTreeMcidsByPage: {},
    error: null,
    ...over,
  } as QpdfResult;
}

const pdfjs = {
  pageCount: 20,
  hasText: true,
  textLength: 5000,
  title: "Annual Report 2025",
  author: null,
  subject: null,
  lang: "en-US",
  hasOutlines: true,
  outlineCount: 5,
  links: [],
  imageCount: 0,
  emptyPages: [],
  metadata: {
    creator: null,
    producer: null,
    creationDate: null,
    modDate: null,
    pdfVersion: null,
    isEncrypted: false,
    keywords: null,
    author: null,
    subject: null,
    pageCount: 20,
  },
  error: null,
  contentStreamMcidsByPage: {},
} as unknown as PdfjsResult;

/** A PDF with 100 figures, `described` of which have alt text. */
function altText(described: number) {
  const images = Array.from({ length: 100 }, (_, i) => ({
    ref: `${i + 10} 0 R`,
    hasAlt: i < described,
  }));
  const result = scoreDocument(qpdf({ images }), pdfjs);
  return { result, category: result.categories.find((c) => c.id === "alt_text")! };
}

describe("severity bands — what the real scorer labels a category", () => {
  it("every score the scorer produces carries the label of its published band", () => {
    const seen = new Set<number>();
    for (let described = 0; described <= 100; described++) {
      const { category } = altText(described);
      if (category.score === null) continue;
      seen.add(category.score);
      expect(category.severity, `alt_text ${category.score}`).toBe(published(category.score));
    }
    // The sweep is only a boundary test if it LANDS on the boundaries. This is
    // a check on this test's own input: if alt-text scoring stops being
    // proportional, choose another category that can be driven to these
    // scores — do not delete the line.
    for (const edge of [39, 40, 69, 70, 99, 100]) {
      expect(seen.has(edge), `the sweep produced a category score of ${edge}`).toBe(true);
    }
  });

  it("a category at exactly 40 is Moderate and holds the document at C; at 39 it is Critical and holds it at D", () => {
    const at40 = altText(40);
    expect(at40.category.score).toBe(40);
    expect(at40.category.severity).toBe("Moderate");
    expect(at40.result.overallScore).toBeLessThanOrEqual(79);
    expect(at40.result.overallScore).toBeGreaterThan(69);
    expect(at40.result.grade).toBe("C");

    const at39 = altText(39);
    expect(at39.category.score).toBe(39);
    expect(at39.category.severity).toBe("Critical");
    expect(at39.result.overallScore).toBeLessThanOrEqual(69);
    expect(at39.result.grade).toBe("D");
  });

  it("a category at exactly 70 is Minor and holds the document at B; at 69 it is Moderate and holds it at C", () => {
    const at70 = altText(70);
    expect(at70.category.score).toBe(70);
    expect(at70.category.severity).toBe("Minor");
    expect(at70.result.grade).toBe("B");

    const at69 = altText(69);
    expect(at69.category.score).toBe(69);
    expect(at69.category.severity).toBe("Moderate");
    expect(at69.result.grade).toBe("C");
  });
});
