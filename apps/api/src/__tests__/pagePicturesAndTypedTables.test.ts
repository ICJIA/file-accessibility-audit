/**
 * Pictures of pages, and tables typed with tabs (2026-12-22, owner decision),
 * at the edges traps 347–354 do not reach.
 */
import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { analyzeDocx } from "../services/docxService.js";
import { analyzePptx } from "../services/pptxService.js";

const NS =
  'xmlns:w="urn:w" xmlns:wp="urn:wp" xmlns:a="urn:a" xmlns:v="urn:v" xmlns:pic="urn:pic" xmlns:wps="urn:wps" xmlns:wpg="urn:wpg"';
const IN = 914400;
async function word(body: string) {
  const zip = new JSZip();
  zip.file("word/document.xml", `<w:document ${NS}><w:body>${body}</w:body></w:document>`);
  return analyzeDocx(await zip.generateAsync({ type: "nodebuffer" }));
}
const p = (inner: string, pPr = "") => `<w:p><w:pPr>${pPr}</w:pPr>${inner}</w:p>`;
const t = (text: string) => `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`;
const pic = (w: number, h: number, opts: { rot?: number; kind?: "inline" | "anchor" } = {}) => {
  const k = opts.kind ?? "inline";
  return `<w:r><w:drawing><wp:${k}><wp:extent cx="${w * IN}" cy="${h * IN}"/><wp:docPr id="1" name="Picture" descr="A page"/><a:graphic><a:graphicData uri="x/picture"><pic:pic><pic:spPr><a:xfrm rot="${opts.rot ?? 0}"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:${k}></w:drawing></w:r>`;
};
const sect = (w: number, h: number) =>
  `<w:sectPr><w:pgSz w:w="${w * 1440}" w:h="${h * 1440}"/></w:sectPr>`;
const count = async (body: string) => (await word(body)).pagePictureCount;

describe("Word: pictures of pages", () => {
  it("counts a page shrunk to fit Word's margins, old and new, inline or floating", async () => {
    expect(await count(p(pic(6.5, 8.4)))).toBe(1);
    expect(await count(p(pic(6, 7.8)))).toBe(1); // 1.25-inch margins
    expect(await count(p(pic(8.5, 11, { kind: "anchor" })))).toBe(1);
  });
  it("needs both sides: a banner or a half-page photograph is not a page", async () => {
    expect(await count(p(pic(8.5, 5)))).toBeUndefined();
    expect(await count(p(pic(3, 9)))).toBeUndefined();
  });
  it("allows 100 characters per picture, spaces not counted", async () => {
    expect(await count(p(t("ab ".repeat(50))) + p(pic(6.5, 8.4)))).toBe(1);
    expect(await count(p(t("a".repeat(101))) + p(pic(6.5, 8.4)))).toBeUndefined();
    expect(await count(p(t("a".repeat(101))) + p(pic(6.5, 8.4)).repeat(2))).toBe(2);
  });
  it("is not a document of pages when most of its pictures are smaller", async () => {
    expect(await count(p(pic(6.5, 8.4)) + p(pic(2, 2)))).toBeUndefined();
    expect(await count(p(pic(6.5, 8.4)).repeat(2) + p(pic(2, 2)))).toBe(2);
  });
  it("measures each picture against the page of its own section", async () => {
    // Landscape first section, set on the paragraph that ends it.
    const landscape = p(pic(9, 6.5), sect(11, 8.5));
    expect(await count(landscape + sect(8.5, 11))).toBe(1);
    expect(await count(p(pic(9, 6.5)) + sect(8.5, 11))).toBeUndefined();
  });
  it("reads a picture turned on its side as the reader sees it", async () => {
    expect(await count(p(pic(8.4, 6.5, { rot: 5400000 })))).toBe(1);
    expect(await count(p(pic(8.4, 6.5)))).toBeUndefined();
  });
  it("reads an old-style picture's size from its style", async () => {
    const vml = (style: string) =>
      p(`<w:r><w:pict><v:shape style="${style}"><v:imagedata/></v:shape></w:pict></w:r>`);
    expect(await count(vml("width:468pt;height:605pt"))).toBe(1);
    expect(await count(vml("width:6.5in;height:8.4in"))).toBe(1);
    expect(await count(vml("width:100pt;height:90pt"))).toBeUndefined();
  });
});

describe("Word: tables typed with tabs or spaces", () => {
  const tabs = (...cells: string[]) => p(cells.map(t).join("<w:r><w:tab/></w:r>"));
  const typed = async (body: string) => (await word(body)).typedTables;
  const ROWS = tabs("Beans", "12", "30") + tabs("Squash", "4", "22") + tabs("Corn", "9", "8");

  it("finds three lines of three columns, by tab or by spaces", async () => {
    expect(await typed(ROWS)).toEqual([{ rows: 3, columns: 3 }]);
    const spaced = ["Beans     12     30", "Squash    4      22", "Corn      9      8"];
    expect(await typed(spaced.map((s) => p(t(s))).join(""))).toEqual([{ rows: 3, columns: 3 }]);
  });
  it("keeps a header line whose first corner is empty, and blank lines between rows", async () => {
    expect(await typed(tabs("", "June", "July") + p("") + ROWS)).toEqual([{ rows: 4, columns: 3 }]);
  });
  it("leaves alone two lines, two columns, and lines that do not match", async () => {
    expect(await typed(tabs("a b", "c d", "e f").repeat(2))).toBeUndefined();
    expect(await typed(tabs("To", "All staff").repeat(4))).toBeUndefined();
    expect(
      await typed(tabs("One", "2", "3") + tabs("One", "2", "3", "4") + tabs("One", "2", "3")),
    ).toBeUndefined();
  });
  it("leaves alone typed lists, real list items, leader dots and lines to write on", async () => {
    for (const mark of ["1.", "ii.", "(a)", "•", "\uf0b7"])
      expect(await typed(tabs(mark, "Gloves", "two pairs").repeat(3)), mark).toBeUndefined();
    const item = (s: string) =>
      s.replaceAll("<w:pPr>", '<w:pPr><w:numPr><w:numId w:val="1"/></w:numPr>');
    expect(await typed(item(ROWS))).toBeUndefined();
    const leader = '<w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs>';
    expect(await typed(ROWS.replaceAll("<w:pPr>", leader))).toBeUndefined();
    expect(await typed(tabs("Name ______", "Date ______", "Plot ____").repeat(3))).toBeUndefined();
  });
  it("does not join lines across a real table", async () => {
    const table = `<w:tbl><w:tr><w:tc>${p(t("x"))}</w:tc></w:tr></w:tbl>`;
    expect(
      await typed(tabs("a b", "c d", "e f").repeat(2) + table + tabs("a b", "c d", "e f")),
    ).toBeUndefined();
  });
});

describe("PowerPoint: pictures of slides", () => {
  const photo = (extra = "", cx = 9144000) =>
    `<p:pic><p:nvPicPr><p:cNvPr id="4" name="Picture" descr="A slide">${extra}</p:cNvPr></p:nvPicPr><p:spPr><a:xfrm><a:ext cx="${cx}" cy="6858000"/></a:xfrm></p:spPr></p:pic>`;
  const box = (text: string, ph = "") =>
    `<p:sp><p:nvSpPr><p:cNvPr id="5" name="Text"/><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
  const deck = async (slides: string[], presentation = "") => {
    const zip = new JSZip();
    const ns = 'xmlns:p="urn:p" xmlns:a="urn:a" xmlns:r="urn:r"';
    zip.file("ppt/presentation.xml", `<p:presentation ${ns}>${presentation}</p:presentation>`);
    slides.forEach((s, i) =>
      zip.file(
        `ppt/slides/slide${i + 1}.xml`,
        `<p:sld ${ns}><p:cSld><p:spTree>${s}</p:spTree></p:cSld></p:sld>`,
      ),
    );
    return (await analyzePptx(await zip.generateAsync({ type: "nodebuffer" }))).pictureSlides;
  };
  const DECORATIVE =
    '<a:extLst><a:ext><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>';

  it("ignores a footer or a slide number, but not words the author typed", async () => {
    expect(await deck([photo() + box("12", '<p:ph type="sldNum"/>')])).toEqual([1]);
    expect(await deck([photo() + box("Join us")])).toBeUndefined();
    expect(await deck([photo() + box("Spring", '<p:ph type="title"/>')])).toBeUndefined();
  });
  it("leaves alone a decorative backdrop and a picture that covers part of the slide", async () => {
    expect(await deck([photo(DECORATIVE)])).toBeUndefined();
    expect(await deck([photo("", 6000000)])).toBeUndefined();
  });
  it("needs more than half of the slides, and reads the deck's own slide size", async () => {
    expect(await deck([photo(), box("Words")])).toBeUndefined();
    expect(await deck([photo(), photo(), box("Words")])).toEqual([1, 2]);
    expect(await deck([photo()], '<p:sldSz cx="18288000" cy="6858000"/>')).toBeUndefined();
  });
});
