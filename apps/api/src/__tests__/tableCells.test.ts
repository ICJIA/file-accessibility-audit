/** Where is the header cell with no Scope? (2026-12-01) The trap documents
 *  250–254 test it end to end; this pins the awkward shapes. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeTable } from "@file-audit/analyzer/qpdfStructTree";
import { scoreDocument } from "../services/scorer.js";
import { makePdfjs, makeQpdf } from "./helpers/mockResults.js";
import {
  MAX_CELL_LOCATIONS,
  contentOf,
  locateUnscopedHeaders,
  quotable,
  structReadingOrder,
  type CellReader,
} from "@file-audit/analyzer/tableCells";

interface Cell {
  th?: boolean;
  scope?: boolean;
  rs?: number;
  cs?: number;
  pg?: number;
  id?: number;
}
const node = (c: Cell): any => ({
  "/S": c.th ? "/TH" : "/TD",
  ...(c.pg ? { "/Pg": `${c.pg} 0 R` } : {}),
  "/K": c.id ?? 0,
  _: c,
});
const row = (...cells: Cell[]): any => ({ "/K": cells.map(node) });
const reader: CellReader = {
  tag: (n: any) => n?.["/S"] ?? null,
  span: (n: any, k) => (k === "/RowSpan" ? n._?.rs : n._?.cs) ?? 1,
  hasScope: (n: any) => n._?.scope === true,
  resolve: (n: any) => (n && typeof n === "object" ? n : null),
  contentId: (p, m) => (typeof p === "string" ? `p${parseInt(p)}R_mc${String(m)}` : null),
  pageNumber: (ref) => parseInt(ref) || undefined,
};
const locate = (...rows: any[]) =>
  locateUnscopedHeaders(rows, null, reader).cells.map(
    ({ row: r, column, page, rowOnPage, scope }) =>
      `${r},${column} p${page ?? "?"}${rowOnPage ? `#${rowOnPage}` : ""} ${scope ?? "ask"}`,
  );
const h: Cell = { th: true, pg: 1 };
const hs: Cell = { ...h, scope: true };
const d: Cell = { pg: 1 };

describe("which cell", () => {
  it("only header cells without Scope, in reading order", () => {
    expect(locate(row(hs, hs, h), row(hs, d, d), row(h, d, d))).toEqual([
      "1,3 p1 Column",
      "3,1 p1 Row",
    ]);
    expect(locate(row(hs, hs), row(hs, d))).toEqual([]);
  });

  it("the corner, a header among data, and a one-cell row are for a person", () => {
    expect(locate(row(h, hs), row(hs, d))).toEqual(["1,1 p1 ask"]);
    expect(locate(row(hs, hs, hs), row(hs, h, d))).toEqual(["2,2 p1 ask"]);
    expect(locate(row(hs, hs), row(h))).toEqual(["2,1 p1 ask"]);
  });

  it("columns count a wide cell, and a tall one wherever it sits in its row", () => {
    expect(locate(row({ ...hs, cs: 3 }, h))).toEqual(["1,4 p1 Column"]);
    // The tall cell is in the MIDDLE: the cell after it is column 3, not 2.
    expect(locate(row(hs, { ...hs, rs: 3 }, hs), row(d, h), row(d, h))).toEqual([
      "2,3 p1 ask",
      "3,3 p1 ask",
    ]);
    expect(locate(row({ ...hs, rs: 2, cs: 2 }, hs), row(h), row(h, d, d))).toEqual([
      "2,3 p1 ask",
      "3,1 p1 Row",
    ]);
  });

  it("a row on a later page is counted on that page too", () => {
    const p = (pg: number, c: Cell) => ({ ...c, pg });
    expect(
      locate(
        row(hs, hs),
        row(hs, d),
        row(p(2, hs), p(2, d)),
        row(p(2, h), p(2, d)),
        row(p(3, h), p(3, d)),
      ),
    ).toEqual(["4,1 p2#2 Row", "5,1 p3#1 Row"]);
  });

  it("no page, and no row on the page, when the file does not say", () => {
    const none = (c: Cell): Cell => ({ ...c, pg: undefined });
    expect(locate(row(hs, hs), row(none(h), d))).toEqual(["2,1 p? Row"]);
    // A row of unknown page in between: the count on page 2 would be a guess.
    expect(
      locate(row(hs, hs), row(none(hs), none(d)), row({ ...h, pg: 2 }, { ...d, pg: 2 })),
    ).toEqual(["3,1 p2 Row"]);
  });

  it("is bounded: many cells, huge spans, cycles and empty rows", () => {
    const many = Array.from({ length: 3_000 }, () => row(h, h));
    expect(locateUnscopedHeaders(many, null, reader).cells).toHaveLength(MAX_CELL_LOCATIONS);
    const t0 = Date.now();
    locate(row({ ...hs, cs: 1e9, rs: 1e9 }, h), row(h, d));
    expect(Date.now() - t0).toBeLessThan(500);
    const loop: any = { "/S": "/TH", "/K": [] };
    loop["/K"].push(loop, loop);
    expect(contentOf(loop, "1 0 R", reader)).toEqual({ ids: [], pages: [] });
    expect(locate({}, { "/K": null }, null, row())).toEqual([]);
  });

  it("does bounded work for rows that all share cells of enormous content", () => {
    let leaves = 0;
    const counting: CellReader = {
      ...reader,
      contentId: (p, m) => (leaves++, reader.contentId(p, m)),
    };
    const huge = () => ({ "/S": "/TH", "/Pg": "1 0 R", "/K": Array(100_000).fill(1) });
    const shared = Array.from({ length: 200 }, huge);
    const t0 = Date.now();
    const rows = Array.from({ length: 2_000 }, () => ({ "/K": shared }));
    locateUnscopedHeaders(rows, null, counting);
    locateUnscopedHeaders([...rows, ...Array(5_000).fill(rows[0])], null, counting);
    expect(Date.now() - t0).toBeLessThan(1_500);
    expect(leaves).toBeLessThan(20_000);
    // 90,000 separate cells, each with 5,000 entries of content. The entries
    // are ONE array that every cell points to: a separate array per cell is
    // 450 million elements (several gigabytes), which took 3 s to build on a
    // quiet machine and passed vitest's 30 s limit on a busy one — all of it
    // spent building the fixture, none in the code under test. Measured
    // 2026-12-04: the reader is asked exactly the same questions either way
    // (400,008 resolve, 2,100 tag, 4,200 span), so the work tested is the same.
    const noContent = Array(5_000).fill("no");
    const empty = Array.from({ length: 300 }, () => ({
      "/K": Array.from({ length: 300 }, () => ({ "/S": "/TD", "/K": noContent })),
    }));
    const t1 = Date.now();
    locateUnscopedHeaders(empty, null, counting);
    expect(Date.now() - t1).toBeLessThan(1_500);
  });

  it("reads a bounded amount of each cell, and of each table", () => {
    let read = 0;
    const counting: CellReader = {
      ...reader,
      pageNumber: (ref) => (read++, reader.pageNumber(ref)),
    };
    const huge = (): any => ({ "/S": "/TH", "/Pg": "1 0 R", "/K": Array(5_000).fill(1) });
    contentOf(huge(), null, counting);
    expect(read).toBeLessThanOrEqual(200);
    // A table's budget, when no single cell is large enough to matter.
    read = 0;
    const budget = { left: 1_000 };
    for (let k = 0; k < 500; k++) contentOf(huge(), null, counting, budget);
    expect(read).toBeLessThanOrEqual(1_000);
  });

  it("one budget for every table of a document, charged for entries that are not cells too", () => {
    let tagged = 0;
    const counting: CellReader = { ...reader, tag: (n) => (tagged++, reader.tag(n)) };
    const budget = { left: 3_000 };
    for (let t = 0; t < 200; t++) {
      const junk = Array.from({ length: 100 }, () => ({ "/S": "/P" }));
      locateUnscopedHeaders([{ "/K": junk }, { "/K": [...junk] }], null, counting, budget);
    }
    expect(tagged).toBeLessThanOrEqual(3_000);
  });

  it("asks each cell object its span and scope once, however often it is listed", () => {
    let asked = 0;
    const counting: CellReader = {
      ...reader,
      span: (n, k) => (asked++, reader.span(n, k)),
      hasScope: (n) => (asked++, reader.hasScope(n)),
    };
    const shared = node(h);
    locateUnscopedHeaders(
      Array.from({ length: 500 }, () => ({ "/K": [shared, shared, shared] })),
      null,
      counting,
    );
    expect(asked).toBeLessThanOrEqual(3);
  });

  it("reads a shared piece of content once", () => {
    const p = { "/S": "/P", "/Pg": "1 0 R", "/K": 7 };
    expect(
      contentOf({ "/S": "/TH", "/K": [p, p, { "/S": "/P", "/K": [p] }] }, null, reader).ids,
    ).toEqual(["p1R_mc7"]);
  });

  it("a cell or row listed twice is one cell", () => {
    const r1 = row(hs, hs);
    const r2 = row(h, d);
    expect(locate(r1, r2, r2)).toEqual(["2,1 p1 Row"]);
  });

  it("never reads a table inside the cell", () => {
    const inner = (s: string, id: number) => ({ "/S": s, "/Pg": "1 0 R", "/K": id });
    const cell: any = {
      "/S": "/TH",
      "/Pg": "1 0 R",
      "/K": [
        1,
        inner("/P", 2),
        { "/S": "/Table", "/K": [{ "/S": "/TR", "/K": [inner("/TD", 3)] }] },
        inner("/TD", 4),
      ],
    };
    expect(contentOf(cell, null, reader).ids).toEqual(["p1R_mc1", "p1R_mc2"]);
  });
});

describe("reading order", () => {
  it("is the tree's, not the file's; cycles and unlinked elements do no harm", () => {
    const objects: any = {
      "obj:9 0 R": { "/K": [] },
      "obj:8 0 R": { "/K": ["7 0 R", "8 0 R"] },
      "obj:7 0 R": {},
      "obj:3 0 R": {},
    };
    const root = { "/K": ["9 0 R", ["8 0 R"], "7 0 R"] };
    const order = structReadingOrder(root, objects, new Set(["3 0 R", "7 0 R", "8 0 R", "9 0 R"]));
    expect([...order.keys()]).toEqual(["9 0 R", "8 0 R", "7 0 R"]);
    expect(structReadingOrder(null, {}, new Set(["1 0 R"])).size).toBe(0);
    let looked = 0;
    const loops: any = new Proxy(
      { "obj:1 0 R": { "/K": ["2 0 R", "1 0 R"] }, "obj:2 0 R": { "/K": ["1 0 R"] } },
      { get: (t: any, k) => (looked++, t[k]) },
    );
    structReadingOrder({ "/K": ["1 0 R"] }, loops, new Set(["9 0 R"]));
    expect(looked).toBeLessThan(50);
  });
});

describe("words quoted from the document", () => {
  it("are one line, without characters that hide or reorder, and cut short", () => {
    const cp = String.fromCodePoint;
    expect(quotable(`  a\n b\t${cp(0x202e)}c${cp(0)}${cp(0x200b)}${cp(0x2028)} `, 60)).toBe(
      "a b c",
    );
    const long = quotable("x".repeat(200), 60);
    expect([...long]).toHaveLength(60);
    expect(long.endsWith("…")).toBe(true);
    const emoji = quotable(cp(0x1f600).repeat(80), 60);
    expect([...emoji]).toHaveLength(60);
  });
});

describe("through the real table reader and scorer", () => {
  it("a header outside any row is counted, and said to have no known place", () => {
    const th = (scope?: string) => ({
      "/S": "/TH",
      ...(scope ? { "/A": { "/Scope": scope } } : {}),
    });
    const tr = (...k: any[]) => ({ "/S": "/TR", "/K": k });
    const table = {
      "/S": "/Table",
      "/K": [
        tr(th("/Column"), th("/Column")),
        tr(th(), { "/S": "/TD" }),
        tr(th("/Row"), { "/S": "/TD" }),
        { "/S": "/Div", "/K": [th(), th()] },
      ],
    };
    const t = analyzeTable(table, {});
    expect(t.scopeMissingCount).toBe(3);
    expect(t.unscopedCells).toHaveLength(1);
    const qpdf = makeQpdf();
    qpdf.tables = [t];
    const lines = scoreDocument(qpdf, makePdfjs())
      .categories.find((c) => c.id === "table_markup")!
      .findings.filter((f) => /^(Where|And)/.test(f));
    expect(lines[0]).toMatch(/row 2, column 1 .*Set its Scope to Row\.$/);
    expect(lines[1]).toMatch(/^And 2 header cell\(s\) without Scope whose place in the table/);
    expect(lines).toHaveLength(2);
  });

  it("a cell with a vast list of attributes costs a bounded amount", () => {
    let read = 0;
    const attrs = Array.from(
      { length: 100_000 },
      () => new Proxy({}, { get: () => (read++, undefined) }),
    );
    analyzeTable(
      { "/S": "/Table", "/K": [{ "/S": "/TR", "/K": [{ "/S": "/TH", "/A": attrs }] }] },
      {},
    );
    expect(read).toBeLessThan(2_000);
  });

  it("every table of a document shares one budget", () => {
    const src = readFileSync(
      new URL("../../../../packages/analyzer/src/qpdfService.ts", import.meta.url),
      "utf8",
    );
    expect(src).toMatch(
      /const budget = documentBudget\(\);\s*for \(const candidate of topTables\) \{[\s\S]{0,200}tablePages\?\.get\(ref\), budget\)/,
    );
  });
});
