/**
 * "Where to fix it" for Word, PowerPoint and Excel (2026-12-03). Office files
 * have no fixed pages, so a place is what the program shows: the slide, the
 * sheet and cell, the heading a thing sits under, its Selection Pane name.
 * One finding per failing image, table or link, the first 25, then a count.
 * No score moves.
 */
import { describe, it, expect } from "vitest";
import { officeAction, officeLocation, officePlaceLine } from "@file-audit/shared";
import { scoreDocx, scorePptx, scoreXlsx } from "../services/scorer.js";
import type { DocxAnalysis } from "../services/docxService.js";
import type { PptxAnalysis } from "../services/pptxService.js";
import type { XlsxAnalysis } from "../services/xlsxService.js";

const contrast = { checkedRuns: 4, unresolvedRuns: 0, failing: [] };

function docx(over: Partial<DocxAnalysis> = {}): DocxAnalysis {
  return {
    metadata: { title: "Report", creator: "A", language: "en-US", pageCount: 2, wordCount: 500 },
    headings: [{ level: 1, text: "Introduction" }],
    fakeHeadings: [],
    images: [],
    tables: [],
    links: [],
    lists: { realListItems: 0, manualBulletParagraphs: 0 },
    contrast,
    paragraphCount: 6,
    emptyHeadingCount: 0,
    parse: { documentOk: true, stylesState: "ok", coreState: "ok" },
    ...over,
  };
}
function pptx(over: Partial<PptxAnalysis> = {}): PptxAnalysis {
  return {
    metadata: { title: "Deck", creator: "A", language: "en-US", slideCount: 2 } as never,
    slides: [
      { index: 1, title: "One", titleIsFirstShape: true, shapeCount: 3 },
      { index: 2, title: "Two", titleIsFirstShape: true, shapeCount: 3 },
    ],
    fakeHeadings: [],
    images: [],
    tables: [],
    links: [],
    lists: { realListItems: 0, manualBulletParagraphs: 0 },
    contrast,
    hasMedia: false,
    shapeCount: 6,
    ...over,
  };
}
function xlsx(over: Partial<XlsxAnalysis> = {}): XlsxAnalysis {
  return {
    metadata: { title: "Book", creator: "A", language: "en-US" } as never,
    sheets: [
      {
        name: "Budget",
        hidden: false,
        defaultNamed: false,
        mergedRangeCount: 0,
        usedRangeCellCount: 40,
        hasDefinedTable: true,
      },
    ],
    tables: [],
    images: [],
    links: [],
    contrast,
    totalCellsWithValue: 40,
    textBoxCount: 0,
    ...over,
  };
}
const places = (r: { categories: Array<{ id: string; findingDetails?: any[] }> }, id: string) =>
  (r.categories.find((c) => c.id === id)?.findingDetails ?? []).filter((d) =>
    /\.where_/.test(d.code),
  );
const noAlt = { altText: null, decorative: false, titleOnly: false };

describe("the words for an Office place", () => {
  it("say what each program shows", () => {
    expect(officePlaceLine({ kind: "image", slide: 4, name: "Picture 3" })).toBe(
      "Slide 4 · Picture 3",
    );
    expect(officePlaceLine({ kind: "image", sheet: "Budget", cell: "E2", name: "Image 1" })).toBe(
      "Sheet “Budget” · cell E2 · Image 1",
    );
    expect(
      officePlaceLine({ kind: "table", section: "Results", n: 2, of: 5, rows: 7, columns: 3 }),
    ).toBe("Under the heading “Results” · Table 2 of 5 · 7 rows × 3 columns");
    expect(officePlaceLine({ kind: "image", part: "header", name: "Picture 1" })).toBe(
      "In the header · Picture 1",
    );
    expect(officePlaceLine({ kind: "link" })).toBe("Place not recorded in the file");
    expect(officeAction({ kind: "table" }, "pptx")).toMatch(/Table Style Options/);
    expect(officeAction({ kind: "image", drawn: true }, "docx")).toMatch(/^A drawn shape/);
  });

  it("read from stored JSON, keep only what is what it claims to be", () => {
    expect(officeLocation(null)).toBeNull();
    expect(officeLocation({ kind: "thing" })).toBeNull();
    const loc = officeLocation({
      kind: "link",
      slide: -1,
      cell: "B7; DROP",
      range: "A1:D20",
      n: 9,
      of: 2,
      url: "https://example.org/x",
      name: 5,
    });
    expect(loc).toEqual({ kind: "link", range: "A1:D20", url: "https://example.org/x" });
  });
});

describe("Word", () => {
  it("places each image by name, heading and part; each table by heading and number; each link by heading", () => {
    const r = scoreDocx(
      docx({
        images: [
          { ...noAlt, name: "Picture 2", section: "Budget" },
          { ...noAlt, name: "Picture 1", location: "header" },
          { altText: "Agency seal", decorative: false, titleOnly: false, name: "Picture 3" },
        ],
        tables: [
          { hasHeaderRow: true, rowCount: 4, colCount: 3, hasNestedTable: false },
          {
            hasHeaderRow: false,
            rowCount: 7,
            colCount: 3,
            hasNestedTable: false,
            section: "Results",
          },
        ],
        links: [{ text: "", url: "https://example.org/apply", section: "How to apply" }],
      }),
    );
    expect(places(r, "alt_text").map((d) => d.text)).toEqual([
      "Where: Under the heading “Budget” · Picture 2. Right-click it → View Alt Text, and describe it — or mark it as decorative if it carries no meaning.",
      "Where: In the header · Picture 1. Right-click it → View Alt Text, and describe it — or mark it as decorative if it carries no meaning.",
    ]);
    expect(places(r, "table_markup")[0].office).toEqual({
      kind: "table",
      n: 2,
      of: 2,
      rows: 7,
      columns: 3,
      section: "Results",
    });
    expect(places(r, "link_quality")[0].text).toMatch(
      /^Where: Under the heading “How to apply” · the link to https:\/\/example\.org\/apply\./,
    );
  });

  it("names the first 25 and counts the rest", () => {
    const r = scoreDocx(docx({ images: Array.from({ length: 30 }, () => ({ ...noAlt })) }));
    const p = places(r, "alt_text");
    expect(p.filter((d) => d.code === "docx.alt_text.where_image")).toHaveLength(25);
    expect(p.find((d) => d.code === "docx.alt_text.where_more")?.text).toBe(
      "And 5 more image(s) like these.",
    );
  });

  it("moves no score", () => {
    const a = docx({ images: [{ ...noAlt, name: "Picture 2", section: "Budget" }] });
    const b = docx({ images: [{ ...noAlt }] });
    expect(scoreDocx(a).overallScore).toBe(scoreDocx(b).overallScore);
  });
});

describe("PowerPoint", () => {
  it("places images, tables and links by slide", () => {
    const r = scorePptx(
      pptx({
        images: [{ ...noAlt, slide: 2, name: "Rectangle 4", drawnShape: true }],
        tables: [{ hasHeaderRow: false, rowCount: 3, colCount: 3, slide: 1 }],
        links: [{ text: "", url: "https://example.org", slide: 2 }],
      }),
    );
    expect(places(r, "alt_text")[0].text).toMatch(
      /^Where: Slide 2 · Rectangle 4\. A drawn shape: right-click it/,
    );
    expect(places(r, "table_markup")[0].text).toMatch(/^Where: Slide 1 · 3 rows × 3 columns\./);
    expect(places(r, "link_quality")[0].office).toEqual({
      kind: "link",
      slide: 2,
      url: "https://example.org",
    });
  });
});

describe("Excel", () => {
  it("places images and links by sheet and cell, tables by sheet, name and range", () => {
    const r = scoreXlsx(
      xlsx({
        images: [{ ...noAlt, sheet: "Budget", cell: "E2", name: "Image 1" }],
        tables: [
          {
            sheetName: "Budget",
            name: "BudgetTable",
            hasHeaderRow: false,
            columnCount: 4,
            range: "A1:D20",
          },
        ],
        links: [
          { text: "", url: "https://example.org", resolved: true, sheet: "Budget", cell: "B7" },
        ],
      }),
    );
    expect(places(r, "alt_text")[0].text).toMatch(/^Where: Sheet “Budget” · cell E2 · Image 1\./);
    expect(places(r, "table_markup")[0].text).toMatch(
      /^Where: Sheet “Budget” · Table “BudgetTable” · cells A1:D20\./,
    );
    expect(places(r, "link_quality")[0].text).toMatch(/^Where: Sheet “Budget” · cell B7 ·/);
  });
});
