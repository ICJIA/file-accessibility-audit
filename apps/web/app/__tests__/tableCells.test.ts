/** "Where in the table, specifically?" (2026-12-01) */
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import * as vue from "vue";
import "./test-helpers";
import { cellsToFix } from "~/utils/tableCells";
import { buildActionPlan } from "~/utils/actionPlan";
import { buildPrintablePlan } from "~/utils/printablePlan";
import CellMap from "~/components/CellMap.vue";
import ActionPlan from "~/components/ActionPlan.vue";

const cell = (over: object = {}) => ({
  table: 2,
  tables: 4,
  caption: "Shelf list",
  page: 7,
  row: 9,
  column: 1,
  rows: 30,
  columns: 4,
  text: "Purple",
  scope: "Row",
  ...over,
});
const detail = (c: unknown, k = 0) => ({
  code: "pdf.table_markup.scope_missing_cell",
  kind: "failure",
  text: `Where: ${k}`,
  cell: c,
});
const counts = (count: number, total: number) => ({
  code: "pdf.table_markup.scope_missing_item",
  kind: "signal",
  text: `  Table 2: ${count} of ${total} <TH> missing /Scope`,
  count,
  total,
});
const missing = {
  code: "pdf.table_markup.scope_missing_complex_tables",
  kind: "failure",
  text: "1 <TH> cell(s) missing Scope attribute (with no /Headers association either)",
  count: 1,
};
const category = (...details: any[]) => ({
  id: "table_markup",
  label: "Table Markup",
  score: 95,
  grade: "A",
  severity: "Minor",
  findings: [missing, ...details].map((d) => d.text),
  findingDetails: [missing, ...details],
});
const plan = (...details: any[]) =>
  buildActionPlan([category(...details)], "pdf", "Microsoft Word")[0]!;
const only = (over: object = {}) => cellsToFix([detail(cell(over))])!.cells[0]!;

describe("a cell, as a person finds it", () => {
  it("names the page, table, row and column, the words and what to set", () => {
    expect(only()).toMatchObject({
      place: "Page 7 · Table 2 of 4 · Row 9 · Column 1",
      caption: "Shelf list",
      text: "Purple",
      action: "Set its Scope to Row",
    });
    expect(only().step).toBe(
      "Go to page 7, table 2 of 4 (“Shelf list”). In the Table Editor, right-click the cell at row 9, column 1: “Purple” → Table Cell Properties → set Scope to “Row”.",
    );
  });

  it("leaves out what the file does not say", () => {
    expect(only({ tables: 1, table: 1, page: undefined, text: undefined }).place).toBe(
      "Page not recorded in the file · Row 9 · Column 1",
    );
    expect(only({ rowOnPage: 2 }).place).toContain("Row 2 on that page (row 9 of the table)");
    expect(only({ scope: undefined }).action).toMatch(
      /^Set its Scope to Column if .*, Row if .*, or Both$/,
    );
  });

  it("a stored report that was tampered with can neither throw nor invent a place", () => {
    for (const bad of [
      null,
      1,
      "x",
      [],
      {},
      cell({ row: 0 }),
      cell({ row: -3 }),
      cell({ column: 1.5 }),
      cell({ column: "1" }),
      cell({ table: NaN }),
    ]) {
      expect(cellsToFix([detail(bad)]), JSON.stringify(bad)).toBeNull();
    }
    for (const bad of [null, undefined, "x", {}, [null, 3, "y"]])
      expect(cellsToFix(bad)).toBeNull();
    expect(only({ scope: "<b>" }).action).toMatch(/^Set its Scope to Column if/);
    expect(only({ rows: 3 }).map).toBeNull();
    expect(only({ text: { a: 1 }, caption: 5 })).toMatchObject({ text: "", caption: "" });
  });
});

it("cells that could not be placed are said, beside the ones counted by page", () => {
  const r = cellsToFix([
    detail(cell()),
    { code: "pdf.table_markup.scope_missing_more_cells", text: "And 11 more." },
    { code: "pdf.table_markup.scope_missing_unplaced_cells", text: "And 2 header cell(s)." },
  ])!;
  expect(r.more).toBe("And 11 more. And 2 header cell(s).");
});

describe("the map", () => {
  const map = (row: number, column: number, rows: number, columns: number) =>
    only({ row, column, rows, columns }).map!;
  it("keeps the first row and column, the neighbours, and marks what is left out", () => {
    expect(map(29, 2, 37, 3).rows).toEqual([1, null, 27, 28, 29, 30, 31, null]);
    expect(map(29, 2, 37, 3).columns).toEqual([1, 2, 3]);
    expect(map(1, 1, 1, 1)).toMatchObject({ rows: [1], columns: [1] });
    expect(map(5, 1, 8, 2).rows).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("always holds the cell, stays small, and never repeats a number", () => {
    for (let size = 1; size <= 40; size++) {
      for (let at = 1; at <= size; at++) {
        const { rows } = map(at, 1, size, 1);
        const nums = rows.filter((n): n is number => n !== null);
        expect(nums).toContain(at);
        expect(nums).toContain(1);
        expect(new Set(nums).size).toBe(nums.length);
        expect([...nums].sort((a, b) => a - b)).toEqual(nums);
        expect(rows.length).toBeLessThanOrEqual(10);
        if (!rows.includes(null)) expect(nums).toHaveLength(size);
      }
    }
  });

  it("marks exactly one cell, with a word, and is not read out", () => {
    const w = mount(CellMap, { props: { map: map(29, 2, 37, 3) } });
    expect(w.findAll(".cell-map-hit")).toHaveLength(1);
    expect(w.get(".cell-map-hit").text()).toBe("Here");
    expect(w.text()).toContain("Row 29");
    expect(w.text()).toContain("Column 2");
    expect(w.attributes("aria-hidden")).toBe("true");
  });
});

describe("the to-do list", () => {
  it("partly done: only the cells, only in the PDF, in order", () => {
    const s = plan(detail(cell(), 0), detail(cell({ row: 12, text: "Yellow" }), 1), counts(2, 10));
    expect(s.routes).toHaveLength(1);
    expect(s.routes[0]).toMatchObject({ tool: "acrobat" });
    expect(s.routes[0]!.steps).toHaveLength(4);
    expect(s.routes[0]!.steps[1]).toContain("row 9, column 1");
    expect(s.routes[0]!.steps[2]).toContain("row 12, column 1");
    expect(s.routes[0]!.steps.join(" ")).not.toMatch(/\bWord\b/);
  });

  it("nothing scoped yet: the usual routes stay, and the cells are added", () => {
    const s = plan(detail(cell()), counts(10, 10));
    expect(s.routes.map((r) => r.tool)).toEqual(["source", "acrobat"]);
    expect(s.routes[1]!.steps.at(-1)).toContain("row 9, column 1");
  });

  it("a report from before the cells were named is as it was", () => {
    const s = plan(counts(1, 10));
    expect(s.where).toBeUndefined();
    expect(s.routes.map((r) => r.tool)).toContain("source");
  });

  it("shows the place before the steps, without opening anything, and all of them on request", async () => {
    (globalThis as any).computed ??= vue.computed;
    const details = Array.from({ length: 8 }, (_, k) =>
      detail(cell({ row: k + 2, text: `Cell ${k}` }), k),
    );
    const c = category(...details, counts(8, 20));
    const w = mount(ActionPlan, {
      props: { steps: buildActionPlan([c], "pdf", "Microsoft Word") },
    });
    const box = w.get('[data-testid="step-where"]');
    expect(box.text()).toContain("Where to fix it");
    expect(box.findAll('[data-testid="step-where-place"]')).toHaveLength(5);
    expect(box.text().replace(/\s+/g, " ")).toContain(
      "Page 7 · Table 2 of 4 · Row 2 · Column 1 In the table “Shelf list” The cell that says “Cell 0”. Set its Scope to Row.",
    );
    expect(box.findAll('[data-testid="cell-map"]')).toHaveLength(5);
    // Not inside the part that "Show how" opens.
    expect(box.element.closest(".plan-step-body")).toBeNull();
    await w.get('[data-testid="step-where-all"]').trigger("click");
    expect(w.findAll('[data-testid="step-where-place"]')).toHaveLength(8);
  });

  it("is on paper too, and the document's words are escaped", () => {
    const s = plan(detail(cell({ text: "<img src=x onerror=1>", caption: "<b>" })), counts(1, 9));
    const html = buildPrintablePlan({ steps: [s], filename: "a.pdf" } as any);
    expect(html).toContain("Where to fix it");
    expect(html).toContain("Page 7 · Table 2 of 4 · Row 9 · Column 1");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>");
  });
});
