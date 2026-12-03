/** "Table 3: 0 <TH> found" — which one is Table 3? (2026-12-03) */
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import * as vue from "vue";
import "./test-helpers";
import { tablesToFix } from "~/utils/tablePlaces";
import { buildActionPlan } from "~/utils/actionPlan";
import { buildPrintablePlan } from "~/utils/printablePlan";
import ActionPlan from "~/components/ActionPlan.vue";

const uneven = (over: object = {}) => ({
  table: 3,
  tables: 4,
  page: 27,
  rows: 12,
  columns: 3,
  problem: "uneven",
  usualColumns: 3,
  unevenRows: [
    { row: 1, columns: 2, page: 27 },
    { row: 12, columns: 1, page: 28 },
  ],
  ...over,
});
const noHeaders = (over: object = {}) => ({
  table: 1,
  tables: 1,
  page: 37,
  rows: 35,
  columns: 9,
  problem: "no-headers",
  ...over,
});
const detail = (t: unknown) => ({
  code: "pdf.table_markup.where_table",
  kind: "failure",
  text: "Where: …",
  table: t,
});
const category = (...details: any[]) => ({
  id: "table_markup",
  label: "Table Markup",
  score: 70,
  grade: "C",
  severity: "Moderate",
  findings: details.map((d) => d.text),
  findingDetails: details,
});
const only = (t: unknown) => tablesToFix([detail(t)])!.tables[0]!;

describe("a table, as a person finds it", () => {
  it("uneven rows: page, which table, size, and the rows that differ", () => {
    expect(only(uneven())).toMatchObject({
      place: "Page 27 · Table 3 of 4 · 12 rows × 3 columns",
      detail: "Most rows span 3 columns; row 1 spans 2; row 12 spans 1 (page 28)",
    });
    expect(only(uneven()).step).toMatch(/^Go to page 27, table 3 of 4\. Most rows span 3 columns/);
    expect(only(uneven({ unevenRowCount: 30 })).detail).toMatch(/; and 28 more$/);
  });

  it("no header cells: the one table, and what to mark", () => {
    const t = only(noHeaders());
    expect(t.place).toBe("Page 37 · 35 rows × 9 columns");
    expect(t.detail).toBe("No cell is marked as a header");
    expect(t.action).toMatch(/^Mark the cells of its first row as header cells/);
  });

  it("narrows stored JSON and never throws", () => {
    for (const bad of [
      null,
      "x",
      { problem: "x", table: 1, tables: 1 },
      noHeaders({ table: 5, tables: 4 }),
    ]) {
      expect(tablesToFix([detail(bad)])).toBeNull();
    }
    expect(tablesToFix("nope")).toBeNull();
    const withMore = tablesToFix([
      detail(noHeaders()),
      {
        code: "pdf.table_markup.where_more_tables",
        kind: "failure",
        text: "And 3 more table(s) with no header cells: page 2 (3).",
      },
    ]);
    expect(withMore!.more).toBe("And 3 more table(s) with no header cells: page 2 (3).");
    expect(only(noHeaders({ page: undefined })).place).toMatch(/^Page not recorded in the file/);
    expect(only(uneven({ unevenRows: [null, { row: "x" }, 7] })).detail).toBe(
      "Most rows span 3 columns",
    );
  });
});

describe("in the plan", () => {
  it("adds the places to the Acrobat steps, the box and the printout", () => {
    (globalThis as any).computed ??= vue.computed;
    const steps = buildActionPlan(
      [category(detail(uneven()), detail(noHeaders()))],
      "pdf",
      "Microsoft Word",
    );
    const s = steps[0]!;
    expect(s.whereTables?.tables).toHaveLength(2);
    const acrobat = s.routes.find((r) => r.tool === "acrobat")!;
    expect(acrobat.steps.some((x) => x.startsWith("Go to page 27, table 3 of 4"))).toBe(true);
    const w = mount(ActionPlan, { props: { steps } });
    const box = w.get('[data-testid="step-where-tables"]');
    expect(box.text()).toContain("Where to find each table");
    expect(box.findAll('[data-testid="step-where-table"]')).toHaveLength(2);
    const html = buildPrintablePlan({ steps, filename: "a.pdf" } as any);
    expect(html).toContain("Where to find each table");
    expect(html).toContain("Page 27 · Table 3 of 4");
  });
});
