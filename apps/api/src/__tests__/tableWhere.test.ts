/**
 * Where is a table with no header cells, or with rows of uneven width
 * (2026-12-03)? "Table 3: 0 <TH> found" and "rows span [2, 3, 3, …, 1]" left
 * the author counting tables, then rows. The report now names the page, the
 * table's place in reading order, its size, and which rows differ. No cell's
 * words are quoted, and no score moves.
 */
import { describe, it, expect } from "vitest";
import { analyzeTable } from "@file-audit/analyzer/qpdfStructTree";
import type { TableAnalysis } from "@file-audit/analyzer/qpdfStructTree";
import { scoreDocument } from "../services/scorer.js";
import { taggedBaseline } from "./helpers/mockResults.js";

/** A tagged table: each row is a list of cell spans; the page of each row. */
function tableObjects(rows: number[][], pages: number[]) {
  const objects: Record<string, unknown> = {};
  const trRefs: string[] = [];
  let n = 100;
  rows.forEach((cells, r) => {
    const cellRefs = cells.map((span, c) => {
      const ref = `${n++} 0 R`;
      objects[`obj:${ref}`] = {
        value: {
          "/S": "/TD",
          "/Pg": `${pages[r]} 0 R`,
          "/K": [r * 10 + c],
          ...(span > 1 ? { "/A": { "/O": "/Table", "/ColSpan": span } } : {}),
        },
      };
      return ref;
    });
    const tr = `${n++} 0 R`;
    objects[`obj:${tr}`] = { value: { "/S": "/TR", "/K": cellRefs } };
    trRefs.push(tr);
  });
  const table = { "/S": "/Table", "/K": trRefs };
  const flat: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(objects)) flat[k] = (v as { value: unknown }).value;
  return { table, objects: flat };
}

describe("analyzeTable names the rows that differ from the rest", () => {
  it("measures against what most rows span, not against the first row", () => {
    // A title row spanning 2, eleven rows of 3, a note row of 1.
    const rows = [[1, 1], ...Array.from({ length: 10 }, () => [1, 1, 1]), [1]];
    const pages = rows.map((_, i) => (i < 8 ? 7 : 8));
    const { table, objects } = tableObjects(rows, pages);
    const t = analyzeTable(table, objects, {}, (ref) => Number(ref.split(" ")[0]));
    expect(t.hasConsistentColumns).toBe(false);
    expect(t.usualColumns).toBe(3);
    expect(t.unevenRows).toEqual([
      { row: 1, columns: 2, page: 7 },
      { row: 12, columns: 1, page: 8 },
    ]);
    expect(t.firstPage).toBe(7);
  });

  it("says nothing of a table whose rows agree", () => {
    const { table, objects } = tableObjects([[1, 1], [2], [1, 1]], [1, 1, 1]);
    const t = analyzeTable(table, objects, {}, () => 1);
    expect(t.hasConsistentColumns).toBe(true);
    expect(t.unevenRows).toBeUndefined();
  });
});

const baseTable = (over: Partial<TableAnalysis>): TableAnalysis => ({
  hasHeaders: true,
  headerCount: 3,
  dataCellCount: 30,
  hasScope: true,
  scopeMissingCount: 0,
  hasRowStructure: true,
  rowCount: 11,
  hasNestedTable: false,
  hasCaption: false,
  hasConsistentColumns: true,
  columnCounts: Array.from({ length: 11 }, () => 3),
  simpleHeaderLayout: true,
  hasHeaderAssociation: false,
  firstPage: 4,
  ...over,
});

const placesOf = (r: ReturnType<typeof scoreDocument>) =>
  (r.categories.find((c) => c.id === "table_markup")?.findingDetails ?? []).filter(
    (d) => d.code === "pdf.table_markup.where_table",
  );

describe("Where to find each table", () => {
  it("places a table with no header cells: page, number in reading order, size", () => {
    const { qpdf, pdfjs } = taggedBaseline();
    qpdf.tables = [
      baseTable({}),
      baseTable({ hasHeaders: false, headerCount: 0, firstPage: 9, simpleHeaderLayout: false }),
    ];
    const [p] = placesOf(scoreDocument(qpdf, pdfjs));
    expect(p!.table).toMatchObject({
      table: 2,
      tables: 2,
      page: 9,
      rows: 11,
      columns: 3,
      problem: "no-headers",
    });
    expect(p!.text).toBe(
      "Where: page 9, table 2 of 2, 11 rows × 3 columns. None of its cells is marked as a header: mark the cells of its first row as header cells (TH), or of its first column if its labels run down the side.",
    );
  });

  it("places a table with uneven rows, naming the rows and their pages", () => {
    const { qpdf, pdfjs } = taggedBaseline();
    qpdf.tables = [
      baseTable({
        hasConsistentColumns: false,
        columnCounts: [2, ...Array.from({ length: 9 }, () => 3), 1],
        usualColumns: 3,
        unevenRows: [
          { row: 1, columns: 2, page: 4 },
          { row: 11, columns: 1, page: 5 },
        ],
        unevenRowCount: 2,
      }),
    ];
    const [p] = placesOf(scoreDocument(qpdf, pdfjs));
    expect(p!.text).toBe(
      "Where: page 4, the table, 11 rows × 3 columns. Most rows span 3 columns; row 1 spans 2 (page 4); row 11 spans 1 (page 5). Add the missing cells, or correct the span of a cell that should cover more than one column or row.",
    );
    expect(p!.pages).toEqual([4, 5]);
  });

  it("moves no score", () => {
    const a = taggedBaseline();
    a.qpdf.tables = [baseTable({ hasHeaders: false, headerCount: 0, simpleHeaderLayout: false })];
    const b = taggedBaseline();
    b.qpdf.tables = [
      baseTable({
        hasHeaders: false,
        headerCount: 0,
        simpleHeaderLayout: false,
        firstPage: undefined,
      }),
    ];
    const cat = (r: ReturnType<typeof scoreDocument>) =>
      r.categories.find((c) => c.id === "table_markup")!.score;
    expect(cat(scoreDocument(a.qpdf, a.pdfjs))).toBe(cat(scoreDocument(b.qpdf, b.pdfjs)));
  });

  it("places the first 25 tables of a kind and counts the rest by page (red/blue 2026-12-03)", () => {
    const { qpdf, pdfjs } = taggedBaseline();
    qpdf.tables = Array.from({ length: 40 }, (_, k) =>
      baseTable({
        hasHeaders: false,
        headerCount: 0,
        simpleHeaderLayout: false,
        firstPage: k < 30 ? 2 : 3,
      }),
    );
    const details =
      scoreDocument(qpdf, pdfjs).categories.find((c) => c.id === "table_markup")!.findingDetails ??
      [];
    expect(details.filter((d) => d.code === "pdf.table_markup.where_table")).toHaveLength(25);
    const more = details.find((d) => d.code === "pdf.table_markup.where_more_tables");
    expect(more?.count).toBe(15);
    expect(more?.text).toBe("And 15 more table(s) with no header cells: page 2 (5); page 3 (10).");
  });
});
