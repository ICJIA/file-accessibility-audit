/**
 * A file that could only be read in part has no grade (2027-01-01), at the
 * edges traps 376–385 do not reach. Until then the checks fed by the part
 * nobody read dropped out, and what was left could come to 100/A.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import JSZip from "jszip";
import { analyzeDocx } from "../services/docxService.js";
import { analyzeXlsx } from "../services/xlsxService.js";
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
      "DOCX_PARSE_FAILED",
    );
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
    await refuses(analyzeXlsx(await book("", listed)), "OFFICE_PARTLY_UNREADABLE");
  });

  it("still grades the plain sheet", async () => {
    await expect(analyzeXlsx(await book(""))).resolves.toBeTruthy();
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
    for (const same of ["word/document.xml", "/word/document.xml", "Word/Document.xml"])
      expect(check(same)).not.toThrow();
    expect(() => assertMainPart(null, "word/document.xml")).not.toThrow();
  });

  it("keeps the version an Office extension asks for, and drops one nobody knows", () => {
    const xml = (uri: string) =>
      `<r><mc:AlternateContent xmlns:q="${uri}"><mc:Choice Requires="q"><a/></mc:Choice><mc:Fallback><b/></mc:Fallback></mc:AlternateContent></r>`;
    const has = (uri: string) => JSON.stringify(parseXml(xml(uri))).includes('"Choice"');
    expect(has("http://schemas.microsoft.com/office/word/2010/wordprocessingShape")).toBe(true);
    expect(has("urn:orchard:extension")).toBe(false);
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
