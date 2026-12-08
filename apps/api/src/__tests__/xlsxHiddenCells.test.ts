/**
 * Text in a hidden row or column is shown to nobody (owner decision,
 * 2026-12-07).
 *
 * A budget form blanked the years it did not use by setting their cells to
 * white text on a white fill. The report's advice had to be "delete them",
 * because hiding the columns — what most authors would do — did not clear the
 * finding: the contrast check did not know a row or column could be hidden.
 * Contrast is about text a person can see. A cell in a hidden row or column
 * is not displayed, and Excel's own cell movement steps over it. The checker
 * already leaves a hidden SHEET out for the same reason.
 *
 * Contrast only: nothing else about a hidden cell changes. Invented data.
 */
import { describe, it, expect } from "vitest";
import { analyzeXlsx } from "../services/xlsxService.js";
import { scoreXlsx } from "../services/scorer.js";
import { buildXlsx, type SheetOpts } from "./helpers/minimalXlsx.js";

const WHITE = { fontRgb: "FFFFFFFF", fillRgb: "FFFFFFFF" };
const DARK = { fontRgb: "FF1F1F1F", fillRgb: "FFFFFFFF" };
/** A budget whose columns C and D (and row 3) hold white-on-white text. */
const cells: NonNullable<SheetOpts["cells"]> = [
  { ref: "A1", value: "Cost", kind: "is", styleIndex: 2 },
  { ref: "C1", value: "Year 2", kind: "is", styleIndex: 1 },
  { ref: "D1", value: "Year 3", kind: "is", styleIndex: 1 },
  { ref: "A2", value: "Saplings", kind: "is", styleIndex: 2 },
  { ref: "C2", value: "0", styleIndex: 1 },
  { ref: "D2", value: "0", styleIndex: 1 },
];
const book = (sheet: Partial<SheetOpts>, extra: NonNullable<SheetOpts["cells"]> = []) =>
  buildXlsx({
    sheets: [{ name: "Orchard Budget", cells: [...cells, ...extra], ...sheet }],
    styles: [WHITE, DARK],
  });
const contrast = async (buf: Buffer) => {
  const a = await analyzeXlsx(buf);
  const r = scoreXlsx(a);
  const c = r.categories.find((x) => x.id === "color_contrast")!;
  return { a, r, c, where: c.findings.filter((f) => f.startsWith("Where:")) };
};

describe("contrast leaves out text in hidden rows and columns", () => {
  it("still fails white text on white in columns that are shown", async () => {
    const { a, c, where } = await contrast(await book({}));
    expect(a.contrast.failing).toHaveLength(1);
    expect(c.score).toBe(50);
    expect(where[0]).toMatch(/cells C1, D1, C2, D2\./);
  });

  it("passes once both columns are hidden", async () => {
    const { a, c, where } = await contrast(
      await book({ colsXml: '<cols><col min="3" max="4" width="9" hidden="1"/></cols>' }),
    );
    expect(a.contrast.failing).toHaveLength(0);
    expect(a.contrast.checkedRuns).toBe(1); // the dark text in column A
    expect(c.score).toBe(100);
    expect(where).toHaveLength(0);
    // Many entries that overlap, run past Excel's last column or make no
    // sense are read in one pass and give the same answer (the lookup must
    // not cost entries × cells: a file may write as many as it likes).
    const many =
      Array.from({ length: 20000 }, () => '<col min="3" max="4" hidden="1"/>').join("") +
      '<col min="4" max="99999" hidden="1"/><col min="9" max="2" hidden="1"/><col min="0" max="1" hidden="1"/><col min="20000" max="20001" hidden="1"/>';
    const started = Date.now();
    const crowded = await contrast(await book({ colsXml: `<cols>${many}</cols>` }));
    expect(crowded.a.contrast.failing).toHaveLength(0);
    expect(crowded.a.contrast.checkedRuns).toBe(1); // column A is still shown
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it("names only the cells still shown when one of the two columns is hidden", async () => {
    const { c, where } = await contrast(
      await book({ colsXml: '<cols><col min="4" max="4" width="9" hidden="1"/></cols>' }),
    );
    expect(c.score).toBe(50);
    expect(where[0]).toMatch(/cells C1, C2\./);
  });

  it("treats a column of no width as hidden, and one that is only narrow as shown", async () => {
    const zero = await contrast(
      await book({ colsXml: '<cols><col min="3" max="4" width="0" customWidth="1"/></cols>' }),
    );
    expect(zero.a.contrast.failing).toHaveLength(0);
    const narrow = await contrast(
      await book({ colsXml: '<cols><col min="3" max="4" width="2" customWidth="1"/></cols>' }),
    );
    expect(narrow.a.contrast.failing).toHaveLength(1);
  });

  it("leaves out a hidden row, and a row of no height", async () => {
    const rowCells: NonNullable<SheetOpts["cells"]> = [
      { ref: "A3", value: "Ladders", kind: "is", styleIndex: 1 },
    ];
    const shown = await contrast(
      await book({ colsXml: '<cols><col min="3" max="4" hidden="1"/></cols>' }, rowCells),
    );
    expect(shown.where[0]).toMatch(/cell A3\./);
    for (const attrs of ['hidden="1"', 'hidden="true"', 'ht="0" customHeight="1"']) {
      const hidden = await contrast(
        await book(
          { colsXml: '<cols><col min="3" max="4" hidden="1"/></cols>', rowAttrs: { 3: attrs } },
          rowCells,
        ),
      );
      expect(hidden.a.contrast.failing, attrs).toHaveLength(0);
    }
  });

  it('does not take hidden="0" for hidden', async () => {
    const { a } = await contrast(
      await book({
        colsXml: '<cols><col min="3" max="4" hidden="0"/></cols>',
        rowAttrs: { 1: 'hidden="0"' },
      }),
    );
    expect(a.contrast.failing).toHaveLength(1);
  });

  it("changes nothing else: hidden cells are still counted as content", async () => {
    const shown = await contrast(await book({}));
    const hidden = await contrast(
      await book({ colsXml: '<cols><col min="3" max="4" hidden="1"/></cols>' }),
    );
    expect(hidden.a.totalCellsWithValue).toBe(shown.a.totalCellsWithValue);
  });

  it("says so in the advice for text that is still shown", async () => {
    const { where } = await contrast(await book({}));
    expect(where[0]).toMatch(/hide their rows or columns, or delete them/);
  });
});
