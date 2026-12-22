/**
 * The three scoring gaps closed on 2026-12-21 (owner decision), at the edges
 * the traps (326–334) do not reach: which color wins, what is left alone, and
 * the arithmetic of mixed tables.
 */
import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { analyzeDocx } from "../services/docxService.js";
import { MANUAL_BULLET_RE, parseXml, textOf, textWithTabs } from "../services/ooxml.js";
import { scoreDocument } from "../services/scorer.js";
import { makeTable, taggedBaseline } from "./helpers/mockResults.js";

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

async function word(body: string, styles: string) {
  const zip = new JSZip();
  zip.file("word/document.xml", `<w:document ${NS}><w:body>${body}</w:body></w:document>`);
  zip.file("word/styles.xml", `<w:styles ${NS}>${styles}</w:styles>`);
  return analyzeDocx(await zip.generateAsync({ type: "nodebuffer" }));
}
const color = (hex: string) => `<w:rPr><w:color w:val="${hex}"/></w:rPr>`;
const pStyle = (id: string, inner: string, attrs = "") =>
  `<w:style w:type="paragraph" ${attrs} w:styleId="${id}"><w:name w:val="${id}"/>${inner}</w:style>`;
const cStyle = (id: string, inner: string) =>
  `<w:style w:type="character" w:styleId="${id}"><w:name w:val="${id}"/>${inner}</w:style>`;
const p = (opts: { style?: string; rPr?: string } = {}, text = "Plain words") =>
  `<w:p>${opts.style ? `<w:pPr><w:pStyle w:val="${opts.style}"/></w:pPr>` : ""}<w:r>${opts.rPr ? `<w:rPr>${opts.rPr}</w:rPr>` : ""}<w:t>${text}</w:t></w:r></w:p>`;

describe("Word: the color a style sets", () => {
  const pale = pStyle("Pale", color("C8C8C8"));

  it("is judged, and marked as the style's", async () => {
    const { contrast } = await word(p({ style: "Pale" }), pale);
    expect(contrast.failing).toMatchObject([{ foreground: "#C8C8C8", fromStyle: true }]);
  });

  it("is followed through what the style is based on", async () => {
    const child = pStyle("Child", '<w:basedOn w:val="Pale"/>');
    const { contrast } = await word(p({ style: "Child" }), pale + child);
    expect(contrast.failing).toHaveLength(1);
  });

  it("yields to the text's own color, and to a character style's", async () => {
    const dark = cStyle("Dark", color("202020"));
    const own = await word(p({ style: "Pale", rPr: '<w:color w:val="202020"/>' }), pale);
    const char = await word(p({ style: "Pale", rPr: '<w:rStyle w:val="Dark"/>' }), pale + dark);
    for (const { contrast } of [own, char]) {
      expect(contrast).toMatchObject({ checkedRuns: 1, unresolvedRuns: 0, failing: [] });
    }
  });

  it("does not mark a color set on the text as a style's", async () => {
    const { contrast } = await word(p({ rPr: '<w:color w:val="C8C8C8"/>' }), "");
    expect(contrast.failing).toHaveLength(1);
    expect(contrast.failing[0]).not.toHaveProperty("fromStyle");
  });

  it("comes from the default style, then the document defaults, when nothing else sets it", async () => {
    const normal = pStyle("Normal", color("C8C8C8"), 'w:default="1"');
    const defaults = `<w:docDefaults><w:rPrDefault>${color("C8C8C8")}</w:rPrDefault></w:docDefaults>`;
    expect((await word(p(), normal)).contrast.failing).toHaveLength(1);
    expect((await word(p(), defaults)).contrast.failing).toHaveLength(1);
  });

  it("is not guessed at: automatic, hidden, looping, or possibly a table style's", async () => {
    const auto = await word(p({ style: "Auto" }), pStyle("Auto", color("auto")));
    const hidden = await word(p({ style: "Pale", rPr: "<w:vanish/>" }), pale);
    const hiddenStyle = await word(
      p({ style: "H" }),
      pStyle("H", '<w:rPr><w:vanish/><w:color w:val="C8C8C8"/></w:rPr>'),
    );
    const loop = await word(
      p({ style: "A" }),
      pStyle("A", '<w:basedOn w:val="B"/>') + pStyle("B", '<w:basedOn w:val="A"/>'),
    );
    const cell = (inner: string) =>
      `<w:tbl><w:tblPr><w:tblStyle w:val="Grid"/></w:tblPr><w:tr><w:tc><w:tcPr><w:shd w:val="clear" w:fill="FFFFFF"/></w:tcPr>${inner}</w:tc></w:tr></w:tbl>`;
    const table = await word(cell(p()), pStyle("Normal", color("C8C8C8"), 'w:default="1"'));
    for (const { contrast } of [auto, hidden, hiddenStyle, loop, table]) {
      expect(contrast).toMatchObject({ checkedRuns: 0, unresolvedRuns: 1, failing: [] });
    }
    // A style the author chose for the paragraph beats the table's.
    const named = await word(cell(p({ style: "Pale" })), pale);
    expect(named.contrast.failing).toHaveLength(1);
  });

  it("counts a character style's size toward the large-text minimum", async () => {
    // #808080 is 3.95:1 — enough for large text, not for small.
    const big = cStyle("Big", '<w:rPr><w:sz w:val="40"/><w:color w:val="808080"/></w:rPr>');
    const { contrast } = await word(p({ rPr: '<w:rStyle w:val="Big"/>' }), big);
    expect(contrast).toMatchObject({ checkedRuns: 1, failing: [] });
  });
});

describe("typed lists", () => {
  it("knows the common marks, and needs words after them", () => {
    for (const mark of [..."•‣◦⁃∙·*●○▪■–—►✓➢-", "\uf0b7", "\uf0a7", "o", "1.", "12)"]) {
      expect(MANUAL_BULLET_RE.test(`${mark} item`), mark).toBe(true);
      expect(MANUAL_BULLET_RE.test(`${mark}\titem`), mark).toBe(true);
    }
    for (const s of ["– ", "•item", "a. item", "(1) item", "□ Yes", "ok then", "-5 degrees"]) {
      expect(MANUAL_BULLET_RE.test(s), s).toBe(false);
    }
  });

  it("reads a tab as a tab, and never a tab stop", () => {
    const [node] = parseXml(
      `<w:p ${NS}><w:pPr><w:tabs><w:tab w:val="left" w:pos="1"/></w:tabs></w:pPr><w:r><w:t>1.</w:t><w:tab/><w:t>Gloves</w:t></w:r></w:p>`,
    );
    expect(textWithTabs(node!)).toBe("1.\tGloves");
  });

  it("keeps text that looks like a number as it was written", () => {
    const [node] = parseXml(`<w:p ${NS}><w:r><w:t>007.50</w:t></w:r></w:p>`);
    expect(textOf(node!)).toBe("007.50");
  });

  it("does not take one dash before a name for a list", async () => {
    const body = p({}, "A quotation.") + p({}, "— Its author") + p({}, "More prose.");
    expect((await word(body, "")).lists.manualBulletParagraphs).toBe(0);
  });
});

describe("PDF: every data table counts", () => {
  const score = (good: number, bad: number) => {
    const { qpdf, pdfjs } = taggedBaseline();
    qpdf.tables = Array.from({ length: good + bad }, (_, i) =>
      makeTable({
        hasHeaders: i < good,
        headerCount: i < good ? 2 : 0,
        dataCellCount: i < good ? 4 : 6,
        hasRowStructure: true,
        rowCount: 3,
        columnCounts: [2, 2, 2],
        hasConsistentColumns: true,
        simpleHeaderLayout: i < good,
      }),
    );
    return scoreDocument(qpdf, pdfjs).categories.find((c) => c.id === "table_markup")!.score;
  };

  it("is unchanged when all or none have headers", () => {
    expect([score(3, 0), score(0, 3)]).toEqual([100, 45]);
  });

  it("falls with the share that have none, and never rounds up to 100", () => {
    expect([score(9, 1), score(1, 1), score(1, 9)]).toEqual([94, 72, 50]);
    expect(score(199, 1)).toBe(99);
  });
});
