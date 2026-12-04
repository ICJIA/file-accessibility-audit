/**
 * Every category weight, for every format, written out as a literal.
 *
 * Why this file exists. A reviewer swapped heading_structure (0.15) and
 * table_markup (0.1) in packages/shared/src/scoring.ts and all 6,032 tests,
 * the synthetic-controls battery and the Office trap battery stayed green.
 * The weights decide every published score, and nothing held them: the
 * existing checks asserted that the weights SUM to 1 (a swap keeps the sum),
 * pinned two of eleven PDF weights, and compared the scorer's output against
 * the same constant it was built from.
 *
 * So the numbers are typed here a second time, on purpose. Changing a weight
 * is a scoring-model decision that moves real documents' grades; it should
 * need an edit in two places and a look at the ledger, not one.
 *
 * Three layers:
 *   1. the configuration tables equal the literals below, key for key;
 *   2. the four real scorers hand those weights out on their categories
 *      (a table nobody reads would pass layer 1 forever);
 *   3. hand-computed aggregates, with the arithmetic in the comments, that
 *      come out differently if two weights trade places.
 */
import { describe, it, expect } from "vitest";
import { DOCX, PPTX, XLSX, SCORING_PROFILES, SCORING_WEIGHTS } from "#config";
import { SCORING_PROFILES as SHARED_PROFILES } from "@file-audit/shared";
import { scoreDocument, scoreDocx, scorePptx, scoreXlsx } from "../services/scorer.js";
import type { QpdfResult } from "../services/qpdfService.js";
import type { PdfjsResult } from "../services/pdfjsService.js";
import type { DocxAnalysis } from "../services/docxService.js";
import type { PptxAnalysis } from "../services/pptxService.js";
import type { XlsxAnalysis } from "../services/xlsxService.js";

// ---------------------------------------------------------------------------
// The published weights. Do not import these from anywhere.
// ---------------------------------------------------------------------------

const PDF_WEIGHTS = {
  text_extractability: 0.2,
  title_language: 0.15,
  heading_structure: 0.15,
  alt_text: 0.15,
  bookmarks: 0.05,
  table_markup: 0.1,
  link_quality: 0.05,
  pdf_ua_compliance: 0,
  color_contrast: 0,
  form_accessibility: 0.05,
  reading_order: 0.1,
};

const WORD_WEIGHTS = {
  text_extractability: 0.05,
  title_language: 0.18,
  heading_structure: 0.18,
  alt_text: 0.18,
  table_markup: 0.12,
  color_contrast: 0.12,
  list_structure: 0.09,
  link_quality: 0.08,
};

const POWERPOINT_WEIGHTS = {
  text_extractability: 0.05,
  title_language: 0.14,
  slide_titles: 0.18,
  alt_text: 0.18,
  reading_order: 0.1,
  table_markup: 0.1,
  color_contrast: 0.1,
  list_structure: 0.07,
  link_quality: 0.08,
};

const EXCEL_WEIGHTS = {
  text_extractability: 0.05,
  title_language: 0.12,
  sheet_names: 0,
  table_markup: 0.25,
  alt_text: 0.18,
  color_contrast: 0.12,
  link_quality: 0.1,
};

const scoredCount = (w: Record<string, number>) => Object.values(w).filter((v) => v > 0).length;
const total = (w: Record<string, number>) => Object.values(w).reduce((a, b) => a + b, 0);

describe("category weights — the configuration equals the published numbers", () => {
  it("PDF: 9 scored categories, weights exactly as published", () => {
    expect(SCORING_PROFILES.strict.weights).toEqual(PDF_WEIGHTS);
    // The alias the engine imports, and the copy the web app imports, are the
    // same table — not a second one that could be edited alone.
    expect(SCORING_WEIGHTS).toEqual(PDF_WEIGHTS);
    expect(SHARED_PROFILES.strict.weights).toEqual(PDF_WEIGHTS);
    expect(scoredCount(PDF_WEIGHTS)).toBe(9);
    expect(total(PDF_WEIGHTS)).toBeCloseTo(1, 10);
  });

  it("Word: 8 scored categories, weights exactly as published", () => {
    expect(DOCX.SCORING_WEIGHTS).toEqual(WORD_WEIGHTS);
    expect(scoredCount(WORD_WEIGHTS)).toBe(8);
    expect(total(WORD_WEIGHTS)).toBeCloseTo(1, 10);
  });

  it("PowerPoint: 9 scored categories, weights exactly as published", () => {
    expect(PPTX.SCORING_WEIGHTS).toEqual(POWERPOINT_WEIGHTS);
    expect(scoredCount(POWERPOINT_WEIGHTS)).toBe(9);
    expect(total(POWERPOINT_WEIGHTS)).toBeCloseTo(1, 10);
  });

  it("Excel: 6 scored categories (sheet names carry no weight), weights exactly as published", () => {
    expect(XLSX.SCORING_WEIGHTS).toEqual(EXCEL_WEIGHTS);
    expect(scoredCount(EXCEL_WEIGHTS)).toBe(6);
    // Excel's weights do not sum to 1 (0.82): the scorer divides by the
    // weight actually counted, so they do not need to.
    expect(total(EXCEL_WEIGHTS)).toBeCloseTo(0.82, 10);
  });
});

// ---------------------------------------------------------------------------
// Inputs for the real scorers
// ---------------------------------------------------------------------------

function qpdf(over: Partial<QpdfResult> = {}): QpdfResult {
  return {
    hasStructTree: true,
    hasLang: true,
    lang: "en-US",
    hasOutlines: true,
    outlineCount: 5,
    outlineTitles: [],
    hasAcroForm: true,
    formFields: [{ hasTU: true }, { hasTU: true }],
    images: [
      { ref: "10 0 R", hasAlt: true },
      { ref: "11 0 R", hasAlt: true },
    ],
    imageObjectCount: 0,
    headings: [
      { level: "H1", tag: "/H1" },
      { level: "H2", tag: "/H2" },
      { level: "H3", tag: "/H3" },
    ],
    tables: [
      {
        hasHeaders: true,
        headerCount: 3,
        dataCellCount: 9,
        hasScope: true,
        scopeMissingCount: 0,
        hasRowStructure: true,
        rowCount: 4,
        hasNestedTable: false,
        hasCaption: true,
        hasConsistentColumns: true,
        columnCounts: [3, 3, 3, 3],
        hasHeaderAssociation: true,
        simpleHeaderLayout: false,
      },
    ],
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

function pdfjs(over: Partial<PdfjsResult> = {}): PdfjsResult {
  return {
    pageCount: 20,
    hasText: true,
    textLength: 5000,
    title: "Annual Report 2025",
    author: null,
    subject: null,
    lang: "en-US",
    hasOutlines: true,
    outlineCount: 5,
    links: [{ url: "https://example.com", text: "View the full report" }],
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
    ...over,
  } as PdfjsResult;
}

function word(over: Partial<DocxAnalysis> = {}): DocxAnalysis {
  return {
    metadata: {
      title: "Quarterly Report",
      creator: "Author",
      language: "en-US",
      pageCount: 2,
      wordCount: 500,
    },
    headings: [
      { level: 1, text: "Introduction" },
      { level: 2, text: "Details" },
    ],
    fakeHeadings: [],
    images: [],
    tables: [],
    links: [],
    lists: { realListItems: 0, manualBulletParagraphs: 0 },
    contrast: { checkedRuns: 4, unresolvedRuns: 0, failing: [] },
    paragraphCount: 6,
    emptyHeadingCount: 0,
    parse: { documentOk: true, stylesState: "ok", coreState: "ok" },
    ...over,
  } as DocxAnalysis;
}

function deck(over: Partial<PptxAnalysis> = {}): PptxAnalysis {
  return {
    metadata: { title: "Deck", creator: "x", language: "en-US", slideCount: 2 },
    slides: [
      { index: 1, title: "Welcome", titleIsFirstShape: true, shapeCount: 2 },
      { index: 2, title: "Agenda", titleIsFirstShape: true, shapeCount: 3 },
    ],
    fakeHeadings: [],
    images: [],
    tables: [],
    links: [],
    lists: { realListItems: 0, manualBulletParagraphs: 0 },
    contrast: { checkedRuns: 1, unresolvedRuns: 0, failing: [] },
    hasMedia: false,
    shapeCount: 5,
    ...over,
  } as PptxAnalysis;
}

function workbook(over: Partial<XlsxAnalysis> = {}): XlsxAnalysis {
  return {
    metadata: { title: "Ledger", creator: "x", sheetCount: 1 },
    sheets: [
      {
        name: "FY26 Grants",
        hidden: false,
        defaultNamed: false,
        mergedRangeCount: 0,
        usedRangeCellCount: 80,
        hasDefinedTable: true,
      },
    ],
    tables: [{ sheetName: "FY26 Grants", name: "Grants", hasHeaderRow: true }],
    images: [],
    links: [],
    contrast: { checkedRuns: 1, unresolvedRuns: 0, failing: [] },
    totalCellsWithValue: 40,
    textBoxCount: 0,
    ...over,
  } as XlsxAnalysis;
}

interface Scored {
  overallScore: number;
  grade: string;
  categories: Array<{ id: string; weight: number; score: number | null; notAssessed?: boolean }>;
}

/** id → weight for every category the scorer returned with a weight above 0. */
const weightsOf = (r: Scored) =>
  Object.fromEntries(r.categories.filter((c) => c.weight > 0).map((c) => [c.id, c.weight]));
const positive = (w: Record<string, number>) =>
  Object.fromEntries(Object.entries(w).filter(([, v]) => v > 0));
const scoreOf = (r: Scored, id: string) => r.categories.find((c) => c.id === id)!.score;

describe("category weights — the scorers hand out the published numbers", () => {
  it("PDF scorer", () => {
    expect(weightsOf(scoreDocument(qpdf(), pdfjs()))).toEqual(positive(PDF_WEIGHTS));
  });

  it("Word scorer", () => {
    expect(weightsOf(scoreDocx(word()))).toEqual(positive(WORD_WEIGHTS));
  });

  it("PowerPoint scorer", () => {
    expect(weightsOf(scorePptx(deck()))).toEqual(positive(POWERPOINT_WEIGHTS));
  });

  it("Excel scorer", () => {
    expect(weightsOf(scoreXlsx(workbook()))).toEqual(positive(EXCEL_WEIGHTS));
  });
});

/**
 * The aggregate, written out independently of the engine:
 *
 *   counted  = every category except those marked "not assessed"
 *   raw      = round( Σ (score, or 100 when not applicable) × weight / Σ weight )
 *   overall  = raw, lowered to 69 if any scored category is Critical,
 *              79 if the worst is Moderate, 89 if the worst is Minor
 *
 * Every example is chosen so the raw average lands BELOW that ceiling.
 * Otherwise the ceiling hides the weights and the example proves nothing:
 * a PDF with only "no alt text" reads 69 whatever alt_text weighs.
 *
 * Each test first asserts the category scores it computes from, so a change
 * in how a single category is scored fails on that line and says so, rather
 * than looking like a weight change.
 */
describe("category weights — hand-computed aggregates", () => {
  it("Excel, two defects: no workbook title and a table with no header row → 76", () => {
    const r = scoreXlsx(
      workbook({
        metadata: { title: null, creator: "x", sheetCount: 1 },
        tables: [{ sheetName: "FY26 Grants", name: "Grants", hasHeaderRow: false }],
      } as Partial<XlsxAnalysis>),
    );
    expect(scoreOf(r, "title_language")).toBe(50);
    expect(scoreOf(r, "table_markup")).toBe(45);
    // Counted weight: 0.05 + 0.12 + 0.25 + 0.18 + 0.12 + 0.10 = 0.82
    //   text 0.05×100 = 5      title 0.12×50  = 6     table 0.25×45 = 11.25
    //   alt  0.18×100 = 18     contrast 0.12×100 = 12 links 0.10×100 = 10
    //   sum = 62.25;  62.25 / 0.82 = 75.9 → 76   (ceiling for Moderate is 79)
    // With title_language and table_markup swapped: (5+12.5+5.4+18+12+10)/0.82 = 76.7 → 77.
    expect(r.overallScore).toBe(76);
    expect(r.grade).toBe("C");
  });

  it("PDF, three defects: no title or language, no alt text, a table without headers → 61", () => {
    const r = scoreDocument(
      qpdf({
        hasLang: false,
        lang: null,
        images: [
          { ref: "10 0 R", hasAlt: false },
          { ref: "11 0 R", hasAlt: false },
        ],
        tables: [
          {
            ...qpdf().tables[0],
            hasHeaders: false,
            headerCount: 0,
            hasScope: false,
            hasHeaderAssociation: false,
            hasCaption: false,
          },
        ],
      }),
      pdfjs({ title: null, lang: null }),
    );
    expect(scoreOf(r, "title_language")).toBe(0);
    expect(scoreOf(r, "alt_text")).toBe(0);
    expect(scoreOf(r, "table_markup")).toBe(45);
    // reading_order (0.10) is not assessed for this input and leaves the
    // denominator; colour contrast carries no weight. Counted weight = 0.90.
    //   text 0.20×100 = 20   title 0.15×0 = 0    headings 0.15×100 = 15
    //   alt  0.15×0   = 0    bookmarks 0.05×100 = 5   table 0.10×45 = 4.5
    //   links 0.05×100 = 5   forms 0.05×100 = 5
    //   sum = 54.5;  54.5 / 0.90 = 60.6 → 61   (ceiling for Critical is 69)
    // With heading_structure and table_markup swapped (the mutation that
    // survived): (20+0+10+0+5+6.75+5+5)/0.90 = 57.5 → 58.
    expect(r.categories.find((c) => c.id === "reading_order")!.notAssessed).toBe(true);
    expect(r.overallScore).toBe(61);
    expect(r.grade).toBe("D");
  });

  it("Word, two defects: no title or language, and a picture with no description → 64", () => {
    const r = scoreDocx(
      word({
        metadata: { title: null, creator: null, language: null, pageCount: 2, wordCount: 500 },
        images: [{ altText: null, decorative: false, titleOnly: false }],
      }),
    );
    expect(scoreOf(r, "title_language")).toBe(0);
    expect(scoreOf(r, "alt_text")).toBe(0);
    // All eight weighted categories are counted (weight 1.00); the ones with
    // nothing to check count as 100.
    //   100 − 0.18×100 (title_language) − 0.18×100 (alt_text) = 64
    expect(r.overallScore).toBe(64);
    expect(r.grade).toBe("D");
  });

  it("PowerPoint, two defects: no title or language, and a picture with no description → 68", () => {
    const r = scorePptx(
      deck({
        metadata: { title: null, creator: "x", language: null, slideCount: 2 },
        images: [{ slide: 1, altText: null, decorative: false }],
      } as unknown as Partial<PptxAnalysis>),
    );
    expect(scoreOf(r, "title_language")).toBe(0);
    expect(scoreOf(r, "alt_text")).toBe(0);
    // All nine weighted categories are counted (weight 1.00).
    //   100 − 0.14×100 (title_language) − 0.18×100 (alt_text) = 68
    expect(r.overallScore).toBe(68);
    expect(r.grade).toBe("D");
  });
});
