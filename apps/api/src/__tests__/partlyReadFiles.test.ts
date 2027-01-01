/**
 * A file that could only be read in part has no grade (2027-01-01), at the
 * edges traps 376–385 do not reach. Until then the checks fed by the part
 * nobody read dropped out, and what was left could come to 100/A.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import JSZip from "jszip";
import { analyzeDocx } from "../services/docxService.js";
import { analyzeXlsx } from "../services/xlsxService.js";
import { analyzePptx } from "../services/pptxService.js";
import { mapAnalyzeError } from "../services/analyzeCore.js";
import { classifyAuditFailure } from "../services/auditFailure.js";
import { mapEntryError } from "../routes/bulk-from-inventory.js";
import { assertMainPart, parseXml, partFinder } from "@file-audit/analyzer/ooxml";

const W =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rels = (...list: [id: string, type: string, target: string][]) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list
    .map(
      ([id, type, target]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`,
    )
    .join("")}</Relationships>`;
const LOGO =
  '<w:p><w:r><w:drawing><wp:inline><wp:docPr id="1" name="Logo"/></wp:inline></w:drawing></w:r></w:p>';

async function zip(parts: Record<string, string>): Promise<Buffer> {
  const z = new JSZip();
  for (const [name, xml] of Object.entries(parts)) z.file(name, xml);
  return z.generateAsync({ type: "nodebuffer" });
}
const word = (body: string, parts: Record<string, string> = {}) =>
  zip({
    "word/document.xml": `<w:document ${W}><w:body><w:p><w:r><w:t>Minutes</w:t></w:r></w:p>${body}</w:body></w:document>`,
    ...parts,
  });
const refuses = (p: Promise<unknown>, code: string) =>
  expect(p).rejects.toMatchObject({ code, message: expect.stringMatching(/not graded/) });

describe("a Word part that cannot be read", () => {
  const SECT = '<w:sectPr><w:headerReference w:type="default" r:id="rId1"/></w:sectPr>';
  const RELS = "word/_rels/document.xml.rels";

  it("refuses a header that is listed and not there", async () => {
    await refuses(
      analyzeDocx(await word(SECT, { [RELS]: rels(["rId1", "header", "header1.xml"]) })),
      "OFFICE_PARTLY_UNREADABLE",
    );
  });

  it("refuses a header nothing lists", async () => {
    await refuses(analyzeDocx(await word(SECT)), "OFFICE_PARTLY_UNREADABLE");
  });

  it("does not need a first-page header that is switched off", async () => {
    const off = SECT.replace('"default"', '"first"');
    const buf = await word(off, { [RELS]: rels(["rId1", "header", "header1.xml"]) });
    await expect(analyzeDocx(buf)).resolves.toBeTruthy();
  });

  it("reads notes stored under another name", async () => {
    const r = await analyzeDocx(
      await word("", {
        [RELS]: rels(["rId1", "footnotes", "notes7.xml"]),
        "word/notes7.xml": `<w:footnotes ${W}><w:footnote>${LOGO}</w:footnote></w:footnotes>`,
      }),
    );
    expect(r.images).toMatchObject([{ location: "note" }]);
  });

  it("refuses a list of parts that was cut short, and text pulled in from another file", async () => {
    const cut = rels(["rId1", "header", "header1.xml"]).replace("</Relationships>", "");
    await refuses(analyzeDocx(await word("", { [RELS]: cut })), "OFFICE_PARTLY_UNREADABLE");
    await refuses(analyzeDocx(await word('<w:altChunk r:id="rId9"/>')), "OFFICE_PARTLY_UNREADABLE");
  });

  it("refuses an entry name that climbs out of its folder", async () => {
    // JSZip tidies names only on reading, so the stored name is the raw one.
    await refuses(
      analyzeDocx(await word("", { "zz/../word/document.xml": "<w:document/>" })),
      "OFFICE_PARTLY_UNREADABLE",
    );
  });

  it("refuses two entries that come down to one part", async () => {
    const buf = await word("", { "WORD/document.xml": "<w:document/>" });
    await refuses(analyzeDocx(buf), "OFFICE_PARTLY_UNREADABLE");
  });

  it("refuses a part whose two stored names disagree", async () => {
    // Same length, so only the name in front of the data changes.
    const buf = await word("", { "word/documenX.xml": "<w:document/>" });
    const at = buf.indexOf("word/documenX.xml");
    buf.write("word/document.xml", at, "latin1");
    await refuses(analyzeDocx(buf), "OFFICE_PARTLY_UNREADABLE");
  });

  it("refuses two parts whose names were swapped, and a part marked as a folder", async () => {
    const sly = { "word/documenX.xml": `<w:document ${W}><w:body/></w:document>` };
    const swapped = await word("", sly);
    const [a, b] = ["word/document.xml", "word/documenX.xml"].map((n) => swapped.indexOf(n));
    swapped.write("word/documenX.xml", a, "latin1");
    swapped.write("word/document.xml", b, "latin1");
    await refuses(analyzeDocx(swapped), "OFFICE_PARTLY_UNREADABLE");

    const folder = await word("", { "word/styles.xml": `<w:styles ${W}/>` });
    const record = folder.lastIndexOf("word/styles.xml") - 46;
    expect(folder.readUInt32LE(record)).toBe(0x02014b50);
    folder.writeUInt32LE(0x10, record + 38);
    await refuses(analyzeDocx(folder), "OFFICE_PARTLY_UNREADABLE");
  });

  it("reads a package with folders and an empty part in it", async () => {
    const z = await JSZip.loadAsync(await word(""));
    z.folder("word/media");
    z.file("word/empty.bin", "");
    await expect(analyzeDocx(await z.generateAsync({ type: "nodebuffer" }))).resolves.toBeTruthy();
  });

  it("reads a package whose media name is not valid UTF-8", async () => {
    const buf = await word("", { "word/media/cafXX.png": "x" });
    for (let at = buf.indexOf("cafXX"); at >= 0; at = buf.indexOf("cafXX", at)) {
      buf[at + 3] = 0xe9;
      buf[at + 4] = 0xe8;
    }
    await expect(analyzeDocx(buf)).resolves.toBeTruthy();
  });

  it("reads styles kept under another name, and refuses listed ones that are not there", async () => {
    const body = '<w:p><w:pPr><w:pStyle w:val="Big"/></w:pPr><w:r><w:t>Members</w:t></w:r></w:p>';
    const listed = { [RELS]: rels(["rId1", "styles", "look.xml"]) };
    const r = await analyzeDocx(
      await word(body, {
        ...listed,
        "word/look.xml": `<w:styles ${W}><w:style w:type="paragraph" w:styleId="Big"><w:name w:val="heading 1"/></w:style></w:styles>`,
      }),
    );
    expect(r.headings).toHaveLength(1);
    await refuses(analyzeDocx(await word(body, listed)), "OFFICE_PARTLY_UNREADABLE");
  });

  it("refuses settings or a theme that were cut short, and two parts for one job", async () => {
    for (const [name, xml] of [
      ["word/settings.xml", `<w:settings ${W}><w:evenAndOddHeaders/>`],
      ["word/theme/theme1.xml", "<a:theme><a:themeElements>"],
    ])
      await refuses(analyzeDocx(await word("", { [name!]: xml! })), "OFFICE_PARTLY_UNREADABLE");
    const two = {
      [RELS]: rels(["rId1", "styles", "a.xml"], ["rId2", "styles", "b.xml"]),
      "word/a.xml": `<w:styles ${W}/>`,
      "word/b.xml": `<w:styles ${W}/>`,
    };
    await refuses(analyzeDocx(await word("", two)), "OFFICE_PARTLY_UNREADABLE");
  });

  it("passes over a part whose kind only ends like styles", async () => {
    const odd = rels(["rId1", "styles", "styles.xml"]).replace(
      "<Relationship ",
      '<Relationship Id="rId0" Type="urn:orchard/styles" Target="other.xml"/><Relationship ',
    );
    await expect(
      analyzeDocx(await word("", { [RELS]: odd, "word/styles.xml": `<w:styles ${W}/>` })),
    ).resolves.toBeTruthy();
  });

  it("reads a header kept outside the word folder, and its own list of parts", async () => {
    for (const [target, stored] of [
      ["headers/h.xml", "word/headers/h.xml"],
      ["/h.xml", "h.xml"],
    ]) {
      const r = await analyzeDocx(
        await word(SECT, {
          [RELS]: rels(["rId1", "header", target!]),
          [stored!]: `<w:hdr ${W}>${LOGO}</w:hdr>`,
        }),
      );
      expect(r.images, target).toMatchObject([{ location: "header" }]);
    }
  });

  it("reads one part once, however many spellings the list has for it", async () => {
    const list = ["footnotes.xml", "Footnotes.xml", "FOOTNOTES.XML", "%66ootnotes.xml"];
    const r = await analyzeDocx(
      await word("", {
        [RELS]: rels(...list.map((t, i) => [`r${i}`, "footnotes", t] as [string, string, string])),
        "word/footnotes.xml": `<w:footnotes ${W}><w:footnote>${LOGO}</w:footnote></w:footnotes>`,
      }),
    );
    expect(r.images).toHaveLength(1);
  });

  it("refuses text from another file in a header, and a master document's parts", async () => {
    const buf = await word(SECT, {
      [RELS]: rels(["rId1", "header", "header1.xml"]),
      "word/header1.xml": `<w:hdr ${W}><w:altChunk r:id="a"/></w:hdr>`,
    });
    await refuses(analyzeDocx(buf), "OFFICE_PARTLY_UNREADABLE");
    await refuses(
      analyzeDocx(await word('<w:p><w:subDoc r:id="a"/></w:p>')),
      "OFFICE_PARTLY_UNREADABLE",
    );
  });

  it("gives up at once on a list of parts made of comments", async () => {
    const start = Date.now();
    await refuses(
      analyzeDocx(await word("", { [RELS]: "<!---->".repeat(4000) + "<x" })),
      "OFFICE_PARTLY_UNREADABLE",
    );
    expect(Date.now() - start).toBeLessThan(5000);
  });
});

describe("an Excel part that cannot be read", () => {
  const S = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"`;
  const book = (sheet: string, parts: Record<string, string> = {}) =>
    zip({
      "xl/workbook.xml": `<workbook ${S}><sheets><sheet name="Counts" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": rels(["rId1", "worksheet", "worksheets/sheet1.xml"]),
      "xl/worksheets/sheet1.xml": `<worksheet ${S}><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>${sheet}</worksheet>`,
      ...parts,
    });
  const RELS = "xl/worksheets/_rels/sheet1.xml.rels";

  it("refuses a drawing that is not there, and one nothing lists", async () => {
    const listed = { [RELS]: rels(["rId1", "drawing", "../drawings/drawing1.xml"]) };
    await refuses(
      analyzeXlsx(await book('<drawing r:id="rId1"/>', listed)),
      "OFFICE_PARTLY_UNREADABLE",
    );
    await refuses(analyzeXlsx(await book('<drawing r:id="rId1"/>')), "OFFICE_PARTLY_UNREADABLE");
  });

  it("refuses a table that is not there", async () => {
    const listed = { [RELS]: rels(["rId1", "table", "../tables/table1.xml"]) };
    const parts = '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>';
    await refuses(analyzeXlsx(await book(parts, listed)), "OFFICE_PARTLY_UNREADABLE");
    // Listed and not placed on the sheet: a leftover nobody sees.
    await expect(analyzeXlsx(await book("", listed))).resolves.toBeTruthy();
  });

  it("refuses a workbook whose text was cut short", async () => {
    await refuses(
      analyzeXlsx(await book("", { "xl/sharedStrings.xml": `<sst ${S}><si><t>Pears</t></si>` })),
      "OFFICE_PARTLY_UNREADABLE",
    );
  });

  it("refuses a workbook whose list of parts was cut short", async () => {
    const cut = rels(["rId1", "worksheet", "worksheets/sheet1.xml"]).replace(
      "</Relationships>",
      "",
    );
    await refuses(
      analyzeXlsx(await book("", { "xl/_rels/workbook.xml.rels": cut })),
      "OFFICE_PARTLY_UNREADABLE",
    );
  });

  it("refuses styles that were cut short, and finds a drawing by a longer way round", async () => {
    await refuses(
      analyzeXlsx(await book("", { "xl/styles.xml": `<styleSheet ${S}><fonts>` })),
      "OFFICE_PARTLY_UNREADABLE",
    );
    const far = { [RELS]: rels(["rId1", "drawing", "../../xl/drawings/drawing1.xml"]) };
    await expect(
      analyzeXlsx(
        await book('<drawing r:id="rId1"/>', { ...far, "xl/drawings/drawing1.xml": "<wsDr/>" }),
      ),
    ).resolves.toBeTruthy();
  });

  it("quotes a sheet's name without its control and direction characters", async () => {
    const buf = await book('<drawing r:id="rId1"/>');
    const z = await JSZip.loadAsync(buf);
    const xml = await z.file("xl/workbook.xml")!.async("string");
    z.file("xl/workbook.xml", xml.replace("Counts", "Co\u202Eunts\u0085" + "😀".repeat(80)));
    const err = await analyzeXlsx(await z.generateAsync({ type: "nodebuffer" })).catch((e) => e);
    expect(err.message).toContain("Co unts 😀");
    expect(err.message).not.toMatch(/[\u202E\u0085\uFFFD]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });

  it("still grades the plain sheet", async () => {
    await expect(analyzeXlsx(await book(""))).resolves.toBeTruthy();
  });
});

describe("a slide that cannot be read", () => {
  const P = `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}"`;
  const slide = (attrs = "") => `<p:sld ${P}${attrs}><p:cSld><p:spTree/></p:cSld></p:sld>`;
  const cut = (attrs = "") => slide(attrs).replace("</p:sld>", "");
  /** A deck that lists its first `listed` slides; the others are leftovers. */
  const deck = (slides: string[], listed = slides.length) =>
    zip({
      "ppt/presentation.xml": `<p:presentation ${P}><p:sldIdLst>${slides
        .slice(0, listed)
        .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`)
        .join("")}</p:sldIdLst></p:presentation>`,
      "ppt/_rels/presentation.xml.rels": rels(
        ...slides
          .slice(0, listed)
          .map((_, i): [string, string, string] => [
            `rId${i + 1}`,
            "slide",
            `slides/slide${i + 1}.xml`,
          ]),
      ),
      ...Object.fromEntries(slides.map((xml, i) => [`ppt/slides/slide${i + 1}.xml`, xml])),
    });

  it("refuses the deck and numbers the slides", async () => {
    await refuses(analyzePptx(await deck([slide(), cut()])), "OFFICE_PARTLY_UNREADABLE");
    await expect(
      analyzePptx(await deck([cut(), slide(), ...Array<string>(6).fill(cut())])),
    ).rejects.toThrow("Slides 1, 3, 4, 5, 6 and 2 more could not be read");
  });

  it("does not need a hidden slide, or one the deck no longer lists", async () => {
    const hidden = await analyzePptx(await deck([slide(), cut(' show="0"')]));
    expect(hidden.slides[1]).toMatchObject({ index: 2, hidden: true });
    expect(hidden.unparsedSlides ?? []).toEqual([]);
    const leftover = await analyzePptx(await deck([slide(), cut()], 1));
    expect(leftover.unparsedSlides ?? []).toEqual([]);
  });

  it("checks the hidden slides when the deck shows none, whatever is left over", async () => {
    const all = [slide(' show="0"'), slide(' show="false"')];
    for (const extra of [cut(), slide(), cut(' show="0"')]) {
      const a = await analyzePptx(await deck([...all, extra], 2));
      expect(a.allSlidesHidden).toBe(true);
      expect(a.slides.filter((s) => !s.hidden).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("refuses a deck of hidden slides that were all cut short, however they begin", async () => {
    for (const start of ["", "<!-- <p:sld> -->", '<?x <p:sld show="1"> ?>', "<!DOCTYPE p:sld>"])
      await expect(
        analyzePptx(await deck([start + cut(' show="0"'), start + cut(' show="0"')])),
      ).rejects.toThrow(/could be read|not graded/);
  });

  it("reads show from a slide whose first tag is oddly written", async () => {
    const odd = slide(` name='a > b' show="0"`);
    const a = await analyzePptx(await deck([odd, `<!-- x -->${slide(' show="0"')}`]));
    expect(a.allSlidesHidden).toBe(true);
    expect(a.slides.some((s) => s.hidden)).toBe(false);
  });

  it("is not told that a slide is hidden by a comment or another value", async () => {
    for (const sly of [
      `<!-- <p:sld show="0"> -->${cut()}`,
      cut(` name=' show="0"'`),
      `<p:x><p:sld show="0">${cut()}`,
      `<?x > <p:sld show="0"> ?>${cut()}`,
    ])
      await refuses(analyzePptx(await deck([slide(), sly])), "OFFICE_PARTLY_UNREADABLE");
  });
});

describe("the helpers", () => {
  it("finds a part whatever its letter case or escapes, and prefers the exact name", async () => {
    const z = new JSZip();
    z.file("xl/A.xml", "upper");
    z.file("xl/a.xml", "lower");
    z.file("xl/my file.xml", "space");
    const find = partFinder(z);
    expect(await find("xl/a.xml")!.async("string")).toBe("lower");
    expect(await find("/XL/My%20File.xml")!.async("string")).toBe("space");
    expect(find("xl/%zz.xml")).toBeNull();
  });

  it("refuses a package whose main part is another one", () => {
    const check = (target: string) => () =>
      assertMainPart(rels(["rId1", "officeDocument", target]), "word/document.xml");
    expect(check("word/document2.xml")).toThrow(/unusual place/);
    for (const same of ["word/document.xml", "/Word/Document.xml", "word/%64ocument.xml"])
      expect(check(same)).not.toThrow();
    expect(() => assertMainPart(null, "word/document.xml")).not.toThrow();
  });

  it("keeps the version an Office extension asks for, and drops one nobody knows", () => {
    const xml = (uri: string) =>
      `<r><mc:AlternateContent xmlns:q="${uri}"><mc:Choice Requires="q"><a/></mc:Choice><mc:Fallback><b/></mc:Fallback></mc:AlternateContent></r>`;
    const has = (uri: string) => JSON.stringify(parseXml(xml(uri))).includes('"Choice"');
    expect(has("http://schemas.microsoft.com/office/word/2010/wordprocessingShape")).toBe(true);
    expect(has("urn:orchard:extension")).toBe(false);
    expect(JSON.stringify(parseXml(xml("urn:x").replace(/ xmlns:q="[^"]*"/, "")))).not.toContain(
      '"Choice"',
    );
  });
});

describe("what the caller is told when one PDF reader fails", () => {
  const err = Object.assign(new Error("Part of this PDF could not be read"), {
    code: "PDF_PARTLY_UNREADABLE",
  });
  const map = (pdf: string) =>
    mapAnalyzeError(err, { originalname: "a.pdf", buffer: Buffer.from(pdf) }, false, {
      source: "upload",
    } as never);

  it("is a 422 that says so, recorded as unreadable", () => {
    const mapped = map("%PDF-1.7");
    expect(mapped.status).toBe(422);
    expect(mapped.body).toMatchObject({
      code: "FILE_UNREADABLE",
      error: expect.stringMatching(/not graded/),
    });
    expect(classifyAuditFailure(err)).toBe("unreadable");
    expect(mapEntryError(err)).toMatch(/not graded/);
  });
});

describe("what the caller is told when an Office part cannot be read", () => {
  it("names the sheet, even one called Passwords", () => {
    const err = Object.assign(new Error('Part of the sheet "password list" could not be read'), {
      code: "OFFICE_PARTLY_UNREADABLE",
    });
    const mapped = mapAnalyzeError(
      err,
      { originalname: "a.xlsx", buffer: Buffer.from("PK") },
      false,
      { source: "upload" } as never,
    );
    expect(mapped.status).toBe(422);
    expect(mapped.body).toMatchObject({
      code: "FILE_UNREADABLE",
      details: expect.stringMatching(/password list/),
    });
    expect(classifyAuditFailure(err)).toBe("unreadable");
    expect(mapEntryError(err)).toMatch(/not graded/);
  });
});

describe("a reply from the analysis process that is not one", () => {
  afterEach(() => {
    vi.doUnmock("node:child_process");
    vi.resetModules();
  });
  it("fails that audit and nothing else", async () => {
    const { EventEmitter } = await import("node:events");
    vi.resetModules();
    vi.doMock("node:child_process", async (original) => ({
      ...(await original<typeof import("node:child_process")>()),
      spawn: () => {
        const child = Object.assign(new EventEmitter(), {
          pid: undefined,
          connected: true,
          kill: () => true,
          disconnect: () => {},
          unref: () => {},
          send: (_: unknown, ...rest: unknown[]) => {
            (rest.at(-1) as (() => void) | undefined)?.call?.(null);
            queueMicrotask(() => child.emit("message", null));
            return true;
          },
          stdout: new EventEmitter(),
          stderr: new EventEmitter(),
          stdin: Object.assign(new EventEmitter(), { end: () => {}, write: () => true }),
        });
        queueMicrotask(() => child.emit("message", null));
        return child;
      },
    }));
    const runner = (await import("@file-audit/analyzer/ooxmlRunner")) as Record<string, any>;
    const run = Object.values(runner).find(
      (v) => typeof v === "function" && /^run|^analyze/.test(v.name),
    );
    await expect(run("docx", await word(""))).rejects.toThrow(/unusable reply/);
  });
});
