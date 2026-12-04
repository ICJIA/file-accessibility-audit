/**
 * Where a table's header cells are (2026-12-04, the accuracy review).
 *
 * "The table has a <TH> somewhere" passed a table whose only header cell was
 * its last cell, and one whose totals row was tagged <TH>. And "every <TH>
 * has a Scope" passed a header row whose cells were all scoped "Row". These
 * pin `headersMisplaced` and `scopeWrongDirection` on the parser itself; the
 * end-to-end forms are traps synthetic-279 to synthetic-283.
 */
import { describe, it, expect } from "vitest";
import { analyzeTable } from "@file-audit/analyzer/qpdfStructTree";

type Cell = "TD" | "TH" | { th: true; scope?: string } | { td: true; colSpan?: number };

/** A table as an object map: rows of cells, each cell a TH or a TD. */
function table(rows: Cell[][]): { tableObj: any; objects: Record<string, any> } {
  const objects: Record<string, any> = {};
  let n = 10;
  const add = (o: any): string => {
    const ref = `${n++} 0 R`;
    objects[`obj:${ref}`] = { value: o };
    return ref;
  };
  const rowRefs = rows.map((row) =>
    add({
      "/S": "/TR",
      "/K": row.map((cell) => {
        const th = cell === "TH" || (typeof cell === "object" && "th" in cell);
        const scope = typeof cell === "object" && "th" in cell ? cell.scope : undefined;
        const colSpan = typeof cell === "object" && "td" in cell ? cell.colSpan : undefined;
        return add({
          "/S": th ? "/TH" : "/TD",
          "/K": 0,
          ...(scope || colSpan
            ? {
                "/A": {
                  "/O": "/Table",
                  ...(scope ? { "/Scope": `/${scope}` } : {}),
                  ...(colSpan ? { "/ColSpan": colSpan } : {}),
                },
              }
            : {}),
        });
      }),
    }),
  );
  // analyzeTable resolves refs against the normalised map (no {value} wrapper).
  const normalised: Record<string, any> = {};
  for (const [k, v] of Object.entries(objects)) normalised[k] = v.value;
  return { tableObj: { "/S": "/Table", "/K": rowRefs }, objects: normalised };
}
const analyse = (rows: Cell[][]) => {
  const { tableObj, objects } = table(rows);
  return analyzeTable(tableObj, objects);
};
const TD3: Cell[] = ["TD", "TD", "TD"];

describe("headersMisplaced — header cells that head nothing", () => {
  it("a header row, or a header column, is where a header is", () => {
    expect(analyse([["TH", "TH", "TH"], TD3, TD3]).headersMisplaced).toBe(false);
    expect(
      analyse([
        ["TH", "TD", "TD"],
        ["TH", "TD", "TD"],
      ]).headersMisplaced,
    ).toBe(false);
  });

  it("a lone header cell at the end of the table is not", () => {
    const t = analyse([TD3, TD3, ["TD", "TD", "TH"]]);
    expect(t.hasHeaders).toBe(true);
    expect(t.headersMisplaced).toBe(true);
  });

  it("nor is a totals row tagged as headers: its first cell starts no row of data", () => {
    expect(analyse([TD3, TD3, ["TH", "TH", "TH"]]).headersMisplaced).toBe(true);
  });

  it("a totals row whose first cell labels it is a row header", () => {
    expect(analyse([TD3, TD3, ["TH", "TD", "TD"]]).headersMisplaced).toBe(false);
  });

  it("a one-cell title row above the header row does not make the headers misplaced", () => {
    expect(
      analyse([[{ td: true, colSpan: 3 }], ["TH", "TH", "TH"], TD3, TD3]).headersMisplaced,
    ).toBe(false);
  });

  it("is left unset for a table with no header cells, and for one with no rows", () => {
    expect(analyse([TD3, TD3]).headersMisplaced).toBeUndefined();
    expect(analyzeTable({ "/S": "/Table", "/K": [] }, {}).headersMisplaced).toBeUndefined();
  });
});

describe("scopeWrongDirection — Scope that says the opposite of where the headers are", () => {
  const row = (scope: string): Cell[] => [
    { th: true, scope },
    { th: true, scope },
    { th: true, scope },
  ];

  it("top-row headers all scoped Row are the wrong way round", () => {
    expect(analyse([row("Row"), TD3, TD3]).scopeWrongDirection).toBe(true);
  });

  it("top-row headers scoped Column, or not scoped, are not", () => {
    expect(analyse([row("Column"), TD3, TD3]).scopeWrongDirection).toBe(false);
    expect(analyse([["TH", "TH", "TH"], TD3, TD3]).scopeWrongDirection).toBe(false);
  });

  it("first-column headers all scoped Column are the wrong way round", () => {
    const r: Cell[] = [{ th: true, scope: "Column" }, "TD", "TD"];
    expect(analyse([r, r, r]).scopeWrongDirection).toBe(true);
  });

  it("two columns of row labels, scoped Row in every row, are right", () => {
    const r: Cell[] = [{ th: true, scope: "Row" }, { th: true, scope: "Row" }, "TD"];
    expect(analyse([r, r, r]).scopeWrongDirection).toBe(false);
  });

  it("is not asserted when even one header is scoped the right way, or there is one header", () => {
    expect(
      analyse([
        [
          { th: true, scope: "Row" },
          { th: true, scope: "Column" },
          { th: true, scope: "Row" },
        ],
        TD3,
      ]).scopeWrongDirection,
    ).toBe(false);
    expect(analyse([[{ th: true, scope: "Row" }, "TD", "TD"], TD3]).scopeWrongDirection).toBe(
      false,
    );
  });
});
