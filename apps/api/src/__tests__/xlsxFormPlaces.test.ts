/**
 * An Excel form, read as a person fills it in (2026-12-07).
 *
 * A real budget form graded F, correctly, and the report was no help with
 * either of its two faults:
 *
 *   - seven empty text boxes, one under each "narrative" label, for the
 *     applicant to type in. Each was described as "a rectangle, line, arrow
 *     or other shape" with the advice to mark it decorative;
 *   - 196 cells of white text on a white fill, reported as "26 cell style(s)"
 *     with no sheet and no cell.
 *
 * Both are changes to what the report SAYS. No count and no score moves: the
 * last test in each group holds that. The data here is invented.
 */
import { describe, it, expect } from "vitest";
import { officeAction, officeLocation, officePlaceLine } from "@file-audit/shared";
import { analyzeXlsx } from "../services/xlsxService.js";
import { scoreXlsx } from "../services/scorer.js";
import { buildXlsx } from "./helpers/minimalXlsx.js";

const A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
/** A drawn shape with no text. `txBox` is the mark Excel can put on a text box. */
const shape = (name: string, opts: { txBox?: boolean; prst?: string } = {}) =>
  `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>5</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="6096000" cy="914400"/><xdr:sp><xdr:nvSpPr><xdr:cNvPr id="2" name="${name}"/><xdr:cNvSpPr${opts.txBox ? ' txBox="1"' : ""}/></xdr:nvSpPr><xdr:spPr><a:prstGeom ${A} prst="${opts.prst ?? "rect"}"/></xdr:spPr><xdr:txBody><a:bodyPr ${A}/><a:p ${A}><a:endParaRPr/></a:p></xdr:txBody></xdr:sp><xdr:clientData/></xdr:oneCellAnchor>`;

const category = (r: { categories: Array<{ id: string }> }, id: string) =>
  r.categories.find((c) => c.id === id) as unknown as {
    score: number | null;
    findings: string[];
    findingDetails: Array<{ code: string; text: string; office?: Record<string, unknown> }>;
  };
const codes = (r: Parameters<typeof category>[0], id: string) =>
  category(r, id).findingDetails.map((d) => d.code);

async function form(rawDrawings: string) {
  const a = await analyzeXlsx(
    await buildXlsx({
      sheets: [
        {
          name: "Orchard Costs",
          cells: [{ ref: "A5", value: "Notes on these costs:", kind: "is" }],
          rawDrawings,
        },
      ],
    }),
  );
  return { a, r: scoreXlsx(a) };
}

describe("an empty text box left for people to type in", () => {
  it("is told apart from other drawn shapes by the name Excel gives a text box", async () => {
    const { a } = await form(shape("TextBox 1"));
    expect(a.images).toHaveLength(1);
    expect(a.images[0]).toMatchObject({ drawnShape: true, emptyTextBox: true, cell: "A6" });
    for (const name of ["Text Box 4", "textbox 12", " TextBox 2"]) {
      expect((await form(shape(name))).a.images[0]?.emptyTextBox, name).toBe(true);
    }
  });

  it("leaves a rectangle or an arrow as a drawn shape", async () => {
    for (const name of ["Rectangle 1", "Arrow: Right 3", "Context Box", "My TextBoxes"]) {
      const { a } = await form(shape(name));
      expect(a.images[0]?.drawnShape, name).toBe(true);
      expect(a.images[0]?.emptyTextBox, name).toBeUndefined();
    }
  });

  it("says what it is, and that a cell should take its place", async () => {
    const { r } = await form(shape("TextBox 1"));
    const alt = category(r, "alt_text");
    expect(codes(r, "alt_text")).toContain("xlsx.alt_text.empty_text_boxes");
    expect(codes(r, "alt_text")).not.toContain("xlsx.alt_text.drawn_shapes");
    const where = alt.findingDetails.find((d) => d.code === "xlsx.alt_text.where_image")!;
    expect(where.office).toMatchObject({ kind: "image", textBox: true, cell: "A6" });
    expect(where.text).toMatch(
      /^Where: Sheet “Orchard Costs” · cell A6 · TextBox 1\. An empty text box\./,
    );
    expect(where.text).toMatch(/use a cell instead/);
    // The wrong fix is never offered as a way out.
    expect(alt.findings.join(" ")).not.toMatch(/Mark as decorative, or describe/);
    expect(alt.findings.join(" ")).toMatch(/Do not mark a box people must fill in as decorative/);
  });

  it("counts a box and an arrow each under its own words", async () => {
    const { r } = await form(shape("TextBox 1") + shape("Arrow: Right 3", { prst: "rightArrow" }));
    const alt = category(r, "alt_text");
    const text = (code: string) => alt.findingDetails.find((d) => d.code === code)?.text ?? "";
    expect(text("xlsx.alt_text.empty_text_boxes")).toMatch(/^1 of them is an empty text box/);
    expect(text("xlsx.alt_text.drawn_shapes")).toMatch(/^1 of them is a drawn shape/);
  });

  it("moves no count and no score: the same shape under another name scores the same", async () => {
    const box = (await form(shape("TextBox 1"))).r;
    const rect = (await form(shape("Rectangle 1"))).r;
    expect(category(box, "alt_text").score).toBe(0);
    expect(category(rect, "alt_text").score).toBe(0);
    expect(box.overallScore).toBe(rect.overallScore);
    expect(box.grade).toBe(rect.grade);
    // A box that carries Excel's text-box mark and draws nothing is not
    // counted (see the next group for one that draws something).
    expect((await form(shape("TextBox 1", { txBox: true }))).a.images).toHaveLength(0);
  });
});

describe("an empty text box that carries Excel's text-box mark (owner decision, 2026-12-07)", () => {
  /** A marked text box, empty, with whatever is drawn in `spPr` and `style`. */
  const marked = (spPr: string, style = "") =>
    `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>5</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="6096000" cy="914400"/><xdr:sp><xdr:nvSpPr><xdr:cNvPr id="2" name="Notes"/><xdr:cNvSpPr txBox="1"/></xdr:nvSpPr><xdr:spPr><a:prstGeom ${A} prst="rect"/>${spPr}</xdr:spPr>${style}<xdr:txBody><a:bodyPr ${A}/><a:p ${A}><a:endParaRPr/></a:p></xdr:txBody></xdr:sp><xdr:clientData/></xdr:oneCellAnchor>`;
  const FILL = `<a:solidFill ${A}><a:srgbClr val="DCE6F1"/></a:solidFill>`;
  const LINE = `<a:ln ${A} w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln>`;
  const NO_FILL = `<a:noFill ${A}/>`;
  const NO_LINE = `<a:ln ${A}><a:noFill/></a:ln>`;
  const style = (fill: number, line: number) =>
    `<xdr:style><a:lnRef ${A} idx="${line}"><a:schemeClr val="accent1"/></a:lnRef><a:fillRef ${A} idx="${fill}"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef ${A} idx="0"><a:schemeClr val="accent1"/></a:effectRef><a:fontRef ${A} idx="minor"><a:schemeClr val="dk1"/></a:fontRef></xdr:style>`;

  it("counts when something is drawn: a fill, an outline, or either from the shape's style", async () => {
    for (const [what, xml] of [
      ["a fill", marked(FILL + NO_LINE)],
      ["an outline", marked(NO_FILL + LINE)],
      ["both", marked(FILL + LINE)],
      ["a style fill", marked("", style(1, 0))],
      ["a style outline", marked("", style(0, 1))],
    ] as const) {
      const { a, r } = await form(xml);
      expect(a.images, what).toHaveLength(1);
      expect(a.images[0], what).toMatchObject({ drawnShape: true, emptyTextBox: true });
      expect(category(r, "alt_text").score, what).toBe(0);
      expect(codes(r, "alt_text"), what).toContain("xlsx.alt_text.empty_text_boxes");
    }
  });

  it("is still not counted when nothing is drawn", async () => {
    for (const [what, xml] of [
      ["nothing set", marked("")],
      ["no fill, no outline", marked(NO_FILL + NO_LINE)],
      ["a style that paints nothing", marked("", style(0, 0))],
      ["a style switched off on the shape", marked(NO_FILL + NO_LINE, style(1, 1))],
    ] as const) {
      expect((await form(xml)).a.images, what).toHaveLength(0);
    }
  });

  it("is text, not a box to fill in, once something is typed in it", async () => {
    const typed = marked(FILL + LINE).replace(
      "<a:endParaRPr/>",
      "<a:r><a:t>Ladders are replaced every third year.</a:t></a:r>",
    );
    expect((await form(typed)).a.images).toHaveLength(0);
  });
});

describe("text too faint to read, by sheet and cell", () => {
  const book = (fontRgb: string) =>
    buildXlsx({
      sheets: [
        {
          name: "Orchard Budget",
          cells: [
            { ref: "A1", value: "Cost", kind: "is" },
            { ref: "C1", value: "Year 2", kind: "is", styleIndex: 1 },
            { ref: "D1", value: "Year 3", kind: "is", styleIndex: 1 },
            { ref: "C2", value: "0", styleIndex: 1 },
            { ref: "D2", value: "0", styleIndex: 2 },
            { ref: "C3", styleIndex: 1, empty: true },
          ],
        },
        {
          name: "Totals",
          cells: [{ ref: "B4", value: "0", styleIndex: 2 }],
        },
      ],
      styles: [
        { fontRgb, fillRgb: "FFFFFFFF" },
        { fontRgb, fillRgb: "FFFFFFFF", bold: true },
      ],
    });

  it("the reader records which cells use a failing style, and never their text", async () => {
    const a = await analyzeXlsx(await book("FFFFFFFF"));
    expect(a.contrast.failing).toHaveLength(2);
    const [plain, bold] = a.contrast.failing;
    // The empty cell C3 is not one of them.
    expect(plain!.places).toEqual([
      { sheet: "Orchard Budget", cells: ["C1", "D1", "C2"], count: 3 },
    ]);
    expect(bold!.places).toEqual([
      { sheet: "Orchard Budget", cells: ["D2"], count: 1 },
      { sheet: "Totals", cells: ["B4"], count: 1 },
    ]);
    expect(JSON.stringify(a.contrast)).not.toMatch(/Year 2|Year 3/);
  });

  it("the report names each sheet, its cells in reading order, the count and the colours", async () => {
    const r = scoreXlsx(await analyzeXlsx(await book("FFFFFFFF")));
    const where = category(r, "color_contrast").findingDetails.filter(
      (d) => d.code === "xlsx.color_contrast.where_text",
    );
    expect(where.map((d) => d.text.split(". ")[0])).toEqual([
      "Where: Sheet “Orchard Budget” · cells C1, D1, C2, D2",
      "Where: Sheet “Totals” · cell B4",
    ]);
    expect(where[0]!.office).toEqual({
      kind: "text",
      sheet: "Orchard Budget",
      cells: ["C1", "D1", "C2", "D2"],
      count: 4,
      fg: "#FFFFFF",
      bg: "#FFFFFF",
      ratio: 1,
    });
    expect(where[0]!.text).toMatch(/The text is #FFFFFF on #FFFFFF, a contrast of 1:1\./);
    expect(where[0]!.text).toMatch(/hidden from people who see the sheet/);
  });

  it("lists eight cells and counts the rest", () => {
    const line = officePlaceLine({
      kind: "text",
      sheet: "Budget",
      cells: ["D6", "E6", "F6", "D7", "E7", "F7", "D10", "E10"],
      count: 88,
    });
    expect(line).toBe("Sheet “Budget” · cells D6, E6, F6, D7, E7, F7, D10, E10 and 80 more");
  });

  it("does not call faint text hidden text", async () => {
    const r = scoreXlsx(await analyzeXlsx(await book("FFBFBFBF")));
    const where = category(r, "color_contrast").findingDetails.find(
      (d) => d.code === "xlsx.color_contrast.where_text",
    )!;
    expect(where.text).toMatch(/Change the font color or the fill so the text can be read\.$/);
    expect(where.text).not.toMatch(/hidden from people/);
  });

  it("writes no place when the text passes", async () => {
    const r = scoreXlsx(await analyzeXlsx(await book("FF1F1F1F")));
    expect(codes(r, "color_contrast")).not.toContain("xlsx.color_contrast.where_text");
    expect(category(r, "color_contrast").score).toBe(100);
  });

  it("moves no score: the category is what it was without the places", async () => {
    const a = await analyzeXlsx(await book("FFFFFFFF"));
    const withPlaces = scoreXlsx(a);
    const without = scoreXlsx({
      ...a,
      contrast: {
        ...a.contrast,
        failing: a.contrast.failing.map(({ places: _places, ...f }) => f),
      },
    });
    expect(codes(without, "color_contrast")).not.toContain("xlsx.color_contrast.where_text");
    expect(category(withPlaces, "color_contrast").score).toBe(
      category(without, "color_contrast").score,
    );
    expect(withPlaces.overallScore).toBe(without.overallScore);
  });
});

describe("the new places, read back from a stored report", () => {
  it("keeps cell addresses and colours that are what they claim to be", () => {
    expect(
      officeLocation({
        kind: "text",
        sheet: "Budget",
        cells: ["D6", "<script>", "E6", 7, "ZZZZ1"],
        count: 40,
        fg: "#ffffff",
        bg: "#FFFFFF",
        ratio: 1,
      }),
    ).toEqual({
      kind: "text",
      sheet: "Budget",
      cells: ["D6", "E6"],
      count: 40,
      fg: "#FFFFFF",
      bg: "#FFFFFF",
      ratio: 1,
    });
    // A count smaller than the list, a colour that is not one, a ratio out of range.
    expect(
      officeLocation({
        kind: "text",
        sheet: "Budget",
        cells: ["D6", "E6"],
        count: 1,
        fg: "white",
        bg: "#FFFFFF",
        ratio: 99,
      }),
    ).toEqual({ kind: "text", sheet: "Budget", cells: ["D6", "E6"] });
  });

  it("keeps the text-box mark, and words it the same from stored data", () => {
    const loc = officeLocation({ kind: "image", sheet: "Costs", cell: "A6", textBox: true })!;
    expect(loc.textBox).toBe(true);
    expect(officeAction(loc, "xlsx")).toMatch(/^An empty text box\./);
    expect(officeLocation({ kind: "image", textBox: "yes" })!.textBox).toBeUndefined();
  });
});
