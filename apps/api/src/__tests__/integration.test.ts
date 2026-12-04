import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { analyzePDF } from "../services/pdfAnalyzer.js";
import type { AnalysisResult } from "../services/pdfAnalyzer.js";

// ---------------------------------------------------------------------------
// Full pipeline integration tests using real PDF files
// ---------------------------------------------------------------------------
// These tests run the complete analysis pipeline: QPDF → pdfjs → scorer.
// They catch regressions in PDF parsing that unit tests with mock data miss
// (e.g., the QPDF v2 JSON format issue where objects wrap in { value: {...} }).
//
// Prerequisites: QPDF must be installed (`brew install qpdf` / `apt install qpdf`)
// ---------------------------------------------------------------------------

const fixturesDir = path.join(import.meta.dirname, "fixtures");

function loadFixture(filename: string): Buffer {
  return fs.readFileSync(path.join(fixturesDir, filename));
}

function findCategory(result: AnalysisResult, id: string) {
  const cat = result.categories.find((c) => c.id === id);
  if (!cat) throw new Error(`Category "${id}" not found`);
  return cat;
}

// ---------------------------------------------------------------------------
// Accessible PDF — syllabus_accessible.pdf
// ---------------------------------------------------------------------------
// This PDF is fully tagged with structure tree, headings (H1–H6), title,
// language declaration, alt text on images, tables with headers, and
// descriptive links. It should score A (90+).
// ---------------------------------------------------------------------------

// Each describe analyses its document in a beforeAll, never inside an it():
// a test must not depend on another test having run first (the suite is
// shuffled in review, and a single test run with `-t` has to stand alone).
describe("integration: accessible PDF", () => {
  let result: AnalysisResult;

  beforeAll(async () => {
    result = await analyzePDF(loadFixture("accessible.pdf"), "accessible.pdf");
  }, 60_000);

  it("analyzes without errors", () => {
    expect(result.warnings).toHaveLength(0);
    expect(result.categories.length).toBeGreaterThan(0);
  });

  it("is not detected as scanned", () => {
    expect(result.isScanned).toBe(false);
  });

  it("scores 80+ overall (grade A or B)", () => {
    expect(result.overallScore).toBeGreaterThanOrEqual(80);
    expect(["A", "B"]).toContain(result.grade);
  });

  it("has extractable tagged text (score >= 80)", () => {
    const cat = findCategory(result, "text_extractability");
    expect(cat.score).toBeGreaterThanOrEqual(80);
  });

  // Title is set and DisplayDocTitle is on (50 points), but the language
  // declaration is WRONG and now costs the other 25: this fixture — the same
  // syllabus circulated as a "100% accessible" reference document — declares
  // /Lang FR on unmistakably English text. Its Word source is correct
  // (en-US, with one genuinely French sentence marked fr-FR); the export
  // promoted that sentence's language to the whole file. The tag is present
  // and well-formed, so veraPDF passes the document outright and this test
  // asserted 100 for a year. It is a real WCAG 3.1.1 failure: a screen reader
  // follows the declaration and reads the whole English document with French
  // pronunciation. Detected 2026-08-29; see languagePlausibility.ts.
  it("has a title, but its declared language contradicts the text (score 75)", () => {
    const cat = findCategory(result, "title_language");
    expect(cat.score).toBe(75);
    expect(cat.findings.join("\n")).toMatch(
      /declares its language as .*but the text reads as English/i,
    );
  });

  it("has proper heading structure (score 100)", () => {
    const cat = findCategory(result, "heading_structure");
    expect(cat.score).toBe(100);
  });

  // Wiring, not just logic: the outline must survive the FULL pipeline
  // (qpdf binary + pdfjs + scorer), not merely the pdfjs unit that
  // extracts it. Each entry is `  H2 "Section Title"`.
  it("emits the Heading Outline signals with real heading text", () => {
    const cat = findCategory(result, "heading_structure");
    const start = cat.findings.indexOf("--- Heading Outline ---");
    expect(start).toBeGreaterThan(-1);
    expect(cat.findings[start + 1]).toMatch(/^ {2}H[1-6]? ".+"$/);
  });

  it("has alt text on all images (score 100)", () => {
    const cat = findCategory(result, "alt_text");
    expect(cat.score).toBe(100);
  });

  it("has properly marked-up tables (score >= 50)", () => {
    const cat = findCategory(result, "table_markup");
    // Enhanced table scoring checks headers, scope, row structure, nesting,
    // caption, and column consistency. Most PDFs won't score 100 unless
    // they have scope attributes and captions on every table.
    expect(cat.score).toBeGreaterThanOrEqual(50);
  });

  it("has descriptive links (score 100)", () => {
    const cat = findCategory(result, "link_quality");
    expect(cat.score).toBe(100);
  });

  it("all categories have explanations and help links", () => {
    for (const cat of result.categories) {
      expect(cat.explanation).toBeTruthy();
      expect(cat.helpLinks).toBeDefined();
      expect(cat.helpLinks.length).toBeGreaterThan(0);
    }
  });

  it("returns correct metadata", () => {
    expect(result.filename).toBe("accessible.pdf");
    expect(result.fileType).toBe("pdf");
    expect(result.pageCount).toBeGreaterThan(0);
  });

  it("executive summary describes document quality", () => {
    expect(result.executiveSummary.length).toBeGreaterThan(20);
  });

  it("detects the PDF/UA identifier from XMP metadata (pdfjs, not qpdf)", () => {
    const cat = findCategory(result, "text_extractability");
    expect(cat.findings.some((f) => f.includes("PDF/UA"))).toBe(true);
    expect(cat.findings.some((f) => f.includes("No PDF/UA identifier"))).toBe(false);
  });

  it("detects artifact tagging from the page content stream", () => {
    const cat = findCategory(result, "text_extractability");
    expect(cat.findings.some((f) => f.includes("tagged as artifacts"))).toBe(true);
    expect(cat.findings.some((f) => f.includes("No artifact tags found"))).toBe(false);
  });

  it("does not append the Acrobat How-to-Fix guide to categories scoring 100", () => {
    for (const cat of result.categories) {
      if (cat.score === 100) {
        expect(cat.findings.some((f) => f.includes("Adobe Acrobat: How to Fix"))).toBe(false);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Inaccessible PDF — file-example_PDF_1MB_not_accessible.pdf
// ---------------------------------------------------------------------------
// This PDF has text but NO structure tree (untagged), no headings, and
// incomplete metadata. It should score F or D (well below 60).
// ---------------------------------------------------------------------------

describe("integration: inaccessible PDF", () => {
  let result: AnalysisResult;

  beforeAll(async () => {
    result = await analyzePDF(loadFixture("inaccessible.pdf"), "inaccessible.pdf");
  }, 60_000);

  it("analyzes to a full set of categories", () => {
    expect(result.filename).toBe("inaccessible.pdf");
    expect(result.categories.length).toBeGreaterThan(0);
  });

  it("is not detected as scanned (it has text, just no tags)", () => {
    expect(result.isScanned).toBe(false);
  });

  it("scores below 60 overall (grade F)", () => {
    expect(result.overallScore).toBeLessThan(60);
    expect(result.grade).toBe("F");
  });

  it("text is present but not tagged (score 50)", () => {
    const cat = findCategory(result, "text_extractability");
    expect(cat.score).toBe(50);
    expect(cat.findings.some((f) => f.includes("NOT tagged"))).toBe(true);
  });

  it("has no heading structure (score 0, Critical)", () => {
    const cat = findCategory(result, "heading_structure");
    expect(cat.score).toBe(0);
    expect(cat.severity).toBe("Critical");
  });

  it("has no structure tree → reading order fails (score 0, Critical)", () => {
    const cat = findCategory(result, "reading_order");
    expect(cat.score).toBe(0);
    expect(cat.severity).toBe("Critical");
  });

  it("has at least one critical issue", () => {
    const criticals = result.categories.filter((c) => c.severity === "Critical");
    expect(criticals.length).toBeGreaterThanOrEqual(1);
  });

  it("executive summary reflects the confirmed WCAG failures", () => {
    expect(result.conformance.status).toBe("fail");
    expect(result.executiveSummary).toContain(`does not yet meet WCAG 2.1 Level AA`);
  });

  it("all categories have explanations and help links", () => {
    for (const cat of result.categories) {
      expect(cat.explanation).toBeTruthy();
      expect(cat.helpLinks).toBeDefined();
      expect(cat.helpLinks.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// Cross-check: accessible PDF should outscore inaccessible PDF
// ---------------------------------------------------------------------------

describe("integration: comparative scoring", () => {
  let accessible: AnalysisResult;
  let inaccessible: AnalysisResult;

  beforeAll(async () => {
    [accessible, inaccessible] = await Promise.all([
      analyzePDF(loadFixture("accessible.pdf"), "accessible.pdf"),
      analyzePDF(loadFixture("inaccessible.pdf"), "inaccessible.pdf"),
    ]);
  }, 60_000);

  it("accessible PDF scores significantly higher", () => {
    expect(accessible.overallScore).toBeGreaterThan(inaccessible.overallScore + 30);
  });

  it("accessible PDF has a better grade", () => {
    const gradeOrder = ["F", "D", "C", "B", "A"];
    expect(gradeOrder.indexOf(accessible.grade)).toBeGreaterThan(
      gradeOrder.indexOf(inaccessible.grade),
    );
  });

  it("accessible PDF has fewer critical issues", () => {
    const accessibleCriticals = accessible.categories.filter(
      (c) => c.severity === "Critical",
    ).length;
    const inaccessibleCriticals = inaccessible.categories.filter(
      (c) => c.severity === "Critical",
    ).length;
    expect(accessibleCriticals).toBeLessThan(inaccessibleCriticals);
  });

  it("no false positive: inaccessible PDF does NOT score A", () => {
    expect(inaccessible.grade).not.toBe("A");
    expect(inaccessible.grade).not.toBe("B");
  });

  it("no false negative: accessible PDF does NOT score F", () => {
    expect(accessible.grade).not.toBe("F");
    expect(accessible.grade).not.toBe("D");
  });
});

describe("integration: malformed PDF handling", () => {
  it("rejects malformed PDFs instead of scoring them as scanned", async () => {
    const malformed = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\n%%EOF\n");

    await expect(analyzePDF(malformed, "broken.pdf")).rejects.toThrow("PDF parsing failed");
  });
});
