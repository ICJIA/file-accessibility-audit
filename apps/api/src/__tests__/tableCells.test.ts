/** Where is the header cell with no Scope? (2026-12-01) The trap documents
 *  250–254 test it end to end; this pins the awkward shapes. */
import { describe, expect, it } from "vitest";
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
