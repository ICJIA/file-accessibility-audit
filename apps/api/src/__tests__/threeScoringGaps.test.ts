/**
 * Three scoring gaps closed on 2026-12-23, at the edges traps 355–364 do not
 * reach: text marked with its own language, words colored inside an Excel
 * cell, and PDF text whose tags are missing from the tag tree.
 */
import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { analyzeXlsx } from "../services/xlsxService.js";
import { LanguageSampler, parseXml } from "@file-audit/analyzer/ooxml";
import { collectAllTreeMcids } from "@file-audit/analyzer/qpdfService";
import { censusTextItems } from "@file-audit/analyzer/pdfjsService";
import { textOutsideTagTree } from "@file-audit/analyzer/scoring/common";

describe("the language sample", () => {
  const sample = (body: string, language: string | null) => {
    const s = new LanguageSampler();
    s.add(parseXml(`<b>${body}</b>`)[0]!.b as never);
    return s.text(language);
  };
  const run = (text: string, lang?: string) =>
    `<w:r>${lang ? `<w:rPr><w:lang w:val="${lang}"/></w:rPr>` : ""}<w:t>${text}</w:t></w:r>`;

  it("leaves out only the runs marked with another language", () => {
    const p = `<w:p>${run("One ")}${run("dwa", "pl-PL")}${run(" three", "en-GB")}</w:p>`;
    expect(sample(p, "en-US").split(/\s+/)).toEqual(["One", "three"]);
    expect(sample(p, "pl").split(/\s+/)).toEqual(["One", "dwa"]);
  });
  it("keeps everything when the document's language is not known", () => {
    expect(sample(`<w:p>${run("dwa", "pl-PL")}</w:p>`, null)).toBe("dwa");
  });
  it("reads PowerPoint's mark, and ignores a mark that is not a language code", () => {
    const p = `<a:p><a:r><a:rPr lang="pl-PL"/><a:t>dwa</a:t></a:r><a:r><a:rPr lang="?"/><a:t>two</a:t></a:r></a:p>`;
    expect(sample(p, "en-US").trim()).toBe("two");
  });
  it("a long passage in another language does not use up the sample", () => {
    const long = `<w:p>${run("dwa ".repeat(3000), "pl-PL")}</w:p>`;
    expect(sample(`${long}<w:p>${run("English at the end")}</w:p>`, "en-US")).toContain(
      "English at the end",
    );
  });
});

describe("words colored inside an Excel cell", () => {
  const XF = (font: number, fill: number) => `<xf fontId="${font}" fillId="${fill}"/>`;
  async function book(opts: { rPr: string; style?: number; table?: boolean; si?: string }) {
    const zip = new JSZip();
    const rel = (type: string, target: string, id = "r1") =>
      `<Relationships><Relationship Id="${id}" Type="http://x/${type}" Target="${target}"/></Relationships>`;
    zip.file(
      "xl/workbook.xml",
      '<workbook><sheets><sheet name="S" r:id="r1"/></sheets></workbook>',
    );
    zip.file("xl/_rels/workbook.xml.rels", rel("worksheet", "worksheets/sheet1.xml"));
    zip.file(
      "xl/sharedStrings.xml",
      `<sst><si>${opts.si ?? `<r><t>Plain </t></r><r><rPr>${opts.rPr}</rPr><t>colored</t></r>`}</si></sst>`,
    );
    zip.file(
      "xl/styles.xml",
      `<styleSheet><fonts><font><sz val="11"/></font><font><color rgb="FFFFFF66"/></font></fonts><fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3864"/></patternFill></fill><fill><gradientFill/></fill></fills><cellXfs>${XF(0, 0)}${XF(0, 1)}${XF(0, 2)}${XF(1, 0)}</cellXfs></styleSheet>`,
    );
    zip.file(
      "xl/worksheets/sheet1.xml",
      `<worksheet><sheetData><row r="1"><c r="A1" s="${opts.style ?? 0}" t="s"><v>0</v></c></row></sheetData></worksheet>`,
    );
    if (opts.table) {
      zip.file("xl/worksheets/_rels/sheet1.xml.rels", rel("table", "../tables/table1.xml"));
      zip.file(
        "xl/tables/table1.xml",
        '<table ref="A1:B2" name="T"><tableStyleInfo name="TableStyleMedium2"/></table>',
      );
    }
    return (await analyzeXlsx(await zip.generateAsync({ type: "nodebuffer" }))).contrast;
  }
  const PALE = '<color rgb="FFFFFF66"/><sz val="11"/>';

  it("fails pale words on the white grid, and names the cell", async () => {
    const c = await book({ rPr: PALE });
    expect(c.failing).toHaveLength(1);
    expect(c.failing[0]).toMatchObject({ foreground: "#FFFF66", background: "#FFFFFF" });
    expect(c.failing[0]!.places).toEqual([{ sheet: "S", cells: ["A1"], count: 1 }]);
  });
  it("judges the words against the cell's own fill", async () => {
    expect((await book({ rPr: PALE, style: 1 })).failing).toHaveLength(0);
  });
  it("makes no claim over a gradient, or in a styled table that paints behind the cell", async () => {
    expect((await book({ rPr: PALE, style: 2 })).failing).toHaveLength(0);
    expect((await book({ rPr: PALE, table: true })).failing).toHaveLength(0);
  });
  it("does not count the cell's own color twice", async () => {
    expect((await book({ rPr: PALE, style: 3 })).failing).toHaveLength(1);
  });
  it("holds large words to 3:1", async () => {
    const red = '<color rgb="FFFF0000"/>'; // 4:1 on white
    expect((await book({ rPr: `${red}<sz val="11"/>` })).failing).toHaveLength(1);
    expect((await book({ rPr: `${red}<sz val="18"/>` })).failing).toHaveLength(0);
  });
  it("ignores colored spaces, automatic color and the pronunciation guide", async () => {
    for (const si of [
      `<r><rPr>${PALE}</rPr><t>  </t></r><r><t>x</t></r>`,
      '<r><rPr><color auto="1"/></rPr><t>x</t></r>',
      `<t>x</t><rPh><r><rPr>${PALE}</rPr><t>y</t></r></rPh>`,
    ]) {
      expect((await book({ rPr: "", si })).failing, si).toHaveLength(0);
    }
  });
});

describe("PDF text that no tag leads to", () => {
  const pages = new Map([
    ["10 0 R", 1],
    ["11 0 R", 2],
  ]);
  const tree = (k: unknown, more: Record<string, unknown> = {}) =>
    collectAllTreeMcids(
      {
        "obj:1 0 R": { "/Type": "/Catalog", "/StructTreeRoot": "2 0 R" },
        "obj:2 0 R": { "/Type": "/StructTreeRoot", "/K": k },
        ...Object.fromEntries(Object.entries(more).map(([r, value]) => [`obj:${r}`, value])),
      },
      pages,
    );

  it("walks arrays in objects of their own, any depth, and a page set lower down", () => {
    const found = tree("3 0 R", {
      "3 0 R": { "/S": "/Document", "/Pg": "10 0 R", "/K": "4 0 R" },
      "4 0 R": [0, [1, "5 0 R"], { "/Type": "/MCR", "/Pg": "11 0 R", "/MCID": 7 }],
      "5 0 R": { "/S": "/P", "/K": 2 },
    });
    expect(found![1]!.sort()).toEqual([0, 1, 2]);
    expect(found![2]).toEqual([7]);

    let deep: unknown = 9;
    for (let i = 0; i < 1000; i++) deep = { "/S": "/Div", "/K": deep };
    expect(tree({ "/Pg": "10 0 R", "/K": deep })).toEqual({ 1: [9] });
  });
  it("survives a loop, and makes no claim when a page cannot be told", () => {
    expect(tree("3 0 R", { "3 0 R": { "/K": ["3 0 R"] } })).toEqual({});
    expect(tree({ "/S": "/P", "/K": 4 })).toBeNull();
  });

  it("the census keeps the numbers around each character", () => {
    const c = censusTextItems([
      { type: "beginMarkedContentProps", tag: "P", id: "p10R_mc4" },
      { str: "ab c" },
      { type: "beginMarkedContentProps", tag: "Span", id: "p10R_mc7" },
      { str: "de" },
      { type: "endMarkedContent" },
      { type: "endMarkedContent" },
      { str: "x" },
    ]);
    expect(c.charsByMcid).toEqual({ "4": 3, "4,7": 2 });
    expect([c.taggedVisibleChars, c.untaggedVisibleChars]).toEqual([5, 1]);
  });

  const judge = (
    inTree: Record<number, number[]> | null | undefined,
    onPage: Record<string, number>,
    untagged = 0,
  ) =>
    textOutsideTagTree(
      { hasStructTree: true, allTreeMcidsByPage: inTree },
      { taggedCharsByMcid: { 1: onPage }, untaggedVisibleChars: untagged },
    );

  it("fails from a fifth of the text, and from 200 characters", () => {
    expect(judge({ 1: [0] }, { "0": 800, "1": 200 })).toMatchObject({ share: 0.2, pages: [1] });
    expect(judge({ 1: [0] }, { "0": 801, "1": 199 })).toBeNull();
    expect(judge({ 1: [0] }, { "0": 100, "1": 199 })).toBeNull();
  });
  it("adds text with no mark at all, which cannot be reached either", () => {
    expect(judge({ 1: [0] }, { "0": 1600, "1": 200 }, 200)?.share).toBe(0.2);
  });
  it("a run inside a reachable run is reached; an unreadable number is not held against it", () => {
    expect(judge({ 1: [4] }, { "4,7": 900 })).toBeNull();
    expect(judge({}, { "?": 900 })).toBeNull();
  });
  it("makes no claim without the evidence", () => {
    expect(judge(null, { "1": 900 })).toBeNull();
    expect(judge(undefined, { "1": 900 })).toBeNull();
  });
});
