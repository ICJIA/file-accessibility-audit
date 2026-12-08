/**
 * An empty text box on a slide (owner decision, 2026-12-08: PowerPoint
 * follows Excel).
 *
 * Until now a shape carrying PowerPoint's text-box mark with nothing typed in
 * it was never counted, on the reasoning that an empty text box draws nothing.
 * That is true of one with no fill and no outline. One WITH a fill or an
 * outline is a box everybody who sees the slide can see, and the same box
 * without the mark was already counted as a drawn shape with no description:
 * two slides that look alike graded A and D. The rule is now what is on the
 * slide, not a mark in the file. Invented data.
 */
import { describe, it, expect } from "vitest";
import { analyzePptx } from "../services/pptxService.js";
import { scorePptx } from "../services/scorer.js";
import { buildPptx } from "./helpers/minimalPptx.js";

const FILL = '<a:solidFill><a:srgbClr val="DCE6F1"/></a:solidFill>';
const LINE = '<a:ln w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln>';
const NO_FILL = "<a:noFill/>";
const NO_LINE = "<a:ln><a:noFill/></a:ln>";
const style = (fill: number, line: number) =>
  `<p:style><a:lnRef idx="${line}"><a:schemeClr val="accent1"/></a:lnRef><a:fillRef idx="${fill}"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef><a:fontRef idx="minor"><a:schemeClr val="dk1"/></a:fontRef></p:style>`;
const box = (
  paint: string,
  o: { style?: string; text?: string; marked?: boolean; name?: string; descr?: string } = {},
) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="7" name="${o.name ?? "TextBox 6"}"${o.descr ? ` descr="${o.descr}"` : ""}/><p:cNvSpPr${o.marked === false ? "" : ' txBox="1"'}/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="838200" y="4200000"/><a:ext cx="4000000" cy="600000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${paint}</p:spPr>${o.style ?? ""}<p:txBody><a:bodyPr/><a:p>${o.text ? `<a:r><a:rPr lang="en-US"/><a:t>${o.text}</a:t></a:r>` : '<a:endParaRPr lang="en-US"/>'}</a:p></p:txBody></p:sp>`;
const deck = async (body: string) => {
  const a = await analyzePptx(await buildPptx({ slides: [{ title: "Orchard Plan", body }] }));
  const r = scorePptx(a);
  const c = r.categories.find((x) => x.id === "alt_text")!;
  const codes = (c.findingDetails ?? []).map((d) => d.code);
  return { a, r, c, codes };
};

describe("an empty text box on a slide", () => {
  it("counts when it draws a fill, an outline, or either from its style", async () => {
    for (const [what, xml] of [
      ["a fill", box(FILL + NO_LINE)],
      ["an outline", box(NO_FILL + LINE)],
      ["both", box(FILL + LINE)],
      ["a style fill", box("", { style: style(1, 0) })],
      ["a style outline", box("", { style: style(0, 1) })],
    ] as const) {
      const { a, c, codes } = await deck(xml);
      expect(a.images, what).toHaveLength(1);
      expect(a.images[0], what).toMatchObject({ drawnShape: true, emptyTextBox: true, slide: 1 });
      expect(c.score, what).toBe(0);
      expect(codes, what).toContain("pptx.alt_text.empty_text_boxes");
      expect(codes, what).not.toContain("pptx.alt_text.drawn_shapes");
    }
  });

  it("is still not counted when it draws nothing", async () => {
    for (const [what, xml] of [
      ["nothing set", box("")],
      ["no fill, no outline", box(NO_FILL + NO_LINE)],
      ["a style that paints nothing", box("", { style: style(0, 0) })],
      ["a style switched off on the shape", box(NO_FILL + NO_LINE, { style: style(1, 1) })],
    ] as const) {
      const { a, c } = await deck(xml);
      expect(a.images, what).toHaveLength(0);
      expect(c.score, what).toBeNull();
    }
  });

  it("is text, not an object to describe, once something is typed in it", async () => {
    expect((await deck(box(FILL + LINE, { text: "Forty saplings." }))).a.images).toHaveLength(0);
  });

  it("is settled by a description or by marking it decorative", async () => {
    const described = await deck(box(FILL + LINE, { descr: "Space to write your answer" }));
    expect(described.c.score).toBe(100);
    expect(described.codes).not.toContain("pptx.alt_text.empty_text_boxes");
  });

  it("says what it is and how to fix it, in the finding and at its place", async () => {
    const { c } = await deck(box(FILL + LINE));
    const all = c.findings.join("\n");
    expect(all).toMatch(/1 of them is an empty text box/);
    expect(all).toMatch(/press Delete/);
    expect(all).toMatch(/Selection Pane/);
    expect(all).toMatch(/Mark as decorative/);
    const where = c.findings.find((f) => f.startsWith("Where:"))!;
    expect(where).toMatch(/Slide 1/);
    expect(where).toMatch(/TextBox 6/);
    expect(where).toMatch(/An empty text box with a fill or an outline/);
    expect(where).not.toMatch(/use a cell/); // Excel's advice, not a slide's
  });

  it("keeps an ordinary rectangle a drawn shape, and gives the unmarked box the same words", async () => {
    const rect = await deck(box(FILL + LINE, { marked: false, name: "Rectangle 6" }));
    expect(rect.c.score).toBe(0);
    expect(rect.codes).toContain("pptx.alt_text.drawn_shapes");
    expect(rect.codes).not.toContain("pptx.alt_text.empty_text_boxes");
    // The same grade whichever way the file marks the box.
    const unmarked = await deck(box(FILL + LINE, { marked: false }));
    const marked = await deck(box(FILL + LINE));
    expect(unmarked.r.overallScore).toBe(marked.r.overallScore);
    expect(unmarked.codes).toContain("pptx.alt_text.empty_text_boxes");
  });
});
