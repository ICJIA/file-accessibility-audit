/**
 * scripts/synthetic-office-controls.ts — adversarial traps for the OTHER
 * three formats.
 *
 *   pnpm synthetic-office-controls
 *
 * WHY (2026-08-29): the 100-trap battery proved the PDF checker against
 * designed answers — but Word, PowerPoint, and Excel checking was guarded
 * only by four real controls and unit tests. Three of the four supported
 * formats had no adversarial coverage at all. These seventeen close that:
 * hand-built .docx/.pptx/.xlsx files, each around one designed truth,
 * modeled on the habits those programs actually produce (bold-instead-of-
 * Heading-1, alt panels never opened, header rows that are only styled,
 * "Sheet1"), plus the done-right twins that must pass clean.
 *
 * Same contract as scripts/synthetic-controls.ts: regenerated
 * deterministically into controls/ (synthetic-101… onward, beside the PDF
 * traps), pushed through the production analyzer, designed truths asserted,
 * twin orderings enforced (the flawed twin must never outscore the correct
 * one), and a reader-facing manifest written for the trust page's modal —
 * scripts/trap-manifest-office.json, merged with the PDF manifest by
 * build-brief. Exit is non-zero if any truth is violated.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { analyzeDocument } from "../apps/api/src/services/analyzer.js";
import type { AnalysisResult } from "../apps/api/src/services/pdfAnalyzer.js";
import { diffRow, twinViolations } from "./gateLogic.mjs";
import { TYPED_LIST_FLOOR, UNHEADERED_DATA_TABLE_SCORE } from "@file-audit/shared";

// jszip lives in the analyzer package's dependency tree, not the root's.
const requireAnalyzer = createRequire(
  new URL("../packages/analyzer/package.json", import.meta.url),
);
const JSZip = requireAnalyzer("jszip");

const OUT_DIR = path.resolve(import.meta.dirname, "..", "controls");

// ---------------------------------------------------------------------------
// Minimal OOXML assemblers — the smallest zips the real parsers accept.
// ---------------------------------------------------------------------------
const XMLDECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

async function zip(files: Record<string, string | Buffer>): Promise<Buffer> {
  const z = new JSZip();
  for (const [name, content] of Object.entries(files)) z.file(name, content);
  return z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/** The same package with its XML parts passed through `f` — for the
 *  encoding traps (2026-10-06), where the document is identical and only how
 *  it is written changes. */
async function rewritePackage(
  buf: Buffer,
  f: (name: string, xml: string) => string | Buffer,
): Promise<Buffer> {
  const src = await JSZip.loadAsync(buf);
  const files: Record<string, string | Buffer> = {};
  for (const [name, entry] of Object.entries(src.files) as Array<[string, any]>) {
    if (entry.dir) continue;
    files[name] = /\.(xml|rels)$/.test(name)
      ? f(name, await entry.async("string"))
      : await entry.async("nodebuffer");
  }
  return zip(files);
}

function corePropsXml(title: string | null, language: string | null = "en-US"): string {
  // `language: null` omits <dc:language> entirely — a READABLE core.xml that
  // simply declares no language, which is the case WCAG 3.1.1 is about. It
  // must not be confused with an unparseable part: conformance.ts suppresses
  // the 3.1.1 claim when the part could not be read, precisely so "said
  // nothing" and "could not be read" never produce the same accusation.
  return `${XMLDECL}
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">${title === null ? "" : `<dc:title>${title}</dc:title>`}${language === null ? "" : `<dc:language>${language}</dc:language>`}</cp:coreProperties>`;
}

// Word resolves a heading's LEVEL from styles.xml, never from the styleId
// alone, so a document.xml full of `w:pStyle w:val="Heading1"` has no
// headings at all without this part. Opt-in (`styles: true`) so every
// sample written before it keeps producing the same bytes.
const HEADING_STYLES_XML = `${XMLDECL}
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${[
  1, 2, 3, 4, 5, 6,
]
  .map(
    (n) =>
      `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:pPr><w:outlineLvl w:val="${n - 1}"/></w:pPr></w:style>`,
  )
  .join("")}</w:styles>`;

function docx(
  bodyXml: string,
  opts: {
    title?: string | null;
    styles?: boolean;
    language?: string | null;
    /** Emits word/_rels/document.xml.rels so LINK()'s r:id values resolve to
     *  real destinations — docxService reads link TEXT either way, but these
     *  controls are also meant to open correctly in Word. */
    hyperlinks?: Array<{ id: string; target: string }>;
    /** Extra <w:style> definitions appended to the heading styles part (table
     *  styles, for the table traps); implies `styles: true`. */
    stylesExtra?: string;
    /** Inner XML of a default page header (word/header1.xml), wired the way
     *  Word writes it: a header relationship plus a w:headerReference in the
     *  body's closing w:sectPr — so the control opens with its letterhead. */
    headerXml?: string;
  } = {},
): Promise<Buffer> {
  const rels = [
    ...(opts.hyperlinks ?? []).map(
      (h) =>
        `<Relationship Id="${h.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${h.target}" TargetMode="External"/>`,
    ),
    ...(opts.headerXml !== undefined
      ? [
          '<Relationship Id="rIdH1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>',
        ]
      : []),
  ];
  const sectPr =
    opts.headerXml !== undefined
      ? '<w:sectPr><w:headerReference w:type="default" r:id="rIdH1"/></w:sectPr>'
      : "";
  return zip({
    "[Content_Types].xml": `${XMLDECL}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${opts.styles || opts.stylesExtra ? '\n<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' : ""}${opts.headerXml !== undefined ? '\n<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : ""}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`,
    // After [Content_Types].xml, never before it: OPC readers are forgiving,
    // but these controls are also meant to be opened by hand in Word, and
    // the content-types part conventionally leads the package.
    ...(opts.styles || opts.stylesExtra
      ? {
          "word/styles.xml": HEADING_STYLES_XML.replace(
            "</w:styles>",
            `${opts.stylesExtra ?? ""}</w:styles>`,
          ),
        }
      : {}),
    "_rels/.rels": `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
    "docProps/core.xml": corePropsXml(
      opts.title === undefined ? "Synthetic Office Control" : opts.title,
      opts.language === undefined ? "en-US" : opts.language,
    ),
    ...(rels.length > 0
      ? {
          "word/_rels/document.xml.rels": `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${rels.join("\n")}
</Relationships>`,
        }
      : {}),
    ...(opts.headerXml !== undefined
      ? {
          "word/header1.xml": `${XMLDECL}
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${opts.headerXml}</w:hdr>`,
        }
      : {}),
    "word/document.xml": `${XMLDECL}
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${bodyXml}${sectPr}</w:body>
</w:document>`,
  });
}

/** A run carrying an EXPLICIT color, which is what the contrast walk needs:
 *  style-inherited colors resolve to "unresolved" and are reported as
 *  un-evaluated rather than as failures. Background falls back to white. */
const COLORED_P = (text: string, hex: string) =>
  `<w:p><w:r><w:rPr><w:color w:val="${hex}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
/** A paragraph that TYPES its bullet character instead of using Word's list
 *  formatting — no w:numPr, so nothing announces it as a list. */
const TYPED_BULLET_P = (text: string) => `<w:p><w:r><w:t>\u2022 ${text}</w:t></w:r></w:p>`;
/** A real list item: direct numbering properties, the form agency documents
 *  most often carry. */
const REAL_LIST_P = (text: string) =>
  `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
/** A hyperlink run. `text: ""` produces a link with NO accessible name — the
 *  one link-text defect that is scored (WCAG 4.1.2); any other text is
 *  reported at most. */
const LINK = (id: string, text: string) =>
  `<w:p><w:r><w:t>See </w:t></w:r><w:hyperlink r:id="${id}"><w:r><w:t>${text}</w:t></w:r></w:hyperlink><w:r><w:t> for details.</w:t></w:r></w:p>`;
const P = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
const HEADING = (level: number, text: string) =>
  `<w:p><w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
const FAKE_HEADING = (text: string) =>
  `<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
const DRAWING = (id: number, descr?: string) =>
  `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="1905000"/><wp:docPr id="${id}" name="Picture ${id}"${descr === undefined ? "" : ` descr="${descr}"`}/></wp:inline></w:drawing></w:r></w:p>`;
/** DRAWING marked decorative the way Word 365 writes Alt Text → "Mark as
 *  decorative": an adec:decorative extension on the drawing's docPr. */
const DECORATIVE_DRAWING = (id: number) =>
  `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="1905000"/><wp:docPr id="${id}" name="Picture ${id}"><a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst></wp:docPr></wp:inline></w:drawing></w:r></w:p>`;
const BODY_TEXT =
  "This paragraph carries enough ordinary running prose to count as real document body text for the analyzer, with plain words continuing along in an unremarkable way.";

const EMPTY_P = "<w:p/>";

// A Spanish public notice — enough plain prose for the declared-language
// check (60+ words, overwhelmingly Spanish function words). Traps 173/174.
const SPANISH_NOTICE = [
  "La comisión celebrará una reunión pública el martes en la sala de conferencias del edificio principal.",
  "Todas las personas que deseen participar pueden asistir en persona o por teléfono.",
  "La agenda incluye el informe del presupuesto, las solicitudes de subvenciones y los comentarios del público.",
  "Los documentos de la reunión están disponibles en el sitio web de la comisión.",
  "Las personas que necesiten un intérprete o una adaptación deben comunicarse con la oficina por lo menos dos días antes de la reunión.",
];
/** P / HEADING with the run marked in a language — what Word's autodetect,
 *  or Review → Language → Set Proofing Language on a selection, writes. */
const P_LANG = (text: string, lang: string) =>
  `<w:p><w:r><w:rPr><w:lang w:val="${lang}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
const HEADING_LANG = (level: number, text: string, lang: string) =>
  `<w:p><w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr><w:r><w:rPr><w:lang w:val="${lang}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
/** A Heading style on a blank line — no run, so docxService's textOf() is
 *  empty and it lands in emptyHeadingCount rather than in `headings`. */
const EMPTY_HEADING = (level: number) =>
  `<w:p><w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr></w:p>`;
/** A heading whose content is a described picture — the agency-letterhead
 *  pattern — and one whose content is a symbol glyph. Neither has a w:t, so
 *  both looked "blank" to the empty-heading count until it was guarded. */
const IMAGE_HEADING = (level: number, id: number, descr: string) =>
  `<w:p><w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="381000"/><wp:docPr id="${id}" name="Picture ${id}" descr="${descr}"/></wp:inline></w:drawing></w:r></w:p>`;
const SYMBOL_HEADING = (level: number) =>
  `<w:p><w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr><w:r><w:sym w:font="Wingdings" w:char="F0E0"/></w:r></w:p>`;

/** A real data table (borders + a marked header row) whose top row is one
 *  cell spanning both columns — the merged-header habit Word encourages. */
function docxMergedHeaderTable(): string {
  const cell = (t: string, span?: number) =>
    `<w:tc>${span ? `<w:tcPr><w:gridSpan w:val="${span}"/></w:tcPr>` : ""}<w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
  const borders =
    '<w:tblPr><w:tblBorders><w:top w:val="single"/><w:bottom w:val="single"/><w:insideH w:val="single"/><w:insideV w:val="single"/></w:tblBorders></w:tblPr>';
  return (
    "<w:tbl>" +
    borders +
    `<w:tr><w:trPr><w:tblHeader/></w:trPr>${cell("Enrollment by county", 2)}</w:tr>` +
    `<w:tr><w:trPr><w:tblHeader/></w:trPr>${cell("County")}${cell("Enrolled")}</w:tr>` +
    `<w:tr>${cell("Adams")}${cell("412")}</w:tr>` +
    `<w:tr>${cell("Brown")}${cell("318")}</w:tr>` +
    "</w:tbl>"
  );
}

function docxTable(withHeader: boolean): string {
  const cell = (t: string) => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
  const row = (cells: string[], header: boolean) =>
    `<w:tr>${header ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${cells.map(cell).join("")}</w:tr>`;
  // tblBorders makes this a REAL data table to the analyzer: a bare grid
  // with no style/borders/shading is classified looksLikeLayout and is
  // (correctly) neither scored nor gated — which would defang trap 105.
  const borders =
    '<w:tblPr><w:tblBorders><w:top w:val="single"/><w:bottom w:val="single"/><w:insideH w:val="single"/><w:insideV w:val="single"/></w:tblBorders></w:tblPr>';
  return `<w:tbl>${borders}${row(["Category", "Amount"], withHeader)}${row(["Training", "12,400"], false)}${row(["Outreach", "9,100"], false)}</w:tbl>`;
}

/** The roll-call grid from a real agency meeting agenda (2026-10-05), built
 *  the way Word wrote it after the content was pasted in: a bold first row of
 *  column labels, Present/Absent cells left blank to tick at the meeting, and
 *  the paste's `<w:shd w:val="clear" w:color="auto" w:fill="auto"/>` — the
 *  explicit "no shading" mark — on every cell and run. `look` is the table's
 *  w:tblLook, where Table Design → Header Row lives; `repeatHeader` sets
 *  Table Layout → Repeat Header Rows on the first row; `borders: false`
 *  strips every border, leaving the bare pasted grid. Names are roles. */
function docxRollCallTable(opts: {
  look: string;
  repeatHeader: boolean;
  borders?: boolean;
}): string {
  const noFill = '<w:shd w:val="clear" w:color="auto" w:fill="auto"/>';
  const edge = (side: string) => `<w:${side} w:val="single" w:sz="6" w:space="0" w:color="auto"/>`;
  const tcBorders =
    opts.borders === false
      ? ""
      : `<w:tcBorders>${["top", "left", "bottom", "right"].map(edge).join("")}</w:tcBorders>`;
  const cell = (text: string, bold = false) =>
    `<w:tc><w:tcPr><w:tcW w:w="3100" w:type="dxa"/>${tcBorders}${noFill}</w:tcPr>` +
    (text
      ? `<w:p><w:r><w:rPr>${bold ? "<w:b/><w:bCs/>" : ""}${noFill}</w:rPr><w:t>${text}</w:t></w:r></w:p>`
      : "<w:p/>") +
    "</w:tc>";
  const members = [
    "Chair",
    "Vice Chair",
    "Member, State Police",
    "Member, Sheriffs Association",
    "Member, Department of Public Health",
    "Member, Public Defender",
  ];
  const tblBorders =
    opts.borders === false
      ? ""
      : `<w:tblBorders>${["top", "left", "bottom", "right"]
          .map((s) => `<w:${s} w:val="outset" w:sz="6" w:space="0" w:color="auto"/>`)
          .join("")}</w:tblBorders>`;
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="9300" w:type="dxa"/>${tblBorders}${opts.look}</w:tblPr>` +
    '<w:tblGrid><w:gridCol w:w="3100"/><w:gridCol w:w="3100"/><w:gridCol w:w="3100"/></w:tblGrid>' +
    `<w:tr>${opts.repeatHeader ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${["Task Force Member", "Present", "Absent"].map((t) => cell(t, true)).join("")}</w:tr>` +
    members.map((m) => `<w:tr>${cell(m)}${cell("")}${cell("")}</w:tr>`).join("") +
    "</w:tbl>"
  );
}
/** w:tblLook exactly as Word writes it: 04A0 is every new table's default —
 *  Header Row and First Column ticked. 0480 is the same with Header Row
 *  unticked. Both forms are written, as current Word does. */
const LOOK_HEADER_ROW_ON =
  '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>';
const LOOK_HEADER_ROW_OFF =
  '<w:tblLook w:val="0480" w:firstRow="0" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>';
/** The agenda around the table: a titled document with a real H1/H2 outline. */
const agendaDocx = (table: string) =>
  docx(
    [
      HEADING(1, "Uniform Statewide Crime Statistics Task Force"),
      P(
        "Public notice is hereby given that the task force will conduct a public meeting. All interested parties are invited to attend and will be given the opportunity for public comment.",
      ),
      P("Date: October 13, 2026"),
      P("Location: online meeting"),
      table,
      HEADING(2, "Meeting Agenda"),
      P(BODY_TEXT),
    ].join(""),
    { title: "Task Force Meeting Agenda", styles: true },
  );

/** A Word table for the 2026-10-06 table traps: `rows` of plain cells, with
 *  the table-level and cell-level properties under test passed in verbatim. */
function wordGrid(
  rows: string[][],
  opts: { tblPr?: string; tcPr?: string; look?: string } = {},
): string {
  const cell = (t: string) =>
    `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/>${opts.tcPr ?? ""}</w:tcPr><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/>${opts.tblPr ?? ""}${opts.look ?? ""}</w:tblPr>` +
    `<w:tblGrid>${rows[0]!.map(() => '<w:gridCol w:w="3000"/>').join("")}</w:tblGrid>` +
    rows.map((r) => `<w:tr>${r.map(cell).join("")}</w:tr>`).join("") +
    "</w:tbl>"
  );
}
const SIDES = ["top", "left", "bottom", "right", "insideH", "insideV"];
/** Explicit "no border" on every edge — what Google Docs, LibreOffice and
 *  pasted web content write for an invisible grid. */
const NIL_BORDERS = `<w:tblBorders>${SIDES.map((s) => `<w:${s} w:val="nil"/>`).join("")}</w:tblBorders>`;
const CELL_BORDERS = `<w:tcBorders>${["top", "left", "bottom", "right"].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join("")}</w:tcBorders>`;
/** Table styles as their producers define them: Word's default "Normal
 *  Table", a Google Docs-style "a" based on it that draws nothing, and Word's
 *  "Table Grid", which draws every border. */
const TABLE_STYLES = `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:left w:w="108" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style><w:style w:type="table" w:styleId="a"><w:name w:val="a"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblStyleRowBandSize w:val="1"/><w:tblStyleColBandSize w:val="1"/></w:tblPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders>${SIDES.map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join("")}</w:tblBorders></w:tblPr></w:style>`;
const AGENDA_ROWS = [
  ["9:00", "Welcome and roll call"],
  ["9:15", "Budget update"],
  ["10:00", "Public comment"],
];
const DATA_ROWS = [
  ["Program", "Award", "Sites"],
  ["Job Training", "412,000", "6"],
  ["Housing Support", "268,000", "4"],
];
const tableMemo = (table: string, stylesExtra?: string) =>
  docx([HEADING(1, "Program Grants"), P(BODY_TEXT), table, P(BODY_TEXT)].join(""), {
    title: "Program Grants",
    styles: true,
    stylesExtra,
  });
/** The bare-grid truth (Word's rule since 2026-08-29): never scored or
 *  gated, the advisory reported, the document 100/A. */
const layoutGridHeld = (r: AnalysisResult): string | null => {
  const c = cat("table_markup")(r);
  if (!c || c.score === null) return "table_markup unscored";
  if (c.score !== 100) return `a layout grid was scored ${c.score} as a data table`;
  if (!/bare grid/i.test(allFindings(r))) return "the bare-grid advisory did not fire";
  if (accused(r, "table_markup")) return "1.3.1 asserted against a layout grid";
  return r.overallScore === 100 ? null : `the document scored ${r.overallScore}/${r.grade}`;
};

function pptx(
  slides: string[],
  opts: {
    title?: string | null;
    slideBgHex?: string;
    /** Replaces docProps/core.xml verbatim — e.g. a part that cannot be parsed. */
    coreXml?: string;
    /** false = no deck-wide default language in presentation.xml (Google
     *  Slides exports omit it); the runs' own marks are then all there is. */
    declareLanguage?: boolean;
    /** Extra parts — masters, layouts, a theme — with their content types,
     *  and a relationships part per slide (1-based, e.g. the slide's layout):
     *  the producer-shaped traps (2026-10-06) need a deck's layout and master
     *  chain, as real producers write it. */
    parts?: Record<string, string>;
    partTypes?: Array<[string, string]>;
    slideRels?: Record<number, string>;
  } = {},
): Promise<Buffer> {
  const files: Record<string, string> = {
    "[Content_Types].xml": `${XMLDECL}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
${slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("\n")}${(opts.partTypes ?? []).map(([part, type]) => `\n<Override PartName="${part}" ContentType="${type}"/>`).join("")}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`,
    "_rels/.rels": `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
    "docProps/core.xml":
      opts.coreXml ??
      corePropsXml(opts.title === undefined ? "Synthetic Office Control" : opts.title),
    "ppt/presentation.xml": `${XMLDECL}
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join("")}</p:sldIdLst>
${opts.declareLanguage === false ? "" : '<p:defaultTextStyle xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:lvl1pPr><a:defRPr lang="en-US"/></a:lvl1pPr></p:defaultTextStyle>'}
</p:presentation>`,
    "ppt/_rels/presentation.xml.rels": `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${slides.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join("\n")}
</Relationships>`,
  };
  slides.forEach((spTree, i) => {
    // An explicit slide background is what gives the contrast walk resolved
    // provenance — without it every run is unresolved and a contrast trap
    // proves nothing (traps 150/151 need the same white ground on both).
    const bg = opts.slideBgHex
      ? `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${opts.slideBgHex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`
      : "";
    files[`ppt/slides/slide${i + 1}.xml`] = `${XMLDECL}
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
<p:cSld>${bg}<p:spTree>${spTree}</p:spTree></p:cSld>
</p:sld>`;
    const rels = opts.slideRels?.[i + 1];
    if (rels) {
      files[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`;
    }
  });
  Object.assign(files, opts.parts ?? {});
  return zip(files);
}

const SLIDE_TITLE = (text: string) =>
  `<p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
const SLIDE_BODY = (text: string) =>
  `<p:sp><p:nvSpPr><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
/** A heading TYPED into a floating text box: no <p:ph>, so it carries no
 *  placeholder role at all, with the size set explicitly on the run (an
 *  inherited size proves nothing and the detector ignores it). */
const SLIDE_FAKE_HEADING = (text: string, sz = 3200) =>
  `<p:sp><p:nvSpPr><p:nvPr/></p:nvSpPr><p:txBody><a:p><a:r><a:rPr sz="${sz}" b="1"/><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
/** A BODY placeholder carrying explicitly large text — the commonest real
 *  pattern on an untitled slide: a statistic or pull-quote set big for
 *  emphasis. It is content, already marked up as content, and must never be
 *  mistaken for a typed heading. Fifteen slides of one real agency deck look
 *  exactly like this. */
const SLIDE_BIG_BODY = (text: string, sz = 3600) =>
  `<p:sp><p:nvSpPr><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:rPr sz="${sz}" b="1"/><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
const SLIDE_PIC = (id: number, descr?: string) =>
  `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Picture ${id}"${descr === undefined ? "" : ` descr="${descr}"`}/><p:nvPr/></p:nvPicPr></p:pic>`;
/** The "Mark as decorative" extension, as Office writes it inside a shape's
 *  cNvPr / docPr. A plain drawn shape with no text needs a description or
 *  this mark in every format (owner decision, 2026-11-12), so the incidental
 *  banners and backdrops of traps built to test something else carry it —
 *  what a careful author does. */
const DECORATIVE =
  '<a:extLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>';
/** A text-free solid rectangle with explicit bounds — the banner/card real
 *  decks paint beneath a white title, marked decorative. Bounds in EMU. */
const SLIDE_BANNER = (fillHex: string, x: number, y: number, cx: number, cy: number) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="30" name="Banner">${DECORATIVE}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:p/></p:txBody></p:sp>`;
/** A title placeholder at explicit bounds whose run carries an explicit
 *  color and size — everything the contrast walk needs resolved. */
const SLIDE_COLORED_TITLE = (
  text: string,
  colorHex: string,
  x: number,
  y: number,
  cx: number,
  cy: number,
  sz = 3200,
) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="31" name="Title"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="${sz}" b="1"><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill></a:rPr><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
/** A body placeholder whose run carries an explicit color and size. */
/** A body placeholder whose paragraphs are REAL list items (explicit
 *  buChar), and one whose "bullets" are typed characters. */
const SLIDE_REAL_LIST = (items: string[]) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="33" name="Body"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:txBody><a:bodyPr/>${items
    .map((t) => `<a:p><a:pPr><a:buChar char="\u2022"/></a:pPr><a:r><a:t>${t}</a:t></a:r></a:p>`)
    .join("")}</p:txBody></p:sp>`;
const SLIDE_TYPED_LIST = (items: string[]) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="34" name="Body"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:txBody><a:bodyPr/>${items
    .map((t) => `<a:p><a:r><a:t>- ${t}</a:t></a:r></a:p>`)
    .join("")}</p:txBody></p:sp>`;
/** A real PowerPoint table (Insert → Table) on a graphic frame. PowerPoint
 *  has exactly one way to mark a header row — Table Design → Header Row,
 *  which writes `firstRow="1"` on <a:tblPr> — so `withHeader` toggles only
 *  that attribute; the cells are identical either way. Insert → Table always
 *  writes a table style (the default Medium Style 2 – Accent 1 GUID), so the
 *  style is present either way; `bare: true` strips it, which is what an
 *  author does to use a table as an invisible layout grid. */
const PPT_DEFAULT_TABLE_STYLE = "{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}";
const SLIDE_TABLE = (rows: string[][], withHeader: boolean, bare = false) =>
  `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="40" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="1000000" y="1800000"/><a:ext cx="8000000" cy="2400000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr${withHeader ? ' firstRow="1"' : ""} bandRow="1">${bare ? "" : `<a:tableStyleId>${PPT_DEFAULT_TABLE_STYLE}</a:tableStyleId>`}</a:tblPr><a:tblGrid>${rows[0]
    .map(() => '<a:gridCol w="2600000"/>')
    .join(
      "",
    )}</a:tblGrid>${rows.map((r) => `<a:tr h="370000">${r.map((t) => `<a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>${t}</a:t></a:r></a:p></a:txBody></a:tc>`).join("")}</a:tr>`).join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
const SLIDE_COLORED_BODY = (text: string, colorHex: string, sz = 1800) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="32" name="Body"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="1000000" y="4000000"/><a:ext cx="10000000" cy="2000000"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="${sz}"><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill></a:rPr><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;

/** A defined Table (Insert -> Table in Excel), the thing xlsxService counts.
 *  `headerRowCount: 0` is Excel's "my table has no headers": the range is a
 *  table, but no row is marked as its header, so nothing tells assistive
 *  technology which cells label the columns. */
interface XlsxTable {
  name: string;
  ref: string;
  headerRowCount: 0 | 1;
  /** The header names Excel stores in the table part (<tableColumns>) —
   *  written only when given, so earlier traps keep their exact bytes. */
  columns?: string[];
}

function xlsx(
  sheets: {
    name: string;
    rows: string[][];
    table?: XlsxTable;
    /** Hyperlinks on cells, written as Excel writes them: no display
     *  attribute, the cell's own text is the link's text. */
    links?: Array<{ ref: string; url: string }>;
    /** Pictures, by description, in one drawing part — written the way
     *  openpyxl writes them (2026-10-06): a default-namespace wsDr whose
     *  every picture carries descr="Picture" unless the author changes it. */
    pictures?: string[];
    /** Raw anchors appended to the sheet's drawing part (2026-11-12) — drawn
     *  shapes, written in the part's default namespace. */
    shapes?: string;
    /** Raw <cols>…</cols>, before the rows (2026-12-07) — hidden columns. */
    colsXml?: string;
    /** Raw <conditionalFormatting> blocks, after the rows (2026-12-23). */
    rulesXml?: string;
  }[],
  opts: {
    title?: string | null;
    /** Give every cell an explicit font color (ARGB) and NO fill — Home →
     *  Font Color on the plain grid. Writes xl/styles.xml with that one cell
     *  format; otherwise no styles part is written, as before. */
    fontArgb?: string;
    /** The coloured font's size/weight elements, replacing <sz val="11"/>
     *  (2026-10-06) — e.g. '<b val="0"/><sz val="14"/>'. */
    fontProps?: string;
    /** false = rows and cells carry no r= reference — legal, positioned by
     *  order (2026-10-06). */
    cellRefs?: boolean;
    /** A whole xl/styles.xml, with which cell gets which format (2026-12-07):
     *  `styleOf` returns the cellXfs index for a cell address, or nothing for
     *  the default. Takes the place of fontArgb. */
    stylesXml?: string;
    styleOf?: (ref: string) => number | undefined;
  } = {},
): Promise<Buffer> {
  const styled = opts.fontArgb !== undefined || opts.stylesXml !== undefined;
  const styleAttr = (ref: string): string => {
    if (opts.stylesXml !== undefined) {
      const n = opts.styleOf?.(ref);
      return n === undefined ? "" : ` s="${n}"`;
    }
    return opts.fontArgb !== undefined ? ' s="1"' : "";
  };
  const files: Record<string, string> = {
    "[Content_Types].xml": `${XMLDECL}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${styled ? '\n<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' : ""}
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("\n")}
${sheets
  .map((sh, i) =>
    sh.table
      ? `<Override PartName="/xl/tables/table${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>`
      : "",
  )
  .filter(Boolean)
  .join("\n")}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`,
    "_rels/.rels": `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
    "docProps/core.xml": corePropsXml(
      opts.title === undefined ? "Synthetic Office Control" : opts.title,
    ),
    "xl/workbook.xml": `${XMLDECL}
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>
</workbook>`,
    "xl/_rels/workbook.xml.rels": `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("\n")}${styled ? `\n<Relationship Id="rIdS1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` : ""}
</Relationships>`,
  };
  if (opts.stylesXml !== undefined) {
    files["xl/styles.xml"] = `${XMLDECL}\n${opts.stylesXml}`;
  } else if (styled) {
    // Excel's own two leading fills (none, gray125) and default font, then the
    // one test format: the colored font on fill 0 — no fill at all.
    files["xl/styles.xml"] = `${XMLDECL}
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font>${opts.fontProps ?? '<sz val="11"/>'}<color rgb="${opts.fontArgb}"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellXfs count="2"><xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="0" borderId="0" applyFont="1"/></cellXfs></styleSheet>`;
  }
  sheets.forEach((s, i) => {
    const refs = opts.cellRefs !== false;
    const rows = s.rows
      .map(
        (r, ri) =>
          `<row${refs ? ` r="${ri + 1}"` : ""}>${r.map((v, ci) => `<c${refs ? ` r="${String.fromCharCode(65 + ci)}${ri + 1}"` : ""}${styleAttr(`${String.fromCharCode(65 + ci)}${ri + 1}`)} t="inlineStr"><is>${v.startsWith("<r>") ? v : `<t>${v}</t>`}</is></c>`).join("")}</row>`,
      )
      .join("");
    const links = s.links ?? [];
    const pictures = s.pictures ?? [];
    const hasDrawing = pictures.length > 0 || !!s.shapes;
    // xlsxService finds tables by walking the SHEET's rels for a /table
    // relationship, so the rels part is what makes the table real; <tableParts>
    // is emitted too because that is what Excel writes.
    files[`xl/worksheets/sheet${i + 1}.xml`] = `${XMLDECL}
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${s.colsXml ?? ""}<sheetData>${rows}</sheetData>${s.rulesXml ?? ""}${links.length ? `<hyperlinks>${links.map((l, k) => `<hyperlink ref="${l.ref}" r:id="rIdL${k + 1}"/>`).join("")}</hyperlinks>` : ""}${hasDrawing ? '<drawing r:id="rIdD1"/>' : ""}${s.table ? `<tableParts count="1"><tablePart r:id="rIdT1"/></tableParts>` : ""}</worksheet>`;
    if (hasDrawing) {
      files[`xl/drawings/drawing${i + 1}.xml`] = `${XMLDECL}
<wsDr xmlns="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing">${pictures
        .map(
          (descr, k) =>
            `<oneCellAnchor><from><col>${4 + k * 3}</col><colOff>0</colOff><row>1</row><rowOff>0</rowOff></from><ext cx="1905000" cy="1143000"/><pic><nvPicPr><cNvPr id="${k + 1}" name="Image ${k + 1}" descr="${descr}"/><cNvPicPr/></nvPicPr><blipFill/><spPr><a:prstGeom xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" prst="rect"/></spPr></pic><clientData/></oneCellAnchor>`,
        )
        .join("")}${s.shapes ?? ""}</wsDr>`;
    }
    if (s.table || links.length || hasDrawing) {
      files[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`] = `${XMLDECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${s.table ? `<Relationship Id="rIdT1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table${i + 1}.xml"/>` : ""}${links.map((l, k) => `<Relationship Id="rIdL${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${l.url}" TargetMode="External"/>`).join("")}${hasDrawing ? `<Relationship Id="rIdD1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="/xl/drawings/drawing${i + 1}.xml"/>` : ""}
</Relationships>`;
    }
    if (s.table) {
      files[`xl/tables/table${i + 1}.xml`] = `${XMLDECL}
<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="${i + 1}" name="${s.table.name}" displayName="${s.table.name}" ref="${s.table.ref}" headerRowCount="${s.table.headerRowCount}"${s.table.columns ? `><tableColumns count="${s.table.columns.length}">${s.table.columns.map((c, k) => `<tableColumn id="${k + 1}" name="${c}"/>`).join("")}</tableColumns></table>` : "/>"}`;
    }
  });
  return zip(files);
}

// ---------------------------------------------------------------------------
// Producer-shaped decks and documents (plan step 3, 2026-10-06): a master,
// layouts and a theme written the way PowerPoint, Google Slides and
// python-pptx write them, and the markup docx.js and LibreOffice produce —
// each shape taken from files generated with that producer.
// ---------------------------------------------------------------------------
const P_NS_ALL =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const PPT_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
/** Office's theme colours (dk1 overridable, for a dark template) and the
 *  background fill style a bgRef idx="1001" names: solid, in its colour. */
const OFFICE_THEME = (dk1 = "000000") =>
  `${XMLDECL}<a:theme ${P_NS_ALL} name="Office Theme"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:srgbClr val="${dk1}"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2><a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
const STD_CLRMAP =
  'bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"';
/** PowerPoint's (and python-pptx's) master background: a theme reference. */
const BGREF_BG1 = '<p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>';
const SOLID_BG = (hex: string) =>
  `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`;
/** A master whose body text style bullets level 1, as PowerPoint's does.
 *  Its text styles set sizes only, unless `txStyles` replaces them. */
const PPT_MASTER = (opts: { bg: string; shapes?: string; clrMap?: string; txStyles?: string }) =>
  `${XMLDECL}<p:sldMaster ${P_NS_ALL}><p:cSld>${opts.bg}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${opts.shapes ?? ""}</p:spTree></p:cSld><p:clrMap ${opts.clrMap ?? STD_CLRMAP}/><p:txStyles>${opts.txStyles ?? '<p:titleStyle><a:lvl1pPr><a:defRPr sz="4400"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr marL="228600" indent="-228600"><a:buFont typeface="Arial"/><a:buChar char="•"/><a:defRPr sz="2800"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle>'}</p:txStyles></p:sldMaster>`;
/** The master text styles PowerPoint's default template writes — sizes AND
 *  colours (tx1) — with the body text's fill replaceable. */
const TX1_FILL = '<a:solidFill><a:schemeClr val="tx1"/></a:solidFill>';
const COLOURED_TX_STYLES = (bodyFill = TX1_FILL) =>
  `<p:titleStyle><a:lvl1pPr><a:defRPr sz="4400">${TX1_FILL}</a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr marL="228600" indent="-228600"><a:buFont typeface="Arial"/><a:buChar char="•"/><a:defRPr sz="2800">${bodyFill}</a:defRPr></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800">${TX1_FILL}</a:defRPr></a:lvl1pPr></p:otherStyle>`;
/** A text box at explicit bounds with one run: rPr is the run's properties
 *  XML after its attributes (">" + fills, highlight, link …). */
const RUN_BOX = (text: string, rPr: string, bounds = XFRM(838200, 2000000, 6000000, 800000)) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="5" name="TextBox 4"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${bounds}</p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en-US"${rPr}</a:rPr><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
/** The look PowerPoint gives a shape it inserts: the accent fill (theme
 *  fill style 1) and white (lt1) text. */
const INSERTED_SHAPE_STYLE =
  '<p:style><a:lnRef idx="2"><a:schemeClr val="accent1"/></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style>';
const PPT_LAYOUT = (shapes: string, bg = "") =>
  `${XMLDECL}<p:sldLayout ${P_NS_ALL}><p:cSld>${bg}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
const XFRM = (x: number, y: number, cx: number, cy: number) =>
  `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;
const LAYOUT_PH = (ph: string, opts: { xfrm?: string; lstStyle?: string } = {}) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Placeholder"/><p:cNvSpPr/><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr>${opts.xfrm ?? ""}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle>${opts.lstStyle ?? ""}</a:lstStyle><a:p/></p:txBody></p:sp>`;
/** A slide placeholder holding plain paragraphs — no bullet marks of its own. */
const PH_SP = (id: number, ph: string, paragraphs: string[]) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Placeholder ${id}"/><p:cNvSpPr/><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${paragraphs.map((t) => `<a:p><a:r><a:rPr lang="en-US" dirty="0"/><a:t>${t}</a:t></a:r></a:p>`).join("")}</p:txBody></p:sp>`;
/** A text box at explicit bounds with one run in an explicit colour and size. */
const COLOR_BOX = (text: string, hex: string, sz: number) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="5" name="TextBox 4"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(838200, 2000000, 6000000, 800000)}</p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en-US" sz="${sz}"><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill></a:rPr><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
/** A deck's theme, master and layouts; slideLayouts maps each slide (in
 *  order) to a layout (1-based). */
const deckChain = (opts: {
  master: string;
  layouts: string[];
  slideLayouts: number[];
  theme?: string;
}) => {
  const relsOf = (type: string, target: string) =>
    `${XMLDECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${PPT_REL}/${type}" Target="${target}"/></Relationships>`;
  const parts: Record<string, string> = {
    "ppt/slideMasters/slideMaster1.xml": opts.master,
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": relsOf("theme", "../theme/theme1.xml"),
    "ppt/theme/theme1.xml": opts.theme ?? OFFICE_THEME(),
  };
  const partTypes: Array<[string, string]> = [
    [
      "/ppt/slideMasters/slideMaster1.xml",
      "application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml",
    ],
    ["/ppt/theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml"],
  ];
  opts.layouts.forEach((xml, k) => {
    parts[`ppt/slideLayouts/slideLayout${k + 1}.xml`] = xml;
    parts[`ppt/slideLayouts/_rels/slideLayout${k + 1}.xml.rels`] = relsOf(
      "slideMaster",
      "../slideMasters/slideMaster1.xml",
    );
    partTypes.push([
      `/ppt/slideLayouts/slideLayout${k + 1}.xml`,
      "application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml",
    ]);
  });
  const slideRels = Object.fromEntries(
    opts.slideLayouts.map((l, i) => [
      i + 1,
      `<Relationship Id="rIdLayout" Type="${PPT_REL}/slideLayout" Target="../slideLayouts/slideLayout${l}.xml"/>`,
    ]),
  );
  return { parts, partTypes, slideRels };
};
/** docx.js's heading styles (verified, docx 9.8.1): named "Heading 1/2",
 *  with NO outline level of their own — a heading by name alone. */
const DOCXJS_STYLES = `${XMLDECL}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${[
  1, 2,
]
  .map(
    (n) =>
      `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="Heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:rPr><w:color w:val="2E74B5"/><w:sz w:val="${n === 1 ? 32 : 26}"/><w:szCs w:val="${n === 1 ? 32 : 26}"/></w:rPr></w:style>`,
  )
  .join("")}</w:styles>`;
/** A PowerPoint table as LibreOffice 26.2 writes it back (verified): the
 *  Header Row mark and table style gone — an empty tblPr — and every cell's
 *  borders baked in as solid black lines. */
const LIBREOFFICE_TABLE = (rows: string[][]) => {
  const ln = (side: string) =>
    `<a:${side} w="12240"><a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:prstDash val="solid"/></a:${side}>`;
  const cell = (t: string) =>
    `<a:tc><a:txBody><a:bodyPr anchor="t"><a:noAutofit/></a:bodyPr><a:p><a:r><a:rPr lang="en-US" sz="1800" b="0"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:rPr><a:t>${t}</a:t></a:r></a:p></a:txBody><a:tcPr anchor="t" marL="91440" marR="91440" marT="45720" marB="45720">${["lnL", "lnR", "lnT", "lnB"].map(ln).join("")}<a:noFill/></a:tcPr></a:tc>`;
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="40" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="1000000" y="1800000"/><a:ext cx="7800000" cy="1110000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr></a:tblPr><a:tblGrid>${rows[0]!.map(() => '<a:gridCol w="2599920"/>').join("")}</a:tblGrid>${rows.map((r) => `<a:tr h="369720">${r.map(cell).join("")}</a:tr>`).join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
};

// ---------------------------------------------------------------------------
interface Sample {
  file: string;
  truth: string;
  build: () => Promise<Buffer>;
  check: (r: AnalysisResult) => string | null;
  /** For a document the checker must REFUSE rather than grade (2026-12-04):
   *  given what it threw, null on pass or a message. When present, an
   *  analysis that completes is the failure, and `check` is never called. */
  refused?: (e: { code?: string; message: string }) => string | null;
}

/** The refusal an empty document must get (see the PDF battery). */
const refusedAsEmpty =
  (says: RegExp) =>
  (e: { code?: string; message: string }): string | null => {
    if (e.code !== "DOCUMENT_EMPTY") return `refused with code ${e.code}: ${e.message}`;
    return says.test(e.message) ? null : `the refusal does not say why: ${e.message}`;
  };
/** `check` for a trap that must be refused: never reached on a pass. */
const neverGraded = (r: AnalysisResult): string =>
  `graded ${r.overallScore}/${r.grade} — a document with nothing in it was given a grade`;

const cat = (id: string) => (r: AnalysisResult) => r.categories.find((c) => c.id === id);
/** Does `category` carry a finding with this code? (2026-12-04) */
const hasCode = (r: AnalysisResult, category: string, code: string): boolean =>
  (cat(category)(r)?.findingDetails ?? []).some((d) => d.code === code);
/** The text of every finding in `category` that carries `code`. */
const linesOf = (r: AnalysisResult, category: string, code: string): string[] => {
  const c = cat(category)(r);
  return (c?.findings ?? []).filter((_, k) => c?.findingDetails?.[k]?.code === code);
};
/** One run with its size, weight and (optionally) colour set on the run
 *  itself — what PowerPoint writes when an author formats text by hand. */
const SLIDE_RUN = (text: string, sz: number, bold = false, colorHex?: string) =>
  `<a:r><a:rPr lang="en-US" sz="${sz}"${bold ? ' b="1"' : ""}>${colorHex ? `<a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill>` : ""}</a:rPr><a:t>${text}</a:t></a:r>`;
/** A floating text box (Insert → Text Box): no <p:ph>, so no placeholder role
 *  at all, at explicit bounds, with no fill of its own. */
const SLIDE_TEXT_BOX = (id: number, runs: string, x: number, y: number, cx: number, cy: number) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="TextBox ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(x, y, cx, cy)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr/><a:p>${runs}</a:p></p:txBody></p:sp>`;
/** A rounded panel filled at 20% opacity — the tinted card a flyer puts
 *  behind a call to action. Marked decorative, as a careful author would. */
const SLIDE_SEE_THROUGH_PANEL = (x: number, y: number, cx: number, cy: number) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="35" name="Rectangle: Rounded Corners 35">${DECORATIVE}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(x, y, cx, cy)}<a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="156082"><a:alpha val="20000"/></a:srgbClr></a:solidFill></p:spPr><p:txBody><a:bodyPr/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;
/** A full-slide rectangle in a SHADED colour — a base colour with the
 *  modifiers PowerPoint writes for "Darker 50%" (lumMod 50000) and the like.
 *  Marked decorative; stands in for a shaded slide background. */
const SLIDE_SHADED_BACKDROP = (hex: string, modifiers: string) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="37" name="Rectangle 37">${DECORATIVE}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(0, 0, 12192000, 6858000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${hex}">${modifiers}</a:srgbClr></a:solidFill></p:spPr><p:txBody><a:bodyPr/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;
/** One 28-point line in a text box on that backdrop. */
const SHADED_SLIDE = (modifiers: string, textHex: string) =>
  SLIDE_SHADED_BACKDROP("5B9BD5", modifiers) +
  SLIDE_TEXT_BOX(
    45,
    SLIDE_RUN("25% did not identify a category", 2800, false, textHex),
    4500000,
    2400000,
    6500000,
    1200000,
  );
/** The same rounded panel over a two-stop gradient — nothing a contrast
 *  check can reduce to one colour. Marked decorative. */
const SLIDE_GRADIENT_PANEL = (x: number, y: number, cx: number, cy: number) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="36" name="Rectangle 36">${DECORATIVE}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(x, y, cx, cy)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="DCEBF2"/></a:gs><a:gs pos="100000"><a:srgbClr val="7FB2C9"/></a:gs></a:gsLst><a:lin ang="5400000" scaled="1"/></a:gradFill></p:spPr><p:txBody><a:bodyPr/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;
/** A link that asks to be drawn in its text's colour — PowerPoint 2019's
 *  mark, which earlier versions ignore and draw in the theme's link colour. */
const SLIDE_LINK_RUN = (text: string, sz: number, colorHex: string) =>
  `<a:r><a:rPr lang="en-US" sz="${sz}"><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill><a:hlinkClick xmlns:r="${PPT_REL}" r:id="rIdLink"><a:extLst><a:ext uri="{A12FA001-AC4F-418D-AE19-62706E023703}"><ahyp:hlinkClr xmlns:ahyp="http://schemas.microsoft.com/office/drawing/2018/hyperlinkcolor" val="tx"/></a:ext></a:extLst></a:hlinkClick></a:rPr><a:t>${text}</a:t></a:r>`;
/** A Word paragraph whose first words alone are bold, at 14 point. */
const DOCX_LEAD_IN = (lead: string, rest: string) =>
  `<w:p><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${lead}</w:t></w:r><w:r><w:rPr><w:sz w:val="28"/></w:rPr><w:t>${rest}</w:t></w:r></w:p>`;
/** The contrast slide the see-through traps share: a dark title on white,
 *  checked and passing, beside one 16-point line on a panel. */
const PANEL_SLIDE = (panel: string, line: string) =>
  SLIDE_COLORED_TITLE("Join the Study", "1A1A1A", 600000, 500000, 9000000, 1200000) +
  panel +
  SLIDE_TEXT_BOX(44, line, 5400000, 2700000, 3400000, 1000000);
const PANEL_AT = [5100000, 2400000, 4000000, 3000000] as const;
/** A sentence whose first words alone are bold, at 16 point: emphasis at the
 *  start of a bullet, not a heading. */
const SLIDE_LEAD_IN = (id: number, lead: string, rest: string, y: number) =>
  SLIDE_TEXT_BOX(
    id,
    SLIDE_RUN(lead, 1600, true) + SLIDE_RUN(rest, 1600),
    1400000,
    y,
    6000000,
    800000,
  );
/** A drawn arrow with no text (2026-11-12). `props` is the inner XML of its
 *  non-visual properties — empty, or DECORATIVE. */
const SLIDE_DRAWN_SHAPE = (props: string) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="40" name="Arrow: Right 3">${props}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(4000000, 4200000, 1800000, 700000)}<a:prstGeom prst="rightArrow"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="1F3864"/></a:solidFill></p:spPr><p:txBody><a:bodyPr/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;
const DOCX_DRAWN_SHAPE = (id: number, name: string) =>
  `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="457200" cy="685800"/><wp:docPr id="${id}" name="${name}"/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:cNvSpPr/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="457200" cy="685800"/></a:xfrm><a:prstGeom prst="downArrow"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="1F3864"/></a:solidFill></wps:spPr><wps:bodyPr/></wps:wsp></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
/** Does the verdict name `sc` against `category`? */
const names = (r: AnalysisResult, sc: string, category: string): boolean =>
  !!(
    r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
  ).conformance?.failures?.some(
    (f) => String(f.sc ?? "") === sc && String(f.category ?? "") === category,
  );
/** Does the verdict name ANY criterion against `category`? */
const accused = (r: AnalysisResult, category: string): boolean =>
  !!(
    r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
  ).conformance?.failures?.some((f) => String(f.category ?? "") === category);
const allFindings = (r: AnalysisResult) => r.categories.flatMap((c) => c.findings).join("\n");
/** An empty text box as the budget form of 2026-12-07 had it: Excel's name
 *  for a text box, a pale fill and an outline, a body with one empty
 *  paragraph, and no txBox mark on the shape. */
const EMPTY_TEXT_BOX = (
  row: number,
  opts: { name?: string; marked?: boolean; drawn?: boolean } = {},
): string => {
  const A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
  if (opts.marked) {
    // The same box as Excel marks one it inserts as a text box (txBox="1"),
    // under a name that says nothing; `drawn: false` gives it no fill and no
    // outline, so it paints nothing at all.
    const paint =
      opts.drawn === false
        ? `<a:noFill ${A}/><a:ln ${A}><a:noFill/></a:ln>`
        : `<a:solidFill ${A}><a:srgbClr val="DCE6F1"/></a:solidFill><a:ln ${A} w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln>`;
    return `<oneCellAnchor><from><col>0</col><colOff>9525</colOff><row>${row}</row><rowOff>0</rowOff></from><ext cx="6096000" cy="914400"/><sp macro="" textlink=""><nvSpPr><cNvPr id="2" name="${opts.name ?? "Notes"}"/><cNvSpPr txBox="1"/></nvSpPr><spPr><a:prstGeom ${A} prst="rect"><a:avLst/></a:prstGeom>${paint}</spPr><txBody><a:bodyPr ${A} wrap="square" anchor="t"/><a:lstStyle ${A}/><a:p ${A}><a:endParaRPr/></a:p></txBody></sp><clientData/></oneCellAnchor>`;
  }
  return `<oneCellAnchor><from><col>0</col><colOff>9525</colOff><row>${row}</row><rowOff>0</rowOff></from><ext cx="6096000" cy="914400"/><sp macro="" textlink=""><nvSpPr><cNvPr id="2" name="TextBox 1"/><cNvSpPr/></nvSpPr><spPr><a:prstGeom ${A} prst="rect"><a:avLst/></a:prstGeom><a:solidFill ${A}><a:srgbClr val="DCE6F1"/></a:solidFill><a:ln ${A} w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></spPr><txBody><a:bodyPr ${A} wrap="square" anchor="t"/><a:lstStyle ${A}/><a:p ${A}><a:endParaRPr/></a:p></txBody></sp><clientData/></oneCellAnchor>`;
};

/** A styles part with three cell formats: 0 the default, 1 a font of the
 *  given colour on a solid white fill, 2 a bold default font. */
const FONT_ON_WHITE_FILL = (fontArgb: string): string =>
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="${fontArgb}"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellXfs count="3"><xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/><xf fontId="2" fillId="0" borderId="0" applyFont="1"/></cellXfs></styleSheet>`;

/** The orchard budget the two white-text traps share: three years across,
 *  of which the last two columns (C and D) take the format under test. */
const ORCHARD_BUDGET_ROWS = [
  ["Cost", "Year 1", "Year 2", "Year 3"],
  ["Saplings", "1,200", "0", "0"],
  ["Ladders", "340", "0", "0"],
  ["Netting", "275", "0", "0"],
];
const ORCHARD_BUDGET_STYLE = (ref: string): number | undefined =>
  /^[CD]/.test(ref) ? 1 : /1$/.test(ref) ? 2 : undefined;

/** The check the three undescribed-drawn-shape traps share (2026-11-12). */
const drawnShapeFails = (r: AnalysisResult, route: RegExp): string | null => {
  const c = cat("alt_text")(r);
  if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0 — the drawn shape was not counted`;
  const f = c.findings.join(" ");
  if (!/drawn shape with no text/.test(f)) return "the finding does not say it is a drawn shape";
  if (!/Mark as decorative/.test(f) || !route.test(f))
    return "the finding does not name both fixes and where to find them";
  return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
};
const noAccusation = (r: AnalysisResult): string | null => {
  const bad = r.categories.filter((c) => c.severity === "Critical" || c.severity === "Moderate");
  return bad.length ? `accused of ${bad.map((c) => c.id).join(", ")}` : null;
};

/** THE TABLE-HEADER PARITY TRUTH (2026-10-05), asserted identically on every
 *  format's unheadered-table trap — the PDF battery's included. A data table
 *  whose header row is not marked fails WCAG 1.3.1 the same way in any
 *  format, so it must score exactly UNHEADERED_DATA_TABLE_SCORE (Moderate),
 *  an otherwise-clean file must therefore cap at 79/C, and the verdict must
 *  name 1.3.1 against table_markup. Until that date the same table scored
 *  30/Critical in Word and PowerPoint (→ 69/D), 45 in PDF (→ 79/C) and 70/
 *  Minor in Excel (→ 89/B) — found when a real Word agenda graded D for one
 *  unheadered roll-call table. `wholeDocument: false` for a trap that carries
 *  other designed defects, where only the table's own numbers are comparable. */
const unheaderedTableParity = (
  r: AnalysisResult,
  opts: { wholeDocument: boolean },
): string | null => {
  const c = cat("table_markup")(r);
  if (!c || c.score === null) return "table_markup unscored";
  if (c.score !== UNHEADERED_DATA_TABLE_SCORE)
    return `an unheadered data table scored ${c.score}, not the ${UNHEADERED_DATA_TABLE_SCORE} every format must give it`;
  if (c.severity !== "Moderate") return `table_markup severity ${c.severity}, not Moderate`;
  if (opts.wholeDocument && (r.overallScore !== 79 || r.grade !== "C"))
    return `an otherwise-clean file graded ${r.overallScore}/${r.grade}, not the Moderate ceiling 79/C`;
  const failing = (
    r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
  ).conformance?.failures?.some(
    (f) => String(f.sc ?? "") === "1.3.1" && String(f.category ?? "") === "table_markup",
  );
  return failing ? null : "points lost with no 1.3.1 failure attributed to table_markup";
};

/** The Best Practices claim, asserted the same way in both batteries: a
 *  document can satisfy WCAG 2.1 completely and still have work worth doing.
 *  Nothing Critical or Moderate, an A-band score, no conformance failure —
 *  and at least three findings that carry a not-scored prefix. The floor is
 *  safe only because EVERY designed defect is also named in `needles` —
 *  without that, an unrelated future advisory could hold the count at three
 *  while one of the designed ones quietly stopped firing. Any defect added
 *  to one of these samples must get a needle of its own too. */
const bestPracticeDebtCheck = (r: AnalysisResult, needles: string[]): string | null => {
  const bad = r.categories.filter((c) => c.severity === "Critical" || c.severity === "Moderate");
  if (bad.length)
    return `WCAG-clean document accused of ${bad.map((c) => `${c.id}(${c.severity})`).join(", ")}`;
  if (r.overallScore < 90)
    return `score ${r.overallScore} is below the A band (90) — best-practice debt must not move the grade`;
  // The /trust chip for these traps reads "HELD · SCORED 100" — a literal
  // the gate must back, or the trust page states a number nothing checks.
  if (r.overallScore !== 100)
    return `scored ${r.overallScore}, but the trust-page chip claims SCORED 100`;
  const failures = r.conformance?.failures ?? [];
  if (failures.length)
    return `conformance failures present: ${failures.map((f) => f.sc).join(", ")}`;
  const notScored = r.categories
    .flatMap((c) => c.findings)
    .filter((f) => /^(pdf\/ua only|advisory|note) — not scored/i.test(f.trim()));
  if (notScored.length < 3)
    return `expected at least 3 not-scored items, found ${notScored.length}`;
  const all = notScored.join("\n").toLowerCase();
  for (const needle of needles) {
    if (!all.includes(needle)) return `missing the designed advisory: ${needle}`;
  }
  return null;
};

/** Twelve section titles for the overwhelmed-outline traps (231/232). */
const OUTLINE_SECTIONS = [
  "Mission",
  "Board Members",
  "Committees",
  "Grants Administration",
  "Research and Analysis",
  "Information Systems",
  "Funding Initiatives",
  "Reentry Services",
  "Violence Prevention",
  "Victim Services",
  "Training Programs",
  "Financial Summary",
];

/** A paragraph in the named paragraph style, with nothing set on its run. */
const STYLED_P = (styleId: string, text: string) =>
  `<w:p><w:pPr><w:pStyle w:val="${styleId}"/></w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
/** A paragraph whose one run carries the named character style and no
 *  formatting of its own. */
const CHAR_STYLED_P = (styleId: string, text: string) =>
  `<w:p><w:r><w:rPr><w:rStyle w:val="${styleId}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
/** Styles for the styled-heading traps (2026-12-04):
 *   SectionHead — a paragraph style, 18 pt, based on BoldBase, which is bold:
 *                 bold and large only once the chain is followed;
 *   TitleText   — a character style, 16 pt, based on StrongBase, which is bold;
 *   ChapterHead — bold and large AND an outline level: a real heading style;
 *   NoteLine    — bold at body size (11 pt). */
const SECTION_HEAD_STYLES =
  `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/></w:rPr></w:style>` +
  `<w:style w:type="paragraph" w:styleId="BoldBase"><w:name w:val="Bold Base"/><w:basedOn w:val="Normal"/><w:rPr><w:b/></w:rPr></w:style>` +
  `<w:style w:type="paragraph" w:styleId="SectionHead"><w:name w:val="Section Head"/><w:basedOn w:val="BoldBase"/><w:rPr><w:sz w:val="36"/></w:rPr></w:style>` +
  `<w:style w:type="character" w:styleId="StrongBase"><w:name w:val="Strong Base"/><w:rPr><w:b/></w:rPr></w:style>` +
  `<w:style w:type="character" w:styleId="TitleText"><w:name w:val="Title Text"/><w:basedOn w:val="StrongBase"/><w:rPr><w:sz w:val="32"/></w:rPr></w:style>` +
  `<w:style w:type="paragraph" w:styleId="ChapterHead"><w:name w:val="Chapter Head"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>` +
  `<w:style w:type="paragraph" w:styleId="NoteLine"><w:name w:val="Note Line"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="22"/></w:rPr></w:style>`;

/** A picture as Word writes one: an inline drawing whose payload is a
 *  pic:pic (the DRAWING helper above writes only the outer wp:docPr). */
const PICTURE_DRAWING = (id: number, descr?: string) =>
  `<w:drawing><wp:inline><wp:extent cx="900000" cy="600000"/><wp:docPr id="${id}" name="Picture ${id}"${descr === undefined ? "" : ` descr="${descr}"`}/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill/><pic:spPr/></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>`;
/** A text box (a drawn shape holding paragraphs) — `inner` is the body XML
 *  inside it, which may itself hold a picture. */
const TEXT_BOX = (id: number, inner: string) =>
  `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="2000000" cy="900000"/><wp:docPr id="${id}" name="Text Box ${id}"/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:cNvSpPr txBox="1"/><wps:spPr/><wps:txbx><w:txbxContent>${inner}</w:txbxContent></wps:txbx><wps:bodyPr/></wps:wsp></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
/** Run content marked as a tracked deletion that has not been accepted. */
const TRACKED_DELETION = (runs: string) =>
  `<w:del w:id="901" w:author="Reviewer" w:date="2026-11-30T09:00:00Z">${runs}</w:del>`;

/** An office template's own style for the organisation's name on the first
 *  line: bold, 14 point, centred — and not a heading style. */
const LETTERHEAD_STYLE =
  `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="24"/></w:rPr></w:style>` +
  `<w:style w:type="paragraph" w:customStyle="1" w:styleId="LetterheadLine"><w:name w:val="Letterhead Line"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>`;

const TOOLS = ["Gloves", "Spades", "Watering cans", "Compost"];
/** A list mark, a TAB, the words, hanging indent: a list typed with Tab. */
const TYPED_TAB_P = (mark: string, text: string) =>
  `<w:p><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:r><w:t>${mark}</w:t></w:r><w:r><w:tab/><w:t>${text}</w:t></w:r></w:p>`;
const toolListDocx = (items: string[]) =>
  docx([HEADING(1, "Garden Guide"), P(BODY_TEXT), ...items].join(""), {
    title: "Garden Guide",
    styles: true,
  });
const typedListCheck: Sample["check"] = (r) => {
  const c = cat("list_structure")(r);
  if (c?.score !== TYPED_LIST_FLOOR)
    return `list_structure ${c?.score}, not ${TYPED_LIST_FLOOR} — the typed list was missed`;
  if (!names(r, "1.3.1", "list_structure")) return "1.3.1 was not named";
  return r.overallScore === 79 && r.grade === "C"
    ? null
    : `graded ${r.overallScore}/${r.grade}, not 79/C`;
};
const styledNoticeDocx = (color: string) =>
  docx(
    [HEADING(1, "Garden Notice"), ...[1, 2, 3].map(() => STYLED_P("NoticeText", BODY_TEXT))].join(
      "",
    ),
    {
      title: "Garden Notice",
      stylesExtra: `<w:style w:type="paragraph" w:customStyle="1" w:styleId="NoticeText"><w:name w:val="Notice Text"/><w:rPr><w:color w:val="${color}"/></w:rPr></w:style>`,
    },
  );

// Hidden content and look-alike headings (2026-12-21, owner decision) ------
/** A picture with no description, a table with no header row and very pale
 *  text, each hidden the way Word hides it — or shown. */
const editorsNotesDocx = (hidden: boolean) => {
  const v = (rPr = "") =>
    hidden || rPr ? `<w:rPr>${rPr}${hidden ? "<w:vanish/>" : ""}</w:rPr>` : "";
  return docx(
    [
      HEADING(1, "Garden Guide"),
      P(BODY_TEXT),
      hidden ? DRAWING(7).replace("<wp:docPr ", '<wp:docPr hidden="1" ') : DRAWING(7),
      docxTable(false).replaceAll("<w:r><w:t>", `<w:r>${v()}<w:t>`),
      `<w:p><w:r>${v('<w:color w:val="DDDDDD"/>')}<w:t>Editors: check the dates before printing.</w:t></w:r></w:p>`,
      P(BODY_TEXT),
    ].join(""),
    { title: "Garden Guide", styles: true },
  );
};
const hideObject = (xml: string) => xml.replace(/<p:cNvPr /, '<p:cNvPr hidden="1" ');
const spareObjectsPptx = (hidden: boolean) => {
  const show = hidden ? hideObject : (xml: string) => xml;
  return pptx([
    SLIDE_TITLE("Garden Season") +
      SLIDE_BODY(BODY_TEXT) +
      show(SLIDE_PIC(7)) +
      show(
        SLIDE_TABLE(
          [
            ["Plot", "Fee"],
            ["North", "20"],
            ["South", "25"],
          ],
          false,
        ),
      ),
  ]);
};
const sparePictureXlsx = (hidden: boolean) =>
  xlsx(
    [
      {
        name: "Plot Fees",
        rows: [
          ["Plot", "Fee"],
          ["North", "20"],
          ["South", "25"],
        ],
        table: { name: "Fees", ref: "A1:B3", headerRowCount: 1 },
        shapes: `<oneCellAnchor><from><col>3</col><colOff>0</colOff><row>1</row><rowOff>0</rowOff></from><ext cx="952500" cy="952500"/><pic><nvPicPr><cNvPr id="2" name="Picture 1"${hidden ? ' hidden="1"' : ""}/><cNvPicPr/></nvPicPr><blipFill/><spPr/></pic><clientData/></oneCellAnchor>`,
      },
    ],
    { title: "Garden Plot Fees" },
  );
const BIG_BOLD = '<w:rPr><w:b/><w:sz w:val="28"/></w:rPr>';
const BOLD_NUMBERED = (text: string) => REAL_LIST_P(text).replace("<w:r>", `<w:r>${BIG_BOLD}`);
const LARGE = (text: string, halfPt: number, bold = false) =>
  `<w:p><w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:sz w:val="${halfPt}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
const largePrintDocx = (lineHalfPt: number) =>
  docx(
    [
      HEADING(1, "Large Print Garden Notice"),
      ...["Tools are free to borrow.", "Call before Friday.", "Bring your own gloves."].flatMap(
        (line) => [LARGE(BODY_TEXT, 36), LARGE(line, lineHalfPt, true)],
      ),
      LARGE(BODY_TEXT, 36),
    ].join(""),
    { title: "Large Print Garden Notice", styles: true },
  );
/** 100/A, with nothing named; `note` is the line that says what was left out. */
const cleared =
  (note?: [category: string, code: string]): Sample["check"] =>
  (r) => {
    const n = r.conformance?.failures?.length ?? 0;
    if (n > 0) return `${n} criteria named against a document with nothing wrong in it`;
    if (note && !hasCode(r, ...note)) return "the report does not say hidden content was left out";
    return r.overallScore === 100 && r.grade === "A"
      ? null
      : `graded ${r.overallScore}/${r.grade}, not 100/A`;
  };
// Pictures of pages and tables typed with tabs (2026-12-22, owner decision) --
/** A picture as big as the text area of a letter page with one-inch margins —
 *  how a scan lands in Word — or `inches` wide and tall. */
const PAGE_PICTURE = (id: number, descr: string, inches: [number, number] = [6.5, 8.4]) =>
  `<w:p><w:r>${PICTURE_DRAWING(id, descr)
    .replace('cx="900000"', `cx="${Math.round(inches[0] * 914400)}"`)
    .replace('cy="600000"', `cy="${Math.round(inches[1] * 914400)}"`)}</w:r></w:p>`;
const SLIDE_PICTURE = (id: number, descr: string) =>
  `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Picture ${id}" descr="${descr}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip/></p:blipFill><p:spPr>${XFRM(0, 0, 12192000, 6858000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
const TABBED = (cells: string[]) =>
  `<w:p><w:r>${cells.map((c) => `<w:t>${c}</w:t>`).join("<w:tab/>")}</w:r></w:p>`;
const HARVEST = [
  ["Crop", "June", "July", "August"],
  ["Beans", "12", "30", "18"],
  ["Squash", "4", "22", "35"],
  ["Tomatoes", "0", "16", "41"],
];
const picturesNotText =
  (code: string): Sample["check"] =>
  (r) => {
    const c = cat("text_extractability")(r);
    if (c?.score !== 0) return `text_extractability ${c?.score}, not 0 — the pictures were missed`;
    if (!hasCode(r, "text_extractability", code)) return "the finding does not say what they are";
    if (/always available to assistive technology/.test(allFindings(r)))
      return "the report still says the content is always available";
    if (!names(r, "1.1.1", "text_extractability")) return "1.1.1 was not named";
    return r.overallScore <= 69 ? null : `graded ${r.overallScore}/${r.grade}, above a D`;
  };
/** 100/A, and the lined-up text is mentioned only when `noted`. */
const linedUpText =
  (noted: boolean): Sample["check"] =>
  (r) => {
    if (hasCode(r, "table_markup", "docx.table_markup.typed_with_tabs") !== noted)
      return noted ? "the lined-up text was not mentioned" : "lined-up text was reported here";
    return cleared()(r);
  };
// Text marked with its own language, and words colored inside a cell (2026-12-23) --
/** A clinic notice in Polish. Its little words (do, na, da, no, o) are also
 *  Portuguese ones, and Polish is not a language the check can recognize. */
const POLISH_NOTICE = [
  "Przychodnia jest otwarta od poniedziałku do piątku. Zapraszamy do rejestracji na wizyty do lekarza i na badania.",
  "Pacjenci mogą przyjść do przychodni bez umówienia albo zadzwonić do rejestracji. Prosimy zabrać do gabinetu dokument i listę leków.",
  "Dojazd do przychodni jest możliwy autobusem do przystanku na rynku. Od przystanku do wejścia jest blisko, a do drzwi prowadzi podjazd.",
  "Wyniki badań wysyłamy do domu albo na adres podany do kontaktu. Pytania do lekarza można zostawić do końca tygodnia na kartce na recepcji.",
  "Do zobaczenia na wizycie. Do przychodni można przyjść do godziny szóstej, a na szczepienia do godziny piątej.",
];
const failsCriterion = (r: AnalysisResult, sc: string, category: string): boolean =>
  (r.conformance?.failures ?? []).some((f) => f.sc === sc && f.category === category);
const languageHolds =
  (format: "docx" | "pptx"): Sample["check"] =>
  (r) =>
    hasCode(r, "title_language", `${format}.title_language.language_mismatch`)
      ? "text marked with its own language was held against the document's language"
      : cleared()(r);
/** Rows of the orchard log; the last cell has a few words in a color of their
 *  own, the way Excel writes them. */
const INKED_ROWS = (argb: string) => [
  ["Plot", "Trees", "Notes"],
  ["North", "14", "All pruned"],
  [
    "South",
    "9",
    `<r><t xml:space="preserve">Pruned, but </t></r><r><rPr><sz val="11"/><color rgb="${argb}"/><name val="Calibri"/></rPr><t>two trees are sick</t></r>`,
  ],
];
/** Cell format 0: black text, no fill. Format 1: white text on a solid fill. */
const CELL_FORMATS = (fill: string) =>
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="${fill}"/></patternFill></fill></fills><borders count="1"><border/></borders><cellXfs count="2"><xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`;
// Text in another alphabet, and colors set by a rule (2026-12-23) --
/** A notice in Chinese about a village library, invented for this test. */
const CHINESE_NOTICE = [
  "图书馆每天开放，星期日除外，时间是上午九点到下午六点。所有的人都可以进来看书。",
  "图书可以借回家三个星期，杂志只能在大厅里看。如果您不能来，请给我们打电话，我们会把书送到您的家里。",
  "星期六上午有给孩子们的读书会，不用报名就可以来。大门在花园的一边，那里有坡道，也有电梯到二楼。",
];
/** A notice in Russian, and the English of it, for a bilingual page. */
const RUSSIAN_LINES = [
  "Библиотека работает каждый день, кроме воскресенья, с девяти утра до шести вечера.",
  "Книги можно брать домой на три недели, а журналы только читать в зале.",
  "Если вы не можете прийти сами, позвоните нам, и мы привезем книги к вам домой.",
];
const ENGLISH_LINES = [
  "The library is open every day except Sunday, from nine in the morning until six.",
  "Books may be taken home for three weeks, and magazines are read in the hall.",
  "If you cannot come yourself, please call us and we will bring the books to you.",
];
const P_EAST_ASIAN = (text: string, lang: string) =>
  `<w:p><w:r><w:rPr><w:rFonts w:hint="eastAsia"/><w:lang w:eastAsia="${lang}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
const otherAlphabet =
  (format: "docx" | "pptx", expected: boolean): Sample["check"] =>
  (r) => {
    const said = hasCode(r, "title_language", `${format}.title_language.language_other_alphabet`);
    if (!expected)
      return said ? "the document was told its alphabet does not match its language" : cleared()(r);
    if (!said) return "text in another alphabet declared as English was not reported";
    return failsCriterion(r, "3.1.1", "title_language") ? null : "3.1.1 was not named";
  };
/** The orchard log whose first row is white text with no fill of its own. A
 *  rule paints that row: `look` is what the rule applies. */
const ruledXlsx = (look: string) =>
  xlsx(
    [
      {
        name: "Orchard Log",
        rows: [
          ["Plot", "Trees", "Notes"],
          ["North", "14", "All pruned"],
          ["South", "9", "Two are sick"],
        ],
        rulesXml:
          '<conditionalFormatting sqref="A1:C1"><cfRule type="expression" dxfId="0" priority="1"><formula>ROW()=1</formula></cfRule></conditionalFormatting>',
      },
    ],
    {
      title: "Orchard Log",
      stylesXml: CELL_FORMATS("FFFFFFFF")
        .replace('<xf fontId="1" fillId="2"', '<xf fontId="1" fillId="0"')
        .replace("</styleSheet>", `<dxfs count="1"><dxf>${look}</dxf></dxfs></styleSheet>`),
      styleOf: (ref) => (/^[A-C]1$/.test(ref) ? 1 : 0),
    },
  );
const inkedXlsx = (argb: string, fill?: string) =>
  xlsx([{ name: "Orchard Log", rows: INKED_ROWS(argb) }], {
    title: "Orchard Log",
    stylesXml: CELL_FORMATS(fill ?? "FFFFFFFF"),
    styleOf: (ref) => (fill && ref === "C3" ? 1 : 0),
  });
/** A garden log of 120 small tables; `missing` of them have no header row. */
const manyTablesDocx = (missing: number) =>
  docx(
    [
      HEADING(1, "Garden Log"),
      ...Array.from({ length: 120 }, (_, i) => P(BODY_TEXT) + docxTable(i >= missing)),
    ].join(""),
    { title: "Garden Log", styles: true },
  );
const allNamed =
  (...wanted: [sc: string, category: string][]): Sample["check"] =>
  (r) => {
    const missed = wanted.filter(([sc, category]) => !names(r, sc, category));
    if (missed.length > 0) return `not named: ${missed.map((m) => m.join(" ")).join(", ")}`;
    return r.overallScore < 90 ? null : `graded ${r.overallScore}/${r.grade}, an A`;
  };

/** The refusal a file with an unreadable part must get (2027-01-01). */
const refusedUnread =
  (says: RegExp) =>
  (e: { code?: string; message: string }): string | null => {
    if (e.code !== "OFFICE_PARTLY_UNREADABLE") return `refused with code ${e.code}: ${e.message}`;
    return says.test(e.message) ? null : `the refusal does not say why: ${e.message}`;
  };
const headerLogoDocx = () =>
  docx([HEADING(1, "Orchard Committee Report"), P(BODY_TEXT), P(BODY_TEXT)].join(""), {
    title: "Orchard Committee Report",
    styles: true,
    headerXml: DRAWING(1),
  });
/** One sheet with one picture that has no description. */
const pictureXlsx = async () =>
  rewritePackage(
    await xlsx([{ name: "Counts", rows: [["Orchard", "Crates"]], pictures: ["Picture"] }], {
      title: "Orchard Counts",
    }),
    (name, xml) =>
      /drawings\/drawing1\.xml$/.test(name) ? xml.replace(/ descr="[^"]*"/, "") : xml,
  );

const SAMPLES: Sample[] = [
  {
    file: "synthetic-101-docx-bold-fake-headings.docx",
    truth:
      "The Word classic: section titles that are just bold 16-point text, never a Heading style. Invisible to a screen reader's outline — must be named as fake headings.",
    build: () =>
      docx(
        [
          FAKE_HEADING("Introduction"),
          P(BODY_TEXT),
          FAKE_HEADING("Findings"),
          P(BODY_TEXT),
          FAKE_HEADING("Recommendations"),
          P(BODY_TEXT),
        ].join(""),
      ),
    check: (r) =>
      /formatted to look like headings/i.test(allFindings(r))
        ? null
        : "bold fake headings not named",
  },
  {
    file: "synthetic-102-docx-styles-good-twin.docx",
    truth:
      "The same document using real Heading styles. Word used the way the training says must earn a clean report.",
    build: () =>
      docx(
        [
          HEADING(1, "Introduction"),
          P(BODY_TEXT),
          HEADING(2, "Findings"),
          P(BODY_TEXT),
          HEADING(2, "Recommendations"),
          P(BODY_TEXT),
        ].join(""),
      ),
    check: (r) => {
      if (!/Heading/i.test(allFindings(r)) && cat("heading_structure")(r)?.score !== 100)
        return `heading category ${cat("heading_structure")(r)?.score}`;
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-103-docx-images-no-alt.docx",
    truth: "Two pictures whose alt-text panel was never opened. The census must read 0 of 2.",
    build: () => docx([P(BODY_TEXT), DRAWING(1), DRAWING(2)].join("")),
    check: (r) => {
      if (!/0 of 2 meaningful image\(s\) have alt text/i.test(allFindings(r)))
        return "census did not read 0 of 2";
      // Where to fix it (2026-12-03): each picture by its Selection Pane name.
      const places = (cat("alt_text")(r)?.findingDetails ?? [])
        .filter((d) => d.code === "docx.alt_text.where_image")
        .map((d) => d.office?.name);
      return places.join(",") === "Picture 1,Picture 2" ? null : `placed: ${places.join(",")}`;
    },
  },
  {
    file: "synthetic-104-docx-images-alt-twin.docx",
    truth:
      "The same two pictures, both described. The census must read 2 of 2, with no accusation.",
    build: () =>
      docx(
        [
          P(BODY_TEXT),
          DRAWING(1, "A bar chart of program enrollment by county."),
          DRAWING(2, "Staff photo from the annual training day."),
        ].join(""),
      ),
    check: (r) => {
      if (!/2 of 2 meaningful image\(s\) have alt text/i.test(allFindings(r)))
        return "census did not read 2 of 2";
      const alt = cat("alt_text")(r);
      if (alt && (alt.severity === "Critical" || alt.severity === "Moderate"))
        return `described images still accused: ${alt.severity}`;
      return null;
    },
  },
  {
    file: "synthetic-105-docx-table-headerless.docx",
    truth:
      "A data table whose header row is not marked as one — Word's repeat-header checkbox never ticked. The table must score exactly the one value every format gives an unheadered data table (Moderate), the otherwise-clean file must cap at 79/C, and the verdict must name WCAG 1.3.1. Until 2026-10-05 it scored 30/Critical here and capped the file at 69/D — a grade the same table never reached as a PDF.",
    build: () => docx([P(BODY_TEXT), docxTable(false)].join("")),
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  {
    file: "synthetic-106-docx-table-header-twin.docx",
    truth: "The same table with the header row properly marked. Must pass clean.",
    build: () => docx([P(BODY_TEXT), docxTable(true)].join("")),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (c && c.score !== null && c.score < 100) return `marked header still docked (${c.score})`;
      return null;
    },
  },
  {
    file: "synthetic-107-docx-untitled.docx",
    truth:
      "A document that was never given a title — screen readers announce the filename instead. The missing title must be named.",
    build: () => docx([HEADING(1, "Contents Inside"), P(BODY_TEXT)].join(""), { title: null }),
    check: (r) =>
      /No document title is set/i.test(allFindings(r)) ? null : "missing title not named",
  },
  {
    file: "synthetic-108-docx-titled-twin.docx",
    truth: "The same document with a proper title set. Must not be accused of missing one.",
    build: () =>
      docx([HEADING(1, "Contents Inside"), P(BODY_TEXT)].join(""), {
        title: "Program Guidance Memo",
      }),
    check: (r) =>
      /No document title is set/i.test(allFindings(r)) ? "a set title was reported missing" : null,
  },
  {
    file: "synthetic-109-pptx-untitled-slides.pptx",
    truth:
      "Slides with no title placeholder. NOT a confirmed WCAG 2.1 A/AA failure — no A/AA criterion requires a heading to EXIST (that is 2.4.10 Section Headings, Level AAA), and this battery's own conformance gate has always declined to assert 1.3.1 here — so since the legal-only sweep (2026-08-29) it must score 100 while the advisory still names every untitled slide.",
    build: () => pptx([SLIDE_BODY(BODY_TEXT), SLIDE_BODY(BODY_TEXT)]),
    check: (r) => {
      const t = allFindings(r);
      if (!/Advisory — not scored:.*no slide title\b/is.test(t))
        return "untitled slides not reported as advisory";
      const c = cat("slide_titles")(r);
      if (c && c.score !== null && c.score < 100)
        return `untitled slides docked (${c.score}) — not a confirmed WCAG failure`;
      return null;
    },
  },
  {
    file: "synthetic-110-pptx-titled-twin.pptx",
    truth: "The same two slides with real title placeholders. Slide titles must pass clean.",
    build: () =>
      pptx([
        SLIDE_TITLE("Program Overview") + SLIDE_BODY(BODY_TEXT),
        SLIDE_TITLE("Next Steps") + SLIDE_BODY(BODY_TEXT),
      ]),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (c && c.score !== null && c.score < 100) return `titled slides docked (${c.score})`;
      return null;
    },
  },
  {
    file: "synthetic-111-pptx-image-no-alt.pptx",
    truth: "A slide picture with no description. The presentation's alt-text check must ding it.",
    build: () => pptx([SLIDE_TITLE("Our Team") + SLIDE_BODY(BODY_TEXT) + SLIDE_PIC(7)]),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score === null) return "alt_text unscored despite an image";
      if (c.score >= 100) return "undescribed slide picture scored 100";
      // Where to fix it (2026-12-03): the slide and the picture's name.
      const place = (c.findingDetails ?? []).find((d) => d.code === "pptx.alt_text.where_image");
      return place?.text.startsWith("Where: Slide 1 · Picture 7.")
        ? null
        : `placed: ${place?.text ?? "nowhere"}`;
    },
  },
  {
    file: "synthetic-112-pptx-image-alt-twin.pptx",
    truth: "The same picture, described. Must pass clean.",
    build: () =>
      pptx([
        SLIDE_TITLE("Our Team") +
          SLIDE_BODY(BODY_TEXT) +
          SLIDE_PIC(7, "The outreach team at the county fair booth."),
      ]),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (c && c.score !== null && c.score < 100) return `described picture docked (${c.score})`;
      return null;
    },
  },
  {
    file: "synthetic-113-xlsx-default-sheet-names.xlsx",
    truth:
      "Workbook keeping Excel's default sheet names. Whether 'Sheet1' fails 2.4.6 is a judgment about label quality, not a mechanical WCAG 2.1 failure — so since the legal-only sweep (2026-08-29) it must score 100 while the advisory still tells the author to rename every default-named sheet.",
    build: () =>
      xlsx([
        {
          name: "Sheet1",
          rows: [
            ["Category", "Amount"],
            ["Training", "12400"],
          ],
        },
        { name: "Sheet2", rows: [["Notes"], ["See sheet one"]] },
      ]),
    check: (r) => {
      const t = allFindings(r);
      if (!/Advisory — not scored:.*rename "Sheet1"/is.test(t))
        return "default sheet names not reported as advisory";
      const c = cat("sheet_names")(r);
      if (c && c.score !== null && c.score < 100)
        return `default names docked (${c.score}) — label quality is not a WCAG 2.1 failure`;
      return null;
    },
  },
  {
    file: "synthetic-114-xlsx-named-sheets-twin.xlsx",
    truth: "The same workbook with descriptive sheet names. Must pass clean.",
    build: () =>
      xlsx([
        {
          name: "Budget 2026",
          rows: [
            ["Category", "Amount"],
            ["Training", "12400"],
          ],
        },
        { name: "Reading Notes", rows: [["Notes"], ["See the budget sheet"]] },
      ]),
    check: (r) => {
      const c = cat("sheet_names")(r);
      if (c && c.score !== null && c.score < 100) return `descriptive names docked (${c.score})`;
      return null;
    },
  },
  {
    file: "synthetic-115-xlsx-untitled.xlsx",
    truth:
      "A workbook with no document title set. The title check must notice, exactly as it does for Word and PDF.",
    build: () =>
      xlsx(
        [
          {
            name: "Budget 2026",
            rows: [
              ["Category", "Amount"],
              ["Training", "12400"],
            ],
          },
        ],
        {
          title: null,
        },
      ),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      return c.score < 100 ? null : "missing workbook title scored 100";
    },
  },
  {
    file: "synthetic-126-docx-wcag-clean-bp-debt.docx",
    truth:
      "A Word document that satisfies WCAG 2.1 outright — titled, language-declared, real Heading styles, a bordered data table with its header row marked, no images to describe — and still carries best-practice work: the outline skips a level (Heading 1 -> Heading 3), the header row is one merged cell spanning both columns, and three blank paragraphs stand in for spacing. None of the three is a WCAG 2.1 failure, so none may move the score; each must still be reported with a not-scored prefix.",
    build: () =>
      docx(
        [
          HEADING(1, "Annual Program Report"),
          P(BODY_TEXT),
          HEADING(3, "Program Enrollment"),
          P(BODY_TEXT),
          docxMergedHeaderTable(),
          EMPTY_P,
          EMPTY_P,
          EMPTY_P,
          HEADING(3, "Next Steps"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Annual Program Report 2026", styles: true },
      ),
    check: (r) =>
      bestPracticeDebtCheck(r, [
        "skip a heading level",
        "merged cell(s)",
        "consecutive empty paragraphs",
      ]),
  },
  {
    file: "synthetic-128-docx-empty-headings.docx",
    truth:
      "Three Heading-styled blank lines used as spacing, among real headings. SCORED since 2026-08-31: a heading style applied to a blank line announces a section that does not exist — structure conveyed by presentation that represents no real relationship, which is WCAG 1.3.1 (Level A) itself. heading_structure must lose points AND the conformance verdict must name 1.3.1. Reporting it without scoring it, or scoring it without naming the criterion, both fail this trap. (Deliberately NOT cited as W3C failure F43: every F43 example is heading markup on VISIBLE text, and W3C publishes no failure technique for an empty heading — the scorer says so in its own comment, and this truth must not contradict it.)",
    build: () =>
      docx(
        [
          HEADING(1, "Annual Program Report"),
          P(BODY_TEXT),
          EMPTY_HEADING(2),
          HEADING(2, "Program Enrollment"),
          P(BODY_TEXT),
          EMPTY_HEADING(2),
          EMPTY_HEADING(3),
          HEADING(2, "Next Steps"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Annual Program Report 2026", styles: true },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (!c || c.score === null) return "heading_structure unscored";
      // EXACT since 2026-12-04. "Lost points, and not more than 30" let the
      // deduction be halved without this trap noticing — the ledger row for
      // this very file moved and the battery stayed green. Three empty
      // headings cost 10 points each. (Not a proof of the 30-point cap: three
      // cost exactly 30 with or without it. The cap is covered at n=3/8/40 in
      // docxScorer.test.)
      if (c.score !== 70)
        return `three empty headings must cost 30 points and leave 70 (got ${c.score})`;
      if (r.overallScore !== 89 || r.grade !== "B")
        return `graded ${r.overallScore}/${r.grade}, not 89/B`;
      if (!/contain no text/i.test(allFindings(r))) return "the empty headings are not named";
      // Only a named criterion may move a score (the legal-basis rule).
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "1.3.1" && String(f.category ?? "") === "heading_structure",
      );
      return failing ? null : "score moved with no 1.3.1 failure attributed to heading_structure";
    },
  },
  {
    file: "synthetic-130-docx-picture-headings-not-blank.docx",
    truth:
      "Headings whose content is a described picture (an agency letterhead) or a symbol glyph. Neither carries a w:t element, so both LOOK empty to a naive text check — and on 2026-08-31 the newly scored empty-heading rule accused exactly this document of a WCAG 1.3.1 failure while grading it A and reporting no headings at all. A heading holding real content must never be called a blank line: no accusation, and no points lost.",
    build: () =>
      docx(
        [
          IMAGE_HEADING(1, 1, "County Health Department bulletin masthead"),
          P(BODY_TEXT),
          HEADING(2, "Enrollment"),
          P(BODY_TEXT),
          SYMBOL_HEADING(2),
          P(BODY_TEXT),
        ].join(""),
        { title: "Agency Bulletin", styles: true },
      ),
    check: (r) => {
      if (/contain no text/i.test(allFindings(r)))
        return "a heading holding a picture or a symbol was called a blank line";
      const fails =
        (
          r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
        ).conformance?.failures?.filter((f) => String(f.category ?? "") === "heading_structure") ??
        [];
      if (fails.length > 0)
        return `accused of ${fails.length} heading failure(s) it did not commit`;
      const c = cat("heading_structure")(r);
      // The scorer and the verdict must agree the category was assessed.
      if (c && c.score !== null && c.score < 100)
        return `lost points for headings that carry content (${c.score})`;
      // Not merely unaccused: the picture heading must be USED. Its alt text
      // becomes the heading's text, so the outline starts at level 1 with the
      // masthead's description — proving the heading was counted as a heading
      // rather than quietly dropped, which would make the outline read as
      // starting one level down.
      const f = allFindings(r);
      if (!/County Health Department bulletin masthead/.test(f))
        return "the described picture heading is missing from the outline — its alt text never became the heading's text";
      return null;
    },
  },
  {
    file: "synthetic-142-docx-vague-link-text.docx",
    truth:
      'Two links reading "click here" and "read more". THIS MUST NOT MOVE THE SCORE. WCAG 2.4.4 Link Purpose (Level A) is satisfied by the link text together with its programmatically determined context — the sentence around it — which no text-only check can weigh; judging the text alone is 2.4.9, Level AAA, outside the legal minimum. The PDF scorer adopted that rule in the 2026-08-29 legal-only sweep and the three Office scorers did not, so until 2026-08-31 this exact document scored link_quality 0, severity Critical, capping the whole file at D, with the verdict naming NO criterion at all — against the promise that every finding names the WCAG rule behind it. Neither corpus gate could see it: legal-basis needs a control document with weak link text (there was none, until this one) and best-practice-basis needs a failing criterion (there was none). link_quality must score 100, the advisory must still name the links, and no criterion may be asserted.',
    build: () =>
      docx(
        [HEADING(1, "How to Apply"), LINK("rH1", "click here"), LINK("rH2", "read more")].join(""),
        {
          title: "How to Apply",
          styles: true,
          hyperlinks: [
            { id: "rH1", target: "https://example.illinois.gov/apply" },
            { id: "rH2", target: "https://example.illinois.gov/eligibility" },
          ],
        },
      ),
    check: (r) => {
      const c = cat("link_quality")(r);
      if (!c || c.score === null) return "link_quality unscored";
      if (c.score !== 100)
        return `weak link TEXT took ${100 - c.score} points; 2.4.4 lets context supply a link's purpose, so it may only be reported`;
      const f = allFindings(r);
      if (!/Advisory — not scored against you: 2 link\(s\) use non-descriptive text/.test(f))
        return "the weak link text is not reported at all — unscored must never mean unmentioned";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.filter((x) => String(x.category ?? "") === "link_quality");
      return failing && failing.length > 0
        ? `asserted ${failing.map((x) => x.sc).join(", ")} against link text a machine cannot judge`
        : null;
    },
  },
  {
    file: "synthetic-143-docx-unnamed-link.docx",
    truth:
      "One link with NO link text at all beside one descriptive link. This IS scored: a link is a user interface component, and WCAG 4.1.2 Name, Role, Value (Level A) requires every one of them to carry a programmatically determinable name — with no text there is no name, and no surrounding sentence can supply one, which is what separates this from the vague-text case in trap 142. link_quality must lose points (one of two links, so 50) and the verdict must name 4.1.2.",
    build: () =>
      docx(
        [HEADING(1, "How to Apply"), LINK("rH1", ""), LINK("rH2", "the eligibility rules")].join(
          "",
        ),
        {
          title: "How to Apply",
          styles: true,
          hyperlinks: [
            { id: "rH1", target: "https://example.illinois.gov/apply" },
            { id: "rH2", target: "https://example.illinois.gov/eligibility" },
          ],
        },
      ),
    check: (r) => {
      const c = cat("link_quality")(r);
      if (!c || c.score === null) return "link_quality unscored";
      if (c.score !== 50)
        return `one unnamed link of two scored ${c.score}, not 50 — a link with no name is the one text defect that IS confirmable`;
      if (!/have no link text/i.test(allFindings(r))) return "the unnamed link is not named";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (x) => String(x.sc ?? "") === "4.1.2" && String(x.category ?? "") === "link_quality",
      );
      return failing ? null : "points lost with no 4.1.2 failure attributed to link_quality";
    },
  },
  {
    file: "synthetic-144-docx-descriptive-links-twin.docx",
    truth:
      "The same page with both links given descriptive text. link_quality must score a clean 100, no criterion may be asserted, and it must never score below either flawed twin.",
    build: () =>
      docx(
        [
          HEADING(1, "How to Apply"),
          LINK("rH1", "the application form"),
          LINK("rH2", "the eligibility rules"),
        ].join(""),
        {
          title: "How to Apply",
          styles: true,
          hyperlinks: [
            { id: "rH1", target: "https://example.illinois.gov/apply" },
            { id: "rH2", target: "https://example.illinois.gov/eligibility" },
          ],
        },
      ),
    check: (r) => {
      const c = cat("link_quality")(r);
      if (!c || c.score === null) return "link_quality unscored";
      if (c.score !== 100) return `two descriptive links scored ${c.score}, not 100`;
      const f = allFindings(r);
      // Match the PROBLEM lines, not the census line, which always reads
      // "N link(s) found; 0 with no link text at all".
      if (/link\(s\) have no link text/i.test(f))
        return "a described link was reported as having no link text";
      return /Advisory — not scored against you: \d+ link\(s\) use non-descriptive/.test(f)
        ? "descriptive links were reported as non-descriptive"
        : null;
    },
  },
  {
    file: "synthetic-138-docx-low-contrast.docx",
    truth:
      "Ten explicitly coloured runs, nine of them near-black and ONE in yellow (#FFFF00) on Word's default white page — about 1.07:1 against a WCAG minimum of 4.5:1. The proportional score would be 90, so the category's 85 cap is what decides the number: a single unreadable line may never leave the category in the A band. Both halves must hold — exactly 85, and WCAG 1.4.3 Contrast (Minimum), Level AA named in the verdict. Remove the cap and this trap fails, which is the whole point: a fixture that already scores below 85 proves nothing about it. The colours are EXPLICIT, so this is a resolved measurement, not the 'could not be evaluated' branch.",
    build: () =>
      docx(
        [
          HEADING(1, "Program Notice"),
          ...Array.from({ length: 9 }, (_, i) =>
            COLORED_P(`Readable paragraph number ${i + 1} of the notice.`, "1A1A1A"),
          ),
          COLORED_P("Applications are due by the fifteenth of March.", "FFFF00"),
        ].join(""),
        { title: "Program Notice", styles: true },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null)
        return "color_contrast was not assessed — the explicit run colors should have resolved";
      // EXACTLY 85: nine of ten runs pass, so the proportional score is 90 and
      // only the cap can bring it here. `<= 85` would pass with the cap gone.
      if (c.score !== 85)
        return `one unreadable run in ten scored ${c.score}; the proportional 90 must be capped to 85`;
      if (!/Lowest contrast/i.test(allFindings(r))) return "the measured ratio is not reported";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "1.4.3" && String(f.category ?? "") === "color_contrast",
      );
      return failing
        ? null
        : "contrast points lost with no 1.4.3 failure attributed to the category";
    },
  },
  {
    file: "synthetic-139-docx-contrast-good-twin.docx",
    truth:
      "The same notice in near-black (#1A1A1A) on white — about 16:1. color_contrast must score a clean 100, no 1.4.3 may be asserted, and it must never score below its flawed twin.",
    build: () =>
      docx(
        [
          HEADING(1, "Program Notice"),
          COLORED_P("Applications are due by the fifteenth of March.", "1A1A1A"),
          COLORED_P("Late applications cannot be accepted.", "1A1A1A"),
        ].join(""),
        { title: "Program Notice", styles: true },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null) return "color_contrast was not assessed";
      if (c.score !== 100) return `near-black on white scored ${c.score}, not 100`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.sc ?? "") === "1.4.3");
      return failing ? "1.4.3 asserted against 16:1 text" : null;
    },
  },
  {
    file: "synthetic-140-docx-typed-bullets.docx",
    truth:
      "A ten-item list, nine built with Word's numbering and ONE typed by hand as an ordinary paragraph beginning with a bullet character. The proportional score would be 90, so the category's 85 cap is what decides the number: even a single hand-typed item leaves the list boundaries and item count unannounced, and may not leave the category in the A band. Both halves must hold — exactly 85, and WCAG 1.3.1 (Level A) named in the verdict. Remove the cap and this trap fails, which is the point: a fixture that already scores below 85 proves nothing about it.",
    build: () =>
      docx(
        [
          HEADING(1, "Eligibility"),
          ...Array.from({ length: 9 }, (_, i) => REAL_LIST_P(`Requirement number ${i + 1}`)),
          TYPED_BULLET_P("A completed application form"),
        ].join(""),
        { title: "Eligibility", styles: true },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (!c || c.score === null) return "list_structure unscored";
      // EXACTLY 85: nine of ten items are real, so the proportional score is 90
      // and only the cap can bring it here.
      if (c.score !== 85)
        return `one typed bullet in ten scored ${c.score}; the proportional 90 must be capped to 85`;
      if (!/typed bullets or numbers/i.test(allFindings(r)))
        return "the typed bullets are not named";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "1.3.1" && String(f.category ?? "") === "list_structure",
      );
      return failing ? null : "list points lost with no 1.3.1 failure attributed to list_structure";
    },
  },
  {
    file: "synthetic-141-docx-real-list-twin.docx",
    truth:
      "The same list built with Word's numbering properties on every item. list_structure must score a clean 100, no 1.3.1 may be asserted against it, and it must never score below its flawed twin.",
    build: () =>
      docx(
        [
          HEADING(1, "Eligibility"),
          REAL_LIST_P("Illinois residency"),
          REAL_LIST_P("Proof of income"),
          REAL_LIST_P("A current photo ID"),
          REAL_LIST_P("A completed application form"),
        ].join(""),
        { title: "Eligibility", styles: true },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (!c || c.score === null) return "list_structure unscored";
      if (c.score !== 100) return `a list built with real numbering scored ${c.score}, not 100`;
      return /typed bullets or numbers/i.test(allFindings(r))
        ? "a real list was reported as typed bullets"
        : null;
    },
  },
  {
    file: "synthetic-136-xlsx-headerless-table.xlsx",
    truth:
      'A workbook with one defined Table (Insert -> Table) created with Excel\'s "my table has no headers" box left ticked: headerRowCount="0". The range is a real table with named columns of data, but no row is marked as its header, so nothing tells assistive technology which cells label the columns beneath them. table_markup must score exactly the one value every format gives an unheadered data table (Moderate) — until 2026-10-05 Excel subtracted 30 per table, so this read 70/Minor and capped at 89/B while the identical table capped at 79/C as a PDF and 69/D in Word — the otherwise-clean workbook must cap at 79/C, and the verdict must name WCAG 1.3.1 (Level A). Trap 127 has no defined table at all, so nothing in either battery exercised this deduction until now.',
    build: () =>
      xlsx(
        [
          {
            name: "Enrollment",
            rows: [
              ["Program", "Participants"],
              ["Job Training", "412"],
              ["Housing Support", "268"],
            ],
            table: { name: "EnrollmentTable", ref: "A1:B3", headerRowCount: 0 },
          },
        ],
        { title: "Program Enrollment 2026" },
      ),
    check: (r) => {
      if (!/no header row/i.test(allFindings(r))) return "the headerless table is not named";
      // Where to fix it (2026-12-03): the sheet, the table and its cells.
      const place = (cat("table_markup")(r)?.findingDetails ?? []).find(
        (d) => d.code === "xlsx.table_markup.where_table",
      );
      if (
        !place?.text.startsWith(
          "Where: Sheet “Enrollment” · Table “EnrollmentTable” · cells A1:B3.",
        )
      )
        return `placed: ${place?.text ?? "nowhere"}`;
      return unheaderedTableParity(r, { wholeDocument: true });
    },
  },
  {
    file: "synthetic-137-xlsx-header-table-twin.xlsx",
    truth:
      'The same workbook with the table\'s header row marked (headerRowCount="1"). table_markup must score a clean 100, no 1.3.1 may be asserted against it, and it must never score below its flawed twin.',
    build: () =>
      xlsx(
        [
          {
            name: "Enrollment",
            rows: [
              ["Program", "Participants"],
              ["Job Training", "412"],
              ["Housing Support", "268"],
            ],
            table: { name: "EnrollmentTable", ref: "A1:B3", headerRowCount: 1 },
          },
        ],
        { title: "Program Enrollment 2026" },
      ),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score === null) return "table_markup unscored";
      if (c.score !== 100) return `a table with a marked header row scored ${c.score}, not 100`;
      return /no header row/i.test(allFindings(r))
        ? "a table with a marked header row was reported as headerless"
        : null;
    },
  },
  {
    file: "synthetic-132-docx-no-language.docx",
    truth:
      "A titled Word document that declares NO language — core.xml is perfectly readable and simply carries no dc:language, and styles.xml declares no default either. title_language is worth 50 for the title and 50 for the language, so it must score exactly 50, and the verdict must name WCAG 3.1.1 Language of Page (Level A): without a declared language a screen reader applies the wrong pronunciation rules to the whole document. Scoring the half without naming the criterion would breach the legal-basis rule; naming it without scoring would file a Level A failure under 'not scored'.",
    build: () =>
      docx([HEADING(1, "Annual Report"), P(BODY_TEXT)].join(""), {
        title: "Annual Report 2026",
        styles: true,
        language: null,
      }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 50)
        return `a titled document with no language scored ${c.score}, not the 50 that a title alone earns`;
      if (!/no document language/i.test(allFindings(r))) return "the missing language is not named";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "3.1.1" && String(f.category ?? "") === "title_language",
      );
      return failing ? null : "50 points lost with no 3.1.1 failure attributed to title_language";
    },
  },
  {
    file: "synthetic-133-docx-language-good-twin.docx",
    truth:
      "The same document with the document language declared. title_language must score a clean 100, no 3.1.1 may be asserted, and it must never score below its flawed twin.",
    build: () =>
      docx([HEADING(1, "Annual Report"), P(BODY_TEXT)].join(""), {
        title: "Annual Report 2026",
        styles: true,
      }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 100) return `a titled, language-declared document scored ${c.score}, not 100`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.sc ?? "") === "3.1.1");
      return failing ? "3.1.1 asserted against a document that declares its language" : null;
    },
  },
  {
    file: "synthetic-148-pptx-big-text-in-placeholder.pptx",
    truth:
      "An untitled slide whose large bold text sits in a BODY PLACEHOLDER — a statistic set at 36 point for emphasis. Drawn from life: fifteen slides of a real agency deck (Dynamics of Domestic Violence) look exactly like this, and every one of them must stay unflagged. The text is already marked up as content, so nothing is conveyed by presentation alone and there is no WCAG failure; the slide simply has no heading, which is 2.4.10 Section Headings, Level AAA. If the typed-heading detector is ever widened to look inside placeholders, this trap fails and fifteen slides of one real deck become false accusations.",
    build: () =>
      pptx([SLIDE_BIG_BODY("More than 1 in 3 women have experienced intimate partner violence.")], {
        title: "Dynamics",
      }),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score === null) return "slide_titles unscored";
      if (c.score !== 100)
        return `large text inside a body placeholder cost ${100 - c.score} points — it is content, already marked up, and no WCAG 2.1 criterion is breached`;
      return /typed into an ordinary text box/i.test(allFindings(r))
        ? "text in a body placeholder was called a typed heading"
        : null;
    },
  },
  {
    file: "synthetic-149-pptx-long-line-not-a-heading.pptx",
    truth:
      "An untitled slide with a floating text box holding a long sentence — over 120 characters — set large and bold. Emphasis, not a heading: a heading is short by nature, and treating a whole paragraph as one would turn every emphasised pull-quote into a WCAG accusation. slide_titles must stay at 100. This is the other half of the typed-heading boundary, and it is the half a reader never sees until it goes wrong.",
    build: () =>
      pptx(
        [
          SLIDE_FAKE_HEADING(
            "Domestic violence affects people of every age, income, race and background, and the effects reach far beyond the household in which it happens.",
          ),
        ],
        { title: "Dynamics" },
      ),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score === null) return "slide_titles unscored";
      if (c.score !== 100)
        return `a 140-character sentence was scored as a typed heading (${c.score}) — a heading is short, and a paragraph set large is emphasis`;
      return null;
    },
  },
  {
    file: "synthetic-152-pptx-typed-bullets.pptx",
    truth:
      "A titled slide whose three agenda points are typed with a leading dash instead of PowerPoint's bullet formatting — visual list structure with no programmatic list, the same WCAG 1.3.1 Level A class Word has scored since the start. Until 2026-09-01 the deck lost the points with NO criterion in the verdict: the pptx gate had no list rule at all, so a deck capped at D named nothing — invisible to legal-basis because no control exercised it. Since 2026-10-05 a list typed entirely by hand floors at the Moderate band (TYPED_LIST_FLOOR — every word present and in order, only the structure missing; it scored 0 and capped the deck at D until then): list_structure must score exactly that floor, the otherwise-clean deck must cap at 79/C, and the verdict must name 1.3.1 against list_structure.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Agenda") +
            SLIDE_TYPED_LIST(["Call to order", "Budget review", "Adjournment"]),
        ],
        { title: "Board Agenda" },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (!c || c.score === null) return "list_structure unscored";
      if (c.score !== TYPED_LIST_FLOOR)
        return `three typed bullets with no real item scored ${c.score}, not the Moderate floor ${TYPED_LIST_FLOOR}`;
      if (r.overallScore !== 79) return `the deck graded ${r.overallScore}/${r.grade}, not 79/C`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (x) => String(x.sc ?? "") === "1.3.1" && String(x.category ?? "") === "list_structure",
      );
      return failing ? null : "points lost with no 1.3.1 failure attributed to list_structure";
    },
  },
  {
    file: "synthetic-153-pptx-real-list-twin.pptx",
    truth:
      "The same agenda with the three points as real bulleted paragraphs. list_structure must score a clean 100, no criterion may be asserted for it, and the deck must never score below its typed twin.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Agenda") +
            SLIDE_REAL_LIST(["Call to order", "Budget review", "Adjournment"]),
        ],
        { title: "Board Agenda" },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (!c || c.score === null) return "list_structure unscored";
      if (c.score !== 100) return `three real list items scored ${c.score}`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((x) => String(x.category ?? "") === "list_structure");
      return failing ? "a criterion is asserted against a clean list" : null;
    },
  },
  {
    file: "synthetic-150-pptx-white-on-white.pptx",
    truth:
      "A slide with an explicit white background whose title is typed in explicit white at an explicit 32-point size — genuinely invisible text, nothing stacked beneath it to change what a viewer sees. This is the REAL 1:1 case and it must stay caught: color_contrast must score 50 (one failing run of two checked), the findings must report the 1:1 ratio, and WCAG 1.4.3 Contrast (Minimum), Level AA must be named in the verdict against color_contrast. This trap exists as the flawed twin of synthetic-151: the two slides differ only in the banner painted beneath the title, which is exactly the difference between invisible text and a false accusation.",
    build: () =>
      pptx(
        [
          SLIDE_COLORED_TITLE("Quarterly Update", "FFFFFF", 1000000, 700000, 10000000, 1300000) +
            SLIDE_COLORED_BODY("Enrollment rose 12 percent across all regions.", "1A1A1A"),
        ],
        { title: "Quarterly Update", slideBgHex: "FFFFFF" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null) return "color_contrast was not assessed";
      if (c.score !== 50) return `one invisible run of two checked scored ${c.score}, not 50`;
      const f = allFindings(r);
      if (!/Lowest contrast 1:1/i.test(f)) return "the 1:1 ratio is not reported";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (x) => String(x.sc ?? "") === "1.4.3" && String(x.category ?? "") === "color_contrast",
      );
      return failing ? null : "contrast points lost with no 1.4.3 failure attributed";
    },
  },
  {
    file: "synthetic-151-pptx-white-on-banner-twin.pptx",
    truth:
      "The same slide with one addition: a solid dark banner rectangle painted BENEATH the title, fully containing it — the pattern three real agency decks use for every section header. What a viewer sees is white-on-dark at about 11:1. Before 2026-09-01 the contrast walk resolved the title against the slide's white background and confirmed it as a 1.4.3 Level AA failure at 1:1 — a false accusation in the scored tier on real documents. The background behind a text shape is the topmost shape stacked beneath it: color_contrast must score a clean 100, the findings must say every checked run meets the minimum, no 1.4.3 may be asserted, and no category may accuse this deck of anything.",
    build: () =>
      pptx(
        [
          SLIDE_BANNER("1F3864", 400000, 500000, 11200000, 1700000) +
            SLIDE_COLORED_TITLE("Quarterly Update", "FFFFFF", 1000000, 700000, 10000000, 1300000) +
            SLIDE_COLORED_BODY("Enrollment rose 12 percent across all regions.", "1A1A1A"),
        ],
        { title: "Quarterly Update", slideBgHex: "FFFFFF" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null)
        return "color_contrast was not assessed — the banner's solid fill should resolve the pair";
      if (c.score !== 100)
        return `white on a dark banner scored ${c.score} — the false 1:1 is back`;
      const f = allFindings(r);
      if (!/all meet the WCAG contrast minimum/i.test(f))
        return "the clean contrast result is not stated";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((x) => String(x.sc ?? "") === "1.4.3");
      if (failing) return "a 1.4.3 failure is asserted against a readable title";
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-145-pptx-typed-heading.pptx",
    truth:
      "Two slides whose heading is typed into a floating 32-point bold text box instead of the slide's title placeholder — no <p:ph> on the shape at all, and the size set explicitly on the run. The heading EXISTS and is simply not marked up, which is WCAG 1.3.1 Level A, the same failure Word has scored since the start. PowerPoint had no equivalent check until 2026-08-31: this was a real Level A failure the report never mentioned in any form. slide_titles must lose points AND the verdict must name 1.3.1 — and since 2026-10-05 (user decision) at Word's severity: with no titled slide anywhere, two typed headings are sections that exist only visually, so the category drops to 30 (Critical), the same as Word's 30 and PDF's 0 for the same defect. It read 70 (Minor) until then. Deliberately NOT the same question as a slide with no heading at all, which is 2.4.10 Section Headings — Level AAA — and stays unscored.",
    build: () =>
      pptx(
        [
          SLIDE_FAKE_HEADING("Quarterly Results") + SLIDE_BODY("Enrollment rose 12 percent."),
          SLIDE_FAKE_HEADING("Next Steps") + SLIDE_BODY("Budget review in March."),
        ],
        { title: "Quarterly Review" },
      ),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score === null) return "slide_titles unscored";
      if (c.score !== 30)
        return `two typed headings in an untitled deck scored ${c.score}, not Word's 30 (Critical)`;
      const f = allFindings(r);
      if (!/typed into an ordinary text box/i.test(f)) return "the typed headings are not named";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (x) => String(x.sc ?? "") === "1.3.1" && String(x.category ?? "") === "slide_titles",
      );
      return failing ? null : "points lost with no 1.3.1 failure attributed to slide_titles";
    },
  },
  {
    file: "synthetic-146-pptx-real-title-twin.pptx",
    truth:
      "The same two slides with the heading moved into the title placeholder. slide_titles must score a clean 100, no 1.3.1 may be asserted, and it must never score below its flawed twin.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Quarterly Results") + SLIDE_BODY("Enrollment rose 12 percent."),
          SLIDE_TITLE("Next Steps") + SLIDE_BODY("Budget review in March."),
        ],
        { title: "Quarterly Review" },
      ),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score === null) return "slide_titles unscored";
      if (c.score !== 100) return `a deck with real titles scored ${c.score}, not 100`;
      return /typed into an ordinary text box/i.test(allFindings(r))
        ? "a real title was called a typed heading"
        : null;
    },
  },
  {
    file: "synthetic-147-pptx-no-heading-at-all.pptx",
    truth:
      "A slide with NO title placeholder and NO heading-like text either — just body copy at ordinary size. This is the case that must NOT be scored: requiring a slide to HAVE a heading is WCAG 2.4.10 Section Headings, Level AAA, outside the standard the grade measures. slide_titles must stay at 100 and no 1.3.1 may be asserted. Without this twin, the typed-heading rule above could be satisfied by simply penalising every untitled slide, which is the over-reach the 2026-08-29 legal-only sweep removed.",
    build: () =>
      pptx([SLIDE_BODY("Enrollment rose 12 percent across all programs this year.")], {
        title: "Quarterly Review",
      }),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score === null) return "slide_titles unscored";
      if (c.score !== 100)
        return `an untitled slide with no visual heading scored ${c.score} — that is 2.4.10, Level AAA, and may not move the grade`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((x) => String(x.category ?? "") === "slide_titles");
      return failing ? "asserted a criterion against a slide that simply has no heading" : null;
    },
  },
  {
    file: "synthetic-134-pptx-title-not-first.pptx",
    truth:
      "A three-slide deck where slide 2 carries a real title placeholder that is NOT the first shape in the slide's tree — the body text is read out before the heading that was supposed to orient the listener. NOT SCORED since 2026-08-31: the PPTX conformance gate has always ruled the title-first heuristic is not a confirmed WCAG violation (1.3.2 asks that a correct sequence be programmatically DETERMINABLE, and the shape tree states it exactly), so reading_order must stay at 100 while the advisory names slide 2 with a not-scored prefix. This trap is the reason the rule was found: it deducted 15 points per slide for two days, which legal-basis catches the moment any document exercises it.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Quarterly Review") + SLIDE_BODY("Opening remarks."),
          SLIDE_BODY("Enrollment rose 12 percent.") + SLIDE_TITLE("Enrollment"),
          SLIDE_TITLE("Next Steps") + SLIDE_BODY("Budget review in March."),
        ],
        { title: "Quarterly Review" },
      ),
    check: (r) => {
      const c = cat("reading_order")(r);
      if (!c || c.score === null) return "reading_order unscored";
      if (c.score !== 100)
        return `a title-order heuristic the conformance gate declines to call a WCAG failure took ${100 - c.score} points`;
      const f = allFindings(r);
      if (!/not the first shape in reading order/i.test(f))
        return "the out-of-order slide is not reported at all";
      if (!/Advisory — not scored: slide 2\b/.test(f))
        return "the advisory does not name slide 2 with a not-scored prefix";
      // Titled slides must not also be reported as missing their titles.
      const st = cat("slide_titles")(r);
      if (st && st.score !== null && st.score < 100)
        return `slide_titles lost points (${st.score}) on a deck where every slide has a title`;
      return null;
    },
  },
  {
    file: "synthetic-135-pptx-title-first-twin.pptx",
    truth:
      "The same deck with slide 2's title placeholder restored to the front of the shape tree. reading_order must score a clean 100, and must never score below its flawed twin.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Quarterly Review") + SLIDE_BODY("Opening remarks."),
          SLIDE_TITLE("Enrollment") + SLIDE_BODY("Enrollment rose 12 percent."),
          SLIDE_TITLE("Next Steps") + SLIDE_BODY("Budget review in March."),
        ],
        { title: "Quarterly Review" },
      ),
    check: (r) => {
      const c = cat("reading_order")(r);
      if (!c || c.score === null) return "reading_order unscored";
      return c.score === 100 ? null : `a title-first deck scored ${c.score}, not 100`;
    },
  },
  {
    file: "synthetic-131-docx-only-empty-headings.docx",
    truth:
      'A Word document whose ONLY Heading-styled paragraphs are blank lines — no real heading anywhere. This is the document that produced the 2026-08-31 contradiction: the scorer\'s early return fired on `no headings found` and reported heading_structure as NOT ASSESSED, while the conformance verdict simultaneously named a WCAG 1.3.1 Level A failure about those very paragraphs. The report then read grade A, "No headings were found", "Nothing — this document passed every automated check" and "1 criterion failing" at once. The scorer and the verdict must agree that this category was assessed: heading_structure must be SCORED (not null), must lose points, must name 1.3.1 — and must never also claim the document has no headings.',
    build: () =>
      docx(
        [
          P(BODY_TEXT),
          EMPTY_HEADING(1),
          P(BODY_TEXT),
          EMPTY_HEADING(2),
          P(BODY_TEXT),
          EMPTY_HEADING(2),
          P(BODY_TEXT),
        ].join(""),
        { title: "Quarterly Update", styles: true },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      // The whole point of the trap: Not Assessed here is the bug.
      if (!c) return "heading_structure is missing from the report";
      if (c.score === null)
        return "heading_structure came back NOT ASSESSED — the scorer's early return fired on a document whose only headings are blank, which is what let a 1.3.1 failure sit beside grade A";
      // EXACT since 2026-12-04 (see synthetic-128): the same deduction, pinned.
      if (c.score !== 70)
        return `blank-only headings must leave heading_structure at 70 (got ${c.score})`;
      if (r.overallScore !== 89 || r.grade !== "B")
        return `graded ${r.overallScore}/${r.grade}, not 89/B`;
      if (!/contain no text/i.test(allFindings(r))) return "the empty headings are not named";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "1.3.1" && String(f.category ?? "") === "heading_structure",
      );
      if (!failing) return "score moved with no 1.3.1 failure attributed to heading_structure";
      // Scorer and verdict must not contradict each other on the same screen.
      if (/no headings were found/i.test(allFindings(r)))
        return 'the report says "No headings were found" while naming a 1.3.1 failure about those headings';
      return null;
    },
  },
  {
    file: "synthetic-129-docx-empty-headings-good-twin.docx",
    truth:
      "The same document with the blank Heading-styled lines removed — spacing done with ordinary empty paragraphs instead. The correct twin must score a clean 100 on heading structure, and must never score below its flawed twin.",
    build: () =>
      docx(
        [
          HEADING(1, "Annual Program Report"),
          P(BODY_TEXT),
          EMPTY_P,
          HEADING(2, "Program Enrollment"),
          P(BODY_TEXT),
          EMPTY_P,
          HEADING(2, "Next Steps"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Annual Program Report 2026", styles: true },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (!c || c.score === null) return "heading_structure unscored";
      if (c.score !== 100) return `a document with no empty headings scored ${c.score}, not 100`;
      return /contain no text/i.test(allFindings(r))
        ? "accused of empty headings it does not have"
        : null;
    },
  },
  {
    file: "synthetic-127-xlsx-wcag-clean-bp-debt.xlsx",
    truth:
      "An Excel workbook that satisfies WCAG 2.1 outright — titled, every value extractable, no images and no headerless defined table to fault — and still carries best-practice work: both sheets keep Excel's default names, and the data sits in plain cell ranges with no defined Table anywhere. Neither is a WCAG 2.1 failure, so neither may move the score; both must still be reported with a not-scored prefix.",
    build: () =>
      xlsx(
        [
          {
            name: "Sheet1",
            rows: [
              ["County", "Enrolled", "Completed"],
              ["Adams", "412", "377"],
              ["Brown", "318", "301"],
              ["Clark", "265", "244"],
              ["Dane", "199", "180"],
              ["Edgar", "154", "141"],
              ["Fayette", "121", "118"],
            ],
          },
          { name: "Sheet2", rows: [["Note"], ["Counts come from the quarterly intake export."]] },
        ],
        { title: "Enrollment Counts 2026" },
      ),
    check: (r) =>
      bestPracticeDebtCheck(r, [
        'rename "sheet1"',
        'rename "sheet2"',
        "no defined excel table anywhere",
      ]),
  },
  {
    file: "synthetic-163-docx-one-bold-title-line.docx",
    truth:
      "A one-page memo whose only heading-like line is its title, set in bold 16-point type rather than a Heading style, above three paragraphs of body text. One line that looks like a heading is the document's title, not sections whose structure the markup fails to convey — the rule PDF has applied since 2026-09-02. Until 2026-10-05 Word subtracted 70 for it and graded the memo D, while the same memo saved as a PDF graded A. heading_structure must not be scored, no criterion may be asserted against it, and the memo must be 100/A.",
    build: () =>
      docx(
        [FAKE_HEADING("Quarterly Program Memo"), P(BODY_TEXT), P(BODY_TEXT), P(BODY_TEXT)].join(""),
        { title: "Quarterly Program Memo" },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (!c) return "heading_structure missing";
      if (c.score !== null) return `a lone title line was scored ${c.score}`;
      if (!/single title does not make sections/i.test(c.findings.join(" ")))
        return "the lone title is not explained";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.category ?? "") === "heading_structure");
      if (failing) return "1.3.1 asserted against a single title line";
      return r.overallScore === 100 ? null : `the memo scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-164-docx-two-bold-section-lines.docx",
    truth:
      "The other side of the threshold: two bold 16-point lines over body text and no Heading styles anywhere — sections, not a title, and nothing marks them. A WCAG 1.3.1 failure (W3C F2): heading_structure must lose points and the verdict must name 1.3.1 against it.",
    build: () =>
      docx(
        [FAKE_HEADING("Findings"), P(BODY_TEXT), FAKE_HEADING("Next Steps"), P(BODY_TEXT)].join(""),
        { title: "Program Review" },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (!c || c.score === null) return "two section lines were not scored";
      if (c.score >= 100) return "two unmarked section headings scored 100";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "1.3.1" && String(f.category ?? "") === "heading_structure",
      );
      return failing ? null : "points lost with no 1.3.1 failure attributed to heading_structure";
    },
  },
  {
    file: "synthetic-165-pptx-one-typed-title-no-titled-slides.pptx",
    truth:
      "A one-slide deck whose only heading is typed into a 32-point bold text box, with no title placeholder on any slide. The same rule as PDF and Word: with no heading markup anywhere, one heading-like line is a title, not sections. Until 2026-10-05 this cost 15 points (Minor, capping the deck at 89/B). slide_titles must stay at 100 with the lone title reported as an advisory, no criterion may be asserted against it, and the deck must be 100/A. Trap 145 — two typed headings — must still be caught.",
    build: () =>
      pptx(
        [
          SLIDE_FAKE_HEADING("Program Update") +
            SLIDE_BODY("Enrollment rose 12 percent this quarter."),
        ],
        { title: "Program Update" },
      ),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score === null) return "slide_titles unscored";
      if (c.score !== 100) return `a lone typed title cost ${100 - c.score} points`;
      if (!c.findings.some((f) => /^Advisory — not scored:.*single title/i.test(f)))
        return "the lone typed title is not reported as an advisory";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.category ?? "") === "slide_titles");
      if (failing) return "1.3.1 asserted against a single typed title";
      return r.overallScore === 100 ? null : `the deck scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-166-docx-typed-list-only.docx",
    truth:
      "A titled Word memo whose only list is three bullets typed by hand — no Bullets/Numbering formatting anywhere. A WCAG 1.3.1 failure, and the Word twin of PowerPoint's trap 152: since 2026-10-05 a list typed entirely by hand floors at the Moderate band in both (it scored 0, Critical, until then). list_structure must score exactly TYPED_LIST_FLOOR, the otherwise-clean memo must cap at 79/C, and the verdict must name 1.3.1 against list_structure.",
    build: () =>
      docx(
        [
          HEADING(1, "Application Checklist"),
          P(BODY_TEXT),
          TYPED_BULLET_P("A completed application form"),
          TYPED_BULLET_P("Two letters of support"),
          TYPED_BULLET_P("A signed budget summary"),
        ].join(""),
        { title: "Application Checklist" },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (!c || c.score === null) return "list_structure unscored";
      if (c.score !== TYPED_LIST_FLOOR)
        return `a wholly typed list scored ${c.score}, not the Moderate floor ${TYPED_LIST_FLOOR}`;
      if (r.overallScore !== 79) return `the memo graded ${r.overallScore}/${r.grade}, not 79/C`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "1.3.1" && String(f.category ?? "") === "list_structure",
      );
      return failing ? null : "points lost with no 1.3.1 failure attributed to list_structure";
    },
  },
  {
    file: "synthetic-167-pptx-default-title.pptx",
    truth:
      "A clean, titled deck whose document title is still \"PowerPoint Presentation\" — PowerPoint's own default, which every deck made from a template carrying it inherits (the agency template in the control corpus does). It names the program, not the document: WCAG failure F25 for 2.4.2. Until 2026-10-05 no format caught it — PDF's tool-default list lacked it, and Word, PowerPoint and Excel never checked titles at all. title_language must lose half the title credit (75), the verdict must name 2.4.2, and the deck must cap at 89/B.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Program Update") + SLIDE_BODY("Enrollment rose 12 percent this quarter."),
          SLIDE_TITLE("Next Steps") + SLIDE_BODY("Budget review in March."),
        ],
        { title: "PowerPoint Presentation" },
      ),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 75) return `PowerPoint's default title scored ${c.score}, not 75`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "2.4.2" && String(f.category ?? "") === "title_language",
      );
      if (!failing) return "the default title cost points with no 2.4.2 failure named";
      return r.overallScore === 89
        ? null
        : `the deck graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  {
    file: "synthetic-168-docx-filename-title.docx",
    truth:
      'A Word memo whose title property is its own file name, "Final_Report_v3.docx" — F25\'s own example, "filenames that are not descriptive in their own right." PDF has scored this since the legal-only sweep; Word now does too (2026-10-05). title_language must lose half the title credit (75), the verdict must name 2.4.2, and the memo must cap at 89/B.',
    build: () =>
      docx([HEADING(1, "Contents Inside"), P(BODY_TEXT)].join(""), {
        title: "Final_Report_v3.docx",
      }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 75) return `a file-name title scored ${c.score}, not 75`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (f) => String(f.sc ?? "") === "2.4.2" && String(f.category ?? "") === "title_language",
      );
      if (!failing) return "the file-name title cost points with no 2.4.2 failure named";
      return r.overallScore === 89
        ? null
        : `the memo graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  {
    file: "synthetic-169-xlsx-filename-shaped-title.xlsx",
    truth:
      'A workbook titled "Grant_Ledger_FY26": file-name machinery (underscores) around real words that still name the workbook. As in PDF since 2026-09-02, that is a judgment for a person, not F25 — title_language must keep full credit with the title reported as an advisory, no criterion may be asserted, and the workbook must be 100/A.',
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Grants",
            rows: [
              ["Program", "Award"],
              ["Job Training", "412,000"],
              ["Housing Support", "268,000"],
            ],
            table: { name: "Grants", ref: "A1:B3", headerRowCount: 1 },
          },
        ],
        { title: "Grant_Ledger_FY26" },
      ),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 100) return `a title that still names the workbook scored ${c.score}`;
      if (!c.findings.some((f) => /^Advisory — not scored:.*reads like a filename/i.test(f)))
        return "the file-name-shaped title is not reported as an advisory";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.category ?? "") === "title_language");
      if (failing) return "2.4.2 asserted against a title that names the workbook";
      return r.overallScore === 100 ? null : `the workbook graded ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-160-pptx-table-headerless.pptx",
    truth:
      "A titled slide carrying a real PowerPoint table whose Table Design → Header Row box is unticked, so no row is marked as the header (PowerPoint's only header mechanism). The first PowerPoint table trap: until 2026-10-05 this scored 30/Critical and capped the deck at 69/D, while the same table capped at 79/C as a PDF and 89/B in Excel. It must now score exactly the one value every format gives an unheadered data table (Moderate), the otherwise-clean deck must cap at 79/C, and the verdict must name WCAG 1.3.1 against table_markup.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Program Enrollment") +
            SLIDE_TABLE(
              [
                ["Program", "Participants", "Sites"],
                ["Job Training", "412", "6"],
                ["Housing Support", "268", "4"],
              ],
              false,
            ),
        ],
        { title: "Program Enrollment 2026" },
      ),
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  {
    file: "synthetic-161-pptx-table-header-twin.pptx",
    truth:
      "The same slide and table with Table Design → Header Row ticked. table_markup must score a clean 100, the deck must be 100/A, no criterion may be asserted against table_markup, and it must never score below its unheadered twin.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Program Enrollment") +
            SLIDE_TABLE(
              [
                ["Program", "Participants", "Sites"],
                ["Job Training", "412", "6"],
                ["Housing Support", "268", "4"],
              ],
              true,
            ),
        ],
        { title: "Program Enrollment 2026" },
      ),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score === null) return "table_markup unscored";
      if (c.score !== 100) return `a table with Header Row ticked scored ${c.score}, not 100`;
      if (r.overallScore !== 100) return `the clean deck scored ${r.overallScore}/${r.grade}`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.category ?? "") === "table_markup");
      return failing ? "a criterion is asserted against a marked header row" : null;
    },
  },
  {
    file: "synthetic-157-docx-agenda-header-row-box.docx",
    truth:
      "Modeled on a real agency meeting agenda that graded D on 2026-10-05: a bordered roll-call table (bold first row of column labels, blank Present/Absent cells) with Table Design → Header Row ticked — Word's default for every table — and Repeat Header Rows never set. The checkbox is how Microsoft tells authors to mark a header row; its own Accessibility Checker accepts it and Word 365 tags that row <TH> in a saved PDF. This checker accepted only Repeat Header Rows, so the agenda lost its grade for following Microsoft's instructions. table_markup must score 100, the document must be 100/A, and no criterion may be asserted against table_markup.",
    build: () => agendaDocx(docxRollCallTable({ look: LOOK_HEADER_ROW_ON, repeatHeader: false })),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score === null) return "table_markup unscored";
      if (c.score !== 100) return `Header Row ticked, yet the table scored ${c.score}`;
      if (r.overallScore !== 100) return `the clean agenda scored ${r.overallScore}/${r.grade}`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.category ?? "") === "table_markup");
      return failing
        ? "1.3.1 asserted against a header row marked the way Microsoft documents"
        : null;
    },
  },
  {
    file: "synthetic-158-docx-agenda-header-row-unticked.docx",
    truth:
      "The same agenda with Table Design → Header Row unticked and no Repeat Header Rows — the roll-call table's header row is marked by nothing at all, only bolded. A real WCAG 1.3.1 failure: it must score exactly the one value every format gives an unheadered data table (Moderate), the otherwise-clean agenda must cap at 79/C, and the verdict must name 1.3.1 against table_markup.",
    build: () => agendaDocx(docxRollCallTable({ look: LOOK_HEADER_ROW_OFF, repeatHeader: false })),
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  {
    file: "synthetic-159-docx-agenda-repeat-header-rows.docx",
    truth:
      "The same agenda with Header Row unticked but Table Layout → Repeat Header Rows set on the first row — the older route, and the one Word 2016 and earlier needed before a saved PDF would mark the row. Either route marks the header: table_markup must score 100, the document must be 100/A, and it must never score below the unmarked twin.",
    build: () => agendaDocx(docxRollCallTable({ look: LOOK_HEADER_ROW_OFF, repeatHeader: true })),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score === null) return "table_markup unscored";
      if (c.score !== 100) return `Repeat Header Rows set, yet the table scored ${c.score}`;
      return r.overallScore === 100 ? null : `the clean agenda scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-162-docx-pasted-borderless-grid.docx",
    truth:
      'The same grid pasted from a web page with every border stripped and Header Row unticked: a bare layout grid, except that every cell and run still carries the paste\'s <w:shd w:fill="auto"/> — the explicit mark for NO shading. Counting that element as shading made such grids read as styled data tables, which are scored and accused of WCAG 1.3.1 (found 2026-10-05). It must stay a layout grid: table_markup at 100 with the bare-grid advisory, no criterion asserted against table_markup, and the document 100/A.',
    build: () =>
      agendaDocx(
        docxRollCallTable({ look: LOOK_HEADER_ROW_OFF, repeatHeader: false, borders: false }),
      ),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score === null) return "table_markup unscored";
      if (c.score !== 100) return `a pasted layout grid was scored ${c.score} as a data table`;
      if (!/bare grid/i.test(allFindings(r))) return "the bare-grid advisory did not fire";
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some((f) => String(f.category ?? "") === "table_markup");
      if (failing) return "1.3.1 asserted against a layout grid";
      return r.overallScore === 100 ? null : `the document scored ${r.overallScore}/${r.grade}`;
    },
  },
  // ---- v1.160.0: the smaller cross-format inconsistencies (2026-10-05) ----
  {
    file: "synthetic-170-pptx-bare-layout-grid.pptx",
    truth:
      "A titled agenda slide whose times and items are lined up in a table stripped bare — no table style, no borders, no fill, Header Row unticked — the way an author uses an invisible table to line things up. Word has never scored or gated a bare grid like this (looksLikeLayout); PowerPoint scored it as an unheadered data table — 45, WCAG 1.3.1 asserted, the deck capped at 79/C (found 2026-10-05 by comparing the same defect across all four formats). It must stay a layout grid: table_markup at 100 with the bare-grid advisory, no criterion asserted against table_markup, and the deck 100/A. Trap 160 — a styled table with no header row — must still be caught.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Meeting Agenda") +
            SLIDE_TABLE(
              [
                ["9:00", "Welcome and roll call"],
                ["9:15", "Budget update"],
                ["10:00", "Public comment"],
              ],
              false,
              true,
            ),
        ],
        { title: "Task Force Meeting Agenda" },
      ),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score === null) return "table_markup unscored";
      if (c.score !== 100) return `a bare layout grid was scored ${c.score} as a data table`;
      if (!/bare grid/i.test(allFindings(r))) return "the bare-grid advisory did not fire";
      if (accused(r, "table_markup")) return "1.3.1 asserted against a layout grid";
      return r.overallScore === 100 ? null : `the deck scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-171-xlsx-light-text-no-fill.xlsx",
    truth:
      "A grant ledger typed in light grey (#BFBFBF — 1.8:1 against white) straight onto the plain grid, with no cell fill. A cell with no fill shows Excel's white grid, just as unshaded Word text sits on the white page — and Word has always checked that text against white. Excel left every no-fill cell unresolved, so this confirmed WCAG 1.4.3 failure was never caught in a workbook (until 2026-10-05). Every checked cell format fails, so color_contrast must score 0, the finding must name white as the background, and the verdict must name 1.4.3 against color_contrast.",
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Grants",
            rows: [
              ["Program", "Award"],
              ["Job Training", "412,000"],
              ["Housing Support", "268,000"],
            ],
            table: { name: "Grants", ref: "A1:B3", headerRowCount: 1 },
          },
        ],
        { title: "FY26 Grant Ledger", fontArgb: "FFBFBFBF" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null)
        return "color_contrast was not assessed — the plain grid is white";
      if (c.score !== 0) return `light grey on every cell scored ${c.score}, not 0`;
      if (!/#BFBFBF on #FFFFFF/i.test(c.findings.join(" ")))
        return "the finding does not name white as the background";
      return names(r, "1.4.3", "color_contrast")
        ? null
        : "points lost with no 1.4.3 failure attributed to color_contrast";
    },
  },
  {
    file: "synthetic-172-xlsx-dark-text-no-fill-twin.xlsx",
    truth:
      "The same ledger typed in near-black (#1F1F1F — 16.6:1) on the same plain grid. Now that a no-fill cell is checked against white, this must be checked and pass: color_contrast 100, nothing asserted against it, the workbook 100/A — and it must never score below its light-grey twin.",
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Grants",
            rows: [
              ["Program", "Award"],
              ["Job Training", "412,000"],
              ["Housing Support", "268,000"],
            ],
            table: { name: "Grants", ref: "A1:B3", headerRowCount: 1 },
          },
        ],
        { title: "FY26 Grant Ledger", fontArgb: "FF1F1F1F" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null)
        return "color_contrast was not assessed — the plain grid is white";
      if (c.score !== 100) return `near-black on white scored ${c.score}`;
      if (accused(r, "color_contrast")) return "1.4.3 asserted against 16.6:1 text";
      return r.overallScore === 100 ? null : `the workbook scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-173-docx-spanish-declared-english.docx",
    truth:
      "A public notice written entirely in Spanish whose only declared language is English (en-US) — no run, style or default marks any Spanish. A screen reader follows the declaration and reads every Spanish word with English pronunciation: WCAG 3.1.1 failing in the most literal way. PDF has caught this since 2026-08-29 (trap 118); Word and PowerPoint gave any declaration full credit (until 2026-10-05). title_language must lose half the language credit (75), the finding must say the text reads as Spanish, and the verdict must name 3.1.1 against title_language.",
    build: () =>
      docx([HEADING(1, "Aviso de reunión pública"), ...SPANISH_NOTICE.map(P)].join(""), {
        title: "Aviso de reunión pública",
        styles: true,
      }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 75) return `Spanish declared as English scored ${c.score}, not 75`;
      if (!/reads as Spanish/.test(c.findings.join(" ")))
        return "the finding does not say the text reads as Spanish";
      return names(r, "3.1.1", "title_language")
        ? null
        : "points lost with no 3.1.1 failure attributed to title_language";
    },
  },
  {
    file: "synthetic-174-docx-spanish-marked-es-twin.docx",
    truth:
      "The same notice, still declared en-US at document level, with its text marked Spanish (es-ES) — what Word's automatic language detection, or Review → Language → Set Proofing Language on the selection, writes. A screen reader switches to Spanish wherever the file says so, so nothing is wrong: title_language 100, nothing asserted against it, the document 100/A, and never below the unmarked twin. This is the guard that keeps the check from accusing every document Word's autodetect has already handled.",
    build: () =>
      docx(
        [
          HEADING_LANG(1, "Aviso de reunión pública", "es-ES"),
          ...SPANISH_NOTICE.map((t) => P_LANG(t, "es-ES")),
        ].join(""),
        { title: "Aviso de reunión pública", styles: true },
      ),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 100) return `Spanish marked Spanish scored ${c.score}`;
      if (accused(r, "title_language")) return "3.1.1 asserted against text marked in its language";
      return r.overallScore === 100 ? null : `the notice scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-175-pptx-corrupt-core.pptx",
    truth:
      'A clean two-slide deck whose document-properties part (docProps/core.xml) is damaged and cannot be parsed. A part that cannot be read says nothing about the title — Word has scored that half as not assessed since 2026-09-01 — but PowerPoint and Excel read the same part with no such guard, so a damaged part became a confirmed "no presentation title" and a WCAG 2.4.2 failure about a title the checker never saw (found 2026-10-05). title_language must keep the title half (100), the finding must say the title could not be read, no 2.4.2 may be asserted, and the deck must be 100/A.',
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Program Update") + SLIDE_BODY("Enrollment rose 12 percent this quarter."),
          SLIDE_TITLE("Next Steps") + SLIDE_BODY("Budget review in March."),
        ],
        { coreXml: "<cp:coreProperties <<< damaged in transit" },
      ),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 100) return `an unreadable title was scored as missing (${c.score})`;
      if (!/could not be read/i.test(c.findings.join(" ")))
        return "the report does not say the title could not be read";
      if (names(r, "2.4.2", "title_language"))
        return "2.4.2 asserted against a title the checker never saw";
      return r.overallScore === 100 ? null : `the deck scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-176-docx-header-logo-no-alt.docx",
    truth:
      "A memo with a described chart in the body and the agency logo in the page header with no alt text — the commonest image in an agency document. An undescribed logo is still an undescribed image, so it stays scored (alt_text 50: one of two images described, 1.1.1 named), but since 2026-10-05 the report says it is in the header and how to clear a purely decorative logo — mark it decorative — and why the PDF of the same memo may not flag it: Word's PDF export marks header content as page decoration.",
    build: () =>
      docx(
        [
          HEADING(1, "Quarterly Program Report"),
          P(BODY_TEXT),
          DRAWING(2, "Bar chart of enrollment by quarter, rising from 120 to 180"),
        ].join(""),
        { title: "Quarterly Program Report", styles: true, headerXml: DRAWING(1) },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score === null) return "alt_text unscored";
      if (c.score !== 50) return `one of two images described scored ${c.score}, not 50`;
      const f = c.findings.join(" ");
      if (!/1 of them is in a page header or footer/.test(f))
        return "the header logo is not located in the report";
      if (!/Mark as decorative/.test(f)) return "the decorative route is not explained";
      return names(r, "1.1.1", "alt_text")
        ? null
        : "points lost with no 1.1.1 failure attributed to alt_text";
    },
  },
  {
    file: "synthetic-177-docx-header-logo-decorative-twin.docx",
    truth:
      "The same memo with the header logo marked decorative (Alt Text → Mark as decorative). A decorative image needs no description: alt_text 100 with no header advice, nothing asserted against it, the memo 100/A, and never below its undescribed twin.",
    build: () =>
      docx(
        [
          HEADING(1, "Quarterly Program Report"),
          P(BODY_TEXT),
          DRAWING(2, "Bar chart of enrollment by quarter, rising from 120 to 180"),
        ].join(""),
        { title: "Quarterly Program Report", styles: true, headerXml: DECORATIVE_DRAWING(1) },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score === null) return "alt_text unscored";
      if (c.score !== 100) return `a decorative header logo still cost ${100 - c.score} points`;
      if (/header or footer/.test(c.findings.join(" ")))
        return "header advice given for a logo already marked decorative";
      if (accused(r, "alt_text")) return "1.1.1 asserted against a decorative logo";
      return r.overallScore === 100 ? null : `the memo scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-178-docx-16-of-23-images-described.docx",
    truth:
      "A report with 23 images, 16 of them described — 69.6 percent. PDF has always floored that share to 69: Moderate, a C ceiling. Word, PowerPoint and Excel rounded it to 70 — Minor, a B ceiling — and capped any failing share at 85, so the same images graded a letter apart by format (found 2026-10-05). Every format now scores alt text and link names by one rule (shareScore): alt_text must be exactly 69, the otherwise-clean report must cap at 79/C, and the verdict must name 1.1.1 against alt_text.",
    build: () =>
      docx(
        [
          HEADING(1, "Annual Program Report"),
          P(BODY_TEXT),
          ...Array.from({ length: 23 }, (_, i) =>
            DRAWING(i + 1, i < 16 ? `Chart ${i + 1}: enrollment by county` : undefined),
          ),
        ].join(""),
        { title: "Annual Program Report", styles: true },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score === null) return "alt_text unscored";
      if (c.score !== 69) return `16 of 23 described scored ${c.score}, not PDF's 69`;
      if (r.overallScore !== 79) return `the report graded ${r.overallScore}/${r.grade}, not 79/C`;
      return names(r, "1.1.1", "alt_text")
        ? null
        : "points lost with no 1.1.1 failure attributed to alt_text";
    },
  },
  // ---- table traps, written before any fix (2026-10-06) ----
  {
    file: "synthetic-186-docx-borders-explicitly-none.docx",
    truth:
      'An agenda lined up in a Word table whose every border is explicitly switched off — <w:tblBorders> with w:val="nil" on each edge, the way Google Docs, LibreOffice and pasted web content write an invisible grid. No style, no header row, nothing drawn: a bare layout grid. The marks mean NO border, exactly as v1.157.0\'s "no shading" marks meant no shading, and counting them as styling made the grid a data table accused of 1.3.1. It must stay a layout grid: table_markup 100 with the bare-grid advisory, nothing asserted, 100/A.',
    build: () => tableMemo(wordGrid(AGENDA_ROWS, { tblPr: NIL_BORDERS })),
    check: layoutGridHeld,
  },
  {
    file: "synthetic-187-docx-style-draws-nothing.docx",
    truth:
      'The same agenda grid carrying a named table style that draws nothing — "a", based on Word\'s own Normal Table, the shape Google Docs exports. No border, no shading, no header row anywhere: on the page it is a bare grid. Any named style used to make a table a data table; a style that draws nothing is no style. It must stay a layout grid: table_markup 100 with the bare-grid advisory, nothing asserted, 100/A.',
    build: () =>
      tableMemo(wordGrid(AGENDA_ROWS, { tblPr: '<w:tblStyle w:val="a"/>' }), TABLE_STYLES),
    check: layoutGridHeld,
  },
  {
    file: "synthetic-188-docx-cell-borders-no-header.docx",
    truth:
      "A data table drawn with borders on every CELL (<w:tcBorders>) instead of at table level, no table style, and no header row marked. It is a visible grid of data on the page, but only table-level borders were ever checked, so it passed as a layout grid and its missing header row — a real WCAG 1.3.1 failure — was never reported. It must score exactly the one value every format gives an unheadered data table (Moderate), cap the memo at 79/C, and name 1.3.1 against table_markup.",
    build: () => tableMemo(wordGrid(DATA_ROWS, { tcPr: CELL_BORDERS })),
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  {
    file: "synthetic-189-docx-cell-borders-header-twin.docx",
    truth:
      "The same cell-bordered data table with Table Design → Header Row ticked. table_markup must score a clean 100, nothing may be asserted against it, the memo must be 100/A, and it must never score below its unmarked twin.",
    build: () => tableMemo(wordGrid(DATA_ROWS, { tcPr: CELL_BORDERS, look: LOOK_HEADER_ROW_ON })),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score !== 100) return `a marked header row scored ${c?.score}`;
      if (accused(r, "table_markup")) return "1.3.1 asserted against a marked header row";
      return r.overallScore === 100 ? null : `the memo scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-190-docx-table-grid-style-no-header.docx",
    truth:
      "A data table whose borders come from Word's own Table Grid style — the style every Insert → Table uses — with no header row marked. The table carries no border of its own; the style draws them. A style that draws nothing is no style, but this one draws a full grid, so the table is data and its missing header row is a WCAG 1.3.1 failure: the one unheadered-table value (Moderate), 79/C, 1.3.1 named. The guard that keeps the style rule from exempting real tables.",
    build: () =>
      tableMemo(wordGrid(DATA_ROWS, { tblPr: '<w:tblStyle w:val="TableGrid"/>' }), TABLE_STYLES),
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  // ---- table traps round 2: headers that label nothing (2026-10-06) ----
  {
    file: "synthetic-196-docx-empty-header-row.docx",
    truth:
      "A bordered Word data table with Table Design → Header Row ticked — but every cell of that header row empty. The header structure exists, so WCAG 1.3.1 is met on paper and nothing is scored (user decision, 2026-10-06), but a screen reader announces no header for those columns. table_markup stays 100, the advisory names the empty header row, nothing is asserted, 100/A.",
    build: () =>
      tableMemo(
        wordGrid(
          [
            ["", "", ""],
            ["Job Training", "412,000", "6"],
            ["Housing Support", "268,000", "4"],
          ],
          { tcPr: CELL_BORDERS, look: LOOK_HEADER_ROW_ON },
        ),
      ),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score !== 100) return `an empty header row changed the score (${c?.score})`;
      if (
        !/Advisory — not scored:.*header row whose cells are all empty/.test(c.findings.join(" "))
      )
        return "the empty header row was not reported";
      if (accused(r, "table_markup")) return "a criterion asserted against a marked header row";
      return r.overallScore === 100 ? null : `the memo scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-197-pptx-empty-header-row.pptx",
    truth:
      "A PowerPoint table with Header Row ticked and every cell of that row empty. Reported, not scored (user decision, 2026-10-06): table_markup 100, the advisory names the empty header row, nothing asserted, 100/A.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Program Enrollment") +
            SLIDE_TABLE(
              [
                ["", "", ""],
                ["Job Training", "412", "6"],
                ["Housing Support", "268", "4"],
              ],
              true,
            ),
        ],
        { title: "Program Enrollment 2026" },
      ),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score !== 100) return `an empty header row changed the score (${c?.score})`;
      if (
        !/Advisory — not scored:.*header row whose cells are all empty/.test(c.findings.join(" "))
      )
        return "the empty header row was not reported";
      if (accused(r, "table_markup")) return "a criterion asserted against a marked header row";
      return r.overallScore === 100 ? null : `the deck scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-198-xlsx-default-column-names.xlsx",
    truth:
      'A defined Excel table whose header row still carries the names Excel invents when a range becomes a table without one — "Column1", "Column2". The header row exists, so WCAG 1.3.1 is met on paper and nothing is scored (user decision, 2026-10-06), but the names say nothing about the columns. table_markup stays 100, the advisory names the default names, nothing is asserted, 100/A.',
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Grants",
            rows: [
              ["Column1", "Column2"],
              ["Job Training", "412,000"],
              ["Housing Support", "268,000"],
            ],
            table: {
              name: "Grants",
              ref: "A1:B3",
              headerRowCount: 1,
              columns: ["Column1", "Column2"],
            },
          },
        ],
        { title: "FY26 Grant Ledger" },
      ),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (!c || c.score !== 100) return `default header names changed the score (${c?.score})`;
      if (!/Advisory — not scored:.*default header names.*Column1/.test(c.findings.join(" ")))
        return "the default header names were not reported";
      if (accused(r, "table_markup")) return "a criterion asserted against a marked header row";
      return r.overallScore === 100 ? null : `the workbook scored ${r.overallScore}/${r.grade}`;
    },
  },
  // ---- the Office encoding gate's finds (2026-10-06) ----
  // scripts/office-encoding-invariance.ts re-writes one Word document, one
  // deck and one workbook in every legal encoding of the same meaning. Its
  // first run found these seven; each trap pins one, in the form a real file
  // carries it.
  {
    file: "synthetic-199-pptx-alt-text-only-line-breaks.pptx",
    truth:
      'Two pictures on one slide. The first is described the way PowerPoint writes a description that contains line breaks — "A bar chart of awards by program&#xA;&#xA;Job Training received the most.", each break as the character reference &#xA;. (Until 2026-12-04 this description ended with PowerPoint\'s own "Description automatically generated" line, as a harmless example of a line break; that line now marks a description the program wrote, which is trap 304\'s subject, so the example was changed.) The second picture\'s description is NOTHING but two line breaks. XML requires character references decoded; the parser kept them as literal text, so every such description carried "&#xA;", and a description made only of line breaks counted as a description (found by the Office encoding-invariance gate, 2026-10-06). One of the two pictures is described: alt_text 50, and 1.1.1 is named.',
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Program Photos") +
            SLIDE_PIC(
              4,
              "A bar chart of awards by program&#xA;&#xA;Job Training received the most.",
            ) +
            SLIDE_PIC(5, "&#xA;&#xA;"),
        ],
        { title: "Program Photos 2026" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 50)
        return `alt_text ${c?.score}, not 50 — a description of only line breaks counted, or the real one did not`;
      return names(r, "1.1.1", "alt_text")
        ? null
        : "the undescribed picture was not named under 1.1.1";
    },
  },
  {
    file: "synthetic-200-docx-utf16-parts.docx",
    truth:
      'An accessible Word memo — titled, in English, with a real heading and plain prose — whose every XML part is encoded as UTF-16 with a byte order mark. The Open Packaging Conventions allow UTF-8 or UTF-16, and Word reads both; the checker decoded every part as UTF-8, so the file was refused outright as "not a supported document" (found by the Office encoding-invariance gate, 2026-10-06). It must be read exactly as its UTF-8 self is: title and language found, 100/A.',
    build: async () =>
      rewritePackage(
        await docx([HEADING(1, "Program Update"), P(BODY_TEXT), P(BODY_TEXT)].join(""), {
          title: "Program Update",
          styles: true,
        }),
        (_n, xml) =>
          Buffer.concat([
            Buffer.from([0xff, 0xfe]),
            Buffer.from(xml.replace('encoding="UTF-8"', 'encoding="UTF-16"'), "utf16le"),
          ]),
      ),
    check: (r) => {
      const t = cat("title_language")(r);
      if (!t || t.score !== 100)
        return `title_language ${t?.score} — the UTF-16 parts were not read`;
      return r.overallScore === 100 ? null : `the memo scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-201-docx-bold-switched-off.docx",
    truth:
      'A Word memo with a short 14-pt line that is NOT bold, written the way python-docx writes run.bold = False: <w:b w:val="0"/>, bold switched off (verified against python-docx 1.2.0). The parser took the element\'s presence for bold, so every such line was reported as a heading typed as text, a 1.3.1 deduction on a document with nothing wrong (found by the Office encoding-invariance gate, 2026-10-06). Not bold, so not a typed heading: heading_structure 100, 100/A.',
    build: () =>
      docx(
        [
          HEADING(1, "Program Update"),
          P(BODY_TEXT),
          '<w:p><w:r><w:rPr><w:b w:val="0"/><w:sz w:val="28"/></w:rPr><w:t>Questions? Call the program office.</w:t></w:r></w:p>',
          P(BODY_TEXT),
        ].join(""),
        { title: "Program Update", styles: true },
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 100)
        return `heading_structure ${h?.score} — a line with bold switched off was read as a typed heading`;
      return r.overallScore === 100 ? null : `the memo scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-202-xlsx-bold-switched-off.xlsx",
    truth:
      "A workbook whose every cell is set in 14-pt grey (#808080, 3.95:1 on the white grid), with bold explicitly switched OFF: <b val=\"0\"/>. Fourteen-point text is large only when it is bold, so this is normal text and fails WCAG 1.4.3's 4.5:1. The parser took the element's presence for bold and passed it as large text, so a contrast failure was missed — the more damaging direction (found by the Office encoding-invariance gate, 2026-10-06). The failure is scored and 1.4.3 is named.",
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Awards",
            rows: [
              ["Program", "Award"],
              ["Job Training", "412,000"],
              ["Housing Support", "268,000"],
            ],
          },
        ],
        { title: "FY26 Awards", fontArgb: "FF808080", fontProps: '<b val="0"/><sz val="14"/>' },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null || c.score >= 100)
        return `color_contrast ${c?.score} — 14-pt text with bold switched off passed as large`;
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-203-pptx-true-and-false-spelled-out.pptx",
    truth:
      'A two-slide deck that spells its switches the schema\'s other way: a rule picture marked decorative with val="true" (not "1"), and a second slide hidden with show="false" (not "0") — untitled, holding a 32-pt bold text box of draft notes. Both are xsd:boolean values and mean exactly what "1" and "0" mean. The parser compared against "1" and "0" only, so the decorative picture read as an undescribed image and the hidden slide was judged for its missing title and typed heading (found by the Office encoding-invariance gate, 2026-10-06). Neither may count: nothing asserted, 100/A.',
    build: async () =>
      rewritePackage(
        await pptx(
          [
            SLIDE_TITLE("Program Update") +
              SLIDE_BODY(BODY_TEXT) +
              '<p:pic><p:nvPicPr><p:cNvPr id="6" name="Picture 5"><a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="true"/></a:ext></a:extLst></p:cNvPr><p:cNvPicPr/><p:nvPr/></p:nvPicPr></p:pic>',
            SLIDE_FAKE_HEADING("Draft notes for the board"),
          ],
          { title: "Program Update 2026" },
        ),
        (n, xml) =>
          n === "ppt/slides/slide2.xml" ? xml.replace("<p:sld ", '<p:sld show="false" ') : xml,
      ),
    check: (r) =>
      noAccusation(r) ??
      (r.overallScore === 100 ? null : `the deck scored ${r.overallScore}/${r.grade}`),
  },
  {
    file: "synthetic-204-pptx-slide-order-written-differently.pptx",
    truth:
      "A three-slide deck whose slide parts are not stored in the order shown: slide2.xml is shown first and the untitled slide3.xml second. Its slide list is written r:id before id, and its relationship targets are absolute part names (/ppt/slides/slide3.xml). Attribute order means nothing in XML, and OPC allows absolute targets, but with namespace prefixes stripped only the last of a slide's two ids survived, and an absolute target resolved to ppt/ppt/…. Either way the checker silently fell back to file-name order and named the wrong slide (found by the Office encoding-invariance gate, 2026-10-06). The untitled slide is the second one shown: the advisory names slide 2, never slide 3.",
    build: async () =>
      rewritePackage(
        await pptx(
          [
            SLIDE_TITLE("Budget") + SLIDE_BODY(BODY_TEXT),
            SLIDE_TITLE("Welcome") + SLIDE_BODY(BODY_TEXT),
            SLIDE_BODY(BODY_TEXT),
          ],
          { title: "Board Briefing 2026" },
        ),
        (n, xml) => {
          if (n === "ppt/presentation.xml")
            return xml.replace(
              /<p:sldIdLst>.*<\/p:sldIdLst>/s,
              '<p:sldIdLst><p:sldId r:id="rId2" id="256"/><p:sldId r:id="rId3" id="257"/><p:sldId r:id="rId1" id="258"/></p:sldIdLst>',
            );
          if (n === "ppt/_rels/presentation.xml.rels")
            return xml.replace(/Target="slides\//g, 'Target="/ppt/slides/');
          return xml;
        },
      ),
    check: (r) => {
      const t = allFindings(r);
      if (/slide 3 has/i.test(t))
        return "the report named slide 3 — file-name order, not the order shown";
      return /slide 2 has/i.test(t)
        ? null
        : "the untitled slide was not named as slide 2, the one shown second";
    },
  },
  {
    file: "synthetic-205-xlsx-no-cell-references.xlsx",
    truth:
      'A workbook written without the optional r= references on its rows and cells, which is legal: each row follows the last, and each cell the one before. Its one link sits on a cell reading "Click here". The parser located cells only by their r= attribute, so it never found the link\'s cell, and link quality went unassessed (found by the Office encoding-invariance gate, 2026-10-06). The cell is found by its position: the link is assessed, and its vague text is reported as the not-scored advisory every format gives it.',
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Awards",
            rows: [["Program", "Award"], ["Job Training", "412,000"], ["Click here"]],
            links: [{ ref: "A3", url: "https://example.org/guidelines" }],
          },
        ],
        { title: "FY26 Awards", cellRefs: false },
      ),
    check: (r) => {
      const c = cat("link_quality")(r);
      if (!c || c.score === null) return "link_quality unassessed — the link's cell was not found";
      return /Advisory — not scored.*"Click here"/.test(c.findings.join(" "))
        ? null
        : "the vague link text was not reported";
    },
  },
  // ---- plan step 3: producer-shaped traps (2026-10-06) ----
  // Each is built in the shape a real producer writes, taken from files
  // generated with it — LibreOffice 26.2, python-docx 1.2.0, python-pptx
  // 1.0.2, openpyxl 3.1.5, docx.js 9.8.1 — or from a real Google Slides
  // export in the test set.
  {
    file: "synthetic-206-pptx-typed-bullets-layout-bullets-off.pptx",
    truth:
      'A slide whose points are TYPED — a "•" and a tab before each line — in a placeholder whose LAYOUT switches bullets off (<a:buNone/> in the layout\'s list style): the pattern of a real agency deck in the test set. PowerPoint shows no automatic bullet there, so this is a hand-typed list that a screen reader does not announce as one. The parser read the master alone, whose body style bullets every level, and counted the four lines as real list items — list_structure 100, a typed list missed (found building the plan step 3 decks, 2026-10-06). Read through the layout, it is a typed list: list_structure loses points and 1.3.1 is named.',
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Requests to watch for") +
            PH_SP(3, '<p:ph sz="quarter" idx="15"/>', [
              "•\tRequests to alter the language of grant applications.",
              "•\tRequests to alter the scope of programs.",
              "•\tRequests to sign a certification of compliance.",
              "•\tRequests to include new conditions in agreements.",
            ]),
        ],
        {
          title: "Federal Communications Guidance",
          ...deckChain({
            master: PPT_MASTER({ bg: BGREF_BG1 }),
            layouts: [
              PPT_LAYOUT(
                LAYOUT_PH('<p:ph sz="quarter" idx="15"/>', {
                  lstStyle: '<a:lvl1pPr marL="0" indent="0"><a:buNone/></a:lvl1pPr>',
                }),
              ),
            ],
            slideLayouts: [1],
          }),
        },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (!c || c.score === null || c.score >= 100)
        return `list_structure ${c?.score} — typed bullets under a layout's buNone were counted as a real list`;
      return names(r, "1.3.1", "list_structure") ? null : "1.3.1 was not named";
    },
  },
  {
    file: "synthetic-207-pptx-python-pptx-default-template.pptx",
    truth:
      "A deck on python-pptx's default template — PowerPoint's own layouts: a Title Slide whose subtitle placeholder has bullets switched off in its layout, a Title and Content slide whose three body lines inherit the master's bullets, and a slide-number placeholder, which takes the master's bullet-free \"other\" style. The parser read the master alone and counted the subtitle and the slide number as list items too — five where there are three (found building the python-pptx report, 2026-10-06). Exactly three real list items, nothing typed, 100/A.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Grant Program Update").replace('type="title"', 'type="ctrTitle"') +
            PH_SP(3, '<p:ph type="subTitle" idx="1"/>', ["Fiscal year 2026 results for the board"]),
          SLIDE_TITLE("Program results") +
            PH_SP(3, '<p:ph idx="1"/>', [
              "Job training sites opened in six counties.",
              "Housing support reached four hundred families.",
              "Every award was reviewed before approval.",
            ]) +
            PH_SP(4, '<p:ph type="sldNum" sz="quarter" idx="12"/>', ["2"]),
        ],
        {
          title: "Grant Program Update 2026",
          ...deckChain({
            master: PPT_MASTER({ bg: BGREF_BG1 }),
            layouts: [
              PPT_LAYOUT(
                LAYOUT_PH('<p:ph type="ctrTitle"/>') +
                  LAYOUT_PH('<p:ph type="subTitle" idx="1"/>', {
                    lstStyle: '<a:lvl1pPr marL="0" indent="0" algn="ctr"><a:buNone/></a:lvl1pPr>',
                  }),
              ),
              PPT_LAYOUT(
                LAYOUT_PH('<p:ph type="title"/>') +
                  LAYOUT_PH('<p:ph idx="1"/>') +
                  LAYOUT_PH('<p:ph type="sldNum" sz="quarter" idx="12"/>'),
              ),
            ],
            slideLayouts: [1, 2],
          }),
        },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (!/\b3 real list item/.test(c?.findings.join(" ") ?? ""))
        return `the list census reads "${c?.findings[0]}" — the subtitle or slide number was counted`;
      return r.overallScore === 100 ? null : `the deck scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-208-pptx-google-slides-file-name-alt.pptx",
    truth:
      'Two slide pictures as Google Slides exports them when nobody described them: each "description" is the uploaded file\'s name ("GA details.png", "GA real time events.png") — a real Google Slides deck in the test set carries nine. A file name is not a description (WCAG failure F30; user decision 2026-10-06, "count it as missing"): alt_text 0, 1.1.1 named, and the finding quotes the file names.',
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Google Analytics reports") +
            SLIDE_PIC(4, "GA details.png") +
            SLIDE_PIC(5, "GA real time events.png"),
        ],
        { title: "Analytics Training" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0)
        return `alt_text ${c?.score}, not 0 — a file name counted as a description`;
      if (!/GA details\.png/.test(c.findings.join(" ")))
        return "the finding does not name the file name";
      return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  {
    file: "synthetic-209-xlsx-openpyxl-picture-alt.xlsx",
    truth:
      'A workbook with a chart image added by openpyxl, which writes descr="Picture" on every image it saves (its own source, 3.1.5) — so every openpyxl or pandas report reads as described until someone writes a description. "Picture" is a placeholder, not a description (WCAG failure F30; user decision 2026-10-06): alt_text 0, 1.1.1 named, and the finding quotes "Picture".',
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Awards",
            rows: [
              ["Program", "Award"],
              ["Job Training", "412,000"],
              ["Housing Support", "268,000"],
            ],
            pictures: ["Picture"],
          },
        ],
        { title: "FY26 Awards" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0)
        return `alt_text ${c?.score}, not 0 — "Picture" counted as a description`;
      if (!/"Picture"/.test(c.findings.join(" ")))
        return "the finding does not name the placeholder";
      return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  {
    file: "synthetic-211-pptx-grey-text-on-the-masters-white.pptx",
    truth:
      "Grey text (#999999, 2.85:1) in a text box on a slide that declares no background of its own: it shows its master's — a theme reference (bgRef 1001, bg1) that resolves to white, the default in PowerPoint's and python-pptx's templates. Contrast on such slides was never assessed (user decision 2026-10-06: follow the background to the layout and master). It is now, and the failure is caught: 1.4.3 named.",
    build: () =>
      pptx([SLIDE_TITLE("Notes") + COLOR_BOX("Figures in gray are estimates.", "999999", 1800)], {
        title: "Program Notes",
        ...deckChain({
          master: PPT_MASTER({ bg: BGREF_BG1 }),
          layouts: [
            PPT_LAYOUT(
              LAYOUT_PH('<p:ph type="title"/>', { xfrm: XFRM(838200, 365125, 10515600, 1325563) }),
            ),
          ],
          slideLayouts: [1],
        }),
      }),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null || c.score >= 100)
        return `color_contrast ${c?.score} — grey text on the master's white was not caught`;
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-212-pptx-white-text-dark-template.pptx",
    truth:
      "White text on a dark template: the master's colour map sends bg1 to the theme's dark colour (bg1=\"dk1\", a navy #1F3864), and its background references bg1, so every slide is navy. Following the background must resolve it through the colour map — reading bg1 as white would accuse the white text of 1:1, the false failure the 2026-09-01 fix ended. The white text passes: color_contrast 100, nothing asserted.",
    build: () =>
      pptx([SLIDE_TITLE("Program Update") + COLOR_BOX("Questions for the board", "FFFFFF", 1800)], {
        title: "Program Update 2026",
        ...deckChain({
          master: PPT_MASTER({
            bg: BGREF_BG1,
            clrMap: STD_CLRMAP.replace('bg1="lt1" tx1="dk1"', 'bg1="dk1" tx1="lt1"'),
          }),
          theme: OFFICE_THEME("1F3864"),
          layouts: [
            PPT_LAYOUT(
              LAYOUT_PH('<p:ph type="title"/>', { xfrm: XFRM(838200, 365125, 10515600, 1325563) }),
            ),
          ],
          slideLayouts: [1],
        }),
      }),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100)
        return `color_contrast ${c?.score} — white text on the dark template was misjudged or not assessed`;
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-213-pptx-title-in-the-bands-own-colour.pptx",
    truth:
      "A Google Slides layout paints a blue band (#304FFE) across the top of every slide; on this slide a second title is typed in the band's own blue on top of it, beside the visible white one — the pattern of a real Google Slides deck in the test set, whose screen-reader title differs from the one on screen. Text the colour of what lies beneath it is the real 1:1 case (trap 150 pins the same), and following the background through the layout now sees the band: 1.4.3 named, the 1:1 run reported.",
    build: () => {
      const title = (text: string, hex: string, id: number) =>
        `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Google Shape;${id};p15"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${XFRM(311700, 170820, 8520600, 572700)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en" sz="3600" b="1"><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill></a:rPr><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
      const band = `<p:sp><p:nvSpPr><p:cNvPr id="9" name="Google Shape;9;p2"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(-11200, -37824, 9155100, 1018500)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="304FFE"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
      return pptx(
        [
          title("Progressive Enhancement", "304FFE", 76) +
            title("Discoverability and progressive web apps", "FAFAFA", 77),
        ],
        {
          title: "Web Strategy",
          ...deckChain({
            master: PPT_MASTER({ bg: SOLID_BG("FFFFFF") }),
            layouts: [
              PPT_LAYOUT(
                band +
                  LAYOUT_PH('<p:ph type="title"/>', {
                    xfrm: XFRM(311700, 170820, 8520600, 572700),
                  }),
              ),
            ],
            slideLayouts: [1],
          }),
        },
      );
    },
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null || c.score >= 100)
        return `color_contrast ${c?.score} — the title in the band's own colour was not caught`;
      if (!/\b1:1\b|Lowest contrast 1:1/.test(c.findings.join(" ")))
        return "the 1:1 run was not reported";
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-214-docx-docxjs-no-language.docx",
    truth:
      'A report built with docx.js (npm "docx" 9.8.1): its heading styles are named "Heading 1" and "Heading 2" with no outline level of their own, its table carries Repeat Header Rows and borders, its picture is described — and, as docx.js writes every document unless told otherwise (verified), it declares no language anywhere: no w:lang, no theme language, no dc:language. The headings, table and picture are all read; the missing language is caught: title_language loses points and 3.1.1 is named.',
    build: async () =>
      rewritePackage(
        await docx(
          [
            HEADING(1, "Program Report"),
            P(BODY_TEXT),
            HEADING(2, "Program results"),
            P(BODY_TEXT),
            docxTable(true),
            DRAWING(1, "Bar chart of awards by program"),
          ].join(""),
          { title: "Program Report", styles: true, language: null },
        ),
        (n, xml) => (n === "word/styles.xml" ? DOCXJS_STYLES : xml),
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 100)
        return `heading_structure ${h?.score} — docx.js headings were not read`;
      const t = cat("table_markup")(r);
      if (!t || t.score !== 100)
        return `table_markup ${t?.score} — docx.js's header row was not read`;
      const l = cat("title_language")(r);
      if (!l || l.score === null || l.score >= 100)
        return `title_language ${l?.score} — no language, not caught`;
      return names(r, "3.1.1", "title_language") ? null : "3.1.1 was not named";
    },
  },
  {
    file: "synthetic-215-pptx-libreoffice-table-header-lost.pptx",
    truth:
      "A PowerPoint table as LibreOffice 26.2 writes it back (verified by round-tripping a headed table): its Header Row mark and table style are dropped — an empty <a:tblPr/> — and every cell's borders are baked in as solid black lines. The file no longer says which row is the header, exactly as PowerPoint would show it, so the checker must not guess one: a data table (it draws lines) with no header row — 45, 1.3.1 named, 79/C.",
    build: () =>
      pptx([SLIDE_TITLE("Awards by program") + LIBREOFFICE_TABLE(DATA_ROWS)], {
        title: "Grant Program Update",
      }),
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  {
    file: "synthetic-216-docx-python-docx-report.docx",
    truth:
      'A report as python-docx 1.2.0 builds it with no extra recipes: headings from its default template; a "Table Grid" table — python-docx has no way to mark a header row, so it has none; a picture from add_picture, which writes no description; and a 14-pt line with bold switched off (<w:b w:val="0"/>, python-docx\'s bold = False). The two defects python-docx makes easy are caught — the missing header row (45, 1.3.1) and the undescribed picture (alt_text 0, 1.1.1) — and the bold-off line is no typed heading (heading_structure 100).',
    build: () =>
      docx(
        [
          HEADING(1, "Program Report"),
          P(BODY_TEXT),
          wordGrid(DATA_ROWS, { tblPr: '<w:tblStyle w:val="TableGrid"/>' }),
          DRAWING(1),
          '<w:p><w:r><w:rPr><w:b w:val="0"/><w:sz w:val="28"/></w:rPr><w:t>Questions? Call the program office.</w:t></w:r></w:p>',
        ].join(""),
        { title: "Program Report", styles: true, stylesExtra: TABLE_STYLES },
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!t || t.score !== UNHEADERED_DATA_TABLE_SCORE)
        return `table_markup ${t?.score}, not ${UNHEADERED_DATA_TABLE_SCORE}`;
      if (!names(r, "1.3.1", "table_markup")) return "1.3.1 not named against the table";
      const a = cat("alt_text")(r);
      if (!a || a.score !== 0)
        return `alt_text ${a?.score} — the undescribed picture was not caught`;
      if (!names(r, "1.1.1", "alt_text")) return "1.1.1 not named against the picture";
      const h = cat("heading_structure")(r);
      return h && h.score === 100
        ? null
        : `heading_structure ${h?.score} — the bold-off line was read as a heading`;
    },
  },
  // ---- v1.166.0: text colour and size followed through the text styles ----
  {
    file: "synthetic-218-pptx-grey-body-text-from-the-master.pptx",
    truth:
      "Body text that sets no colour of its own takes the master's body text style — here a light grey (#999999, 2.85:1 on the white background), the way a template might soften its body text. PowerPoint resolves a run's colour and size through its shape, the layout's placeholder and the master's text styles; the check read only a colour set on the run itself, so text like this — most of the text in a real deck — was never assessed (user decision 2026-10-06: follow it). It is now, and the failure is caught: 1.4.3 named.",
    build: () =>
      pptx(
        [
          PH_SP(2, '<p:ph type="title"/>', ["Program Notes"]) +
            PH_SP(3, '<p:ph idx="1"/>', ["Figures in gray are estimates."]),
        ],
        {
          title: "Program Notes",
          ...deckChain({
            master: PPT_MASTER({
              bg: BGREF_BG1,
              txStyles: COLOURED_TX_STYLES('<a:solidFill><a:srgbClr val="999999"/></a:solidFill>'),
            }),
            layouts: [
              PPT_LAYOUT(
                LAYOUT_PH('<p:ph type="title"/>', {
                  xfrm: XFRM(838200, 365125, 10515600, 1325563),
                }) +
                  LAYOUT_PH('<p:ph idx="1"/>', { xfrm: XFRM(838200, 1825625, 10515600, 4351338) }),
              ),
            ],
            slideLayouts: [1],
          }),
        },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null || c.score >= 100)
        return `color_contrast ${c?.score} — the master's grey body text was not caught`;
      if (!/#999999/.test(c.findings.join(" "))) return "the finding does not name #999999";
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-219-pptx-white-title-on-a-darker-band.pptx",
    truth:
      "White titles on a band PowerPoint shades 25% darker than the theme's blue (accent 5, #5B9BD5 → about #2F75B5) — a real survey-results deck in the test set has six of them. The check read the shading off the band and judged the titles against the plain, lighter blue: 2.96:1, six failures that were not there (the shaded band gives about 4.85:1). From v1.166.0 a shaded colour was simply not guessed at, and the titles went unassessed. Since 2026-11-16 (user decision) the shading is computed — lumMod scales the colour's lightness — so the titles are checked against the band they are actually on and pass: every run is assessed, nothing is asserted, color_contrast 100.",
    build: () => {
      const band = `<p:sp><p:nvSpPr><p:cNvPr id="16" name="Rectangle 15">${DECORATIVE}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(832385, 0, 3218914, 6858000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:schemeClr val="accent5"><a:lumMod val="75000"/></a:schemeClr></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
      const title = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${XFRM(992206, 1608667, 2823275, 4501127)}</p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en-US" sz="4000" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>Overview</a:t></a:r></a:p></p:txBody></p:sp>`;
      return pptx(
        [
          band +
            title +
            RUN_BOX(
              "Survey results for all staff",
              ` sz="2400"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>`,
              XFRM(4547698, 1608667, 3421958, 4501127),
            ),
        ],
        {
          title: "Climate Survey Results",
          ...deckChain({
            master: PPT_MASTER({ bg: BGREF_BG1 }),
            layouts: [PPT_LAYOUT("")],
            slideLayouts: [1],
          }),
        },
      );
    },
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100)
        return `color_contrast ${c?.score} — the titles on the shaded band were judged against the plain colour`;
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-220-pptx-link-in-the-themes-link-colour.pptx",
    truth:
      "A link on a navy slide whose run says white — but PowerPoint draws link text in the theme's hyperlink colour (#0563C1, Office's), whatever colour the run states, unless the link carries PowerPoint 2019's \"use the text colour\" mark (the 2018 hlinkClr extension), which this one does not. LibreOffice draws it the same way (verified on two real decks in the test set). The check judged the run's white — 11.6:1, a pass — while what is drawn is blue on navy, 1.97:1. Link text is now judged in the colour it is drawn in: 1.4.3 named, the failure reported in #0563C1.",
    build: () => {
      const chain = deckChain({
        master: PPT_MASTER({ bg: BGREF_BG1 }),
        layouts: [PPT_LAYOUT("")],
        slideLayouts: [1],
      });
      return pptx(
        [
          SLIDE_TITLE("Annual Report") +
            RUN_BOX(
              "Read the full report",
              ` sz="1800"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:hlinkClick xmlns:r="${PPT_REL}" r:id="rIdLink"/>`,
            ),
        ],
        {
          title: "Annual Report",
          slideBgHex: "1F3864",
          ...chain,
          slideRels: {
            1:
              chain.slideRels[1] +
              `<Relationship Id="rIdLink" Type="${PPT_REL}/hyperlink" Target="https://icjia.illinois.gov/" TargetMode="External"/>`,
          },
        },
      );
    },
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null || c.score >= 100)
        return `color_contrast ${c?.score} — the link was judged in the run's white, not the colour it is drawn in`;
      if (!/#0563C1/.test(c.findings.join(" "))) return "the finding does not name #0563C1";
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-221-pptx-highlighted-text-on-a-dark-slide.pptx",
    truth:
      "Black text on a yellow highlight, on a navy slide. A highlight is painted behind the text, so the text's background is the yellow (19.6:1); the check ignored highlights and judged the black text against the navy slide — 1.81:1, a failure that is not there. Highlighted text is now judged against its highlight: nothing asserted, color_contrast 100.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Deadlines") +
            RUN_BOX(
              "Applications close March 31.",
              ` sz="1800"><a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:highlight><a:srgbClr val="FFFF00"/></a:highlight>`,
            ),
        ],
        {
          title: "Deadlines",
          slideBgHex: "1F3864",
          ...deckChain({
            master: PPT_MASTER({ bg: BGREF_BG1 }),
            layouts: [PPT_LAYOUT("")],
            slideLayouts: [1],
          }),
        },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100)
        return `color_contrast ${c?.score} — highlighted text was judged against the slide, not its highlight`;
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-222-pptx-designer-backdrop-shows-the-background.pptx",
    truth:
      "A full-slide rectangle of the kind PowerPoint's Designer lays under a slide's content: marked useBgFill — show the slide's background — while its theme style still names the accent fill an inserted shape would otherwise take (#4472C4). Five real decks in the test set carry 67 of them; LibreOffice draws them in the slide's white (verified). Small black text on it must be judged against that white (21:1), never against the style's blue (4.45:1, a failure that is not there): nothing asserted, color_contrast 100.",
    build: () => {
      const backdrop = `<p:sp useBgFill="1"><p:nvSpPr><p:cNvPr id="10" name="Rectangle 9">${DECORATIVE}</p:cNvPr><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1" noMove="1" noResize="1" noEditPoints="1" noAdjustHandles="1" noChangeArrowheads="1" noChangeShapeType="1" noTextEdit="1"/></p:cNvSpPr><p:nvPr/></p:nvSpPr><p:spPr>${XFRM(0, 0, 12192000, 6858000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln><a:noFill/></a:ln></p:spPr>${INSERTED_SHAPE_STYLE}<p:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:pPr algn="ctr"/><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;
      return pptx(
        [
          backdrop +
            SLIDE_TITLE("Sources") +
            RUN_BOX(
              "Source: ICJIA analysis of 2025 arrest data.",
              ` sz="1200"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>`,
            ),
        ],
        {
          title: "Sources",
          ...deckChain({
            master: PPT_MASTER({ bg: BGREF_BG1 }),
            layouts: [PPT_LAYOUT("")],
            slideLayouts: [1],
          }),
        },
      );
    },
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100)
        return `color_contrast ${c?.score} — the backdrop was read as its style's accent, or the text was not assessed`;
      return noAccusation(r);
    },
  },
  // ---- v1.161.0: the language declared on most of the text (2026-10-06) ----
  {
    file: "synthetic-184-docx-language-on-the-text.docx",
    truth:
      "A Word notice with no document-wide default language — no styles default, no core-properties language — whose every run is marked en-US: exactly what this report's own advice (select all the text → Review → Language → Set Proofing Language) writes. Word read only the document default, so a file fixed exactly as advised was still accused of declaring no language — 3.1.1 named, a C ceiling (found 2026-10-06). The language declared on most of the text is the document's language, as PowerPoint has always read it: title_language 100, the finding says where the language came from, nothing asserted, 100/A.",
    build: () =>
      docx(
        [
          HEADING_LANG(1, "Public Meeting Notice", "en-US"),
          P_LANG(BODY_TEXT, "en-US"),
          P_LANG(BODY_TEXT, "en-US"),
        ].join(""),
        { title: "Public Meeting Notice", styles: true, language: null },
      ),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 100) return `a document fixed as advised scored ${c.score}`;
      if (!/declared on the text itself/.test(c.findings.join(" ")))
        return "the finding does not say the language is declared on the text";
      if (accused(r, "title_language")) return "3.1.1 asserted against text marked en-US";
      return r.overallScore === 100 ? null : `the notice scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-185-pptx-one-stray-language.pptx",
    truth:
      "A deck with no deck-wide default language whose only language mark is one short French greeting; all the rest of its text is unmarked. PowerPoint credited ANY run's language, so that one word stood in for the whole deck and it got full language credit (until 2026-10-06). The language must cover more than half of the text to be the deck's: no presentation language, title_language 50, 3.1.1 named, a 79/C ceiling.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Program Update") +
            `<p:sp><p:nvSpPr><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:rPr lang="fr-FR"/><a:t>Bienvenue</a:t></a:r></a:p><a:p><a:r><a:t>Enrollment rose twelve percent this quarter across every region in the state.</a:t></a:r></a:p></p:txBody></p:sp>`,
          SLIDE_TITLE("Next Steps") +
            SLIDE_BODY(
              "The budget review is scheduled for March, with a public comment period after it.",
            ),
        ],
        { title: "Program Update", declareLanguage: false },
      ),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score === null) return "title_language unscored";
      if (c.score !== 50) return `one marked word stood in for the deck: title_language ${c.score}`;
      if (!names(r, "3.1.1", "title_language"))
        return "the missing language cost points with no 3.1.1 failure named";
      return r.overallScore === 79
        ? null
        : `the deck graded ${r.overallScore}/${r.grade}, not 79/C`;
    },
  },
  // ------------------------------------------------------------------
  // A plain drawn shape with no text needs a description or the decorative
  // mark — in Word, PowerPoint AND Excel (owner decision, 2026-11-12). Word
  // alone counted one until then; PowerPoint and Excel never looked.
  // ------------------------------------------------------------------
  {
    file: "synthetic-225-docx-undescribed-drawn-shape.docx",
    truth:
      "A Word procedure with one drawn arrow (Insert → Shapes) between two steps, carrying no text, no alt text and no decorative mark. A drawn shape is non-text content: a screen reader announces nothing for it, and whether it is a step in a diagram or a flourish only its author can say — so it needs a description or the decorative mark. alt_text must score 0, the finding must say it is a drawn shape and name both fixes, and WCAG 1.1.1 must be named against alt_text.",
    build: () =>
      docx(
        [
          HEADING(1, "Intake procedure"),
          P("Staff log the application the day it arrives."),
          DOCX_DRAWN_SHAPE(5, "Arrow: Down 4"),
          P("A reviewer is assigned within two business days."),
        ].join(""),
      ),
    check: (r) => drawnShapeFails(r, /In Word: right-click the shape/),
  },
  {
    file: "synthetic-226-pptx-undescribed-drawn-shape.pptx",
    truth:
      "A slide with a title, a sentence, and one drawn arrow with no text, no alt text and no decorative mark. PowerPoint never looked at drawn shapes (until 2026-11-12), so the same arrow that failed a Word file passed here. alt_text must score 0, the finding must say it is a drawn shape and name both fixes, and WCAG 1.1.1 must be named against alt_text.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Intake procedure") +
            SLIDE_BODY("Applications are logged, then assigned to a reviewer.") +
            SLIDE_DRAWN_SHAPE(""),
        ],
        { title: "Intake procedure" },
      ),
    check: (r) => drawnShapeFails(r, /In PowerPoint: right-click the shape/),
  },
  {
    file: "synthetic-227-xlsx-undescribed-drawn-shape.xlsx",
    truth:
      "A worksheet with a small data range and one drawn arrow floating beside it — no text, no alt text, no decorative mark. Excel never looked at drawn shapes (until 2026-11-12). alt_text must score 0, the finding must say it is a drawn shape and name both fixes, and WCAG 1.1.1 must be named against alt_text.",
    build: () =>
      xlsx(
        [
          {
            name: "FY26 Awards",
            rows: [
              ["Program", "Award"],
              ["Job Training", "412,000"],
              ["Housing Support", "268,000"],
            ],
            shapes: `<oneCellAnchor><from><col>4</col><colOff>0</colOff><row>1</row><rowOff>0</rowOff></from><ext cx="914400" cy="457200"/><sp><nvSpPr><cNvPr id="2" name="Arrow: Right 1"/><cNvSpPr/></nvSpPr><spPr><a:prstGeom xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" prst="rightArrow"/></spPr></sp><clientData/></oneCellAnchor>`,
          },
        ],
        { title: "FY26 Awards" },
      ),
    check: (r) => drawnShapeFails(r, /In Excel: right-click the shape/),
  },
  {
    file: "synthetic-228-pptx-drawn-shape-marked-decorative-twin.pptx",
    truth:
      "The same slide as synthetic-226 with one change: the arrow is marked decorative (View Alt Text → Mark as decorative). That is the author saying it carries nothing, and it is the second of the two fixes the finding offers — so it must clear it completely: alt_text has nothing to assess, no 1.1.1 is asserted, and the deck scores 100.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Intake procedure") +
            SLIDE_BODY("Applications are logged, then assigned to a reviewer.") +
            SLIDE_DRAWN_SHAPE(DECORATIVE),
        ],
        { title: "Intake procedure" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c) return "alt_text category missing";
      if (c.score !== null) return `alt_text scored ${c.score} — a decorative shape was counted`;
      if (accused(r, "alt_text")) return "1.1.1 asserted against a shape marked decorative";
      return r.overallScore === 100 ? null : `the deck scored ${r.overallScore}/${r.grade}`;
    },
  },
  // ---- v1.169.0: a few real headings over an unmarked outline (2026-11-12) ----
  {
    file: "synthetic-231-docx-one-heading-over-fake-headings.docx",
    truth:
      "A Word report with one real Heading 1 — its title — and twelve section titles that are only bold 16-point text. Beside a real heading, fake headings cost at most 40 points, so this scored 60 while the same report with NO Heading style scored 30. Twelve against one is past ten to one: heading_structure must be 30 (Critical), say how lopsided the outline is, and name 1.3.1.",
    build: () =>
      docx(
        [
          HEADING(1, "Annual Report"),
          P(BODY_TEXT),
          ...OUTLINE_SECTIONS.flatMap((t) => [FAKE_HEADING(t), P(BODY_TEXT)]),
        ].join(""),
        { styles: true },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (!c || c.score !== 30)
        return `one Heading 1 over twelve fake headings scored ${c?.score}, not 30`;
      if (!/Only 1 real heading\(s\) against 12 paragraph/.test(allFindings(r)))
        return "the finding does not say how lopsided the outline is";
      return accused(r, "heading_structure") ? null : "points lost with no 1.3.1 failure named";
    },
  },
  {
    file: "synthetic-232-pptx-one-title-over-typed-headings.pptx",
    truth:
      "A thirteen-slide deck in which only the first slide has a real title; the other twelve carry their heading typed into a text box. The same rule as Word and PDF: twelve against one is past ten to one, so slide_titles must be 30 (Critical), say so, and name 1.3.1.",
    build: () =>
      pptx(
        [
          SLIDE_TITLE("Annual Report") + SLIDE_BODY("An overview of the year."),
          ...OUTLINE_SECTIONS.map(
            (t) => SLIDE_FAKE_HEADING(t) + SLIDE_BODY("Details for this section."),
          ),
        ],
        { title: "Annual Report" },
      ),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score !== 30)
        return `one titled slide over twelve typed headings scored ${c?.score}, not 30`;
      if (!/Only 1 titled slide\(s\) against 12 heading/.test(allFindings(r)))
        return "the finding does not say how lopsided the outline is";
      return accused(r, "slide_titles") ? null : "points lost with no 1.3.1 failure named";
    },
  },
  {
    file: "synthetic-237-pptx-flyer-heading-after-a-bold-lead-in.pptx",
    truth:
      "A one-page flyer built the way a real one was (found 2026-11-16): no title placeholder, no title in the file's properties, a bullet whose first words are bold at 16 point, a bold 15-point footer line, and — stacked AFTER both — the flyer's 28-point bold heading. The checker took the first text box with any bold run of 14 point or more, so it told the author their heading was a line of body text. The heading named must be the 28-point one. One typed heading on a deck with no titled slide is a title, so slide_titles stays 100 and unscored. And the two titles must be told apart in words: the scored finding is the FILE's title (2.4.2), the advisory is the SLIDE's title — a reader took them for one issue reported twice.",
    build: () =>
      pptx(
        [
          SLIDE_BANNER("FFC000", 0, 700000, 6200000, 1600000) +
            SLIDE_LEAD_IN(
              41,
              "Understand what data you need ",
              "to most effectively use the law",
              5000000,
            ) +
            SLIDE_TEXT_BOX(
              42,
              SLIDE_RUN("Data Infrastructure Project", 1500, true),
              450000,
              6200000,
              3900000,
              500000,
            ) +
            SLIDE_TEXT_BOX(
              43,
              SLIDE_RUN("Help Improve ", 2800, true) +
                SLIDE_RUN("Order Data Systems in Illinois", 2800, true),
              480000,
              780000,
              5300000,
              1400000,
            ),
        ],
        { title: null, slideBgHex: "FFFFFF" },
      ),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score !== 100) return `slide_titles scored ${c?.score}, not an unscored 100`;
      if (accused(r, "slide_titles")) return "1.3.1 asserted against a one-slide flyer's title";
      const f = c.findings.join("\n");
      if (/typed into a text box \("Understand what data/.test(f))
        return "the bold lead-in of a bullet was named as the slide's heading";
      if (!/typed into a text box \("Help Improve Order Data Systems in Illinois"\)/.test(f))
        return "the 28-point heading was not named as the slide's heading";
      if (!/no slide title\b.*not the presentation's title/s.test(f))
        return "the slide-title advisory does not say it is not the presentation's title";
      const t = cat("title_language")(r);
      if (!t || t.score !== 50) return `title_language scored ${t?.score}, not 50`;
      if (!/No presentation title is set.*not a slide's title/s.test(t.findings.join("\n")))
        return "the scored title finding does not say it is not a slide's title";
      return names(r, "2.4.2", "title_language") ? null : "2.4.2 was not named";
    },
  },
  {
    file: "synthetic-238-pptx-bold-lead-ins-are-not-headings.pptx",
    truth:
      "Two slides with no title, each carrying a sentence whose first few words are bold at 16 point — the commonest way to start a bullet. Until 2026-11-16 one bold run of 14 point or more made the whole text box a typed heading, and two of those on an untitled deck are 'sections that exist only visually': slide_titles 30 (Critical) with a WCAG 1.3.1 Level A failure named, for bold type at the start of two sentences. A heading is styled as a whole; emphasis inside a sentence is not one. slide_titles must be 100, nothing may be called a typed heading, and 1.3.1 must not be asserted.",
    build: () =>
      pptx(
        [
          SLIDE_LEAD_IN(
            41,
            "Identify data system challenges ",
            "and opportunities for improvement",
            2000000,
          ) + SLIDE_BODY("Interviews take about one hour."),
          SLIDE_LEAD_IN(
            41,
            "Improve criminal justice systems ",
            "and support safer communities",
            2000000,
          ) + SLIDE_BODY("Participation is voluntary."),
        ],
        { title: "Interview Recruitment" },
      ),
    check: (r) => {
      const c = cat("slide_titles")(r);
      if (!c || c.score !== 100)
        return `bold lead-ins scored slide_titles ${c?.score} — emphasis was read as headings`;
      if (/typed into/i.test(allFindings(r))) return "a bold lead-in was called a typed heading";
      if (accused(r, "slide_titles")) return "1.3.1 asserted against bold type inside a sentence";
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-239-pptx-text-on-a-see-through-panel.pptx",
    truth:
      "A dark title on a white slide beside a blue 16-point line sitting on a panel filled at 20% opacity — the tinted card a real flyer put behind its call to action (2026-11-16). Until v1.171.0 the report said 'all meet the WCAG contrast minimum' and never mentioned the line; from v1.171.0 it said the line could not be checked. It can be: a see-through fill over one stated colour draws one colour, each channel fill·α + beneath·(1−α) — here #D0DFE6 — and blue #0070C0 on it is 3.77:1, under the 4.5:1 minimum for 16-point text. Both runs must be checked, the line must fail, the finding must show the blended colour, and 1.4.3 must be named.",
    build: () =>
      pptx(
        [
          PANEL_SLIDE(
            SLIDE_SEE_THROUGH_PANEL(...PANEL_AT),
            SLIDE_RUN("Email the project team to take part.", 1600, false, "0070C0"),
          ),
        ],
        { title: "Join the Study", slideBgHex: "FFFFFF" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null) return "color_contrast was not assessed";
      const f = c.findings.join("\n");
      if (!/2 colored text run\(s\) checked; 1 below the WCAG minimum/.test(f))
        return `the line on the see-through panel was not measured: ${f.slice(0, 90)}`;
      if (!/3\.77:1 \(#0070C0 on #D0DFE6\)/.test(f))
        return "the finding does not show the blended colour the text sits on";
      if (/could not be checked/.test(f)) return "a measured run is still reported as unchecked";
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-240-docx-bold-lead-ins-are-not-headings.docx",
    truth:
      "A Word memo with a real Heading 1 and two paragraphs that each begin with a few bold words at 14 point — 'Deadline: applications close on March 3.' Word's check for headings typed by hand accepted a paragraph when ANY run in it was bold and large, so each of these sentences was a fake heading: a scored WCAG 1.3.1 finding against bold type at the start of a sentence. The same rule PowerPoint took in v1.171.0 (trap 238): every run that carries text must be bold and large. heading_structure must be 100, no paragraph may be called a look-alike heading, and 1.3.1 must not be asserted.",
    build: () =>
      docx(
        [
          HEADING(1, "Grant Application Notice"),
          P(BODY_TEXT),
          DOCX_LEAD_IN("Deadline: ", "applications close on March 3."),
          DOCX_LEAD_IN("Who may apply: ", "units of local government in Illinois."),
          P(BODY_TEXT),
        ].join(""),
        { title: "Grant Application Notice", styles: true },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (!c || c.score !== 100)
        return `bold lead-ins scored heading_structure ${c?.score} — emphasis was read as headings`;
      if (/formatted to look like headings/i.test(allFindings(r)))
        return "a sentence with a bold start was called a look-alike heading";
      if (accused(r, "heading_structure")) return "1.3.1 asserted against bold type in a sentence";
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-241-pptx-text-on-a-gradient-is-disclosed.pptx",
    truth:
      "The same slide with the panel filled by a gradient. No single colour lies behind the blue line, so its contrast cannot be judged — and the report must say so. Until v1.171.0 it said 'all meet the WCAG contrast minimum' at 100 and 'No issues found' over text it had skipped. color_contrast stays 100 on the title it could check, the finding must count the one run it could not, the label must read 'No scored issues', and no 1.4.3 failure may be asserted for text that was never measured.",
    build: () =>
      pptx(
        [
          PANEL_SLIDE(
            SLIDE_GRADIENT_PANEL(...PANEL_AT),
            SLIDE_RUN("Email the project team to take part.", 1600, false, "0070C0"),
          ),
        ],
        { title: "Join the Study", slideBgHex: "FFFFFF" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100) return `color_contrast scored ${c?.score}, not 100`;
      const f = c.findings.join("\n");
      if (!/1 colored text run\(s\) checked; all meet/.test(f))
        return "the title's checked run is not reported";
      if (!/Advisory — not scored: 1 more text run\(s\) could not be checked/.test(f))
        return "the run on the gradient was skipped without a word";
      if (c.severity !== "No scored issues")
        return `the label reads "${c.severity}" over text that was never checked`;
      return names(r, "1.4.3", "color_contrast")
        ? "a 1.4.3 failure is asserted for text that was not measured"
        : null;
    },
  },
  {
    file: "synthetic-242-pptx-dark-text-on-a-see-through-panel-twin.pptx",
    truth:
      "Trap 239 with the line set in near-black instead of blue: 12.7:1 on the same tinted panel. Measuring see-through fills must not turn every tinted card into an accusation — both runs must be checked, both must pass, color_contrast must be a clean 100 with nothing left unchecked, and it must never score below its flawed twin.",
    build: () =>
      pptx(
        [
          PANEL_SLIDE(
            SLIDE_SEE_THROUGH_PANEL(...PANEL_AT),
            SLIDE_RUN("Email the project team to take part.", 1600, false, "1A1A1A"),
          ),
        ],
        { title: "Join the Study", slideBgHex: "FFFFFF" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100) return `color_contrast scored ${c?.score}, not 100`;
      const f = c.findings.join("\n");
      if (!/2 colored text run\(s\) checked; all meet/.test(f))
        return "the line on the see-through panel was not measured";
      if (/could not be checked/.test(f)) return "a measured run is still reported as unchecked";
      if (names(r, "1.4.3", "color_contrast")) return "1.4.3 asserted against 12.7:1 text";
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-243-pptx-see-through-panel-over-a-picture.pptx",
    truth:
      "The see-through panel again, this time lying on a full-slide picture. What shows through a 20% fill is the picture, which is not one colour, so the blue line on it cannot be judged — however tempting it is to blend with the slide's white. It must stay unchecked and be counted as such, and no 1.4.3 failure may be asserted. The guard on trap 239's rule: a see-through fill is computed only over one stated colour.",
    build: () =>
      pptx(
        [
          `<p:pic><p:nvPicPr><p:cNvPr id="50" name="Picture 50" descr="A desk covered in printed charts"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip/></p:blipFill><p:spPr>${XFRM(0, 0, 12192000, 6858000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>` +
            SLIDE_SEE_THROUGH_PANEL(...PANEL_AT) +
            SLIDE_TEXT_BOX(
              44,
              SLIDE_RUN("Email the project team to take part.", 1600, false, "0070C0"),
              5400000,
              2700000,
              3400000,
              1000000,
            ),
        ],
        { title: "Join the Study", slideBgHex: "FFFFFF" },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c) return "color_contrast missing";
      if (c.score !== null) return `text over a picture was scored ${c.score}`;
      if (names(r, "1.4.3", "color_contrast"))
        return "a 1.4.3 failure is asserted for text over a picture";
      return /text on a picture/.test(c.findings.join("\n"))
        ? null
        : "the unassessed text is not explained";
    },
  },
  {
    file: "synthetic-244-pptx-link-drawn-in-one-of-two-colours.pptx",
    truth:
      "A 16-point link on the see-through panel, set to blue #0070C0 and carrying PowerPoint 2019's mark asking to be drawn in its text's colour. Earlier versions ignore the mark and draw the theme's link colour, #0563C1, so which colour a reader sees depends on what opens the file — and the checker called every such link unknown unless the two colours were equal. Here it does not matter which is drawn: 3.77:1 and 4.32:1 are both under 4.5:1. Where both colours give the same verdict the link is judged, so this one must fail and name 1.4.3. (This is the link on the real flyer of 2026-11-16.)",
    build: () => {
      const chain = deckChain({
        master: PPT_MASTER({ bg: BGREF_BG1 }),
        layouts: [PPT_LAYOUT("")],
        slideLayouts: [1],
      });
      return pptx(
        [
          PANEL_SLIDE(
            SLIDE_SEE_THROUGH_PANEL(...PANEL_AT),
            SLIDE_LINK_RUN("project@example.org", 1600, "0070C0"),
          ),
        ],
        {
          title: "Join the Study",
          slideBgHex: "FFFFFF",
          ...chain,
          slideRels: {
            1:
              chain.slideRels[1] +
              `<Relationship Id="rIdLink" Type="${PPT_REL}/hyperlink" Target="mailto:project@example.org" TargetMode="External"/>`,
          },
        },
      );
    },
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null) return "color_contrast was not assessed";
      const f = c.findings.join("\n");
      if (!/2 colored text run\(s\) checked; 1 below the WCAG minimum/.test(f))
        return `the link was not judged though both of its colours fail: ${f.slice(0, 90)}`;
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-247-pptx-red-text-on-a-darker-shade.pptx",
    truth:
      "Red 28-point text on a slide filled 'Accent 5, Darker 50%' — the theme's blue #5B9BD5 with lumMod 50000, which PowerPoint draws as dark navy #1F4E79. A real survey-results deck in the test set has two such lines (found 2026-11-16, and rendered: red on navy). Any colour carrying a modifier used to be unknown, so they were never judged and the deck's contrast read 100. A shaded colour is now computed: red on that navy is 2.17:1, under even the 3:1 that large text needs. The line must be checked, must fail against the computed navy, and 1.4.3 must be named.",
    build: () =>
      pptx([SHADED_SLIDE('<a:lumMod val="50000"/>', "FF0000")], {
        title: "Survey Results",
        slideBgHex: "FFFFFF",
      }),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score === null) return "color_contrast was not assessed — the shade was skipped";
      const f = c.findings.join("\n");
      if (!/1 colored text run\(s\) checked; 1 below the WCAG minimum/.test(f))
        return `red on a darker shade was not caught: ${f.slice(0, 90)}`;
      const bg = /\(#FF0000 on #([0-9A-F]{6})\)/.exec(f)?.[1];
      if (!bg) return "the finding does not show the pair it measured";
      const off = [0, 1, 2].map((i) =>
        Math.abs(parseInt(bg.slice(i * 2, i * 2 + 2), 16) - [0x1f, 0x4e, 0x79][i]!),
      );
      if (off.some((d) => d > 1))
        return `the shade was computed as #${bg}, not PowerPoint's #1F4E79`;
      return names(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-248-pptx-white-text-on-a-darker-shade-twin.pptx",
    truth:
      "Trap 247 with the line in white: 8.6:1 on the same shaded navy. Computing shades must not turn every darker band into an accusation — the line must be checked and pass, color_contrast must be a clean 100 with nothing left unchecked, and it must never score below its flawed twin.",
    build: () =>
      pptx([SHADED_SLIDE('<a:lumMod val="50000"/>', "FFFFFF")], {
        title: "Survey Results",
        slideBgHex: "FFFFFF",
      }),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100) return `color_contrast scored ${c?.score}, not 100`;
      const f = c.findings.join("\n");
      if (!/1 colored text run\(s\) checked; all meet/.test(f))
        return "white text on the shaded slide was not measured";
      if (/could not be checked/.test(f)) return "a measured run is still reported as unchecked";
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-249-pptx-a-tinted-colour-is-not-guessed.pptx",
    truth:
      "The same slide with the backdrop's colour changed by `tint` instead of lumMod. Only PowerPoint's 'lighter / darker' pair (lumMod, lumOff) is computed; tint, shade, satMod and the rest are different arithmetic that this checker does not claim to reproduce. The red line on it must stay unchecked and be counted as such, and no 1.4.3 failure may be asserted — the guard on trap 247's rule.",
    build: () =>
      pptx([SHADED_SLIDE('<a:tint val="50000"/>', "FF0000")], {
        title: "Survey Results",
        slideBgHex: "FFFFFF",
      }),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c) return "color_contrast missing";
      if (c.score !== null) return `text on a tinted colour was scored ${c.score}`;
      return names(r, "1.4.3", "color_contrast")
        ? "a 1.4.3 failure is asserted against a colour that was not computed"
        : null;
    },
  },
  // ---- 2026-12-04 (accuracy review): headings faked with a style ----
  {
    file: "synthetic-276-docx-headings-faked-with-a-paragraph-style.docx",
    truth:
      'Section titles in a paragraph style the author made — "Section Head", bold and 18 point, with the bold coming from the style it is based on — and never a Heading style. To a sighted reader they are headings; to a screen reader they are ordinary paragraphs. The check for headings typed by hand read only formatting written on the run itself, so a document that put the same bold-and-large look in a style graded 100/A (accuracy review, 2026-12-04). Bold and size are now read through the paragraph style and the styles it is based on: the three titles are named as look-alike headings, heading structure is scored as in synthetic-101, and 1.3.1 is asserted.',
    build: () =>
      docx(
        [
          STYLED_P("SectionHead", "Introduction"),
          P(BODY_TEXT),
          STYLED_P("SectionHead", "Findings"),
          P(BODY_TEXT),
          STYLED_P("SectionHead", "Recommendations"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Orchard Committee Report", stylesExtra: SECTION_HEAD_STYLES },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      const named = linesOf(r, "heading_structure", "docx.heading_structure.lookalike_list_item");
      if (named.length !== 3)
        return `${named.length} look-alike heading(s) named, not 3 — the style's bold and size were not read`;
      if (
        !["Introduction", "Findings", "Recommendations"].every((t) =>
          named.some((l) => l.includes(t)),
        )
      )
        return `named: ${JSON.stringify(named)}`;
      if (c?.score !== 30) return `heading_structure ${c?.score}, not the 30 synthetic-101 scores`;
      if (!names(r, "1.3.1", "heading_structure")) return "1.3.1 was not named";
      return r.overallScore === 69 && r.grade === "D"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 69/D`;
    },
  },
  {
    file: "synthetic-277-docx-headings-faked-with-a-character-style.docx",
    truth:
      'The same three section titles, made bold and 16 point by a character style applied to their text ("Title Text", based on a bold style) — again no Heading style, and again nothing written on the run itself. Read through the character style and what it is based on, each is a look-alike heading: three named, heading structure 30, 1.3.1 asserted.',
    build: () =>
      docx(
        [
          CHAR_STYLED_P("TitleText", "Introduction"),
          P(BODY_TEXT),
          CHAR_STYLED_P("TitleText", "Findings"),
          P(BODY_TEXT),
          CHAR_STYLED_P("TitleText", "Recommendations"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Orchard Committee Report", stylesExtra: SECTION_HEAD_STYLES },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      const named = linesOf(r, "heading_structure", "docx.heading_structure.lookalike_list_item");
      if (named.length !== 3) return `${named.length} look-alike heading(s) named, not 3`;
      if (c?.score !== 30) return `heading_structure ${c?.score}, not 30`;
      return names(r, "1.3.1", "heading_structure") ? null : "1.3.1 was not named";
    },
  },
  {
    file: "synthetic-278-docx-styled-headings-and-emphasis-twin.docx",
    truth:
      'The other side of synthetics 276 and 277. The section titles use a custom style that IS a heading (it sets an outline level), so they are real headings however they look. Around them are the things a style-reading rule could wrongly catch: a short line in a bold style at body size ("Note Line", 11 point — bold, not large), a short line whose style is large but whose run turns bold off, and a long paragraph in the bold-and-large style (a pull quote, far too long to be a title). None is a look-alike heading: heading structure 100, nothing named, nothing asserted.',
    build: () =>
      docx(
        [
          STYLED_P("ChapterHead", "Introduction"),
          P(BODY_TEXT),
          STYLED_P("NoteLine", "Bring gloves and a trowel."),
          STYLED_P("ChapterHead", "Findings"),
          `<w:p><w:pPr><w:pStyle w:val="SectionHead"/></w:pPr><w:r><w:rPr><w:b w:val="0"/></w:rPr><w:t>Planting day is the second Saturday.</w:t></w:r></w:p>`,
          STYLED_P("SectionHead", BODY_TEXT),
          P(BODY_TEXT),
        ].join(""),
        { title: "Orchard Committee Report", stylesExtra: SECTION_HEAD_STYLES },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (hasCode(r, "heading_structure", "docx.heading_structure.lookalike_headings"))
        return `a real heading, an emphasis line or a pull quote was called a look-alike heading: ${JSON.stringify(linesOf(r, "heading_structure", "docx.heading_structure.lookalike_list_item"))}`;
      if (c?.score !== 100) return `heading_structure ${c?.score}, not 100`;
      if (accused(r, "heading_structure")) return "1.3.1 asserted";
      return noAccusation(r);
    },
  },
  // ---- 2026-12-04 (accuracy review): a title row marked as the header row ----
  {
    file: "synthetic-284-docx-title-row-marked-as-the-header-row.docx",
    truth:
      'A bordered Word table whose first row is a title — "Enrollment by county", one cell merged across both columns — with the Header Row mark on it, and the row of column headings ("County", "Enrolled") under it left unmarked. The table has a header row as far as its settings go, so it scored 100. But the Header Row mark reaches only the first row: a screen reader is given the title as the heading of every column, and a PDF saved from this file tags the real headings as data. A one-cell title row is not a header row: the table scores as a table with no header row, 1.3.1 is named, and the finding says to mark both rows or move the title to a caption. (The same table with BOTH rows marked is the table in synthetic-126, which must stay clean.)',
    build: () =>
      tableMemo(
        docxMergedHeaderTable().replace(
          "<w:tr><w:trPr><w:tblHeader/></w:trPr><w:tc><w:p><w:r><w:t>County",
          "<w:tr><w:tc><w:p><w:r><w:t>County",
        ),
      ),
    check: (r) => {
      if (!hasCode(r, "table_markup", "docx.table_markup.header_row_is_title"))
        return "a title row marked as the header row was accepted as the table's header row";
      return unheaderedTableParity(r, { wholeDocument: true });
    },
  },
  // ---- 2026-12-04 (accuracy review): reported, and not true (Word) ----
  {
    file: "synthetic-287-docx-text-box-with-words-and-a-described-picture.docx",
    truth:
      'A text box holding a sentence and, under it, a picture with a description. Two things to read, both readable. The image count judged the text box by looking for any picture anywhere inside it, found the described one, and counted the BOX as a second, undescribed image: "1 of 2 meaningful image(s) have alt text", a 1.1.1 failure, with the report sending the author to add alt text to a box of words (accuracy review, 2026-12-04). A picture inside a text box is counted once, as itself: 1 of 1 described, alt_text 100, nothing placed.',
    build: () =>
      docx(
        [
          HEADING(1, "Orchard Committee Report"),
          P(BODY_TEXT),
          TEXT_BOX(
            7,
            P("Key fact: the north orchard packed 412 crates.") +
              `<w:p><w:r>${PICTURE_DRAWING(8, "Bar chart of crates packed by orchard; the north orchard is highest at 412.")}</w:r></w:p>`,
          ),
          P(BODY_TEXT),
        ].join(""),
        { title: "Orchard Committee Report", styles: true },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 100)
        return `alt_text ${c?.score}, not 100 — the text box was counted as an undescribed image`;
      if (hasCode(r, "alt_text", "docx.alt_text.images_missing_alt"))
        return "an image was reported as missing alt text";
      if (hasCode(r, "alt_text", "docx.alt_text.where_image")) return "an image was placed";
      if (accused(r, "alt_text")) return "1.1.1 asserted";
      return noAccusation(r);
    },
  },
  {
    file: "synthetic-288-docx-text-box-with-words-and-an-undescribed-picture.docx",
    truth:
      "The other side of synthetic-287: the same text box, the picture inside it with no description. It must be reported — once. The picture is the image; the box of words is not a second one: 0 of 1 described, alt_text 0, the picture placed by its own name, 1.1.1 named.",
    build: () =>
      docx(
        [
          HEADING(1, "Orchard Committee Report"),
          P(BODY_TEXT),
          TEXT_BOX(
            7,
            P("Key fact: the north orchard packed 412 crates.") +
              `<w:p><w:r>${PICTURE_DRAWING(8)}</w:r></w:p>`,
          ),
          P(BODY_TEXT),
        ].join(""),
        { title: "Orchard Committee Report", styles: true },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0`;
      const d = (c.findingDetails ?? []).find((x) => x.code === "docx.alt_text.images_with_alt");
      if (d?.count !== 0 || d?.total !== 1)
        return `counted ${d?.count} of ${d?.total} described, not 0 of 1`;
      const where = linesOf(r, "alt_text", "docx.alt_text.where_image");
      if (where.length !== 1 || !where[0]!.includes("Picture 8"))
        return `placed: ${JSON.stringify(where)}`;
      return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  {
    file: "synthetic-289-docx-deleted-picture-and-deleted-heading-text.docx",
    truth:
      'A report with one described picture and a real outline — and two tracked changes nobody has accepted yet: an undescribed picture that was DELETED, and a Heading 2 whose words were deleted. Deleted content is struck through on screen and gone the moment the changes are accepted; it is not the document. The checker read it as live: the deleted picture was an image missing alt text (1.1.1), and the heading whose text was a pending deletion was "a heading style applied to a blank line". Tracked deletions are left out: 1 of 1 pictures described, no empty heading reported, 100/A.',
    build: () =>
      docx(
        [
          HEADING(1, "Orchard Committee Report"),
          P(BODY_TEXT),
          `<w:p><w:r>${PICTURE_DRAWING(21, "Rows of pear trees in blossom beside the packing shed.")}</w:r></w:p>`,
          `<w:p>${TRACKED_DELETION(`<w:r>${PICTURE_DRAWING(22)}</w:r>`)}</w:p>`,
          HEADING(2, "Packing"),
          P(BODY_TEXT),
          `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr>${TRACKED_DELETION("<w:r><w:delText>Storage over winter</w:delText></w:r>")}</w:p>`,
          P(BODY_TEXT),
        ].join(""),
        { title: "Orchard Committee Report", styles: true },
      ),
    check: (r) => {
      const alt = cat("alt_text")(r);
      if (!alt || alt.score !== 100)
        return `alt_text ${alt?.score}, not 100 — a deleted picture was counted`;
      const d = (alt.findingDetails ?? []).find(
        (x) => x.code === "docx.alt_text.all_images_have_alt",
      );
      if (d && (d.count !== 1 || d.total !== 1))
        return `counted ${d.count} of ${d.total}, not 1 of 1`;
      if (hasCode(r, "heading_structure", "docx.heading_structure.empty_headings"))
        return "a heading whose text is a pending deletion was reported as a blank heading";
      const h = cat("heading_structure")(r);
      if (h?.score !== 100) return `heading_structure ${h?.score}, not 100`;
      if (linesOf(r, "heading_structure", "docx.heading_structure.outline_item").length !== 2)
        return "the outline does not hold exactly the two live headings";
      return noAccusation(r);
    },
  },
  // ---- 2026-12-04 (accuracy review): nothing in it is not a grade ----
  {
    file: "synthetic-293-pptx-no-slides.pptx",
    truth:
      "A presentation file with no slides in it. It graded 79/C for its missing title — a judgement on a deck that has nothing to judge (accuracy review, 2026-12-04). A document with nothing in it is refused, with a message that says it has no slides.",
    build: () => pptx([], { title: null }),
    check: neverGraded,
    refused: refusedAsEmpty(/no slides/i),
  },
  {
    file: "synthetic-294-xlsx-empty-workbook.xlsx",
    truth:
      'A new workbook saved without anything typed into it: one sheet, no cells, no pictures. It graded 100/A — "cleared every automated WCAG check" — because there was nothing in it to fail. That is not a pass. It is refused, with a message that says the workbook is empty.',
    build: () => xlsx([{ name: "Sheet1", rows: [] }], { title: "Orchard Counts" }),
    check: neverGraded,
    refused: refusedAsEmpty(/empty|nothing in/i),
  },
  {
    file: "synthetic-295-docx-nothing-in-the-body.docx",
    truth:
      "A Word document with a title in its properties and nothing in its body: no words, no picture, no table. It graded as a document. It is refused, with a message that says there is nothing in it.",
    build: () => docx("<w:p/>", { title: "Orchard Committee Report" }),
    check: neverGraded,
    refused: refusedAsEmpty(/nothing in|no text/i),
  },
  {
    file: "synthetic-296-xlsx-one-cell-twin.xlsx",
    truth:
      "The other side of synthetic-294: a workbook with a single word in a single cell. Small is not empty — anything in it is content, and it is analysed and graded like any workbook.",
    build: () => xlsx([{ name: "Counts", rows: [["Pears"]] }], { title: "Orchard Counts" }),
    check: (r) =>
      r.categories.length > 0 && typeof r.overallScore === "number"
        ? null
        : "a workbook with one cell in it was not analysed",
  },
  // ---- 2026-12-04 (accuracy review): descriptions the program wrote ----
  {
    file: "synthetic-304-docx-descriptions-the-program-wrote.docx",
    truth:
      'Three pictures in a Word report. One has a description a person wrote. The other two carry what Word wrote when the picture was pasted in and nobody looked: "A picture containing text" and "A calendar on a wall", each followed by the line Word adds to say so — "Description automatically generated", or in newer versions "AI-generated content may be incorrect." A machine\'s unreviewed guess is not the author\'s description, and the text says of itself that it is one (the real test set has 63, among them "A bed in a room" on a report about prisons). All three counted as described: alt text 100. The two are counted as missing — 1 of 3, alt_text 33, 1.1.1 named — and quoted so the author can find them.',
    build: () =>
      docx(
        [
          HEADING(1, "Orchard Committee Report"),
          P(BODY_TEXT),
          DRAWING(1, "Rows of pear trees in blossom beside the packing shed."),
          DRAWING(2, "A picture containing text&#xA;&#xA;Description automatically generated"),
          DRAWING(3, "A calendar on a wall&#xA;&#xA;AI-generated content may be incorrect."),
        ].join(""),
        { title: "Orchard Committee Report", styles: true },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 33)
        return `alt_text ${c?.score}, not 33 — a description the program wrote counted as the author's`;
      const all = c.findings.join("\n");
      if (!all.includes("Description automatically generated"))
        return "the machine-written description was not quoted";
      if (!all.includes("AI-generated content may be incorrect"))
        return "the newer machine-written description was not quoted";
      return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  // ---- 2026-12-04 (accuracy review): a language code that is no language ----
  {
    file: "synthetic-308-docx-language-code-that-is-no-language.docx",
    truth:
      'A Word document with a real outline and a title, whose language is declared as "xx-XX". There is no language "xx": a screen reader cannot choose a voice from it. Two letters were enough for the check, so the declaration earned full credit and the document graded 100/A. As in PDF (synthetic-305), a code that is no language is an unusable declaration: partial credit for title and language (75), 3.1.1 named.',
    build: () =>
      docx([HEADING(1, "Orchard Committee Report"), P(BODY_TEXT), P(BODY_TEXT)].join(""), {
        title: "Orchard Committee Report",
        styles: true,
        language: "xx-XX",
      }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (c?.score !== 75)
        return `title_language ${c?.score}, not 75 — "xx-XX" was accepted as a language`;
      if (!names(r, "3.1.1", "title_language")) return "3.1.1 was not named";
      return r.overallScore === 89 && r.grade === "B"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  // ---- 2026-12-04 (accuracy review): saying exactly where ----
  {
    file: "synthetic-312-docx-two-undescribed-pictures-in-one-group.docx",
    truth:
      'Two pictures grouped together, neither described, the group itself not described either. The report sends the author to each undescribed picture by the name Word shows in its Selection Pane — and it named both of these "Group 50", the group\'s name: two identical lines, and no way to tell which picture each meant (accuracy review, 2026-12-04). Each member of a group is named by its own name, with the group it is in: "Picture 51 in Group 50" and "Picture 52 in Group 50".',
    build: () =>
      docx(
        [
          HEADING(1, "Orchard Committee Report"),
          P(BODY_TEXT),
          `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="1800000" cy="600000"/><wp:docPr id="50" name="Group 50"/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"><wpg:wgp xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"><wpg:cNvGrpSpPr/><wpg:grpSpPr/>${[
            51, 52,
          ]
            .map(
              (id) =>
                `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill/><pic:spPr/></pic:pic>`,
            )
            .join("")}</wpg:wgp></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`,
          P(BODY_TEXT),
        ].join(""),
        { title: "Orchard Committee Report", styles: true },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0`;
      const where = linesOf(r, "alt_text", "docx.alt_text.where_image");
      if (where.length !== 2) return `${where.length} pictures placed, not 2`;
      if (where[0] === where[1]) return `both pictures are placed by the same words: ${where[0]}`;
      return where[0]!.includes("Picture 51 in Group 50") &&
        where[1]!.includes("Picture 52 in Group 50")
        ? null
        : `placed: ${JSON.stringify(where)}`;
    },
  },
  {
    file: "synthetic-313-docx-link-with-no-text-in-the-page-header.docx",
    truth:
      'A report whose page header holds a link with no text. An undescribed picture in a header is placed "In the header"; a link there was placed nowhere — "the link to …" and nothing else — so the author searched the body for a link that is not in it. A link in a header, footer or note is placed there, like a picture.',
    build: () =>
      docx([HEADING(1, "Orchard Committee Report"), P(BODY_TEXT), P(BODY_TEXT)].join(""), {
        title: "Orchard Committee Report",
        styles: true,
        headerXml:
          '<w:p><w:r><w:t>Orchard Committee </w:t></w:r><w:hyperlink r:id="rIdNone"><w:r><w:t></w:t></w:r></w:hyperlink></w:p>',
      }),
    check: (r) => {
      const where = linesOf(r, "link_quality", "docx.link_quality.where_link");
      if (where.length !== 1) return `${where.length} links placed, not 1`;
      return where[0]!.startsWith("Where: In the header")
        ? null
        : `the link in the header is placed as: ${where[0]}`;
    },
  },
  // ---- 2026-12-04 (owner decision): one line above the first heading ----
  {
    file: "synthetic-314-docx-letterhead-line-above-the-first-heading.docx",
    truth:
      "A committee agenda the way an office template makes one: the organisation's name on the first line, in the template's own bold 14-point \"Letterhead\" style, then a real Heading 1 and Heading 2 sections. Since bold and size are read through styles (synthetic-276), that first line looked like a heading that was not marked as one, and the agenda lost a grade: 89/B, with WCAG 1.3.1 named. It is a letterhead. In a document that HAS real headings, a single look-alike line above the first of them is a letterhead or title line, not an unmarked section heading (owner decision, 2026-12-04, on a real agenda in the test set): not scored, no criterion named, and reported as an advisory note that quotes the line. 100/A.",
    build: () =>
      docx(
        [
          STYLED_P("LetterheadLine", "Riverside Allotment Society"),
          HEADING(1, "Committee Meeting Agenda"),
          P(BODY_TEXT),
          HEADING(2, "Reports"),
          P(BODY_TEXT),
          HEADING(2, "Any other business"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Committee Meeting Agenda", stylesExtra: LETTERHEAD_STYLE },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      if (c?.score !== 100)
        return `heading_structure ${c?.score}, not 100 — a letterhead line was scored as an unmarked heading`;
      if (hasCode(r, "heading_structure", "docx.heading_structure.lookalike_headings"))
        return "the letterhead line was reported as a look-alike heading";
      const note = linesOf(
        r,
        "heading_structure",
        "docx.heading_structure.letterhead_line_lookalike",
      );
      if (note.length !== 1) return "the advisory note about the line is missing";
      if (
        !note[0]!.startsWith("Advisory — not scored") ||
        !note[0]!.includes("Riverside Allotment Society")
      )
        return `the note reads: ${note[0]}`;
      if (accused(r, "heading_structure")) return "1.3.1 asserted against a letterhead line";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-315-docx-two-lookalike-lines-above-the-first-heading.docx",
    truth:
      "The other side of synthetic-314: the same agenda with TWO bold 14-point lines above the first real heading. One line is a letterhead; two are a title block doing the work of headings without being marked. The exemption is for a single line only: both are named as look-alike headings, heading structure loses its points (70), 1.3.1 is named, 89/B.",
    build: () =>
      docx(
        [
          STYLED_P("LetterheadLine", "Riverside Allotment Society"),
          STYLED_P("LetterheadLine", "Annual General Meeting"),
          HEADING(1, "Committee Meeting Agenda"),
          P(BODY_TEXT),
          HEADING(2, "Reports"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Committee Meeting Agenda", stylesExtra: LETTERHEAD_STYLE },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      const named = linesOf(r, "heading_structure", "docx.heading_structure.lookalike_list_item");
      if (named.length !== 2) return `${named.length} look-alike heading(s) named, not 2`;
      if (hasCode(r, "heading_structure", "docx.heading_structure.letterhead_line_lookalike"))
        return "two lines above the first heading were excused as a letterhead";
      if (c?.score !== 70) return `heading_structure ${c?.score}, not 70`;
      if (!names(r, "1.3.1", "heading_structure")) return "1.3.1 was not named";
      return r.overallScore === 89 && r.grade === "B"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  {
    file: "synthetic-316-docx-one-lookalike-line-after-the-first-heading.docx",
    truth:
      "And the third side: one bold 14-point line AFTER the first real heading, over its own paragraph of text. Below the first heading a look-alike line is a section title somebody did not mark, exactly as before: it is named, heading structure loses its points (85), 1.3.1 is named, 89/B.",
    build: () =>
      docx(
        [
          HEADING(1, "Committee Meeting Agenda"),
          P(BODY_TEXT),
          STYLED_P("LetterheadLine", "Treasurer's report"),
          P(BODY_TEXT),
          HEADING(2, "Any other business"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Committee Meeting Agenda", stylesExtra: LETTERHEAD_STYLE },
      ),
    check: (r) => {
      const c = cat("heading_structure")(r);
      const named = linesOf(r, "heading_structure", "docx.heading_structure.lookalike_list_item");
      if (named.length !== 1 || !named[0]!.includes("Treasurer"))
        return `named: ${JSON.stringify(named)}`;
      if (hasCode(r, "heading_structure", "docx.heading_structure.letterhead_line_lookalike"))
        return "a line after the first heading was excused as a letterhead";
      if (c?.score !== 85) return `heading_structure ${c?.score}, not 85`;
      if (!names(r, "1.3.1", "heading_structure")) return "1.3.1 was not named";
      return r.overallScore === 89 && r.grade === "B"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  // ---- 2026-12-07: a budget form — the box to type in, and the hidden text ----
  {
    file: "synthetic-317-xlsx-empty-text-box-to-type-in.xlsx",
    truth:
      'A small cost sheet with the words "Notes on these costs:" and, under them, an empty text box for the person filling in the form to type into: Excel\'s own name for it ("TextBox 1"), a pale fill, an outline, nothing typed, and no mark on the shape that says it is a text box. A real budget form had seven of these, one under each narrative label. The checker counted them, correctly, and then described each as "a rectangle, line, arrow or other shape" and told the author to mark it decorative — the wrong fix for the one place a person is asked to write, and one that would hide the box from a screen reader for good. A person moving through the cells with a keyboard never lands on a floating box. The count and the score do not change: alt_text 0, WCAG 1.1.1 named. The words do: the finding and the place line must say it is an empty text box and that a cell should take its place, and must not offer the decorative mark as a way out.',
    build: () =>
      xlsx(
        [
          {
            name: "Orchard Costs",
            rows: [
              ["Cost", "Amount"],
              ["Saplings", "1,200"],
              ["Ladders", "340"],
              [],
              ["Notes on these costs:"],
            ],
            table: { name: "Costs", ref: "A1:B3", headerRowCount: 1 },
            shapes: EMPTY_TEXT_BOX(5),
          },
        ],
        { title: "Orchard Cost Form" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0 — the box was not counted`;
      if (!hasCode(r, "alt_text", "xlsx.alt_text.empty_text_boxes"))
        return "the finding does not say it is an empty text box";
      if (hasCode(r, "alt_text", "xlsx.alt_text.drawn_shapes"))
        return "the box was also described as a rectangle, line or arrow";
      const where = linesOf(r, "alt_text", "xlsx.alt_text.where_image");
      if (where.length !== 1) return `${where.length} place lines, not 1`;
      const line = where[0]!;
      if (!line.includes("Sheet “Orchard Costs”") || !line.includes("cell A6"))
        return `the place line does not say where the box is: ${line}`;
      if (!/use a cell instead/i.test(line)) return "the place line does not say to use a cell";
      if (/Mark as decorative, or describe/.test(c.findings.join(" ")))
        return "the author is told to mark a box people must fill in as decorative";
      return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named against alt_text";
    },
  },
  {
    file: "synthetic-318-xlsx-notes-typed-in-a-cell-twin.xlsx",
    truth:
      "The same cost sheet with the fix made: the text box is gone and the notes go in a cell under the label. There is nothing drawn on the sheet, so there is no image to describe: alt_text does not apply, nothing is named against it, and the workbook grades 100/A.",
    build: () =>
      xlsx(
        [
          {
            name: "Orchard Costs",
            rows: [
              ["Cost", "Amount"],
              ["Saplings", "1,200"],
              ["Ladders", "340"],
              [],
              ["Notes on these costs:"],
              ["Ladders are replaced every third year."],
            ],
            table: { name: "Costs", ref: "A1:B3", headerRowCount: 1 },
          },
        ],
        { title: "Orchard Cost Form" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (c && c.score !== null) return `alt_text scored ${c.score} with nothing drawn`;
      if (accused(r, "alt_text")) return "a criterion was named against alt_text";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-319-xlsx-white-text-on-a-white-fill.xlsx",
    truth:
      'A three-year budget whose second and third years are not in use, "blanked" by setting their cells to white text on a white fill: the headings "Year 2" and "Year 3" and a column of zeros under each. A real budget form had 196 such cells on three sheets. Nobody looking at the sheet sees them; a screen reader reads every one aloud. The contrast is 1:1, a confirmed WCAG 1.4.3 failure, and the checker found it — and then reported "26 cell style(s) below the minimum" with no sheet and no cell, so the author had to hunt for text that cannot be seen. The score does not change (the one checked format fails: 0). The report must now name the sheet and the first cells, say how many there are, give the two colours, and say that such text is hidden from people who see the sheet and still read aloud.',
    build: () =>
      xlsx([{ name: "Orchard Budget", rows: ORCHARD_BUDGET_ROWS }], {
        title: "Orchard Budget",
        stylesXml: FONT_ON_WHITE_FILL("FFFFFFFF"),
        styleOf: ORCHARD_BUDGET_STYLE,
      }),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 0) return `color_contrast ${c?.score}, not 0`;
      if (!/#FFFFFF on #FFFFFF/.test(c.findings.join(" "))) return "the colours are not named";
      const where = linesOf(r, "color_contrast", "xlsx.color_contrast.where_text");
      if (where.length !== 1) return `${where.length} place lines, not 1`;
      const line = where[0]!;
      if (!line.includes("Sheet “Orchard Budget” · cells C1, D1, C2, D2, C3, D3, C4, D4."))
        return `the place line does not name the sheet and its eight cells: ${line}`;
      if (!/hidden from people who see the sheet/.test(line))
        return "the place line does not say the text is hidden from people who see the sheet";
      if (/Year 2|Year 3/.test(line)) return "the place line quotes a cell's text";
      return names(r, "1.4.3", "color_contrast")
        ? null
        : "1.4.3 was not named against color_contrast";
    },
  },
  {
    file: "synthetic-320-xlsx-dark-text-on-a-white-fill-twin.xlsx",
    truth:
      "The same budget with the two years in near-black (#1F1F1F) on the same white fill. The one checked format passes: color_contrast 100, no place line, nothing named against it, 100/A. It must never score below its white-on-white twin.",
    build: () =>
      xlsx([{ name: "Orchard Budget", rows: ORCHARD_BUDGET_ROWS }], {
        title: "Orchard Budget",
        stylesXml: FONT_ON_WHITE_FILL("FF1F1F1F"),
        styleOf: ORCHARD_BUDGET_STYLE,
      }),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (!c || c.score !== 100) return `color_contrast ${c?.score}, not 100`;
      if (hasCode(r, "color_contrast", "xlsx.color_contrast.where_text"))
        return "a place line was written for text that passes";
      if (accused(r, "color_contrast")) return "a criterion was named against color_contrast";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-322-xlsx-marked-empty-text-box-with-a-fill.xlsx",
    truth:
      "The cost form of synthetic-317 again, with one difference inside the file: the empty box under 'Notes on these costs:' carries the mark Excel puts on a text box (txBox), and a name that says nothing ('Notes'). On the sheet it is the same pale box with an outline. Until 2026-12-07 a marked text box with nothing typed in it was never counted, on the reasoning that an empty text box draws nothing — true of one with no fill and no outline, not of this one. So of two forms that look exactly alike, one graded F for its boxes and the other was told nothing. A box that draws a fill or an outline is now counted whichever way the file marks it (owner decision): alt_text 0, WCAG 1.1.1 named, and the report says it is an empty text box.",
    build: () =>
      xlsx(
        [
          {
            name: "Orchard Costs",
            rows: [
              ["Cost", "Amount"],
              ["Saplings", "1,200"],
              ["Ladders", "340"],
              [],
              ["Notes on these costs:"],
            ],
            table: { name: "Costs", ref: "A1:B3", headerRowCount: 1 },
            shapes: EMPTY_TEXT_BOX(5, { marked: true }),
          },
        ],
        { title: "Orchard Cost Form" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0)
        return `alt_text ${c?.score}, not 0 — the marked box was not counted`;
      if (!hasCode(r, "alt_text", "xlsx.alt_text.empty_text_boxes"))
        return "the finding does not say it is an empty text box";
      if (hasCode(r, "alt_text", "xlsx.alt_text.drawn_shapes"))
        return "the box was also described as a rectangle, line or arrow";
      const where = linesOf(r, "alt_text", "xlsx.alt_text.where_image");
      if (where.length !== 1 || !where[0]!.includes("cell A6 · Notes"))
        return `the place line does not say where the box is: ${where.join(" | ")}`;
      return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named against alt_text";
    },
  },
  {
    file: "synthetic-323-xlsx-marked-empty-text-box-that-draws-nothing.xlsx",
    truth:
      "The other side of synthetic-322: the same marked, empty text box with no fill and no outline. Nothing is painted, nobody can see it, and it is the leftover every workbook that ever had a text box moved or emptied carries. It is not an image and not a box anyone is asked to fill in. It must stay uncounted: alt_text does not apply, nothing is named against it, 100/A.",
    build: () =>
      xlsx(
        [
          {
            name: "Orchard Costs",
            rows: [
              ["Cost", "Amount"],
              ["Saplings", "1,200"],
              ["Ladders", "340"],
              [],
              ["Notes on these costs:"],
            ],
            table: { name: "Costs", ref: "A1:B3", headerRowCount: 1 },
            shapes: EMPTY_TEXT_BOX(5, { marked: true, drawn: false }),
          },
        ],
        { title: "Orchard Cost Form" },
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (c && c.score !== null) return `alt_text scored ${c.score} for a box that draws nothing`;
      if (accused(r, "alt_text")) return "a criterion was named against alt_text";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-324-pptx-empty-text-box-that-draws-nothing.pptx",
    truth:
      "A slide with a title, a line of body text, and one leftover: a text box (Insert → Text Box) that somebody clicked into being and never typed in. It has no fill and no outline, as a new PowerPoint text box has, so it paints nothing: nobody who sees the slide can tell it is there. It is not an image and not a shape that needs a description, and a careful author would have no way to know it needed one. It must not be counted: alt_text does not apply, nothing is named against it, 100/A. This pins the side of PowerPoint's rule that did not change on 2026-12-08: an empty text box which draws nothing is left out. Its twin with a fill and an outline is synthetic-325.",
    build: () =>
      pptx([
        SLIDE_TITLE("Orchard Plan") +
          SLIDE_BODY("Forty saplings go in along the north fence this spring.") +
          SLIDE_TEXT_BOX(7, "", 838200, 4200000, 4000000, 600000).replace(
            "<a:p></a:p>",
            '<a:p><a:endParaRPr lang="en-US"/></a:p>',
          ),
      ]),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (c && c.score !== null) return `alt_text scored ${c.score} for a box that draws nothing`;
      if (accused(r, "alt_text")) return "a criterion was named against alt_text";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-325-pptx-empty-text-box-with-a-fill.pptx",
    truth:
      "The slide of synthetic-324 with one difference: the empty text box has a pale fill and a thin outline. Now everybody who sees the slide sees a box with nothing in it, and a screen reader finds an object with no text and no description — it cannot say what the box is or whether something is missing from it. Until 2026-12-08 PowerPoint's text-box mark alone kept such a box from being counted, while the identical box without the mark was counted as a drawn shape: two slides that look alike graded A and D. The rule is now what is on the slide (owner decision; Excel has worked this way since 2026-12-07): alt_text 0, WCAG 1.1.1 named, the report says it is an empty text box on slide 1 and gives the fixes — delete it, type in it, or mark it decorative.",
    build: () =>
      pptx([
        SLIDE_TITLE("Orchard Plan") +
          SLIDE_BODY("Forty saplings go in along the north fence this spring.") +
          SLIDE_TEXT_BOX(7, "", 838200, 4200000, 4000000, 600000)
            .replace("<a:p></a:p>", '<a:p><a:endParaRPr lang="en-US"/></a:p>')
            .replace(
              "<a:noFill/></p:spPr>",
              '<a:solidFill><a:srgbClr val="DCE6F1"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></p:spPr>',
            ),
      ]),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0)
        return `alt_text ${c?.score}, not 0 — the filled box was not counted`;
      if (!hasCode(r, "alt_text", "pptx.alt_text.empty_text_boxes"))
        return "the finding does not say it is an empty text box";
      if (hasCode(r, "alt_text", "pptx.alt_text.drawn_shapes"))
        return "the box was also described as a rectangle, line or arrow";
      const where = linesOf(r, "alt_text", "pptx.alt_text.where_image");
      if (where.length !== 1 || !/Slide 1/.test(where[0]!) || !where[0]!.includes("TextBox 7"))
        return `the place line does not say where the box is: ${where.join(" | ")}`;
      if (/use a cell/.test(where[0]!)) return "a slide was given Excel's advice";
      return names(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named against alt_text";
    },
  },
  {
    file: "synthetic-321-xlsx-white-text-in-hidden-columns-twin.xlsx",
    truth:
      "The white-on-white budget of synthetic-319 with the ordinary fix made: the two unused years are still there, still white on white, and their columns are hidden (Home → Format → Hide & Unhide). Text in a hidden column is shown to nobody, and Excel's own cell movement steps over it, so there is no text whose contrast anyone can judge — the rule the checker has always applied to a hidden sheet, and since 2026-12-07 (owner decision) to a hidden row or column. Until then hiding the columns did not clear the finding, and the report could only say 'delete them'. Nothing is checked and nothing is named: color_contrast is not a failure, no place line is written, and the workbook grades 100/A. It must never score below synthetic-319.",
    build: () =>
      xlsx(
        [
          {
            name: "Orchard Budget",
            rows: ORCHARD_BUDGET_ROWS,
            colsXml:
              '<cols><col min="3" max="4" width="9.140625" hidden="1" customWidth="1"/></cols>',
          },
        ],
        {
          title: "Orchard Budget",
          stylesXml: FONT_ON_WHITE_FILL("FFFFFFFF"),
          styleOf: ORCHARD_BUDGET_STYLE,
        },
      ),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (c && c.score !== null && c.score !== 100)
        return `color_contrast ${c.score} for text in hidden columns`;
      if (hasCode(r, "color_contrast", "xlsx.color_contrast.where_text"))
        return "a place line was written for cells nobody is shown";
      if (accused(r, "color_contrast")) return "a criterion was named against color_contrast";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  // ---- 2026-12-21: typed lists with a tab, other bullets, and a style's color ----
  {
    file: "synthetic-328-docx-typed-bullets-and-tabs.docx",
    truth:
      'Four list items typed by hand: a "•", a press of the Tab key, the words, with a hanging indent — on screen, exactly a bulleted list. Word keeps the tab as an element of its own, and the reader of the paragraph text left it out, so the line arrived as "•Gloves" and matched nothing: "No lists were found", 100/A, while the same list typed with a space scored 79/C. A list typed with a tab is a typed list: list_structure 45, 1.3.1 named, 79/C.',
    build: () => toolListDocx(TOOLS.map((t) => TYPED_TAB_P("•", t))),
    check: typedListCheck,
  },
  {
    file: "synthetic-329-docx-typed-numbers-and-tabs.docx",
    truth:
      'The list of synthetic-328 numbered by hand: "1.", a tab, the words, with the number in a run of its own, as Word writes it when a tab follows. Two faults hid it: the lost tab, and the XML reader, which took a text of only "1." for the number 1 and dropped the full stop. list_structure 45, 1.3.1 named, 79/C.',
    build: () => toolListDocx(TOOLS.map((t, i) => TYPED_TAB_P(`${i + 1}.`, t))),
    check: typedListCheck,
  },
  {
    file: "synthetic-330-docx-contents-list-twin.docx",
    truth:
      'A table of contents Word made: "1.", a tab, the section, a tab, the page number, each line in Word\'s own "toc 1" style. It has the very shape of synthetic-329 and nobody typed it. It must not be called a typed list: list_structure does not apply, nothing is named, 100/A.',
    build: () =>
      docx(
        [
          HEADING(1, "Garden Guide"),
          ...["Plots", "Fees", "Tools"].map(
            (t, i) =>
              `<w:p><w:pPr><w:pStyle w:val="TOC1"/><w:tabs><w:tab w:val="left" w:pos="440"/><w:tab w:val="right" w:leader="dot" w:pos="9350"/></w:tabs></w:pPr><w:r><w:t>${i + 1}.</w:t></w:r><w:r><w:tab/><w:t>${t}</w:t></w:r><w:r><w:tab/><w:t>${i + 2}</w:t></w:r></w:p>`,
          ),
          ...["Plots", "Fees", "Tools"].flatMap((t) => [HEADING(2, t), P(BODY_TEXT)]),
        ].join(""),
        {
          title: "Garden Guide",
          stylesExtra:
            '<w:style w:type="paragraph" w:styleId="TOC1"><w:name w:val="toc 1"/></w:style>',
        },
      ),
    check: (r) => {
      const c = cat("list_structure")(r);
      if (c && c.score !== null) return `list_structure ${c.score} for a table of contents`;
      if (accused(r, "list_structure")) return "1.3.1 asserted against a table of contents";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-331-docx-typed-list-with-other-bullets.docx",
    truth:
      "A list typed by hand with a different mark on each line — a black circle, a square, a dash, a tick, an arrow — each followed by a space. The checker knew only the small round bullet, a few of its relatives, the hyphen and the asterisk, so every one of these lists read as no list, 100/A. They are list marks to anyone who looks: list_structure 45, 1.3.1 named, 79/C.",
    build: () =>
      toolListDocx(
        ["●", "■", "–", "✓", "➢"].map((mark, i) => P(`${mark} ${[...TOOLS, "Twine"][i]}`)),
      ),
    check: typedListCheck,
  },
  {
    file: "synthetic-332-pptx-typed-list-with-other-bullets.pptx",
    truth:
      "The same on a slide: four lines in a text box, each typed with a black circle and a space, none with PowerPoint's bullets. Word and PowerPoint share one list of marks, so the slide was missed the same way. list_structure 45, 1.3.1 named, 79/C.",
    build: () =>
      pptx([
        SLIDE_TITLE("Tools to Bring") +
          SLIDE_TEXT_BOX(7, "@@", 838200, 1800000, 6000000, 2400000).replace(
            /<a:p>(?:(?!<\/a:p>).)*@@.*?<\/a:p>/s,
            TOOLS.map((t) => `<a:p><a:r><a:t>● ${t}</a:t></a:r></a:p>`).join(""),
          ),
      ]),
    check: typedListCheck,
  },
  {
    file: "synthetic-333-docx-pale-text-set-by-a-style.docx",
    truth:
      'A notice whose paragraphs are pale gray (#C8C8C8, 1.67:1 on white) because their style says so; the text itself carries no color. Until 2026-12-21 only a color set on the text was read, so this was "could not be resolved" and graded 100/A, while the same gray set on the text graded 69/D. The color a style sets is the color on the page: color_contrast 0, 1.4.3 named, 69/D, and the report says that changing the style fixes every place at once.',
    build: () => styledNoticeDocx("C8C8C8"),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (c?.score !== 0) return `color_contrast ${c?.score}, not 0`;
      if (!hasCode(r, "color_contrast", "docx.color_contrast.color_from_style"))
        return "the report does not say the color comes from a style";
      if (!names(r, "1.4.3", "color_contrast")) return "1.4.3 was not named";
      return r.overallScore === 69 && r.grade === "D"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 69/D`;
    },
  },
  {
    file: "synthetic-334-docx-dark-text-set-by-a-style-twin.docx",
    truth:
      "The notice of synthetic-333 with one value changed: the style's color is a dark gray (#404040). The text is easy to read, and now the report can say it was checked: color_contrast 100, nothing named, 100/A.",
    build: () => styledNoticeDocx("404040"),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (c?.score !== 100) return `color_contrast ${c?.score}, not 100`;
      if (accused(r, "color_contrast")) return "1.4.3 asserted against dark text";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-335-docx-hidden-picture-table-and-note.docx",
    truth:
      "A guide holding three things its author hid: a picture with no description, switched off in the Selection Pane; a table with no header row; and an editors' note in very pale gray, both formatted as Hidden. Word neither shows nor prints any of it and a screen reader does not read it, yet the picture, the table and the note were all graded. Nothing a reader gets is wrong: nothing named, 100/A, and the report says hidden content was left out.",
    build: () => editorsNotesDocx(true),
    check: cleared(["text_extractability", "docx.text_extractability.hidden_content_excluded"]),
  },
  {
    file: "synthetic-336-docx-shown-picture-table-and-note-twin.docx",
    truth:
      "The guide of synthetic-335 with the same three things turned back on. Now every reader meets them: the picture without a description (1.1.1), the table without a header row (1.3.1) and the pale note (1.4.3) must all be named.",
    build: () => editorsNotesDocx(false),
    check: allNamed(["1.1.1", "alt_text"], ["1.3.1", "table_markup"], ["1.4.3", "color_contrast"]),
  },
  {
    file: "synthetic-337-pptx-hidden-picture-and-table.pptx",
    truth:
      "A slide with a spare picture that has no description and a spare table with no header row, both switched off in the Selection Pane. PowerPoint does not present them and a screen reader does not reach them, but only hidden drawn shapes were skipped: the picture and the table were graded. Nothing named, 100/A, and the report says two hidden objects were left out.",
    build: () => spareObjectsPptx(true),
    check: cleared(["slide_titles", "pptx.slide_titles.hidden_objects_excluded"]),
  },
  {
    file: "synthetic-338-pptx-shown-picture-and-table-twin.pptx",
    truth:
      "The slide of synthetic-337 with both objects showing. 1.1.1 must be named for the picture and 1.3.1 for the table.",
    build: () => spareObjectsPptx(false),
    check: allNamed(["1.1.1", "alt_text"], ["1.3.1", "table_markup"]),
  },
  {
    file: "synthetic-339-xlsx-hidden-picture.xlsx",
    truth:
      "A fee sheet with a picture that has no description, hidden in the Selection Pane. Excel's hidden shapes, rows, columns and sheets were already left out; a hidden picture was not. Nothing named, 100/A, and the report says one hidden object was left out.",
    build: () => sparePictureXlsx(true),
    check: cleared(["sheet_names", "xlsx.sheet_names.hidden_objects_excluded"]),
  },
  {
    file: "synthetic-340-xlsx-shown-picture-twin.xlsx",
    truth: "The sheet of synthetic-339 with the picture showing. 1.1.1 must be named.",
    build: () => sparePictureXlsx(false),
    check: allNamed(["1.1.1", "alt_text"]),
  },
  {
    file: "synthetic-341-docx-bold-list-items.docx",
    truth:
      "A packing list made with Word's own list numbering, its four items in bold 14-point type. Each item was called a heading typed by hand, because it is short, bold and large. It is an item in a list, marked up as one, with another item directly above or below: heading_structure must stay clean, 100/A.",
    build: () =>
      docx(
        [HEADING(1, "Garden Guide"), P(BODY_TEXT), ...TOOLS.map(BOLD_NUMBERED), P(BODY_TEXT)].join(
          "",
        ),
        { title: "Garden Guide", styles: true },
      ),
    check: cleared(),
  },
  {
    file: "synthetic-342-docx-numbered-section-titles.docx",
    truth:
      "The look-alike synthetic-341 must not excuse: three section titles in the same bold 14-point type, carrying the same list numbering, each standing over its own paragraph of text. Numbering does not make a title into a list item. They are headings typed by hand: 1.3.1 must be named against heading_structure.",
    build: () =>
      docx(
        [
          HEADING(1, "Garden Guide"),
          P(BODY_TEXT),
          ...["Eligibility", "Deadlines", "How to apply"].flatMap((t) => [
            BOLD_NUMBERED(t),
            P(BODY_TEXT),
          ]),
        ].join(""),
        { title: "Garden Guide", styles: true },
      ),
    check: allNamed(["1.3.1", "heading_structure"]),
  },
  {
    file: "synthetic-343-docx-large-print-with-bold-lines.docx",
    truth:
      "A large-print notice: every paragraph is 18 point, and three short sentences are bold at the same size. Bold 18-point text looks like a heading in a 12-point letter; here it is the size of everything else, and the bold is emphasis. Publishing in large print, which helps readers with low vision, was costing the document its grade. Nothing named, 100/A.",
    build: () => largePrintDocx(36),
    check: cleared(),
  },
  {
    file: "synthetic-344-docx-large-print-with-typed-titles-twin.docx",
    truth:
      "The notice of synthetic-343 with its three bold lines set at 24 point, larger than the 18-point text around them. Now they stand out as titles do, and no Heading style says so: 1.3.1 must be named against heading_structure.",
    build: () => largePrintDocx(48),
    check: allNamed(["1.3.1", "heading_structure"]),
  },
  {
    file: "synthetic-345-docx-one-bad-table-among-120.docx",
    truth:
      "A log of 120 small tables, one of them without a header row. The average came to 99.5 and was rounded up, so the report named the failure and still gave 100/A. 1.3.1 must be named against table_markup, tables must score 99, and the document must not be an A.",
    build: () => manyTablesDocx(1),
    check: (r) => {
      const c = r.categories.find((x) => x.id === "table_markup");
      if (c?.score !== 99) return `table_markup ${c?.score}, not 99`;
      return allNamed(["1.3.1", "table_markup"])(r);
    },
  },
  {
    file: "synthetic-346-docx-120-good-tables-twin.docx",
    truth:
      "The log of synthetic-345 with a header row on all 120 tables. Nothing is wrong, however many tables there are: nothing named, 100/A.",
    build: () => manyTablesDocx(0),
    check: cleared(),
  },
  {
    file: "synthetic-347-docx-scanned-pages-with-one-typed-line.docx",
    truth:
      "Two scanned pages placed in Word as pictures, each with a short description, under one typed heading. A screen reader gets five words of a two-page letter. The one typed line was enough for the report to say that the content is always available to assistive technology, 100/A. It must say the document is made of pictures: text_extractability 0, 1.1.1 named, no better than a D.",
    build: () =>
      docx(
        [
          HEADING(1, "Letter to Plot Holders"),
          PAGE_PICTURE(7, "Scan of the letter, page 1"),
          PAGE_PICTURE(8, "Scan of the letter, page 2"),
        ].join(""),
        { title: "Letter to Plot Holders", styles: true },
      ),
    check: picturesNotText("docx.text_extractability.pages_are_images"),
  },
  {
    file: "synthetic-348-docx-the-letter-typed-out-twin.docx",
    truth:
      "The letter of synthetic-347 with its words typed into Word instead of scanned, and one small described picture. Nothing named, 100/A.",
    build: () =>
      docx(
        [
          HEADING(1, "Letter to Plot Holders"),
          P(BODY_TEXT),
          PAGE_PICTURE(7, "A gate with a combination lock", [2, 1.5]),
          P(BODY_TEXT),
        ].join(""),
        { title: "Letter to Plot Holders", styles: true },
      ),
    check: cleared(),
  },
  {
    file: "synthetic-349-docx-full-page-map-with-its-text.docx",
    truth:
      "A garden guide with a full-page described map, the same size as a scanned page, and paragraphs of real text. A big picture is not a scan when the document has its words: nothing named, 100/A.",
    build: () =>
      docx(
        [
          HEADING(1, "Garden Guide"),
          P(BODY_TEXT),
          PAGE_PICTURE(7, "Map of the garden: 24 plots in four rows, the shed at the north gate"),
          P(BODY_TEXT),
        ].join(""),
        { title: "Garden Guide", styles: true },
      ),
    check: cleared(),
  },
  {
    file: "synthetic-350-pptx-pictures-of-slides.pptx",
    truth:
      "A deck saved as pictures: a real first slide, then three slides that are each one described picture of a slide, with no title and nothing typed. The first slide's words were enough for 100/A. Most of the deck cannot be read: text_extractability 0, 1.1.1 named, no better than a D.",
    build: () =>
      pptx([
        SLIDE_TITLE("Garden Season") + SLIDE_BODY(BODY_TEXT),
        ...[1, 2, 3].map((n) => SLIDE_PICTURE(6 + n, `Slide about the garden, part ${n}`)),
      ]),
    check: picturesNotText("pptx.text_extractability.slides_are_images"),
  },
  {
    file: "synthetic-351-pptx-titled-photographs-twin.pptx",
    truth:
      "The deck of synthetic-350 with a title on every slide: three full-slide photographs, each titled and described, which is what a well-made photo slide looks like. Nothing named, 100/A.",
    build: () =>
      pptx([
        SLIDE_TITLE("Garden Season") + SLIDE_BODY(BODY_TEXT),
        ...["Spring beds", "Summer harvest", "Autumn cleanup"].map(
          (t, i) => SLIDE_TITLE(t) + SLIDE_PICTURE(7 + i, `Volunteers at work: ${t}`),
        ),
      ]),
    check: cleared(),
  },
  {
    file: "synthetic-352-docx-table-typed-with-tabs.docx",
    truth:
      "A harvest table typed as four lines, its four columns pushed into place with the Tab key. A screen reader reads each line straight through, but the shape alone does not prove it is data (owner decision: reported, never scored). The report must ask the reader to look, and take no points: 100/A.",
    build: () =>
      docx(
        [HEADING(1, "Harvest Log"), P(BODY_TEXT), ...HARVEST.map(TABBED), P(BODY_TEXT)].join(""),
        {
          title: "Harvest Log",
          styles: true,
        },
      ),
    check: linedUpText(true),
  },
  {
    file: "synthetic-353-docx-harvest-table-twin.docx",
    truth:
      "The harvest log of synthetic-352 with a real table and a marked header row. Nothing to mention: 100/A.",
    build: () =>
      docx([HEADING(1, "Harvest Log"), P(BODY_TEXT), docxTable(true), P(BODY_TEXT)].join(""), {
        title: "Harvest Log",
        styles: true,
      }),
    check: linedUpText(false),
  },
  {
    file: "synthetic-354-docx-form-lined-up-with-tabs.docx",
    truth:
      "A paper form whose labels are lined up with the Tab key, the look-alike of synthetic-352: every line has a label to fill in or tick. It is not a table of data, and the report must not call it one: 100/A, no note.",
    build: () =>
      docx(
        [
          HEADING(1, "Plot Application"),
          P(BODY_TEXT),
          TABBED(["Water needed:", "Yes", "No"]),
          TABBED(["Shed key:", "Yes", "No"]),
          TABBED(["Tools to borrow:", "Yes", "No"]),
          P(BODY_TEXT),
        ].join(""),
        { title: "Plot Application", styles: true },
      ),
    check: linedUpText(false),
  },
  {
    file: "synthetic-355-docx-polish-section-marked-as-polish.docx",
    truth:
      'An English document with a section in Polish, every word of it marked as Polish, so a screen reader changes voice there: exactly what WCAG 3.1.2 asks for. Several short Polish words are spelled like Portuguese ones, and the report said the document "reads as Portuguese" and took points. Text marked with its own language says nothing about the document\'s language: 100/A.',
    build: () =>
      docx(
        [
          HEADING(1, "Clinic Notice"),
          P(BODY_TEXT),
          ...POLISH_NOTICE.map((t) => P_LANG(t, "pl-PL")),
        ].join(""),
        { title: "Clinic Notice", styles: true },
      ),
    check: languageHolds("docx"),
  },
  {
    file: "synthetic-356-docx-spanish-marked-as-english.docx",
    truth:
      "A Spanish notice in a document set to English, with every word marked as English too, which is what Word writes when nobody sets the language. That mark is the mistake itself, not a language of its own, so the text still counts: the report must say the text reads as Spanish, name 3.1.1 and take the points.",
    build: () =>
      docx(
        [
          HEADING_LANG(1, "Reunión pública", "en-US"),
          ...SPANISH_NOTICE.map((t) => P_LANG(t, "en-US")),
        ].join(""),
        { title: "Reunión pública", styles: true },
      ),
    check: (r) => {
      if (!hasCode(r, "title_language", "docx.title_language.language_mismatch"))
        return "Spanish text marked as English was not reported";
      return failsCriterion(r, "3.1.1", "title_language") ? null : "3.1.1 was not named";
    },
  },
  {
    file: "synthetic-357-pptx-polish-slide-marked-as-polish.pptx",
    truth:
      "The PowerPoint counterpart of synthetic-355: an English deck with one slide in Polish, its text marked as Polish. Nothing is wrong with it: 100/A.",
    build: () =>
      pptx([
        SLIDE_TITLE("Clinic Notice") + SLIDE_BODY(BODY_TEXT),
        SLIDE_TITLE("Notice in Polish") +
          SLIDE_BODY(POLISH_NOTICE.join(" ")).replace(
            /<a:r>(<a:rPr[^>]*\/>)?/,
            '<a:r><a:rPr lang="pl-PL"/>',
          ),
      ]),
    check: languageHolds("pptx"),
  },
  {
    file: "synthetic-358-xlsx-pale-words-inside-a-cell.xlsx",
    truth:
      "A cell of black text in which four words, and only those, were selected and colored pale yellow. Excel keeps that color with the words, not with the cell, and the report read the cell alone and passed the workbook. The words are 1.07:1 on white: color contrast loses points, 1.4.3 is named, and the report says which cell.",
    build: () => inkedXlsx("FFFFFF66"),
    check: (r) => {
      const c = cat("color_contrast")(r);
      if (c?.score !== 50) return `color_contrast ${c?.score}, not 50`;
      if (!/Orchard Log.*C3/.test(c.findings.join(" "))) return "cell C3 was not named";
      return failsCriterion(r, "1.4.3", "color_contrast") ? null : "1.4.3 was not named";
    },
  },
  {
    file: "synthetic-359-xlsx-dark-words-inside-a-cell-twin.xlsx",
    truth:
      "The workbook of synthetic-358 with the four words in a dark red that is easy to read on white. Color inside a cell is not a fault by itself: 100/A.",
    build: () => inkedXlsx("FFA00000"),
    check: cleared(),
  },
  {
    file: "synthetic-360-xlsx-pale-words-on-a-dark-cell.xlsx",
    truth:
      "The pale yellow words of synthetic-358 in a dark blue cell whose other words are white, a common way to stress a few words in a heading row. Words are judged against the cell they are in, not against white: 100/A.",
    build: () => inkedXlsx("FFFFFF66", "FF1F3864"),
    check: cleared(),
  },
  {
    file: "synthetic-370-docx-chinese-declared-english.docx",
    truth:
      "A library notice in Chinese in a document set to English, with no mark of its own on the text. The language check knew the common words of seven languages, all in the Latin alphabet, so it said nothing and the file scored 100/A. The report must say the text is Chinese, name 3.1.1 and take the points.",
    build: () =>
      docx([HEADING(1, "图书馆通知"), ...CHINESE_NOTICE.map((t) => P(t))].join(""), {
        title: "Library Notice",
        styles: true,
      }),
    check: otherAlphabet("docx", true),
  },
  {
    file: "synthetic-371-docx-chinese-marked-as-word-marks-it-twin.docx",
    truth:
      "The notice of synthetic-370 with its text marked as Chinese the way Word marks it: Word keeps the language of East Asian text in an attribute of its own (w:eastAsia), beside the one for the rest. A real agency notice in Chinese is built like this. The language is declared: 100/A.",
    build: () =>
      docx(
        [HEADING(1, "Library Notice"), ...CHINESE_NOTICE.map((t) => P_EAST_ASIAN(t, "zh-CN"))].join(
          "",
        ),
        { title: "Library Notice", styles: true },
      ),
    check: otherAlphabet("docx", false),
  },
  {
    file: "synthetic-372-docx-notice-in-english-and-russian.docx",
    truth:
      "The same notice twice, in Russian and then in English, in a document set to English. Half the text is in another alphabet and none of it is marked. Which of the two is the document's language is for a person to say, and English is not wrong: the check must stay silent. 100/A.",
    build: () =>
      docx(
        [
          HEADING(1, "Library Notice"),
          ...[...RUSSIAN_LINES, ...ENGLISH_LINES].map((t) => P(t)),
        ].join(""),
        { title: "Library Notice", styles: true },
      ),
    check: otherAlphabet("docx", false),
  },
  {
    file: "synthetic-373-pptx-russian-declared-english.pptx",
    truth:
      "A deck in Russian whose every run is marked as English, which is what PowerPoint writes when nobody sets the language. The mark is the mistake. The report must say the text is in the Cyrillic alphabet, name 3.1.1 and take the points.",
    build: () =>
      pptx([
        SLIDE_TITLE("Библиотека открыта для всех жителей") + SLIDE_BODY(RUSSIAN_LINES[0]!),
        SLIDE_TITLE("Книги домой") + SLIDE_BODY(RUSSIAN_LINES.slice(1).join(" ")),
      ]),
    check: otherAlphabet("pptx", true),
  },
  {
    file: "synthetic-374-xlsx-white-headings-on-a-fill-from-a-rule.xlsx",
    truth:
      "White column headings on a dark blue row. The blue comes from a conditional formatting rule, not from the cells, and the report measured the white text against the white grid, 1:1, and graded the workbook 79/C. Which rules apply on screen takes Excel to work out. Where a rule could make the text readable the report must not say that it is not: no contrast failure, and the headings are listed as not checked.",
    build: () => ruledXlsx('<fill><patternFill><bgColor rgb="FF1F3864"/></patternFill></fill>'),
    check: (r) => {
      if ((r.conformance?.failures ?? []).length > 0)
        return "white headings on a fill from a rule were called unreadable";
      if (!hasCode(r, "color_contrast", "xlsx.color_contrast.styles_unchecked"))
        return "the report does not say the headings were not checked";
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  {
    file: "synthetic-375-xlsx-white-headings-a-rule-cannot-help.xlsx",
    truth:
      "The workbook of synthetic-374 with a rule that paints the row pale yellow. White on white and white on pale yellow are both unreadable, so the rule changes nothing and is no excuse: color contrast loses points and 1.4.3 is named.",
    build: () => ruledXlsx('<fill><patternFill><bgColor rgb="FFFFFFCC"/></patternFill></fill>'),
    check: (r) =>
      failsCriterion(r, "1.4.3", "color_contrast")
        ? null
        : "a rule that cannot help was taken as an excuse",
  },
  // ---- 2027-01-01 (whole-app review): a grade from part of a file ----
  {
    file: "synthetic-381-docx-header-cut-short.docx",
    truth:
      "A report with an undescribed logo in its page header, in a file whose header part was cut short. The header was skipped without a word, and 69/D became 100/A. A document with a part nobody could read has no grade: it is refused, with a message that says a header could not be read.",
    build: async () =>
      rewritePackage(await headerLogoDocx(), (name, xml) =>
        name === "word/header1.xml" ? xml.slice(0, xml.lastIndexOf("</w:p>")) : xml,
      ),
    check: () => "a document whose header could not be read was given a grade",
    refused: refusedUnread(/header/i),
  },
  {
    file: "synthetic-382-docx-header-named-in-other-letters-twin.docx",
    truth:
      "The same report with its header whole, listed in the file as HEADER1.XML and stored as header1.xml. Word takes the two names for one part and shows the logo. The report did not find it and graded 100/A. The header is read, and its undescribed logo is named: 1.1.1.",
    build: async () =>
      rewritePackage(await headerLogoDocx(), (name, xml) =>
        name === "word/_rels/document.xml.rels" ? xml.replace("header1.xml", "HEADER1.XML") : xml,
      ),
    check: (r) =>
      failsCriterion(r, "1.1.1", "alt_text") ? null : "the logo in the header was not seen",
  },
  {
    file: "synthetic-383-xlsx-drawing-cut-short.xlsx",
    truth:
      "A workbook with an undescribed picture, in a file whose drawing part was cut short. The drawing was skipped without a word, and 69/D became 100/A. It is refused, with a message that names the sheet.",
    build: async () =>
      rewritePackage(await pictureXlsx(), (name, xml) =>
        /drawings\/drawing1\.xml$/.test(name) ? xml.slice(0, Math.floor(xml.length / 2)) : xml,
      ),
    check: () => "a workbook whose pictures could not be read was given a grade",
    refused: refusedUnread(/sheet "Counts"/),
  },
  {
    file: "synthetic-384-xlsx-drawing-with-an-escaped-name-twin.xlsx",
    truth:
      "The same workbook with its drawing whole, and the drawing's name written with an escaped letter (%64rawing1.xml), which Excel reads as the same name. The report did not find it and graded 100/A. The drawing is read, and its undescribed picture is named: 1.1.1.",
    build: async () =>
      rewritePackage(await pictureXlsx(), (name, xml) =>
        /sheet1\.xml\.rels$/.test(name) ? xml.replace("drawing1.xml", "%64rawing1.xml") : xml,
      ),
    check: (r) =>
      failsCriterion(r, "1.1.1", "alt_text") ? null : "the picture in the drawing was not seen",
  },
  {
    file: "synthetic-385-docx-two-versions-and-the-one-shown.docx",
    truth:
      "A report that keeps part of its text in two versions: one for programs that know an invented extension, and one for everybody else. Word knows no such extension and shows the second, whose picture has no description. The report read the first and graded 100/A. The version Word shows is the one judged: 1.1.1 is named.",
    build: () =>
      docx(
        HEADING(1, "Orchard Committee Report") +
          P(BODY_TEXT) +
          `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:zz="urn:orchard:extension"><mc:Choice Requires="zz">${P(BODY_TEXT)}</mc:Choice><mc:Fallback>${DRAWING(2)}</mc:Fallback></mc:AlternateContent>`,
        { title: "Orchard Committee Report", styles: true },
      ),
    check: (r) =>
      failsCriterion(r, "1.1.1", "alt_text")
        ? null
        : "the version Word does not show was the one judged",
  },
];

// Twin orderings, same contract as the PDF battery's.
const TWIN_ORDERINGS: { bad: string; good: string; category: string }[] = [
  {
    bad: "synthetic-370-docx-chinese-declared-english.docx",
    good: "synthetic-371-docx-chinese-marked-as-word-marks-it-twin.docx",
    category: "title_language",
  },
  {
    bad: "synthetic-358-xlsx-pale-words-inside-a-cell.xlsx",
    good: "synthetic-359-xlsx-dark-words-inside-a-cell-twin.xlsx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-347-docx-scanned-pages-with-one-typed-line.docx",
    good: "synthetic-348-docx-the-letter-typed-out-twin.docx",
    category: "text_extractability",
  },
  {
    bad: "synthetic-350-pptx-pictures-of-slides.pptx",
    good: "synthetic-351-pptx-titled-photographs-twin.pptx",
    category: "text_extractability",
  },
  {
    bad: "synthetic-345-docx-one-bad-table-among-120.docx",
    good: "synthetic-346-docx-120-good-tables-twin.docx",
    category: "table_markup",
  },
  {
    bad: "synthetic-342-docx-numbered-section-titles.docx",
    good: "synthetic-341-docx-bold-list-items.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-344-docx-large-print-with-typed-titles-twin.docx",
    good: "synthetic-343-docx-large-print-with-bold-lines.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-333-docx-pale-text-set-by-a-style.docx",
    good: "synthetic-334-docx-dark-text-set-by-a-style-twin.docx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-325-pptx-empty-text-box-with-a-fill.pptx",
    good: "synthetic-324-pptx-empty-text-box-that-draws-nothing.pptx",
    category: "alt_text",
  },
  {
    bad: "synthetic-322-xlsx-marked-empty-text-box-with-a-fill.xlsx",
    good: "synthetic-323-xlsx-marked-empty-text-box-that-draws-nothing.xlsx",
    category: "alt_text",
  },
  {
    bad: "synthetic-319-xlsx-white-text-on-a-white-fill.xlsx",
    good: "synthetic-321-xlsx-white-text-in-hidden-columns-twin.xlsx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-319-xlsx-white-text-on-a-white-fill.xlsx",
    good: "synthetic-320-xlsx-dark-text-on-a-white-fill-twin.xlsx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-316-docx-one-lookalike-line-after-the-first-heading.docx",
    good: "synthetic-314-docx-letterhead-line-above-the-first-heading.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-315-docx-two-lookalike-lines-above-the-first-heading.docx",
    good: "synthetic-314-docx-letterhead-line-above-the-first-heading.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-288-docx-text-box-with-words-and-an-undescribed-picture.docx",
    good: "synthetic-287-docx-text-box-with-words-and-a-described-picture.docx",
    category: "alt_text",
  },
  {
    bad: "synthetic-276-docx-headings-faked-with-a-paragraph-style.docx",
    good: "synthetic-278-docx-styled-headings-and-emphasis-twin.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-247-pptx-red-text-on-a-darker-shade.pptx",
    good: "synthetic-248-pptx-white-text-on-a-darker-shade-twin.pptx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-239-pptx-text-on-a-see-through-panel.pptx",
    good: "synthetic-242-pptx-dark-text-on-a-see-through-panel-twin.pptx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-226-pptx-undescribed-drawn-shape.pptx",
    good: "synthetic-228-pptx-drawn-shape-marked-decorative-twin.pptx",
    category: "alt_text",
  },
  {
    bad: "synthetic-188-docx-cell-borders-no-header.docx",
    good: "synthetic-189-docx-cell-borders-header-twin.docx",
    category: "table_markup",
  },
  {
    bad: "synthetic-171-xlsx-light-text-no-fill.xlsx",
    good: "synthetic-172-xlsx-dark-text-no-fill-twin.xlsx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-173-docx-spanish-declared-english.docx",
    good: "synthetic-174-docx-spanish-marked-es-twin.docx",
    category: "title_language",
  },
  {
    bad: "synthetic-176-docx-header-logo-no-alt.docx",
    good: "synthetic-177-docx-header-logo-decorative-twin.docx",
    category: "alt_text",
  },
  {
    bad: "synthetic-160-pptx-table-headerless.pptx",
    good: "synthetic-170-pptx-bare-layout-grid.pptx",
    category: "table_markup",
  },
  {
    bad: "synthetic-158-docx-agenda-header-row-unticked.docx",
    good: "synthetic-157-docx-agenda-header-row-box.docx",
    category: "table_markup",
  },
  {
    bad: "synthetic-158-docx-agenda-header-row-unticked.docx",
    good: "synthetic-159-docx-agenda-repeat-header-rows.docx",
    category: "table_markup",
  },
  {
    bad: "synthetic-160-pptx-table-headerless.pptx",
    good: "synthetic-161-pptx-table-header-twin.pptx",
    category: "table_markup",
  },
  {
    bad: "synthetic-128-docx-empty-headings.docx",
    good: "synthetic-129-docx-empty-headings-good-twin.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-131-docx-only-empty-headings.docx",
    good: "synthetic-129-docx-empty-headings-good-twin.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-132-docx-no-language.docx",
    good: "synthetic-133-docx-language-good-twin.docx",
    category: "title_language",
  },
  {
    bad: "synthetic-134-pptx-title-not-first.pptx",
    good: "synthetic-135-pptx-title-first-twin.pptx",
    category: "reading_order",
  },
  {
    bad: "synthetic-145-pptx-typed-heading.pptx",
    good: "synthetic-146-pptx-real-title-twin.pptx",
    category: "slide_titles",
  },
  {
    bad: "synthetic-150-pptx-white-on-white.pptx",
    good: "synthetic-151-pptx-white-on-banner-twin.pptx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-152-pptx-typed-bullets.pptx",
    good: "synthetic-153-pptx-real-list-twin.pptx",
    category: "list_structure",
  },
  {
    bad: "synthetic-136-xlsx-headerless-table.xlsx",
    good: "synthetic-137-xlsx-header-table-twin.xlsx",
    category: "table_markup",
  },
  {
    bad: "synthetic-138-docx-low-contrast.docx",
    good: "synthetic-139-docx-contrast-good-twin.docx",
    category: "color_contrast",
  },
  {
    bad: "synthetic-140-docx-typed-bullets.docx",
    good: "synthetic-141-docx-real-list-twin.docx",
    category: "list_structure",
  },
  {
    bad: "synthetic-143-docx-unnamed-link.docx",
    good: "synthetic-144-docx-descriptive-links-twin.docx",
    category: "link_quality",
  },
  {
    bad: "synthetic-101-docx-bold-fake-headings.docx",
    good: "synthetic-102-docx-styles-good-twin.docx",
    category: "heading_structure",
  },
  {
    bad: "synthetic-103-docx-images-no-alt.docx",
    good: "synthetic-104-docx-images-alt-twin.docx",
    category: "alt_text",
  },
  {
    bad: "synthetic-105-docx-table-headerless.docx",
    good: "synthetic-106-docx-table-header-twin.docx",
    category: "table_markup",
  },
  {
    bad: "synthetic-107-docx-untitled.docx",
    good: "synthetic-108-docx-titled-twin.docx",
    category: "title_language",
  },
  {
    bad: "synthetic-109-pptx-untitled-slides.pptx",
    good: "synthetic-110-pptx-titled-twin.pptx",
    category: "slide_titles",
  },
  {
    bad: "synthetic-111-pptx-image-no-alt.pptx",
    good: "synthetic-112-pptx-image-alt-twin.pptx",
    category: "alt_text",
  },
  {
    bad: "synthetic-113-xlsx-default-sheet-names.xlsx",
    good: "synthetic-114-xlsx-named-sheets-twin.xlsx",
    category: "sheet_names",
  },
];

/** "bug" marks a trap that pins a real defect found in the CHECKER — the
 *  trust page renders it FOUND A REAL BUG and needs a matching bugrow in
 *  docs/brief/checker-brief.template.html (build-brief fails otherwise). */
type TrapChip = "caught" | "held" | "bug";
const TRAP_MANIFEST: Record<string, { label: string; chip: TrapChip; chipText?: string }> = {
  "synthetic-381-docx-header-cut-short.docx": {
    label: "Word: a header that was cut short — refused, not graded 100",
    chip: "bug",
  },
  "synthetic-382-docx-header-named-in-other-letters-twin.docx": {
    label: "Word: a header listed in capital letters, with an undescribed logo in it",
    chip: "bug",
  },
  "synthetic-383-xlsx-drawing-cut-short.xlsx": {
    label: "Excel: a drawing that was cut short — refused, not graded 100",
    chip: "bug",
  },
  "synthetic-384-xlsx-drawing-with-an-escaped-name-twin.xlsx": {
    label: "Excel: a drawing whose name is written with an escaped letter",
    chip: "bug",
  },
  "synthetic-385-docx-two-versions-and-the-one-shown.docx": {
    label: "Word: two versions of one passage — the one Word shows is judged",
    chip: "bug",
  },
  "synthetic-314-docx-letterhead-line-above-the-first-heading.docx": {
    label: "Word: one bold letterhead line above the first real heading — not an unmarked heading",
    chip: "held",
  },
  "synthetic-315-docx-two-lookalike-lines-above-the-first-heading.docx": {
    label: "Word: two look-alike lines above the first real heading — still scored",
    chip: "caught",
  },
  "synthetic-328-docx-typed-bullets-and-tabs.docx": {
    label: "Word: a list typed with bullets and the Tab key — still a typed list",
    chip: "bug",
  },
  "synthetic-329-docx-typed-numbers-and-tabs.docx": {
    label: "Word: a list typed with numbers and the Tab key — still a typed list",
    chip: "bug",
  },
  "synthetic-330-docx-contents-list-twin.docx": {
    label: "Word: a table of contents, which has the same shape — not a typed list",
    chip: "held",
  },
  "synthetic-331-docx-typed-list-with-other-bullets.docx": {
    label: "Word: a list typed with circles, squares, dashes, ticks and arrows",
    chip: "bug",
  },
  "synthetic-332-pptx-typed-list-with-other-bullets.pptx": {
    label: "PowerPoint: a list typed with black circles",
    chip: "bug",
  },
  "synthetic-333-docx-pale-text-set-by-a-style.docx": {
    label: "Word: pale gray text whose color is set in a style, not on the text",
    chip: "bug",
  },
  "synthetic-334-docx-dark-text-set-by-a-style-twin.docx": {
    label: "Word: the same notice with a dark gray in the style",
    chip: "held",
  },
  "synthetic-335-docx-hidden-picture-table-and-note.docx": {
    label:
      "Word: a picture, a table and a note that are all hidden — shown to nobody, not failures",
    chip: "bug",
  },
  "synthetic-336-docx-shown-picture-table-and-note-twin.docx": {
    label: "Word: the same picture, table and note, turned back on",
    chip: "caught",
  },
  "synthetic-337-pptx-hidden-picture-and-table.pptx": {
    label: "PowerPoint: a spare picture and table, both hidden — not failures",
    chip: "bug",
  },
  "synthetic-338-pptx-shown-picture-and-table-twin.pptx": {
    label: "PowerPoint: the same picture and table, showing",
    chip: "caught",
  },
  "synthetic-339-xlsx-hidden-picture.xlsx": {
    label: "Excel: a hidden picture with no description — not a failure",
    chip: "bug",
  },
  "synthetic-340-xlsx-shown-picture-twin.xlsx": {
    label: "Excel: the same picture, showing",
    chip: "caught",
  },
  "synthetic-341-docx-bold-list-items.docx": {
    label: "Word: a real list whose items are bold and large — items, not headings",
    chip: "bug",
  },
  "synthetic-342-docx-numbered-section-titles.docx": {
    label:
      "Word: section titles with list numbering, each over its own text — still typed headings",
    chip: "caught",
  },
  "synthetic-343-docx-large-print-with-bold-lines.docx": {
    label: "Word: a large-print notice with bold sentences — emphasis, not headings",
    chip: "bug",
  },
  "synthetic-344-docx-large-print-with-typed-titles-twin.docx": {
    label: "Word: the same notice with those lines larger than the text — still typed headings",
    chip: "caught",
  },
  "synthetic-345-docx-one-bad-table-among-120.docx": {
    label: "Word: one table without a header row among 120 — no longer rounded up to 100",
    chip: "bug",
  },
  "synthetic-346-docx-120-good-tables-twin.docx": {
    label: "Word: the same 120 tables, all with header rows",
    chip: "held",
  },
  "synthetic-347-docx-scanned-pages-with-one-typed-line.docx": {
    label: "Word: two scanned pages under one typed line — no longer “always available”",
    chip: "bug",
  },
  "synthetic-348-docx-the-letter-typed-out-twin.docx": {
    label: "Word: the same letter, typed out",
    chip: "held",
  },
  "synthetic-349-docx-full-page-map-with-its-text.docx": {
    label: "Word: a full-page described map among real text — not a scan",
    chip: "held",
  },
  "synthetic-350-pptx-pictures-of-slides.pptx": {
    label: "PowerPoint: a deck saved as pictures of its slides",
    chip: "bug",
  },
  "synthetic-351-pptx-titled-photographs-twin.pptx": {
    label: "PowerPoint: full-slide photographs, each titled and described",
    chip: "held",
  },
  "synthetic-352-docx-table-typed-with-tabs.docx": {
    label: "Word: a table typed with the Tab key — pointed out, not scored",
    chip: "held",
  },
  "synthetic-353-docx-harvest-table-twin.docx": {
    label: "Word: the same log with a real table",
    chip: "held",
  },
  "synthetic-354-docx-form-lined-up-with-tabs.docx": {
    label: "Word: a form lined up with tabs — not a table",
    chip: "held",
  },
  "synthetic-355-docx-polish-section-marked-as-polish.docx": {
    label: "Word: a Polish section marked as Polish — was read as Portuguese",
    chip: "bug",
  },
  "synthetic-356-docx-spanish-marked-as-english.docx": {
    label: "Word: Spanish text marked as English — still caught",
    chip: "caught",
  },
  "synthetic-357-pptx-polish-slide-marked-as-polish.pptx": {
    label: "PowerPoint: a Polish slide marked as Polish",
    chip: "held",
  },
  "synthetic-358-xlsx-pale-words-inside-a-cell.xlsx": {
    label: "Excel: four pale words inside a cell of black text",
    chip: "bug",
  },
  "synthetic-359-xlsx-dark-words-inside-a-cell-twin.xlsx": {
    label: "Excel: the same four words in dark red",
    chip: "held",
  },
  "synthetic-370-docx-chinese-declared-english.docx": {
    label: "Word: a notice in Chinese that declares English",
    chip: "bug",
  },
  "synthetic-371-docx-chinese-marked-as-word-marks-it-twin.docx": {
    label: "Word: the same notice, marked as Chinese the way Word marks it",
    chip: "held",
  },
  "synthetic-372-docx-notice-in-english-and-russian.docx": {
    label: "Word: one notice in English and in Russian",
    chip: "held",
  },
  "synthetic-373-pptx-russian-declared-english.pptx": {
    label: "PowerPoint: a deck in Russian marked as English",
    chip: "bug",
  },
  "synthetic-374-xlsx-white-headings-on-a-fill-from-a-rule.xlsx": {
    label: "Excel: white headings on a dark row painted by a rule",
    chip: "bug",
  },
  "synthetic-375-xlsx-white-headings-a-rule-cannot-help.xlsx": {
    label: "Excel: white headings and a rule that cannot help",
    chip: "caught",
  },
  "synthetic-360-xlsx-pale-words-on-a-dark-cell.xlsx": {
    label: "Excel: pale words on a blue cell, judged against the blue",
    chip: "held",
  },
  "synthetic-316-docx-one-lookalike-line-after-the-first-heading.docx": {
    label: "Word: a look-alike line after the first real heading — still scored",
    chip: "caught",
  },
  "synthetic-317-xlsx-empty-text-box-to-type-in.xlsx": {
    label: "Excel: an empty text box people must type in — named as one, not as decoration",
    chip: "bug",
  },
  "synthetic-318-xlsx-notes-typed-in-a-cell-twin.xlsx": {
    label: "Excel: the same form with a cell to type in",
    chip: "held",
  },
  "synthetic-319-xlsx-white-text-on-a-white-fill.xlsx": {
    label: "Excel: white text on a white fill — the report names the sheet and cells",
    chip: "bug",
  },
  "synthetic-322-xlsx-marked-empty-text-box-with-a-fill.xlsx": {
    label:
      "Excel: an empty text box with a fill, marked as a text box — counted like the rectangle it looks like",
    chip: "bug",
  },
  "synthetic-325-pptx-empty-text-box-with-a-fill.pptx": {
    label:
      "PowerPoint: an empty text box with a fill — counted like the rectangle it looks like, with its own fix",
    chip: "bug",
  },
  "synthetic-324-pptx-empty-text-box-that-draws-nothing.pptx": {
    label: "PowerPoint: an empty text box with no fill and no outline — nothing there, not counted",
    chip: "held",
  },
  "synthetic-323-xlsx-marked-empty-text-box-that-draws-nothing.xlsx": {
    label: "Excel: an empty text box with no fill and no outline — nothing there, not counted",
    chip: "held",
  },
  "synthetic-321-xlsx-white-text-in-hidden-columns-twin.xlsx": {
    label: "Excel: the same white text with its columns hidden — shown to nobody, not a failure",
    chip: "held",
  },
  "synthetic-320-xlsx-dark-text-on-a-white-fill-twin.xlsx": {
    label: "Excel: the same budget in near-black on the white fill",
    chip: "held",
  },
  "synthetic-312-docx-two-undescribed-pictures-in-one-group.docx": {
    label: "Word: two undescribed pictures in one group — each named, not both called the group",
    chip: "bug",
  },
  "synthetic-313-docx-link-with-no-text-in-the-page-header.docx": {
    label: "Word: a link with no text in the page header — placed in the header",
    chip: "bug",
  },
  "synthetic-308-docx-language-code-that-is-no-language.docx": {
    label: "Word: a document whose language is declared as \u201cxx-XX\u201d",
    chip: "caught",
  },
  "synthetic-304-docx-descriptions-the-program-wrote.docx": {
    label: "Word: pictures still carrying the description Word guessed for them",
    chip: "bug",
  },
  "synthetic-293-pptx-no-slides.pptx": {
    label: "PowerPoint: a deck with no slides — refused, not graded",
    chip: "caught",
  },
  "synthetic-294-xlsx-empty-workbook.xlsx": {
    label: "Excel: a workbook with nothing typed into it — refused, not graded 100",
    chip: "bug",
  },
  "synthetic-295-docx-nothing-in-the-body.docx": {
    label: "Word: a document with nothing in its body — refused, not graded",
    chip: "caught",
  },
  "synthetic-296-xlsx-one-cell-twin.xlsx": {
    label: "Excel: one word in one cell — small is not empty, so it is checked",
    chip: "held",
  },
  "synthetic-287-docx-text-box-with-words-and-a-described-picture.docx": {
    label: "Word: a text box holding a sentence and a described picture — nothing undescribed",
    chip: "bug",
  },
  "synthetic-288-docx-text-box-with-words-and-an-undescribed-picture.docx": {
    label: "Word: the same text box with the picture undescribed — reported once, not twice",
    chip: "caught",
  },
  "synthetic-289-docx-deleted-picture-and-deleted-heading-text.docx": {
    label: "Word: a deleted picture and a deleted heading in tracked changes — not the document",
    chip: "bug",
  },
  "synthetic-284-docx-title-row-marked-as-the-header-row.docx": {
    label: "Word: the header-row mark is on a title row, not on the row of column headings",
    chip: "bug",
  },
  "synthetic-276-docx-headings-faked-with-a-paragraph-style.docx": {
    label:
      "Word: section titles made bold and large by a home-made paragraph style, not a Heading style",
    chip: "bug",
  },
  "synthetic-277-docx-headings-faked-with-a-character-style.docx": {
    label: "Word: section titles made bold and large by a character style",
    chip: "caught",
  },
  "synthetic-278-docx-styled-headings-and-emphasis-twin.docx": {
    label: "Word: a real custom heading style, a bold note and a pull quote — none a fake heading",
    chip: "held",
  },
  "synthetic-225-docx-undescribed-drawn-shape.docx": {
    label: "Word: a drawn arrow with no text, no description and no decorative mark",
    chip: "caught",
  },
  "synthetic-226-pptx-undescribed-drawn-shape.pptx": {
    label: "PowerPoint: a drawn arrow with no text, no description and no decorative mark",
    chip: "caught",
  },
  "synthetic-227-xlsx-undescribed-drawn-shape.xlsx": {
    label: "Excel: a drawn arrow with no text, no description and no decorative mark",
    chip: "caught",
  },
  "synthetic-231-docx-one-heading-over-fake-headings.docx": {
    label: "Word: one real heading, twelve section titles that are only bold text",
    chip: "caught",
  },
  "synthetic-232-pptx-one-title-over-typed-headings.pptx": {
    label: "PowerPoint: one titled slide, twelve headings typed into text boxes",
    chip: "caught",
  },
  "synthetic-237-pptx-flyer-heading-after-a-bold-lead-in.pptx": {
    label: "PowerPoint: a flyer whose heading sits after a bullet with a bold start",
    chip: "bug",
  },
  "synthetic-238-pptx-bold-lead-ins-are-not-headings.pptx": {
    label: "PowerPoint: sentences that start in bold, on slides with no title",
    chip: "bug",
  },
  "synthetic-239-pptx-text-on-a-see-through-panel.pptx": {
    label: "PowerPoint: faint text on a see-through panel",
    chip: "bug",
  },
  "synthetic-240-docx-bold-lead-ins-are-not-headings.docx": {
    label: "Word: sentences that start in bold",
    chip: "bug",
  },
  "synthetic-241-pptx-text-on-a-gradient-is-disclosed.pptx": {
    label: "PowerPoint: text on a gradient the checker cannot judge",
    chip: "held",
  },
  "synthetic-242-pptx-dark-text-on-a-see-through-panel-twin.pptx": {
    label: "PowerPoint: dark text on the same see-through panel",
    chip: "held",
  },
  "synthetic-243-pptx-see-through-panel-over-a-picture.pptx": {
    label: "PowerPoint: a see-through panel lying on a picture",
    chip: "held",
  },
  "synthetic-244-pptx-link-drawn-in-one-of-two-colours.pptx": {
    label: "PowerPoint: a link drawn in one of two colours, both too faint",
    chip: "caught",
  },
  "synthetic-247-pptx-red-text-on-a-darker-shade.pptx": {
    label: "PowerPoint: red text on a slide shaded 50% darker than the theme\u2019s blue",
    chip: "caught",
  },
  "synthetic-248-pptx-white-text-on-a-darker-shade-twin.pptx": {
    label: "PowerPoint: white text on the same darker shade",
    chip: "held",
  },
  "synthetic-249-pptx-a-tinted-colour-is-not-guessed.pptx": {
    label: "PowerPoint: a tinted colour the checker does not compute",
    chip: "held",
  },
  "synthetic-228-pptx-drawn-shape-marked-decorative-twin.pptx": {
    label: "PowerPoint: the same arrow, marked decorative",
    chip: "held",
  },
  "synthetic-218-pptx-grey-body-text-from-the-master.pptx": {
    label: "PowerPoint: grey body text set by the master\u2019s text style, not by the text",
    chip: "caught",
  },
  "synthetic-219-pptx-white-title-on-a-darker-band.pptx": {
    label: "PowerPoint: white titles on a band shaded darker than the theme\u2019s blue",
    chip: "bug",
  },
  "synthetic-220-pptx-link-in-the-themes-link-colour.pptx": {
    label: "PowerPoint: a link drawn in the theme\u2019s link colour, though its text says white",
    chip: "bug",
  },
  "synthetic-221-pptx-highlighted-text-on-a-dark-slide.pptx": {
    label: "PowerPoint: black text on a yellow highlight, on a navy slide",
    chip: "bug",
  },
  "synthetic-222-pptx-designer-backdrop-shows-the-background.pptx": {
    label: "PowerPoint: a Designer backdrop set to show the slide\u2019s background",
    chip: "held",
  },
  "synthetic-206-pptx-typed-bullets-layout-bullets-off.pptx": {
    label: "PowerPoint: bullets typed by hand where the slide's layout switches bullets off",
    chip: "bug",
  },
  "synthetic-207-pptx-python-pptx-default-template.pptx": {
    label:
      "PowerPoint: python-pptx's default template — a subtitle and a slide number that are not list items",
    chip: "held",
  },
  "synthetic-208-pptx-google-slides-file-name-alt.pptx": {
    label:
      "PowerPoint: pictures \u201cdescribed\u201d by their file names, as Google Slides exports them",
    chip: "caught",
  },
  "synthetic-209-xlsx-openpyxl-picture-alt.xlsx": {
    label: "Excel: openpyxl\u2019s \u201cPicture\u201d on every image",
    chip: "caught",
  },
  "synthetic-211-pptx-grey-text-on-the-masters-white.pptx": {
    label: "PowerPoint: grey text on the white background a slide inherits from its master",
    chip: "caught",
  },
  "synthetic-212-pptx-white-text-dark-template.pptx": {
    label: "PowerPoint: white text on a dark template whose colour map makes the background dark",
    chip: "held",
  },
  "synthetic-213-pptx-title-in-the-bands-own-colour.pptx": {
    label: "PowerPoint: a title typed in the colour of the band its layout paints",
    chip: "caught",
  },
  "synthetic-214-docx-docxjs-no-language.docx": {
    label: "Word: a docx.js report that declares no language anywhere",
    chip: "caught",
  },
  "synthetic-215-pptx-libreoffice-table-header-lost.pptx": {
    label: "PowerPoint: a table LibreOffice wrote back without its Header Row mark",
    chip: "caught",
  },
  "synthetic-216-docx-python-docx-report.docx": {
    label: "Word: a python-docx report \u2014 no header row, no picture description",
    chip: "caught",
  },
  "synthetic-199-pptx-alt-text-only-line-breaks.pptx": {
    label: "PowerPoint: a picture described only by line breaks, written as &#xA;",
    chip: "bug",
  },
  "synthetic-200-docx-utf16-parts.docx": {
    label: "Word: an accessible memo saved with every part in UTF-16",
    chip: "bug",
  },
  "synthetic-201-docx-bold-switched-off.docx": {
    label: "Word: a short 14-pt line with bold switched off, as python-docx writes it",
    chip: "bug",
  },
  "synthetic-202-xlsx-bold-switched-off.xlsx": {
    label: "Excel: 14-pt grey text with bold switched off",
    chip: "bug",
  },
  "synthetic-203-pptx-true-and-false-spelled-out.pptx": {
    label: 'PowerPoint: a hidden slide and a decorative picture, marked "false" and "true"',
    chip: "bug",
  },
  "synthetic-204-pptx-slide-order-written-differently.pptx": {
    label: "PowerPoint: slides stored out of order, the slide list written another legal way",
    chip: "bug",
  },
  "synthetic-205-xlsx-no-cell-references.xlsx": {
    label: "Excel: a workbook whose cells carry no r= references",
    chip: "bug",
  },
  "synthetic-196-docx-empty-header-row.docx": {
    label: "Word: a header row marked, every header cell empty",
    chip: "caught",
  },
  "synthetic-197-pptx-empty-header-row.pptx": {
    label: "PowerPoint: a header row marked, every header cell empty",
    chip: "caught",
  },
  "synthetic-198-xlsx-default-column-names.xlsx": {
    label: "Excel: a table still headed \u201cColumn1, Column2\u201d",
    chip: "caught",
  },
  "synthetic-186-docx-borders-explicitly-none.docx": {
    label: "Word: a layout grid whose borders are all explicitly switched off",
    chip: "bug",
  },
  "synthetic-187-docx-style-draws-nothing.docx": {
    label: "Word: a layout grid carrying a table style that draws nothing (Google Docs' shape)",
    chip: "held",
  },
  "synthetic-188-docx-cell-borders-no-header.docx": {
    label: "Word: a data table drawn with cell borders and no header row",
    chip: "caught",
  },
  "synthetic-189-docx-cell-borders-header-twin.docx": {
    label: "Word: the same table with Header Row ticked",
    chip: "held",
  },
  "synthetic-190-docx-table-grid-style-no-header.docx": {
    label: "Word: a Table Grid-styled data table with no header row",
    chip: "caught",
  },
  "synthetic-184-docx-language-on-the-text.docx": {
    label: "Word: no default language, every word marked English — fixed exactly as advised",
    chip: "bug",
  },
  "synthetic-185-pptx-one-stray-language.pptx": {
    label: "PowerPoint: one French greeting is the deck's only language mark",
    chip: "caught",
  },
  "synthetic-170-pptx-bare-layout-grid.pptx": {
    label:
      "PowerPoint: an agenda lined up in a table stripped bare — no style, borders or header row",
    chip: "bug",
  },
  "synthetic-171-xlsx-light-text-no-fill.xlsx": {
    label: "Excel: a ledger typed in light grey straight onto the plain grid",
    chip: "caught",
  },
  "synthetic-172-xlsx-dark-text-no-fill-twin.xlsx": {
    label: "Excel: the same ledger in near-black on the plain grid",
    chip: "held",
  },
  "synthetic-173-docx-spanish-declared-english.docx": {
    label: "Word: a notice written in Spanish, declared English",
    chip: "caught",
  },
  "synthetic-174-docx-spanish-marked-es-twin.docx": {
    label: "Word: the same notice with its Spanish marked Spanish",
    chip: "held",
  },
  "synthetic-175-pptx-corrupt-core.pptx": {
    label: "PowerPoint: a deck whose properties part is damaged — unreadable is not missing",
    chip: "bug",
  },
  "synthetic-176-docx-header-logo-no-alt.docx": {
    label: "Word: the agency logo in the page header, with no alt text",
    chip: "caught",
  },
  "synthetic-177-docx-header-logo-decorative-twin.docx": {
    label: "Word: the same logo marked decorative",
    chip: "held",
  },
  "synthetic-178-docx-16-of-23-images-described.docx": {
    label: "Word: 16 of 23 images described — now the same letter as the PDF",
    chip: "bug",
  },
  "synthetic-166-docx-typed-list-only.docx": {
    label: "Word: a memo whose only list is typed by hand",
    chip: "caught",
  },
  "synthetic-167-pptx-default-title.pptx": {
    label: "PowerPoint: a deck still titled “PowerPoint Presentation”",
    chip: "bug",
  },
  "synthetic-168-docx-filename-title.docx": {
    label: "Word: a memo titled with its own file name",
    chip: "caught",
  },
  "synthetic-169-xlsx-filename-shaped-title.xlsx": {
    label: "Excel: a file-name-shaped title that still names the workbook",
    chip: "held",
  },
  "synthetic-163-docx-one-bold-title-line.docx": {
    label: "Word: a memo whose only heading-like line is its bold title",
    chip: "bug",
  },
  "synthetic-164-docx-two-bold-section-lines.docx": {
    label: "Word: two bold section lines and no Heading styles",
    chip: "caught",
  },
  "synthetic-165-pptx-one-typed-title-no-titled-slides.pptx": {
    label: "PowerPoint: one typed title on a deck with no titled slides",
    chip: "held",
  },
  "synthetic-157-docx-agenda-header-row-box.docx": {
    label: "Word: an agenda’s roll-call table with Header Row ticked (Word’s default)",
    chip: "bug",
  },
  "synthetic-158-docx-agenda-header-row-unticked.docx": {
    label: "Word: the same table with Header Row unticked and no repeat header",
    chip: "caught",
  },
  "synthetic-159-docx-agenda-repeat-header-rows.docx": {
    label: "Word: the same table marked with Repeat Header Rows instead",
    chip: "held",
  },
  "synthetic-162-docx-pasted-borderless-grid.docx": {
    label: "Word: a borderless grid pasted from the web, carrying “no shading” marks",
    chip: "bug",
  },
  "synthetic-160-pptx-table-headerless.pptx": {
    label: "PowerPoint: a table with the Header Row box unticked",
    chip: "caught",
  },
  "synthetic-161-pptx-table-header-twin.pptx": {
    label: "PowerPoint: the same table with Header Row ticked",
    chip: "held",
  },
  "synthetic-130-docx-picture-headings-not-blank.docx": {
    label: "Word: headings made of a letterhead picture and a symbol — not blank lines",
    chip: "held",
  },
  "synthetic-142-docx-vague-link-text.docx": {
    label: "Word: links reading \u201cclick here\u201d and \u201cread more\u201d",
    chip: "held",
  },
  "synthetic-143-docx-unnamed-link.docx": {
    label: "Word: a link with no link text at all",
    chip: "caught",
  },
  "synthetic-144-docx-descriptive-links-twin.docx": {
    label: "Word: the same page with both links described",
    chip: "held",
  },
  "synthetic-138-docx-low-contrast.docx": {
    label: "Word: body text in yellow on a white page",
    chip: "caught",
  },
  "synthetic-139-docx-contrast-good-twin.docx": {
    label: "Word: the same notice in near-black on white",
    chip: "held",
  },
  "synthetic-140-docx-typed-bullets.docx": {
    label: "Word: a list typed with bullet characters instead of list formatting",
    chip: "caught",
  },
  "synthetic-141-docx-real-list-twin.docx": {
    label: "Word: the same list built with Word's numbering",
    chip: "held",
  },
  "synthetic-136-xlsx-headerless-table.xlsx": {
    label: "Excel: a defined table created with \u201cmy table has no headers\u201d ticked",
    chip: "caught",
  },
  "synthetic-137-xlsx-header-table-twin.xlsx": {
    label: "Excel: the same table with its header row marked",
    chip: "held",
  },
  "synthetic-132-docx-no-language.docx": {
    label: "Word: a titled document that declares no language at all",
    chip: "caught",
  },
  "synthetic-133-docx-language-good-twin.docx": {
    label: "Word: the same document with its language declared",
    chip: "held",
  },
  "synthetic-148-pptx-big-text-in-placeholder.pptx": {
    label: "PowerPoint: a big statistic in a body placeholder — content, not a heading",
    chip: "held",
  },
  "synthetic-149-pptx-long-line-not-a-heading.pptx": {
    label: "PowerPoint: a long sentence set large — emphasis, not a heading",
    chip: "held",
  },
  "synthetic-152-pptx-typed-bullets.pptx": {
    label: "PowerPoint: agenda points typed with dashes instead of real bullets",
    chip: "caught",
  },
  "synthetic-153-pptx-real-list-twin.pptx": {
    label: "PowerPoint: the same agenda as a real bulleted list",
    chip: "held",
  },
  "synthetic-150-pptx-white-on-white.pptx": {
    label: "PowerPoint: a white title on a white slide — genuinely invisible text",
    chip: "caught",
  },
  "synthetic-151-pptx-white-on-banner-twin.pptx": {
    label: "PowerPoint: the same white title on a dark banner — readable, and no longer accused",
    chip: "held",
  },
  "synthetic-145-pptx-typed-heading.pptx": {
    label: "PowerPoint: headings typed into text boxes instead of title placeholders",
    chip: "caught",
  },
  "synthetic-146-pptx-real-title-twin.pptx": {
    label: "PowerPoint: the same slides with real title placeholders",
    chip: "held",
  },
  "synthetic-147-pptx-no-heading-at-all.pptx": {
    label: "PowerPoint: a slide with no heading at all — AAA, and not scored",
    chip: "held",
  },
  "synthetic-134-pptx-title-not-first.pptx": {
    label: "PowerPoint: a slide whose title is read after its body text",
    chip: "caught",
  },
  "synthetic-135-pptx-title-first-twin.pptx": {
    label: "PowerPoint: the same deck with every title read first",
    chip: "held",
  },
  "synthetic-131-docx-only-empty-headings.docx": {
    label: "Word: a document whose only headings are blank lines — nothing else",
    chip: "caught",
  },
  "synthetic-128-docx-empty-headings.docx": {
    label: "Word: heading styles on blank lines, used as spacing",
    chip: "caught",
  },
  "synthetic-129-docx-empty-headings-good-twin.docx": {
    label: "Word: the same document spaced with ordinary blank paragraphs",
    chip: "held",
  },
  "synthetic-101-docx-bold-fake-headings.docx": {
    label: "Word: bold 16-point text instead of Heading styles",
    chip: "caught",
  },
  "synthetic-102-docx-styles-good-twin.docx": {
    label: "Word: the same document with real Heading styles",
    chip: "held",
  },
  "synthetic-103-docx-images-no-alt.docx": {
    label: "Word: two pictures, alt panel never opened",
    chip: "caught",
  },
  "synthetic-104-docx-images-alt-twin.docx": {
    label: "Word: the same pictures, both described",
    chip: "held",
  },
  "synthetic-105-docx-table-headerless.docx": {
    label: "Word: a table whose header row was never marked",
    chip: "caught",
  },
  "synthetic-106-docx-table-header-twin.docx": {
    label: "Word: the same table, header row marked",
    chip: "held",
  },
  "synthetic-107-docx-untitled.docx": {
    label: "Word: no document title — readers hear the filename",
    chip: "caught",
  },
  "synthetic-108-docx-titled-twin.docx": {
    label: "Word: the same document, properly titled",
    chip: "held",
  },
  "synthetic-109-pptx-untitled-slides.pptx": {
    label: "PowerPoint: slides with no titles at all",
    chip: "caught",
  },
  "synthetic-110-pptx-titled-twin.pptx": {
    label: "PowerPoint: the same slides, properly titled",
    chip: "held",
  },
  "synthetic-111-pptx-image-no-alt.pptx": {
    label: "PowerPoint: a slide picture with no description",
    chip: "caught",
  },
  "synthetic-112-pptx-image-alt-twin.pptx": {
    label: "PowerPoint: the same picture, described",
    chip: "held",
  },
  "synthetic-113-xlsx-default-sheet-names.xlsx": {
    label: "Excel: sheets still named 'Sheet1' and 'Sheet2'",
    chip: "caught",
  },
  "synthetic-114-xlsx-named-sheets-twin.xlsx": {
    label: "Excel: the same workbook, sheets named for people",
    chip: "held",
  },
  "synthetic-115-xlsx-untitled.xlsx": {
    label: "Excel: a workbook with no document title",
    chip: "caught",
  },
  "synthetic-126-docx-wcag-clean-bp-debt.docx": {
    label: "Word: passes WCAG 2.1, and still skips a heading level and merges a header cell",
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
  "synthetic-127-xlsx-wcag-clean-bp-debt.xlsx": {
    label: 'Excel: passes WCAG 2.1, and is still called "Sheet1" with no defined Tables',
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
};

// ---------------------------------------------------------------------------
/** `--only=276,277` builds and checks only the traps whose file name contains
 *  one of the parts. A partial run always exits non-zero. */
const ONLY =
  process.argv
    .find((a) => a.startsWith("--only="))
    ?.slice("--only=".length)
    .split(",")
    .filter(Boolean) ?? null;

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const resultsByFile = new Map<string, AnalysisResult>();
  // Each trap's result in the score ledger's own form (scripts/score-ledger.ts).
  const ledgerRows = new Map<
    string,
    { score?: number; grade?: string; categories?: Record<string, string>; error?: string }
  >();
  let hardFailures = 0;
  const rows: string[] = [];
  for (const s of SAMPLES) {
    if (ONLY && !ONLY.some((part) => s.file.includes(part))) continue;
    const buf = await s.build();
    fs.writeFileSync(path.join(OUT_DIR, s.file), buf);
    let verdict: string;
    try {
      const r = await analyzeDocument(buf, s.file);
      resultsByFile.set(s.file, r);
      ledgerRows.set(s.file, {
        score: r.overallScore,
        grade: r.grade,
        categories: Object.fromEntries(
          r.categories.map((c) => [
            c.id,
            `${c.score === null ? "null" : c.score}|${c.severity ?? "none"}`,
          ]),
        ),
      });
      const problem = s.refused ? neverGraded(r) : s.check(r);
      if (problem === null) verdict = `PASS    ${String(r.overallScore).padStart(3)}/${r.grade}`;
      else {
        verdict = `FAIL    ${String(r.overallScore).padStart(3)}/${r.grade}  ${problem}`;
        hardFailures++;
      }
    } catch (e: any) {
      ledgerRows.set(s.file, {
        error: String(e?.message ?? e)
          .split("\n")[0]!
          .slice(0, 160),
      });
      const problem = s.refused
        ? s.refused({ code: e?.code, message: String(e?.message ?? e) })
        : `THREW   ${e?.message ?? e}`;
      if (problem === null) verdict = "PASS    refused";
      else {
        verdict = s.refused ? `FAIL    refused  ${problem}` : problem;
        hardFailures++;
      }
    }
    rows.push(`${verdict.padEnd(72)} ${s.file}`);
    rows.push(`        truth: ${s.truth}`);
  }
  console.log(
    `\nSynthetic OFFICE adversarial controls — ${SAMPLES.length} documents in ${OUT_DIR}\n`,
  );
  for (const row of rows) console.log(row);
  if (ONLY) {
    // A development aid, never the gate (see scripts/synthetic-controls.ts).
    console.log(`\nPARTIAL RUN: ${hardFailures} failure(s). Not a gate result.`);
    process.exit(hardFailures === 0 ? 3 : 1);
  }

  for (const t of TWIN_ORDERINGS) {
    const bad = resultsByFile.get(t.bad);
    const good = resultsByFile.get(t.good);
    if (!bad || !good) {
      console.error(`twin ordering: missing result for ${t.bad} / ${t.good}`);
      hardFailures++;
      continue;
    }
    const problems = twinViolations(bad, good, t.category);
    if (problems.length) {
      console.error(`TWIN ORDER VIOLATED ${t.bad} vs ${t.good}: ${problems.join("; ")}`);
      hardFailures++;
    }
  }
  console.log(
    `twin orderings: ${TWIN_ORDERINGS.length} pairs — flawed twin never outscored the correct one`,
  );

  // ------------------------------------------------------------------
  // BATTERY-WIDE INVARIANT (v1.149.1): a category that scored a perfect 100
  // may not claim "No issues found" while carrying a finding the analyzer
  // itself marks as reported-but-never-counted.
  //
  // Written as an invariant over every document rather than as one more trap,
  // because the defect it guards was never about a particular file: it was a
  // label derived from the score alone. It shipped twice in one day — first
  // by looking only at the score (v1.149.0 fixed that), then by running the
  // relabel one line too early, before appendSupplementaryFindings, so six
  // controls carrying "Advisory — not scored" lines kept the wrong chip. A
  // single trap document would have caught neither reliably; this catches
  // both, on all every document, and on every document added after today.
  // ------------------------------------------------------------------
  {
    let overstated = 0;
    for (const [file, r] of resultsByFile) {
      for (const c of r.categories ?? []) {
        if (c.score !== 100 || c.severity !== "No issues found") continue;
        const advisory = (c.findings ?? []).find((f: string) =>
          /\bnot (scored|penali[sz]ed)\b/i.test(String(f)),
        );
        if (advisory) {
          console.error(
            `OVERSTATED  ${file}: ${c.id} scored 100 and reads "No issues found", but reports:\n            ${String(advisory).trim().slice(0, 140)}`,
          );
          overstated++;
          hardFailures++;
        }
      }
    }
    console.log(
      `advisory labels: every 100 that reported something says so (${overstated} overstatement(s))`,
    );
  }

  // ------------------------------------------------------------------
  // BATTERY-WIDE INVARIANT (2026-12-04): a report may not carry a Critical
  // or Moderate category beside a verdict of "no automated failures".
  //
  // The grade is capped by its worst category, and the verdict panel lists
  // what failed. When a category is marked Critical and the verdict lists
  // nothing, the report says "there is a serious problem" and "nothing was
  // found" on one page — a blank tagged page did exactly that (69/D, Text
  // Extractability Critical, no failure named). A deduction the verdict
  // cannot attribute may not move the grade.
  // ------------------------------------------------------------------
  {
    let unattributed = 0;
    for (const [file, r] of resultsByFile) {
      if (r.conformance?.status !== "no-automated-failures") continue;
      const bad = (r.categories ?? []).filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length === 0) continue;
      console.error(
        `UNATTRIBUTED  ${file}: ${bad.map((c) => `${c.id} ${c.score}/${c.severity}`).join(", ")} beside a verdict of no automated failures`,
      );
      unattributed++;
      hardFailures++;
    }
    console.log(
      `verdict and grade agree: no Critical or Moderate category without a named failure (${unattributed} disagreement(s))`,
    );
  }

  // ------------------------------------------------------------------
  // AS TIGHT AS THE LEDGER (2026-12-04). A trap's own check asserts its
  // designed truth, and many are deliberately loose about the number ("lost
  // points", "not 100"). The score ledger pins every trap's exact score,
  // grade and per-category verdict — so a change that halved a deduction
  // passed this battery and was caught only by the ledger gate, and "N of N
  // traps hold" said less than it seemed to. Every trap is now also held to
  // its ledger row here. A trap not yet in the ledger is counted, not failed:
  // the ledger gate itself fails on it until it is blessed.
  // ------------------------------------------------------------------
  {
    const ledger = JSON.parse(
      fs.readFileSync(path.join(import.meta.dirname, "score-ledger.json"), "utf8"),
    ).entries as Record<string, Parameters<typeof diffRow>[1]>;
    let moved = 0;
    let unblessed = 0;
    for (const [file, got] of ledgerRows) {
      const want = ledger[file];
      if (!want) {
        unblessed++;
        continue;
      }
      const drift = diffRow(file, want, got);
      if (drift.length === 0) continue;
      console.error(`LEDGER ROW MOVED\n${drift.join("\n")}`);
      moved++;
      hardFailures++;
    }
    console.log(
      `ledger rows: every trap scores exactly what the ledger records (${moved} moved${unblessed > 0 ? `; ${unblessed} not in the ledger yet — pnpm score-ledger --bless` : ""})`,
    );
  }

  const missing = SAMPLES.filter((x) => !TRAP_MANIFEST[x.file]).map((x) => x.file);
  const extra = Object.keys(TRAP_MANIFEST).filter((f) => !SAMPLES.some((x) => x.file === f));
  if (missing.length || extra.length) {
    console.error(
      `manifest drift — missing: ${missing.join(", ") || "none"}; extra: ${extra.join(", ") || "none"}`,
    );
    hardFailures++;
  } else if (hardFailures === 0) {
    fs.writeFileSync(
      path.join(import.meta.dirname, "trap-manifest-office.json"),
      JSON.stringify(
        {
          count: SAMPLES.length,
          generated: new Date().toISOString().slice(0, 10),
          items: SAMPLES.map((x) => ({ file: x.file, ...TRAP_MANIFEST[x.file] })),
        },
        null,
        2,
      ) + "\n",
    );
    console.log(`trap-manifest-office.json refreshed (${SAMPLES.length} entries)`);
  }
  console.log(`\n${hardFailures === 0 ? "ALL TRUTHS HELD" : `${hardFailures} TRUTH(S) VIOLATED`}`);
  process.exit(hardFailures === 0 ? 0 : 1);
}
main();
