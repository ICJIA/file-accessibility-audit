/**
 * Tests for the DOCX (OOXML / WordprocessingML) accessibility extractor.
 * Buffers are assembled by the minimalDocx helper — real, unzippable .docx
 * packages — so the extractor is exercised end to end (unzip + XML parse),
 * not against a mock.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  buildDocx,
  styledParagraph,
  paragraph,
  inlineImage,
  textBox,
  emptyShape,
  chartDrawing,
  table,
  hyperlink,
  hyperlinkRels,
  listItem,
  DOCX_NS,
} from "./helpers/minimalDocx.js";
import JSZip from "jszip";
import { analyzeDocx, readCapped, DocxParseError } from "../services/docxService.js";
import { scoreDocx } from "../services/scorer.js";

describe("docx metadata", () => {
  it("extracts title, creator, language, and page count", async () => {
    const buf = await buildDocx();
    const r = await analyzeDocx(buf);
    expect(r.metadata.title).toBe("Quarterly Report");
    expect(r.metadata.creator).toBe("Jane Author");
    expect(r.metadata.language).toBe("en-US");
    expect(r.metadata.pageCount).toBe(3);
  });

  it("reports a missing title as null", async () => {
    const buf = await buildDocx({
      coreXml:
        `<?xml version="1.0"?><cp:coreProperties ` +
        `xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
        `xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>A</dc:creator></cp:coreProperties>`,
    });
    const r = await analyzeDocx(buf);
    expect(r.metadata.title).toBeNull();
  });

  it("reports a missing language as null when no lang is declared anywhere", async () => {
    const buf = await buildDocx({
      stylesXml:
        `<?xml version="1.0"?><w:styles ` +
        `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
        `<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
    });
    const r = await analyzeDocx(buf);
    expect(r.metadata.language).toBeNull();
  });

  it("falls back to dc:language from core.xml when styles declare none", async () => {
    const buf = await buildDocx({
      stylesXml:
        `<?xml version="1.0"?><w:styles ` +
        `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
        `<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
      coreXml:
        `<?xml version="1.0"?><cp:coreProperties ` +
        `xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
        `xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:language>fr-FR</dc:language></cp:coreProperties>`,
    });
    const r = await analyzeDocx(buf);
    expect(r.metadata.language).toBe("fr-FR");
  });
});

describe("docx headings", () => {
  it("extracts heading levels and text in document order", async () => {
    const buf = await buildDocx({
      body:
        styledParagraph("Heading1", "Introduction") +
        paragraph("Some body text.") +
        styledParagraph("Heading2", "Background") +
        styledParagraph("Heading2", "Scope"),
    });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([
      { level: 1, text: "Introduction" },
      { level: 2, text: "Background" },
      { level: 2, text: "Scope" },
    ]);
  });

  it("returns an empty heading array for a document with no headings", async () => {
    const buf = await buildDocx({ body: paragraph("Just a paragraph.") });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([]);
  });

  it("flags bold, large, styleless paragraphs as fake-heading candidates", async () => {
    const buf = await buildDocx({
      body:
        paragraph("Executive Summary", { bold: true, sizeHalfPt: 32 }) +
        paragraph("Ordinary sentence that is not a heading."),
    });
    const r = await analyzeDocx(buf);
    expect(r.fakeHeadings.map((f) => f.text)).toEqual(["Executive Summary"]);
  });

  it("does not flag real styled headings as fake headings", async () => {
    const buf = await buildDocx({
      body: styledParagraph("Heading1", "Real Heading"),
    });
    const r = await analyzeDocx(buf);
    expect(r.fakeHeadings).toEqual([]);
  });
});

describe("docx images", () => {
  it("extracts alt text from a described image", async () => {
    const buf = await buildDocx({
      body: inlineImage({ descr: "Bar chart of quarterly sales" }),
    });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([
      { altText: "Bar chart of quarterly sales", decorative: false, titleOnly: false },
    ]);
  });

  it("reports a missing alt text as null", async () => {
    const buf = await buildDocx({ body: inlineImage({}) });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([{ altText: null, decorative: false, titleOnly: false }]);
  });

  it("marks decorative images", async () => {
    const buf = await buildDocx({ body: inlineImage({ decorative: true }) });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([{ altText: null, decorative: true, titleOnly: false }]);
  });

  it("does not count a text box (text-bearing shape) as an image", async () => {
    const buf = await buildDocx({ body: textBox("Justice reinvestment works.") });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([]);
  });

  // One rule in every format since 2026-11-12 (ooxml.ts
  // TEXTLESS_SHAPE_NEEDS_ALT, on by owner decision): a plain shape with no
  // text needs alt text or the decorative mark, as it always has in Word.
  it("still counts a shape with no text content as an image needing alt", async () => {
    const buf = await buildDocx({ body: emptyShape() });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([
      { altText: null, decorative: false, titleOnly: false, drawnShape: true },
    ]);
  });

  it("counts a textless shape filled with a picture as an image needing alt", async () => {
    const buf = await buildDocx({
      body: emptyShape().replace(
        "<wps:spPr/>",
        '<wps:spPr><a:blipFill><a:blip r:embed="rId9"/></a:blipFill></wps:spPr>',
      ),
    });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([{ altText: null, decorative: false, titleOnly: false }]);
  });

  it("counts a chart as an image needing alt", async () => {
    const buf = await buildDocx({ body: chartDrawing() });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([{ altText: null, decorative: false, titleOnly: false }]);
  });
});

describe("docx custom heading styles (outlineLvl / basedOn)", () => {
  const CUSTOM_STYLES =
    `<?xml version="1.0"?><w:styles ${DOCX_NS}>` +
    `<w:docDefaults><w:rPrDefault><w:rPr><w:lang w:val="en-US"/></w:rPr></w:rPrDefault></w:docDefaults>` +
    `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style>` +
    `<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style>` +
    `<w:style w:type="paragraph" w:styleId="ChapterTitle"><w:name w:val="Chapter Title"/><w:basedOn w:val="Heading1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style>` +
    `<w:style w:type="paragraph" w:styleId="SectionHead"><w:name w:val="Section Head"/><w:basedOn w:val="Heading2"/></w:style>` +
    `</w:styles>`;

  it("detects a custom style with its own outlineLvl as a real heading", async () => {
    const buf = await buildDocx({
      stylesXml: CUSTOM_STYLES,
      body: styledParagraph("ChapterTitle", "Chapter 1: Overview"),
    });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([{ level: 1, text: "Chapter 1: Overview" }]);
    expect(r.fakeHeadings).toEqual([]);
  });

  it("resolves the heading level through the basedOn chain", async () => {
    const buf = await buildDocx({
      stylesXml: CUSTOM_STYLES,
      body: styledParagraph("SectionHead", "Methodology"),
    });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([{ level: 2, text: "Methodology" }]);
  });

  it("honors a direct paragraph-level outlineLvl", async () => {
    const buf = await buildDocx({
      body: `<w:p><w:pPr><w:outlineLvl w:val="1"/></w:pPr><w:r><w:t>Inline outline</w:t></w:r></w:p>`,
    });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([{ level: 2, text: "Inline outline" }]);
  });

  it("does not push empty Heading-styled paragraphs as headings, but counts them", async () => {
    const buf = await buildDocx({
      body: styledParagraph("Heading1", "") + styledParagraph("Heading1", "Real"),
    });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([{ level: 1, text: "Real" }]);
    expect(r.emptyHeadingCount).toBe(1);
  });

  // A heading whose content is a picture — an agency masthead or banner — has
  // no <w:t> of its own. Until 2026-08-31 it counted as neither a heading nor
  // an empty one, so a document built that way reported "No headings were
  // found" and its outline read as starting a level down.
  const pictureHeading = (level: number, id: number, descr?: string) =>
    `<w:p><w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="381000"/><wp:docPr id="${id}" name="Picture ${id}"${
      descr === undefined ? "" : ` descr="${descr}"`
    }/></wp:inline></w:drawing></w:r></w:p>`;

  it("treats a DESCRIBED picture heading as a heading, using its alt text", async () => {
    // A screen reader announces the alt text when it lands there, so the alt
    // text is what that heading says.
    const buf = await buildDocx({
      body:
        pictureHeading(1, 1, "County Health Bulletin") + styledParagraph("Heading2", "Enrollment"),
    });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([
      { level: 1, text: "County Health Bulletin" },
      { level: 2, text: "Enrollment" },
    ]);
    expect(r.emptyHeadingCount).toBe(0);
  });

  it("leaves an UNDESCRIBED picture heading to the alt-text check — never counted as a blank line", async () => {
    // It is silent to a screen reader, but the alt-text category already owns
    // that defect; counting it here too would charge the same fault twice, and
    // calling it "a heading style on a blank line" would be false.
    const buf = await buildDocx({
      body: pictureHeading(1, 1) + styledParagraph("Heading2", "Enrollment"),
    });
    const r = await analyzeDocx(buf);
    expect(r.headings).toEqual([{ level: 2, text: "Enrollment" }]);
    expect(r.emptyHeadingCount).toBe(0);
  });

  it("ignores a picture marked decorative, which carries no announceable name", async () => {
    const decorative = `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="381000"/><wp:docPr id="9" name="Picture 9" descr="Divider"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></wp:docPr></wp:inline></w:drawing></w:r></w:p>`;
    const r = await analyzeDocx(
      await buildDocx({ body: decorative + styledParagraph("Heading2", "Enrollment") }),
    );
    expect(r.headings).toEqual([{ level: 2, text: "Enrollment" }]);
  });
});

describe("docx AlternateContent (text boxes serialize Choice + Fallback)", () => {
  it("counts text-box content once, not per branch — and never as a fake heading (2026-09-02)", async () => {
    // A real Heading-styled paragraph inside the box proves the de-dup (it
    // must be ONE heading, not one per branch); the bold 18-pt pull quote
    // beside it is text-box content, which the fake-heading rule no longer
    // judges at all.
    const inner =
      `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Sidebar heading</w:t></w:r></w:p>` +
      `<w:p><w:r><w:rPr><w:b/><w:sz w:val="36"/></w:rPr><w:t>Big Pull Quote</w:t></w:r></w:p>`;
    const body =
      `<w:p><w:r><mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">` +
      `<mc:Choice Requires="wps"><w:drawing><wp:anchor><wp:docPr id="7" name="TB"/>` +
      `<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">` +
      `<wps:wsp xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">` +
      `<wps:txbx><w:txbxContent>${inner}</w:txbxContent></wps:txbx></wps:wsp>` +
      `</a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice>` +
      `<mc:Fallback><w:pict><w:txbxContent>${inner}</w:txbxContent></w:pict></mc:Fallback>` +
      `</mc:AlternateContent></w:r></w:p>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.headings.filter((h) => h.text === "Sidebar heading")).toHaveLength(1);
    expect(r.fakeHeadings).toEqual([]);
  });
});

describe("docx lists — style numbering, numId=0, numbered headings", () => {
  const LIST_STYLES =
    `<?xml version="1.0"?><w:styles ${DOCX_NS}>` +
    `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>` +
    `<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/>` +
    `<w:pPr><w:numPr><w:numId w:val="2"/></w:numPr></w:pPr></w:style>` +
    `</w:styles>`;

  it("counts style-level numbering (built-in List Bullet) as real list items", async () => {
    const buf = await buildDocx({
      stylesXml: LIST_STYLES,
      body:
        styledParagraph("ListBullet", "First point") +
        styledParagraph("ListBullet", "Second point"),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.realListItems).toBe(2);
    expect(r.lists.manualBulletParagraphs).toBe(0);
  });

  it("does not count numId=0 (numbering removed) as a real list item", async () => {
    const buf = await buildDocx({
      body: `<w:p><w:pPr><w:numPr><w:numId w:val="0"/></w:numPr></w:pPr><w:r><w:t>plain</w:t></w:r></w:p>`,
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.realListItems).toBe(0);
  });

  it("does not count numbered HEADINGS as manual bullets", async () => {
    const buf = await buildDocx({
      stylesXml: LIST_STYLES,
      body: styledParagraph("Heading1", "1. Introduction"),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.manualBulletParagraphs).toBe(0);
  });
});

describe("docx table header semantics", () => {
  it("honors w:tblHeader w:val=0 (explicitly OFF) as no header row", async () => {
    const body =
      `<w:tbl><w:tblPr><w:tblStyle w:val="Grid"/></w:tblPr><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:trPr><w:tblHeader w:val="0"/></w:trPr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.tables[0].hasHeaderRow).toBe(false);
  });

  // 2026-10-05: Table Design → Header Row is how Microsoft tells authors to
  // mark a header row (support.microsoft.com "Make your Word documents
  // accessible"); the Accessibility Checker accepts it ("the header box
  // selected"), and Word 365 tags that row <TH> when saving to tagged PDF.
  // It is stored as w:tblLook firstRow — explicit attribute, or bit 0x0020 of
  // the legacy hex w:val Word 2007 wrote. Repeat Header Rows (w:tblHeader) is
  // the older route and still counts.
  const tbl = (tblPr: string, firstRowTrPr = "") =>
    `<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single"/></w:tblBorders>${tblPr}</w:tblPr><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
    `<w:tr>${firstRowTrPr}<w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr>` +
    `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>`;
  const headerOf = async (body: string) =>
    (await analyzeDocx(await buildDocx({ body }))).tables[0].hasHeaderRow;

  it("Table Design → Header Row (tblLook firstRow='1') marks the header row", async () => {
    expect(
      await headerOf(
        tbl(
          '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>',
        ),
      ),
    ).toBe(true);
  });

  it("the legacy hex form counts too — bit 0x0020 of w:val is firstRow", async () => {
    expect(await headerOf(tbl('<w:tblLook w:val="04A0"/>'))).toBe(true);
    expect(await headerOf(tbl('<w:tblLook w:val="0480"/>'))).toBe(false);
  });

  it("an explicit firstRow attribute wins over the hex value", async () => {
    expect(await headerOf(tbl('<w:tblLook w:val="04A0" w:firstRow="0"/>'))).toBe(false);
    expect(await headerOf(tbl('<w:tblLook w:val="0480" w:firstRow="true"/>'))).toBe(true);
  });

  it("Header Row unticked and no Repeat Header Rows is no header row", async () => {
    expect(await headerOf(tbl('<w:tblLook w:val="0480" w:firstRow="0"/>'))).toBe(false);
    expect(await headerOf(tbl(""))).toBe(false);
  });

  it("Repeat Header Rows alone still marks the header row", async () => {
    expect(
      await headerOf(tbl('<w:tblLook w:firstRow="0"/>', "<w:trPr><w:tblHeader/></w:trPr>")),
    ).toBe(true);
  });

  it("the Header Row box does NOT make a bare grid a data table — it is on by default", async () => {
    // Every table Word inserts carries tblLook 04A0, so the box says nothing
    // about whether a borderless, unstyled grid is data or layout.
    const bare =
      `<w:tbl><w:tblPr><w:tblLook w:val="04A0" w:firstRow="1"/></w:tblPr><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>`;
    const r = await analyzeDocx(await buildDocx({ body: bare }));
    expect(r.tables[0].looksLikeLayout).toBe(true);
  });

  it("only a FIRST-row tblHeader counts (Word ignores non-top header rows)", async () => {
    const body =
      `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr>` +
      `<w:tr><w:trPr><w:tblHeader/></w:trPr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.tables[0].hasHeaderRow).toBe(false);
  });

  it("flags style-less, border-less, shading-less tables as layout-like", async () => {
    const layout =
      `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>`;
    const styled =
      `<w:tbl><w:tblPr><w:tblStyle w:val="GridTable"/></w:tblPr><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr>` +
      `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({ body: layout + styled });
    const r = await analyzeDocx(buf);
    expect(r.tables[0].looksLikeLayout).toBe(true);
    expect(r.tables[1].looksLikeLayout).toBe(false);
  });

  // 2026-10-05: content pasted from a web page, Outlook or Teams carries
  // `<w:shd w:val="clear" w:color="auto" w:fill="auto"/>` on every run and
  // cell — the explicit statement of NO shading. Counting the element as
  // "shading" turned borderless layout grids into data tables, which are
  // scored and accused of 1.3.1 when no header row is marked.
  it("a no-fill shading element (w:fill='auto') is not shading — a pasted layout grid stays layout-like", async () => {
    const noFill = '<w:shd w:val="clear" w:color="auto" w:fill="auto"/>';
    const cell = `<w:tc><w:tcPr>${noFill}</w:tcPr><w:p><w:r><w:rPr>${noFill}</w:rPr><w:t>x</w:t></w:r></w:p></w:tc>`;
    const pasted =
      `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr>${cell}${cell}</w:tr><w:tr>${cell}${cell}</w:tr></w:tbl>`;
    const r = await analyzeDocx(await buildDocx({ body: pasted }));
    expect(r.tables[0].looksLikeLayout).toBe(true);
  });

  // 2026-10-06 (table traps 186–190, written before this fix): what a
  // table DRAWS, not which markup it carries, decides layout vs data.
  // Explicit "no border" marks (nil/none) draw nothing; a named style that
  // draws nothing is no style; borders on the table's own CELLS are borders.
  describe("drawn, not merely marked up — borders and table styles", () => {
    const SIDES = ["top", "left", "bottom", "right", "insideH", "insideV"];
    const grid = (tblPr: string, tcPr = "") => {
      const cell = `<w:tc>${tcPr ? `<w:tcPr>${tcPr}</w:tcPr>` : ""}<w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc>`;
      return `<w:tbl><w:tblPr>${tblPr}</w:tblPr><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid><w:tr>${cell}${cell}</w:tr><w:tr>${cell}${cell}</w:tr></w:tbl>`;
    };
    const styles = (defs: string) =>
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${DOCX_NS}>` +
      `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblCellMar><w:left w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>` +
      `${defs}</w:styles>`;
    const tblBorders = (val: string) =>
      `<w:tblBorders>${SIDES.map((x) => `<w:${x} w:val="${val}" w:sz="4" w:space="0" w:color="auto"/>`).join("")}</w:tblBorders>`;
    const layoutOf = async (body: string, stylesXml?: string) =>
      (await analyzeDocx(await buildDocx({ body, ...(stylesXml ? { stylesXml } : {}) }))).tables[0]!
        .looksLikeLayout;

    it.each(["nil", "none"])(
      'table borders that are all w:val="%s" draw nothing — layout',
      async (val) => {
        expect(await layoutOf(grid(tblBorders(val)))).toBe(true);
      },
    );

    it("a single visible table border makes it drawn — data", async () => {
      const mixed = `<w:tblBorders>${SIDES.map((x, i) => `<w:${x} w:val="${i === 2 ? "single" : "nil"}" w:sz="4"/>`).join("")}</w:tblBorders>`;
      expect(await layoutOf(grid(mixed))).toBe(false);
    });

    it("visible borders on the table's own cells make it drawn — data", async () => {
      const tcBorders = `<w:tcBorders>${["top", "left", "bottom", "right"].map((x) => `<w:${x} w:val="single" w:sz="4"/>`).join("")}</w:tcBorders>`;
      expect(await layoutOf(grid("", tcBorders))).toBe(false);
    });

    it("cell borders that are all switched off draw nothing — layout", async () => {
      const off = `<w:tcBorders>${["top", "left", "bottom", "right"].map((x) => `<w:${x} w:val="nil"/>`).join("")}</w:tcBorders>`;
      expect(await layoutOf(grid("", off))).toBe(true);
    });

    it("a named style that draws nothing (based on Normal Table) is no style — layout", async () => {
      const a = `<w:style w:type="table" w:styleId="a"><w:name w:val="a"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblStyleRowBandSize w:val="1"/></w:tblPr></w:style>`;
      expect(await layoutOf(grid('<w:tblStyle w:val="a"/>'), styles(a))).toBe(true);
      expect(await layoutOf(grid('<w:tblStyle w:val="TableNormal"/>'), styles(""))).toBe(true);
    });

    it("a style that draws borders — directly, through basedOn, or in a conditional format — is drawn", async () => {
      const gridStyle = `<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr>${tblBorders("single")}</w:tblPr></w:style>`;
      const child = `<w:style w:type="table" w:styleId="Child"><w:name w:val="Child"/><w:basedOn w:val="TableGrid"/></w:style>`;
      const banded = `<w:style w:type="table" w:styleId="Banded"><w:name w:val="Banded"/><w:basedOn w:val="TableNormal"/><w:tblStylePr w:type="firstRow"><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="1F3864"/></w:tcPr></w:tblStylePr></w:style>`;
      const all = styles(gridStyle + child + banded);
      expect(await layoutOf(grid('<w:tblStyle w:val="TableGrid"/>'), all)).toBe(false);
      expect(await layoutOf(grid('<w:tblStyle w:val="Child"/>'), all)).toBe(false);
      expect(await layoutOf(grid('<w:tblStyle w:val="Banded"/>'), all)).toBe(false);
    });

    it("a style the styles part does not define is treated as drawn — nothing to prove otherwise", async () => {
      expect(await layoutOf(grid('<w:tblStyle w:val="Missing"/>'), styles(""))).toBe(false);
    });
  });

  it("a real cell fill still marks the table as a styled data table", async () => {
    const fill = '<w:shd w:val="clear" w:color="auto" w:fill="D9E2F3"/>';
    const cell = `<w:tc><w:tcPr>${fill}</w:tcPr><w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc>`;
    const shaded =
      `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr>${cell}${cell}</w:tr><w:tr>${cell}${cell}</w:tr></w:tbl>`;
    const r = await analyzeDocx(await buildDocx({ body: shaded }));
    expect(r.tables[0].looksLikeLayout).toBe(false);
  });
});

describe("docx field-code hyperlinks", () => {
  it("reads fldSimple HYPERLINK fields", async () => {
    const body =
      `<w:p><w:fldSimple w:instr=' HYPERLINK "https://example.gov/statute" '>` +
      `<w:r><w:t>Statute text</w:t></w:r></w:fldSimple></w:p>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.links).toMatchObject([{ text: "Statute text", url: "https://example.gov/statute" }]);
  });

  it("reads complex instrText HYPERLINK fields (begin/separate/end)", async () => {
    const body =
      `<w:p>` +
      `<w:r><w:fldChar w:fldCharType="begin"/></w:r>` +
      `<w:r><w:instrText xml:space="preserve"> HYPERLINK "https://example.gov/form" </w:instrText></w:r>` +
      `<w:r><w:fldChar w:fldCharType="separate"/></w:r>` +
      `<w:r><w:t>Apply online</w:t></w:r>` +
      `<w:r><w:fldChar w:fldCharType="end"/></w:r>` +
      `</w:p>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.links).toMatchObject([{ text: "Apply online", url: "https://example.gov/form" }]);
  });
});

describe("docx legacy VML images", () => {
  it("counts a w:pict v:imagedata image with its v:shape alt", async () => {
    const body =
      `<w:p><w:r><w:pict><v:shape xmlns:v="urn:schemas-microsoft-com:vml" alt="Old letterhead logo">` +
      `<v:imagedata r:id="rId9"/></v:shape></w:pict></w:r></w:p>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.images).toMatchObject([
      { altText: "Old letterhead logo", decorative: false, titleOnly: false },
    ]);
  });
});

// Header and footer parts are audited when a section references them
// (2026-11-12) — wired the way Word writes them: a relationship plus a
// w:headerReference / w:footerReference in the section properties.
const STORY_RELS =
  `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rIdH1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>` +
  `<Relationship Id="rIdF1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>` +
  `</Relationships>`;
/** Both parts the relationships name: a package missing one is refused. */
const EMPTY_FOOTER = {
  "word/footer1.xml": `<?xml version="1.0"?><w:ftr ${DOCX_NS}><w:p/></w:ftr>`,
};
const STORY_SECT =
  '<w:sectPr><w:headerReference w:type="default" r:id="rIdH1"/>' +
  '<w:footerReference w:type="default" r:id="rIdF1"/></w:sectPr>';

describe("docx headers/footers/footnotes coverage", () => {
  it("audits images in header parts", async () => {
    const buf = await buildDocx({
      body: paragraph("Body text") + STORY_SECT,
      documentRels: STORY_RELS,
      extra: {
        ...EMPTY_FOOTER,
        "word/header1.xml": `<?xml version="1.0"?><w:hdr ${DOCX_NS}>${inlineImage({})}</w:hdr>`,
      },
    });
    const r = await analyzeDocx(buf);
    expect(r.images).toHaveLength(1);
    expect(r.images[0].altText).toBe(null);
  });

  it("audits hyperlinks in footnotes with the footnote part's own rels", async () => {
    const buf = await buildDocx({
      body: paragraph("Body text"),
      extra: {
        "word/footnotes.xml":
          `<?xml version="1.0"?><w:footnotes ${DOCX_NS}>` +
          `<w:footnote w:id="1"><w:p>${hyperlink("rIdF1", "click here")}</w:p></w:footnote>` +
          `</w:footnotes>`,
        "word/_rels/footnotes.xml.rels":
          `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rIdF1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.gov/cite" TargetMode="External"/>` +
          `</Relationships>`,
      },
    });
    const r = await analyzeDocx(buf);
    expect(r.links).toMatchObject([{ text: "click here", url: "https://example.gov/cite" }]);
  });
});

// A letterhead logo is the commonest image in an agency document, and it
// lives in the header (2026-10-05). It stays scored — an undescribed logo is
// still an undescribed image (user decision) — but the report now says where
// it is and how to clear it: mark a purely decorative logo decorative.
describe("docx header and footer images are located and explained", () => {
  const withParts = (header: string, footer = "") =>
    buildDocx({
      body:
        paragraph("Body text") + inlineImage({ descr: "Chart of arrests by year" }) + STORY_SECT,
      documentRels: STORY_RELS,
      extra: {
        ...EMPTY_FOOTER,
        "word/header1.xml": `<?xml version="1.0"?><w:hdr ${DOCX_NS}>${header}</w:hdr>`,
        ...(footer
          ? { "word/footer1.xml": `<?xml version="1.0"?><w:ftr ${DOCX_NS}>${footer}</w:ftr>` }
          : {}),
      },
    });

  it("records where each image lives — body images carry no location", async () => {
    const r = await analyzeDocx(await withParts(inlineImage({}), inlineImage({})));
    // Body first; the auxiliary parts are walked in part-name order.
    expect(r.images.map((i) => i.location ?? "body")).toEqual(["body", "footer", "header"]);
  });

  it("names undescribed header/footer images and says how to clear a decorative logo", async () => {
    const result = scoreDocx(await analyzeDocx(await withParts(inlineImage({}))));
    const alt = result.categories.find((c) => c.id === "alt_text")!;
    expect(alt.score).toBe(50); // still scored: 1 of 2 described
    const text = alt.findings.join(" ");
    expect(text).toMatch(/1 of them is in a page header or footer/);
    expect(text).toMatch(/Mark as decorative/);
  });

  it("says nothing about headers when the undescribed image is in the body", async () => {
    const buf = await buildDocx({
      body: paragraph("Body text") + inlineImage({}) + STORY_SECT,
      documentRels: STORY_RELS,
      extra: {
        ...EMPTY_FOOTER,
        "word/header1.xml": `<?xml version="1.0"?><w:hdr ${DOCX_NS}>${inlineImage({ descr: "Agency seal" })}</w:hdr>`,
      },
    });
    const alt = scoreDocx(await analyzeDocx(buf)).categories.find((c) => c.id === "alt_text")!;
    expect(alt.findings.join(" ")).not.toMatch(/header or footer/);
  });

  it("a header logo marked decorative stops counting", async () => {
    const result = scoreDocx(await analyzeDocx(await withParts(inlineImage({ decorative: true }))));
    const alt = result.categories.find((c) => c.id === "alt_text")!;
    expect(alt.score).toBe(100);
  });
});

describe("docx per-part parse state", () => {
  it("reports an unparseable styles part", async () => {
    const buf = await buildDocx({ body: paragraph("x"), stylesXml: "<w:styles broken" });
    const r = await analyzeDocx(buf);
    expect(r.parse.stylesState).toBe("unparseable");
    expect(r.parse.documentOk).toBe(true);
  });

  // Refused, not graded, since 2026-11-12: a body nobody read has no score.
  it("refuses an unparseable document body", async () => {
    const buf = await buildDocx({
      body: paragraph("x"),
      extra: { "word/document.xml": "this is not xml at all <" },
    });
    await expect(analyzeDocx(buf)).rejects.toMatchObject({ code: "DOCX_PARSE_FAILED" });
  });

  it("distinguishes an absent core part from an unparseable one", async () => {
    const absent = await buildDocx({ body: paragraph("x"), omitCore: true });
    const rAbsent = await analyzeDocx(absent);
    expect(rAbsent.parse.coreState).toBe("absent");

    const broken = await buildDocx({ body: paragraph("x"), coreXml: "<cp:core broken" });
    const rBroken = await analyzeDocx(broken);
    expect(rBroken.parse.coreState).toBe("unparseable");
  });
});

describe("docx tables", () => {
  it("detects a header row, dimensions, and no nesting", async () => {
    const buf = await buildDocx({
      body: table({ rows: 3, cols: 2, headerRow: true }),
    });
    const r = await analyzeDocx(buf);
    expect(r.tables).toMatchObject([
      {
        hasHeaderRow: true,
        rowCount: 3,
        colCount: 2,
        hasNestedTable: false,
        looksLikeLayout: false,
        mergedCellCount: 0,
      },
    ]);
  });

  it("flags a table with no header row", async () => {
    const buf = await buildDocx({ body: table({ rows: 2, cols: 2 }) });
    const r = await analyzeDocx(buf);
    expect(r.tables[0].hasHeaderRow).toBe(false);
  });

  // Nested tables are judged in their own right since 2026-11-12 (see
  // officeReview.test.ts): each table once, on its own rows and cells.
  it("lists a nested table after its host, each counted once, and flags the nesting", async () => {
    const buf = await buildDocx({
      body: table({ rows: 2, cols: 2, nested: true }),
    });
    const r = await analyzeDocx(buf);
    expect(r.tables).toHaveLength(2);
    expect(r.tables[0]).toMatchObject({ hasNestedTable: true, rowCount: 2, colCount: 2 });
    expect(r.tables[1]).toMatchObject({ hasNestedTable: false, rowCount: 1, colCount: 2 });
  });
});

describe("docx links", () => {
  it("extracts link text and resolves the target via relationships", async () => {
    const buf = await buildDocx({
      body: hyperlink("rId7", "Annual accessibility report"),
      documentRels: hyperlinkRels([{ id: "rId7", target: "https://example.gov/report" }]),
    });
    const r = await analyzeDocx(buf);
    expect(r.links).toMatchObject([
      {
        text: "Annual accessibility report",
        url: "https://example.gov/report",
      },
    ]);
  });

  it("returns a null url for an unresolved relationship", async () => {
    const buf = await buildDocx({ body: hyperlink("rIdX", "See here") });
    const r = await analyzeDocx(buf);
    expect(r.links).toMatchObject([{ text: "See here", url: null }]);
  });
});

describe("docx lists", () => {
  it("counts real list items", async () => {
    const buf = await buildDocx({
      body: listItem("First") + listItem("Second") + paragraph("Not a list."),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.realListItems).toBe(2);
    expect(r.lists.manualBulletParagraphs).toBe(0);
  });

  it("a LONE typed enumerator is a label, not a list — lists have at least two items (2026-09-01)", async () => {
    // "1. Call to order at 9:00 a.m." as a single paragraph zeroed the list
    // category (0/Critical) and capped the whole document at D — for one
    // line that is a numbered label, not visual list structure.
    const buf = await buildDocx({
      body:
        paragraph("Minutes of the meeting.") +
        paragraph("1. Call to order at 9:00 a.m.") +
        paragraph("The meeting proceeded as planned."),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.manualBulletParagraphs).toBe(0);
  });

  it("typed steps ONE explanatory paragraph apart are still a list — the quick-guide shape", async () => {
    // Real pattern (ICJIA Freshservice guide): "1. Open the portal" /
    // explanation / "2. Select Forgot Password?" — a numbered list with body
    // text between items. Within a two-paragraph neighborhood, another
    // enumerator (or a real list item) proves the list.
    const buf = await buildDocx({
      body:
        paragraph("- First point") +
        paragraph("Ordinary connecting sentence.") +
        paragraph("- Second point"),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.manualBulletParagraphs).toBe(2);
  });

  it("a typed enumerator two or more prose paragraphs from any other stays uncounted", async () => {
    const buf = await buildDocx({
      body:
        paragraph("- First point") +
        paragraph("One connecting sentence.") +
        paragraph("Another connecting sentence.") +
        paragraph("- Second point, too far away"),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.manualBulletParagraphs).toBe(0);
  });

  it("a typed item BESIDE a real list continues that list and stays counted — the trap-140 shape", async () => {
    const buf = await buildDocx({
      body:
        listItem("Requirement one") +
        listItem("Requirement two") +
        paragraph("- A completed application form"),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.realListItems).toBe(2);
    expect(r.lists.manualBulletParagraphs).toBe(1);
  });

  it("empty paragraphs between typed steps are transparent — they do not break the list", async () => {
    const buf = await buildDocx({
      body:
        paragraph("- First point") + paragraph("") + paragraph("") + paragraph("- Second point"),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.manualBulletParagraphs).toBe(2);
  });

  it("ADJACENT typed enumerators are a hand-typed list and stay counted", async () => {
    const buf = await buildDocx({
      body: paragraph("- First point") + paragraph("- Second point") + paragraph("Afterword."),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.manualBulletParagraphs).toBe(2);
  });

  it("flags manual-bullet paragraphs that are not real lists", async () => {
    const buf = await buildDocx({
      body:
        paragraph("• Hand-typed bullet") +
        paragraph("1. Hand-typed number") +
        paragraph("A normal sentence.") +
        listItem("A real list item"),
    });
    const r = await analyzeDocx(buf);
    expect(r.lists.manualBulletParagraphs).toBe(2);
    expect(r.lists.realListItems).toBe(1);
  });
});

describe("docx color contrast", () => {
  it("counts checked vs unresolved runs and flags low-contrast text", async () => {
    const buf = await buildDocx({
      body:
        paragraph("Readable text", { color: "000000" }) +
        paragraph("Low contrast text", { color: "FFFF00" }) +
        paragraph("Inherited color"),
    });
    const r = await analyzeDocx(buf);
    expect(r.contrast.checkedRuns).toBe(2);
    expect(r.contrast.unresolvedRuns).toBe(1);
    expect(r.contrast.failing.map((f) => f.text)).toEqual(["Low contrast text"]);
    expect(r.contrast.failing[0].large).toBe(false);
  });

  it("applies the lenient large-text threshold", async () => {
    const buf = await buildDocx({
      body:
        paragraph("Large heading text", {
          color: "808080",
          bold: true,
          sizeHalfPt: 32,
        }) + paragraph("Small note text", { color: "808080" }),
    });
    const r = await analyzeDocx(buf);
    // #808080 on white ≈ 3.95:1 — passes large (≥3) but fails normal (<4.5).
    expect(r.contrast.failing.map((f) => f.text)).toEqual(["Small note text"]);
  });

  it("resolves table-cell shading — white header text on a dark cell fill passes", async () => {
    const body =
      `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc><w:tcPr><w:shd w:val="clear" w:fill="1F4E79"/></w:tcPr>` +
      `<w:p><w:r><w:rPr><w:color w:val="FFFFFF"/></w:rPr><w:t>Header</w:t></w:r></w:p>` +
      `</w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.contrast.failing).toEqual([]);
    expect(r.contrast.checkedRuns).toBe(1);
    expect(r.contrast.unresolvedRuns).toBe(0);
  });

  it("still flags genuinely low contrast against an explicit cell fill", async () => {
    const body =
      `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc><w:tcPr><w:shd w:val="clear" w:fill="FEFEFE"/></w:tcPr>` +
      `<w:p><w:r><w:rPr><w:color w:val="FFFFFF"/></w:rPr><w:t>Ghost text</w:t></w:r></w:p>` +
      `</w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.contrast.failing.map((f) => f.text)).toEqual(["Ghost text"]);
    expect(r.contrast.failing[0].background).toBe("#FEFEFE");
  });

  it("treats cells of a styled table without explicit cell fill as unresolved, never assumed white", async () => {
    const body =
      `<w:tbl><w:tblPr><w:tblStyle w:val="GridTable4-Accent1"/></w:tblPr><w:tblGrid><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc>` +
      `<w:p><w:r><w:rPr><w:color w:val="FFFFFF"/></w:rPr><w:t>Banded header</w:t></w:r></w:p>` +
      `</w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.contrast.failing).toEqual([]);
    expect(r.contrast.checkedRuns).toBe(0);
    expect(r.contrast.unresolvedRuns).toBe(1);
  });

  it("treats text inside a text box as unresolved background (shape fills are not parsed)", async () => {
    const body =
      `<w:p><w:r><w:drawing><wp:anchor><wp:docPr id="7" name="TB"/>` +
      `<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">` +
      `<wps:wsp xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">` +
      `<wps:txbx><w:txbxContent><w:p><w:r><w:rPr><w:color w:val="FFFFFF"/></w:rPr>` +
      `<w:t>White on dark card</w:t></w:r></w:p></w:txbxContent></wps:txbx>` +
      `</wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.contrast.failing).toEqual([]);
    expect(r.contrast.checkedRuns).toBe(0);
    expect(r.contrast.unresolvedRuns).toBe(1);
  });

  it("cells of a plain unstyled table inherit the page background", async () => {
    const body =
      `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc>` +
      `<w:p><w:r><w:rPr><w:color w:val="FFFF00"/></w:rPr><w:t>Yellow on page</w:t></w:r></w:p>` +
      `</w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({ body });
    const r = await analyzeDocx(buf);
    expect(r.contrast.failing.map((f) => f.text)).toEqual(["Yellow on page"]);
  });
});

describe("docx validation", () => {
  it("throws on a non-zip buffer", async () => {
    await expect(analyzeDocx(Buffer.from("this is not a zip"))).rejects.toThrow(DocxParseError);
  });

  it("throws when word/document.xml is missing", async () => {
    const buf = await buildDocx({ omitDocument: true });
    await expect(analyzeDocx(buf)).rejects.toThrow(DocxParseError);
  });
});

describe("docx resource limits (zip-bomb defense)", () => {
  async function entryOf(content: string): Promise<JSZip.JSZipObject> {
    const zip = new JSZip();
    zip.file("word/document.xml", content);
    const buf = await zip.generateAsync({ type: "nodebuffer" });
    return (await JSZip.loadAsync(buf)).file("word/document.xml")!;
  }

  it("readCapped aborts a part that exceeds the uncompressed byte cap", async () => {
    // Highly compressible 50 KB entry (tiny compressed) vs a 10 KB cap →
    // the streaming reader must abort before buffering it all.
    const entry = await entryOf("A".repeat(50_000));
    await expect(readCapped(entry, 10_000, "word/document.xml")).rejects.toThrow(DocxParseError);
  });

  it("readCapped returns content that fits within the cap", async () => {
    const entry = await entryOf("hello world");
    await expect(readCapped(entry, 10_000, "word/document.xml")).resolves.toBe("hello world");
  });
});

describe("docx aggregate zip-package limits (C1 DoS hardening)", () => {
  afterEach(() => {
    vi.doUnmock("#config");
    vi.resetModules();
  });

  it("rejects a docx package with more entries than OOXML.MAX_ZIP_ENTRIES", async () => {
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { OOXML: Record<string, unknown> };
      return { ...actual, OOXML: { ...actual.OOXML, MAX_ZIP_ENTRIES: 5 } };
    });
    const { analyzeDocx: analyze, DocxParseError: ParseError } =
      await import("../services/docxService.js");
    const { buildDocx: build } = await import("./helpers/minimalDocx.js");
    const extra = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`extra/f${i}.xml`, "x"]),
    );
    const buf = await build({ extra });
    await expect(analyze(buf)).rejects.toBeInstanceOf(ParseError);
  });

  it("rejects a docx package whose summed declared uncompressed sizes exceed OOXML.MAX_TOTAL_UNCOMPRESSED_BYTES, even though no single part exceeds DOCX.MAX_UNCOMPRESSED_BYTES", async () => {
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { OOXML: Record<string, unknown> };
      return { ...actual, OOXML: { ...actual.OOXML, MAX_TOTAL_UNCOMPRESSED_BYTES: 2_000 } };
    });
    const { analyzeDocx: analyze, DocxParseError: ParseError } =
      await import("../services/docxService.js");
    const { buildDocx: build } = await import("./helpers/minimalDocx.js");
    const buf = await build({
      extra: {
        "extra/a.xml": "A".repeat(800),
        "extra/b.xml": "A".repeat(800),
        "extra/c.xml": "A".repeat(800),
      },
    });
    await expect(analyze(buf)).rejects.toBeInstanceOf(ParseError);
  });

  it("a package within both aggregate limits still analyzes normally", async () => {
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { OOXML: Record<string, unknown> };
      return {
        ...actual,
        OOXML: { ...actual.OOXML, MAX_ZIP_ENTRIES: 20, MAX_TOTAL_UNCOMPRESSED_BYTES: 5_000 },
      };
    });
    const { analyzeDocx: analyze } = await import("../services/docxService.js");
    const { buildDocx: build } = await import("./helpers/minimalDocx.js");
    const buf = await build();
    await expect(analyze(buf)).resolves.toBeTruthy();
  });
});

describe("docx entity + DOCTYPE hardening (C2, full analyze path)", () => {
  it("&amp;/&lt;/&gt; in heading text and image alt text still decode correctly end-to-end", async () => {
    const buf = await buildDocx({
      body:
        styledParagraph("Heading1", "Smith &amp; Co. reports &lt;Q3&gt; results") +
        inlineImage({ descr: "Revenue &gt; target &amp; on track" }),
    });
    const a = await analyzeDocx(buf);
    expect(a.headings).toEqual([{ level: 1, text: "Smith & Co. reports <Q3> results" }]);
    expect(a.images[0].altText).toBe("Revenue > target & on track");
  });

  it("a DOCTYPE-bearing word/document.xml is neutralized (no entity expansion, no crash), not parsed", async () => {
    const documentXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<!DOCTYPE w:document [<!ENTITY xxe "INJECTED-VALUE">]>` +
      `<w:document ${DOCX_NS}><w:body><w:p><w:r><w:t>&xxe;</w:t></w:r></w:p></w:body></w:document>`;
    const buf = await buildDocx({ documentXml });
    // The whole part fails to parse (parseXml's DOCTYPE guard), so nothing
    // is extracted from it and — since 2026-11-12 — the document is refused
    // rather than graded on a body nobody read. Critically, the injected
    // entity value never surfaces, not even in the refusal.
    const err: unknown = await analyzeDocx(buf).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: "DOCX_PARSE_FAILED" });
    expect(String((err as Error).message)).not.toContain("INJECTED-VALUE");
  });

  it("a DOCTYPE elsewhere (e.g. styles.xml) is neutralized without crashing the whole analysis", async () => {
    // The Heading1 style IS legitimately defined here — if the DOCTYPE guard
    // did NOT neutralize this part, fast-xml-parser would parse it fine (no
    // SYSTEM/parameter entity, just a simple leaf &xxe;) and the "Still
    // readable" paragraph below would be recognized as a real heading. With
    // the guard, this whole part fails to parse, so it isn't.
    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<!DOCTYPE w:styles [<!ENTITY xxe "INJECTED-VALUE">]>` +
      `<w:styles ${DOCX_NS}>` +
      `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>` +
      `&xxe;` +
      `</w:styles>`;
    const buf = await buildDocx({
      stylesXml,
      body: styledParagraph("Heading1", "Still readable"),
    });
    const a = await analyzeDocx(buf);
    // styles.xml failing to parse means no heading-style map is built, so
    // the "Heading1"-styled paragraph is no longer recognized as a heading
    // — but the analysis still completes without crashing or leaking the
    // injected value.
    expect(a.paragraphCount).toBe(1);
    expect(a.headings).toEqual([]);
    expect(JSON.stringify(a)).not.toContain("INJECTED-VALUE");
  });
});

// ---------------------------------------------------------------------------
// 2026-09-02 fresh-eyes audit: the F2 fake-heading rule and the large-text
// contrast exemption read only what sat directly on the run; picture links
// were nameless. Each of these was a confirmed Level A/AA accusation a real
// document could not deserve.
// ---------------------------------------------------------------------------
const STYLES_WITH_TITLE_AND_SIZED_H1 =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<w:styles ${DOCX_NS}>` +
  `<w:docDefaults><w:rPrDefault><w:rPr><w:lang w:val="en-US"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>` +
  `<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style>` +
  `<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:sz w:val="56"/></w:rPr></w:style>` +
  `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/>` +
  `<w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>` +
  `<w:style w:type="paragraph" w:styleId="BigNote" w:customStyle="1"><w:name w:val="Big Note"/>` +
  `<w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="40"/></w:rPr></w:style>` +
  `</w:styles>`;

const boldBig = (text: string) =>
  `<w:p><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;

describe("fake headings — where the rule may look (2026-09-02)", () => {
  it("does not call a bold 14-pt TABLE HEADER CELL a fake heading", async () => {
    const body =
      paragraph("An ordinary introductory paragraph of running body text.") +
      `<w:tbl><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc>${boldBig("County")}</w:tc><w:tc>${boldBig("Amount")}</w:tc></w:tr>` +
      `<w:tr><w:tc>${paragraph("Cook")}</w:tc><w:tc>${paragraph("1,200")}</w:tc></w:tr>` +
      `</w:tbl>`;
    const r = await analyzeDocx(await buildDocx({ body }));
    expect(r.fakeHeadings).toEqual([]);
  });

  it("DOES catch a bold 22-pt title in a one-row banner table — a layout table has no header cells to protect (the Freshservice shape)", async () => {
    const body =
      `<w:tbl><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
      `<w:tr><w:tc>${paragraph("logo")}</w:tc><w:tc>` +
      `<w:p><w:r><w:rPr><w:b/><w:sz w:val="44"/></w:rPr><w:t>Freshservice Quick Guide</w:t></w:r></w:p>` +
      `</w:tc></w:tr></w:tbl>` +
      paragraph("Body text that follows the banner.");
    const r = await analyzeDocx(await buildDocx({ body }));
    expect(r.fakeHeadings.map((f) => f.text)).toEqual(["Freshservice Quick Guide"]);
  });

  it("does not call bold 14-pt text inside a TEXT BOX a fake heading (nor count it twice via mc:Fallback)", async () => {
    const box =
      `<w:p><w:r><w:drawing><wp:anchor><wp:docPr id="7" name="Text Box 7"/>` +
      `<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">` +
      `<wps:wsp xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">` +
      `<wps:txbx><w:txbxContent>${boldBig("Did you know?")}</w:txbxContent></wps:txbx>` +
      `</wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`;
    const body = paragraph("Body text before the callout box.") + box;
    const r = await analyzeDocx(await buildDocx({ body }));
    expect(r.fakeHeadings).toEqual([]);
  });

  it("treats a Title-styled paragraph as structural even when its runs are bold and large", async () => {
    const body =
      `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>Annual Report</w:t></w:r></w:p>` +
      paragraph("Body text follows the title.");
    const r = await analyzeDocx(
      await buildDocx({ body, stylesXml: STYLES_WITH_TITLE_AND_SIZED_H1 }),
    );
    expect(r.fakeHeadings).toEqual([]);
  });

  it("still catches the real thing: a styleless bold 14-pt line in the body", async () => {
    const body = boldBig("Executive Summary") + paragraph("Body text.");
    const r = await analyzeDocx(await buildDocx({ body }));
    expect(r.fakeHeadings.map((f) => f.text)).toEqual(["Executive Summary"]);
  });
});

describe("contrast — large text is resolved through the style, not only the run (2026-09-02)", () => {
  it("a Heading 1 (16-pt bold in the style) coloured #777777 is LARGE text and passes at 3:1", async () => {
    // #777777 on white is 4.48:1 — a failure for normal text, a pass for
    // large text. The run carries only the colour; the size and weight live
    // in the Heading 1 style.
    const body =
      `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:color w:val="777777"/></w:rPr><w:t>Section One</w:t></w:r></w:p>` +
      paragraph("Body text.");
    const r = await analyzeDocx(
      await buildDocx({ body, stylesXml: STYLES_WITH_TITLE_AND_SIZED_H1 }),
    );
    expect(r.contrast.checkedRuns).toBe(1);
    expect(r.contrast.failing).toEqual([]);
  });

  it("a custom style whose size (20 pt) comes through basedOn is large too", async () => {
    const body = `<w:p><w:pPr><w:pStyle w:val="BigNote"/></w:pPr><w:r><w:rPr><w:color w:val="777777"/></w:rPr><w:t>Note text</w:t></w:r></w:p>`;
    const r = await analyzeDocx(
      await buildDocx({ body, stylesXml: STYLES_WITH_TITLE_AND_SIZED_H1 }),
    );
    expect(r.contrast.failing).toEqual([]);
  });

  it("the same colour on an 11-pt body run (size from docDefaults) still fails at 4.5:1", async () => {
    const body = paragraph("Body text in grey.", { color: "777777" });
    const r = await analyzeDocx(
      await buildDocx({ body, stylesXml: STYLES_WITH_TITLE_AND_SIZED_H1 }),
    );
    expect(r.contrast.failing).toHaveLength(1);
    expect(r.contrast.failing[0]!.large).toBe(false);
  });
});

describe("links — a picture hyperlink takes its name from the picture's alt text (2026-09-02)", () => {
  const pictureLink = (rId: string, descr?: string) =>
    `<w:p><w:hyperlink r:id="${rId}"><w:r><w:drawing><wp:inline>` +
    `<wp:docPr id="3" name="Picture 3"${descr !== undefined ? ` descr="${descr}"` : ""}/>` +
    `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic/></a:graphicData></a:graphic>` +
    `</wp:inline></w:drawing></w:r></w:hyperlink></w:p>`;

  it("a linked logo WITH alt text is a named link, not an unnamed one", async () => {
    const r = await analyzeDocx(
      await buildDocx({
        body: pictureLink("rId9", "ICJIA home page"),
        documentRels: hyperlinkRels([{ id: "rId9", target: "https://icjia.illinois.gov" }]),
      }),
    );
    expect(r.links).toMatchObject([{ text: "ICJIA home page", url: "https://icjia.illinois.gov" }]);
  });

  it("a linked picture with NO alt text stays unnamed — that one is the real 4.1.2 defect (F89)", async () => {
    const r = await analyzeDocx(
      await buildDocx({
        body: pictureLink("rId9"),
        documentRels: hyperlinkRels([{ id: "rId9", target: "https://icjia.illinois.gov" }]),
      }),
    );
    expect(r.links).toMatchObject([{ text: "", url: "https://icjia.illinois.gov" }]);
  });
});

describe("docx places (2026-12-03)", () => {
  it("files each picture, table and link under the heading it sits under, by name", async () => {
    const pic = (id: number) =>
      `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="1905000"/><wp:docPr id="${id}" name="Picture ${id}"/></wp:inline></w:drawing></w:r></w:p>`;
    const tbl =
      `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>a</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>b</w:t></w:r></w:p></w:tc></w:tr>` +
      `<w:tr><w:tc><w:p><w:r><w:t>c</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>d</w:t></w:r></w:p></w:tc></w:tr></w:tbl>`;
    const buf = await buildDocx({
      body:
        pic(1) +
        styledParagraph("Heading1", "Budget") +
        pic(2) +
        styledParagraph("Heading2", "Results") +
        tbl +
        `<w:p><w:fldSimple w:instr=' HYPERLINK "https://example.org/apply" '></w:fldSimple></w:p>`,
    });
    const r = await analyzeDocx(buf);
    expect(r.images.map((i) => [i.name, i.section])).toEqual([
      ["Picture 1", undefined],
      ["Picture 2", "Budget"],
    ]);
    expect(r.tables[0]!.section).toBe("Results");
    expect(r.links[0]).toMatchObject({ url: "https://example.org/apply", section: "Results" });
  });
});
