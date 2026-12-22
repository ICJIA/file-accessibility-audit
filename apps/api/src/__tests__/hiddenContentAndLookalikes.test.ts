/**
 * Hidden content and look-alike headings (2026-12-21, owner decision), at the
 * edges traps 335–344 do not reach. Both changes excuse something, so most of
 * these pin what must NOT be excused.
 */
import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { analyzeDocx } from "../services/docxService.js";
import { dropHiddenObjects, descendants, parseXml } from "../services/ooxml.js";

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="urn:wp" xmlns:a="urn:a" xmlns:v="urn:v" xmlns:wpg="urn:wpg" xmlns:wps="urn:wps" xmlns:pic="urn:pic" xmlns:mc="urn:mc"';
async function word(body: string, styles = "") {
  const zip = new JSZip();
  zip.file("word/document.xml", `<w:document ${NS}><w:body>${body}</w:body></w:document>`);
  zip.file("word/styles.xml", `<w:styles ${NS}>${styles}</w:styles>`);
  return analyzeDocx(await zip.generateAsync({ type: "nodebuffer" }));
}
const V = "<w:vanish/>";
const PALE = '<w:color w:val="DDDDDD"/>';
const run = (text: string, rPr = "") => `<w:r><w:rPr>${rPr}</w:rPr><w:t>${text}</w:t></w:r>`;
const p = (text: string, rPr = "", pPr = "") => `<w:p><w:pPr>${pPr}</w:pPr>${run(text, rPr)}</w:p>`;
const SENTENCE =
  "Plots are assigned in March and each plot holder agrees to keep the paths clear all season.";
const BODY = p(SENTENCE);
const style = (type: string, id: string, rPr: string) =>
  `<w:style w:type="${type}" w:styleId="${id}"><w:name w:val="${id}"/><w:rPr>${rPr}</w:rPr></w:style>`;
const H2 = '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/></w:style>';

describe("Word: hidden text", () => {
  const styles = style("paragraph", "Note", V) + style("character", "Secret", V);
  const failing = async (para: string) => (await word(BODY + para, styles)).contrast.failing.length;

  it("is left out whether the text or a style hides it", async () => {
    expect(await failing(p("Draft", PALE + V))).toBe(0);
    expect(await failing(p("Draft", PALE, '<w:pStyle w:val="Note"/>'))).toBe(0);
    expect(await failing(p("Draft", '<w:rStyle w:val="Secret"/>' + PALE))).toBe(0);
  });

  it("is judged when it is switched back on, or hidden twice over (Word's switch)", async () => {
    const off = '<w:vanish w:val="0"/>';
    expect(await failing(p("Draft", PALE + off))).toBe(1);
    expect(await failing(p("Draft", PALE + off, '<w:pStyle w:val="Note"/>'))).toBe(1);
    const both = p("Draft", '<w:rStyle w:val="Secret"/>' + PALE, '<w:pStyle w:val="Note"/>');
    expect(await failing(both)).toBe(1);
  });

  it("takes only itself out of a sentence", async () => {
    const a = await word(`<w:p>${run("Open ")}${run("secret ", V)}${run("daily", PALE)}</w:p>`);
    expect(a.textSample).not.toContain("secret");
    expect(a.contrast.failing).toMatchObject([{ text: "daily" }]);
    expect(a.hiddenContent).toBe("some");
  });

  it("is not a blank heading, a nameless link or a table", async () => {
    const link = `<w:p><w:hyperlink w:anchor="a">${run("here", V)}</w:hyperlink></w:p>`;
    const field = `<w:p>${[
      '<w:fldChar w:fldCharType="begin"/>',
      '<w:instrText> HYPERLINK "https://example.org" </w:instrText>',
      '<w:fldChar w:fldCharType="separate"/>',
      "<w:t>here</w:t>",
      '<w:fldChar w:fldCharType="end"/>',
    ]
      .map((x) => `<w:r><w:rPr>${V}</w:rPr>${x}</w:r>`)
      .join("")}</w:p>`;
    const cell = `<w:tc>${p("x", V)}</w:tc>`;
    const table = `<w:tbl><w:tr>${cell}${cell}</w:tr><w:tr>${cell}${cell}</w:tr></w:tbl>`;
    const section = p("Draft", V, '<w:pStyle w:val="Heading2"/><w:sectPr/>');
    const heading = p("Draft", V, '<w:pStyle w:val="Heading2"/>');
    const a = await word(BODY + link + field + table + section + heading, H2);
    expect(a).toMatchObject({ emptyHeadingCount: 0, headings: [], links: [], tables: [] });
  });

  it("keeps a visible link whose field codes are hidden, and says nothing was left out", async () => {
    const field = `<w:p><w:r><w:rPr>${V}</w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr>${V}</w:rPr><w:instrText> HYPERLINK "https://example.org" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run("Apply now")}<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`;
    const a = await word(BODY + field);
    expect(a.links).toMatchObject([{ text: "Apply now", url: "https://example.org" }]);
    expect(a.hiddenContent).toBeUndefined();
  });

  it("does not excuse a document that is hidden from end to end", async () => {
    const a = await word(p(SENTENCE, PALE + V));
    expect(a.hiddenContent).toBe("all");
    expect(a.contrast.failing).toHaveLength(1);
    expect(a.textCharCount).toBeGreaterThan(0);
  });
});

describe("Word: hidden drawings", () => {
  const drawing = (attrs: string, inner = "") =>
    `<w:p><w:r><w:drawing><wp:anchor><wp:docPr id="1" name="P" ${attrs}/>${inner}</wp:anchor></w:drawing></w:r></w:p>`;

  it("are not images; the same drawing shown is", async () => {
    expect((await word(BODY + drawing('hidden="1"'))).images).toHaveLength(0);
    expect((await word(BODY + drawing('hidden="true"'))).images).toHaveLength(0);
    expect((await word(BODY + drawing('hidden="0"'))).images).toHaveLength(1);
  });

  it("are left out one by one inside a group", async () => {
    const pic = (id: number, attrs = "") =>
      `<pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Pic ${id}" ${attrs}/></pic:nvPicPr></pic:pic>`;
    const group = `<a:graphic><a:graphicData uri="x/wordprocessingGroup"><wpg:wgp>${pic(2, 'hidden="1"')}${pic(3)}</wpg:wgp></a:graphicData></a:graphic>`;
    const { images } = await word(BODY + drawing("", group));
    expect(images).toHaveLength(1);
    expect(images[0]!.name).toContain("Pic 3");
  });

  it("include old-style pictures", async () => {
    const pict = (css: string) =>
      `<w:p><w:r><w:pict><v:shape style="width:9pt;${css}"><v:imagedata/></v:shape></w:pict></w:r></w:p>`;
    expect((await word(BODY + pict("visibility:hidden"))).images).toHaveLength(0);
    expect((await word(BODY + pict("visibility:visible"))).images).toHaveLength(1);
  });

  it("do not turn a text box whose words are hidden into an undescribed picture", async () => {
    const box = `<a:graphic><a:graphicData uri="x/wordprocessingShape"><wps:wsp><wps:spPr/><wps:txbx><w:txbxContent>${p("Draft", V)}</w:txbxContent></wps:txbx></wps:wsp></a:graphicData></a:graphic>`;
    expect((await word(BODY + drawing("", box))).images).toHaveLength(0);
  });
});

describe("PowerPoint and Excel: hidden objects", () => {
  const obj = (tag: string, nv: string, attrs = "", inner = "") =>
    `<p:${tag}><p:${nv}><p:cNvPr id="1" name="x" ${attrs}/></p:${nv}>${inner}</p:${tag}>`;
  const HID = 'hidden="1"';
  const tree = (inner: string) =>
    parseXml(`<p:spTree xmlns:p="urn:p" xmlns:mc="urn:mc">${inner}</p:spTree>`)[0]!;

  it("are taken out, with everything in a hidden group", () => {
    const shown = obj("pic", "nvPicPr");
    const root = tree(
      shown + obj("pic", "nvPicPr", HID) + obj("grpSp", "nvGrpSpPr", HID, shown + shown),
    );
    expect(dropHiddenObjects(root)).toBe(2);
    expect(descendants(root, "pic")).toHaveLength(1);
  });

  it("take an emptied group with them, and leave a group that still shows something", () => {
    const hid = obj("sp", "nvSpPr", HID);
    const emptied = tree(obj("grpSp", "nvGrpSpPr", "", hid));
    dropHiddenObjects(emptied);
    expect(descendants(emptied, "grpSp")).toHaveLength(0);
    const kept = tree(obj("grpSp", "nvGrpSpPr", "", hid + obj("pic", "nvPicPr")));
    dropHiddenObjects(kept);
    expect(descendants(kept, "grpSp")).toHaveLength(1);
  });

  it("do not include a shown object that holds a hidden one's mark deeper down", () => {
    const frame = obj("graphicFrame", "nvGraphicFramePr", "", obj("pic", "nvPicPr", HID));
    expect(dropHiddenObjects(tree(frame))).toBe(0);
  });
});

describe("Word: what is still a heading typed by hand", () => {
  const BIG = '<w:b/><w:sz w:val="28"/>';
  const item = (text: string, numId = 1, level = 0, rPr = BIG) =>
    p(text, rPr, `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${numId}"/></w:numPr>`);
  const fakes = async (body: string) => (await word(body)).fakeHeadings.map((f) => f.text);

  it("not an item beside an item, across a blank line too", async () => {
    expect(await fakes(BODY + item("Gloves") + "<w:p/>" + item("Water") + BODY)).toEqual([]);
    expect(await fakes(BODY + item("Gloves") + item("Thick ones", 1, 1, "") + BODY)).toEqual([]);
  });

  it("a numbered title over its own text, or over a different list", async () => {
    expect(await fakes(item("Who") + BODY + item("When") + BODY)).toEqual(["Who", "When"]);
    expect(await fakes(item("Who") + item("Adults", 2, 0, "") + BODY)).toEqual(["Who"]);
  });

  it("a title and its subtitle, numbered at two levels", async () => {
    expect(await fakes(item("Scope") + item("Who", 1, 1) + BODY)).toEqual(["Scope", "Who"]);
  });

  it("a numbered title typed by hand over its own text", async () => {
    expect(await fakes(p("1. Who", BIG) + BODY + p("2. When", BIG) + BODY)).toHaveLength(2);
  });

  it("in large print, only a line larger than the text", async () => {
    const at = (halfPt: number, bold = false) => `${bold ? "<w:b/>" : ""}<w:sz w:val="${halfPt}"/>`;
    const text = p(SENTENCE, at(36));
    expect(await fakes(text + p("Same size", at(36, true)) + text)).toEqual([]);
    expect(await fakes(text + p("Larger", at(40, true)) + text)).toEqual(["Larger"]);
  });

  it("every title when the large plain text is only a small part of the page", async () => {
    const big = '<w:b/><w:sz w:val="36"/>';
    const body = p("Short.", '<w:sz w:val="36"/>') + p("First title", big) + p("Second title", big);
    expect(await fakes(body)).toEqual(["First title", "Second title"]);
  });

  it("finds the large-print size when the default style sets it", async () => {
    const normal =
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="32"/></w:rPr></w:style>';
    const bold = p("Emphasis", '<w:b/><w:sz w:val="32"/>');
    expect((await word(BODY + bold + BODY, normal)).fakeHeadings).toEqual([]);
  });
});
