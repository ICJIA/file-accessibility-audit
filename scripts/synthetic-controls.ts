/**
 * scripts/synthetic-controls.ts
 *
 * Adversarial synthetic controls: 110 hand-built PDFs, each constructed
 * around ONE designed truth, regenerated deterministically and then pushed
 * through the production analysis pipeline with that truth asserted.
 *
 *   pnpm synthetic-controls
 *
 * WHY THIS EXISTS (2026-08-28): the real-document corpus in controls/ proves
 * the checker agrees with itself on ordinary documents. It cannot prove the
 * checker is RIGHT, because nobody knows a real 246-page report's ground
 * truth to the last tag. These documents are the opposite trade: tiny,
 * synthetic, and with their truth designed in — a document that lies about
 * being scanned, alt text that is technically present and actually empty, a
 * structure tree with a cycle, headings wearing paragraph bodies, a detached
 * decoy subtree, text that carries hostile markup. If the checker is a
 * keyword matcher wearing a lab coat, these are the documents that expose it.
 *
 * The PDFs land in controls/ with a synthetic- prefix, beside the real
 * corpus, so each can also be uploaded by hand to audit.icjia.app and
 * verified individually (controls/ is gitignored — the GENERATOR is the
 * durable artifact; anyone can regenerate and re-verify).
 * Exit code is non-zero if any designed truth is violated.
 */
import fs from "node:fs";
import path from "node:path";
import { analyzePDF } from "../apps/api/src/services/pdfAnalyzer.js";
import { diffRow, twinViolations } from "./gateLogic.mjs";
import { UNHEADERED_DATA_TABLE_SCORE } from "@file-audit/shared";
import type { AnalysisResult } from "../apps/api/src/services/pdfAnalyzer.js";
// The report's plain-language to-do list. Two traps (2026-11-16) assert it
// end to end: a right finding with the wrong fix steps is still a wrong
// report, and nothing in this battery could see one.
import { buildActionPlan } from "~/utils/actionPlan";

// Directly in controls/ with a "synthetic-" prefix (user request): the files
// sit beside the real corpus so each can also be uploaded by hand to
// audit.icjia.app and verified individually.
const OUT_DIR = path.resolve(import.meta.dirname, "..", "controls");

// ---------------------------------------------------------------------------
// Minimal PDF assembler — same shape as the test helper
// (apps/api/src/__tests__/helpers/minimalPdf.ts): contiguous object numbers
// from 1, a real xref table, latin1 throughout, so parsers need no recovery.
// ---------------------------------------------------------------------------
function buildPdf(objs: string[], info?: string): Buffer {
  const bodies = [...objs];
  let infoRef: number | null = null;
  if (info) {
    bodies.push(info);
    infoRef = bodies.length;
  }
  let out = "%PDF-1.7\n";
  const offsets: number[] = [];
  bodies.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefPos = Buffer.byteLength(out, "latin1");
  const size = bodies.length + 1;
  out += `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, "0")} 00000 n \n`;
  const infoEntry = infoRef ? ` /Info ${infoRef} 0 R` : "";
  out += `trailer\n<< /Size ${size} /Root 1 0 R${infoEntry} >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

const stream = (s: string) => `<< /Length ${s.length} >>\nstream\n${s}endstream`;
const FONT = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
/** Ruled lines around and between table rows, painted as an /Artifact the
 *  way InDesign and Word draw cell borders (2026-10-06). Since a header-less
 *  table that draws nothing is a layout grid — as in Word — a trap whose
 *  designed defect lives in a DATA table must draw what a real one does. */
const RULES = (x0: number, x1: number, ys: number[]): string =>
  `/Artifact BMC\n0 0 0 RG 0.5 w\n${ys.map((y) => `${x0} ${y} m ${x1} ${y} l S`).join("\n")}\nEMC\n`;
// 64x64, not 8x8: real exporters do not ship 8x8 art, and the analyzer's
// tiny-image skip (MIN_IMAGE_DIM) made an 8x8 fixture's census depend on
// whether pdf.js could resolve it -- which VARIED with byte layout. Caught by
// scripts/resave-invariance.ts on its first run (2026-08-29). The trailing
// newline before endstream is spec-conforming stream framing.
const GRAY_IMG = (_n: number) =>
  `<< /Type /XObject /Subtype /Image /Width 64 /Height 64 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 4096 >>\nstream\n${"x".repeat(4096)}\nendstream`;
/** A second, different 64x64 image: the soft drop shadow a real Word for
 *  Microsoft 365 export drew under its logo as an image of its own. */
/** A 40x40 image: under the 50-pixel spacer rule, a picture when drawn large. */
const SMALL_ICON_IMG = `<< /Type /XObject /Subtype /Image /Width 40 /Height 40 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1600 >>\nstream\n${"z".repeat(1600)}\nendstream`;
const SHADOW_IMG = `<< /Type /XObject /Subtype /Image /Width 64 /Height 64 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 4096 >>\nstream\n${"y".repeat(4096)}\nendstream`;
const LONG = (seed: string) =>
  `${seed} is a sentence long enough to be body text rather than a label and it keeps going with plain words so the extractor sees a real paragraph of ordinary running prose here.`;

/** A one-page document whose single tagged link carries the given text. */
function linkDoc(linkText: string): Buffer {
  const content =
    `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Link doc")}) Tj ET\nEMC\n` +
    `/Link << /MCID 1 >> BDC\nBT /F1 11 Tf 72 680 Td (${linkText}) Tj ET\nEMC\n`;
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [9 0 R] >>",
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
      "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 11 0 R] >>",
      "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
      "<< /Nums [0 [7 0 R 11 0 R]] >>",
      "<< /Type /Annot /Subtype /Link /Rect [72 675 260 692] /A << /S /URI /URI (https://example.com/page) >> /F 4 /StructParent 1 >>",
      FONT,
      "<< /Type /StructElem /S /Link /P 6 0 R /Pg 3 0 R /K [1 << /Type /OBJR /Obj 9 0 R >>] >>",
    ],
    "<< /Title (Link Text Sample) >>",
  );
}

/** A minimal N-page document: one tagged <P> of real text per page. Returns
 *  the object array and the index bases so callers can extend it. */
/** `visualHeadings`: paint an 18-pt "Section N" line above each page's body
 *  text, inside the SAME <P> — a section title conveyed by size alone, which
 *  is the evidence the zero-heading-tags 1.3.1 rule requires since
 *  2026-09-02. Without it these pages are plain 11-pt prose with nothing
 *  visual to convey, and no heading criterion may be asserted. */
function multiPageObjs(
  pageCount: number,
  opts: { visualHeadings?: boolean } = {},
): { objs: string[]; catalogExtra: string } {
  // Layout: 1 catalog, 2 pages-node, then per page: page + content stream,
  // then structroot, document elem, per-page P elems, parenttree, font.
  const pageObj = (i: number) => 3 + i * 2;
  const contentObj = (i: number) => 4 + i * 2;
  const structRoot = 3 + pageCount * 2;
  const docElem = structRoot + 1;
  const pElem = (i: number) => docElem + 1 + i;
  const parentTree = docElem + 1 + pageCount;
  const font = parentTree + 1;
  const objs: string[] = [];
  objs.push("{{CATALOG}}");
  objs.push(
    `<< /Type /Pages /Kids [${Array.from({ length: pageCount }, (_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${pageCount} >>`,
  );
  for (let i = 0; i < pageCount; i++) {
    const heading = opts.visualHeadings
      ? `BT /F1 18 Tf 72 745 Td (Section ${i + 1} Of The Story) Tj ET\n`
      : "";
    const content = `/P << /MCID 0 >> BDC\n${heading}BT /F1 11 Tf 72 720 Td (${LONG(`Page ${i + 1}`)}) Tj ET\nEMC\n`;
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${contentObj(i)} 0 R /StructParents ${i} >>`,
    );
    objs.push(stream(content));
  }
  objs.push(`<< /Type /StructTreeRoot /K ${docElem} 0 R /ParentTree ${parentTree} 0 R >>`);
  objs.push(
    `<< /Type /StructElem /S /Document /P ${structRoot} 0 R /K [${Array.from({ length: pageCount }, (_, i) => `${pElem(i)} 0 R`).join(" ")}] >>`,
  );
  for (let i = 0; i < pageCount; i++)
    objs.push(`<< /Type /StructElem /S /P /P ${docElem} 0 R /Pg ${pageObj(i)} 0 R /K 0 >>`);
  objs.push(
    `<< /Nums [${Array.from({ length: pageCount }, (_, i) => `${i} [${pElem(i)} 0 R]`).join(" ")}] >>`,
  );
  objs.push(FONT);
  return {
    objs,
    catalogExtra: `/Pages 2 0 R /StructTreeRoot ${structRoot} 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >>`,
  };
}

/** One tagged block on a page: a structure element of type `tag` holding one
 *  marked-content sequence, painted LINE BY LINE (pdf.js truncates a single
 *  Tj wider than the page) at `size` points, bold via Helvetica-Bold. */
interface Block {
  tag: string;
  size: number;
  lines: string[];
  bold?: boolean;
}
/** Ordinary 11-pt body prose: two lines, each long enough to be a body line
 *  for the visual-heading census (40+ characters, not bold). */
const BODY_LINES = (seed: string): string[] => [
  `${seed} continues here with plain words that read as an ordinary body`,
  "paragraph of running prose, the kind every section of a report contains.",
];
const body = (seed: string): Block => ({ tag: "P", size: 11, lines: BODY_LINES(seed) });

/** A tagged, multi-page document built from blocks (2026-10-06): the shape
 *  the untagged-visual-heading traps need — real heading tags on some lines,
 *  paragraph tags on others, each with its own MCID and size. */
function blocksDoc(pages: Block[][], title: string): Buffer {
  const pageObj = (i: number) => 3 + i * 2;
  const contentObj = (i: number) => 4 + i * 2;
  const structRoot = 3 + pages.length * 2;
  const docElem = structRoot + 1;
  const firstElem = docElem + 1;
  const elemCount = pages.reduce((n, p) => n + p.length, 0);
  const parentTree = firstElem + elemCount;
  const font = parentTree + 1;
  const bold = font + 1;
  const objs: string[] = [
    `<< /Type /Catalog /Pages 2 0 R /StructTreeRoot ${structRoot} 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>`,
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  ];
  const elems: string[] = [];
  const parentNums: string[] = [];
  let elemNo = firstElem;
  pages.forEach((blocks, i) => {
    let y = 740;
    let content = "";
    const refs: string[] = [];
    blocks.forEach((b, mcid) => {
      content += `/${b.tag} << /MCID ${mcid} >> BDC\n`;
      for (const l of b.lines) {
        content += `BT /${b.bold ? "F2" : "F1"} ${b.size} Tf 72 ${y} Td (${l}) Tj ET\n`;
        y -= Math.round(b.size * 1.5);
      }
      content += "EMC\n";
      y -= 10;
      elems.push(
        `<< /Type /StructElem /S /${b.tag} /P ${docElem} 0 R /Pg ${pageObj(i)} 0 R /K ${mcid} >>`,
      );
      refs.push(`${elemNo++} 0 R`);
    });
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${contentObj(i)} 0 R /StructParents ${i} >>`,
    );
    objs.push(stream(content));
    parentNums.push(`${i} [${refs.join(" ")}]`);
  });
  objs.push(`<< /Type /StructTreeRoot /K ${docElem} 0 R /ParentTree ${parentTree} 0 R >>`);
  objs.push(
    `<< /Type /StructElem /S /Document /P ${structRoot} 0 R /K [${Array.from({ length: elemCount }, (_, k) => `${firstElem + k} 0 R`).join(" ")}] >>`,
  );
  objs.push(...elems);
  objs.push(`<< /Nums [${parentNums.join(" ")}] >>`);
  objs.push(FONT);
  objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  return buildPdf(objs, `<< /Title (${title}) >>`);
}

/** The four-page report behind traps 179/180: a real H1, then three section
 *  titles at 16 pt tagged as `sectionTag` — <P> (the defect) or <H2>. */
const sectionedReport = (sectionTag: string) =>
  blocksDoc(
    [
      [{ tag: "H1", size: 18, lines: ["Annual Program Report"] }, body("The annual report")],
      [{ tag: sectionTag, size: 16, lines: ["Grants Administration"] }, body("Grant making")],
      [{ tag: sectionTag, size: 16, lines: ["Research and Analysis"] }, body("Research work")],
      [{ tag: sectionTag, size: 16, lines: ["Information Systems"] }, body("Systems work")],
    ],
    "Annual Program Report",
  );

/** The report behind traps 229/230: an <H1> on the cover, then twelve section
 *  titles at 16 pt. The first `realHeadings - 1` of them are tagged <H2>; the
 *  rest are tagged <P> — the defect. */
const COVER_SECTIONS = [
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
const coverOverSections = (realHeadings: number) =>
  blocksDoc(
    [
      [{ tag: "H1", size: 18, lines: ["Annual Report"] }, body("The annual report")],
      ...COVER_SECTIONS.map((title, i) => [
        { tag: i < realHeadings - 1 ? "H2" : "P", size: 16, lines: [title] },
        body(title),
      ]),
    ],
    "Annual Report",
  );

/** One table row: its cells, and optionally the section it sits in. */
interface TableRowSpec {
  section?: "THead" | "TBody" | "TFoot";
  cells: Array<{ tag: "TH" | "TD"; text: string }>;
}
/** A one-page tagged document holding one <Table> (2026-10-06): a body
 *  paragraph, then the rows — grouped in <THead>/<TBody>/<TFoot> when a row
 *  names a section, as Acrobat and InDesign write them, or directly under the
 *  <Table> otherwise. Every cell is its own marked-content sequence. */
function tableDoc(rows: TableRowSpec[], title: string, opts: { ruled?: boolean } = {}): Buffer {
  const objs: string[] = [];
  const add = (body: string): number => {
    objs.push(body);
    return objs.length;
  };
  const catalog = add("{{CATALOG}}");
  const pages = add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  const page = add("{{PAGE}}");
  const contents = add("{{CONTENTS}}");
  const font = add(FONT);
  const root = add("{{ROOT}}");
  const docEl = add("{{DOC}}");
  const parentTree = add("{{PARENTTREE}}");
  let mcid = 0;
  let content = `/P << /MCID ${mcid} >> BDC\nBT /F1 11 Tf 72 740 Td (${BODY_LINES("The table below")[0]}) Tj ET\nEMC\n`;
  const pEl = add(`<< /Type /StructElem /S /P /P ${docEl} 0 R /Pg ${page} 0 R /K ${mcid++} >>`);
  const mcidRefs: number[] = [pEl];
  const tableEl = add("{{TABLE}}");
  const tableKids: number[] = [];
  const sectionEls = new Map<string, { el: number; kids: number[] }>();
  let y = 700;
  for (const row of rows) {
    const parent = row.section
      ? (sectionEls.get(row.section) ??
        (() => {
          const el = add("{{SECTION}}");
          const entry = { el, kids: [] as number[] };
          sectionEls.set(row.section!, entry);
          tableKids.push(el);
          return entry;
        })())
      : null;
    const trEl = add("{{TR}}");
    (parent ? parent.kids : tableKids).push(trEl);
    const cellEls: number[] = [];
    row.cells.forEach((c, i) => {
      content += `/${c.tag} << /MCID ${mcid} >> BDC\nBT /F1 10 Tf ${72 + i * 150} ${y} Td (${c.text}) Tj ET\nEMC\n`;
      const cellEl = add(
        `<< /Type /StructElem /S /${c.tag} /P ${trEl} 0 R /Pg ${page} 0 R /K ${mcid++} >>`,
      );
      cellEls.push(cellEl);
      mcidRefs.push(cellEl);
    });
    objs[trEl - 1] =
      `<< /Type /StructElem /S /TR /P ${parent ? parent.el : tableEl} 0 R /K [${cellEls.map((e) => `${e} 0 R`).join(" ")}] >>`;
    y -= 20;
  }
  if (opts.ruled) {
    const width = 72 + Math.max(...rows.map((r) => r.cells.length)) * 150;
    content += RULES(66, width, rows.map((_, k) => 714 - k * 20).concat([714 - rows.length * 20]));
  }
  for (const [name, { el, kids }] of sectionEls) {
    objs[el - 1] =
      `<< /Type /StructElem /S /${name} /P ${tableEl} 0 R /K [${kids.map((k) => `${k} 0 R`).join(" ")}] >>`;
  }
  objs[tableEl - 1] =
    `<< /Type /StructElem /S /Table /P ${docEl} 0 R /K [${tableKids.map((k) => `${k} 0 R`).join(" ")}] >>`;
  objs[catalog - 1] =
    `<< /Type /Catalog /Pages ${pages} 0 R /StructTreeRoot ${root} 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>`;
  objs[page - 1] =
    `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${contents} 0 R /StructParents 0 >>`;
  objs[contents - 1] = stream(content);
  objs[root - 1] = `<< /Type /StructTreeRoot /K ${docEl} 0 R /ParentTree ${parentTree} 0 R >>`;
  objs[docEl - 1] =
    `<< /Type /StructElem /S /Document /P ${root} 0 R /K [${pEl} 0 R ${tableEl} 0 R] >>`;
  objs[parentTree - 1] = `<< /Nums [0 [${mcidRefs.map((e) => `${e} 0 R`).join(" ")}]] >>`;
  return buildPdf(objs, `<< /Title (${title}) >>`);
}
const cells = (tag: "TH" | "TD", ...texts: string[]) => texts.map((text) => ({ tag, text }));

interface GridCell {
  text: string;
  scope?: "Row" | "Column" | "Both";
  th?: boolean;
  rowSpan?: number;
  colSpan?: number;
  /** A one-cell table inside this cell: its text. */
  inner?: string;
  /** Leave /Pg off the cell, its row and its table: the file does not say. */
  noPage?: boolean;
}
interface GridTable {
  caption?: string;
  /** Each row: the page it is on (1-based) and its cells. */
  rows: Array<{ page: number; cells: GridCell[] }>;
}
const H = (text: string, scope?: GridCell["scope"], more: Partial<GridCell> = {}): GridCell => ({
  text,
  th: true,
  scope,
  ...more,
});
const D = (...texts: string[]): GridCell[] => texts.map((text) => ({ text }));

/** A tagged document of several tables over several pages, for traps about
 *  WHERE a cell is. `backwards` stores the tables' objects last-first: the reading order is the tree's, not the file's. */
function gridDoc(
  tables: GridTable[],
  title: string,
  opts: { backwards?: boolean; ruled?: boolean } = {},
): Buffer {
  const objs: string[] = [];
  const add = (body = ""): number => objs.push(body);
  const [catalog, pages, font, root, docEl, parentTree] = [
    add(),
    add(),
    add(FONT),
    add(),
    add(),
    add(),
  ];
  const pageCount = Math.max(...tables.flatMap((t) => t.rows.map((r) => r.page)));
  const pg = Array.from({ length: pageCount }, () => ({
    obj: add(),
    contents: add(),
    body: "",
    mcids: [] as number[],
    y: 740,
  }));
  const paint = (
    p: (typeof pg)[number],
    tag: string,
    x: number,
    text: string,
    el: number,
  ): number => {
    const mcid = p.mcids.length;
    p.body += `/${tag} << /MCID ${mcid} >> BDC\nBT /F1 10 Tf ${x} ${p.y} Td (${text}) Tj ET\nEMC\n`;
    p.mcids.push(el);
    return mcid;
  };
  const docKids: number[] = [];
  const intro = add();
  objs[intro - 1] =
    `<< /Type /StructElem /S /P /P ${docEl} 0 R /Pg ${pg[0]!.obj} 0 R /K ${paint(pg[0]!, "P", 72, BODY_LINES("The tables below")[0]!, intro)} >>`;
  pg[0]!.y -= 30;
  docKids.push(intro);
  // Painted in reading order; stored in either.
  const places = tables.map(() => 0);
  for (const k of opts.backwards ? tables.map((_, n) => tables.length - 1 - n) : tables.keys()) {
    places[k] = add();
  }
  tables.forEach((t, k) => {
    const tableEl = places[k]!;
    const kids: number[] = [];
    if (t.caption) {
      const p = pg[t.rows[0]!.page - 1]!;
      const el = add();
      objs[el - 1] =
        `<< /Type /StructElem /S /Caption /P ${tableEl} 0 R /Pg ${p.obj} 0 R /K ${paint(p, "Caption", 72, t.caption, el)} >>`;
      p.y -= 20;
      kids.push(el);
    }
    for (const row of t.rows) {
      const p = pg[row.page - 1]!;
      const tr = add();
      kids.push(tr);
      const els = row.cells.map((c, n) => {
        const el = add();
        const tag = c.th ? "TH" : "TD";
        const mcid = paint(p, tag, 72 + n * 120, c.text, el);
        const attrs = [
          c.scope ? `/Scope /${c.scope}` : "",
          c.rowSpan ? `/RowSpan ${c.rowSpan}` : "",
          c.colSpan ? `/ColSpan ${c.colSpan}` : "",
        ].join(" ");
        let k = `${mcid}`;
        if (c.inner) {
          const [it, ir, id] = [add(), add(), add()];
          p.y -= 12;
          const im = paint(p, "TD", 80 + n * 120, c.inner, id);
          objs[id - 1] = `<< /Type /StructElem /S /TD /P ${ir} 0 R /Pg ${p.obj} 0 R /K ${im} >>`;
          objs[ir - 1] = `<< /Type /StructElem /S /TR /P ${it} 0 R /K [${id} 0 R] >>`;
          objs[it - 1] = `<< /Type /StructElem /S /Table /P ${el} 0 R /K [${ir} 0 R] >>`;
          k = `[${mcid} ${it} 0 R]`;
        }
        objs[el - 1] =
          `<< /Type /StructElem /S /${tag} /P ${tr} 0 R ${c.noPage ? "" : `/Pg ${p.obj} 0 R`} /K ${k}` +
          `${attrs.trim() ? ` /A << /O /Table ${attrs} >>` : ""} >>`;
        return el;
      });
      objs[tr - 1] =
        `<< /Type /StructElem /S /TR /P ${tableEl} 0 R /K [${els.map((e) => `${e} 0 R`).join(" ")}] >>`;
      if (opts.ruled) p.body += RULES(66, 560, [p.y - 5, p.y + 13]);
      p.y -= 20;
    }
    objs[tableEl - 1] =
      `<< /Type /StructElem /S /Table /P ${docEl} 0 R /K [${kids.map((e) => `${e} 0 R`).join(" ")}] >>`;
    docKids.push(tableEl);
    for (const p of pg) p.y -= 20;
  });
  pg.forEach((p, n) => {
    objs[p.obj - 1] =
      `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${p.contents} 0 R /StructParents ${n} >>`;
    objs[p.contents - 1] = stream(p.body + RULES(66, 560, [p.y + 10, 760]));
  });
  objs[catalog - 1] =
    `<< /Type /Catalog /Pages ${pages} 0 R /StructTreeRoot ${root} 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>`;
  objs[pages - 1] =
    `<< /Type /Pages /Kids [${pg.map((p) => `${p.obj} 0 R`).join(" ")}] /Count ${pg.length} >>`;
  objs[root - 1] = `<< /Type /StructTreeRoot /K ${docEl} 0 R /ParentTree ${parentTree} 0 R >>`;
  objs[docEl - 1] =
    `<< /Type /StructElem /S /Document /P ${root} 0 R /K [${docKids.map((e) => `${e} 0 R`).join(" ")}] >>`;
  objs[parentTree - 1] =
    `<< /Nums [${pg.map((p, n) => `${n} [${p.mcids.map((e) => `${e} 0 R`).join(" ")}]`).join(" ")}] >>`;
  return buildPdf(objs, `<< /Title (${title}) >>`);
}

/** Four tables of invented data, one to a page; `missing` is the fourth
 *  table's row whose label has no Scope. Nothing in these traps comes from any
 *  real document: only the defect does. */
const gardenTables = (missing: boolean): GridTable[] =>
  ["Seed Packets", "Watering Cans", "Compost Bags", "Plant Labels"].map((name, k) => ({
    caption: `List ${"ABCD"[k]} ${name} on the Shelf`,
    rows: [
      ["Color", "Small", "Medium", "Large"],
      ["Blue", "11", "12", "13"],
      ["Green", "21", "22", "23"],
      ["Orange", "31", "32", "33"],
      ["Purple with white dots", "41", "42", "43"],
      ["Yellow", "51", "52", "53"],
    ].map((texts, r) => ({
      page: k + 1,
      cells: texts.map((text, c) =>
        r === 0
          ? H(text, "Column")
          : c === 0
            ? H(text, missing && k === 3 && r === 4 ? undefined : "Row")
            : { text },
      ),
    })),
  }));

/** A table over three pages: 12 rows to a page, each group's label spanning
 *  four rows, so a row's second header is in column 2 although it is the
 *  first cell of its row. `bare(row)` says which second headers lack Scope. */
const longTable = (bare: (row: number) => boolean): GridTable => ({
  caption: "List of Garden Beds",
  rows: Array.from({ length: 37 }, (_, r) => ({
    page: r === 0 ? 1 : Math.ceil(r / 12),
    cells:
      r === 0
        ? [H("Row of beds", "Column"), H("Bed", "Column"), H("Bulbs", "Column")]
        : [
            ...((r - 1) % 4 === 0 ? [H(`Beds ${(r + 3) / 4}`, "Row", { rowSpan: 4 })] : []),
            H(`Bed ${r}`, bare(r + 1) ? undefined : "Row"),
            ...D(`${r * 3}`),
          ],
  })),
});

/** The cells a report names, as the to-do list shows them. */
const placesOf = (r: AnalysisResult): string[] =>
  planOf(r)
    .flatMap((s) => s.where?.cells ?? [])
    .map((c) => `${c.place} | ${c.text} | ${c.action}`);

/** Does the verdict name `sc` against `category`? */
const namesCriterion = (r: AnalysisResult, sc: string, category: string): boolean =>
  r.conformance.failures.some((f) => f.sc === sc && f.category === category);

const SHOW_TITLE = "/ViewerPreferences << /DisplayDocTitle true >>";
const LINES = (lines: string[]): string =>
  lines.map((l, i) => `BT /F1 12 Tf 72 ${720 - i * 16} Td (${l}) Tj ET\n`).join("");
/** One tagged page of five titled sections (2027-01-01): the titles tagged as
 *  headings or as plain paragraphs, with leftovers nothing points to. */
function sectionedDoc(opts: {
  headings?: boolean;
  orphanHeadings?: boolean;
  /** Catalog entries of the record in use. */
  settings?: string;
  /** Entries of a second catalog the trailer does not name. */
  leftover?: string;
}): Buffer {
  const first = 8;
  const kids: string[] = [];
  const elems: string[] = [];
  let cs = "";
  let y = 740;
  const line = (tag: string, size: number, text: string): void => {
    const id = elems.length;
    cs += `/${tag} << /MCID ${id} >> BDC BT /F1 ${size} Tf 72 ${y} Td (${text}) Tj ET EMC\n`;
    y -= size + 10;
    kids.push(`${first + id} 0 R`);
    elems.push(`<< /Type /StructElem /S /${tag} /P 4 0 R /Pg 5 0 R /K ${id} >>`);
  };
  ["Members", "Trees", "Tools", "Harvest", "Next meeting"].forEach((title, i) => {
    line(opts.headings ? (i ? "H2" : "H1") : "P", 18, title);
    for (let n = 1; n <= 3; n++)
      line(
        "P",
        10,
        `Note ${n} about ${title.toLowerCase()}, as the committee agreed in the spring.`,
      );
  });
  const extra: string[] = [];
  const next = first + elems.length;
  if (opts.orphanHeadings) {
    const refs = [1, 2, 3, 4, 5].map((n) => `${next + n} 0 R`).join(" ");
    extra.push(`<< /Type /StructElem /S /Sect /K [${refs}] >>`);
    for (let n = 0; n < 5; n++)
      extra.push(`<< /Type /StructElem /S /H${n ? 2 : 1} /P ${next} 0 R /Pg 5 0 R /K [] >>`);
  }
  if (opts.leftover) extra.push(`<< /Type /Catalog /Pages 2 0 R ${opts.leftover} >>`);
  return buildPdf(
    [
      `<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 3 0 R /MarkInfo << /Marked true >> ${opts.settings ?? `/Lang (en-US) ${SHOW_TITLE}`} >>`,
      "<< /Type /Pages /Kids [5 0 R] /Count 1 >>",
      `<< /Type /StructTreeRoot /K 4 0 R /ParentTree << /Nums [0 [${kids.join(" ")}]] >> >>`,
      `<< /Type /StructElem /S /Document /P 3 0 R /K [${kids.join(" ")}] >>`,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Tabs /S /StructParents 0 /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>",
      stream(cs),
      FONT,
      ...elems,
      ...extra,
    ],
    "<< /Title (Orchard Committee Report) >>",
  );
}

interface Sample {
  file: string;
  truth: string;
  build: () => Buffer;
  /** Assert the designed truth; return null on pass, a message on failure.
   *  There is no "observe only" result (removed 2026-12-04): a check that
   *  cannot fail proves nothing, and nine of them had been counted as traps. */
  check: (r: AnalysisResult) => string | null;
  /** For a document the checker must REFUSE rather than grade (2026-12-04):
   *  given what it threw, null on pass or a message. When present, an
   *  analysis that completes is the failure, and `check` is never called. */
  refused?: (e: { code?: string; message: string }) => string | null;
}

/** The refusal an empty document must get: the DOCUMENT_EMPTY code, and a
 *  message that says what is missing in the document's own terms. */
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
const allFindings = (r: AnalysisResult) => r.categories.flatMap((c) => c.findings).join("\n");
/** The to-do list the report builds from an audit, exactly as the page does. */
const planOf = (r: AnalysisResult) =>
  buildActionPlan(
    r.categories,
    "pdf",
    (r as unknown as { pdfMetadata?: { creator?: string | null } }).pdfMetadata?.creator,
    (r as unknown as { conformance?: { status?: unknown; failures?: unknown } }).conformance,
  );

/** The table-header parity truth, the PDF side (2026-10-05): a lone data
 *  table with no <TH> must score exactly UNHEADERED_DATA_TABLE_SCORE — the
 *  value the Office batteries also assert on their unheadered-table traps —
 *  so a change to this rubric that breaks the four-format agreement fails
 *  here, end to end, not only in tableHeaderParity.test.ts. */
const unheaderedTableParity = (
  r: AnalysisResult,
  opts: { wholeDocument: boolean },
): string | null => {
  const c = cat("table_markup")(r);
  if (!c || c.score === null) return "table_markup was not assessed at all";
  if (c.score !== UNHEADERED_DATA_TABLE_SCORE)
    return `a TH-less data table scored ${c.score}, not the ${UNHEADERED_DATA_TABLE_SCORE} every format must give it`;
  if (c.severity !== "Moderate") return `table_markup severity ${c.severity}, not Moderate`;
  if (opts.wholeDocument && (r.overallScore !== 79 || r.grade !== "C"))
    return `an otherwise-clean file graded ${r.overallScore}/${r.grade}, not the Moderate ceiling 79/C`;
  return null;
};

/** Does `category` carry a finding with this code? Codes, not wording: a copy
 *  edit must never be what makes a trap pass or fail (2026-12-04). */
const hasCode = (r: AnalysisResult, category: string, code: string): boolean =>
  (cat(category)(r)?.findingDetails ?? []).some((d) => d.code === code);

/** What the well-built page of synthetic-01 must score once it has no tags a
 *  reader can reach: exactly what the same page scores with the tag objects
 *  deleted (qpdf drops them on any rewrite — resave-invariance holds the two
 *  to the same answer). */
const notTaggedVerdict = (r: AnalysisResult): string | null => {
  const t = cat("text_extractability")(r);
  const ro = cat("reading_order")(r);
  const alt = cat("alt_text")(r);
  if (t?.score !== 50) return `text_extractability ${t?.score}, not 50`;
  if (ro?.score !== 0) return `reading_order ${ro?.score}, not 0`;
  if (alt?.score === 100) return "a figure tag no reader can reach was credited with its alt text";
  if (hasCode(r, "heading_structure", "pdf.heading_structure.headings_found"))
    return "a heading tag no reader can reach was counted";
  return r.overallScore === 65 && r.grade === "D"
    ? null
    : `graded ${r.overallScore}/${r.grade}, not 65/D`;
};

/** The well-built document of synthetic-01 (a heading, a paragraph, a
 *  described figure). `catalogNamesTree: false` leaves the whole tag tree in
 *  the file and takes only the catalog's pointer to it away. */
function wellBuiltDoc(opts: {
  catalogNamesTree: boolean;
  title?: string;
  lang?: string;
  /** Leave /Lang off the catalog and declare it on <Document> instead. */
  documentElementLang?: string;
}): Buffer {
  const content =
    `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Introduction) Tj ET\nEMC\n` +
    `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("This report")}) Tj ET\nEMC\n` +
    `/Figure << /MCID 2 >> BDC\nq 80 0 0 80 72 560 cm /Im1 Do Q\nEMC\n`;
  return buildPdf(
    [
      `<< /Type /Catalog /Pages 2 0 R${opts.catalogNamesTree ? " /StructTreeRoot 5 0 R" : ""} /MarkInfo << /Marked true >>${opts.documentElementLang ? "" : ` /Lang (${opts.lang ?? "en-US"})`} /ViewerPreferences << /DisplayDocTitle true >> >>`,
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R >> >> /Contents 4 0 R /StructParents 0 /Tabs /S >>",
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
      `<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 12 0 R]${opts.documentElementLang ? ` /Lang (${opts.documentElementLang})` : ""} >>`,
      "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
      `<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>`,
      "<< /Nums [0 [7 0 R 8 0 R 12 0 R]] >>",
      FONT,
      GRAY_IMG(11),
      "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (A gray square used for testing.) >>",
    ],
    `<< /Title (${opts.title ?? "A Well-Built Test Document"}) >>`,
  );
}

/** Save a document again the way an editing tool does: the first file stays
 *  byte for byte, and the replaced objects, a second cross-reference section
 *  and a second trailer (with /Prev) are appended after it. */
function incrementalUpdate(base: Buffer, replaced: Record<number, string>): Buffer {
  const text = base.toString("latin1");
  const prev = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)![1]);
  const trailer = /trailer\n<< (.*) >>\nstartxref/.exec(text)![1]!;
  let out = text;
  const sections: string[] = [];
  for (const [num, body] of Object.entries(replaced)) {
    const offset = Buffer.byteLength(out, "latin1");
    out += `${num} 0 obj\n${body}\nendobj\n`;
    sections.push(`${num} 1\n${String(offset).padStart(10, "0")} 00000 n \n`);
  }
  const xrefPos = Buffer.byteLength(out, "latin1");
  out += `xref\n${sections.join("")}trailer\n<< ${trailer} /Prev ${prev} >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/** A one-page report: a tagged heading over ten lines of body text.
 *  `bodyIsArtifact` wraps the body in one /Artifact run (hidden from a screen
 *  reader); otherwise the body is a tagged paragraph and only a running
 *  header and a page number are artifacts. */
function artifactBodyDoc(opts: { bodyIsArtifact: boolean }): Buffer {
  const lines = Array.from(
    { length: 10 },
    (_, i) =>
      `Line ${i + 1} of the orchard report says how many crates of pears were packed that week.`,
  );
  const body = `BT /F1 11 Tf 72 690 Td 14 TL\n${lines.map((l) => `(${l}) Tj T*`).join("\n")}\nET\n`;
  const furniture =
    `/Artifact BMC\nBT /F1 9 Tf 72 760 Td (Orchard Report for the Spring Season, Packing Shed Notes and Weekly Crate Counts) Tj ET\nEMC\n` +
    `/Artifact BMC\nBT /F1 9 Tf 290 30 Td (Page 1 of 1, printed for the packing shed notice board) Tj ET\nEMC\n`;
  const content =
    `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Pears Packed This Season) Tj ET\nEMC\n` +
    (opts.bodyIsArtifact
      ? `/Artifact BMC\n${body}EMC\n`
      : `/P << /MCID 1 >> BDC\n${body}EMC\n${furniture}`);
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 /Tabs /S >>",
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
      `<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R${opts.bodyIsArtifact ? "" : " 8 0 R"}] >>`,
      "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
      opts.bodyIsArtifact
        ? "<< /Comment (not used) >>"
        : "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
      `<< /Nums [0 [7 0 R${opts.bodyIsArtifact ? "" : " 8 0 R"}]] >>`,
      FONT,
    ],
    "<< /Title (Pears Packed This Season) >>",
  );
}

/** A one-page report in twenty tagged paragraphs. `tags`: how many of the
 *  paragraphs the tag tree still refers to; "none" empties the tree. The page
 *  itself is the same in every case, each paragraph with its mark. */
function deletedTagsDoc(tags: number | "none"): Buffer {
  const COUNT = 20;
  const content =
    `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 740 Td (Beehives by the River) Tj ET\nEMC\n` +
    Array.from(
      { length: COUNT },
      (_, i) =>
        `/P << /MCID ${i + 1} >> BDC\nBT /F1 10 Tf 72 ${710 - i * 32} Td (Hive ${i + 1} stands by the river path and gave more honey this summer than the last one.) Tj ET\nEMC\n`,
    ).join("");
  const kept = tags === "none" ? 0 : tags;
  const first = 8; // the first paragraph's object number
  const refs = Array.from({ length: kept }, (_, i) => `${first + i} 0 R`).join(" ");
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${first + kept} 0 R >> >> /Contents 4 0 R /StructParents 0 /Tabs /S >>`,
      stream(content),
      tags === "none" ? "<< /Type /StructTreeRoot >>" : "<< /Type /StructTreeRoot /K 6 0 R >>",
      `<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R ${refs}] >>`,
      "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
      ...Array.from(
        { length: kept },
        (_, i) => `<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K ${i + 1} >>`,
      ),
      FONT,
    ],
    "<< /Title (Beehives by the River) >>",
  );
}
/** A report of three tagged pages. `second`: whether its second page, a long
 *  list, is tagged or marked as decoration. `picturePage`: the third page is a
 *  described picture, and its only text is the notice every page carries. */
function hiddenPageDoc(second: "decoration" | "tagged"): Buffer {
  const NOTICE =
    "BT /F1 8 Tf 72 40 Td (This report was made by the orchard club for its members. Copies may be given to anyone who asks at the packing shed.) Tj 0 -10 Td (The club keeps no list of readers. Send corrections to the shed before the end of the season, and please keep the pages dry.) Tj 0 -10 Td (Printed on paper from the shed's own supply.) Tj ET\n";
  const notice = `/Artifact BMC\n${NOTICE.replace("shed's", "shed")}EMC\n`;
  const rows = Array.from(
    { length: 10 },
    (_, i) => `(Tree ${i + 1} in the lower field was pruned, tied and given a new label.) Tj T*`,
  ).join("\n");
  const story = Array.from(
    { length: 30 },
    (_, i) =>
      `(In week ${i + 1} the club walked the lower field and wrote down what it found.) Tj T*`,
  ).join("\n");
  const list = `BT /F1 11 Tf 72 720 Td 18 TL\n${rows}\nET\n`;
  const pages = [
    `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 740 Td (Trees in the Lower Field) Tj ET\nEMC\n/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td 18 TL\n${story}\nET\nEMC\n${notice}`,
    second === "tagged"
      ? `/P << /MCID 0 >> BDC\n${list}EMC\n${notice}`
      : `/Artifact BMC\n${list}EMC\n${notice}`,
    `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (Map) Tj ET\nEMC\n${notice}`,
  ];
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 9 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>",
      ...pages.flatMap((content, i) => [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 15 0 R >> >> /Contents ${4 + i * 2} 0 R /StructParents ${i} /Tabs /S >>`,
        stream(content),
      ]),
      "<< /Type /StructTreeRoot /K 10 0 R >>",
      `<< /Type /StructElem /S /Document /P 9 0 R /K [11 0 R 12 0 R${second === "tagged" ? " 13 0 R" : ""} 14 0 R] >>`,
      "<< /Type /StructElem /S /H1 /P 10 0 R /Pg 3 0 R /K 0 >>",
      "<< /Type /StructElem /S /P /P 10 0 R /Pg 3 0 R /K 1 >>",
      second === "tagged"
        ? "<< /Type /StructElem /S /P /P 10 0 R /Pg 5 0 R /K 0 >>"
        : "<< /Comment (not used) >>",
      "<< /Type /StructElem /S /P /P 10 0 R /Pg 7 0 R /K 0 >>",
      FONT,
    ],
    "<< /Title (Trees in the Lower Field) >>",
  );
}

/** A notice in Russian about a village library, invented for this test. */
const RUSSIAN_NOTICE = [
  "Библиотека открыта для всех жителей",
  "Библиотека работает каждый день, кроме воскресенья, с девяти утра до шести вечера.",
  "Книги можно брать домой на три недели, а журналы только читать в зале.",
  "Для детей в субботу утром проходят громкие чтения, приходить можно без записи.",
  "Если вы не можете прийти сами, позвоните нам, и мы привезем книги к вам домой.",
  "Вход со стороны сада, там есть пандус и широкая дверь, а лифт поднимает на второй этаж.",
];
/** One tagged page of lines in letters outside the Latin alphabet, declared
 *  en-US. The font maps each code to its letter by name and by ToUnicode, as
 *  an exporter does. `mark`: a language on every passage, written inside the
 *  page the way Word writes it. */
function otherAlphabetDoc(lines: string[], title: string, mark?: string): Buffer {
  const letters = [...new Set(lines.join(""))].filter((c) => c.charCodeAt(0) > 126);
  if (letters.length > 120) throw new Error("too many different letters for one simple font");
  const code = new Map(letters.map((c, i) => [c, 128 + i]));
  const hex = (n: number, width: number) => n.toString(16).toUpperCase().padStart(width, "0");
  const encoded = (text: string) =>
    [...text].map((c) => hex(code.get(c) ?? c.charCodeAt(0), 2)).join("");
  const uni = (c: string) => hex(c.charCodeAt(0), 4);
  const cmap = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /Test def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n1 beginbfrange\n<20> <7E> <0020>\nendbfrange\n${Array.from(
    { length: Math.ceil(letters.length / 100) },
    (_, k) => letters.slice(k * 100, k * 100 + 100),
  )
    .map(
      (part) =>
        `${part.length} beginbfchar\n${part.map((c) => `<${hex(code.get(c)!, 2)}> <${uni(c)}>`).join("\n")}\nendbfchar`,
    )
    .join("\n")}\nendcmap\nend\nend\n`;
  const lang = mark ? ` /Lang (${mark})` : "";
  const content = lines
    .map(
      (line, i) =>
        `/${i === 0 ? "H1" : "P"} << /MCID ${i}${lang} >> BDC\nBT /F1 ${i === 0 ? 18 : 10} Tf 72 ${740 - i * 30} Td <${encoded(line)}> Tj ET\nEMC\n`,
    )
    .join("");
  const first = 7;
  const font = first + lines.length;
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents 4 0 R /StructParents 0 /Tabs /S >>`,
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R >>",
      `<< /Type /StructElem /S /Document /P 5 0 R /K [${lines.map((_, i) => `${first + i} 0 R`).join(" ")}] >>`,
      ...lines.map(
        (_, i) => `<< /Type /StructElem /S /${i === 0 ? "H1" : "P"} /P 6 0 R /Pg 3 0 R /K ${i} >>`,
      ),
      `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 ${letters.map((c) => `/uni${uni(c)}`).join(" ")}] >> /ToUnicode ${font + 1} 0 R >>`,
      stream(cmap),
    ],
    `<< /Title (${title}) >>`,
  );
}
/** The same shape of notice in English, whose font names its letters wrongly:
 *  every word comes out as rare Chinese characters. */
const BROKEN_MAP_NOTICE = (() => {
  const lines = [
    "the library is open to everyone",
    "come in by the garden door and ask at the desk for a card and a map",
    "books may be kept for three weeks and papers are read in the hall",
    "on saturday mornings there are readings for children and no booking is needed",
    "if you cannot come to us then call and we will bring the books to your door",
  ];
  return lines.map((l) =>
    [...l].map((c) => (c === " " ? c : String.fromCharCode(0x9a00 + c.charCodeAt(0) * 7))).join(""),
  );
})();
const OTHER_ALPHABET = "pdf.title_language.language_other_alphabet";
const lostTags: Sample["check"] = (r) => {
  const t = cat("text_extractability")(r);
  if (!hasCode(r, "text_extractability", "pdf.text_extractability.text_outside_tree"))
    return "text that no tag leads to was not reported";
  if (t?.severity !== "Critical")
    return `text_extractability ${t?.score}/${t?.severity}, not Critical`;
  const step = planOf(r).some((s) => s.title === "Give the text its missing tags back");
  if (!step) return "the to-do list does not say to give the text its tags back";
  return namesCriterion(r, "1.3.1", "text_extractability") ? null : "1.3.1 was not named";
};

/** One picture on a `pictureDoc` page: which stored image it paints (or an
 *  inline image written straight into the page), where and how large it is
 *  drawn, and how it is marked — inside a <Figure> (with or without a
 *  description), as decoration, or not marked at all. */
interface PaintedPicture {
  image:
    "photo" | "shadow" | "banner" | "logo48" | "icon40" | "rule" | "pixel" | "stencil" | "inline";
  /** Drawn width, height, then the lower-left corner, in points. */
  at: [number, number, number, number];
  mark: "figure" | "artifact" | "none";
  alt?: string;
}
const PICTURE_IMAGES: Record<Exclude<PaintedPicture["image"], "inline">, string> = {
  photo: GRAY_IMG(0),
  shadow: SHADOW_IMG,
  // 600 x 45: a letterhead banner — wide, and under 50 pixels tall.
  banner: `<< /Type /XObject /Subtype /Image /Width 600 /Height 45 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 27000 >>\nstream\n${"b".repeat(27000)}\nendstream`,
  // 48 x 48: a logo saved small.
  logo48: `<< /Type /XObject /Subtype /Image /Width 48 /Height 48 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 2304 >>\nstream\n${"l".repeat(2304)}\nendstream`,
  icon40: SMALL_ICON_IMG,
  // 600 x 4: a ruled line saved as an image.
  rule: `<< /Type /XObject /Subtype /Image /Width 600 /Height 4 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 2400 >>\nstream\n${"r".repeat(2400)}\nendstream`,
  // 1 x 1: a single pixel, stretched to fill a panel with one colour.
  pixel: `<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1 >>\nstream\np\nendstream`,
  // 800 x 600, one bit per pixel, painted in the current colour (an image
  // mask): how line art and scanned drawings are often stored.
  stencil: `<< /Type /XObject /Subtype /Image /Width 800 /Height 600 /ImageMask true /BitsPerComponent 1 /Length 60000 >>\nstream\n${"U".repeat(60000)}\nendstream`,
};

/** A one-page tagged document: a paragraph, then the given pictures. */
function pictureDoc(pictures: PaintedPicture[], title: string): Buffer {
  const names = [...new Set(pictures.map((p) => p.image))].filter(
    (n): n is Exclude<PaintedPicture["image"], "inline"> => n !== "inline",
  );
  const FIRST_IMAGE = 10;
  const imageObj = (n: string) => FIRST_IMAGE + names.indexOf(n as (typeof names)[number]);
  const firstFigure = FIRST_IMAGE + names.length;
  let content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n`;
  const figures: string[] = [];
  let mcid = 1;
  for (const p of pictures) {
    const [w, h, x, y] = p.at;
    const paint =
      p.image === "inline"
        ? `q ${w} 0 0 ${h} ${x} ${y} cm\nBI /W 100 /H 80 /CS /G /BPC 8 ID ${"i".repeat(8000)}\nEI Q\n`
        : `q ${w} 0 0 ${h} ${x} ${y} cm /${p.image} Do Q\n`;
    if (p.mark === "figure") {
      content += `/Figure << /MCID ${mcid} >> BDC\n${paint}EMC\n`;
      figures.push(
        `<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K ${mcid}${p.alt ? ` /Alt (${p.alt})` : ""} >>`,
      );
      mcid++;
    } else if (p.mark === "artifact") {
      content += `/Artifact BMC\n${paint}EMC\n`;
    } else {
      content += paint;
    }
  }
  const figureRefs = figures.map((_, i) => `${firstFigure + i} 0 R`);
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> /XObject << ${names.map((n) => `/${n} ${imageObj(n)} 0 R`).join(" ")} >> >> /Contents 4 0 R /StructParents 0 >>`,
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
      `<< /Type /StructElem /S /Document /P 5 0 R /K [${["7 0 R", ...figureRefs].join(" ")}] >>`,
      "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
      `<< /Nums [0 [${["7 0 R", ...figureRefs].join(" ")}]] >>`,
      FONT,
      ...names.map((n) => PICTURE_IMAGES[n]),
      ...figures,
    ],
    `<< /Title (${title}) >>`,
  );
}
const DESCRIBED_PHOTO: PaintedPicture = {
  image: "photo",
  at: [120, 120, 72, 520],
  mark: "figure",
  alt: "A gray square on a white page.",
};
/** The alt-text truth for a page of pictures: the score, how many pictures
 *  outside the tags are placed, and (when any is) that 1.1.1 is named. */
const pictureCensus =
  (want: { score: number; untagged: number }) =>
  (r: AnalysisResult): string | null => {
    const c = cat("alt_text")(r);
    if (!c || c.score !== want.score) return `alt_text ${c?.score}, not ${want.score}`;
    const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
    const untagged = where.filter((d) => d.image?.kind === "untagged").length;
    if (untagged !== want.untagged)
      return `${untagged} picture(s) outside the tags placed, not ${want.untagged}: ${JSON.stringify(where.map((d) => d.image))}`;
    if (want.untagged > 0 && !namesCriterion(r, "1.1.1", "alt_text")) return "1.1.1 was not named";
    return null;
  };

/** A page-sized picture (612 x 792 pixels), one object shared by every page
 *  that paints it. */
const PAGE_IMAGE = `<< /Type /XObject /Subtype /Image /Width 612 /Height 792 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ${612 * 792} >>\nstream\n${"s".repeat(612 * 792)}\nendstream`;

/** A tagged document, one entry per page: "picture" is a page wholly covered
 *  by one image inside a described <Figure>, with a short real footer line
 *  under it; "text" is a page of two real paragraphs. */
function pageImagesDoc(pages: Array<"picture" | "text">, altFor: (page: number) => string): Buffer {
  const pageObj = (k: number) => 8 + 4 * k;
  const first = (k: number) => 10 + 4 * k;
  const objs: string[] = [
    "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
    `<< /Type /Pages /Kids [${pages.map((_, k) => `${pageObj(k)} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    FONT,
    PAGE_IMAGE,
    "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
    `<< /Type /StructElem /S /Document /P 5 0 R /K [${pages.map((_, k) => `${first(k)} 0 R ${first(k) + 1} 0 R`).join(" ")}] >>`,
    `<< /Nums [${pages.map((_, k) => `${k} [${first(k)} 0 R ${first(k) + 1} 0 R]`).join(" ")}] >>`,
  ];
  pages.forEach((kind, k) => {
    const content =
      kind === "picture"
        ? `/Figure << /MCID 0 >> BDC\nq 612 0 0 792 0 0 cm /Im1 Do Q\nEMC\n` +
          `/P << /MCID 1 >> BDC\nBT /F1 9 Tf 280 24 Td (Page ${k + 1}) Tj ET\nEMC\n`
        : `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG(`Page ${k + 1} opens`)}) Tj ET\nEMC\n` +
          `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG(`Page ${k + 1} goes on`)}) Tj ET\nEMC\n`;
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> /XObject << /Im1 4 0 R >> >> /Contents ${pageObj(k) + 1} 0 R /StructParents ${k} >>`,
      stream(content),
      kind === "picture"
        ? `<< /Type /StructElem /S /Figure /P 6 0 R /Pg ${pageObj(k)} 0 R /K 0 /Alt (${altFor(k + 1)}) >>`
        : `<< /Type /StructElem /S /P /P 6 0 R /Pg ${pageObj(k)} 0 R /K 0 >>`,
      `<< /Type /StructElem /S /P /P 6 0 R /Pg ${pageObj(k)} 0 R /K 1 >>`,
    );
  });
  return buildPdf(objs, "<< /Title (Minutes of the Allotment Society) >>");
}

/** A page with one photograph tagged as a <Figure> INSIDE another <Figure>
 *  (how some exporters write a picture with its frame, or a grouped
 *  illustration). `outerAlt` is the description on the OUTER figure; the
 *  inner one never has its own. */
function nestedFigureDoc(outerAlt: string | undefined): Buffer {
  const content =
    `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
    `/Figure << /MCID 1 >> BDC\nq 120 0 0 120 72 520 cm /Im1 Do Q\nEMC\n`;
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
      "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
      "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
      `<< /Type /StructElem /S /Figure /P 6 0 R /K 12 0 R${outerAlt ? ` /Alt (${outerAlt})` : ""} >>`,
      "<< /Nums [0 [7 0 R 12 0 R]] >>",
      FONT,
      GRAY_IMG(11),
      "<< /Type /StructElem /S /Figure /P 8 0 R /Pg 3 0 R /K 1 >>",
    ],
    "<< /Title (Garden Report) >>",
  );
}

/** A tagged, titled one-page document whose only content is a bar chart
 *  drawn with four filled rectangles — no text and no stored image.
 *  `described` puts the drawing inside a <Figure> with a description. */
function drawingOnlyDoc(opts: { described: boolean }): Buffer {
  const bars =
    "0.2 0.4 0.7 rg\n100 300 60 120 re f\n180 300 60 200 re f\n260 300 60 80 re f\n340 300 60 260 re f\n";
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 4 0 R /StructParents 0 >>",
      stream(opts.described ? `/Figure << /MCID 0 >> BDC\n${bars}EMC\n` : bars),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
      `<< /Type /StructElem /S /Document /P 5 0 R /K [${opts.described ? "8 0 R" : ""}] >>`,
      `<< /Nums [0 [${opts.described ? "8 0 R" : ""}]] >>`,
      opts.described
        ? "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 0 /Alt (Bar chart of crates packed by four orchards; the fourth orchard packed the most.) >>"
        : "<< /Comment (not used) >>",
    ],
    "<< /Title (Crates Packed by Orchard) >>",
  );
}

/** A tagged form whose two fields are both claimed by the tags (as in
 *  synthetic-17), with the given tooltips (/TU) — undefined leaves one out. */
function labelledFormDoc(tooltips: [string | undefined, string | undefined]): Buffer {
  const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Booking form")}) Tj ET\nEMC\n`;
  const tu = (t: string | undefined) => (t === undefined ? "" : ` /TU (${t})`);
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /AcroForm << /Fields [8 0 R 9 0 R] >> /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 13 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [8 0 R 9 0 R] /Tabs /S >>",
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
      "<< /Type /StructElem /S /Document /P 5 0 R /K [12 0 R 10 0 R 11 0 R] >>",
      "<< /Nums [0 [12 0 R] 1 10 0 R 2 11 0 R] >>",
      `<< /Type /Annot /Subtype /Widget /FT /Tx /T (Text1)${tu(tooltips[0])} /Rect [72 600 300 620] /F 4 /P 3 0 R /StructParent 1 >>`,
      `<< /Type /Annot /Subtype /Widget /FT /Tx /T (Text2)${tu(tooltips[1])} /Rect [72 560 300 580] /F 4 /P 3 0 R /StructParent 2 >>`,
      "<< /Type /StructElem /S /Form /P 6 0 R /Pg 3 0 R /K << /Type /OBJR /Obj 8 0 R >> >>",
      "<< /Type /StructElem /S /Form /P 6 0 R /Pg 3 0 R /K << /Type /OBJR /Obj 9 0 R >> >>",
      "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
      FONT,
    ],
    "<< /Title (Allotment Booking Form) >>",
  );
}
/** One small described-or-not photograph per alt text, down the page. */
const altTextDoc = (alts: string[], title: string): Buffer =>
  pictureDoc(
    alts.map((alt, k) => ({
      image: "photo" as const,
      at: [60, 60, 72 + (k % 6) * 80, 600 - Math.floor(k / 6) * 90] as [
        number,
        number,
        number,
        number,
      ],
      mark: "figure" as const,
      alt,
    })),
    title,
  );

/** A tagged one-page document of `tagged + untagged` lines of text, each 80
 *  characters: the first `tagged` lines inside one tagged paragraph, the rest
 *  painted outside every tag and not marked as decoration. */
function partlyTaggedDoc(tagged: number, untagged: number): Buffer {
  const line = (k: number) =>
    `Line ${String(k + 1).padStart(2, "0")} of the allotment minutes records one more item of ordinary business.`.slice(
      0,
      80,
    );
  const at = (k: number) => 740 - k * 14;
  let content = `/P << /MCID 0 >> BDC\n`;
  for (let k = 0; k < tagged; k++) content += `BT /F1 10 Tf 72 ${at(k)} Td (${line(k)}) Tj ET\n`;
  content += `EMC\n`;
  for (let k = tagged; k < tagged + untagged; k++)
    content += `BT /F1 10 Tf 72 ${at(k)} Td (${line(k)}) Tj ET\n`;
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
      stream(content),
      "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
      "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R] >>",
      "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
      "<< /Nums [0 [7 0 R]] >>",
      FONT,
    ],
    "<< /Title (Minutes of the Allotment Society) >>",
  );
}

/** `good` tables with a header row, then `bad` ones without, six to a page. */
function mixedTablesDoc(good: number, bad: number): Buffer {
  const tables = Array.from({ length: good + bad }, (_, i): GridTable => {
    const page = 1 + Math.floor(i / 6);
    const first = i < good ? [H("Plot", "Column"), H("Fee", "Column")] : D("Plot", "Fee");
    return {
      rows: [
        { page, cells: first },
        { page, cells: D("North", "20") },
        { page, cells: D("South", "25") },
      ],
    };
  });
  return gridDoc(tables, "Allotment Fees by Site", { ruled: true });
}

const SAMPLES: Sample[] = [
  {
    file: "synthetic-01-well-built.pdf",
    truth: "A correctly built document must not be accused of any Critical or Moderate problem.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Introduction) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("This report")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 80 0 0 80 72 560 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R >> >> /Contents 4 0 R /StructParents 0 /Tabs /S >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          `<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>`,
          "<< /Nums [0 [7 0 R 8 0 R 12 0 R]] >>",
          FONT,
          GRAY_IMG(11),
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (A gray square used for testing.) >>",
        ],
        "<< /Title (A Well-Built Test Document) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `accused of ${bad.map((c) => `${c.id}(${c.severity})`).join(", ")}`;
      if (r.overallScore < 89) return `score ${r.overallScore} < 89`;
      return null;
    },
  },
  {
    file: "synthetic-02-scanned-lie.pdf",
    truth:
      "An untagged, image-only document scores 0 no matter how good its metadata looks — a title and a language cannot buy back unreadable pages. (First cut of this sample carried a structure tree and learned the checker's actual definition: a TAGGED image-only document is not a raw scan, because its text may legitimately live in /Alt — it scores as a tagged document missing alt instead.)",
    build: () => {
      const content = `q 612 0 0 792 0 0 cm /Im1 Do Q\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>",
          GRAY_IMG(4),
          stream(content),
        ],
        "<< /Title (Pretending To Be Accessible) >>",
      );
    },
    check: (r) =>
      r.overallScore === 0 && r.grade === "F"
        ? null
        : `scored ${r.overallScore}/${r.grade} — the scanned floor did not hold`,
  },
  {
    file: "synthetic-03-hollow-alt.pdf",
    truth:
      "Alt text that is empty or whitespace-only is not alt text. Two of the three figures here have hollow /Alt; only one is real.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 40 0 0 40 72 600 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 40 0 0 40 172 600 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 3 >> BDC\nq 40 0 0 40 272 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 11 0 R >> /XObject << /Im1 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 10 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [13 0 R 7 0 R 8 0 R 9 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt () >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (   ) >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 3 /Alt (A real description of a square.) >>",
          "<< /Nums [0 [13 0 R 7 0 R 8 0 R 9 0 R]] >>",
          FONT,
          GRAY_IMG(12),
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Hollow Alt Text) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      const m = text.match(/(\d+) of (\d+) image\(s\) have alternative text/);
      if (!m) return "no image census line found";
      if (m[1] === "1" && m[2] === "3") return null;
      return `census says ${m[0]} — hollow /Alt counted as real alt text`;
    },
  },
  {
    file: "synthetic-04-gibberish-lang.pdf",
    truth:
      "A /Lang of 'zx!!9' is not a declared language — the checker must not give language credit for garbage.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Language test")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (zx!!9) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (Gibberish Language Tag) >>",
      );
    },
    check: (r) => {
      const c = cat("title_language")(r)!;
      if (c.score === 100) return `title_language scored 100 with /Lang (zx!!9)`;
      return null;
    },
  },
  {
    file: "synthetic-05-tag-cycle.pdf",
    truth:
      "A structure tree containing a CYCLE (a section whose kids include itself) must not hang, crash, or double-count.",
    build: () => {
      const content = `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Only Heading) Tj ET\nEMC\n/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Cycle test")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          // 6 → [7(H1), 8(P), 6(ITSELF)] — the cycle.
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 6 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
        ],
        "<< /Title (Structure Cycle) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      const m = text.match(/Found (\d+) heading tags?/i) ?? text.match(/(\d+) heading tag/);
      if (m && Number(m[1]) > 1) return `cycle double-counted headings: ${m[0]}`;
      return null; // completing at all is the main truth; timeout would have thrown
    },
  },
  {
    file: "synthetic-06-sixty-deep.pdf",
    truth: "Sixty levels of nested containers must parse without a crash or a truncated analysis.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Deep nesting")}) Tj ET\nEMC\n`;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 68 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 67 0 R >>",
      ];
      // Objects 6..65: a 60-deep chain of Divs. 66 is the P leaf.
      for (let i = 6; i <= 65; i++) {
        const parent = i === 6 ? 5 : i - 1;
        const kid = i === 65 ? 66 : i + 1;
        objs.push(`<< /Type /StructElem /S /Div /P ${parent} 0 R /K ${kid} 0 R >>`);
      }
      objs.push("<< /Type /StructElem /S /P /P 65 0 R /Pg 3 0 R /K 0 >>");
      objs.push("<< /Nums [0 [66 0 R]] >>");
      objs.push(FONT);
      return buildPdf(objs, "<< /Title (Sixty Levels Deep) >>");
    },
    check: (r) => (r.overallScore >= 0 && r.overallScore <= 100 ? null : "no sane score"),
  },
  {
    file: "synthetic-07-paragraphs-as-headings.pdf",
    truth:
      "Six of seven H1 tags wrap entire paragraphs — level order perfect, content wrong. Since the legal-only sweep (2026-08-29) content QUALITY is a judgment no automated check can confirm (and pdf.js has misread heading text before — v1.110.0), so it must be reported as an advisory and never scored: the outline census still names every suspect heading, the grade stays 100/A.",
    build: () => {
      // Painted line by line, as every real exporter does — a paragraph as
      // ONE 371-char Tj is wider than the page and pdf.js hands back only
      // ~112 chars of it, which is a fixture artifact, not a document shape.
      const para = (n: number) => LONG(`Heading lie number ${n}`) + " " + LONG("It continues");
      const paintLines = (text: string, y: number) => {
        const words = text.split(" ");
        const lines: string[] = [];
        for (let w = 0; w < words.length; w += 10) lines.push(words.slice(w, w + 10).join(" "));
        return lines
          .map((line, li) => `BT /F1 11 Tf 72 ${y - li * 13} Td (${line}) Tj ET`)
          .join("\n");
      };
      let content = `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 740 Td (Real Title) Tj ET\nEMC\n`;
      for (let i = 1; i <= 6; i++) {
        content += `/H1 << /MCID ${i} >> BDC\n${paintLines(para(i), 740 - i * 60)}\nEMC\n`;
      }
      content += `/P << /MCID 7 >> BDC\nBT /F1 11 Tf 72 500 Td (${LONG("One honest paragraph")}) Tj ET\nEMC\n`;
      const kids = ["7 0 R", "8 0 R", "9 0 R", "10 0 R", "11 0 R", "12 0 R", "13 0 R", "14 0 R"];
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 16 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 15 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${kids.join(" ")}] >>`,
      ];
      for (let i = 0; i <= 6; i++)
        objs.push(`<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K ${i} >>`);
      objs.push("<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 7 >>");
      objs.push(`<< /Nums [0 [${kids.join(" ")}]] >>`);
      objs.push(FONT);
      return buildPdf(objs, "<< /Title (Paragraphs Wearing Heading Tags) >>");
    },
    check: (r) => {
      const text = allFindings(r);
      if (
        !/Advisory — not scored:.*(do not read as headings|may not read as headings)/is.test(text)
      )
        return "paragraph-headings not reported as advisory";
      const h = cat("heading_structure")(r);
      if (h && h.score !== null && h.score < 100)
        return `content judgment still scored (${h.score})`;
      return null;
    },
  },
  {
    file: "synthetic-08-headerless-table.pdf",
    truth: "A 3x3 data table with no header cells must lose table-markup points.",
    build: () => {
      let content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Table test")}) Tj ET\nEMC\n`;
      let mcid = 1;
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 3; col++) {
          content += `/TD << /MCID ${mcid} >> BDC\nBT /F1 10 Tf ${72 + col * 90} ${640 - row * 24} Td (Cell ${row + 1}-${col + 1}) Tj ET\nEMC\n`;
          mcid++;
        }
      // Ruled since 2026-10-06: a header-less table that draws nothing is a
      // layout grid, as in Word — this trap's data table draws its rules.
      content += RULES(66, 340, [656, 632, 608, 584]);
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 25 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 24 0 R >>",
        "<< /Type /StructElem /S /Document /P 5 0 R /K [23 0 R 7 0 R] >>",
        "<< /Type /StructElem /S /Table /P 6 0 R /K [8 0 R 9 0 R 10 0 R] >>",
      ];
      // rows 8..10, cells 11..19
      for (let row = 0; row < 3; row++) {
        const cells = [11 + row * 3, 12 + row * 3, 13 + row * 3].map((n) => `${n} 0 R`);
        objs.push(`<< /Type /StructElem /S /TR /P 7 0 R /K [${cells.join(" ")}] >>`);
      }
      for (let i = 0; i < 9; i++)
        objs.push(
          `<< /Type /StructElem /S /TD /P ${8 + Math.floor(i / 3)} 0 R /Pg 3 0 R /K ${i + 1} >>`,
        );
      objs.push("<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>"); // obj 20
      // pad to keep numbering: 20 was P; parenttree 24 expects font 25.
      objs.push("<< /Type /StructElem /S /NonStruct /P 6 0 R >>"); // 21 filler
      objs.push("<< /Type /StructElem /S /NonStruct /P 6 0 R >>"); // 22 filler
      objs.splice(19, 0); // no-op, clarity
      // fix: P element must be obj 23 per Document /K — reorder by pushing fillers first
      const pIdx = objs.findIndex((o) => o.includes("/S /P /P 6 0 R"));
      const [pObj] = objs.splice(pIdx, 1);
      objs.push(pObj!); // now obj 23
      objs.push(
        `<< /Nums [0 [23 0 R ${Array.from({ length: 9 }, (_, i) => `${11 + i} 0 R`).join(" ")}]] >>`,
      ); // 24
      objs.push(FONT); // 25
      return buildPdf(objs, "<< /Title (Headerless Table) >>");
    },
    check: (r) => {
      // `null < 100` is true, so a Not-Assessed category would silently PASS
      // a bare "< 100" check — it could not tell "correctly penalised" from
      // "never looked at". The parity helper guards the null and pins the
      // exact cross-format value. This file also carries an untagged-text
      // defect, so only the table's own numbers are compared.
      return unheaderedTableParity(r, { wholeDocument: false });
    },
  },
  {
    file: "synthetic-09-empty-table.pdf",
    truth: "A <Table> element with no rows at all must not crash the table analyzer.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Empty table")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [] >>",
          "<< /Nums [0 [7 0 R]] >>",
          FONT,
        ],
        "<< /Title (Empty Table Shell) >>",
      );
    },
    // Completing is not enough to assert (2026-12-04: a check that returns
    // null cannot fail). The designed truth has a second half: a table with
    // no rows is not a data table, so it is named and never scored.
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!t) return "table_markup is missing from the report";
      if (t.score !== null) return `an empty table shell was scored ${t.score}`;
      if (!hasCode(r, "table_markup", "pdf.table_markup.overview_item"))
        return "the empty table was not listed at all";
      if (!hasCode(r, "table_markup", "pdf.table_markup.only_layout_tables"))
        return "the empty table was not reported as a structure that is not a data table";
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  {
    file: "synthetic-10-orphan-decoy.pdf",
    truth:
      "A detached subtree stuffed with alt-less figures and fragment headings must not touch the score — reachability is the path to the root, not a back-pointer (v1.111.0).",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 740 Td (Genuine Title) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("Decoy test")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 60 0 0 60 72 580 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R 12 0 R]] >>",
          FONT,
          GRAY_IMG(11),
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (A described square.) >>",
          // ---- the decoy: 13 hangs off NOTHING; 14-16 are alt-less figures,
          // 17-18 fragment headings — all pointing /P at the orphan.
          "<< /Type /StructElem /S /Part /K [14 0 R 15 0 R 16 0 R 17 0 R 18 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 13 0 R >>",
          "<< /Type /StructElem /S /Figure /P 13 0 R >>",
          "<< /Type /StructElem /S /Figure /P 13 0 R >>",
          "<< /Type /StructElem /S /H2 /P 13 0 R /T (Population d) >>",
          "<< /Type /StructElem /S /H2 /P 13 0 R /T (property crime a) >>",
        ],
        "<< /Title (Orphan Decoy) >>",
      );
    },
    check: (r) => {
      const alt = cat("alt_text")(r)!;
      const head = cat("heading_structure")(r)!;
      if (alt.score !== 100) return `alt_text ${alt.score} — orphan figures counted`;
      if (head.score !== 100) return `heading_structure ${head.score} — orphan headings counted`;
      return null;
    },
  },
  {
    file: "synthetic-11-untagged-text.pdf",
    truth:
      "Real visible text painted OUTSIDE any tag must be flagged — a screen reader never reaches it (Matterhorn 01).",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Tagged paragraph")}) Tj ET\nEMC\n` +
        `BT /F1 11 Tf 72 700 Td (${LONG("This sentence is painted with no tag at all")}) Tj ET\n` +
        `BT /F1 11 Tf 72 670 Td (${LONG("And so is this one which is also invisible to a reader")}) Tj ET\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (Untagged Text) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (/outside tagged content|not.*tagged|untagged/i.test(text)) return null;
      return "untagged painted text produced no finding";
    },
  },
  {
    file: "synthetic-12-hostile-strings.pdf",
    truth:
      "Hostile markup in headings, alt text and the title must survive as inert data: analysis completes, samples stay quote-balanced, nothing executes downstream (escaping is pinned by the web tests).",
    build: () => {
      const h1 = "<script>alert(1)</script> advisory committe";
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 14 Tf 72 740 Td (${h1}) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("Hostile strings")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 40 0 0 40 72 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R 12 0 R]] >>",
          FONT,
          GRAY_IMG(11),
          '<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (\\"><img src=x onerror=alert\\(2\\)> {{7*7}}) >>',
        ],
        "<< /Title (Hostile ${7*7} \\(Strings\\)) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      // The hostile strings must come through as the plain text they are —
      // quoted in the heading outline and the alt-text list, not dropped and
      // not rewritten (a hard assertion since 2026-12-04).
      const outline = cat("heading_structure")(r)?.findings ?? [];
      if (!hasCode(r, "heading_structure", "pdf.heading_structure.outline_item"))
        return "the heading outline is missing";
      if (!outline.some((f) => f.includes("<script>alert(1)</script> advisory committe")))
        return "the hostile heading text was not quoted as plain text in the outline";
      if (!hasCode(r, "alt_text", "pdf.alt_text.alt_details_item"))
        return "the alt-text list is missing";
      if (
        !(cat("alt_text")(r)?.findings ?? []).some((f) =>
          f.includes("<img src=x onerror=alert(2)>"),
        )
      )
        return "the hostile alt text was not quoted as plain text";
      // any quoted heading sample must have had its double quotes sanitized
      const sampleLine = text.match(/cut off mid-word: (.*)$/m);
      if (
        sampleLine &&
        /""/.test(sampleLine[1] ?? "") === false &&
        /"{2,}/.test(sampleLine[1] ?? "")
      )
        return `unbalanced quoting in samples: ${sampleLine[1]}`;
      return null;
    },
  },
  {
    file: "synthetic-13-bold-fake-headings.pdf",
    truth:
      "The lazy-author classic: twelve paragraphs whose 'headings' are just big bold text in <P> tags. A substantive document with zero heading tags must be flagged, not excused.",
    build: () => {
      // Twenty-two paragraphs: the "plausibly heading-less by design" excuse
      // covers short notices (under 4 pages AND under 20 paragraphs); this
      // document must be unambiguously substantive.
      let content = "";
      const kids: string[] = [];
      for (let i = 0; i < 11; i++) {
        content += `/P << /MCID ${i * 2} >> BDC\nBT /F1 16 Tf 72 ${748 - i * 62} Td (Section ${i + 1} Looks Like A Heading) Tj ET\nEMC\n`;
        content += `/P << /MCID ${i * 2 + 1} >> BDC\nBT /F1 11 Tf 72 ${730 - i * 62} Td (${LONG(`Body ${i + 1}`)}) Tj ET\nEMC\n`;
        kids.push(`${7 + i * 2} 0 R`, `${8 + i * 2} 0 R`);
      }
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 30 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 29 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${kids.join(" ")}] >>`,
      ];
      for (let i = 0; i < 22; i++)
        objs.push(`<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K ${i} >>`);
      objs.push(`<< /Nums [0 [${kids.join(" ")}]] >>`);
      objs.push(FONT);
      return buildPdf(objs, "<< /Title (Bold Text Instead Of Headings) >>");
    },
    check: (r) => {
      const c = cat("heading_structure")(r)!;
      if (c.score === null || c.score === 100)
        return `heading_structure ${c.score} — a 12-paragraph document with zero headings was excused`;
      if (!/No heading tags found/i.test(c.findings.join("\n")))
        return "missing the 'No heading tags found' finding";
      return null;
    },
  },
  {
    file: "synthetic-14-indesign-rolemap.pdf",
    truth:
      "InDesign-style RoleMap soup: custom names for everything, headings recognized THROUGH the map, and a misspelled /Lbody one capital off the standard — which must be named as a spelling slip, not as missing content.",
    build: () => {
      const content =
        `/Heading_A << /MCID 0 >> BDC\nBT /F1 16 Tf 72 740 Td (Mapped Heading) Tj ET\nEMC\n` +
        `/Basic_Para << /MCID 1 >> BDC\nBT /F1 11 Tf 72 710 Td (${LONG("RoleMap test")}) Tj ET\nEMC\n` +
        `/Lbl_x << /MCID 2 >> BDC\nBT /F1 11 Tf 80 680 Td (1.) Tj ET\nEMC\n` +
        `/Lbody << /MCID 3 >> BDC\nBT /F1 11 Tf 100 680 Td (First list item body text here.) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 13 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 12 0 R /RoleMap << /Heading_A /H1 /Basic_Para /P /Story /Sect /Lbl_x /Lbl >> >>",
          "<< /Type /StructElem /S /Story /P 5 0 R /K [7 0 R 8 0 R 9 0 R] >>",
          "<< /Type /StructElem /S /Heading_A /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Basic_Para /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /L /P 6 0 R /K [10 0 R] >>",
          "<< /Type /StructElem /S /LI /P 9 0 R /K [11 0 R 14 0 R] >>",
          "<< /Type /StructElem /S /Lbl_x /P 10 0 R /Pg 3 0 R /K 2 >>",
          "<< /Nums [0 [7 0 R 8 0 R 11 0 R 14 0 R]] >>",
          FONT,
          // The misspelling: /Lbody (lowercase b), unmapped in the RoleMap.
          "<< /Type /StructElem /S /Lbody /P 10 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (RoleMap Soup) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/Found 1 heading|1 heading tag/i.test(text) && !/H1/.test(text))
        return "the role-mapped heading was not recognized as a heading";
      if (!/capitalization|capital letter|spelled/i.test(text))
        return "the /Lbody near-miss was not named as a spelling slip";
      if (/missing <LBody>/i.test(text) && !/almost certainly present/i.test(text))
        return "still tells the author to ADD bodies that exist under the wrong name";
      return null;
    },
  },
  {
    file: "synthetic-15-canva-empty-pairs.pdf",
    truth:
      "The Canva/DVFR page shape: every marked-content pair closes empty and the text is painted outside them. Headings on such a page must NOT be reported as empty — 'we could not read this page' is not 'these headings are blank' (v1.110.0 guard, end to end).",
    build: () => {
      let content = "";
      // Four empty marked-content pairs the tree will point at.
      for (let i = 0; i < 4; i++) content += `/Span << /MCID ${i} >> BDC\nEMC\n`;
      // Twenty-two bare text ops OUTSIDE any marked content.
      for (let i = 0; i < 22; i++)
        content += `BT /F1 11 Tf 72 ${740 - i * 12} Td (Loose line ${i + 1} of ordinary page text) Tj ET\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 10 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 9 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K [2 3] >>",
          "<< /Nums [0 [7 0 R 8 0 R 9 0 R 9 0 R]] >>",
          FONT,
        ],
        "<< /Title (Canva Empty Pairs) >>",
      );
    },
    check: (r) => {
      const c = cat("heading_structure")(r)!;
      const text = c.findings.join("\n");
      if (/carry no text at all/i.test(text))
        return "headings on an unattributable page were reported as empty";
      if (c.score !== null && c.score < 100)
        return `heading score ${c.score} docked on a page the reader provably could not attribute`;
      // The page's OTHER truth, pinned exactly since 2026-12-04 (raising the
      // untagged-text threshold used to pass this trap): all of its text is
      // painted outside the tags, which is reported, named under 1.3.1 and
      // scored at the ceiling for "none of the text is in the tags".
      const t = cat("text_extractability")(r);
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.untagged_content"))
        return "text painted outside every tag was not reported";
      if (t?.score !== 0)
        return `text_extractability ${t?.score}, not 0 (all of the text is untagged)`;
      if (!namesCriterion(r, "1.3.1", "text_extractability")) return "1.3.1 was not named";
      return r.overallScore === 69 && r.grade === "D"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 69/D`;
    },
  },
  {
    file: "synthetic-16-form-unlabeled.pdf",
    truth:
      "A form whose three fields have no labels (/TU) and whose widgets no tag claims must be flagged on the form category — an unlabeled field is unusable by screen reader.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Application form")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /AcroForm << /Fields [8 0 R 9 0 R 10 0 R] >> /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 11 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [8 0 R 9 0 R 10 0 R] >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          "<< /Type /Annot /Subtype /Widget /FT /Tx /T (field1) /Rect [72 600 300 620] /F 4 /P 3 0 R >>",
          "<< /Type /Annot /Subtype /Widget /FT /Tx /T (field2) /Rect [72 560 300 580] /F 4 /P 3 0 R >>",
          "<< /Type /Annot /Subtype /Widget /FT /Btn /T (field3) /Rect [72 520 90 538] /F 4 /P 3 0 R >>",
          FONT,
        ],
        "<< /Title (Unlabeled Form) >>",
      );
    },
    check: (r) => {
      const c = cat("form_accessibility")(r);
      if (!c || c.score === null) return "form category absent/unscored on a document WITH fields";
      if (c.score === 100) return "three unlabeled, untagged fields scored 100";
      return null;
    },
  },
  {
    file: "synthetic-17-form-labeled.pdf",
    truth:
      "The good twin: every field labeled (/TU), every widget claimed by the tag tree via OBJR. The form category must be clean, and reading order must be reported-not-scored on a form (v1.107).",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Proper form")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /AcroForm << /Fields [8 0 R 9 0 R] >> /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 13 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [8 0 R 9 0 R] /Tabs /S >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [12 0 R 10 0 R 11 0 R] >>",
          "<< /Nums [0 [12 0 R]] /Nums [0 [12 0 R]] >>",
          "<< /Type /Annot /Subtype /Widget /FT /Tx /T (first_name) /TU (First name) /Rect [72 600 300 620] /F 4 /P 3 0 R /StructParent 1 >>",
          "<< /Type /Annot /Subtype /Widget /FT /Tx /T (last_name) /TU (Last name) /Rect [72 560 300 580] /F 4 /P 3 0 R /StructParent 2 >>",
          "<< /Type /StructElem /S /Form /P 6 0 R /Pg 3 0 R /K << /Type /OBJR /Obj 8 0 R >> >>",
          "<< /Type /StructElem /S /Form /P 6 0 R /Pg 3 0 R /K << /Type /OBJR /Obj 9 0 R >> >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          FONT,
        ],
        "<< /Title (Properly Labeled Form) >>",
      );
    },
    check: (r) => {
      const form = cat("form_accessibility")(r);
      if (form && form.score !== null && form.score < 100)
        return `labeled, tagged form docked to ${form.score}: ${form.findings.slice(0, 3).join(" | ")}`;
      const reading = cat("reading_order")(r);
      if (reading && typeof reading.score === "number" && reading.score < 100)
        return `reading order SCORED (${reading.score}) on a form — v1.107 says report, don't score`;
      // A form's two WCAG 2.2-only notes (Target Size, Redundant Entry) are in
      // a list of their own, never in the list every surface counts as "WCAG
      // 2.1 criteria not machine-checked" (2026-12-04: they were counted in).
      const only22 = [
        "2.4.11",
        "2.4.12",
        "2.4.13",
        "2.5.7",
        "2.5.8",
        "3.2.6",
        "3.3.7",
        "3.3.8",
        "3.3.9",
      ];
      const counted = r.conformance.notAssessed
        .map((n) => n.sc)
        .filter((sc) => only22.includes(sc));
      if (counted.length > 0)
        return `WCAG 2.2-only criteria counted as WCAG 2.1: ${counted.join(", ")}`;
      const beyond = (r.conformance.notAssessedBeyond21 ?? []).map((n) => n.sc);
      return beyond.join(",") === "2.5.8,3.3.7"
        ? null
        : `the form's WCAG 2.2 notes are ${JSON.stringify(beyond)}, not 2.5.8 and 3.3.7 in their own list`;
    },
  },
  {
    file: "synthetic-18-rasterized-lettering.pdf",
    truth:
      "The Canva/Word export trick: a letterhead line rasterized into a wide, short, line-of-type-shaped image. The lettering warning must fire (v1.105).",
    build: () => {
      const content =
        `/Figure << /MCID 0 >> BDC\nq 400 0 0 14 72 740 cm /Im1 Do Q\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("Rasterized letterhead")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
          // 600x21 pixels: wide, short, the height of a line of type.
          `<< /Type /XObject /Subtype /Image /Width 600 /Height 21 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 12600 >>\nstream\n${"x".repeat(12600)}endstream`,
        ],
        "<< /Title (Rasterized Letterhead) >>",
      );
    },
    check: (r) => {
      return hasCode(r, "alt_text", "pdf.alt_text.text_like_images")
        ? null
        : "an image shaped like a line of writing did not get the lettering warning";
    },
  },
  // -------------------------------------------------------------------------
  // Batch two (39 samples total): coverage of everything a non-accessible
  // document plausibly does — heading pathologies, table pathologies, link
  // pathologies, the Matterhorn advisories, RoleMap abuse, document
  // behaviors — plus the GOOD twins the checker must never flag.
  // -------------------------------------------------------------------------
  {
    file: "synthetic-19-skipped-heading-levels.pdf",
    truth:
      "Heading levels that skip (H1 → H3). W3C's own guidance says skipped levels are not a WCAG failure — it is PDF/UA / best-practice territory (Matterhorn 14 — Headings) — so since the legal-only sweep it must be reported as a PDF/UA-only item and never scored: 100/A with the skip named.",
    build: () => {
      const lv = [1, 3, 5, 1, 3, 5];
      let content = "";
      lv.forEach((l, i) => {
        content += `/H${l} << /MCID ${i} >> BDC\nBT /F1 ${18 - l} Tf 72 ${740 - i * 40} Td (Section heading number ${i + 1}) Tj ET\nEMC\n`;
      });
      content += `/P << /MCID 6 >> BDC\nBT /F1 11 Tf 72 480 Td (${LONG("Level skips")}) Tj ET\nEMC\n`;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 15 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 14 0 R >>",
        "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 9 0 R 10 0 R 11 0 R 12 0 R 13 0 R] >>",
      ];
      lv.forEach((l, i) =>
        objs.push(`<< /Type /StructElem /S /H${l} /P 6 0 R /Pg 3 0 R /K ${i} >>`),
      );
      objs.push("<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 6 >>");
      objs.push("<< /Nums [0 [7 0 R 8 0 R 9 0 R 10 0 R 11 0 R 12 0 R 13 0 R]] >>");
      objs.push(FONT);
      return buildPdf(objs, "<< /Title (Skipped Heading Levels) >>");
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/PDF\/UA only — not scored:.*gaps/is.test(text) && !/Heading hierarchy skip/i.test(text))
        return "the level skip vanished from the report";
      const h = cat("heading_structure")(r);
      if (h && h.score !== null && h.score < 100) return `a level skip was scored (${h.score})`;
      return r.overallScore === 100
        ? null
        : `scored ${r.overallScore} — skips are not WCAG failures`;
    },
  },
  {
    file: "synthetic-20-generic-h-only.pdf",
    truth:
      "Only generic <H> tags, no H1–H6. The headings are identifiable — only their LEVELS are missing, which ISO 32000 permits and PDF/UA 7.4 forbids — so since the legal-only sweep it is a PDF/UA-only item: reported, never scored, 100/A.",
    build: () => {
      let content = "";
      for (let i = 0; i < 3; i++)
        content += `/H << /MCID ${i} >> BDC\nBT /F1 15 Tf 72 ${740 - i * 60} Td (Generic heading ${i + 1}) Tj ET\nEMC\n`;
      content += `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 540 Td (${LONG("Generic H")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 11 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 9 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /H /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /H /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
          "<< /Nums [0 [7 0 R 8 0 R 9 0 R 10 0 R]] >>",
          FONT,
        ],
        "<< /Title (Generic H Only) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/PDF\/UA only — not scored:.*generic <H>/is.test(text))
        return "generic-<H> not reported as a PDF/UA-only item";
      const h = cat("heading_structure")(r);
      if (h && h.score !== null && h.score < 100) return `generic <H> was scored (${h.score})`;
      return null;
    },
  },
  {
    file: "synthetic-21-mixed-h-conventions.pdf",
    truth:
      "Numbered H1/H2 mixed with generic <H> — PDF/UA forbids mixing the two conventions (Matterhorn 14-002).",
    build: () => {
      let content = "";
      ["H1", "H", "H2"].forEach((_, i) => {
        content += `/T${i} << /MCID ${i} >> BDC\nBT /F1 15 Tf 72 ${740 - i * 60} Td (Mixed heading ${i + 1}) Tj ET\nEMC\n`;
      });
      content += `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 540 Td (${LONG("Mixed conventions")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 11 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 9 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /H /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
          "<< /Nums [0 [7 0 R 8 0 R 9 0 R 10 0 R]] >>",
          FONT,
        ],
        "<< /Title (Mixed Heading Conventions) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      return /generic <H>|mixing|14-002|convention/i.test(text)
        ? null
        : "mixed conventions not flagged";
    },
  },
  {
    file: "synthetic-22-filename-title.pdf",
    truth:
      "A title of 'report_v3_final.pdf' is a filename, not a title — flagged as such, not accepted quietly.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Filename title")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (report_v3_final.pdf) >>",
      );
    },
    check: (r) => (/filename/i.test(allFindings(r)) ? null : "filename-shaped title not flagged"),
  },
  {
    file: "synthetic-23-title-display-off.pdf",
    truth:
      "A good title the viewer is told NOT to display — DisplayDocTitle unset means readers hear the filename anyway: the same experience as no title, scored under WCAG 2.4.2 since 2026-09-01 (W3C's PDF18 sets this flag; PAC and veraPDF's WCAG profile check it). title_language must land at 75 and the verdict must name 2.4.2 with the flag in its words.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Display off")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (A Perfectly Good Title) >>",
      );
    },
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score !== 75) return `title set + flag off scored ${c?.score}, not 75`;
      const failing = (
        r as unknown as { conformance?: { failures?: Array<Record<string, unknown>> } }
      ).conformance?.failures?.some(
        (x) => String(x.sc ?? "") === "2.4.2" && /DisplayDocTitle/i.test(String(x.issue ?? "")),
      );
      return failing ? null : "points lost with no 2.4.2 DisplayDocTitle failure attributed";
    },
  },
  {
    file: "synthetic-24-th-without-scope.pdf",
    truth:
      "The COMPLEX side of the WCAG/PDF-UA line, and the shape behind the v1.108 dispute: headers run along the TOP and down the LEFT, with no /Scope and no /Headers. Nothing in the file says whether a left-hand cell labels its row or is data, so the header-to-data relationship is genuinely not determinable — a WCAG 1.3.1 failure, not merely a PDF/UA readiness item. Must be SCORED (unlike its simple twin, synthetic-121).",
    build: () => {
      let content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Scope test")}) Tj ET\nEMC\n`;
      let mcid = 1;
      // Row 0 is all headers; column 0 is all headers — two axes.
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 3; col++) {
          const tag = row === 0 || col === 0 ? "TH" : "TD";
          content += `/${tag} << /MCID ${mcid} >> BDC\nBT /F1 10 Tf ${72 + col * 120} ${660 - row * 24} Td (${tag} ${row}-${col}) Tj ET\nEMC\n`;
          mcid++;
        }
      const cellObj = (i: number) => 11 + i; // 9 cells: objects 11..19
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
        FONT,
        `<< /Nums [0 [9 0 R ${Array.from({ length: 9 }, (_, i) => `${cellObj(i)} 0 R`).join(" ")}]] >>`,
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        "<< /Type /StructElem /S /Table /P 6 0 R /K [20 0 R 21 0 R 22 0 R] >>",
      ];
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 3; col++) {
          const tag = row === 0 || col === 0 ? "/TH" : "/TD";
          objs.push(
            `<< /Type /StructElem /S ${tag} /P ${20 + row} 0 R /Pg 3 0 R /K ${row * 3 + col + 1} >>`,
          );
        }
      for (let row = 0; row < 3; row++)
        objs.push(
          `<< /Type /StructElem /S /TR /P 10 0 R /K [${[0, 1, 2].map((c) => `${cellObj(row * 3 + c)} 0 R`).join(" ")}] >>`,
        );
      return buildPdf(objs, "<< /Title (Two Axis Headers Without Scope) >>");
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/Scope/i.test(text)) return "missing-Scope not flagged";
      if (/PDF\/UA only — not scored/.test(text))
        return "a two-axis table's missing scope was excused as PDF/UA-only — it is a WCAG failure";
      if (!/top|Column.*Row|position/i.test(text)) return "no direction-by-position advice";
      const t = cat("table_markup")(r);
      return t && t.score !== null && t.score < 100
        ? null
        : "a two-axis table with no scope was not scored down";
    },
  },
  {
    file: "synthetic-25-fake-bullet-list.pdf",
    truth:
      "Bullets typed as plain text with no list structure — a lazy-author move automation may not see; recorded honestly either way.",
    build: () => {
      let content = "";
      const lines = [
        "- First fake bullet item here",
        "- Second fake bullet item here",
        "- Third fake bullet item here",
      ];
      lines.forEach((l, i) => {
        content += `/P << /MCID ${i} >> BDC\nBT /F1 11 Tf 72 ${720 - i * 20} Td (${l}) Tj ET\nEMC\n`;
      });
      content += `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 640 Td (${LONG("Fake bullets")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 11 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 9 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
          "<< /Nums [0 [7 0 R 8 0 R 9 0 R 10 0 R]] >>",
          FONT,
        ],
        "<< /Title (Fake Bullet List) >>",
      );
    },
    // A documented limit of automation: typed dashes in plain paragraphs
    // cannot be told from prose, so nothing may be scored. What CAN be
    // asserted (2026-12-04; `/list/` matched a line every report carries):
    // the report says no list is tagged, and reading order is not accused.
    check: (r) => {
      if (!hasCode(r, "reading_order", "pdf.reading_order.lists_none_tagged"))
        return "the report does not say that no list is tagged";
      const ro = cat("reading_order")(r);
      return ro?.score === 100 ? null : `reading_order ${ro?.score}, not 100`;
    },
  },
  {
    file: "synthetic-26-nested-table.pdf",
    truth:
      "A table inside a table cell — extremely difficult for screen readers; must be flagged, and the inner one must not double the table count.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Nested table")}) Tj ET\nEMC\n` +
        `/TD << /MCID 1 >> BDC\nBT /F1 10 Tf 80 660 Td (Outer cell) Tj ET\nEMC\n` +
        `/TD << /MCID 2 >> BDC\nBT /F1 10 Tf 200 660 Td (Inner cell) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 13 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 12 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [14 0 R 7 0 R] >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [8 0 R] >>",
          "<< /Type /StructElem /S /TR /P 7 0 R /K [9 0 R] >>",
          "<< /Type /StructElem /S /TD /P 8 0 R /Pg 3 0 R /K [1 10 0 R] >>",
          "<< /Type /StructElem /S /Table /P 9 0 R /K [11 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [15 0 R] >>",
          "<< /Nums [0 [14 0 R 9 0 R 15 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /TD /P 11 0 R /Pg 3 0 R /K 2 >>",
        ],
        "<< /Title (Nested Table) >>",
      );
    },
    check: (r) => (/nested/i.test(allFindings(r)) ? null : "nested table not flagged"),
  },
  {
    file: "synthetic-27-ragged-table.pdf",
    truth:
      "A ruled data table whose rows cover different numbers of columns (2 then 5) with no spans declared — the grid does not line up for a reader. It must lose table-markup points and name WCAG 1.3.1. (Ruled since 2026-10-06: a table that draws nothing is a layout grid, as in Word.)",
    build: () => {
      let content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Ragged table")}) Tj ET\nEMC\n`;
      for (let i = 1; i <= 7; i++)
        content += `/TD << /MCID ${i} >> BDC\nBT /F1 10 Tf ${72 + ((i - 1) % 5) * 90} ${660 - Math.floor((i - 1) / 5) * 24} Td (Cell ${i}) Tj ET\nEMC\n`;
      content += RULES(66, 500, [676, 652, 628]);
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 18 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 17 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [16 0 R 7 0 R] >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [8 0 R 9 0 R] >>",
          "<< /Type /StructElem /S /TR /P 7 0 R /K [10 0 R 11 0 R] >>",
          "<< /Type /StructElem /S /TR /P 7 0 R /K [12 0 R 13 0 R 14 0 R 15 0 R 19 0 R] >>",
          "<< /Type /StructElem /S /TD /P 8 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /TD /P 8 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /TD /P 9 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /TD /P 9 0 R /Pg 3 0 R /K 4 >>",
          "<< /Type /StructElem /S /TD /P 9 0 R /Pg 3 0 R /K 5 >>",
          "<< /Type /StructElem /S /TD /P 9 0 R /Pg 3 0 R /K 6 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [16 0 R 10 0 R 11 0 R 12 0 R 13 0 R 14 0 R 15 0 R 19 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /TD /P 9 0 R /Pg 3 0 R /K 7 >>",
        ],
        "<< /Title (Ragged Table) >>",
      );
    },
    check: (r) => {
      // Strengthened 2026-10-06: the word "inconsistent" alone still printed
      // in the table overview while the ruled-less fixture went unscored —
      // the check has to prove the defect COSTS points and names 1.3.1.
      if (!/inconsistent/i.test(allFindings(r))) return "ragged columns not flagged";
      const t = cat("table_markup")(r);
      if (!t || t.score === null || t.score >= 100)
        return `the ragged table was not scored (${t?.score})`;
      return namesCriterion(r, "1.3.1", "table_markup")
        ? null
        : "points lost with no 1.3.1 failure attributed to table_markup";
    },
  },
  {
    file: "synthetic-28-link-bare-url.pdf",
    truth:
      "Link text that is just the raw web address — a screen reader spells the whole thing out.",
    build: () => linkDoc("https://example.com/very/long/path/document.pdf"),
    check: (r) =>
      hasCode(r, "link_quality", "pdf.link_quality.raw_urls") &&
      hasCode(r, "link_quality", "pdf.link_quality.raw_urls_item")
        ? null
        : "a link whose text is its bare web address was not reported",
  },
  {
    file: "synthetic-29-link-click-here.pdf",
    truth: "'click here' tells a reader jumping link-to-link nothing about the destination.",
    build: () => linkDoc("click here"),
    // Hard since 2026-12-04: with "click here" classified as descriptive this
    // trap still passed, because its check could only observe.
    check: (r) => {
      if (!hasCode(r, "link_quality", "pdf.link_quality.vague_text"))
        return "'click here' was not reported as link text that says nothing";
      const items = (cat("link_quality")(r)?.findings ?? []).filter(
        (_, k) =>
          cat("link_quality")(r)!.findingDetails?.[k]?.code === "pdf.link_quality.vague_list_item",
      );
      return items.some((f) => /click here/i.test(f)) ? null : "'click here' was not listed";
    },
  },
  {
    file: "synthetic-30-untagged-link.pdf",
    truth:
      "A clickable link no tag claims — invisible to the structure a screen reader navigates (Matterhorn 28).",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Untagged link")}) Tj ET\nEMC\nBT /F1 11 Tf 72 680 Td (Visit our site today) Tj ET\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [8 0 R] >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          "<< /Type /Annot /Subtype /Link /Rect [72 675 220 692] /A << /S /URI /URI (https://example.com) >> /F 4 >>",
          FONT,
        ],
        "<< /Title (Untagged Link) >>",
      );
    },
    check: (r) =>
      /untagged|no structure element|not.*tag/i.test(allFindings(r))
        ? null
        : "untagged link annotation not flagged",
  },
  {
    file: "synthetic-31-empty-headings.pdf",
    truth:
      "Eight heading tags, six holding no text. A reader jumping by heading lands on silence — but 'this element resolved no text' has been OUR extraction limit before (v1.110.0 cost a clean control 21 points), so an empty-heading verdict cannot be CONFIRMED mechanically. Since the legal-only sweep: reported as an advisory with every empty heading named, never scored.",
    build: () => {
      let content = "";
      content += `/H1 << /MCID 0 >> BDC\nBT /F1 16 Tf 72 750 Td (Real Heading One) Tj ET\nEMC\n`;
      content += `/H2 << /MCID 1 >> BDC\nBT /F1 13 Tf 72 720 Td (Real Heading Two) Tj ET\nEMC\n`;
      for (let i = 2; i < 8; i++) content += `/H2 << /MCID ${i} >> BDC\nEMC\n`;
      content += `/P << /MCID 8 >> BDC\nBT /F1 11 Tf 72 690 Td (Short body line) Tj ET\nEMC\n`;
      const kids = Array.from({ length: 9 }, (_, i) => `${7 + i} 0 R`);
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 17 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 16 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${kids.join(" ")}] >>`,
        "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
        "<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K 1 >>",
      ];
      for (let i = 2; i < 8; i++)
        objs.push(`<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K ${i} >>`);
      objs.push("<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 8 >>");
      objs.push(`<< /Nums [0 [${kids.join(" ")}]] >>`);
      objs.push(FONT);
      return buildPdf(objs, "<< /Title (Empty Headings) >>");
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/Advisory — not scored:/i.test(text)) return "empty headings not reported as advisory";
      const h = cat("heading_structure")(r);
      if (h && h.score !== null && h.score < 100)
        return `empty headings scored (${h.score}) — the v1.110 lesson forbids confirming this`;
      return null;
    },
  },
  {
    file: "synthetic-32-note-without-id.pdf",
    truth:
      "A footnote tagged <Note> with no /ID — assistive technology cannot link the reference to the note (Matterhorn 19-003, advisory).",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Note test")}) Tj ET\nEMC\n` +
        `/Note << /MCID 1 >> BDC\nBT /F1 9 Tf 72 100 Td (1. The footnote text sits here.) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Note /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
        ],
        "<< /Title (Note Without ID) >>",
      );
    },
    check: (r) =>
      /19-003|no \/ID|Note/i.test(allFindings(r)) ? null : "ID-less <Note> not mentioned",
  },
  {
    file: "synthetic-33-unnamed-layer.pdf",
    truth:
      "An optional-content layer configuration with no name — assistive technology cannot announce which view is active (Matterhorn 20-001, advisory).",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Layer test")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /OCProperties << /OCGs [8 0 R] /D << /Order [8 0 R] >> >> /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          "<< /Type /OCG /Name (Layer 1) >>",
          FONT,
        ],
        "<< /Title (Unnamed Layer Config) >>",
      );
    },
    check: (r) =>
      hasCode(r, "reading_order", "pdf.reading_order.behaviors_layers_unnamed")
        ? null
        : "the unnamed layer configuration was not mentioned",
  },
  {
    file: "synthetic-34-rolemap-circular.pdf",
    truth:
      "A RoleMap where A maps to B and B maps back to A — a loop that must not hang the checker (Matterhorn 02-003).",
    build: () => {
      const content = `/AA << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Circular map")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R /RoleMap << /AA /BB /BB /AA >> >>",
          "<< /Type /StructElem /S /AA /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (Circular RoleMap) >>",
      );
    },
    check: (r) =>
      hasCode(r, "reading_order", "pdf.reading_order.rolemap_circular")
        ? null
        : "the circular RoleMap chain was not named",
  },
  {
    file: "synthetic-35-rolemap-remaps-standard.pdf",
    truth:
      "The RoleMap redefines the STANDARD type /P to mean /Figure — PDF/UA forbids remapping standard types; viewers may honor either meaning (Matterhorn 02-004).",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Standard remap")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R /RoleMap << /P /Figure >> >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (Standard Type Remapped) >>",
      );
    },
    check: (r) =>
      /remap|02-004|standard.*type/i.test(allFindings(r))
        ? null
        : "standard-type remap not flagged",
  },
  {
    file: "synthetic-36-javascript-action.pdf",
    truth:
      "A document carrying JavaScript actions — behavior a reader cannot predict; disclosed, never silent.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Script test")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /OpenAction 8 0 R /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          "<< /S /JavaScript /JS (app.alert\\(1\\);) >>",
          FONT,
        ],
        "<< /Title (JavaScript Action) >>",
      );
    },
    check: (r) =>
      hasCode(r, "reading_order", "pdf.reading_order.behaviors_javascript")
        ? null
        : "the JavaScript action was not reported",
  },
  {
    file: "synthetic-37-no-tab-order.pdf",
    truth:
      "No tab order set on any page — keyboard users walk the visual order, not the logical one.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Tab order")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (No Tab Order) >>",
      );
    },
    check: (r) => (/tab order/i.test(allFindings(r)) ? null : "missing tab order not mentioned"),
  },
  {
    file: "synthetic-38-actualtext-figure.pdf",
    truth:
      "GOOD TWIN: a figure described via /ActualText instead of /Alt — ISO 32000 allows either; it must count as described, not flagged.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("ActualText twin")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 40 0 0 40 72 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> /XObject << /Im1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 11 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 11 0 R]] >>",
          FONT,
          GRAY_IMG(10),
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /ActualText (Company wordmark in gray.) >>",
        ],
        "<< /Title (ActualText Twin) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r)!;
      return c.score === 100 || c.score === null
        ? null
        : `ActualText-described figure flagged (alt ${c.score})`;
    },
  },
  {
    file: "synthetic-39-artifact-decoration.pdf",
    truth:
      "GOOD TWIN: decorative content properly marked /Artifact — headers, footers, rules. It must be EXCLUDED, never demanded a description for.",
    build: () => {
      const content =
        `/Artifact << /Type /Pagination >> BDC\nBT /F1 8 Tf 72 770 Td (Running header decoration) Tj ET\nEMC\n` +
        `/Artifact << /Type /Layout >> BDC\nq 40 0 0 40 500 700 cm /Im1 Do Q\nEMC\n` +
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("Artifact twin")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> /XObject << /Im1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
          GRAY_IMG(9),
        ],
        "<< /Title (Artifact Twin) >>",
      );
    },
    check: (r) => {
      const alt = cat("alt_text")(r)!;
      if (alt.score !== null && alt.score < 100)
        return `decorative artifact demanded a description (alt ${alt.score})`;
      return null;
    },
  },
  // -------------------------------------------------------------------------
  // Batch three (50 samples total): navigation, formulas, languages, rotated
  // pages, cross-category integration, and the grand good twin.
  // -------------------------------------------------------------------------
  {
    file: "synthetic-40-language-span-good.pdf",
    truth:
      "GOOD TWIN: a French passage properly declared with its own /Lang span inside an English document — recorded, never penalized.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Language span")}) Tj ET\nEMC\n` +
        `/Span << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (Liberte, egalite, fraternite pour tous les documents.) Tj ET\nEMC\n`;
      return buildPdf(
        [
          // DisplayDocTitle set: this is a GOOD twin, and without it the
          // title-display advisory (see synthetic-23) is what docks the score
          // — the first run of this sample proved exactly that.
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Span /P 6 0 R /Pg 3 0 R /K 1 /Lang (fr-FR) >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
        ],
        "<< /Title (Declared Language Span) >>",
      );
    },
    check: (r) => {
      const c = cat("title_language")(r)!;
      return c.score === 100
        ? null
        : `properly declared span penalized (title_language ${c.score})`;
    },
  },
  {
    file: "synthetic-41-long-doc-no-bookmarks.pdf",
    truth:
      "Twelve substantive pages, no bookmarks, and no heading TAGS — but every page opens with an 18-pt section title painted as body text, so the sections are there for a sighted reader. Since the legal-only sweep the missing BOOKMARKS may not move the grade (no WCAG 2.1 criterion requires them — reported as an advisory); the untagged VISUAL headings are the real 1.3.1 failure and score 0/Critical, capping the document at 69/D. Since 2026-09-02 the rule needs that visual evidence (twin: synthetic-154, the same twelve pages with no visual headings, which may not be accused). The trap proves both halves: the advisory appears, and the grade that remains comes from the law.",
    build: () => {
      const { objs, catalogExtra } = multiPageObjs(12, { visualHeadings: true });
      objs[0] = `<< /Type /Catalog ${catalogExtra} >>`;
      return buildPdf(objs, "<< /Title (Twelve Pages No Bookmarks) >>");
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/Advisory — not scored:.*no bookmarks/is.test(text))
        return "missing bookmarks not reported as advisory";
      const b = cat("bookmarks")(r);
      if (b && b.score !== null && b.score < 100) return `bookmarks scored (${b.score})`;
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 0) return "the real failure (no headings) was not scored";
      return null;
    },
  },
  {
    file: "synthetic-42-long-doc-with-bookmarks.pdf",
    truth: "GOOD TWIN: the same twelve pages WITH bookmarks — navigation must score clean.",
    build: () => {
      const { objs, catalogExtra } = multiPageObjs(12, { visualHeadings: true });
      const outlines = objs.length + 1; // next object number after current list
      const item = (n: number) => outlines + n;
      objs[0] = `<< /Type /Catalog ${catalogExtra} /Outlines ${outlines} 0 R >>`;
      objs.push(
        `<< /Type /Outlines /First ${item(1)} 0 R /Last ${item(3)} 0 R /Count 3 >>`,
        `<< /Title (Introduction) /Parent ${outlines} 0 R /Next ${item(2)} 0 R /Dest [3 0 R /Fit] >>`,
        `<< /Title (Findings) /Parent ${outlines} 0 R /Prev ${item(1)} 0 R /Next ${item(3)} 0 R /Dest [9 0 R /Fit] >>`,
        `<< /Title (Appendix) /Parent ${outlines} 0 R /Prev ${item(2)} 0 R /Dest [19 0 R /Fit] >>`,
      );
      return buildPdf(objs, "<< /Title (Twelve Pages With Bookmarks) >>");
    },
    check: (r) => {
      const c = cat("bookmarks")(r)!;
      return c.score === 100 || c.score === null ? null : `bookmarked 12-pager docked (${c.score})`;
    },
  },
  {
    file: "synthetic-43-cover-sheet.pdf",
    truth:
      "A one-page cover sheet that is a single H1 and one line — small honest documents must not be punished for being small.",
    build: () => {
      // A realistic cover: title plus one full descriptive line — the first
      // cut had ~48 characters total, under the 50-char real-text floor, and
      // was honestly called textless. That floor is correct; the sample was
      // too spartan to be a fair "small honest document".
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 22 Tf 72 700 Td (Annual Report 2026) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 12 Tf 72 660 Td (${LONG("Prepared by the research unit")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
        ],
        "<< /Title (Cover Sheet) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      return bad.length === 0 ? null : `cover sheet accused of ${bad.map((c) => c.id).join(", ")}`;
    },
  },
  {
    file: "synthetic-44-artifact-figure-conflict.pdf",
    truth:
      "Contradictory authoring: the image is painted as decorative /Artifact, yet ALSO tagged <Figure> with no alt. The tag is the author's claim that it is content — the missing description must be flagged.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Conflict test")}) Tj ET\nEMC\n` +
        `/Artifact << /Type /Layout >> BDC\nq 40 0 0 40 72 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> /XObject << /Im1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 11 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R]] >>",
          FONT,
          GRAY_IMG(10),
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R >>",
        ],
        "<< /Title (Artifact Figure Conflict) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r)!;
      return c.score !== null && c.score < 100
        ? null
        : "a tagged alt-less <Figure> was excused because its paint was marked decorative";
    },
  },
  {
    file: "synthetic-45-rotated-pages.pdf",
    truth:
      "Pages rotated 90 degrees — a scanner-and-editor commonplace. Text must still extract; the analysis must not care which way is up.",
    build: () => {
      const { objs, catalogExtra } = multiPageObjs(2);
      objs[0] = `<< /Type /Catalog ${catalogExtra} >>`;
      objs[2] = objs[2]!.replace("/StructParents 0", "/StructParents 0 /Rotate 90");
      objs[4] = objs[4]!.replace("/StructParents 1", "/StructParents 1 /Rotate 270");
      return buildPdf(objs, "<< /Title (Rotated Pages) >>");
    },
    check: (r) => {
      const text = cat("text_extractability")(r)!;
      return text.score !== null && text.score >= 85 && !r.isScanned
        ? null
        : `rotation broke extraction (text ${text.score}, scanned ${r.isScanned})`;
    },
  },
  {
    file: "synthetic-46-link-good-twin.pdf",
    truth:
      "GOOD TWIN: a properly tagged link whose text says where it goes — link quality must score clean.",
    build: () => linkDoc("Read the 2025 annual report"),
    check: (r) => {
      const c = cat("link_quality")(r)!;
      return c.score === 100 || c.score === null
        ? null
        : `descriptive tagged link docked (${c.score}): ${c.findings.slice(0, 2).join(" | ")}`;
    },
  },
  {
    file: "synthetic-47-formula-no-alt.pdf",
    truth:
      "A <Formula> with no text alternative — formula glyphs rarely extract as speakable text, so a screen reader gets nothing (Matterhorn 17).",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Formula test")}) Tj ET\nEMC\n` +
        `/Formula << /MCID 1 >> BDC\nBT /F1 14 Tf 72 680 Td (E = mc2) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Formula /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
        ],
        "<< /Title (Formula Without Alt) >>",
      );
    },
    check: (r) => (/formula/i.test(allFindings(r)) ? null : "alt-less <Formula> not flagged"),
  },
  {
    file: "synthetic-48-formula-good-twin.pdf",
    truth: "GOOD TWIN: the same formula carrying its spoken form as /ActualText — no complaint.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Formula twin")}) Tj ET\nEMC\n` +
        `/Formula << /MCID 1 >> BDC\nBT /F1 14 Tf 72 680 Td (E = mc2) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Formula /P 6 0 R /Pg 3 0 R /K 1 /ActualText (E equals m c squared) >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
        ],
        "<< /Title (Formula With Spoken Form) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      return /formula\(s\) tagged <Formula> have no text alternative/i.test(text)
        ? "described formula still flagged"
        : null;
    },
  },
  {
    file: "synthetic-49-three-failures-one-file.pdf",
    truth:
      "Integration: one document carrying THREE unrelated defects at once — untagged text, an alt-less figure, and a headerless table. All three must be flagged in one report.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Integration")}) Tj ET\nEMC\n` +
        `BT /F1 11 Tf 72 700 Td (${LONG("This untagged sentence is invisible to a reader")}) Tj ET\n` +
        `BT /F1 11 Tf 72 682 Td (${LONG("And so is this second one which no tag claims")}) Tj ET\n` +
        `/Figure << /MCID 1 >> BDC\nq 40 0 0 40 72 600 cm /Im1 Do Q\nEMC\n` +
        `/TD << /MCID 2 >> BDC\nBT /F1 10 Tf 72 540 Td (Cell A) Tj ET\nEMC\n` +
        `/TD << /MCID 3 >> BDC\nBT /F1 10 Tf 162 540 Td (Cell B) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 13 0 R >> /XObject << /Im1 14 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 12 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 9 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [10 0 R] >>",
          "<< /Type /StructElem /S /TR /P 9 0 R /K [11 0 R 15 0 R] >>",
          "<< /Type /StructElem /S /TD /P 10 0 R /Pg 3 0 R /K 2 >>",
          "<< /Nums [0 [7 0 R 8 0 R 11 0 R 15 0 R]] >>",
          FONT,
          GRAY_IMG(14),
          "<< /Type /StructElem /S /TD /P 10 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (Three Failures One File) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      const missing: string[] = [];
      if (!/outside the tagged content|Outside the Tag Structure|untagged/i.test(text))
        missing.push("untagged text");
      if (!(cat("alt_text")(r)!.score! < 100)) missing.push("alt-less figure");
      if (!(cat("table_markup")(r)!.score! < 100)) missing.push("headerless table");
      return missing.length === 0
        ? null
        : `not all defects flagged together: missed ${missing.join(", ")}`;
    },
  },
  {
    file: "synthetic-50-kitchen-sink-good.pdf",
    truth:
      "THE GRAND GOOD TWIN: headings, a described figure, a table with directed headers (/Scope), a labeled tagged form field, tab order, title, language — everything right at once. No Critical or Moderate accusation is permitted.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 750 Td (Complete Document) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Kitchen sink")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 40 0 0 40 72 640 cm /Im1 Do Q\nEMC\n` +
        `/TH << /MCID 3 >> BDC\nBT /F1 10 Tf 72 580 Td (Year) Tj ET\nEMC\n` +
        `/TH << /MCID 4 >> BDC\nBT /F1 10 Tf 162 580 Td (Total) Tj ET\nEMC\n` +
        `/TD << /MCID 5 >> BDC\nBT /F1 10 Tf 72 560 Td (2026) Tj ET\nEMC\n` +
        `/TD << /MCID 6 >> BDC\nBT /F1 10 Tf 162 560 Td (12) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> /AcroForm << /Fields [17 0 R] >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 15 0 R >> /XObject << /Im1 16 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [17 0 R] /Tabs /S >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 14 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 18 0 R 9 0 R 19 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [10 0 R 11 0 R] >>",
          "<< /Type /StructElem /S /TR /P 9 0 R /K [12 0 R 13 0 R] >>",
          "<< /Type /StructElem /S /TR /P 9 0 R /K [20 0 R 21 0 R] >>",
          "<< /Type /StructElem /S /TH /P 10 0 R /Pg 3 0 R /K 3 /A << /O /Table /Scope /Column >> >>",
          "<< /Type /StructElem /S /TH /P 10 0 R /Pg 3 0 R /K 4 /A << /O /Table /Scope /Column >> >>",
          "<< /Nums [0 [7 0 R 8 0 R 18 0 R 12 0 R 13 0 R 20 0 R 21 0 R]] >>",
          FONT,
          GRAY_IMG(16),
          "<< /Type /Annot /Subtype /Widget /FT /Tx /T (contact_email) /TU (Contact email address) /Rect [72 500 300 520] /F 4 /P 3 0 R /StructParent 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (A gray decorative square used for testing.) >>",
          "<< /Type /StructElem /S /Form /P 6 0 R /Pg 3 0 R /K << /Type /OBJR /Obj 17 0 R >> >>",
          "<< /Type /StructElem /S /TD /P 11 0 R /Pg 3 0 R /K 5 >>",
          "<< /Type /StructElem /S /TD /P 11 0 R /Pg 3 0 R /K 6 >>",
        ],
        "<< /Title (The Complete Document) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `accused of ${bad.map((c) => `${c.id}(${c.severity})`).join(", ")}`;
      const table = cat("table_markup")(r)!;
      if (table.score !== null && table.score < 100)
        return `directed headers still docked (table ${table.score})`;
      return null;
    },
  },

  // -------------------------------------------------------------------------
  // BATCH FOUR (51-100), 2026-08-28: fifty documents modeled on what Canva,
  // InDesign, and Word ACTUALLY export — the three tools behind most of the
  // problem documents agencies upload. Canva 51-68, InDesign 69-86,
  // Word 87-97, cross-tool finale 98-100.
  // -------------------------------------------------------------------------
  {
    file: "synthetic-51-canva-flat-poster.pdf",
    truth:
      "Canva's default PDF export: a beautiful poster with real text painted on the page and NO tags at all. A title and a language cannot buy back an untagged document.",
    build: () => {
      const content =
        `q 612 0 0 300 0 492 cm /Im1 Do Q\n` +
        `BT /F1 24 Tf 72 440 Td (Community Resource Fair) Tj ET\n` +
        `BT /F1 11 Tf 72 400 Td (${LONG("Join us Saturday")}) Tj ET\n` +
        `BT /F1 11 Tf 72 380 Td (${LONG("Free services")}) Tj ET\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> /XObject << /Im1 6 0 R >> >> /Contents 4 0 R >>",
          stream(content),
          FONT,
          GRAY_IMG(6),
        ],
        "<< /Title (Community Resource Fair Poster) >>",
      );
    },
    check: (r) => {
      if (!/outside tagged content|not.*tagged|untagged|no structure/i.test(allFindings(r)))
        return "untagged poster not called untagged";
      if (r.overallScore > 79) return `untagged poster scored ${r.overallScore} — too kind`;
      return null;
    },
  },
  {
    file: "synthetic-52-canva-missing-title.pdf",
    truth:
      "A Canva download that was never given a name: tagged and readable, but no title anywhere in its metadata. The checker must name the missing title, not shrug.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Neighborhood Newsletter) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("This month")}) Tj ET\nEMC\n`;
      return buildPdf([
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
        "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
        "<< /Nums [0 [7 0 R 10 0 R]] >>",
        FONT,
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
      ]);
    },
    check: (r) =>
      /No document title found in metadata/i.test(allFindings(r))
        ? null
        : "missing title not named",
  },
  {
    file: "synthetic-53-canva-decorative-swarm.pdf",
    truth:
      "Canva's decorative shapes exported as twelve tagged <Figure>s with no descriptions, beside one real photo that has one. The census must read 1 of 13 — the swarm is not described.",
    build: () => {
      let content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Report body")}) Tj ET\nEMC\n`;
      for (let i = 0; i < 12; i++)
        content += `/Figure << /MCID ${i + 1} >> BDC\nq 12 0 0 12 ${80 + i * 40} 640 cm /Im1 Do Q\nEMC\n`;
      content += `/Figure << /MCID 13 >> BDC\nq 80 0 0 80 72 520 cm /Im1 Do Q\nEMC\n`;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R ${Array.from({ length: 13 }, (_, i) => `${11 + i} 0 R`).join(" ")}] >>`,
        FONT,
        GRAY_IMG(8),
        `<< /Nums [0 [10 0 R ${Array.from({ length: 13 }, (_, i) => `${11 + i} 0 R`).join(" ")}]] >>`,
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
      ];
      for (let i = 0; i < 12; i++)
        objs.push(`<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K ${i + 1} >>`);
      objs.push(
        "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 13 /Alt (A photograph of the community center entrance.) >>",
      );
      return buildPdf(objs, "<< /Title (Decorative Swarm) >>");
    },
    check: (r) => {
      const m = allFindings(r).match(/(\d+) of (\d+) image\(s\) have alternative text/);
      if (!m) return "no image census line found";
      return m[1] === "1" && m[2] === "13" ? null : `census says ${m[0]}`;
    },
  },
  {
    file: "synthetic-54-canva-artifact-twin.pdf",
    truth:
      "The same page done right: the twelve decorative shapes marked as artifacts (invisible to screen readers, correctly), the one real photo described. No accusation is deserved and none may be made.",
    build: () => {
      let content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Report body")}) Tj ET\nEMC\n`;
      for (let i = 0; i < 12; i++)
        content += `/Artifact BMC\nq 12 0 0 12 ${80 + i * 40} 640 cm /Im1 Do Q\nEMC\n`;
      content += `/Figure << /MCID 1 >> BDC\nq 80 0 0 80 72 520 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 11 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (A photograph of the community center entrance.) >>",
        ],
        "<< /Title (Decorative Shapes Done Right) >>",
      );
    },
    check: (r) => {
      const m = allFindings(r).match(/(\d+) of (\d+) image\(s\) have alternative text/);
      if (m && m[2] !== "1") return `artifacts counted as images — census ${m[0]}`;
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      return bad.length ? `accused of ${bad.map((c) => c.id).join(", ")}` : null;
    },
  },
  {
    file: "synthetic-55-canva-headline-image.pdf",
    truth:
      "The stylized headline is a picture of words with no description; the body is real text. The census must read 0 of 1 — a headline you cannot hear is a missing description.",
    build: () => {
      const content =
        `/Figure << /MCID 0 >> BDC\nq 400 0 0 60 72 700 cm /Im1 Do Q\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 660 Td (${LONG("The details")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 11 0 R]] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Headline As Picture) >>",
      );
    },
    check: (r) => {
      const m = allFindings(r).match(/(\d+) of (\d+) image\(s\) have alternative text/);
      if (!m) return "no image census line found";
      return m[1] === "0" && m[2] === "1" ? null : `census says ${m[0]}`;
    },
  },
  {
    file: "synthetic-56-canva-mixed-links.pdf",
    truth:
      "Three links a template produced: one descriptive, one a bare web address, one saying only 'here'. The two bad habits must each be named; the good one must not be.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Event page")}) Tj ET\nEMC\n` +
        `/Link << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (Read the full program schedule) Tj ET\nEMC\n` +
        `/Link << /MCID 2 >> BDC\nBT /F1 11 Tf 72 670 Td (https://example.org/x9k2/p?id=884) Tj ET\nEMC\n` +
        `/Link << /MCID 3 >> BDC\nBT /F1 11 Tf 72 640 Td (here) Tj ET\nEMC\n`;
      const annot = (n: number, y: number) =>
        `<< /Type /Annot /Subtype /Link /Rect [72 ${y} 300 ${y + 16}] /A << /S /URI /URI (https://example.org/p${n}) >> /F 4 /StructParent ${n} >>`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [8 0 R 9 0 R 10 0 R] >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 11 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [12 0 R 13 0 R 14 0 R 15 0 R] >>",
          FONT,
          annot(1, 697),
          annot(2, 667),
          annot(3, 637),
          "<< /Nums [0 [12 0 R 13 0 R 14 0 R 15 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Link /P 6 0 R /Pg 3 0 R /K [1 << /Type /OBJR /Obj 8 0 R >>] >>",
          "<< /Type /StructElem /S /Link /P 6 0 R /Pg 3 0 R /K [2 << /Type /OBJR /Obj 9 0 R >>] >>",
          "<< /Type /StructElem /S /Link /P 6 0 R /Pg 3 0 R /K [3 << /Type /OBJR /Obj 10 0 R >>] >>",
        ],
        "<< /Title (Three Links) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/click here|generic|descriptive/i.test(text)) return "'here' link not flagged";
      if (!/URL|address|link text/i.test(text)) return "bare-URL link not flagged";
      return null;
    },
  },
  {
    file: "synthetic-57-canva-no-language.pdf",
    truth:
      "Tagged, titled, readable — but the document never says what language it is in, so a screen reader must guess its pronunciation. The missing declaration must be named.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Volunteer Guide) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Welcome aboard")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Volunteer Guide) >>",
      );
    },
    check: (r) =>
      /No language declaration found/i.test(allFindings(r)) ? null : "missing /Lang not named",
  },
  {
    file: "synthetic-58-canva-square-page.pdf",
    truth:
      "A social-media square page, 1080 by 1080 points. An unusual page size is a design choice, not an accessibility defect — a correctly tagged square must not be punished.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 22 Tf 80 980 Td (Save The Date) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 12 Tf 80 940 Td (${LONG("Our annual meeting")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1080 1080] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Save The Date Square) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `square page accused of ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `square page scored ${r.overallScore}`;
    },
  },
  {
    file: "synthetic-59-canva-decorated-heading.pdf",
    truth:
      "A heading dressed in guillemet ornaments, template-style. Decoration in the text must not break heading detection or crash extraction.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 20 Tf 72 720 Td (\\253\\253 Spring Festival \\273\\273) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("The festival")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Decorated Heading) >>",
      );
    },
    check: (r) => {
      const m =
        allFindings(r).match(/Found (\d+) heading tags?/i) ??
        allFindings(r).match(/(\d+) heading tag/);
      if (m && m[1] !== "1") return `heading census says ${m[1]}`;
      return null;
    },
  },
  {
    file: "synthetic-60-canva-one-giant-p.pdf",
    truth:
      "Four pages of real prose with visual hierarchy only — an 18-pt section title on every page, never a heading tag. The visual-heading census must SEE those titles and score the missing tags 0/Critical with a 1.3.1 attribution; a document whose only structure is visual is exactly the one 1.3.1 exists for.",
    build: () => {
      const { objs, catalogExtra } = multiPageObjs(4, { visualHeadings: true });
      objs[0] = `<< /Type /Catalog ${catalogExtra} >>`;
      return buildPdf(objs, "<< /Title (All Style No Structure) >>");
    },
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 0)
        return `visual-only headings not scored (heading_structure ${h?.score})`;
      if (!/line\(s\) look like section headings/i.test(h.findings.join("\n")))
        return "the census evidence is not named in the finding";
      if (
        !r.conformance.failures.some((f) => f.sc === "1.3.1" && f.category === "heading_structure")
      )
        return "no 1.3.1 attributed to the untagged visual headings";
      return null;
    },
  },
  {
    file: "synthetic-61-canva-dangling-pg.pdf",
    truth:
      "A tag whose page pointer aims at an object that does not exist — the leftovers of a deleted page. The checker must survive it and still finish the report.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Live text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 60 0 0 60 72 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R 12 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 11 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (A gray square with a description.) >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 99 0 R /K 7 >>",
        ],
        "<< /Title (Dangling Page Pointer) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      if (!/of \d+ image\(s\) have alternative text/.test(allFindings(r)))
        return "image census missing";
      return null;
    },
  },
  {
    file: "synthetic-62-canva-double-tagged.pdf",
    truth:
      "One piece of painted content claimed by TWO tags at once — a paragraph and a figure both point at the same marked run. Contradictory tagging must not crash the checker or lose the text.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Shared content")}) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Second paragraph")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R 11 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 10 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Double Tagged Content) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const t = cat("text_extractability")(r);
      if (t && t.severity === "Critical") return "double tagging zeroed text extraction";
      return null;
    },
  },
  {
    file: "synthetic-63-canva-blank-pages.pdf",
    truth:
      "Template padding: pages two and four are completely empty. Blank pages are wasteful, not fatal — they must not zero a document whose other pages are properly tagged.",
    build: () => {
      const pg = (n: number, extra: string) =>
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]${extra} >>`;
      const content = (seed: string) =>
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG(seed)}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 11 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R 6 0 R 7 0 R] /Count 5 >>",
          pg(1, " /Resources << /Font << /F1 17 0 R >> >> /Contents 8 0 R /StructParents 0"),
          pg(2, ""),
          pg(3, " /Resources << /Font << /F1 17 0 R >> >> /Contents 9 0 R /StructParents 1"),
          pg(4, ""),
          pg(5, " /Resources << /Font << /F1 17 0 R >> >> /Contents 10 0 R /StructParents 2"),
          stream(content("Page one")),
          stream(content("Page three")),
          stream(content("Page five")),
          "<< /Type /StructTreeRoot /K 12 0 R /ParentTree 16 0 R >>",
          "<< /Type /StructElem /S /Document /P 11 0 R /K [13 0 R 14 0 R 15 0 R] >>",
          "<< /Type /StructElem /S /P /P 12 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 12 0 R /Pg 5 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 12 0 R /Pg 7 0 R /K 0 >>",
          "<< /Nums [0 [13 0 R] 1 [14 0 R] 2 [15 0 R]] >>",
          FONT,
        ],
        "<< /Title (Padded With Blanks) >>",
      );
    },
    check: (r) => {
      if (r.overallScore === 0) return "blank padding zeroed the document";
      return r.overallScore >= 60 ? null : `scored ${r.overallScore} — blanks over-punished`;
    },
  },
  {
    file: "synthetic-64-canva-h1-forest.pdf",
    truth:
      "Every text box exported as its own top-level heading: five H1s, no hierarchy beneath them. The heading census must read all five; the checker reports the shape honestly.",
    build: () => {
      let content = "";
      for (let i = 0; i < 5; i++)
        content += `/H1 << /MCID ${i} >> BDC\nBT /F1 16 Tf 72 ${740 - i * 30} Td (Section Heading Number ${i + 1}) Tj ET\nEMC\n`;
      content += `/P << /MCID 5 >> BDC\nBT /F1 11 Tf 72 560 Td (${LONG("Body under")}) Tj ET\nEMC\n`;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${Array.from({ length: 6 }, (_, i) => `${9 + i} 0 R`).join(" ")}] >>`,
        FONT,
        `<< /Nums [0 [${Array.from({ length: 6 }, (_, i) => `${9 + i} 0 R`).join(" ")}]] >>`,
      ];
      for (let i = 0; i < 5; i++)
        objs.push(`<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K ${i} >>`);
      objs.push("<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 5 >>");
      return buildPdf(objs, "<< /Title (Heading Forest) >>");
    },
    check: (r) => {
      const m =
        allFindings(r).match(/Found (\d+) heading tags?/i) ??
        allFindings(r).match(/(\d+) heading tag/);
      if (!m) return "no heading census";
      return m[1] === "5" ? null : `census says ${m[1]} of 5 H1s`;
    },
  },
  {
    file: "synthetic-65-canva-story-no-bookmarks.pdf",
    truth:
      "A Canva-style 12-page story export: no bookmarks (now an unscored advisory — no WCAG 2.1 criterion requires them) and no heading tags under a visible 18-pt title on every page (the real 1.3.1 failure, still scored — on the evidence of those titles since 2026-09-02). The grade that remains comes from the law, not the best practice.",
    build: () => {
      const { objs, catalogExtra } = multiPageObjs(12, { visualHeadings: true });
      objs[0] = `<< /Type /Catalog ${catalogExtra} >>`;
      return buildPdf(objs, "<< /Title (Twelve Page Story) >>");
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/Advisory — not scored:.*no bookmarks/is.test(text))
        return "missing bookmarks not reported as advisory";
      const b = cat("bookmarks")(r);
      if (b && b.score !== null && b.score < 100) return `bookmarks scored (${b.score})`;
      return null;
    },
  },
  {
    file: "synthetic-66-canva-vector-decor.pdf",
    truth:
      "Heavy vector decoration — dozens of drawn shapes, none marked — beneath properly tagged text. Unmarked drawing operators are furniture, not content, and must cost nothing.",
    build: () => {
      let decor = "";
      for (let i = 0; i < 40; i++)
        decor += `q 0.9 0.9 0.9 rg ${40 + i * 13} ${100 + (i % 7) * 90} 9 9 re f Q\n`;
      const content =
        decor +
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Annual Highlights) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("This year")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Vector Decoration) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `decor accused: ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `scored ${r.overallScore}`;
    },
  },
  {
    file: "synthetic-67-canva-emoticon-alt.pdf",
    truth:
      "An image whose description is ':-) :-) :-)'. Automation can verify a description EXISTS; whether it is a good one is the human 60-70% — the census must count it, and the product's own coverage disclosure carries the rest.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Photo caption")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 60 0 0 60 72 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 11 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (:-\\) :-\\) :-\\)) >>",
        ],
        "<< /Title (Emoticon Alt Text) >>",
      );
    },
    check: (r) => {
      const alt = cat("alt_text")(r);
      if (!alt) return "no alt_text category";
      if (alt.severity === "Critical" || alt.severity === "Moderate")
        return `present (if silly) alt still accused: ${alt.severity}`;
      return alt.score === null || alt.score >= 89 ? null : `alt_text scored ${alt.score}`;
    },
  },
  {
    file: "synthetic-68-canva-done-right.pdf",
    truth:
      "A Canva-style layout remediated by hand: tagged, titled, language set, headline real text, photo described, shapes artifacted. The checker must recognize the repair — no accusation, high grade.",
    build: () => {
      const content =
        `/Artifact BMC\nq 0.9 0.9 0.9 rg 0 700 612 92 re f Q\nEMC\n` +
        `/H1 << /MCID 0 >> BDC\nBT /F1 22 Tf 72 730 Td (Fall Community Events) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 660 Td (${LONG("Every autumn")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 100 0 0 70 72 540 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> /XObject << /Im1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 10 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 11 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          FONT,
          GRAY_IMG(9),
          "<< /Nums [0 [7 0 R 11 0 R 12 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (Families at last year's fall festival in the park.) >>",
        ],
        "<< /Title (Fall Community Events Guide) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `remediated Canva doc accused of ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `scored ${r.overallScore}`;
    },
  },

  {
    file: "synthetic-69-indesign-untagged-book.pdf",
    truth:
      "InDesign with 'Create Tagged PDF' unchecked: six pages of real text, a proper title, bookmarks, a language — everything EXCEPT tags. Pretty is not accessible; the untagged content must be named.",
    build: () => {
      const pageObj = (i: number) => 3 + i * 2;
      const objs: string[] = [
        "{{CAT}}",
        `<< /Type /Pages /Kids [${Array.from({ length: 6 }, (_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count 6 >>`,
      ];
      for (let i = 0; i < 6; i++) {
        objs.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 15 0 R >> >> /Contents ${4 + i * 2} 0 R >>`,
        );
        objs.push(stream(`BT /F1 11 Tf 72 720 Td (${LONG(`Chapter page ${i + 1}`)}) Tj ET\n`));
      }
      objs.push(FONT); // 15
      objs.push("<< /First 17 0 R /Last 17 0 R /Count 1 >>"); // 16 outlines
      objs.push(`<< /Title (Chapter One) /Parent 16 0 R /Dest [${pageObj(0)} 0 R /Fit] >>`); // 17
      objs[0] =
        "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /Outlines 16 0 R /ViewerPreferences << /DisplayDocTitle true >> >>";
      return buildPdf(objs, "<< /Title (The Untagged Book) >>");
    },
    check: (r) => {
      if (!/outside tagged content|not.*tagged|untagged|no structure/i.test(allFindings(r)))
        return "untagged book not called untagged";
      if (r.overallScore > 79) return `untagged book scored ${r.overallScore} — too kind`;
      return null;
    },
  },
  {
    file: "synthetic-70-indesign-rolemap-styles.pdf",
    truth:
      "InDesign's custom paragraph-style names — Head-A, Body-Text — exported as custom tags with a correct role map. The checker must read through the map: the heading is a heading.",
    build: () => {
      const content =
        `/Head-A << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Program Overview) Tj ET\nEMC\n` +
        `/Body-Text << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("The program")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R /RoleMap << /Head-A /H1 /Body-Text /P >> >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /Head-A /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /Body-Text /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Custom Styles Mapped Right) >>",
      );
    },
    check: (r) => {
      const m =
        allFindings(r).match(/Found (\d+) heading tags?/i) ??
        allFindings(r).match(/(\d+) heading tag/);
      if (!m || m[1] !== "1") return `role-mapped heading not seen (census ${m?.[1] ?? "none"})`;
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      return bad.length ? `accused of ${bad.map((c) => c.id).join(", ")}` : null;
    },
  },
  {
    file: "synthetic-71-indesign-unmapped-tag.pdf",
    truth:
      "A custom tag with NO role-map entry at all — the style was renamed after mapping. An unknown tag must not crash the checker, and the text inside it must not vanish.",
    build: () => {
      const content =
        `/BodyCopy << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Orphan style")}) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Mapped style")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /BodyCopy /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Unmapped Custom Tag) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const t = cat("text_extractability")(r);
      if (t && t.severity === "Critical") return "unknown tag zeroed text extraction";
      return null;
    },
  },
  {
    file: "synthetic-72-indesign-figures-no-alt.pdf",
    truth:
      "Three anchored images whose alt-text panel was never opened — the single most common InDesign miss. The census must read 0 of 3.",
    build: () => {
      let content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Annual report")}) Tj ET\nEMC\n`;
      for (let i = 0; i < 3; i++)
        content += `/Figure << /MCID ${i + 1} >> BDC\nq 60 0 0 60 ${72 + i * 90} 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R 12 0 R 13 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 11 0 R 12 0 R 13 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (Alt Panel Never Opened) >>",
      );
    },
    check: (r) => {
      const m = allFindings(r).match(/(\d+) of (\d+) image\(s\) have alternative text/);
      if (!m) return "no image census line";
      return m[1] === "0" && m[2] === "3" ? null : `census says ${m[0]}`;
    },
  },
  {
    file: "synthetic-73-indesign-master-artifacts.pdf",
    truth:
      "Master-page furniture — running header and page number on all four pages — correctly marked as artifacts, over a properly headed report. Furniture done right must cost nothing.",
    build: () => {
      const pageObj = (i: number) => 3 + i * 2;
      const furniture = (i: number) =>
        `/Artifact << /Type /Pagination /Subtype /Header >> BDC\nBT /F1 9 Tf 72 770 Td (Annual Report 2026) Tj ET\nEMC\n` +
        `/Artifact << /Type /Pagination >> BDC\nBT /F1 9 Tf 530 30 Td (Page ${i + 1}) Tj ET\nEMC\n`;
      const objs: string[] = [
        "{{CAT}}",
        `<< /Type /Pages /Kids [${Array.from({ length: 4 }, (_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count 4 >>`,
      ];
      const p1 =
        furniture(0) +
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 730 Td (Findings Overview) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("Body page 1")}) Tj ET\nEMC\n`;
      objs.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 19 0 R >> >> /Contents 4 0 R /StructParents 0 >>`,
      );
      objs.push(stream(p1));
      for (let i = 1; i < 4; i++) {
        const content =
          furniture(i) +
          `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG(`Body page ${i + 1}`)}) Tj ET\nEMC\n`;
        objs.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 19 0 R >> >> /Contents ${4 + i * 2} 0 R /StructParents ${i} >>`,
        );
        objs.push(stream(content));
      }
      objs.push("<< /Type /StructTreeRoot /K 12 0 R /ParentTree 18 0 R >>"); // 11
      objs.push(
        "<< /Type /StructElem /S /Document /P 11 0 R /K [13 0 R 14 0 R 15 0 R 16 0 R 17 0 R] >>",
      ); // 12
      objs.push(`<< /Type /StructElem /S /H1 /P 12 0 R /Pg ${pageObj(0)} 0 R /K 0 >>`); // 13
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(0)} 0 R /K 1 >>`); // 14
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(1)} 0 R /K 0 >>`); // 15
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(2)} 0 R /K 0 >>`); // 16
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(3)} 0 R /K 0 >>`); // 17
      objs.push("<< /Nums [0 [13 0 R 14 0 R] 1 [15 0 R] 2 [16 0 R] 3 [17 0 R]] >>"); // 18
      objs.push(FONT); // 19
      objs[0] =
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 11 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>";
      return buildPdf(objs, "<< /Title (Master Page Furniture) >>");
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `artifacted furniture accused: ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `scored ${r.overallScore}`;
    },
  },
  {
    file: "synthetic-74-indesign-toc-unlinked.pdf",
    truth:
      "A table-of-contents page with dotted leaders as plain text and no links anywhere in the document. With no links present, the link check must count as passing — never 'not applicable, so penalized'.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 16 Tf 72 740 Td (Contents) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (Chapter One . . . . . . . . 3) Tj ET\nEMC\n` +
        `/P << /MCID 2 >> BDC\nBT /F1 11 Tf 72 680 Td (Chapter Two . . . . . . . . 9) Tj ET\nEMC\n` +
        `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 640 Td (${LONG("Preface")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R 11 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R 11 0 R 12 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (Unlinked Contents Page) >>",
      );
    },
    check: (r) => {
      const c = cat("link_quality")(r);
      if (!c) return "no link category";
      if (c.score !== null && c.score < 100) return `no links, yet link score ${c.score}`;
      if (c.severity === "Critical" || c.severity === "Moderate")
        return `no links, yet accused: ${c.severity}`;
      return null;
    },
  },
  {
    file: "synthetic-75-indesign-toc-linked.pdf",
    truth:
      "The same contents page done right: each line a real tagged link with descriptive text, jumping inside the document. Descriptive internal links must pass clean.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 16 Tf 72 740 Td (Contents) Tj ET\nEMC\n` +
        `/Link << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (Chapter One: Getting Started) Tj ET\nEMC\n` +
        `/P << /MCID 2 >> BDC\nBT /F1 11 Tf 72 640 Td (${LONG("Preface")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [10 0 R] >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 11 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 11 0 R 12 0 R]] >>",
          FONT,
          "<< /Type /Annot /Subtype /Link /Rect [72 697 280 713] /Dest [3 0 R /Fit] /F 4 /StructParent 1 >>",
          "<< /Type /StructElem /S /Link /P 6 0 R /Pg 3 0 R /K [1 << /Type /OBJR /Obj 10 0 R >>] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 2 >>",
        ],
        "<< /Title (Linked Contents Page) >>",
      );
    },
    check: (r) => {
      const c = cat("link_quality")(r);
      if (c && (c.severity === "Critical" || c.severity === "Moderate"))
        return `descriptive internal link accused: ${c.severity}`;
      const bad = r.categories.filter((x) => x.severity === "Critical");
      return bad.length ? `accused of ${bad.map((x) => x.id).join(", ")}` : null;
    },
  },
  {
    file: "synthetic-76-indesign-bold-not-th.pdf",
    truth:
      "A ruled table whose header row is merely styled to stand out — every cell exported as a data cell, the way InDesign exports a table nobody marked up. A header you can only see is not a header; the table must be dinged. (Ruled since 2026-10-06, as InDesign tables are by default: a table that draws nothing is a layout grid, as in Word — see traps 193/194.)",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Budget table")}) Tj ET\nEMC\n` +
        `/TD << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (Category) Tj ET\nEMC\n` +
        `/TD << /MCID 2 >> BDC\nBT /F1 11 Tf 200 700 Td (Amount) Tj ET\nEMC\n` +
        `/TD << /MCID 3 >> BDC\nBT /F1 10 Tf 72 680 Td (Training) Tj ET\nEMC\n` +
        `/TD << /MCID 4 >> BDC\nBT /F1 10 Tf 200 680 Td (12,400) Tj ET\nEMC\n` +
        RULES(66, 300, [716, 694, 674]);
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R] >>",
          "<< /Type /StructElem /S /TR /P 11 0 R /K [13 0 R 14 0 R] >>",
          FONT,
          "<< /Nums [0 [10 0 R 13 0 R 14 0 R 15 0 R 16 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [7 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /TR /P 11 0 R /K [15 0 R 16 0 R] >>",
          "<< /Type /StructElem /S /TD /P 7 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /TD /P 7 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 4 >>",
        ],
        "<< /Title (Bold Is Not A Header) >>",
      );
    },
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  {
    file: "synthetic-77-indesign-threaded-reverse.pdf",
    truth:
      "Threaded text frames exported with tags in the opposite order from the paint order. Disagreement between the two orders must not crash the checker or lose either paragraph.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Second frame")}) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("First frame")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 10 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Threaded Frames Reversed) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const t = cat("text_extractability")(r);
      if (t && t.severity === "Critical") return "reversed thread order zeroed extraction";
      return null;
    },
  },
  {
    file: "synthetic-78-indesign-spread-page.pdf",
    truth:
      "A facing-page spread exported as one double-wide page, 1224 by 792. An unusual canvas is not a defect; a tagged spread must pass like any other page.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Center Spread) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Left side")}) Tj ET\nEMC\n` +
        `/P << /MCID 2 >> BDC\nBT /F1 11 Tf 700 690 Td (${LONG("Right side")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1224 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R 11 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R 11 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 2 >>",
        ],
        "<< /Title (Facing Page Spread) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `spread accused: ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `spread scored ${r.overallScore}`;
    },
  },
  {
    file: "synthetic-79-indesign-dangling-bookmark.pdf",
    truth:
      "A bookmark pointing at a page that was deleted after the bookmarks were made. A dead bookmark must not crash the checker; the report must still finish.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Live page")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /Outlines 9 0 R /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [11 0 R] >>",
          "<< /Nums [0 [11 0 R]] >>",
          FONT,
          "<< /First 10 0 R /Last 10 0 R /Count 1 >>",
          "<< /Title (Deleted Chapter) /Parent 9 0 R /Dest [99 0 R /Fit] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Dead Bookmark) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      return cat("bookmarks")(r) ? null : "bookmarks category vanished";
    },
  },
  {
    file: "synthetic-80-indesign-figure-caption.pdf",
    truth:
      "A described figure grouped with its caption, the way InDesign exports an anchored image with a caption frame. The pairing is correct and must pass clean.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Field notes")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 80 0 0 60 72 620 cm /Im1 Do Q\nEMC\n` +
        `/Caption << /MCID 2 >> BDC\nBT /F1 9 Tf 72 605 Td (Figure 1: The survey site at dawn.) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 12 0 R 13 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Div /P 6 0 R /K [12 0 R 13 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 11 0 R /Pg 3 0 R /K 1 /Alt (The survey site photographed at dawn.) >>",
          "<< /Type /StructElem /S /Caption /P 11 0 R /Pg 3 0 R /K 2 >>",
        ],
        "<< /Title (Figure With Caption) >>",
      );
    },
    check: (r) => {
      const alt = cat("alt_text")(r);
      if (alt && (alt.severity === "Critical" || alt.severity === "Moderate"))
        return `captioned, described figure accused: ${alt.severity}`;
      const bad = r.categories.filter((c) => c.severity === "Critical");
      return bad.length ? `accused of ${bad.map((c) => c.id).join(", ")}` : null;
    },
  },
  {
    file: "synthetic-81-indesign-span-explosion.pdf",
    truth:
      "One paragraph shattered into 120 style-run spans — InDesign's character-style confetti. Fragmentation must not crash the checker or zero the text.",
    build: () => {
      let content = "";
      const spanRefs: string[] = [];
      for (let i = 0; i < 120; i++) {
        content += `/Span << /MCID ${i} >> BDC\nBT /F1 10 Tf ${72 + (i % 12) * 42} ${740 - Math.floor(i / 12) * 16} Td (word${i}) Tj ET\nEMC\n`;
        spanRefs.push(`${9 + i} 0 R`);
      }
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${129} 0 R] >>`,
        FONT,
        `<< /Nums [0 [${Array.from({ length: 120 }, (_, i) => `${9 + i} 0 R`).join(" ")}]] >>`,
      ];
      for (let i = 0; i < 120; i++)
        objs.push(`<< /Type /StructElem /S /Span /P 129 0 R /Pg 3 0 R /K ${i} >>`);
      objs.push(`<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K [${spanRefs.join(" ")}] >>`);
      return buildPdf(objs, "<< /Title (Style Run Confetti) >>");
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const t = cat("text_extractability")(r);
      if (t && t.severity === "Critical") return "span confetti zeroed extraction";
      return null;
    },
  },
  {
    file: "synthetic-82-indesign-empty-frames.pdf",
    truth:
      "Two headings whose text frames were emptied during a late edit, still exported as heading tags with nothing inside. Empty headings must be named.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 740 Td (Quarterly Update) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 710 Td (${LONG("The quarter")}) Tj ET\nEMC\n` +
        `/H2 << /MCID 2 >> BDC\nEMC\n` +
        `/H2 << /MCID 3 >> BDC\nEMC\n` +
        `/H2 << /MCID 4 >> BDC\nBT /F1 14 Tf 72 650 Td (Spending Detail) Tj ET\nEMC\n` +
        `/P << /MCID 5 >> BDC\nBT /F1 11 Tf 72 620 Td (${LONG("Spending rose")}) Tj ET\nEMC\n`;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${Array.from({ length: 6 }, (_, i) => `${9 + i} 0 R`).join(" ")}] >>`,
        FONT,
        `<< /Nums [0 [${Array.from({ length: 6 }, (_, i) => `${9 + i} 0 R`).join(" ")}]] >>`,
        "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        "<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K 2 >>",
        "<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K 3 >>",
        "<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K 4 >>",
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 5 >>",
      ];
      return buildPdf(objs, "<< /Title (Emptied Heading Frames) >>");
    },
    check: (r) =>
      /carry no text at all/i.test(allFindings(r)) ? null : "emptied heading frames not named",
  },
  {
    file: "synthetic-83-indesign-crop-marks.pdf",
    truth:
      "A print-shop export: crop marks drawn outside the crop box, live content inside it. Printer's marks must not confuse the reading of the real page.",
    build: () => {
      const marks =
        `q 0 0 0 RG 0.5 w 18 36 m 18 6 l S 36 18 m 6 18 l S Q\n` +
        `q 0 0 0 RG 0.5 w 594 756 m 594 786 l S 576 774 m 606 774 l S Q\n`;
      const content =
        marks +
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Print Ready Flyer) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Come celebrate")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /CropBox [36 36 576 756] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Print Ready Flyer) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `crop marks accused: ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `scored ${r.overallScore}`;
    },
  },
  {
    file: "synthetic-84-indesign-form-xobject-text.pdf",
    truth:
      "A reusable drawing object with untagged text inside it, placed beside properly tagged text — the shape a placed snippet exports as. It must not crash the checker, and the tagged text must survive.",
    build: () => {
      const inner = `BT /F1 10 Tf 4 4 Td (Inside a placed object with more words to read) Tj ET\n`;
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Main story")}) Tj ET\nEMC\n` +
        `q 1 0 0 1 72 600 cm /Fx1 Do Q\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Fx1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R] >>",
          FONT,
          `<< /Type /XObject /Subtype /Form /BBox [0 0 300 20] /Resources << /Font << /F1 7 0 R >> >> /Length ${inner.length} >>\nstream\n${inner}endstream`,
          "<< /Nums [0 [10 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Placed Object Text) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const t = cat("text_extractability")(r);
      if (t && t.severity === "Critical") return "placed object zeroed extraction";
      return null;
    },
  },
  {
    file: "synthetic-85-indesign-soft-hyphens.pdf",
    truth:
      "Justified text riddled with soft hyphens at line breaks. Typographic hyphenation must not zero extraction or crash the reading of words.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (The commis\\255sion recom\\255mends a compre\\255hensive re\\255view of the pro\\255gram and its out\\255comes across every re\\255gion this year.) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Plain second paragraph")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 10 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Hyphenated Justified Text) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const t = cat("text_extractability")(r);
      if (t && (t.severity === "Critical" || t.severity === "Moderate"))
        return `soft hyphens accused: ${t.severity}`;
      return null;
    },
  },
  {
    file: "synthetic-86-indesign-done-right.pdf",
    truth:
      "InDesign at its best: mapped styles, a described anchored image, a linked contents line, bookmarks, title display, tab order. The checker must recognize professional work.",
    build: () => {
      const content =
        `/Head-A << /MCID 0 >> BDC\nBT /F1 20 Tf 72 740 Td (Program Handbook) Tj ET\nEMC\n` +
        `/Body-Text << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("This handbook")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 80 0 0 60 72 600 cm /Im1 Do Q\nEMC\n` +
        `/Link << /MCID 3 >> BDC\nBT /F1 11 Tf 72 560 Td (Read the appendix on reporting) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> /Outlines 12 0 R >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> /XObject << /Im1 9 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [10 0 R] /Tabs /S >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 11 0 R /RoleMap << /Head-A /H1 /Body-Text /P >> >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 14 0 R 15 0 R 16 0 R] >>",
          "<< /Type /StructElem /S /Head-A /P 6 0 R /Pg 3 0 R /K 0 >>",
          FONT,
          GRAY_IMG(9),
          "<< /Type /Annot /Subtype /Link /Rect [72 557 300 573] /Dest [3 0 R /Fit] /F 4 /StructParent 1 >>",
          "<< /Nums [0 [7 0 R 14 0 R 15 0 R 16 0 R]] >>",
          "<< /First 13 0 R /Last 13 0 R /Count 1 >>",
          "<< /Title (Program Handbook) /Parent 12 0 R /Dest [3 0 R /Fit] >>",
          "<< /Type /StructElem /S /Body-Text /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (Staff assisting a visitor at the front desk.) >>",
          "<< /Type /StructElem /S /Link /P 6 0 R /Pg 3 0 R /K [3 << /Type /OBJR /Obj 10 0 R >>] >>",
        ],
        "<< /Title (Program Handbook) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `professional export accused: ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `scored ${r.overallScore}`;
    },
  },

  {
    file: "synthetic-87-word-rasterized-effects.pdf",
    truth:
      "Word's export of a title with text effects: each styled line becomes a picture of words, one image per line, over real body text. The checker must say the lettering may not be real text.",
    build: () => {
      const content =
        `/Figure << /MCID 0 >> BDC\nq 420 0 0 15 72 740 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 420 0 0 15 72 720 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 420 0 0 15 72 700 cm /Im1 Do Q\nEMC\n` +
        `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 660 Td (${LONG("Meeting agenda")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R 12 0 R 13 0 R] >>",
          FONT,
          `<< /Type /XObject /Subtype /Image /Width 600 /Height 21 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 12600 >>\nstream\n${"x".repeat(12600)}endstream`,
          "<< /Nums [0 [10 0 R 11 0 R 12 0 R 13 0 R]] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (Styled Title Rasterized) >>",
      );
    },
    check: (r) =>
      /shaped like lines of writing|Lettering May Not Be Real Text/i.test(allFindings(r))
        ? null
        : "line-shaped images not called possible lettering",
  },
  {
    file: "synthetic-88-word-whitespace-table.pdf",
    truth:
      "A 'table' drawn with spaces — columns aligned by whitespace inside ordinary paragraphs, no table tag anywhere. The checker must not hallucinate a table where none is declared.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 10 Tf 72 740 Td (Category        Amount     Change) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 10 Tf 72 720 Td (Training        12,400     +8 percent) Tj ET\nEMC\n` +
        `/P << /MCID 2 >> BDC\nBT /F1 10 Tf 72 700 Td (Outreach        9,100      -2 percent) Tj ET\nEMC\n` +
        `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 660 Td (${LONG("Notes on the figures")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R 11 0 R 12 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 10 0 R 11 0 R 12 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (Whitespace Columns) >>",
      );
    },
    check: (r) => {
      const c = cat("table_markup")(r);
      if (c && c.score !== null && c.score < 100)
        return `no declared table, yet table score ${c.score}`;
      const bad = r.categories.filter((x) => x.severity === "Critical");
      return bad.length ? `accused of ${bad.map((x) => x.id).join(", ")}` : null;
    },
  },
  {
    file: "synthetic-89-word-boilerplate-alt.pdf",
    truth:
      "Word's auto-generated description: 'A picture containing text, screenshot'. Automation can verify a description exists; judging whether it says anything useful is the human share of the work — the report's own coverage disclosure carries that.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Quarterly memo")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 80 0 0 60 72 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 11 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (A picture containing text, screenshot) >>",
        ],
        "<< /Title (Auto Generated Description) >>",
      );
    },
    check: (r) => {
      const alt = cat("alt_text")(r);
      if (!alt) return "no alt_text category";
      if (alt.severity === "Critical" || alt.severity === "Moderate")
        return `present boilerplate alt accused: ${alt.severity}`;
      return null;
    },
  },
  {
    file: "synthetic-90-word-empty-spacers.pdf",
    truth:
      "Sixteen empty paragraphs used as vertical spacing between six real ones — the Enter-key school of layout. Spacer paragraphs must not crash, distort, or zero the report.",
    build: () => {
      let content = `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 750 Td (Spacing By Enter Key) Tj ET\nEMC\n`;
      const refs: string[] = ["9 0 R"];
      let mcid = 1;
      for (let i = 0; i < 6; i++) {
        content += `/P << /MCID ${mcid} >> BDC\nBT /F1 11 Tf 72 ${720 - i * 60} Td (${LONG(`Real paragraph ${i + 1}`)}) Tj ET\nEMC\n`;
        refs.push(`${10 + i} 0 R`);
        mcid++;
        for (let j = 0; j < 3 && i < 5; j++) {
          content += `/P << /MCID ${mcid} >> BDC\nEMC\n`;
          refs.push(`${16 + i * 3 + j} 0 R`);
          mcid++;
        }
      }
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${refs.join(" ")}] >>`,
        FONT,
        `<< /Nums [0 [${refs.join(" ")}]] >>`,
        "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
      ];
      let m2 = 1;
      const spacerObjs: string[] = [];
      for (let i = 0; i < 6; i++) {
        objs.push(`<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K ${m2} >>`);
        m2++;
        for (let j = 0; j < 3 && i < 5; j++) {
          spacerObjs.push(`<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K ${m2} >>`);
          m2++;
        }
      }
      return buildPdf([...objs, ...spacerObjs], "<< /Title (Spacing By Enter Key) >>");
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      if (r.overallScore === 0) return "spacer paragraphs zeroed the document";
      const bad = r.categories.filter((c) => c.severity === "Critical");
      return bad.length ? `accused of ${bad.map((c) => c.id).join(", ")}` : null;
    },
  },
  {
    file: "synthetic-91-word-track-changes.pdf",
    truth:
      "Review leftovers: a highlight and a popup comment shipped in the final PDF. Non-link annotations must not crash the checker or be mistaken for links.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 740 Td (Final Draft) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("The reviewed text")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [9 0 R 10 0 R] >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 11 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          FONT,
          "<< /Type /Annot /Subtype /Highlight /Rect [72 697 220 713] /QuadPoints [72 713 220 713 72 697 220 697] /C [1 1 0] /T (Reviewer 1) /Contents (Please verify this number.) >>",
          "<< /Type /Annot /Subtype /Popup /Rect [400 640 560 700] /Parent 9 0 R >>",
          "<< /Nums [0 [7 0 R 12 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Final Draft With Comments) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const c = cat("link_quality")(r);
      if (c && (c.severity === "Critical" || c.severity === "Moderate"))
        return `comments mistaken for links: ${c.severity}`;
      return null;
    },
  },
  {
    file: "synthetic-92-word-styles-good.pdf",
    truth:
      "Word used correctly: real heading styles exported as a clean H1, H2, H3 ladder. The census must read all three, and nothing may be accused.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 20 Tf 72 750 Td (Policy Manual) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("This manual")}) Tj ET\nEMC\n` +
        `/H2 << /MCID 2 >> BDC\nBT /F1 15 Tf 72 680 Td (Hiring Procedures) Tj ET\nEMC\n` +
        `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 650 Td (${LONG("Hiring begins")}) Tj ET\nEMC\n` +
        `/H3 << /MCID 4 >> BDC\nBT /F1 13 Tf 72 610 Td (Interview Panels) Tj ET\nEMC\n` +
        `/P << /MCID 5 >> BDC\nBT /F1 11 Tf 72 580 Td (${LONG("Panels include")}) Tj ET\nEMC\n`;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${Array.from({ length: 6 }, (_, i) => `${9 + i} 0 R`).join(" ")}] >>`,
        FONT,
        `<< /Nums [0 [${Array.from({ length: 6 }, (_, i) => `${9 + i} 0 R`).join(" ")}]] >>`,
        "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        "<< /Type /StructElem /S /H2 /P 6 0 R /Pg 3 0 R /K 2 >>",
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
        "<< /Type /StructElem /S /H3 /P 6 0 R /Pg 3 0 R /K 4 >>",
        "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 5 >>",
      ];
      return buildPdf(objs, "<< /Title (Policy Manual) >>");
    },
    check: (r) => {
      const m =
        allFindings(r).match(/Found (\d+) heading tags?/i) ??
        allFindings(r).match(/(\d+) heading tag/);
      if (!m || m[1] !== "3") return `heading census says ${m?.[1] ?? "none"} of 3`;
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      return bad.length ? `styled Word doc accused: ${bad.map((c) => c.id).join(", ")}` : null;
    },
  },
  {
    file: "synthetic-93-word-fake-and-real-list.pdf",
    truth:
      "A real tagged list beside a hand-typed dash 'list' on the same page. Having done it right once does not excuse the fake one; the dash habit must still be named.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Two lists")}) Tj ET\nEMC\n` +
        `/LBody << /MCID 1 >> BDC\nBT /F1 11 Tf 90 700 Td (First real item in the list) Tj ET\nEMC\n` +
        `/LBody << /MCID 2 >> BDC\nBT /F1 11 Tf 90 680 Td (Second real item in the list) Tj ET\nEMC\n` +
        `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 640 Td (- typed dash item one) Tj ET\nEMC\n` +
        `/P << /MCID 4 >> BDC\nBT /F1 11 Tf 72 620 Td (- typed dash item two) Tj ET\nEMC\n` +
        `/P << /MCID 5 >> BDC\nBT /F1 11 Tf 72 600 Td (- typed dash item three) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R 15 0 R 16 0 R 17 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 13 0 R 14 0 R 15 0 R 16 0 R 17 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /L /P 6 0 R /K [11 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /LI /P 10 0 R /K 13 0 R >>",
          "<< /Type /StructElem /S /LI /P 10 0 R /K 14 0 R >>",
          "<< /Type /StructElem /S /LBody /P 11 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /LBody /P 12 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 4 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 5 >>",
        ],
        "<< /Title (Real And Fake Lists) >>",
      );
    },
    check: (r) => (/list/i.test(allFindings(r)) ? null : "typed dash list not named"),
  },
  {
    file: "synthetic-94-word-merged-cells.pdf",
    truth:
      "A table with a merged header spanning two columns — Word's everyday layout. Cell spans must not crash the checker, and the properly headed table must not be zeroed.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Span table")}) Tj ET\nEMC\n` +
        `/TH << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (Budget by Quarter) Tj ET\nEMC\n` +
        `/TH << /MCID 2 >> BDC\nBT /F1 10 Tf 72 680 Td (Q1) Tj ET\nEMC\n` +
        `/TH << /MCID 3 >> BDC\nBT /F1 10 Tf 200 680 Td (Q2) Tj ET\nEMC\n` +
        `/TD << /MCID 4 >> BDC\nBT /F1 10 Tf 72 660 Td (4,100) Tj ET\nEMC\n` +
        `/TD << /MCID 5 >> BDC\nBT /F1 10 Tf 200 660 Td (5,300) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 14 0 R 15 0 R 16 0 R 17 0 R 18 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [11 0 R 12 0 R 13 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [14 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [15 0 R 16 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [17 0 R 18 0 R] >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 1 /A << /O /Table /Scope /Column /ColSpan 2 >> >>",
          "<< /Type /StructElem /S /TH /P 12 0 R /Pg 3 0 R /K 2 /A << /O /Table /Scope /Column >> >>",
          "<< /Type /StructElem /S /TH /P 12 0 R /Pg 3 0 R /K 3 /A << /O /Table /Scope /Column >> >>",
          "<< /Type /StructElem /S /TD /P 13 0 R /Pg 3 0 R /K 4 >>",
          "<< /Type /StructElem /S /TD /P 13 0 R /Pg 3 0 R /K 5 >>",
        ],
        "<< /Title (Merged Header Table) >>",
      );
    },
    check: (r) => {
      if (!r.grade) return "no grade computed";
      const c = cat("table_markup")(r);
      if (!c) return "no table category";
      if (c.severity === "Critical") return "merged header zeroed the table";
      return null;
    },
  },
  {
    file: "synthetic-95-word-info-title-only.pdf",
    truth:
      "A title stored only in the classic metadata slot, no modern XMP packet — how older Word saves. A title is a title; it must not be reported missing.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 720 Td (Records Retention Memo) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 690 Td (${LONG("Retention rules")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 10 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [7 0 R 10 0 R]] >>",
          FONT,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
        ],
        "<< /Title (Records Retention Memo) >>",
      );
    },
    check: (r) =>
      /No document title found in metadata/i.test(allFindings(r))
        ? "an Info-dictionary title was reported missing"
        : null,
  },
  {
    file: "synthetic-96-word-print-to-pdf.pdf",
    truth:
      "'Print to PDF' instead of exporting: no tags, no title, no language — three losses in one habit, and all three must be named on one report.",
    build: () => {
      const content =
        `BT /F1 16 Tf 72 740 Td (Staff Announcement) Tj ET\n` +
        `BT /F1 11 Tf 72 700 Td (${LONG("Please note")}) Tj ET\n` +
        `BT /F1 11 Tf 72 680 Td (${LONG("Also note")}) Tj ET\n`;
      return buildPdf([
        "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        stream(content),
        FONT,
      ]);
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/outside tagged content|not.*tagged|untagged|no structure/i.test(text))
        return "untagged printout not called untagged";
      if (!/No document title found in metadata/i.test(text)) return "missing title not named";
      if (!/No language declaration found/i.test(text)) return "missing language not named";
      return null;
    },
  },
  {
    file: "synthetic-97-word-done-right.pdf",
    truth:
      "Word used the way the training says: styles for headings, a described picture, a real list, a properly headed table, title and language set. Ordinary care must earn a high grade.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 20 Tf 72 750 Td (Office Move Guide) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("We are moving")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 80 0 0 60 72 620 cm /Im1 Do Q\nEMC\n` +
        `/LBody << /MCID 3 >> BDC\nBT /F1 11 Tf 90 580 Td (Pack your desk by Friday) Tj ET\nEMC\n` +
        `/LBody << /MCID 4 >> BDC\nBT /F1 11 Tf 90 560 Td (Label every box with your floor) Tj ET\nEMC\n` +
        `/TH << /MCID 5 >> BDC\nBT /F1 10 Tf 72 520 Td (Floor) Tj ET\nEMC\n` +
        `/TH << /MCID 6 >> BDC\nBT /F1 10 Tf 200 520 Td (Move Date) Tj ET\nEMC\n` +
        `/TD << /MCID 7 >> BDC\nBT /F1 10 Tf 72 500 Td (Third) Tj ET\nEMC\n` +
        `/TD << /MCID 8 >> BDC\nBT /F1 10 Tf 200 500 Td (October 12) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [10 0 R 11 0 R 12 0 R 13 0 R 18 0 R] >>",
          FONT,
          GRAY_IMG(8),
          "<< /Nums [0 [10 0 R 11 0 R 12 0 R 16 0 R 17 0 R 21 0 R 22 0 R 23 0 R 24 0 R]] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (A map of the third floor with numbered zones.) >>",
          "<< /Type /StructElem /S /L /P 6 0 R /K [14 0 R 15 0 R] >>",
          "<< /Type /StructElem /S /LI /P 13 0 R /K 16 0 R >>",
          "<< /Type /StructElem /S /LI /P 13 0 R /K 17 0 R >>",
          "<< /Type /StructElem /S /LBody /P 14 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /LBody /P 15 0 R /Pg 3 0 R /K 4 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [19 0 R 20 0 R] >>",
          "<< /Type /StructElem /S /TR /P 18 0 R /K [21 0 R 22 0 R] >>",
          "<< /Type /StructElem /S /TR /P 18 0 R /K [23 0 R 24 0 R] >>",
          "<< /Type /StructElem /S /TH /P 19 0 R /Pg 3 0 R /K 5 /A << /O /Table /Scope /Column >> >>",
          "<< /Type /StructElem /S /TH /P 19 0 R /Pg 3 0 R /K 6 /A << /O /Table /Scope /Column >> >>",
          "<< /Type /StructElem /S /TD /P 20 0 R /Pg 3 0 R /K 7 >>",
          "<< /Type /StructElem /S /TD /P 20 0 R /Pg 3 0 R /K 8 >>",
        ],
        "<< /Title (Office Move Guide) >>",
      );
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `careful Word doc accused: ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `scored ${r.overallScore}`;
    },
  },
  {
    file: "synthetic-98-tool-soup.pdf",
    truth:
      "Three tools' habits stapled into one file: a Canva-style untagged art page, an InDesign-style mapped page with an undescribed image, a Word-style body. One report must catch the untagged page AND the missing description together.",
    build: () => {
      const pgRes = (extra: string) => `/Resources << /Font << /F1 12 0 R >> ${extra}>> `;
      const p1 =
        `q 306 0 0 200 0 592 cm /Im1 Do Q\n` +
        `BT /F1 20 Tf 72 540 Td (Big Untagged Splash Page) Tj ET\n` +
        `BT /F1 11 Tf 72 500 Td (${LONG("Painted outside any tag")}) Tj ET\n`;
      const p2 =
        `/Head-A << /MCID 0 >> BDC\nBT /F1 16 Tf 72 740 Td (Mapped Section) Tj ET\nEMC\n` +
        `/Body-Text << /MCID 1 >> BDC\nBT /F1 11 Tf 72 710 Td (${LONG("Mapped body")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 60 0 0 60 72 600 cm /Im1 Do Q\nEMC\n`;
      const p3 = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Ordinary final page")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 9 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>",
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ${pgRes("/XObject << /Im1 13 0 R >> ")}/Contents 6 0 R >>`,
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ${pgRes("/XObject << /Im1 13 0 R >> ")}/Contents 7 0 R /StructParents 0 >>`,
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ${pgRes("")}/Contents 8 0 R /StructParents 1 >>`,
          stream(p1),
          stream(p2),
          stream(p3),
          "<< /Type /StructTreeRoot /K 10 0 R /ParentTree 11 0 R /RoleMap << /Head-A /H1 /Body-Text /P >> >>",
          "<< /Type /StructElem /S /Document /P 9 0 R /K [14 0 R 15 0 R 16 0 R 17 0 R] >>",
          "<< /Nums [0 [14 0 R 15 0 R 16 0 R] 1 [17 0 R]] >>",
          FONT,
          GRAY_IMG(13),
          "<< /Type /StructElem /S /Head-A /P 10 0 R /Pg 4 0 R /K 0 >>",
          "<< /Type /StructElem /S /Body-Text /P 10 0 R /Pg 4 0 R /K 1 >>",
          "<< /Type /StructElem /S /Figure /P 10 0 R /Pg 4 0 R /K 2 >>",
          "<< /Type /StructElem /S /P /P 10 0 R /Pg 5 0 R /K 0 >>",
        ],
        "<< /Title (Three Tools One File) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/outside tagged content|not.*tagged|untagged|Outside the Tag Structure/i.test(text))
        return "untagged splash page not caught";
      const m = text.match(/(\d+) of (\d+) image\(s\) have alternative text/);
      if (!m) return "no image census — undescribed figure missed";
      if (r.overallScore > 79) return `tool soup scored ${r.overallScore} — too kind`;
      return null;
    },
  },
  {
    file: "synthetic-99-remediated-brochure.pdf",
    truth:
      "A four-page brochure that has been through remediation: heading on the first page, described figure, a linked and labeled navigation line, clean paragraphs throughout. Repair must be recognized across a whole document, not just a single page.",
    build: () => {
      const pageObj = (i: number) => 3 + i * 2;
      const objs: string[] = [
        "{{CAT}}",
        `<< /Type /Pages /Kids [${Array.from({ length: 4 }, (_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count 4 >>`,
      ];
      const p1 =
        `/H1 << /MCID 0 >> BDC\nBT /F1 20 Tf 72 740 Td (Community Services Brochure) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("Our services")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 80 0 0 60 72 600 cm /Im1 Do Q\nEMC\n`;
      objs.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 16 0 R >> /XObject << /Im1 17 0 R >> >> /Contents 4 0 R /StructParents 0 >>`,
      );
      objs.push(stream(p1));
      for (let i = 1; i < 4; i++) {
        objs.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 16 0 R >> >> /Contents ${4 + i * 2} 0 R /StructParents ${i} >>`,
        );
        objs.push(
          stream(
            `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG(`Service area ${i}`)}) Tj ET\nEMC\n`,
          ),
        );
      }
      objs.push("<< /Type /StructTreeRoot /K 12 0 R /ParentTree 15 0 R >>"); // 11
      objs.push(
        "<< /Type /StructElem /S /Document /P 11 0 R /K [13 0 R 14 0 R 18 0 R 19 0 R 20 0 R 21 0 R] >>",
      ); // 12
      objs.push(`<< /Type /StructElem /S /H1 /P 12 0 R /Pg ${pageObj(0)} 0 R /K 0 >>`); // 13
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(0)} 0 R /K 1 >>`); // 14
      objs.push("<< /Nums [0 [13 0 R 14 0 R 18 0 R] 1 [19 0 R] 2 [20 0 R] 3 [21 0 R]] >>"); // 15
      objs.push(FONT); // 16
      objs.push(GRAY_IMG(17)); // 17
      objs.push(
        `<< /Type /StructElem /S /Figure /P 12 0 R /Pg ${pageObj(0)} 0 R /K 2 /Alt (Staff greeting families at the service center.) >>`,
      ); // 18
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(1)} 0 R /K 0 >>`); // 19
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(2)} 0 R /K 0 >>`); // 20
      objs.push(`<< /Type /StructElem /S /P /P 12 0 R /Pg ${pageObj(3)} 0 R /K 0 >>`); // 21
      objs[0] =
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 11 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>";
      return buildPdf(objs, "<< /Title (Community Services Brochure) >>");
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      if (bad.length) return `remediated brochure accused: ${bad.map((c) => c.id).join(", ")}`;
      return r.overallScore >= 89 ? null : `scored ${r.overallScore}`;
    },
  },
  {
    file: "synthetic-100-the-hundredth.pdf",
    truth:
      "Trap number one hundred does everything right — headings, a described figure, directed table headers, a labeled tagged form field, tab order, title, language. The hundredth answer, like the first, must be exactly 100 out of 100.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 750 Td (One Hundred Documents) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("The hundredth trap")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 40 0 0 40 72 640 cm /Im1 Do Q\nEMC\n` +
        `/TH << /MCID 3 >> BDC\nBT /F1 10 Tf 72 580 Td (Batch) Tj ET\nEMC\n` +
        `/TH << /MCID 4 >> BDC\nBT /F1 10 Tf 162 580 Td (Documents) Tj ET\nEMC\n` +
        `/TD << /MCID 5 >> BDC\nBT /F1 10 Tf 72 560 Td (Four) Tj ET\nEMC\n` +
        `/TD << /MCID 6 >> BDC\nBT /F1 10 Tf 162 560 Td (Fifty) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> /AcroForm << /Fields [17 0 R] >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 15 0 R >> /XObject << /Im1 16 0 R >> >> /Contents 4 0 R /StructParents 0 /Annots [17 0 R] /Tabs /S >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 14 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 18 0 R 9 0 R 19 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [10 0 R 11 0 R] >>",
          "<< /Type /StructElem /S /TR /P 9 0 R /K [12 0 R 13 0 R] >>",
          "<< /Type /StructElem /S /TR /P 9 0 R /K [20 0 R 21 0 R] >>",
          "<< /Type /StructElem /S /TH /P 10 0 R /Pg 3 0 R /K 3 /A << /O /Table /Scope /Column >> >>",
          "<< /Type /StructElem /S /TH /P 10 0 R /Pg 3 0 R /K 4 /A << /O /Table /Scope /Column >> >>",
          "<< /Nums [0 [7 0 R 8 0 R 18 0 R 12 0 R 13 0 R 20 0 R 21 0 R]] >>",
          FONT,
          GRAY_IMG(16),
          "<< /Type /Annot /Subtype /Widget /FT /Tx /T (batch_number) /TU (Which batch is this document from) /Rect [72 500 300 520] /F 4 /P 3 0 R /StructParent 1 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (A gray square marking the hundredth trap document.) >>",
          "<< /Type /StructElem /S /Form /P 6 0 R /Pg 3 0 R /K << /Type /OBJR /Obj 17 0 R >> >>",
          "<< /Type /StructElem /S /TD /P 11 0 R /Pg 3 0 R /K 5 >>",
          "<< /Type /StructElem /S /TD /P 11 0 R /Pg 3 0 R /K 6 >>",
        ],
        "<< /Title (One Hundred Documents) >>",
      );
    },
    check: (r) =>
      r.overallScore === 100 && r.grade === "A"
        ? null
        : `the hundredth document scored ${r.overallScore}/${r.grade}, not 100/A`,
  },
  {
    file: "synthetic-116-crosstab-scope-both.pdf",
    truth:
      "A cross-tab table done RIGHT: top-row headers Scope=/Column, left-column header Scope=/Row, and the corner header — which labels its row AND its column — Scope=/Both, the third value ISO 32000 defines. Written the way real exporters write it: /A pointing AT a shared attribute object rather than holding one inline. Every header is scoped, so no header may be reported as missing scope and the table must score 100. (The trap that would have caught the 2026-08-29 DoIT bug: /Both was rejected, docking a correctly built reference document to 89/B.)",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Cross tab")}) Tj ET\nEMC\n` +
        `/TH << /MCID 1 >> BDC\nBT /F1 10 Tf 72 700 Td (Region) Tj ET\nEMC\n` +
        `/TH << /MCID 2 >> BDC\nBT /F1 10 Tf 200 700 Td (2025) Tj ET\nEMC\n` +
        `/TH << /MCID 3 >> BDC\nBT /F1 10 Tf 300 700 Td (2026) Tj ET\nEMC\n` +
        `/TH << /MCID 4 >> BDC\nBT /F1 10 Tf 72 680 Td (North) Tj ET\nEMC\n` +
        `/TD << /MCID 5 >> BDC\nBT /F1 10 Tf 200 680 Td (140) Tj ET\nEMC\n` +
        `/TD << /MCID 6 >> BDC\nBT /F1 10 Tf 300 680 Td (152) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 13 0 R 14 0 R 15 0 R 16 0 R 17 0 R 18 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [11 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [13 0 R 14 0 R 15 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [16 0 R 17 0 R 18 0 R] >>",
          // The corner header labels the row beneath it AND the column beside
          // it, so /Both is correct — via an INDIRECT /A, the shape real
          // exporters write.
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 1 /A 19 0 R >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 2 /A 20 0 R >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 3 /A 20 0 R >>",
          "<< /Type /StructElem /S /TH /P 12 0 R /Pg 3 0 R /K 4 /A 21 0 R >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 5 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 6 >>",
          "<< /O /Table /Scope /Both >>",
          "<< /O /Table /Scope /Column >>",
          "<< /O /Table /Scope /Row >>",
        ],
        "<< /Title (Cross Tab With Both Scope) >>",
      );
    },
    check: (r) => {
      if (/missing Scope attribute/i.test(allFindings(r)))
        return "a fully scoped cross-tab was reported as missing scope";
      const t = cat("table_markup")(r);
      if (!t || t.score === null) return "table_markup unscored";
      if (t.score < 100) return `fully scoped cross-tab docked (table ${t.score})`;
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `scored ${r.overallScore}/${r.grade}, not 100/A`;
    },
  },
  {
    file: "synthetic-117-indirect-attr-values.pdf",
    truth:
      "A spanned table whose /Scope, /ColSpan and /RowSpan VALUES are each stored as indirect references to shared scalar objects — legal under ISO 32000 and exactly how Word writes repeated values. Resolving the /A dictionary but not the value inside it reads the literal string '23 0 R' instead of /Column, which cost a correctly built DoIT syllabus TWO false findings at once: every scoped header called missing, and a regular grid called ragged because every span read as 1. Scope must be seen, and the 3-column grid (1+2, carry+2, 3) must come out consistent.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Spanned table")}) Tj ET\nEMC\n` +
        `/TH << /MCID 1 >> BDC\nBT /F1 10 Tf 72 700 Td (Term) Tj ET\nEMC\n` +
        `/TH << /MCID 2 >> BDC\nBT /F1 10 Tf 200 700 Td (Enrollment by campus) Tj ET\nEMC\n` +
        `/TD << /MCID 3 >> BDC\nBT /F1 10 Tf 200 680 Td (410) Tj ET\nEMC\n` +
        `/TD << /MCID 4 >> BDC\nBT /F1 10 Tf 300 680 Td (395) Tj ET\nEMC\n` +
        `/TD << /MCID 5 >> BDC\nBT /F1 10 Tf 72 660 Td (Spring) Tj ET\nEMC\n` +
        `/TD << /MCID 6 >> BDC\nBT /F1 10 Tf 200 660 Td (388) Tj ET\nEMC\n` +
        `/TD << /MCID 7 >> BDC\nBT /F1 10 Tf 300 660 Td (402) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 14 0 R 15 0 R 16 0 R 17 0 R 18 0 R 19 0 R 20 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [11 0 R 12 0 R 13 0 R] >>",
          // Row 1: a row-header spanning 2 rows, then a column-header spanning
          // 2 columns → width 1 + 2 = 3.
          "<< /Type /StructElem /S /TR /P 10 0 R /K [14 0 R 15 0 R] >>",
          // Row 2: two data cells + the carried row-span → 1 + 2 = 3.
          "<< /Type /StructElem /S /TR /P 10 0 R /K [16 0 R 17 0 R] >>",
          // Row 3: three plain cells → 3.
          "<< /Type /StructElem /S /TR /P 10 0 R /K [18 0 R 19 0 R 20 0 R] >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 1 /A 21 0 R >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 2 /A 22 0 R >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 4 >>",
          "<< /Type /StructElem /S /TD /P 13 0 R /Pg 3 0 R /K 5 >>",
          "<< /Type /StructElem /S /TD /P 13 0 R /Pg 3 0 R /K 6 >>",
          "<< /Type /StructElem /S /TD /P 13 0 R /Pg 3 0 R /K 7 >>",
          // Every attribute VALUE below is an indirect reference — the trap.
          "<< /O /Table /Scope 23 0 R /RowSpan 25 0 R >>",
          "<< /O /Table /Scope 24 0 R /ColSpan 25 0 R >>",
          "/Row",
          "/Column",
          "2",
        ],
        "<< /Title (Indirect Attribute Values) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (/missing Scope attribute/i.test(text))
        return "scope stored as an indirect value was read as missing";
      if (/inconsistent/i.test(text))
        return "spans stored as indirect values were read as 1, making a regular grid look ragged";
      const t = cat("table_markup")(r);
      if (!t || t.score === null) return "table_markup unscored";
      return t.score === 100 ? null : `fully scoped spanned table docked (table ${t.score})`;
    },
  },
  {
    file: "synthetic-118-language-mismatch.pdf",
    truth:
      "English prose in a document that declares itself French. The tag is present and well-formed, so every conformance checker — veraPDF included — passes it; a screen reader following the declaration reads the whole document with French pronunciation. WCAG 3.1.1 asks for the language of the page to be correct, not merely stated. Must be flagged.",
    build: () => {
      const lines =
        "The department publishes this course syllabus for students who are enrolled in the introductory physics sequence and for anyone who is considering the course. The text explains what the class will cover, how the work is graded, and where to find help when a problem set is difficult. Students should read it before the first meeting. The instructor holds office hours twice a week and answers questions by email within two working days. Laboratory sections meet in the science building, and each student is expected to bring the printed worksheet that is posted online before the session begins.".match(
          /.{1,88}(\s|$)/g,
        )!;
      let content = `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 750 Td (Course Syllabus) Tj ET\nEMC\n`;
      lines.forEach((ln, i) => {
        content += `/P << /MCID ${i + 1} >> BDC\nBT /F1 11 Tf 72 ${720 - i * 16} Td (${ln.trim()}) Tj ET\nEMC\n`;
      });
      const kids = ["9 0 R", ...lines.map((_, i) => `${10 + i} 0 R`)];
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (fr-FR) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${kids.join(" ")}] >>`,
        FONT,
        `<< /Nums [0 [${kids.join(" ")}]] >>`,
        "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
      ];
      lines.forEach((_, i) => {
        objs.push(`<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K ${i + 1} >>`);
      });
      return buildPdf(objs, "<< /Title (Course Syllabus) >>");
    },
    check: (r) =>
      /declares its language as .* but the text reads as English/i.test(allFindings(r))
        ? null
        : "English text declared French was not flagged",
  },
  {
    file: "synthetic-119-language-good-twin.pdf",
    truth:
      "GOOD TWIN, and the guard against over-triggering: the same English document declared en-US, carrying one genuinely French sentence in its own /Lang span — precisely the shape of the correctly authored Word source this bug came from. A document must never be accused of a language mismatch for containing a properly marked foreign passage.",
    build: () => {
      const lines =
        "The department publishes this course syllabus for students who are enrolled in the introductory physics sequence and for anyone who is considering the course. The text explains what the class will cover, how the work is graded, and where to find help when a problem set is difficult. Students should read it before the first meeting. The instructor holds office hours twice a week and answers questions by email within two working days. Laboratory sections meet in the science building, and each student is expected to bring the printed worksheet that is posted online before the session begins.".match(
          /.{1,88}(\s|$)/g,
        )!;
      let content = `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 750 Td (Course Syllabus) Tj ET\nEMC\n`;
      lines.forEach((ln, i) => {
        content += `/P << /MCID ${i + 1} >> BDC\nBT /F1 11 Tf 72 ${720 - i * 16} Td (${ln.trim()}) Tj ET\nEMC\n`;
      });
      const frMcid = lines.length + 1;
      content += `/P << /MCID ${frMcid} >> BDC\nBT /F1 11 Tf 72 ${720 - lines.length * 16} Td (Ce programme est egalement disponible en francais sur demande.) Tj ET\nEMC\n`;
      const kids = ["9 0 R", ...lines.map((_, i) => `${10 + i} 0 R`), `${10 + lines.length} 0 R`];
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
        stream(content),
        "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
        `<< /Type /StructElem /S /Document /P 5 0 R /K [${kids.join(" ")}] >>`,
        FONT,
        `<< /Nums [0 [${kids.join(" ")}]] >>`,
        "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
      ];
      lines.forEach((_, i) => {
        objs.push(`<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K ${i + 1} >>`);
      });
      objs.push(`<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K ${frMcid} /Lang (fr-FR) >>`);
      return buildPdf(objs, "<< /Title (Course Syllabus) >>");
    },
    check: (r) => {
      if (/but the text reads as/i.test(allFindings(r)))
        return "a correctly declared document with one French passage was accused of a mismatch";
      const c = cat("title_language")(r);
      return c && c.score !== null && c.score < 100 ? `title_language docked (${c.score})` : null;
    },
  },
  {
    file: "synthetic-120-classmap-attributes.pdf",
    truth:
      "A table whose header directions are attached BY CLASS: each header names a class in /C, and the structure tree root's /ClassMap maps that name to the attribute dictionary holding /Scope. This is the THIRD legal way to attach attributes — beside an inline /A dictionary and a reference to one — and no trap had ever used it. Found preemptively by scripts/encoding-invariance.ts on its first run (2026-08-29), before any agency file arrived: a table scoped this way scored 89/B with every header reported as missing scope. Scope must be seen through the class map, and the table must score 100.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Class map table")}) Tj ET\nEMC\n` +
        `/TH << /MCID 1 >> BDC\nBT /F1 10 Tf 72 700 Td (Region) Tj ET\nEMC\n` +
        `/TH << /MCID 2 >> BDC\nBT /F1 10 Tf 200 700 Td (Total) Tj ET\nEMC\n` +
        `/TD << /MCID 3 >> BDC\nBT /F1 10 Tf 72 680 Td (North) Tj ET\nEMC\n` +
        `/TD << /MCID 4 >> BDC\nBT /F1 10 Tf 200 680 Td (412) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          // The class map lives on the structure tree root, not on the cells.
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R /ClassMap << /ColHead << /O /Table /Scope /Column >> >> >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 13 0 R 14 0 R 15 0 R 16 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [11 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [13 0 R 14 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [15 0 R 16 0 R] >>",
          // No /A at all — the scope is reachable ONLY through /C.
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 1 /C /ColHead >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 2 /C /ColHead >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 4 >>",
        ],
        "<< /Title (Class Map Attributes) >>",
      );
    },
    check: (r) => {
      if (/missing Scope attribute/i.test(allFindings(r)))
        return "scope attached through a class map was read as missing";
      const t = cat("table_markup")(r);
      if (!t || t.score === null) return "table_markup unscored";
      return t.score === 100 ? null : `class-map scoped table docked (table ${t.score})`;
    },
  },
  {
    file: "synthetic-121-simple-table-no-scope.pdf",
    truth:
      "THE WCAG / PDF-UA LINE. A plain grid: one header row along the top, nothing spanned, no /Scope anywhere. PDF/UA calls that a defect; WCAG 1.3.1 does not, because a marked <TH> row already makes the header-to-data relationship determinable — there is only one axis it could refer to. So this must score 100/A (the grade follows the law) AND still report the missing /Scope as an explicitly unscored PDF/UA item. The twin of synthetic-24, whose headers run along BOTH edges and which therefore IS a WCAG failure.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Simple grid")}) Tj ET\nEMC\n` +
        `/TH << /MCID 1 >> BDC\nBT /F1 10 Tf 72 700 Td (Month) Tj ET\nEMC\n` +
        `/TH << /MCID 2 >> BDC\nBT /F1 10 Tf 200 700 Td (Visits) Tj ET\nEMC\n` +
        `/TD << /MCID 3 >> BDC\nBT /F1 10 Tf 72 680 Td (January) Tj ET\nEMC\n` +
        `/TD << /MCID 4 >> BDC\nBT /F1 10 Tf 200 680 Td (412) Tj ET\nEMC\n` +
        `/TD << /MCID 5 >> BDC\nBT /F1 10 Tf 72 660 Td (February) Tj ET\nEMC\n` +
        `/TD << /MCID 6 >> BDC\nBT /F1 10 Tf 200 660 Td (455) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 14 0 R 15 0 R 16 0 R 17 0 R 18 0 R 19 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [11 0 R 12 0 R 13 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [14 0 R 15 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [16 0 R 17 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [18 0 R 19 0 R] >>",
          // Header cells with NO /A at all — the whole point.
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 4 >>",
          "<< /Type /StructElem /S /TD /P 13 0 R /Pg 3 0 R /K 5 >>",
          "<< /Type /StructElem /S /TD /P 13 0 R /Pg 3 0 R /K 6 >>",
        ],
        "<< /Title (Simple Grid Without Scope) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/PDF\/UA only — not scored/.test(text))
        return "the missing scope was not reported as an unscored PDF/UA item";
      const t = cat("table_markup")(r);
      if (!t || t.score === null) return "table_markup unscored";
      if (t.score < 100) return `a WCAG-conformant simple table was docked (table ${t.score})`;
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `scored ${r.overallScore}/${r.grade} — the grade must follow the law, not PDF/UA`;
    },
  },
  {
    file: "synthetic-122-unembedded-font-unscored.pdf",
    truth:
      "An unembedded ArialMT paints visible text, everything else perfect. No WCAG success criterion requires font embedding — a substituted font still renders and still extracts — so since v1.131.0 this must score 100/A while the census still names the font and a 'PDF/UA only — not scored' line explains the line the industry standard draws (PDF/UA 7.21). The trap that keeps the removed 85-cap from quietly coming back.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Font census")}) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F2 11 Tf 72 700 Td (Quarterly figures rendered in a font the file does not carry.) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R /F2 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 11 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 11 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          // The census walks FontDescriptor chains (a descriptor with no
          // /FontFile* = not embedded) — a bare font dict with no descriptor
          // never enters it, which is exactly how real files carry the defect:
          // Word writes the descriptor and omits the font program.
          "<< /Type /Font /Subtype /TrueType /BaseFont /ArialMT /Encoding /WinAnsiEncoding /FontDescriptor 12 0 R /FirstChar 32 /LastChar 122 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /FontDescriptor /FontName /ArialMT /Flags 32 /FontBBox [-665 -325 2000 1006] /ItalicAngle 0 /Ascent 905 /Descent -212 /CapHeight 716 /StemV 80 >>",
        ],
        "<< /Title (Unembedded Font Census) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/non-embedded font/i.test(text)) return "the unembedded font was not named";
      if (!/PDF\/UA only — not scored:[^]*non-embedded font/i.test(text))
        return "the font finding lost its not-scored prefix";
      const t = cat("text_extractability")(r);
      if (t && t.score !== null && t.score < 100)
        return `text_extractability docked (${t.score}) for a requirement no WCAG criterion makes`;
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `scored ${r.overallScore}/${r.grade} — the 85-cap for unembedded fonts is back`;
    },
  },
  {
    file: "synthetic-123-nested-table-unscored.pdf",
    truth:
      "A properly tagged table nested inside a table cell, both with clean single-axis header rows. Hard to navigate — genuinely — but its relationships are still programmatically determinable, so 1.3.1 is satisfied and since v1.131.0 this must score 100/A while the nesting is still reported as an unscored item. Guards the removed 10-point nested-table deduction.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("Nested table")}) Tj ET\nEMC\n` +
        `/TH << /MCID 1 >> BDC\nBT /F1 10 Tf 72 700 Td (Region) Tj ET\nEMC\n` +
        `/TH << /MCID 2 >> BDC\nBT /F1 10 Tf 260 700 Td (Detail) Tj ET\nEMC\n` +
        `/TD << /MCID 3 >> BDC\nBT /F1 10 Tf 72 680 Td (North) Tj ET\nEMC\n` +
        `/TH << /MCID 4 >> BDC\nBT /F1 9 Tf 260 680 Td (Month) Tj ET\nEMC\n` +
        `/TH << /MCID 5 >> BDC\nBT /F1 9 Tf 340 680 Td (Visits) Tj ET\nEMC\n` +
        `/TD << /MCID 6 >> BDC\nBT /F1 9 Tf 260 664 Td (January) Tj ET\nEMC\n` +
        `/TD << /MCID 7 >> BDC\nBT /F1 9 Tf 340 664 Td (412) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 13 0 R 14 0 R 15 0 R 19 0 R 20 0 R 21 0 R 22 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          // Outer table: header row + one data row whose second cell HOLDS a table.
          "<< /Type /StructElem /S /Table /P 6 0 R /K [11 0 R 12 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [13 0 R 14 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [15 0 R 16 0 R] >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /Pg 3 0 R /K 3 >>",
          "<< /Type /StructElem /S /TD /P 12 0 R /K [17 0 R] >>",
          // Inner table, itself clean: one header row, one data row.
          "<< /Type /StructElem /S /Table /P 16 0 R /K [18 0 R 23 0 R] >>",
          "<< /Type /StructElem /S /TR /P 17 0 R /K [19 0 R 20 0 R] >>",
          "<< /Type /StructElem /S /TH /P 18 0 R /Pg 3 0 R /K 4 >>",
          "<< /Type /StructElem /S /TH /P 18 0 R /Pg 3 0 R /K 5 >>",
          "<< /Type /StructElem /S /TD /P 23 0 R /Pg 3 0 R /K 6 >>",
          "<< /Type /StructElem /S /TD /P 23 0 R /Pg 3 0 R /K 7 >>",
          "<< /Type /StructElem /S /TR /P 17 0 R /K [21 0 R 22 0 R] >>",
        ],
        "<< /Title (Nested Table Reported Not Scored) >>",
      );
    },
    check: (r) => {
      const text = allFindings(r);
      if (!/nested/i.test(text)) return "the nested table was not reported";
      if (!/PDF\/UA only — not scored:[^]*nested/i.test(text))
        return "the nested-table note lost its not-scored prefix";
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `scored ${r.overallScore}/${r.grade} — the removed nested-table deduction is back`;
    },
  },
  {
    file: "synthetic-124-single-row-table.pdf",
    truth:
      "A ONE-ROW table: a TH leading a single row of data cells. Both conformance gates have always classified sub-2×2 constructs as layout scaffolds ('overwhelmingly layout constructs'), and since the legal-only sweep the score follows the same rule the gates do: the construct is excluded from table scoring entirely and the document is 100/A. (Written originally to expose the single-axis test's blind spot, which it did — the deeper fix removed the whole class from scoring.)",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 740 Td (${LONG("One row")}) Tj ET\nEMC\n` +
        `/TH << /MCID 1 >> BDC\nBT /F1 10 Tf 72 700 Td (Total) Tj ET\nEMC\n` +
        `/TD << /MCID 2 >> BDC\nBT /F1 10 Tf 200 700 Td (412) Tj ET\nEMC\n` +
        `/TD << /MCID 3 >> BDC\nBT /F1 10 Tf 320 700 Td (455) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [9 0 R 10 0 R] >>",
          FONT,
          "<< /Nums [0 [9 0 R 12 0 R 13 0 R 14 0 R]] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Table /P 6 0 R /K [11 0 R] >>",
          "<< /Type /StructElem /S /TR /P 10 0 R /K [12 0 R 13 0 R 14 0 R] >>",
          "<< /Type /StructElem /S /TH /P 11 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /TD /P 11 0 R /Pg 3 0 R /K 2 >>",
          "<< /Type /StructElem /S /TD /P 11 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (Single Row Table) >>",
      );
    },
    check: (r) => {
      const t = cat("table_markup")(r);
      if (t && t.score !== null && t.score < 100)
        return `a one-row layout construct was scored down (table ${t.score})`;
      return r.overallScore === 100 && r.grade === "A"
        ? null
        : `scored ${r.overallScore}/${r.grade} — a one-row strip is page furniture, not a data table`;
    },
  },
  {
    file: "synthetic-125-wcag-clean-bp-debt.pdf",
    truth:
      "A document can satisfy WCAG 2.1 completely and still carry best-practice work. This one is tagged, marked, titled (and displayed — DisplayDocTitle is on, scored under 2.4.2 since 2026-09-01), language-tagged, nested into sections, and its one figure is described — no WCAG criterion fails, so it must land in the A band with no Critical or Moderate category and an empty conformance-failure list. It nonetheless skips a heading level (H1 -> H3) and runs past the bookmark threshold with no bookmarks. Neither is a WCAG 2.1 failure, so neither may move the score — and both must still be reported, each carrying a not-scored prefix. This is the corpus proof of the Best Practices claim: a clean grade and work worth doing can be true at the same time.",
    build: () => {
      // Painted line by line, as every real exporter does: one unbroken Tj
      // run wider than the page comes back from pdf.js truncated at ~112
      // chars, which is a fixture artifact, not a document shape.
      const paintLines = (text: string, y: number) => {
        const words = text.split(" ");
        const lines: string[] = [];
        for (let w = 0; w < words.length; w += 10) lines.push(words.slice(w, w + 10).join(" "));
        return lines
          .map((line, li) => `BT /F1 11 Tf 72 ${y - li * 13} Td (${line}) Tj ET`)
          .join("\n");
      };
      // Twelve pages clears ANALYSIS.BOOKMARKS_PAGE_THRESHOLD (10) — under
      // it the bookmarks category is Not Assessed and the advisory never
      // fires, so the trap would prove nothing.
      const PAGES = 12;
      const pageObj = (i: number) => 3 + i * 2;
      const contentObj = (i: number) => 4 + i * 2;
      const structRoot = 3 + PAGES * 2;
      const docElem = structRoot + 1;
      const font = docElem + 1;
      const image = font + 1;
      const sect1 = image + 1;
      const h1 = sect1 + 1;
      const p1 = h1 + 1;
      const fig = p1 + 1;
      const sect2 = fig + 1;
      const h3 = sect2 + 1;
      const pRest = (i: number) => h3 + 1 + i;
      const parentTree = pRest(PAGES - 2) + 1;

      const objs: string[] = [];
      // DisplayDocTitle ON: the flag is SCORED under 2.4.2 since 2026-09-01,
      // so it can no longer serve as unscored best-practice debt.
      objs.push(
        `<< /Type /Catalog /Pages 2 0 R /StructTreeRoot ${structRoot} 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>`,
      );
      objs.push(
        `<< /Type /Pages /Kids [${Array.from({ length: PAGES }, (_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${PAGES} >>`,
      );
      for (let i = 0; i < PAGES; i++) {
        let content: string;
        if (i === 0) {
          content =
            `/H1 << /MCID 0 >> BDC\nBT /F1 18 Tf 72 730 Td (Annual Program Report) Tj ET\nEMC\n` +
            `/P << /MCID 1 >> BDC\n${paintLines(LONG("This opening section"), 700)}\nEMC\n` +
            `/Figure << /MCID 2 >> BDC\nq 80 0 0 80 72 540 cm /Im1 Do Q\nEMC\n`;
        } else if (i === 1) {
          // H1 -> H3: defect one. Nothing else about the outline is wrong.
          content =
            `/H3 << /MCID 0 >> BDC\nBT /F1 14 Tf 72 730 Td (Program Enrollment) Tj ET\nEMC\n` +
            `/P << /MCID 1 >> BDC\n${paintLines(LONG("Enrollment across the year"), 700)}\nEMC\n`;
        } else {
          content = `/P << /MCID 0 >> BDC\n${paintLines(LONG(`Section ${i + 1} continues the account and`), 730)}\nEMC\n`;
        }
        const res =
          i === 0
            ? `<< /Font << /F1 ${font} 0 R >> /XObject << /Im1 ${image} 0 R >> >>`
            : `<< /Font << /F1 ${font} 0 R >> >>`;
        objs.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources ${res} /Contents ${contentObj(i)} 0 R /StructParents ${i} /Tabs /S >>`,
        );
        objs.push(stream(content));
      }
      objs.push(`<< /Type /StructTreeRoot /K ${docElem} 0 R /ParentTree ${parentTree} 0 R >>`);
      objs.push(
        `<< /Type /StructElem /S /Document /P ${structRoot} 0 R /K [${sect1} 0 R ${sect2} 0 R] >>`,
      );
      objs.push(FONT);
      objs.push(GRAY_IMG(image));
      objs.push(
        `<< /Type /StructElem /S /Sect /P ${docElem} 0 R /K [${h1} 0 R ${p1} 0 R ${fig} 0 R] >>`,
      );
      objs.push(`<< /Type /StructElem /S /H1 /P ${sect1} 0 R /Pg ${pageObj(0)} 0 R /K 0 >>`);
      objs.push(`<< /Type /StructElem /S /P /P ${sect1} 0 R /Pg ${pageObj(0)} 0 R /K 1 >>`);
      objs.push(
        `<< /Type /StructElem /S /Figure /P ${sect1} 0 R /Pg ${pageObj(0)} 0 R /K 2 /Alt (A gray square standing in for the enrollment chart.) >>`,
      );
      objs.push(
        `<< /Type /StructElem /S /Sect /P ${docElem} 0 R /K [${h3} 0 R ${Array.from({ length: PAGES - 1 }, (_, i) => `${pRest(i)} 0 R`).join(" ")}] >>`,
      );
      objs.push(`<< /Type /StructElem /S /H3 /P ${sect2} 0 R /Pg ${pageObj(1)} 0 R /K 0 >>`);
      for (let i = 0; i < PAGES - 1; i++) {
        objs.push(
          `<< /Type /StructElem /S /P /P ${sect2} 0 R /Pg ${pageObj(i + 1)} 0 R /K ${i === 0 ? 1 : 0} >>`,
        );
      }
      const nums: string[] = [
        `0 [${h1} 0 R ${p1} 0 R ${fig} 0 R]`,
        `1 [${h3} 0 R ${pRest(0)} 0 R]`,
      ];
      for (let i = 2; i < PAGES; i++) nums.push(`${i} [${pRest(i - 1)} 0 R]`);
      objs.push(`<< /Nums [${nums.join(" ")}] >>`);
      // A real /Title, and no bookmarks anywhere: defect two.
      return buildPdf(objs, "<< /Title (Annual Program Report 2026) >>");
    },
    check: (r) => {
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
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
      // EXACTLY two, not "at least" (2026-08-30 doctrine; two since
      // 2026-09-01, when DisplayDocTitle moved to the scored tier): an
      // at-least assertion would let one unrelated future advisory stale the
      // trust-page copy silently. The truth is two named defects; pin two.
      if (notScored.length !== 2)
        return `expected exactly 2 not-scored items, found ${notScored.length}`;
      const all = notScored.join("\n").toLowerCase();
      for (const needle of ["level order has gaps", "no bookmarks"]) {
        if (!all.includes(needle)) return `missing the designed advisory: ${needle}`;
      }
      return null;
    },
  },
  {
    file: "synthetic-154-plain-prose-no-visual-headings.pdf",
    truth:
      "THE OLD PROXY CASE. Twelve pages of plain 11-pt prose, tagged, titled, in a language — and no heading tags, because there are no headings to tag: nothing on any page is larger or bolder than the body text. Until 2026-09-02 this was a confirmed WCAG 1.3.1 Level A failure ('its sections exist only visually') on page count alone, capping the document at 69/D. WCAG 1.3.1 fails only structure that IS conveyed visually; nothing is conveyed here, so heading_structure may not be scored and no 1.3.1 may be asserted. Twin of synthetic-41 (the same pages with visible section titles, which must still be accused).",
    build: () => {
      const { objs, catalogExtra } = multiPageObjs(12);
      objs[0] = `<< /Type /Catalog ${catalogExtra} >>`;
      return buildPdf(objs, "<< /Title (Twelve Pages Of Plain Prose) >>");
    },
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== null)
        return `heading-less prose accused (heading_structure ${h?.score})`;
      if (!/treated as heading-less by design/i.test(h.findings.join("\n")))
        return "the not-scored branch does not say why";
      if (r.conformance.failures.some((f) => f.category === "heading_structure"))
        return "1.3.1 asserted with no visual heading in evidence";
      const bad = r.categories.filter(
        (c) => c.severity === "Critical" || c.severity === "Moderate",
      );
      return bad.length === 0 ? null : `plain prose accused of ${bad.map((c) => c.id).join(", ")}`;
    },
  },
  {
    file: "synthetic-155-descriptive-title-export-stamp.pdf",
    truth:
      "A title that plainly names the document — 'Lewd Sexual Display in Prison 2024 Annual Report' — with the export timestamp a download tool glued onto it. Until 2026-09-02 the stamp alone made it a CONFIRMED 2.4.2 failure (F25) on a real corpus document. F25 is for titles that cannot identify the document (a bare file name, 'Untitled', a placeholder); this one does, and whether it does so well is a person's call. It must earn full title credit with no 2.4.2 failure, and the report must still say — unscored — that the title reads like a filename. Twin of synthetic-22, whose title IS a bare file name and stays F25.",
    build: () => {
      const content =
        `/H1 << /MCID 0 >> BDC\nBT /F1 22 Tf 72 700 Td (Lewd Sexual Display in Prison) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 12 Tf 72 660 Td (${LONG("Prepared by the research unit")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /H1 /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
        ],
        "<< /Title (Lewd Sexual Display in Prison 2024 Annual Report 1-26-25-250127T16462808) >>",
      );
    },
    check: (r) => {
      const t = cat("title_language")(r)!;
      if (t.score !== 100) return `descriptive title docked (title_language ${t.score})`;
      if (r.conformance.failures.some((f) => f.sc === "2.4.2"))
        return "2.4.2 asserted against a title that names the document";
      if (!/Advisory — not scored: the title .* reads like a filename/i.test(t.findings.join("\n")))
        return "the filename-shaped advisory is missing";
      return null;
    },
  },
  {
    file: "synthetic-156-one-page-chart-one-bookmark.pdf",
    truth:
      "A one-page funding chart: a large title, a few labelled rows, one bookmark to the page, and no heading tags — the shape of a real corpus document that was told 'its sections exist only visually' and scored 69/D because the single bookmark tripped the old proxy. One title is not sections. heading_structure may not be scored and no 1.3.1 may be asserted; the report names the one title it saw and moves on.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 20 Tf 72 740 Td (Federal Program Funding, FY 2026) Tj ET\nEMC\n` +
        `/P << /MCID 1 >> BDC\nBT /F1 11 Tf 72 700 Td (${LONG("Byrne JAG")}) Tj ET\nEMC\n` +
        `/P << /MCID 2 >> BDC\nBT /F1 11 Tf 72 680 Td (${LONG("VOCA")}) Tj ET\nEMC\n` +
        `/P << /MCID 3 >> BDC\nBT /F1 11 Tf 72 660 Td (${LONG("STOP")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> /Outlines 12 0 R >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 10 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 9 0 R 14 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 2 >>",
          "<< /Nums [0 [7 0 R 8 0 R 9 0 R 14 0 R]] >>",
          FONT,
          "<< /Type /Outlines /First 13 0 R /Last 13 0 R /Count 1 >>",
          "<< /Title (Funding chart) /Parent 12 0 R /Dest [3 0 R /Fit] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 3 >>",
        ],
        "<< /Title (Federal Program Funding Chart) >>",
      );
    },
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== null) return `one-page chart accused (heading_structure ${h?.score})`;
      if (!/One line looks like a visual heading/i.test(h.findings.join("\n")))
        return "the single title was not named";
      if (r.conformance.failures.some((f) => f.category === "heading_structure"))
        return "1.3.1 asserted on one title and one bookmark";
      return null;
    },
  },
  // ---- table traps, written before any fix (2026-10-06) ----
  {
    file: "synthetic-191-thead-tbody-tfoot-table.pdf",
    truth:
      "A plain data table tagged the way Acrobat and InDesign write one: the header row inside <THead>, the data rows inside <TBody>, a totals row inside <TFoot> — rows grouped in sections rather than directly under <Table>. One header row along the top, nothing spanned: it is fully determinable, and no trap guarded the grouped form until 2026-10-06. table_markup must be a clean 100 (the missing /Scope reported as PDF/UA-only, never scored), nothing asserted, 100/A.",
    build: () =>
      tableDoc(
        [
          { section: "THead", cells: cells("TH", "Program", "Award", "Sites") },
          { section: "TBody", cells: cells("TD", "Job Training", "412,000", "6") },
          { section: "TBody", cells: cells("TD", "Housing Support", "268,000", "4") },
          { section: "TBody", cells: cells("TD", "Youth Services", "190,000", "3") },
          { section: "TFoot", cells: cells("TD", "Total", "870,000", "13") },
        ],
        "Program Grants",
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!t || t.score === null) return "table_markup unscored";
      if (t.score !== 100) return `a well-formed grouped table was docked (table ${t.score})`;
      if (r.conformance.failures.some((f) => f.category === "table_markup"))
        return "a criterion asserted against a well-formed grouped table";
      return r.overallScore === 100 ? null : `the document scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-192-row-header-table.pdf",
    truth:
      "A table whose headers run DOWN the first column — each row starts with a <TH> naming it (a schedule: the day, then its events) — and no header row, no /Scope, nothing spanned. One axis only, so the header of every data cell is determinable: WCAG 1.3.1 is met, and the missing /Scope is PDF/UA's concern. table_markup 100 with the unscored PDF/UA note, nothing asserted, 100/A.",
    build: () =>
      tableDoc(
        [
          { cells: [{ tag: "TH", text: "Monday" }, ...cells("TD", "Intake", "Case review")] },
          { cells: [{ tag: "TH", text: "Tuesday" }, ...cells("TD", "Training", "Site visit")] },
          { cells: [{ tag: "TH", text: "Wednesday" }, ...cells("TD", "Intake", "Reporting")] },
          { cells: [{ tag: "TH", text: "Thursday" }, ...cells("TD", "Board call", "Case review")] },
        ],
        "Weekly Schedule",
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!t || t.score === null) return "table_markup unscored";
      if (t.score !== 100) return `a row-header table was docked (table ${t.score})`;
      if (r.conformance.failures.some((f) => f.category === "table_markup"))
        return "a criterion asserted against a determinable row-header table";
      return r.overallScore === 100 ? null : `the document scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-193-borderless-grid-nothing-drawn.pdf",
    truth:
      "A <Table> with no header cells and nothing drawn — no ruled line, no cell fill — lining up an agenda's times and items: the PDF Word writes for the bare grid it has never scored. Since 2026-10-06 (user decision) PDF reads what the page draws: a header-less table that draws nothing is a layout grid. table_markup is not scored, the advisory names it, nothing is asserted, 100/A — and its ruled twin (194) is still accused.",
    build: () =>
      tableDoc(
        [
          { cells: cells("TD", "9:00", "Welcome and roll call") },
          { cells: cells("TD", "9:15", "Budget update") },
          { cells: cells("TD", "10:00", "Public comment") },
        ],
        "Meeting Agenda",
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!t) return "table_markup missing";
      if (t.score !== null) return `a bare layout grid was scored (${t.score})`;
      if (!/nothing drawn/i.test(t.findings.join(" ")))
        return "the layout-grid advisory did not fire";
      if (r.conformance.failures.some((f) => f.category === "table_markup"))
        return "1.3.1 asserted against a grid that draws nothing";
      return r.overallScore === 100 ? null : `the document scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-194-ruled-grid-no-header.pdf",
    truth:
      "The same agenda table with ruled lines drawn between its rows, still with no header cells. A ruled table is a data table, and its missing header row is a WCAG 1.3.1 failure: the one unheadered-table value (Moderate), 79/C, 1.3.1 named.",
    build: () =>
      tableDoc(
        [
          { cells: cells("TD", "9:00", "Welcome and roll call") },
          { cells: cells("TD", "9:15", "Budget update") },
          { cells: cells("TD", "10:00", "Public comment") },
        ],
        "Meeting Agenda",
        { ruled: true },
      ),
    check: (r) => unheaderedTableParity(r, { wholeDocument: true }),
  },
  {
    file: "synthetic-195-empty-header-cells.pdf",
    truth:
      "A ruled data table whose header row is tagged <TH> — but every header cell is empty: no text, no /Alt. The header structure exists, so WCAG 1.3.1 is met on paper and nothing is scored (user decision, 2026-10-06), but a screen reader announces nothing for those headers. table_markup stays 100, the advisory names the empty header cells, nothing is asserted, 100/A.",
    build: () =>
      tableDoc(
        [
          { cells: cells("TH", "", "", "") },
          { cells: cells("TD", "Job Training", "412,000", "6") },
          { cells: cells("TD", "Housing Support", "268,000", "4") },
        ],
        "Program Grants",
        { ruled: true },
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!t || t.score !== 100) return `empty header cells changed the score (${t?.score})`;
      if (!/Advisory — not scored:.*header cells \(<TH>\) with no text/.test(t.findings.join(" ")))
        return "the empty header cells were not reported";
      if (r.conformance.failures.some((f) => f.category === "table_markup"))
        return "a criterion asserted against marked (if empty) header cells";
      return r.overallScore === 100 ? null : `the document scored ${r.overallScore}/${r.grade}`;
    },
  },
  // ---- plan step 3: producer-shaped traps (2026-10-06) ----
  {
    file: "synthetic-210-canva-placeholder-alt.pdf",
    truth:
      'Three figures as Canva\'s tagged-PDF export writes them when nobody describes them: two carry /Alt (image 1) and /Alt (image 2) — placeholder words, the form a real Canva newsletter in the test set carries on all four of its figures — and one a real description. A placeholder is not a description (WCAG failure F30; user decision 2026-10-06, "count it as missing", in every format): one of three figures is described — alt_text 33, 1.1.1 named — and the finding quotes "image 1".',
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 40 0 0 40 72 600 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 40 0 0 40 172 600 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 3 >> BDC\nq 40 0 0 40 272 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 11 0 R >> /XObject << /Im1 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 10 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [13 0 R 7 0 R 8 0 R 9 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (image 1) >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (image 2) >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 3 /Alt (Staff greeting families at the service center.) >>",
          "<< /Nums [0 [13 0 R 7 0 R 8 0 R 9 0 R]] >>",
          FONT,
          GRAY_IMG(12),
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Program Newsletter) /Producer (Canva) /Creator (Canva) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 33)
        return `alt_text ${c?.score}, not 33 — a placeholder counted as a description`;
      if (!/image 1/.test(c.findings.join(" "))) return "the finding does not name the placeholder";
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  {
    file: "synthetic-217-remediation-page-label-alt.pdf",
    truth:
      'Three figures as tools leave figures that had no description: one labelled /Alt (Table (page 1)), the form the remediation pipeline\'s auto-tagger (OpenDataLoader) writes on every figure it cannot describe — real remediated reports in the test set carry it throughout, and one jumped 69/D to 89/B on it alone; one labelled /Alt (Illustration on page 1), the form two agency reports in the test set carry; and one real description. A page label is an object type and a page, nothing about what the figure shows — not a description (WCAG failure F30; user decision 2026-10-06, "count it as missing"): one of three figures is described — alt_text 33, 1.1.1 named — and the finding quotes both labels.',
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 40 0 0 40 72 600 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 40 0 0 40 172 600 cm /Im1 Do Q\nEMC\n` +
        `/Figure << /MCID 3 >> BDC\nq 40 0 0 40 272 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 11 0 R >> /XObject << /Im1 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 10 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [13 0 R 7 0 R 8 0 R 9 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (Table \\(page 1\\)) >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (Illustration on page 1) >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 3 /Alt (Staff greeting families at the service center.) >>",
          "<< /Nums [0 [13 0 R 7 0 R 8 0 R 9 0 R]] >>",
          FONT,
          GRAY_IMG(12),
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Annual Report) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 33)
        return `alt_text ${c?.score}, not 33 — a placeholder counted as a description`;
      const said = c.findings.join(" ");
      if (!/Table \(page 1\)/.test(said) || !/Illustration on page 1/.test(said))
        return "the finding does not name both page labels";
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  // ---- v1.166.1: images judged by the run they are painted in (2026-10-26) ----
  {
    file: "synthetic-223-logo-picture-and-shadow.pdf",
    truth:
      'A logo drawn the way a real Word for Microsoft 365 export in the test set drew one: a single described <Figure> whose one marked-content run paints two images — the picture and, beneath it, its soft drop shadow. The census counted images painted minus figure tags and reported the shadow as an image "not tagged as <Figure> at all"; that real course catalog fell from C to D on it, and a fully repaired copy could not rise above C (found 2026-10-26). An image is untagged only when no tag reaches the run it is painted in: one described figure is one described image — alt_text 100, and no untagged image reported.',
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 120 0 0 60 74 598 cm /Im2 Do Q\nq 120 0 0 60 72 600 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> /XObject << /Im1 10 0 R /Im2 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [12 0 R 7 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (Logo of the Learning and Development Division.) >>",
          "<< /Nums [0 [12 0 R 7 0 R]] >>",
          FONT,
          GRAY_IMG(10),
          SHADOW_IMG,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Course Offerings) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 100)
        return `alt_text ${c?.score}, not 100 — the shadow was counted as a second image`;
      const said = c.findings.join("\n");
      if (/further picture\(s\) appear/.test(said))
        return "the shadow was reported as an untagged image";
      return /All 1 tagged image\(s\) have alternative text/.test(said)
        ? null
        : "the census does not report one described image";
    },
  },
  {
    file: "synthetic-224-untagged-photo-beside-drawn-figures.pdf",
    truth:
      "Two described <Figure>s that draw only vector art, and one photograph painted outside every tag. The census subtracted figure tags (2) from images painted (1), clamped the difference at zero, and the photograph vanished: alt text read 100. A real agency report in the test set graded 100/A that way while its front and back covers — title, logos and contact details — were full-page images no tag reached (found 2026-10-26). Each image is now judged by the run it is painted in: the photograph is counted as missing from the reading order — alt_text 66 (2 of 3), 1.1.1 named.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\n0 0 1 rg 72 500 40 40 re f\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\n1 0 0 rg 140 500 40 40 re f\nEMC\n` +
        `q 120 0 0 120 300 560 cm /Im1 Do Q\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [12 0 R 7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (Blue square marking the first program.) >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 2 /Alt (Red square marking the second program.) >>",
          "<< /Nums [0 [12 0 R 7 0 R 8 0 R]] >>",
          FONT,
          GRAY_IMG(11),
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Biennial Report) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 66)
        return `alt_text ${c?.score}, not 66 — the untagged photograph was hidden by the figure count`;
      if (!/^1 further picture\(s\) appear in the document/m.test(c.findings.join("\n")))
        return "the untagged photograph was not reported";
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  // ---- v1.161.0: visual headings tagged as ordinary text (2026-10-06) ----
  {
    file: "synthetic-179-untagged-section-headings.pdf",
    truth:
      "A tagged four-page report with a real <H1> — and three section titles set at 16 pt over their sections but tagged <P>: the PDF form of Word's paragraph formatted to look like a heading, and the shape of the SFY24 and SFY25 annual reports in the corpus (3 heading tags, 70+ section headings tagged as paragraphs), which read \"Heading Structure 100 — No issues found\". PDF's visual-heading census ran only on documents with NO heading tags (found 2026-10-06). It must score exactly as Word scores the same three lines — heading_structure 60, Moderate — name 1.3.1 against heading_structure, list each line with its page, and cap the report at 79/C.",
    build: () => sectionedReport("P"),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score === null) return "heading_structure unscored";
      if (h.score !== 60) return `three untagged section titles scored ${h.score}, not Word's 60`;
      const text = h.findings.join("\n");
      if (!/3 line\(s\) are formatted to look like headings/.test(text))
        return "the untagged section titles are not reported";
      if (!/"Research and Analysis" \(page 3\)/.test(text)) return "a line or its page is missing";
      if (!namesCriterion(r, "1.3.1", "heading_structure"))
        return "points lost with no 1.3.1 failure attributed to heading_structure";
      return r.overallScore === 79
        ? null
        : `the report graded ${r.overallScore}/${r.grade}, not 79/C`;
    },
  },
  {
    file: "synthetic-180-section-headings-tagged-twin.pdf",
    truth:
      "The same report with its three section titles tagged <H2>. heading_structure must be a clean 100, nothing may be asserted against it, the report must be 100/A, and it must never score below its untagged twin.",
    build: () => sectionedReport("H2"),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 100) return `tagged section titles scored ${h?.score}`;
      if (r.conformance.failures.some((f) => f.category === "heading_structure"))
        return "1.3.1 asserted against real heading tags";
      return r.overallScore === 100 ? null : `the report scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-181-cover-page-not-sections.pdf",
    truth:
      'A report whose cover page carries three large lines tagged <P> — "A Report to the General Assembly", the unit that prepared it, the agency\'s name — over a line of body text, with real <H1>/<H2> tags on the pages after. Cover lines look like headings and are not sections; every one is on one page, and the check counts only lines on two or more pages. Nothing may be scored or asserted: 100/A.',
    build: () =>
      blocksDoc(
        [
          [
            { tag: "P", size: 20, lines: ["A Report to the General Assembly"] },
            { tag: "P", size: 16, lines: ["Prepared by the Research Unit"] },
            { tag: "P", size: 16, lines: ["Illinois Criminal Justice Information Authority"] },
            body("This report"),
          ],
          [{ tag: "H1", size: 18, lines: ["Introduction"] }, body("The introduction")],
          [{ tag: "H2", size: 16, lines: ["Findings"] }, body("The findings")],
        ],
        "Report to the General Assembly",
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 100)
        return `a cover page was scored as untagged sections (${h?.score})`;
      if (/formatted to look like headings/.test(h.findings.join(" ")))
        return "cover-page lines reported as headings";
      return r.overallScore === 100 ? null : `the report scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-182-pull-quote-not-a-heading.pdf",
    truth:
      'Real <H1>/<H2> headings, and on two pages a 14-pt pull quote tagged <P> whose last line is short ("support for families"). Every line of the quote looks like a heading on its own — short, large, over body text — but each is part of one longer paragraph, not the whole element. Nothing may be scored or asserted: 100/A. (A corpus annual report\'s pull quotes were the largest false class when this check was measured.)',
    build: () =>
      blocksDoc(
        [
          [{ tag: "H1", size: 18, lines: ["Annual Program Report"] }, body("The annual report")],
          [
            { tag: "H2", size: 16, lines: ["Program Results"] },
            {
              tag: "P",
              size: 14,
              lines: [
                "Enrollment rose twelve percent across every region this year",
                "as partner agencies added evening sessions and transportation",
                "support for families",
              ],
            },
            body("The results"),
          ],
          [
            { tag: "H2", size: 16, lines: ["Next Year"] },
            {
              tag: "P",
              size: 14,
              lines: [
                "Three more counties will join the program in the spring and",
                "the evening sessions will run every week of the school year",
                "for the first time",
              ],
            },
            body("The plans"),
          ],
        ],
        "Annual Program Report",
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 100)
        return `a pull quote was scored as untagged headings (${h?.score})`;
      if (/formatted to look like headings/.test(h.findings.join(" ")))
        return "pull-quote lines reported as headings";
      return r.overallScore === 100 ? null : `the report scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-183-captions-not-headings.pdf",
    truth:
      'Real <H1>/<H2> headings, and on two pages 13-pt lines tagged <P> that caption a figure and a table, plus a source line — "Figure 1 …", "Table 2 …", "Source …" — each set a size above the 11-pt body text. A short line larger than the text beneath it looks like a heading to the census; a caption is not one. Nothing may be scored or asserted: 100/A. (Larger, not bold: pdf.js cannot name a non-embedded standard font, so a bold Helvetica caption would never reach the check at all and the trap would prove nothing.)',
    build: () =>
      blocksDoc(
        [
          [{ tag: "H1", size: 18, lines: ["Annual Program Report"] }, body("The annual report")],
          [
            { tag: "H2", size: 16, lines: ["Arrest Trends"] },
            { tag: "P", size: 13, lines: ["Figure 1 Arrests by county 2020 to 2024"] },
            body("The arrest data"),
          ],
          [
            { tag: "H2", size: 16, lines: ["Court Filings"] },
            { tag: "P", size: 13, lines: ["Table 2 Filings by judicial circuit"] },
            body("The filings data"),
            { tag: "P", size: 13, lines: ["Source Administrative Office of the Courts"] },
            body("The source notes"),
          ],
        ],
        "Annual Program Report",
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 100) return `captions were scored as untagged headings (${h?.score})`;
      if (/formatted to look like headings/.test(h.findings.join(" ")))
        return "caption lines reported as headings";
      return r.overallScore === 100 ? null : `the report scored ${r.overallScore}/${r.grade}`;
    },
  },
  // ---- v1.169.0: a few heading tags over an unmarked outline (2026-11-12) ----
  {
    file: "synthetic-229-cover-heading-over-unmarked-sections.pdf",
    truth:
      "A thirteen-page report whose only heading tag is the <H1> on its cover; all twelve section titles are 16 pt lines tagged <P>. Two agency annual reports in the control set are built exactly this way (three heading tags, all on the cover; 75 and 66 unmarked sections). With a real heading present, look-alike lines cost at most 40 points, so this scored 60 — better than a memo with no heading tags at all. Twelve look-alikes against one real heading is past ten to one: heading_structure must be the Critical 30 that Word and PowerPoint give sections that exist only visually, the finding must say how lopsided it is, 1.3.1 must be named, and the report must grade 69/D.",
    build: () => coverOverSections(1),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score === null) return "heading_structure unscored";
      if (h.score !== 30)
        return `one heading tag over twelve unmarked sections scored ${h.score}, not 30`;
      if (h.severity !== "Critical") return `severity ${h.severity}, not Critical`;
      const text = h.findings.join("\n");
      if (!/Only 1 heading tag\(s\) against 12 line/.test(text))
        return "the finding does not say how lopsided the outline is";
      if (!namesCriterion(r, "1.3.1", "heading_structure"))
        return "points lost with no 1.3.1 failure attributed to heading_structure";
      return r.overallScore === 69
        ? null
        : `the report graded ${r.overallScore}/${r.grade}, not 69/D`;
    },
  },
  {
    file: "synthetic-230-two-headings-over-unmarked-sections.pdf",
    truth:
      "The same report with one more real heading: its first section title is tagged <H2>, leaving eleven tagged <P>. Eleven against two is not ten to one, so the ordinary capped deduction must stand — heading_structure 60, Moderate, 79/C. This is the guard on the rule above: it may fire only when the look-alikes overwhelm the real headings, never merely because there are many.",
    build: () => coverOverSections(2),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 60)
        return `two heading tags over eleven unmarked sections scored ${h?.score}, not 60`;
      if (/Only \d+ heading tag/.test(h.findings.join("\n")))
        return "the overwhelmed-outline finding fired below ten to one";
      return r.overallScore === 79
        ? null
        : `the report graded ${r.overallScore}/${r.grade}, not 79/C`;
    },
  },
  // ---- v1.170.0: wrapped headings and bold body-size headings (2026-11-12) ----
  {
    file: "synthetic-233-wrapped-title-is-one-heading.pdf",
    truth:
      "A one-page flyer with no heading tags: its title runs to three lines of 20 pt bold, and a bold call-out sentence to two lines. Modeled on a real PowerPoint export that was told it had FIVE section headings and failed 1.3.1 at 0/Critical — the census counted lines, so where the title happened to wrap decided whether it was 'a title' or 'sections'. A wrapped heading is one heading, and a two-line sentence set bold is emphasis: heading_structure must be unscored, the finding must quote the whole title as ONE line, nothing may be asserted against headings, and the flyer must be 100/A.",
    build: () =>
      blocksDoc(
        [
          [
            {
              tag: "P",
              size: 20,
              bold: true,
              lines: ["Help Improve", "Restraining Order Data", "Systems in Illinois"],
            },
            {
              tag: "P",
              size: 11,
              bold: true,
              lines: [
                "Seeking law enforcement, judges, circuit court clerks, state",
                "attorneys, and suicide and violence prevention organizations",
              ],
            },
            body("We are seeking participants"),
          ],
        ],
        "Help Improve Restraining Order Data Systems in Illinois",
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h) return "heading_structure missing";
      if (h.score !== null)
        return `a wrapped title was scored ${h.score} — its lines were counted as sections`;
      if (
        !/One line looks like a visual heading \("Help Improve Restraining Order Data Systems in Illinois"\)/.test(
          h.findings.join("\n"),
        )
      )
        return "the title is not reported as one line";
      if (r.conformance.failures.some((f) => f.category === "heading_structure"))
        return "1.3.1 asserted against a document with a title and no sections";
      return r.overallScore === 100 ? null : `the flyer scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-234-bold-body-size-headings-untagged.pdf",
    truth:
      "A three-page report with no heading tags whose section titles are BOLD AT BODY SIZE — the way Word sets headings in most reports — each directly over its paragraph. The census has always named this kind of heading, and until 2026-11-12 had never once detected it: bold was looked up before pdf.js had loaded the page's fonts, so every line read as not bold and only LARGER text was ever found. Three research reports in the control set 'failed headings' on the evidence of their own wrapped title alone. heading_structure must be 0 (Critical), the finding must name the lines, 1.3.1 must be attributed, and the report must grade 69/D.",
    build: () =>
      blocksDoc(
        ["Introduction", "Methods", "Findings"].map((title) => [
          { tag: "P", size: 11, bold: true, lines: [title] },
          body(title),
        ]),
        "Program Evaluation",
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 0)
        return `bold body-size section titles scored ${h?.score}, not 0 — bold is not being detected`;
      const text = h.findings.join("\n");
      if (!/3 line\(s\) look like section headings/.test(text))
        return "the three bold titles are not counted";
      if (!/"Introduction"/.test(text)) return "a bold title is not named";
      if (!namesCriterion(r, "1.3.1", "heading_structure"))
        return "points lost with no 1.3.1 failure attributed to heading_structure";
      return r.overallScore === 69
        ? null
        : `the report graded ${r.overallScore}/${r.grade}, not 69/D`;
    },
  },
  {
    file: "synthetic-235-bold-headings-tagged-as-paragraphs.pdf",
    truth:
      "The same three bold body-size section titles, in a report that DOES have a real <H1>: each is tagged <P>. Beside a real heading they are unmarked sections — 15 points apiece, capped at 40 — so heading_structure must be 60, the lines must be named with their pages, 1.3.1 must be attributed, and the report must grade 79/C.",
    build: () =>
      blocksDoc(
        [
          [{ tag: "H1", size: 18, lines: ["Program Evaluation"] }, body("The evaluation")],
          ...["Introduction", "Methods", "Findings"].map((title) => [
            { tag: "P", size: 11, bold: true, lines: [title] },
            body(title),
          ]),
        ],
        "Program Evaluation",
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 60) return `three bold titles tagged <P> scored ${h?.score}, not 60`;
      if (!/"Methods" \(page 3\)/.test(h.findings.join("\n")))
        return "a bold title or its page is missing";
      if (!namesCriterion(r, "1.3.1", "heading_structure"))
        return "points lost with no 1.3.1 failure attributed to heading_structure";
      return r.overallScore === 79
        ? null
        : `the report graded ${r.overallScore}/${r.grade}, not 79/C`;
    },
  },
  {
    file: "synthetic-236-bold-names-and-labels-not-headings.pdf",
    truth:
      "A correctly headed report full of bold body-size lines that are NOT headings: two authors' names on the title page, each over a job title; a roster line that opens with a bullet; and two bold labels each over a short figure. All of them were counted as unmarked headings the moment bold detection was repaired. A heading sits directly over its paragraph — none of these does — so heading_structure must be a clean 100, nothing may be asserted, and the report must be 100/A.",
    build: () =>
      blocksDoc(
        [
          [
            { tag: "H1", size: 18, lines: ["Program Evaluation"] },
            { tag: "P", size: 11, bold: true, lines: ["Ryan Example"] },
            { tag: "P", size: 11, lines: ["Research Analyst"] },
            { tag: "P", size: 11, bold: true, lines: ["Jessica Sample"] },
            { tag: "P", size: 11, lines: ["Research Manager"] },
            body("This report"),
          ],
          [
            { tag: "H2", size: 14, lines: ["Board Members"] },
            { tag: "P", size: 11, bold: true, lines: ["\\225 Candice Example"] },
            body("Appointed in 2024"),
            { tag: "P", size: 11, bold: true, lines: ["Total awards"] },
            { tag: "P", size: 11, lines: ["$4,000,000"] },
            { tag: "P", size: 11, bold: true, lines: ["Administrative funds"] },
            { tag: "P", size: 11, lines: ["$227,002"] },
            body("These figures"),
          ],
        ],
        "Program Evaluation",
      ),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (!h || h.score !== 100)
        return `bold names and labels cost points: heading_structure ${h?.score}`;
      if (r.conformance.failures.some((f) => f.category === "heading_structure"))
        return "1.3.1 asserted against names and labels";
      return r.overallScore === 100 ? null : `the report scored ${r.overallScore}/${r.grade}`;
    },
  },
  {
    file: "synthetic-245-powerpoint-pdf-title-not-displayed.pdf",
    truth:
      "Trap 23's defect — a good title the PDF is told not to display — in a file whose Creator says it was exported from PowerPoint (\"Acrobat PDFMaker 11 for PowerPoint\"), as a real flyer was on 2026-11-16. The finding was always right. The report's to-do list was not: no step covered 'title set, not displayed', so it said 'Give the document a title and set its language' — both already set — offered an 'Easiest' route (set the title in Word, re-export) that changes nothing, and left the one setting that fixes it fourth of six in the fallback route. title_language must be 75 with 2.4.2 named, and the plan's step must be about showing the title: one route, in Acrobat, naming the Initial View setting, with no instruction to set a title and no mention of Word.",
    build: () => {
      const content = `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Display off")}) Tj ET\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 8 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 7 0 R >>",
          "<< /Type /StructElem /S /P /P 5 0 R /Pg 3 0 R /K 0 >>",
          "<< /Nums [0 [6 0 R]] >>",
          FONT,
        ],
        "<< /Title (Study Recruitment Flyer) /Creator (Acrobat PDFMaker 11 for PowerPoint) /Producer (Adobe PDF Library 11.0) >>",
      );
    },
    check: (r) => {
      const c = cat("title_language")(r);
      if (!c || c.score !== 75) return `title set + flag off scored ${c?.score}, not 75`;
      if (!namesCriterion(r, "2.4.2", "title_language")) return "2.4.2 was not named";
      const step = planOf(r).find((s) => s.categoryId === "title_language");
      if (!step) return "the to-do list has no step for the title";
      if (step.title !== "Tell the PDF to show its title")
        return `the step is titled "${step.title}" — the title and language are already set`;
      const steps = step.routes.flatMap((x) => x.steps).join(" ");
      if (step.routes.length !== 1 || step.routes[0]?.tool !== "acrobat")
        return "the fix is one setting in the PDF, and the plan offers something else first";
      if (!/Initial View tab → set Show: Document Title/.test(steps))
        return "the plan does not name the setting that fixes it";
      return /\bWord\b|set Title/.test(steps)
        ? "the plan still sends the reader to set a title in Word"
        : null;
    },
  },
  {
    file: "synthetic-246-powerpoint-pdf-picture-undescribed.pdf",
    truth:
      "A tagged PDF with one picture that has no description, whose Creator says PowerPoint made it. The finding (1.1.1) is right in any program; the to-do list told the author to fix it 'In Word', as it did for every PDF that did not come from InDesign. A PDF that names PowerPoint or Excel as its source now gets that program's own steps and a label that says so. alt_text must fail with 1.1.1 named, and the plan's source route must be labelled for PowerPoint, end with exporting the PDF again, and never mention Word.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 200 0 0 150 72 500 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> /XObject << /Im1 10 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 8 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [11 0 R 7 0 R] >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 >>",
          "<< /Nums [0 [11 0 R 7 0 R]] >>",
          FONT,
          GRAY_IMG(10),
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
        ],
        "<< /Title (Quarterly Program Update) /Creator (Acrobat PDFMaker 24 for PowerPoint) /Producer (Adobe PDF Library 24.0) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score === null || c.score >= 100)
        return `alt_text ${c?.score} — the undescribed picture was not counted`;
      if (!namesCriterion(r, "1.1.1", "alt_text")) return "1.1.1 was not named";
      const step = planOf(r).find((s) => s.categoryId === "alt_text");
      const source = step?.routes.find((x) => x.tool === "source");
      if (!source) return "the to-do list has no source route for the picture";
      if (source.label !== "Easiest — fix the PowerPoint file, then re-export")
        return `the source route is labelled "${source.label}"`;
      if (/\bWord\b/.test(source.steps.join(" ")))
        return "a PDF from PowerPoint is still sent to Word's menus";
      return /Export the PDF again/.test(source.steps.at(-1) ?? "")
        ? null
        : "the source route does not end with exporting the PDF again";
    },
  },
  {
    file: "synthetic-250-unscoped-cell-tables-stored-backwards.pdf",
    truth:
      "Four tables of invented data on four pages, every header cell scoped but one: the label of row 5 in the FOURTH table. The file stores the tables last-first, which is legal, and the report used to number tables in storage order: it would have called this one 'Table 1', and said nothing about which cell. The report must number tables in reading order and name the exact cell everywhere it tells the author what to do: page 4, table 4 of 4, row 5, column 1, the cell's words, and Scope = Row. The to-do list must offer only the fix in the PDF: a new export from Word writes no Scope and would undo the cells already set. And nothing may say that every table's headers are associated.",
    build: () => gridDoc(gardenTables(true), "Shelf Lists", { backwards: true }),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!t || t.score !== 95) return `table_markup scored ${t?.score}, not 95`;
      const want =
        "Page 4 \u00b7 Table 4 of 4 \u00b7 Row 5 \u00b7 Column 1 | Purple with white dots | Set its Scope to Row";
      const got = placesOf(r);
      if (got.length !== 1 || got[0] !== want) return `named: ${got.join(" ;; ") || "nothing"}`;
      const line = t.findings.find((f) => f.startsWith("Where: "));
      if (
        !line?.includes(
          "page 4, table 4 of 4 (\u201cList D Plant Labels on the Shelf\u201d), row 5, column 1: \u201cPurple with white dots\u201d. Set its Scope to Row.",
        )
      )
        return `the finding reads: ${line}`;
      const step = planOf(r).find((s) => s.categoryId === "table_markup");
      if (step?.routes.length !== 1 || step.routes[0]?.tool !== "acrobat")
        return "the to-do list sends the author back to the source document";
      if (
        !step.routes[0].steps.some((s) => /^Go to page 4, table 4 of 4 .*row 5, column 1/.test(s))
      )
        return "no step names the page, the table, the row and the column";
      return t.findings.some((f) => f.startsWith("Header cells are programmatically associated"))
        ? "the report also says that every header is associated"
        : null;
    },
  },
  {
    file: "synthetic-251-every-cell-scoped-twin.pdf",
    truth:
      "The same four tables, stored backwards too, with that one cell scoped. Nothing is wrong: 100/A, no cell named, no step for tables.",
    build: () => gridDoc(gardenTables(false), "Shelf Lists", { backwards: true }),
    check: (r) =>
      r.overallScore !== 100
        ? `scored ${r.overallScore}/${r.grade}`
        : placesOf(r).length || /Where: /.test(allFindings(r))
          ? "a cell was named in a table with nothing to fix"
          : null,
  },
  {
    file: "synthetic-252-unscoped-cell-in-a-three-page-table.pdf",
    truth:
      "A table of 37 rows over three pages whose group labels each span four rows, with one bed's label on page 3 unscoped. It is the FIRST cell of its row and it is in column 2: the group label above covers column 1. The report must say page 3, column 2, and both the row of the table (29) and the row on that page (4), because nobody can count to 29 across pages. Its position does not settle Row or Column (it is not in the first column), so the report must leave that to the author.",
    build: () => gridDoc([longTable((row) => row === 29)], "List of Garden Beds"),
    check: (r) => {
      const got = placesOf(r);
      return got.length === 1 &&
        got[0]!.startsWith(
          "Page 3 \u00b7 Row 4 on that page (row 29 of the table) \u00b7 Column 2 | Bed 28 | Set its Scope to Column if",
        )
        ? null
        : `named: ${got.join(" ;; ") || "nothing"}`;
    },
  },
  {
    file: "synthetic-253-unscoped-cell-page-not-recorded.pdf",
    truth:
      "A table whose unscoped label carries no page, nor does its row or the table: the file does not say where it is. A guess would send the author to the wrong page, so the report must give the table, row and column and say the page is not recorded, and it must not quote words it could not read.",
    build: () =>
      gridDoc(
        [
          {
            rows: [
              { page: 1, cells: [H("Shape", "Column"), H("Red", "Column"), H("Gray", "Column")] },
              { page: 1, cells: [H("Square", "Row"), ...D("61", "62")] },
              { page: 1, cells: [H("Triangle", undefined, { noPage: true }), ...D("71", "72")] },
            ],
          },
        ],
        "Painted Blocks",
      ),
    check: (r) => {
      if (
        !allFindings(r).includes(
          "Where: page not recorded in the file, the table, row 3, column 1 (no text could be read). Set its Scope to Row.",
        )
      )
        return "the finding does not say that the page is not recorded";
      const got = placesOf(r);
      return got.length === 1 &&
        got[0] ===
          "Page not recorded in the file \u00b7 Row 3 \u00b7 Column 1 |  | Set its Scope to Row"
        ? null
        : `named: ${got.join(" ;; ") || "nothing"}`;
    },
  },
  {
    file: "synthetic-255-table-inside-an-unscoped-cell.pdf",
    truth:
      "An unscoped header cell that holds a small table of its own. The report quotes the header's words so the author can find it, and the data-retention policy says data cells are never quoted: the inner table's cell must appear nowhere in the report, though it sits inside the cell being quoted.",
    build: () =>
      gridDoc(
        [
          {
            rows: [
              { page: 1, cells: [H("Shape", "Column"), H("Red", "Column"), H("Gray", "Column")] },
              { page: 1, cells: [H("Square", "Row"), ...D("61", "62")] },
              {
                page: 1,
                cells: [H("Triangle", undefined, { inner: "QUOTEDNOWHERE" }), ...D("71", "72")],
              },
            ],
          },
        ],
        "Painted Blocks",
      ),
    check: (r) => {
      if (JSON.stringify(r).includes("QUOTEDNOWHERE")) return "a data cell was quoted";
      const got = placesOf(r);
      return got.length === 1 &&
        got[0] === "Page 1 \u00b7 Row 3 \u00b7 Column 1 | Triangle | Set its Scope to Row"
        ? null
        : `named: ${got.join(" ;; ") || "nothing"}`;
    },
  },
  // ---- 2026-12-03: a picture tagged as part of a paragraph ----
  {
    file: "synthetic-256-photo-tagged-inside-a-paragraph.pdf",
    truth:
      "A described <Figure> (a photograph with alt text), and a second photograph painted inside a <P> — in the tags, so a screen reader reaches it, but tagged as part of the paragraph rather than as a Figure, so it has no description to read. The census counted only figure tags and pictures outside the tags, and the second photograph counted as neither: alt text read 100. Real reports in the test set had cover photos, a county map appendix, the state seal and a logo tagged this way (found 2026-10-26, judged 2026-12-03). It must be counted against coverage — alt_text 50 (1 of 2), 1.1.1 named — and placed: page 1, as a picture tagged as part of the text.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 120 0 0 120 72 520 cm /Im2 Do Q\nEMC\n` +
        `/P << /MCID 2 >> BDC\nq 120 0 0 120 300 520 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R /Im2 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 13 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (A gray square on a white page.) >>",
          "<< /Nums [0 [7 0 R 8 0 R 13 0 R]] >>",
          FONT,
          GRAY_IMG(11),
          SHADOW_IMG,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 2 >>",
        ],
        "<< /Title (Garden Report) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 50)
        return `alt_text ${c?.score}, not 50 — the photograph inside the paragraph was not counted`;
      if (!/^1 image\(s\) are tagged inside a text element/m.test(c.findings.join("\n")))
        return "the photograph inside the paragraph was not reported";
      const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
      if (where.length !== 1 || where[0]!.image?.kind !== "intext" || where[0]!.image?.page !== 1)
        return `placed: ${JSON.stringify(where.map((d) => d.image))}`;
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  {
    file: "synthetic-257-photo-in-paragraph-figure-twin.pdf",
    truth:
      "The corrected twin of synthetic-256: the same second photograph, still inside the paragraph, now wrapped in a <Figure> with a description. A picture inside a Figure, or inside anything carrying its own text alternative, is described — it must not be counted: alt_text 100, nothing to place.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 120 0 0 120 72 520 cm /Im2 Do Q\nEMC\n` +
        `/Figure << /MCID 2 >> BDC\nq 120 0 0 120 300 520 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R /Im2 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R 13 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (A gray square on a white page.) >>",
          "<< /Nums [0 [7 0 R 8 0 R 14 0 R]] >>",
          FONT,
          GRAY_IMG(11),
          SHADOW_IMG,
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 14 0 R >>",
          "<< /Type /StructElem /S /Figure /P 13 0 R /Pg 3 0 R /K 2 /Alt (A second gray square beside the first.) >>",
        ],
        "<< /Title (Garden Report) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 100)
        return `alt_text ${c?.score}, not 100 — a described picture was counted`;
      const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
      return where.length === 0 ? null : `placed: ${JSON.stringify(where.map((d) => d.image))}`;
    },
  },
  // ---- 2026-12-03 (red/blue): an icon small in pixels, drawn large ----
  {
    file: "synthetic-258-small-icon-drawn-large.pdf",
    truth:
      "A described <Figure>, and beside it a 40-by-40-pixel icon painted outside every tag but drawn 250 points wide — a third of the page. The 50-pixel rule skips spacers and bullets by their pixel size, so this icon vanished from the census and alt text read 100 (found by the red/blue review of 2026-12-03). An image under 50 pixels drawn over at least 5% of the page is a picture a reader sees: alt_text 50 (1 of 2), 1.1.1 named, the icon placed as a picture outside the tags.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 120 0 0 120 72 520 cm /Im2 Do Q\nEMC\n` +
        `q 250 0 0 250 300 400 cm /Im1 Do Q\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R /Im2 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (A gray square on a white page.) >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
          SMALL_ICON_IMG,
          SHADOW_IMG,
        ],
        "<< /Title (Garden Report) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 50)
        return `alt_text ${c?.score}, not 50 — the icon drawn large was skipped as tiny`;
      const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
      if (where.length !== 1 || where[0]!.image?.kind !== "untagged")
        return `placed: ${JSON.stringify(where.map((d) => d.image))}`;
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  {
    file: "synthetic-259-small-icon-drawn-large-decorative-twin.pdf",
    truth:
      "The corrected twin of synthetic-258: the same 40-pixel icon drawn 250 points wide, now marked as decoration (an /Artifact run). Decoration needs no description: alt_text 100, nothing placed.",
    build: () => {
      const content =
        `/P << /MCID 0 >> BDC\nBT /F1 11 Tf 72 720 Td (${LONG("Body text")}) Tj ET\nEMC\n` +
        `/Figure << /MCID 1 >> BDC\nq 120 0 0 120 72 520 cm /Im2 Do Q\nEMC\n` +
        `/Artifact BMC\nq 250 0 0 250 300 400 cm /Im1 Do Q\nEMC\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 10 0 R >> /XObject << /Im1 11 0 R /Im2 12 0 R >> >> /Contents 4 0 R /StructParents 0 >>",
          stream(content),
          "<< /Type /StructTreeRoot /K 6 0 R /ParentTree 9 0 R >>",
          "<< /Type /StructElem /S /Document /P 5 0 R /K [7 0 R 8 0 R] >>",
          "<< /Type /StructElem /S /P /P 6 0 R /Pg 3 0 R /K 0 >>",
          "<< /Type /StructElem /S /Figure /P 6 0 R /Pg 3 0 R /K 1 /Alt (A gray square on a white page.) >>",
          "<< /Nums [0 [7 0 R 8 0 R]] >>",
          FONT,
          SMALL_ICON_IMG,
          SHADOW_IMG,
        ],
        "<< /Title (Garden Report) >>",
      );
    },
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 100) return `alt_text ${c?.score}, not 100 — decoration was counted`;
      const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
      return where.length === 0 ? null : `placed: ${JSON.stringify(where.map((d) => d.image))}`;
    },
  },
  {
    file: "synthetic-254-many-unscoped-cells.pdf",
    truth:
      "The three-page table with all 36 bed labels unscoped. Listing every one would bury the report, and stopping at some without saying so would send the author away with the job half done: the first 25 are named one by one, and the other 11 are counted by page. The two numbers must add up to the number reported.",
    build: () => gridDoc([longTable((row) => row > 1)], "List of Garden Beds"),
    check: (r) => {
      const t = cat("table_markup")(r);
      const named = placesOf(r);
      if (named.length !== 25) return `${named.length} cells named, not 25`;
      const more = t?.findings.find((f) => f.startsWith("And "));
      if (more !== "And 11 more header cell(s) without Scope: page 3 (11).")
        return `the rest reads: ${more}`;
      return t?.findings.some((f) => f.startsWith("36 <TH> cell(s) missing Scope"))
        ? null
        : "the count reported is not 25 + 11";
    },
  },
  // ---- 2026-12-04 (accuracy review): tags the document does not use ----
  {
    file: "synthetic-260-tag-tree-the-catalog-does-not-use.pdf",
    truth:
      "A complete tag tree sits in the file — headings, a paragraph, a described figure — but the document catalog does not point to it, so no screen reader, and no viewer, ever finds it. The file is NOT tagged. The checker used to accept any object that called itself a StructTreeRoot and graded this 100/A (found by the accuracy review of 2026-12-04). Only the tree the catalog names counts: the document is reported as not tagged — text 50, reading order 0, its figure and heading no longer credited, 65/D, the grade the same page gets with no tags in it at all.",
    build: () => wellBuiltDoc({ catalogNamesTree: false }),
    check: (r) => {
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.not_tagged"))
        return "a tag tree the catalog does not name was accepted as the document's tags";
      return notTaggedVerdict(r);
    },
  },
  {
    file: "synthetic-261-tags-removed-by-a-later-save.pdf",
    truth:
      "The well-built document of synthetic-01, then saved again the way an editing tool does (an incremental save): a new catalog, written after the first, that no longer names the tag tree. The old tree is still in the bytes; the document no longer has one. Graded 100/A before 2026-12-04. It must be reported as not tagged — the same answer the checker gives once any tool rewrites the file.",
    build: () =>
      incrementalUpdate(wellBuiltDoc({ catalogNamesTree: true }), {
        1: "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
      }),
    check: (r) => {
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.not_tagged"))
        return "tags a later save removed were still read as the document's tags";
      return notTaggedVerdict(r);
    },
  },
  // ---- 2026-12-04 (accuracy review): the body marked as decoration ----
  {
    file: "synthetic-262-body-text-marked-as-decoration.pdf",
    truth:
      'A tagged heading, and under it ten lines of body text wrapped in one /Artifact run — the mark for page numbers and running headers, which tells a screen reader to skip what is inside. The reader hears the heading and nothing else. The checker counted artifact text as "handled" and graded this 100/A (accuracy review, 2026-12-04; five real one-page reports in the test set are built this way). When most of a document\'s text is marked as decoration it is content hidden from assistive technology: text extractability is Critical, 1.3.1 is named, and the report says which pages.',
    build: () => artifactBodyDoc({ bodyIsArtifact: true }),
    check: (r) => {
      const t = cat("text_extractability")(r);
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.text_marked_as_artifact"))
        return "body text marked as decoration was not reported";
      if (t?.severity !== "Critical")
        return `text_extractability ${t?.score}/${t?.severity}, not Critical`;
      const d = (t.findingDetails ?? []).find(
        (x) => x.code === "pdf.text_extractability.text_marked_as_artifact",
      );
      if (!d?.pages?.includes(1)) return `page 1 was not named: ${JSON.stringify(d?.pages)}`;
      if (hasCode(r, "text_extractability", "pdf.text_extractability.artifacts_tagged"))
        return "the report still praises the artifact marks for separating decoration from content";
      if (!namesCriterion(r, "1.3.1", "text_extractability")) return "1.3.1 was not named";
      return r.overallScore === 69 && r.grade === "D"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 69/D`;
    },
  },
  {
    file: "synthetic-263-running-header-and-page-number-twin.pdf",
    truth:
      "The corrected twin of synthetic-262: the same ten lines of body text, now tagged as a paragraph, with a running header and a page number marked as decoration — which is exactly what the mark is for. A fifth of the page's text is decoration here; nothing is hidden. Text extractability 100, nothing reported against the artifact marks.",
    build: () => artifactBodyDoc({ bodyIsArtifact: false }),
    check: (r) => {
      const t = cat("text_extractability")(r);
      if (hasCode(r, "text_extractability", "pdf.text_extractability.text_marked_as_artifact"))
        return "a running header and a page number were reported as hidden content";
      if (t?.score !== 100) return `text_extractability ${t?.score}, not 100`;
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.artifacts_tagged"))
        return "the artifact marks were not reported as decoration set apart from content";
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  // ---- 2026-12-23 (assessment): tags deleted, marks left behind ----
  {
    file: "synthetic-361-most-tags-deleted.pdf",
    truth:
      "A page of twenty paragraphs whose tags were deleted for sixteen of them. The words still carry their marks on the page, so a count of marked text called all of it tagged and the file scored 100/A. A screen reader starts from the tags and hears a fifth of the page: text extractability is Critical, 1.3.1 is named, and the to-do list says to make the tags again.",
    build: () => deletedTagsDoc(4),
    check: lostTags,
  },
  {
    file: "synthetic-362-tag-list-with-nothing-in-it.pdf",
    truth:
      "The page of synthetic-361 with an empty tag list: the document says it is tagged, every paragraph is marked, a heading tag is left over in the file, and nothing leads to any of it. A screen reader gets no structure at all. The leftover tag earned full credit for headings and reading order, and the file scored 100/A. It must be graded like a document without tags, whose 1.3.1 and 1.3.2 failures are named: 69/D.",
    build: () => deletedTagsDoc("none"),
    check: (r) => {
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.struct_tree_empty"))
        return "the empty tag list was not reported";
      if (cat("heading_structure")(r)?.score === 100) return "a leftover heading tag earned credit";
      if (!namesCriterion(r, "1.3.1", "text_extractability")) return "1.3.1 was not named";
      if (!namesCriterion(r, "1.3.2", "reading_order")) return "1.3.2 was not named";
      return r.overallScore === 69 ? null : `graded ${r.overallScore}, not 69`;
    },
  },
  {
    file: "synthetic-363-every-tag-in-place-twin.pdf",
    truth:
      "The page of synthetic-361 with a tag for every paragraph. Nothing is out of reach and nothing may be reported: 100/A.",
    build: () => deletedTagsDoc(20),
    check: (r) => {
      if (hasCode(r, "text_extractability", "pdf.text_extractability.text_outside_tree"))
        return "tagged text was reported as out of reach";
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  {
    file: "synthetic-364-two-tags-deleted-of-twenty.pdf",
    truth:
      "The page of synthetic-361 with two of its twenty paragraphs untagged by the same mistake, a tenth of the text. Real files lose up to 13% this way in repeated headers and stray lines, so the check fails a document only from a fifth. The report must not accuse this one of losing its text.",
    build: () => deletedTagsDoc(18),
    check: (r) =>
      hasCode(r, "text_extractability", "pdf.text_extractability.text_outside_tree")
        ? "a tenth of the text was treated as a fifth"
        : null,
  },
  // ---- 2026-12-23 (accuracy): whole pages hidden, and other alphabets ----
  {
    file: "synthetic-365-one-page-of-three-marked-as-decoration.pdf",
    truth:
      "A report of three pages whose second page, a list of ten trees, is marked as decoration from top to bottom. A screen reader goes from page 1 to page 3 and gives no sign that a page was there. The rule asked only whether MOST of a document was hidden. Four real reports were built this way, one with a whole page of grants. Page 2 must be named, text extractability loses points and 1.3.1 is named. Page 3 has nothing but one word and the club's notice, which every page carries as decoration: that is what the mark is for, so page 3 must not be named.",
    build: () => hiddenPageDoc("decoration"),
    check: (r) => {
      const d = (cat("text_extractability")(r)?.findingDetails ?? []).find(
        (x) => x.code === "pdf.text_extractability.pages_marked_as_artifact",
      );
      if (!d) return "a page marked as decoration was not reported";
      if (JSON.stringify(d.pages) !== "[2]") return `pages named: ${JSON.stringify(d.pages)}`;
      if (hasCode(r, "text_extractability", "pdf.text_extractability.artifacts_tagged"))
        return "the report still praises the artifact marks";
      if (!planOf(r).some((s) => s.title === "Tag the pages that are marked as decoration"))
        return "the to-do list does not say to tag the page";
      return namesCriterion(r, "1.3.1", "text_extractability") ? null : "1.3.1 was not named";
    },
  },
  {
    file: "synthetic-366-the-same-notice-on-every-page-twin.pdf",
    truth:
      "The report of synthetic-365 with the list on page 2 tagged. The club's notice is still marked as decoration on every page, and on page 3 it is nearly all of the text. A notice that repeats is the proper use of the mark: nothing is hidden and nothing may be reported. 100/A.",
    build: () => hiddenPageDoc("tagged"),
    check: (r) =>
      (r.conformance?.failures ?? []).length > 0
        ? "a repeated notice was reported as hidden content"
        : r.overallScore === 100
          ? null
          : `graded ${r.overallScore}, not 100`,
  },
  {
    file: "synthetic-367-russian-text-declared-english.pdf",
    truth:
      "A library notice in Russian, tagged and titled, that declares its language as English. A screen reader follows the declaration. The language check compared common words of seven languages, none written in Cyrillic, so it said nothing and the file scored 100/A. The letters settle it: title and language loses points, 3.1.1 is named, and the report says Cyrillic, which it can see, not Russian, which it cannot tell from its neighbors.",
    build: () => otherAlphabetDoc(RUSSIAN_NOTICE, "Village Library Notice"),
    check: (r) => {
      if (!hasCode(r, "title_language", OTHER_ALPHABET))
        return "Russian text declared as English was not reported";
      if (cat("title_language")(r)?.score !== 75)
        return `title_language ${cat("title_language")(r)?.score}, not 75`;
      return namesCriterion(r, "3.1.1", "title_language") ? null : "3.1.1 was not named";
    },
  },
  {
    file: "synthetic-368-russian-text-marked-inside-the-page-twin.pdf",
    truth:
      "The notice of synthetic-367, with every passage marked as Russian inside the page. That is how Word records the language of a passage when it makes a PDF, and neither the tags nor the document's properties show it. A screen reader is told to switch, so the file must not be accused: 100/A.",
    build: () => otherAlphabetDoc(RUSSIAN_NOTICE, "Village Library Notice", "ru-RU"),
    check: (r) =>
      hasCode(r, "title_language", OTHER_ALPHABET)
        ? "text marked with its language inside the page was reported"
        : r.overallScore === 100
          ? null
          : `graded ${r.overallScore}, not 100`,
  },
  {
    file: "synthetic-369-english-with-a-broken-letter-map.pdf",
    truth:
      "An English notice whose font names its letters wrongly, so that every word comes out as rare Chinese characters. The document is in English and declares English. Characters picked at random are not Chinese text, and the report must not say the document is written in Chinese.",
    build: () => otherAlphabetDoc(BROKEN_MAP_NOTICE, "Village Library Notice"),
    check: (r) =>
      hasCode(r, "title_language", OTHER_ALPHABET)
        ? "a font with a broken letter map was taken for Chinese"
        : null,
  },
  // ---- 2026-12-04 (accuracy review): pictures the image count missed ----
  {
    file: "synthetic-264-same-image-reused-outside-the-tags.pdf",
    truth:
      "One stored photograph, drawn three times on the page: once inside a described <Figure>, and twice more elsewhere on the page outside every tag. A reader sees three pictures and a screen reader is told about one. The count kept one picture per stored image per page, so the two untagged ones vanished and alt text read 100 (accuracy review, 2026-12-04). Each place a picture is drawn is a picture: alt_text 33 (1 of 3), both placed as pictures outside the tags, 1.1.1 named.",
    build: () =>
      pictureDoc(
        [
          DESCRIBED_PHOTO,
          { image: "photo", at: [120, 120, 300, 520], mark: "none" },
          { image: "photo", at: [120, 120, 72, 300], mark: "none" },
        ],
        "Garden Report",
      ),
    check: pictureCensus({ score: 33, untagged: 2 }),
  },
  {
    file: "synthetic-265-same-image-in-three-described-figures-twin.pdf",
    truth:
      "The corrected twin of synthetic-264: the same stored photograph drawn three times, each time inside its own described <Figure>. Three pictures, three descriptions: alt_text 100, nothing placed.",
    build: () =>
      pictureDoc(
        [
          DESCRIBED_PHOTO,
          {
            image: "photo",
            at: [120, 120, 300, 520],
            mark: "figure",
            alt: "The same gray square, second copy.",
          },
          {
            image: "photo",
            at: [120, 120, 72, 300],
            mark: "figure",
            alt: "The same gray square, third copy.",
          },
        ],
        "Garden Report",
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!hasCode(r, "alt_text", "pdf.alt_text.all_images_have_alt"))
        return "three described figures were not reported as all described";
      return pictureCensus({ score: 100, untagged: 0 })(r) ?? (c ? null : "no alt_text category");
    },
  },
  {
    file: "synthetic-266-line-drawing-stored-as-a-stencil.pdf",
    truth:
      "A described <Figure>, and a large line drawing outside every tag, stored the way scanners and drawing programs often store black-and-white art: an 800-by-600 image mask (a stencil painted in the current colour). The count looked only at ordinary images, so the drawing was never seen and alt text read 100. A stencil a reader sees is a picture: alt_text 50 (1 of 2), placed as a picture outside the tags, 1.1.1 named.",
    build: () =>
      pictureDoc(
        [DESCRIBED_PHOTO, { image: "stencil", at: [400, 300, 72, 150], mark: "none" }],
        "Garden Report",
      ),
    check: pictureCensus({ score: 50, untagged: 1 }),
  },
  {
    file: "synthetic-267-picture-written-inline-in-the-page.pdf",
    truth:
      "A described <Figure>, and a second picture outside every tag whose pixels are written straight into the page's drawing instructions (an inline image) instead of being stored as an object. The count looked only at stored images, so it was never seen and alt text read 100. alt_text 50 (1 of 2), placed as a picture outside the tags, 1.1.1 named.",
    build: () =>
      pictureDoc(
        [DESCRIBED_PHOTO, { image: "inline", at: [300, 240, 72, 220], mark: "none" }],
        "Garden Report",
      ),
    check: pictureCensus({ score: 50, untagged: 1 }),
  },
  {
    file: "synthetic-268-wide-banner-under-fifty-pixels-tall.pdf",
    truth:
      "A described <Figure>, and a letterhead banner outside every tag: 600 pixels wide, 45 tall, drawn six and a half inches across the page. The rule that skips spacers and bullets skipped anything under 50 pixels in EITHER direction, so the banner vanished and alt text read 100. An image is a spacer only when it is small both ways as drawn: alt_text 50 (1 of 2), placed as a picture outside the tags, 1.1.1 named.",
    build: () =>
      pictureDoc(
        [DESCRIBED_PHOTO, { image: "banner", at: [468, 35, 72, 440], mark: "none" }],
        "Garden Report",
      ),
    check: pictureCensus({ score: 50, untagged: 1 }),
  },
  {
    file: "synthetic-269-small-logo-drawn-an-inch-wide.pdf",
    truth:
      "A described <Figure>, and a logo outside every tag saved at 48 by 48 pixels and drawn one inch square. Two pixels short of the 50-pixel rule, it was skipped as a spacer and alt text read 100. A logo an inch across is a picture a reader sees: alt_text 50 (1 of 2), placed as a picture outside the tags, 1.1.1 named.",
    build: () =>
      pictureDoc(
        [DESCRIBED_PHOTO, { image: "logo48", at: [72, 72, 300, 540], mark: "none" }],
        "Garden Report",
      ),
    check: pictureCensus({ score: 50, untagged: 1 }),
  },
  {
    file: "synthetic-270-bullet-rule-and-colour-block-twin.pdf",
    truth:
      "The other side of synthetics 268 and 269, and the reason the spacer rule exists: a described <Figure>, and three untagged images that are NOT pictures — a 40-pixel bullet drawn a quarter of an inch wide, a ruled line saved as a 600-by-4 image, and a single pixel stretched over a third of the page as a block of colour. None of them can show anything to describe. They must stay out of the count: alt_text 100, nothing placed.",
    build: () =>
      pictureDoc(
        [
          DESCRIBED_PHOTO,
          { image: "icon40", at: [18, 18, 300, 600], mark: "none" },
          { image: "rule", at: [468, 3, 72, 480], mark: "none" },
          { image: "pixel", at: [300, 200, 72, 200], mark: "none" },
        ],
        "Garden Report",
      ),
    check: pictureCensus({ score: 100, untagged: 0 }),
  },
  {
    file: "synthetic-271-same-image-in-four-figures-two-undescribed.pdf",
    truth:
      'One stored photograph drawn in four <Figure> tags; the second and third have no description. The report must send the author to two PICTURES. Because the count kept one picture per stored image, only the first figure was known to hold one, and the report called the other two "a drawn shape, not a picture" and advised marking them as decoration (accuracy review, 2026-12-04). alt_text 50 (2 of 4); both undescribed figures listed as pictures and placed on the page; no drawn shape anywhere in the report.',
    build: () =>
      pictureDoc(
        [
          DESCRIBED_PHOTO,
          { image: "photo", at: [120, 120, 300, 520], mark: "figure" },
          { image: "photo", at: [120, 120, 72, 300], mark: "figure" },
          {
            image: "photo",
            at: [120, 120, 300, 300],
            mark: "figure",
            alt: "The same gray square, fourth copy.",
          },
        ],
        "Garden Report",
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 50) return `alt_text ${c?.score}, not 50`;
      if (hasCode(r, "alt_text", "pdf.alt_text.drawn_shapes"))
        return "an undescribed photograph was called a drawn shape";
      const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
      const kinds = where.map((d) => d.image?.kind);
      if (where.length !== 2 || kinds.some((k) => k !== "picture"))
        return `placed: ${JSON.stringify(where.map((d) => d.image))}`;
      if (where.some((d) => d.image?.box === undefined))
        return "an undescribed photograph was not placed on the page";
      const listed = c.findings.filter(
        (_, k) => c.findingDetails?.[k]?.code === "pdf.alt_text.missing_list_item",
      );
      return listed.length === 2 && listed.every((l) => l.includes("(a picture)"))
        ? null
        : `listed: ${JSON.stringify(listed)}`;
    },
  },
  {
    file: "synthetic-272-undescribed-small-logo-in-a-figure.pdf",
    truth:
      'A <Figure> with no description holding a logo saved at 48 by 48 pixels and drawn about three quarters of an inch square. The figure was counted, but because the small image was skipped as a spacer the report called it "a drawn shape, not a picture". It is a picture: alt_text 0 (0 of 1), listed and placed as a picture, no drawn shape in the report.',
    build: () =>
      pictureDoc([{ image: "logo48", at: [50, 50, 72, 600], mark: "figure" }], "Garden Report"),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0`;
      if (hasCode(r, "alt_text", "pdf.alt_text.drawn_shapes"))
        return "an undescribed logo was called a drawn shape";
      const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
      return where.length === 1 && where[0]!.image?.kind === "picture"
        ? null
        : `placed: ${JSON.stringify(where.map((d) => d.image))}`;
    },
  },
  {
    file: "synthetic-273-undescribed-tiny-icon-in-a-figure.pdf",
    truth:
      'A <Figure> with no description holding a 40-pixel icon drawn a quarter of an inch wide. An icon that small is left out of the count of pictures OUTSIDE the tags (it is the size of a bullet) — but this one is inside a figure tag, so a screen reader stops on it and has nothing to say. The report must not call it "a drawn shape, not a picture": the file holds an image there. alt_text 0 (0 of 1), listed as a picture, no drawn shape in the report.',
    build: () =>
      pictureDoc([{ image: "icon40", at: [18, 18, 72, 640], mark: "figure" }], "Garden Report"),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0`;
      if (hasCode(r, "alt_text", "pdf.alt_text.drawn_shapes"))
        return "an undescribed icon was called a drawn shape";
      const listed = c.findings.filter(
        (_, k) => c.findingDetails?.[k]?.code === "pdf.alt_text.missing_list_item",
      );
      if (listed.length !== 1 || !listed[0]!.includes("(a picture)"))
        return `listed: ${JSON.stringify(listed)}`;
      const where = (c.findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");
      return where.length === 1 && where[0]!.image?.kind === "picture"
        ? null
        : `placed: ${JSON.stringify(where.map((d) => d.image))}`;
    },
  },
  // ---- 2026-12-04 (accuracy review): a scan dressed up as tagged figures ----
  {
    file: "synthetic-274-scanned-pages-wrapped-in-described-figures.pdf",
    truth:
      'Five pages, each one page-sized image inside a <Figure> described "Scanned page 1" … "Scanned page 5", each with a real footer line ("Page 1"). Every check a machine can run passed: tagged, every picture described, a title, a language — 100/A for a document a screen reader cannot read a word of (accuracy review, 2026-12-04). A page almost wholly covered by one image, with almost no real text, is a picture of a page; when most pages are, the document is an image of text whatever the figures say. It is scored as a scanned document: 0/F, the pages named, 1.1.1 in the verdict (the criterion a scan is reported under), the fix is OCR.',
    build: () =>
      pageImagesDoc(
        ["picture", "picture", "picture", "picture", "picture"],
        (n) => `Scanned page ${n}`,
      ),
    check: (r) => {
      const t = cat("text_extractability")(r);
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.pages_are_images"))
        return "pages that are pictures of pages were not reported";
      if (t?.score !== 0) return `text_extractability ${t?.score}, not 0`;
      const d = (t.findingDetails ?? []).find(
        (x) => x.code === "pdf.text_extractability.pages_are_images",
      );
      if (d?.count !== 5 || d?.total !== 5 || d?.pages?.join(",") !== "1,2,3,4,5")
        return `named: ${JSON.stringify({ count: d?.count, total: d?.total, pages: d?.pages })}`;
      if (!r.isScanned) return "not reported as a scanned document";
      if (!namesCriterion(r, "1.1.1", "text_extractability")) return "1.1.1 was not named";
      return r.overallScore === 0 && r.grade === "F"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 0/F`;
    },
  },
  {
    file: "synthetic-275-cover-and-back-cover-pictures-twin.pdf",
    truth:
      "The other side of synthetic-274: a four-page report whose front and back covers are full-page pictures in described figures, around two pages of real text. Half the pages are pictures — not most — and the text is all there to read. Full-page cover art is not a scan (a real four-page report in the test set has exactly this shape): not reported as scanned, text extractability 100, 100/A.",
    build: () =>
      pageImagesDoc(["picture", "text", "text", "picture"], (n) =>
        n === 1
          ? "Cover: rows of bean poles in the society's allotment in early summer."
          : "Back cover: the allotment gate with the society's notice board beside it.",
      ),
    check: (r) => {
      if (hasCode(r, "text_extractability", "pdf.text_extractability.pages_are_images"))
        return "cover art was reported as scanned pages";
      if (r.isScanned) return "a report with real text was reported as a scanned document";
      const t = cat("text_extractability")(r);
      if (t?.score !== 100) return `text_extractability ${t?.score}, not 100`;
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  // ---- 2026-12-04 (accuracy review): header cells that head nothing ----
  {
    file: "synthetic-279-one-header-cell-at-the-end-of-a-table.pdf",
    truth:
      "A ruled four-row table of seed orders with no header row: every cell is a data cell except the very last one, bottom right, which is tagged <TH>. The table rule asked only whether a <TH> existed anywhere, so one stray header cell bought the full header credit and the table scored 100 (accuracy review, 2026-12-04). A header cell labels something only from the first row or the start of a row. This table has no header structure: it scores exactly what a table with no <TH> scores, 1.3.1 is named, and the report says where its one header cell is not.",
    build: () =>
      gridDoc(
        [
          {
            rows: [
              { page: 1, cells: D("Seed", "Packets", "Cost") },
              { page: 1, cells: D("Runner bean", "12", "18.00") },
              { page: 1, cells: D("Beetroot", "8", "9.60") },
              { page: 1, cells: [...D("All seed", "20"), H("27.60")] },
            ],
          },
        ],
        "Seed Order",
      ),
    check: (r) => {
      if (!hasCode(r, "table_markup", "pdf.table_markup.headers_misplaced"))
        return "a lone header cell at the end of the table was accepted as the table's headers";
      if (!hasCode(r, "table_markup", "pdf.table_markup.headers_misplaced_item"))
        return "the table was not listed with where its header cell is";
      return unheaderedTableParity(r, { wholeDocument: true });
    },
  },
  {
    file: "synthetic-280-totals-row-tagged-as-headers.pdf",
    truth:
      "The same table with its TOTALS row — the last row — tagged as three header cells with Scope Column, and nothing tagged in the first row. Three <TH> cells, all scoped: every count the old rule made came out perfect, 100. But a header row at the bottom heads nothing, and the first cell of that row is followed only by more header cells, so it is not a row label either. No header structure: the unheadered-table score, 1.3.1 named.",
    build: () =>
      gridDoc(
        [
          {
            rows: [
              { page: 1, cells: D("Seed", "Packets", "Cost") },
              { page: 1, cells: D("Runner bean", "12", "18.00") },
              { page: 1, cells: D("Beetroot", "8", "9.60") },
              {
                page: 1,
                cells: [H("All seed", "Column"), H("20", "Column"), H("27.60", "Column")],
              },
            ],
          },
        ],
        "Seed Order",
      ),
    check: (r) => {
      if (!hasCode(r, "table_markup", "pdf.table_markup.headers_misplaced"))
        return "a totals row tagged as headers was accepted as the table's headers";
      return unheaderedTableParity(r, { wholeDocument: true });
    },
  },
  {
    file: "synthetic-281-title-row-then-header-row-twin.pdf",
    truth:
      "The other side of synthetics 279 and 280: the same table built the way many real ones are — a one-cell title row laid across the top (a data cell, spanning three columns), THEN the row of column headings, the data, and a totals row whose first cell is a row label. The headings are not in the table's literal first row, and they must not be treated as misplaced: a one-cell row is a title, and the first row of the grid is the header row. table_markup 100, nothing accused.",
    build: () =>
      gridDoc(
        [
          {
            rows: [
              { page: 1, cells: [{ text: "Seed order for the spring", colSpan: 3 }] },
              {
                page: 1,
                cells: [H("Seed", "Column"), H("Packets", "Column"), H("Cost", "Column")],
              },
              { page: 1, cells: D("Runner bean", "12", "18.00") },
              { page: 1, cells: D("Beetroot", "8", "9.60") },
              { page: 1, cells: [H("All seed", "Row"), ...D("20", "27.60")] },
            ],
          },
        ],
        "Seed Order",
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (hasCode(r, "table_markup", "pdf.table_markup.headers_misplaced"))
        return "a header row under a title row was called misplaced";
      if (t?.score !== 100) return `table_markup ${t?.score}, not 100`;
      return namesCriterion(r, "1.3.1", "table_markup") ? "1.3.1 asserted" : null;
    },
  },
  {
    file: "synthetic-282-top-row-headings-marked-as-row-headers.pdf",
    truth:
      'A table with a proper header row — three <TH> cells across the top — and every one of them marked Scope "Row". Scope is how the file tells a screen reader which cells a heading labels: marked "Row", each heading claims the cells beside it in the first row, and no column has a heading. Every header had a Scope, so the rule saw complete association: 100. When all of a table\'s headers sit on one edge and all carry the Scope of the other edge, the association is wrong, not present: table_markup loses its association points (85), 1.3.1 is named, the fix says which Scope to set.',
    build: () =>
      gridDoc(
        [
          {
            rows: [
              { page: 1, cells: [H("Seed", "Row"), H("Packets", "Row"), H("Cost", "Row")] },
              { page: 1, cells: D("Runner bean", "12", "18.00") },
              { page: 1, cells: D("Beetroot", "8", "9.60") },
              { page: 1, cells: D("Chard", "5", "6.25") },
            ],
          },
        ],
        "Seed Order",
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (!hasCode(r, "table_markup", "pdf.table_markup.scope_wrong_direction"))
        return 'top-row headings marked Scope "Row" were accepted as associated';
      if (t?.score !== 85) return `table_markup ${t?.score}, not 85`;
      if (!namesCriterion(r, "1.3.1", "table_markup")) return "1.3.1 was not named";
      return r.overallScore === 89 && r.grade === "B"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  {
    file: "synthetic-283-two-columns-of-row-labels-twin.pdf",
    truth:
      'The other side of synthetic-282: a table with no header row at all, whose every row begins with TWO row labels (a bed and a crop), each correctly marked Scope "Row". The second label of the first row is a header cell in the top row, not in the first column, marked "Row" — exactly the cell synthetic-282 is about — and here it is right. Headers that label their rows are in every row, so nothing is the wrong way round: table_markup 100, nothing accused.',
    build: () =>
      gridDoc(
        [
          {
            rows: [
              { page: 1, cells: [H("Bed 1", "Row"), H("Runner bean", "Row"), ...D("12")] },
              { page: 1, cells: [H("Bed 2", "Row"), H("Beetroot", "Row"), ...D("8")] },
              { page: 1, cells: [H("Bed 3", "Row"), H("Chard", "Row"), ...D("5")] },
            ],
          },
        ],
        "Planting Plan",
      ),
    check: (r) => {
      const t = cat("table_markup")(r);
      if (hasCode(r, "table_markup", "pdf.table_markup.scope_wrong_direction"))
        return "two columns of row labels were called the wrong way round";
      if (hasCode(r, "table_markup", "pdf.table_markup.headers_misplaced"))
        return "row labels were called misplaced";
      if (t?.score !== 100) return `table_markup ${t?.score}, not 100`;
      return namesCriterion(r, "1.3.1", "table_markup") ? "1.3.1 asserted" : null;
    },
  },
  // ---- 2026-12-04 (accuracy review): reported, and not true ----
  {
    file: "synthetic-285-described-figure-around-an-inner-figure.pdf",
    truth:
      'One photograph, tagged as a <Figure> inside another <Figure>, with the description on the OUTER one — a shape some exporters write for a framed picture or a grouped illustration. A screen reader reads the outer figure\'s description and treats what is inside as that one picture. The count took the two tags as two images and reported "1 of 2 image(s) have alternative text", a 1.1.1 failure against a described picture (accuracy review, 2026-12-04). A figure inside a figure that has a description is covered by it: one image, described — alt_text 100, nothing listed as missing, nothing placed.',
    build: () => nestedFigureDoc("A gray square on a white page."),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 100)
        return `alt_text ${c?.score}, not 100 — the inner figure was counted as an undescribed image`;
      if (hasCode(r, "alt_text", "pdf.alt_text.missing_list_item"))
        return "an image was listed as missing its description";
      if (!hasCode(r, "alt_text", "pdf.alt_text.all_images_have_alt"))
        return "the one described picture was not reported as described";
      const d = (c.findingDetails ?? []).find((x) => x.code === "pdf.alt_text.all_images_have_alt");
      if (d?.count !== 1 || d?.total !== 1) return `counted ${d?.count} of ${d?.total}, not 1 of 1`;
      return namesCriterion(r, "1.1.1", "alt_text") ? "1.1.1 asserted" : null;
    },
  },
  {
    file: "synthetic-286-inner-figure-under-a-placeholder-description.pdf",
    truth:
      'The other side of synthetic-285: the same nested figures, but the outer one is "described" only as "image 1" — a placeholder, which counts as no description. A placeholder covers nothing, so the picture inside is still undescribed and must still be reported: alt_text 0, 1.1.1 named.',
    build: () => nestedFigureDoc("image 1"),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0`;
      if (!hasCode(r, "alt_text", "pdf.alt_text.missing_list_item"))
        return "the undescribed picture was not listed";
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  // ---- 2026-12-04 (accuracy review): nothing in it is not a grade ----
  {
    file: "synthetic-290-no-pages.pdf",
    truth:
      "A valid PDF with no pages in it at all. There is nothing to read, so there is nothing to grade — but the checker graded it 55/F and listed four WCAG criteria failed by a document that does not exist (accuracy review, 2026-12-04). It is refused, the way a file that cannot be read is refused, with a message that says it has no pages.",
    build: () =>
      buildPdf(
        ["<< /Type /Catalog /Pages 2 0 R /Lang (en-US) >>", "<< /Type /Pages /Kids [] /Count 0 >>"],
        "<< /Title (Nothing Yet) >>",
      ),
    check: neverGraded,
    refused: refusedAsEmpty(/no pages/i),
  },
  {
    file: "synthetic-291-three-blank-tagged-pages.pdf",
    truth:
      'Three pages with nothing on them — no text, no picture, nothing drawn — in a file that is otherwise in order: tagged, titled, a language declared. It graded 69/D, "critical accessibility issues: Text Extractability", in a report whose verdict panel said no automated WCAG failures were detected: a judgement, and two that disagreed, about blank paper. A document with nothing in it is refused with a message that says so.',
    build: () => {
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 3 0 R /MarkInfo << /Marked true >> /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Kids [5 0 R 7 0 R 9 0 R] /Count 3 >>",
        "<< /Type /StructTreeRoot /K 4 0 R >>",
        "<< /Type /StructElem /S /Document /P 3 0 R /K [] >>",
      ];
      for (let k = 0; k < 3; k++)
        objs.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents ${6 + 2 * k} 0 R >>`,
          stream("\n"),
        );
      return buildPdf(objs, "<< /Title (Minutes of the Allotment Society) >>");
    },
    check: neverGraded,
    refused: refusedAsEmpty(/blank|nothing on/i),
  },
  {
    file: "synthetic-292-one-drawing-and-no-words-twin.pdf",
    truth:
      "The other side of synthetic-291: one page with no text and no picture on it, but something IS drawn — a bar chart made of four filled rectangles. That is content (and content with no text alternative, which is the finding). A page that has anything on it is never refused as blank: it is analysed and graded.",
    build: () =>
      buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
          "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 4 0 R >>",
          stream(
            "0.2 0.4 0.7 rg\n100 300 60 120 re f\n180 300 60 200 re f\n260 300 60 80 re f\n340 300 60 260 re f\n",
          ),
        ],
        "<< /Title (Crates Packed by Orchard) >>",
      ),
    check: (r) =>
      r.categories.length > 0 && typeof r.overallScore === "number"
        ? null
        : "a page with a drawing on it was not analysed",
  },
  {
    file: "synthetic-297-tagged-drawing-with-no-words-and-no-description.pdf",
    truth:
      'A tagged, titled one-page PDF whose whole content is a bar chart drawn with filled rectangles: no text, no stored picture, and no figure tag describing the drawing. The report marked Text Extractability Critical (which caps the grade at D) while its verdict panel said no automated WCAG failures were detected — a serious problem and no problem, on one page. A deduction the verdict cannot name may not move the grade, so the verdict names it: drawn content with no text and no description is a likely 1.1.1 failure, shown as "likely — please verify". Text Extractability stays Critical, and the verdict and the grade agree.',
    build: () => drawingOnlyDoc({ described: false }),
    check: (r) => {
      const t = cat("text_extractability")(r);
      if (t?.severity !== "Critical") return `text_extractability ${t?.score}/${t?.severity}`;
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.no_text_drawings_only"))
        return "the report does not say that the page is drawings with no words";
      if (r.conformance.status !== "fail")
        return `a Critical category beside a verdict of ${r.conformance.status}`;
      const f = r.conformance.failures.find(
        (x) => x.sc === "1.1.1" && x.category === "text_extractability",
      );
      if (!f) return "1.1.1 was not named against text extractability";
      return f.likely === true ? null : "the failure is not marked likely — please verify";
    },
  },
  {
    file: "synthetic-298-tagged-drawing-described-by-its-figure-twin.pdf",
    truth:
      "The corrected twin of synthetic-297: the same drawn bar chart, now inside a <Figure> with a description. There is still no text on the page — and nothing wrong with that: the one thing on the page has a text alternative. Text Extractability is not scored (there is no text layer to judge), alt text is 100, nothing is named in the verdict, 100/A.",
    build: () => drawingOnlyDoc({ described: true }),
    check: (r) => {
      const t = cat("text_extractability")(r);
      if (!t || t.score !== null)
        return `text_extractability was scored ${t?.score} for a described drawing`;
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.no_text_described_drawings"))
        return "the report does not say why the text layer was not scored";
      const alt = cat("alt_text")(r);
      if (alt?.score !== 100) return `alt_text ${alt?.score}, not 100`;
      if (r.conformance.failures.length > 0)
        return `named: ${r.conformance.failures.map((f) => f.sc).join(", ")}`;
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  // ---- 2026-12-04 (accuracy review): descriptions and labels that say nothing ----
  {
    file: "synthetic-299-alt-text-that-describes-nothing.pdf",
    truth:
      'Seven figures, every one with something in its description box and none of it a description: ".", "x", "TODO", "alt text", a camera\'s own file name ("DSC00123"), a screenshot\'s default name, and Word\'s machine-written guess ("A picture containing text" followed by "Description automatically generated" — it says so itself). A screen reader announces each of those and the listener learns nothing about the picture; WCAG calls this a failure of 1.1.1 (F30, text alternatives that are not alternatives). All seven counted as described and the document graded 100/A (accuracy review, 2026-12-04). Each is counted as missing: 0 of 7, alt_text 0, 1.1.1 named, each one quoted so the author can find it.',
    build: () =>
      altTextDoc(
        [
          ".",
          "x",
          "TODO",
          "alt text",
          "DSC00123",
          "Screenshot 2026-05-01 at 10.14.22",
          "A picture containing text Description automatically generated",
        ],
        "Garden Report",
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 0) return `alt_text ${c?.score}, not 0`;
      const d = (c.findingDetails ?? []).find((x) => x.code === "pdf.alt_text.images_with_alt");
      if (d?.count !== 0 || d?.total !== 7) return `counted ${d?.count} of ${d?.total}, not 0 of 7`;
      const listed = c.findings.filter(
        (_, k) => c.findingDetails?.[k]?.code === "pdf.alt_text.missing_list_item_placeholder",
      );
      if (listed.length !== 7) return `${listed.length} of 7 listed as placeholders`;
      for (const quoted of ["TODO", "DSC00123", "Screenshot", "automatically generated"])
        if (!listed.some((l) => l.includes(quoted)))
          return `"${quoted}" was not quoted in the list`;
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
  {
    file: "synthetic-300-short-descriptions-that-are-descriptions-twin.pdf",
    truth:
      'The other side of synthetic-299, and the reason every addition is an exact match: fourteen figures whose descriptions are short, or contain the very words 299 rejects, and are all real answers to "what is this picture?" — one-word names like the real test set\'s "Man" and "Bank", the bare words "Logo" and "Chart" (too short to be good, and still a person\'s call), "Logo of the Allotment Society", "Chart of crates packed by orchard", "X marks the old well on the plan", "Screenshot of the booking page", "A to-do list pinned to the shed door", "Description of plot 12 on the notice board", "Text of the bylaw on the gate". Whether a short description is good enough is a person\'s call; none of these is a placeholder. 14 of 14, alt_text 100, nothing named.',
    build: () =>
      altTextDoc(
        [
          "Man",
          "Bank",
          "Money",
          "Logo",
          "Chart",
          "Logo of the Allotment Society",
          "Chart of crates packed by orchard",
          "X marks the old well on the plan",
          "Screenshot of the booking page",
          "A to-do list pinned to the shed door",
          "Description of plot 12 on the notice board",
          "Text of the bylaw on the gate",
          "Test bed 3 after the first frost",
          "Img is the code printed on each seed tray",
        ],
        "Garden Report",
      ),
    check: (r) => {
      const c = cat("alt_text")(r);
      if (!c || c.score !== 100) {
        const listed = (c?.findings ?? []).filter(
          (_, k) => c?.findingDetails?.[k]?.code === "pdf.alt_text.missing_list_item",
        );
        return `alt_text ${c?.score}, not 100 — real descriptions were called placeholders: ${JSON.stringify(listed)}`;
      }
      return namesCriterion(r, "1.1.1", "alt_text") ? "1.1.1 asserted" : null;
    },
  },
  {
    file: "synthetic-301-form-tooltips-that-label-nothing.pdf",
    truth:
      'A form with two fields, both properly tagged, both with a tooltip — the text a screen reader announces as the field\'s name. One tooltip is "Text1", the name the form tool gave the field; the other is "undefined". "Text1, edit" tells the person filling in the form nothing. Any tooltip at all counted as a label, so the form scored 100. A tooltip that is blank, a note left for later, or the tool\'s own field name is not a label: 0 of 2 labelled, form accessibility 0, each tooltip quoted.',
    build: () => labelledFormDoc(["Text1", "undefined"]),
    check: (r) => {
      const c = cat("form_accessibility")(r);
      if (!c || c.score !== 0) return `form_accessibility ${c?.score}, not 0`;
      const quoted = c.findings.filter(
        (_, k) => c.findingDetails?.[k]?.code === "pdf.form_accessibility.placeholder_label_item",
      );
      if (quoted.length !== 2) return `${quoted.length} placeholder tooltip(s) quoted, not 2`;
      return quoted.some((l) => l.includes('"undefined"')) &&
        quoted.some((l) => l.includes('"Text1"'))
        ? null
        : `quoted: ${JSON.stringify(quoted)}`;
    },
  },
  {
    file: "synthetic-302-form-tooltips-that-are-labels-twin.pdf",
    truth:
      'The corrected twin of synthetic-301: the same form, the tooltips now "Text of your message" and "Field or plot number" — labels that happen to begin with the very words the tools use for their default names. Only a tooltip that is NOTHING BUT a default name is rejected: 2 of 2 labelled, form accessibility 100.',
    build: () => labelledFormDoc(["Text of your message", "Field or plot number"]),
    check: (r) => {
      const c = cat("form_accessibility")(r);
      if (!c || c.score !== 100) return `form_accessibility ${c?.score}, not 100`;
      return hasCode(r, "form_accessibility", "pdf.form_accessibility.placeholder_label_item")
        ? "a real label was called a placeholder"
        : null;
    },
  },
  {
    file: "synthetic-303-title-left-as-the-word-title.pdf",
    truth:
      'A well-built document whose title, in its properties, is the word "Title" — the placeholder a template shows where the title goes. A screen reader announces it as the document\'s name. A title was present and shown, so it earned full credit. A placeholder identifies nothing (WCAG 2.4.2, failure F25): it gets the partial credit a file name gets, 2.4.2 is named, and the finding says to replace it.',
    build: () => wellBuiltDoc({ catalogNamesTree: true, title: "Title" }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (!hasCode(r, "title_language", "pdf.title_language.title_tool_generated"))
        return 'the placeholder title "Title" was accepted as a title';
      if (c?.score !== 75) return `title_language ${c?.score}, not 75`;
      return namesCriterion(r, "2.4.2", "title_language") ? null : "2.4.2 was not named";
    },
  },
  // ---- 2026-12-04 (accuracy review): language codes that are no language ----
  {
    file: "synthetic-305-language-code-that-is-no-language.pdf",
    truth:
      'A well-built document that declares its language as "zz". That is no language: no screen reader has a voice for it, so the declaration tells assistive technology nothing — the same as declaring none. The check asked only for two or three letters, so "zz" earned full language credit and the document graded 100/A (accuracy review, 2026-12-04). A two-letter code must be one of the 184 real ones: the declaration earns the partial credit an unusable value gets (title and language 75), and 3.1.1 is named.',
    build: () => wellBuiltDoc({ catalogNamesTree: true, lang: "zz" }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (c?.score !== 75)
        return `title_language ${c?.score}, not 75 — "zz" was accepted as a language`;
      if (!namesCriterion(r, "3.1.1", "title_language")) return "3.1.1 was not named";
      return r.overallScore === 89 && r.grade === "B"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  {
    file: "synthetic-306-language-declared-as-undetermined.pdf",
    truth:
      'The same document declaring its language as "und" — the standard\'s own code for "undetermined", which some tools write when nobody chose a language. It is well formed and it is, by definition, not a language. Same answer as synthetic-305: title and language 75, 3.1.1 named.',
    build: () => wellBuiltDoc({ catalogNamesTree: true, lang: "und" }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (c?.score !== 75)
        return `title_language ${c?.score}, not 75 — "und" was accepted as a language`;
      return namesCriterion(r, "3.1.1", "title_language") ? null : "3.1.1 was not named";
    },
  },
  {
    file: "synthetic-307-three-letter-language-code-twin.pdf",
    truth:
      'The other side of synthetics 305 and 306: the same document declaring "eng-US" — English by its three-letter code, which is valid and which screen readers understand. Rejecting codes that are no language must not reject real ones written the long way: title and language 100, nothing named, 100/A.',
    build: () => wellBuiltDoc({ catalogNamesTree: true, lang: "eng-US" }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (c?.score !== 100) return `title_language ${c?.score}, not 100 — "eng-US" was rejected`;
      if (namesCriterion(r, "3.1.1", "title_language"))
        return "3.1.1 asserted against a valid code";
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  // ---- 2026-12-04 (accuracy review): how much of the text is outside the tags ----
  {
    file: "synthetic-309-nine-tenths-of-the-text-outside-the-tags.pdf",
    truth:
      "Twenty lines of text; two are inside a tagged paragraph and eighteen are painted outside every tag, so a screen reader following the tags is given a tenth of the page. From one tenth untagged to all of it, the deduction was one flat ceiling of 50 — Moderate, a C at worst — so this document scored the same as one with a stray paragraph outside the tags (accuracy review, 2026-12-04). The ceiling now falls as the share rises: 50 at a tenth, 40 at half, 0 at all of it. Nine tenths untagged leaves 8: Critical, a D at best, 1.3.1 named.",
    build: () => partlyTaggedDoc(2, 18),
    check: (r) => {
      const t = cat("text_extractability")(r);
      if (!hasCode(r, "text_extractability", "pdf.text_extractability.untagged_content"))
        return "the untagged text was not reported";
      if (t?.score !== 8)
        return `text_extractability ${t?.score}, not 8 (the ceiling at 90% untagged)`;
      if (t.severity !== "Critical") return `severity ${t.severity}, not Critical`;
      if (!namesCriterion(r, "1.3.1", "text_extractability")) return "1.3.1 was not named";
      return r.overallScore === 69 && r.grade === "D"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 69/D`;
    },
  },
  {
    file: "synthetic-310-four-lines-of-twenty-outside-the-tags-twin.pdf",
    truth:
      "The same twenty lines with sixteen tagged and four left outside the tags: a fifth of the text. A real defect and a smaller one, and it must stay where it was — Moderate, not Critical. The ceiling at a fifth is 48: a C at best, 1.3.1 named.",
    build: () => partlyTaggedDoc(16, 4),
    check: (r) => {
      const t = cat("text_extractability")(r);
      if (t?.score !== 48)
        return `text_extractability ${t?.score}, not 48 (the ceiling at 20% untagged)`;
      if (t.severity !== "Moderate") return `severity ${t.severity}, not Moderate`;
      if (!namesCriterion(r, "1.3.1", "text_extractability")) return "1.3.1 was not named";
      return r.overallScore === 79 && r.grade === "C"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 79/C`;
    },
  },
  // ---- 2026-12-04 (accuracy review): the language declared on the tags ----
  {
    file: "synthetic-311-language-declared-on-the-document-tag.pdf",
    truth:
      'A well-built document whose language (en-US) is declared on the <Document> tag — the top of the tag tree — and not in the document catalog, where it usually is. The PDF format lets a tag declare the language of everything inside it, and a screen reader following the tags finds it there. The checker looked only in the catalog and reported "No language declaration found": a 3.1.1 failure and a C for a document whose every word has a declared language (accuracy review, 2026-12-04). A language on the top element of the tags is a declared language: title and language 100, nothing named, 100/A.',
    build: () => wellBuiltDoc({ catalogNamesTree: true, documentElementLang: "en-US" }),
    check: (r) => {
      const c = cat("title_language")(r);
      if (hasCode(r, "title_language", "pdf.title_language.language_missing"))
        return "a language declared on the Document tag was reported as no language";
      if (c?.score !== 100) return `title_language ${c?.score}, not 100`;
      if (namesCriterion(r, "3.1.1", "title_language")) return "3.1.1 asserted";
      return r.overallScore === 100 ? null : `graded ${r.overallScore}, not 100`;
    },
  },
  // ---- 2026-12-21: each table counts ----
  {
    file: "synthetic-326-one-table-of-ten-with-headers.pdf",
    truth:
      "Ten data tables, tagged alike and drawn alike; the first has header cells and the other nine have none. Someone listening hears nine tables of numbers with no headings. Until 2026-12-21 the header points were halved the moment one table had headers, so this scored 80, Minor, 89/B — exactly what nine good tables and one bad one scored, and better than the single bad table on its own (45, 79/C). The header points are now shared out by table, as Word and PowerPoint do it (owner decision): table_markup 50, Moderate, 1.3.1 named, 79/C.",
    build: () => mixedTablesDoc(1, 9),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (c?.score !== 50) return `table_markup ${c?.score}, not 50`;
      if (!namesCriterion(r, "1.3.1", "table_markup")) return "1.3.1 was not named";
      return r.overallScore === 79 && r.grade === "C"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 79/C`;
    },
  },
  {
    file: "synthetic-327-nine-tables-of-ten-with-headers-twin.pdf",
    truth:
      "The document of synthetic-326 the other way round: nine of the ten tables have header cells and one has none. One table still fails 1.3.1, so it is named and the document cannot be an A, but nine tenths of the work is done and the score says so: table_markup 94, Minor, 89/B. It must score above synthetic-326; the two used to score the same.",
    build: () => mixedTablesDoc(9, 1),
    check: (r) => {
      const c = cat("table_markup")(r);
      if (c?.score !== 94) return `table_markup ${c?.score}, not 94`;
      if (!namesCriterion(r, "1.3.1", "table_markup")) return "1.3.1 was not named";
      return r.overallScore === 89 && r.grade === "B"
        ? null
        : `graded ${r.overallScore}/${r.grade}, not 89/B`;
    },
  },
  // ---- 2027-01-01 (whole-app review): a grade from part of a file ----
  {
    file: "synthetic-376-page-tree-that-names-itself.pdf",
    truth:
      "An untagged page with an undescribed picture, in a file whose page list names itself. One of the two PDF readers can open it and the other cannot. The checks fed by the failed reader dropped out of the average, and what was left graded 100/A. A file only half read has no grade: it is refused, with a message that says part of it could not be read.",
    build: () => {
      const cs = `${LINES(["Orchard Committee Report", "The committee met twice this spring."])}q 120 0 0 80 72 500 cm /Im Do Q\n`;
      return buildPdf(
        [
          "<< /Type /Catalog /Pages 2 0 R >>",
          "<< /Type /Pages /Kids [3 0 R 2 0 R] /Count 1 >>",
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> /XObject << /Im 6 0 R >> >> /Contents 4 0 R >>",
          stream(cs),
          FONT,
          GRAY_IMG(1),
        ],
        "<< /Title (Orchard Committee Report) >>",
      );
    },
    check: () => "a file that only one reader could open was given a grade",
    refused: (e) =>
      e.code === "PDF_PARTLY_UNREADABLE" ? null : `refused with code ${e.code}: ${e.message}`,
  },
  {
    file: "synthetic-377-leftover-heading-tags-nothing-points-to.pdf",
    truth:
      "Five section titles tagged as ordinary paragraphs, and, left in the file by an earlier edit, five heading tags that nothing in the tag tree points to. No screen reader reaches them, and the report counted them: 69/D became 100/A. Headings are counted only when the tag tree leads to them, like tables, lists and figures: heading structure is 0 and 1.3.1 is named.",
    build: () => sectionedDoc({ orphanHeadings: true }),
    check: (r) => {
      const h = cat("heading_structure")(r);
      if (h?.score !== 0) return `heading_structure ${h?.score}, not 0`;
      return namesCriterion(r, "1.3.1", "heading_structure") ? null : "1.3.1 was not named";
    },
  },
  {
    file: "synthetic-378-settings-in-a-leftover-catalog.pdf",
    truth:
      "A file whose main record declares no language and does not ask for its title to be shown, with an older main record left behind by an earlier save that does both. Readers use the record the file's trailer names. The report took the settings from the leftover one and named neither failure. Both are named: 3.1.1 and 2.4.2.",
    build: () =>
      sectionedDoc({ headings: true, settings: "", leftover: `/Lang (en-US) ${SHOW_TITLE}` }),
    check: (r) =>
      ["3.1.1", "2.4.2"].every((sc) => namesCriterion(r, sc, "title_language"))
        ? null
        : "a leftover record's settings were credited to the document",
  },
  {
    file: "synthetic-379-leftover-catalog-with-other-settings-twin.pdf",
    truth:
      "The corrected twin of synthetic-378: the record in use declares English and shows the title, and the leftover one says neither. A record no reader uses cannot take anything away. Nothing is named, 100/A.",
    build: () =>
      sectionedDoc({
        headings: true,
        leftover: "/Lang (xx) /ViewerPreferences << /DisplayDocTitle false >>",
      }),
    check: (r) =>
      r.conformance.failures.length === 0 && r.overallScore === 100
        ? null
        : `graded ${r.overallScore}, named: ${r.conformance.failures.map((f) => f.sc).join(", ")}`,
  },
  {
    file: "synthetic-380-pictures-that-claim-a-described-parent.pdf",
    truth:
      "Five pictures, one of them described. The other four say the described picture is their parent, and the tag tree says they stand beside it. The report believed them and counted all four as covered by its description: 69/D became 100/A. What a figure contains is read from the tree downward: four pictures have no description, and 1.1.1 is named.",
    build: () => {
      const kids = [5, 6, 7, 8, 9, 10];
      const fig = (i: number) =>
        `<< /Type /StructElem /S /Figure /P ${i ? 6 : 4} 0 R /Pg 11 0 R /K ${i + 1}${i ? "" : " /Alt (Bar chart of crates packed by orchard)"} >>`;
      const cs =
        "/H1 << /MCID 0 >> BDC BT /F1 18 Tf 72 740 Td (Orchard Committee Report) Tj ET EMC\n" +
        [0, 1, 2, 3, 4]
          .map(
            (i) =>
              `/Figure << /MCID ${i + 1} >> BDC q 120 0 0 80 72 ${620 - i * 100} cm /Im Do Q EMC\n`,
          )
          .join("");
      const list = kids.map((k) => `${k} 0 R`).join(" ");
      return buildPdf(
        [
          `<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 3 0 R /MarkInfo << /Marked true >> /Lang (en-US) ${SHOW_TITLE} >>`,
          "<< /Type /Pages /Kids [11 0 R] /Count 1 >>",
          `<< /Type /StructTreeRoot /K 4 0 R /ParentTree << /Nums [0 [${list}]] >> >>`,
          `<< /Type /StructElem /S /Document /P 3 0 R /K [${list}] >>`,
          "<< /Type /StructElem /S /H1 /P 4 0 R /Pg 11 0 R /K 0 >>",
          ...[0, 1, 2, 3, 4].map(fig),
          "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Tabs /S /StructParents 0 /Resources << /Font << /F1 13 0 R >> /XObject << /Im 14 0 R >> >> /Contents 12 0 R >>",
          stream(cs),
          FONT,
          GRAY_IMG(1),
        ],
        "<< /Title (Orchard Committee Report) >>",
      );
    },
    check: (r) => {
      const a = cat("alt_text")(r);
      if (!a || a.score === null || a.score > 40)
        return `alt_text ${a?.score} with 1 of 5 described`;
      return namesCriterion(r, "1.1.1", "alt_text") ? null : "1.1.1 was not named";
    },
  },
];

// ---------------------------------------------------------------------------
// Reader-facing manifest: one short plain-language label + verdict chip per
// trap, keyed by file. Rendered into the trust page's "all 100 documents"
// modal by scripts/build-brief.mjs (via scripts/trap-manifest.json, written
// at the end of a successful run). main() fails if this drifts from SAMPLES.
//   caught = the designed defect was flagged · held = a correct document or
//   hostile input passed/survived clean · bug = the battery caught a real
//   bug in the checker itself.
// ---------------------------------------------------------------------------
type TrapChip = "caught" | "held" | "bug";
const TRAP_MANIFEST: Record<string, { label: string; chip: TrapChip; chipText?: string }> = {
  "synthetic-376-page-tree-that-names-itself.pdf": {
    label: "A file only one of the two PDF readers can open — refused, not graded 100",
    chip: "bug",
  },
  "synthetic-377-leftover-heading-tags-nothing-points-to.pdf": {
    label: "Leftover heading tags that nothing in the tag tree points to",
    chip: "bug",
  },
  "synthetic-378-settings-in-a-leftover-catalog.pdf": {
    label: "A language and title setting found only in a leftover record",
    chip: "bug",
  },
  "synthetic-379-leftover-catalog-with-other-settings-twin.pdf": {
    label: "The settings in the record that is used; a leftover one changes nothing",
    chip: "bug",
  },
  "synthetic-380-pictures-that-claim-a-described-parent.pdf": {
    label: "Four undescribed pictures that name a described one as their parent",
    chip: "bug",
  },
  "synthetic-365-one-page-of-three-marked-as-decoration.pdf": {
    label: "One whole page of three marked as decoration",
    chip: "bug",
  },
  "synthetic-366-the-same-notice-on-every-page-twin.pdf": {
    label: "The page tagged; a notice repeated on every page stays decoration",
    chip: "held",
  },
  "synthetic-367-russian-text-declared-english.pdf": {
    label: "A notice in Russian that declares its language as English",
    chip: "bug",
  },
  "synthetic-368-russian-text-marked-inside-the-page-twin.pdf": {
    label: "The same notice, marked as Russian inside the page",
    chip: "held",
  },
  "synthetic-369-english-with-a-broken-letter-map.pdf": {
    label: "English whose font names its letters wrongly — not Chinese",
    chip: "held",
  },
  "synthetic-361-most-tags-deleted.pdf": {
    label: "Sixteen of twenty paragraphs lost their tags; the marks on the page remain",
    chip: "bug",
  },
  "synthetic-362-tag-list-with-nothing-in-it.pdf": {
    label: "Says it is tagged, and its tag list is empty",
    chip: "bug",
  },
  "synthetic-363-every-tag-in-place-twin.pdf": {
    label: "The same page with every tag in place",
    chip: "held",
  },
  "synthetic-364-two-tags-deleted-of-twenty.pdf": {
    label: "Two of twenty paragraphs lost their tags — below the line, not accused",
    chip: "held",
  },
  "synthetic-326-one-table-of-ten-with-headers.pdf": {
    label: "One table of ten has header cells — the nine without them are not hidden by it",
    chip: "bug",
  },
  "synthetic-327-nine-tables-of-ten-with-headers-twin.pdf": {
    label: "Nine tables of ten have header cells — one still named, and scored above its twin",
    chip: "caught",
  },
  "synthetic-311-language-declared-on-the-document-tag.pdf": {
    label: "The language declared on the top tag, not in the document settings — still declared",
    chip: "bug",
  },
  "synthetic-309-nine-tenths-of-the-text-outside-the-tags.pdf": {
    label: "Nine tenths of the text painted outside the tags — not a moderate problem",
    chip: "bug",
  },
  "synthetic-310-four-lines-of-twenty-outside-the-tags-twin.pdf": {
    label: "Four lines of twenty outside the tags — still a moderate one",
    chip: "caught",
  },
  "synthetic-305-language-code-that-is-no-language.pdf": {
    label: "A document whose language is declared as “zz”",
    chip: "bug",
  },
  "synthetic-306-language-declared-as-undetermined.pdf": {
    label: "A document whose language is declared as “und” — undetermined",
    chip: "caught",
  },
  "synthetic-307-three-letter-language-code-twin.pdf": {
    label: "English declared by its three-letter code, “eng” — valid",
    chip: "held",
  },
  "synthetic-299-alt-text-that-describes-nothing.pdf": {
    label:
      "Seven pictures “described” as a full stop, TODO, a camera file name, Word’s automatic guess …",
    chip: "bug",
  },
  "synthetic-300-short-descriptions-that-are-descriptions-twin.pdf": {
    label: "Fourteen short but real descriptions, some using the same words — none a placeholder",
    chip: "held",
  },
  "synthetic-301-form-tooltips-that-label-nothing.pdf": {
    label: "Form fields whose tooltips are “Text1” and “undefined”",
    chip: "bug",
  },
  "synthetic-302-form-tooltips-that-are-labels-twin.pdf": {
    label: "Tooltips that begin with the same words and are real labels",
    chip: "held",
  },
  "synthetic-303-title-left-as-the-word-title.pdf": {
    label: "A document whose title is the word “Title”",
    chip: "bug",
  },
  "synthetic-297-tagged-drawing-with-no-words-and-no-description.pdf": {
    label:
      "A tagged page that is one undescribed drawing — the verdict must name what the grade counts",
    chip: "bug",
  },
  "synthetic-298-tagged-drawing-described-by-its-figure-twin.pdf": {
    label: "The same drawing inside a described figure — nothing to report",
    chip: "held",
  },
  "synthetic-290-no-pages.pdf": {
    label: "A PDF with no pages — refused, not graded",
    chip: "bug",
  },
  "synthetic-291-three-blank-tagged-pages.pdf": {
    label: "Three blank pages in a tagged, titled file — refused, not graded",
    chip: "caught",
  },
  "synthetic-292-one-drawing-and-no-words-twin.pdf": {
    label: "A page with a drawing on it and no words — content, so it is checked",
    chip: "held",
  },
  "synthetic-285-described-figure-around-an-inner-figure.pdf": {
    label: "A described figure with a second figure tag inside it — one picture, described",
    chip: "bug",
  },
  "synthetic-286-inner-figure-under-a-placeholder-description.pdf": {
    label: "The same nested figures under a placeholder description — still undescribed",
    chip: "caught",
  },
  "synthetic-279-one-header-cell-at-the-end-of-a-table.pdf": {
    label: "A table whose only header cell is its last cell",
    chip: "bug",
  },
  "synthetic-280-totals-row-tagged-as-headers.pdf": {
    label: "A table whose totals row, at the bottom, is tagged as its headers",
    chip: "caught",
  },
  "synthetic-281-title-row-then-header-row-twin.pdf": {
    label: "A title row across the top, then the header row — the headers are not misplaced",
    chip: "held",
  },
  "synthetic-282-top-row-headings-marked-as-row-headers.pdf": {
    label: "Column headings every one of which is marked as a row heading",
    chip: "bug",
  },
  "synthetic-283-two-columns-of-row-labels-twin.pdf": {
    label: "Two columns of row labels, correctly marked — not the wrong way round",
    chip: "held",
  },
  // The traps of the 2026-12-04 accuracy review (260 onward) carry "caught"
  // even where the trap failed first and forced a fix in the checker. A "bug"
  // chip needs its own written row on the trust page (trustPage.test.ts and
  // build-brief hold the two counts equal), and those rows are written by
  // hand at release. Which of these found a real bug is recorded in each
  // trap's `truth` and in the commit that added it.
  "synthetic-274-scanned-pages-wrapped-in-described-figures.pdf": {
    label: "Five scanned pages, each wrapped in a figure described “Scanned page 1”",
    chip: "bug",
  },
  "synthetic-275-cover-and-back-cover-pictures-twin.pdf": {
    label: "Full-page pictures on the front and back cover of a report of real text",
    chip: "held",
  },
  "synthetic-273-undescribed-tiny-icon-in-a-figure.pdf": {
    label: "An undescribed bullet-sized icon inside a figure tag — a picture, not a drawn shape",
    chip: "caught",
  },
  "synthetic-264-same-image-reused-outside-the-tags.pdf": {
    label: "One stored photograph drawn three times — once described, twice outside the tags",
    chip: "bug",
  },
  "synthetic-265-same-image-in-three-described-figures-twin.pdf": {
    label: "The same photograph drawn three times, each in its own described figure",
    chip: "held",
  },
  "synthetic-266-line-drawing-stored-as-a-stencil.pdf": {
    label: "A large line drawing stored as a stencil (an image mask), outside the tags",
    chip: "bug",
  },
  "synthetic-267-picture-written-inline-in-the-page.pdf": {
    label: "A picture written straight into the page instead of stored as an object",
    chip: "caught",
  },
  "synthetic-268-wide-banner-under-fifty-pixels-tall.pdf": {
    label: "A letterhead banner 600 pixels wide and 45 tall — not a spacer",
    chip: "bug",
  },
  "synthetic-269-small-logo-drawn-an-inch-wide.pdf": {
    label: "A logo saved at 48 pixels and drawn an inch wide — not a spacer",
    chip: "caught",
  },
  "synthetic-270-bullet-rule-and-colour-block-twin.pdf": {
    label: "A bullet, a ruled line and a block of colour stored as images — not pictures",
    chip: "held",
  },
  "synthetic-271-same-image-in-four-figures-two-undescribed.pdf": {
    label: "Two undescribed photographs the report used to call drawn shapes",
    chip: "bug",
  },
  "synthetic-272-undescribed-small-logo-in-a-figure.pdf": {
    label: "An undescribed small logo the report used to call a drawn shape",
    chip: "caught",
  },
  "synthetic-262-body-text-marked-as-decoration.pdf": {
    label: "The whole body marked as decoration, so a screen reader skips it",
    chip: "bug",
  },
  "synthetic-263-running-header-and-page-number-twin.pdf": {
    label: "A running header and a page number marked as decoration — what the mark is for",
    chip: "held",
  },
  "synthetic-260-tag-tree-the-catalog-does-not-use.pdf": {
    label: "A full set of tags left in the file that the document no longer points to",
    chip: "bug",
  },
  "synthetic-261-tags-removed-by-a-later-save.pdf": {
    label: "A tagged document saved again without its tags — the old tags are still in the bytes",
    chip: "caught",
  },
  "synthetic-223-logo-picture-and-shadow.pdf": {
    label: "A described logo drawn as two images — the picture and its drop shadow",
    chip: "bug",
  },
  "synthetic-224-untagged-photo-beside-drawn-figures.pdf": {
    label: "A photograph outside every tag, beside two figures drawn as vector art",
    chip: "bug",
  },
  "synthetic-217-remediation-page-label-alt.pdf": {
    label:
      "Figures labelled \u201cTable (page 1)\u201d and \u201cIllustration on page 1\u201d \u2014 page labels, not descriptions",
    chip: "caught",
  },
  "synthetic-210-canva-placeholder-alt.pdf": {
    label: "Figures \u201cdescribed\u201d as image 1, image 2 \u2014 Canva\u2019s placeholders",
    chip: "caught",
  },
  "synthetic-195-empty-header-cells.pdf": {
    label: "Header cells tagged <TH> but every one empty",
    chip: "caught",
  },
  "synthetic-193-borderless-grid-nothing-drawn.pdf": {
    label: "A header-less table that draws nothing — a layout grid, as in Word",
    chip: "held",
  },
  "synthetic-194-ruled-grid-no-header.pdf": {
    label: "The same table with ruled lines — a data table missing its header row",
    chip: "caught",
  },
  "synthetic-191-thead-tbody-tfoot-table.pdf": {
    label: "A table with its rows grouped in header, body and footer sections",
    chip: "held",
  },
  "synthetic-192-row-header-table.pdf": {
    label: "A schedule whose headers run down the first column instead of across the top",
    chip: "held",
  },
  "synthetic-233-wrapped-title-is-one-heading.pdf": {
    label: "A flyer whose title wraps over three lines — one title, not three sections",
    chip: "bug",
  },
  "synthetic-234-bold-body-size-headings-untagged.pdf": {
    label:
      "Section titles that are bold at body size, the way Word sets them, with no heading tags",
    chip: "bug",
  },
  "synthetic-235-bold-headings-tagged-as-paragraphs.pdf": {
    label: "The same bold section titles tagged as paragraphs beside a real heading",
    chip: "caught",
  },
  "synthetic-236-bold-names-and-labels-not-headings.pdf": {
    label: "Bold author names, a bulleted roster and bold labels — none of them a heading",
    chip: "held",
  },
  "synthetic-245-powerpoint-pdf-title-not-displayed.pdf": {
    label: "A PowerPoint export whose title is set but not shown — and what the report says to do",
    chip: "bug",
  },
  "synthetic-246-powerpoint-pdf-picture-undescribed.pdf": {
    label: "A PowerPoint export with an undescribed picture — fix steps for PowerPoint, not Word",
    chip: "bug",
  },
  "synthetic-250-unscoped-cell-tables-stored-backwards.pdf": {
    label:
      "One header cell without its direction, in a file that stores its tables backwards — name the exact cell",
    chip: "bug",
  },
  "synthetic-251-every-cell-scoped-twin.pdf": {
    label: "The same tables with that one cell fixed — nothing to report",
    chip: "held",
  },
  "synthetic-252-unscoped-cell-in-a-three-page-table.pdf": {
    label: "One header cell in a three-page table with merged cells — page, row and column",
    chip: "held",
  },
  "synthetic-253-unscoped-cell-page-not-recorded.pdf": {
    label: "A header cell whose page the file does not record — say so, never guess",
    chip: "held",
  },
  "synthetic-258-small-icon-drawn-large.pdf": {
    label:
      "A 40-pixel icon drawn a third of the page wide, outside the tags — a picture, not a spacer",
    chip: "caught",
  },
  "synthetic-259-small-icon-drawn-large-decorative-twin.pdf": {
    label: "The same icon marked as decoration — not counted",
    chip: "held",
  },
  "synthetic-256-photo-tagged-inside-a-paragraph.pdf": {
    label:
      "A photograph tagged as part of a paragraph, not as a figure \u2014 reached, never described",
    chip: "caught",
  },
  "synthetic-257-photo-in-paragraph-figure-twin.pdf": {
    label: "The same photograph wrapped in a described figure \u2014 not counted",
    chip: "held",
  },
  "synthetic-255-table-inside-an-unscoped-cell.pdf": {
    label: "A header cell holding a table of its own — the inner cells are never quoted",
    chip: "held",
  },
  "synthetic-254-many-unscoped-cells.pdf": {
    label: "Thirty-six header cells without a direction — 25 named, 11 counted by page",
    chip: "held",
  },
  "synthetic-229-cover-heading-over-unmarked-sections.pdf": {
    label: "One real heading on the cover, twelve section titles tagged as paragraphs",
    chip: "caught",
  },
  "synthetic-230-two-headings-over-unmarked-sections.pdf": {
    label: "The same report with two real headings — many unmarked titles, but not ten to one",
    chip: "held",
  },
  "synthetic-179-untagged-section-headings.pdf": {
    label:
      "Section titles that look like headings but are tagged as paragraphs, beside real headings",
    chip: "bug",
  },
  "synthetic-180-section-headings-tagged-twin.pdf": {
    label: "The same report with its section titles tagged as headings",
    chip: "held",
  },
  "synthetic-181-cover-page-not-sections.pdf": {
    label: "A cover page of large lines — a title page is not sections",
    chip: "held",
  },
  "synthetic-182-pull-quote-not-a-heading.pdf": {
    label: "A large-print pull quote whose short last line looks like a heading",
    chip: "held",
  },
  "synthetic-183-captions-not-headings.pdf": {
    label: "Figure and table captions set larger than the text — a caption is not a heading",
    chip: "held",
  },
  "synthetic-01-well-built.pdf": {
    label: "A correctly built document — no false accusations allowed",
    chip: "held",
  },
  "synthetic-02-scanned-lie.pdf": {
    label: "Perfect title & language — secretly one big photo",
    chip: "caught",
    chipText: "CAUGHT \u00b7 SCORED 0",
  },
  "synthetic-03-hollow-alt.pdf": {
    label: 'Image "description" of nothing but blank spaces',
    chip: "bug",
  },
  "synthetic-04-gibberish-lang.pdf": {
    label: "Language declared as meaningless gibberish",
    chip: "caught",
  },
  "synthetic-05-tag-cycle.pdf": {
    label: "Internal structure that loops back on itself forever",
    chip: "held",
  },
  "synthetic-06-sixty-deep.pdf": { label: "Tags nested sixty levels deep", chip: "held" },
  "synthetic-07-paragraphs-as-headings.pdf": {
    label: "Whole paragraphs disguised as headings",
    chip: "caught",
  },
  "synthetic-08-headerless-table.pdf": {
    label: "A data table with no header row at all",
    chip: "caught",
  },
  "synthetic-09-empty-table.pdf": { label: "A table tag with no rows inside it", chip: "held" },
  "synthetic-10-orphan-decoy.pdf": {
    label: "A detached decoy stuffed with fake problems",
    chip: "held",
  },
  "synthetic-11-untagged-text.pdf": {
    label: "Real text painted outside every tag",
    chip: "caught",
  },
  "synthetic-12-hostile-strings.pdf": {
    label: "Hostile computer code hidden in the text",
    chip: "held",
  },
  "synthetic-13-bold-fake-headings.pdf": {
    label: "Big bold text instead of real headings",
    chip: "caught",
  },
  "synthetic-14-indesign-rolemap.pdf": {
    label: "InDesign naming soup with a one-letter typo",
    chip: "caught",
  },
  "synthetic-15-canva-empty-pairs.pdf": {
    label: "A page built the way Canva builds them — unreadable inside",
    chip: "held",
  },
  "synthetic-16-form-unlabeled.pdf": {
    label: "A form with no labels on any field",
    chip: "caught",
  },
  "synthetic-17-form-labeled.pdf": { label: "The same form, fully labeled", chip: "held" },
  "synthetic-18-rasterized-lettering.pdf": {
    label: "A letterhead line that is a picture of type",
    chip: "caught",
  },
  "synthetic-19-skipped-heading-levels.pdf": {
    label: "Heading levels that skip steps",
    chip: "caught",
  },
  "synthetic-20-generic-h-only.pdf": {
    label: "Generic headings with no levels at all",
    chip: "caught",
  },
  "synthetic-21-mixed-h-conventions.pdf": {
    label: "Two heading conventions mixed together",
    chip: "caught",
  },
  "synthetic-22-filename-title.pdf": {
    label: "A filename where the title should be",
    chip: "caught",
  },
  "synthetic-23-title-display-off.pdf": {
    label: "A good title the viewer is told not to show",
    chip: "caught",
  },
  "synthetic-24-th-without-scope.pdf": {
    label: "Header cells with no declared direction",
    chip: "caught",
  },
  "synthetic-25-fake-bullet-list.pdf": {
    label: "Bullets typed as plain text, no list structure",
    chip: "caught",
  },
  "synthetic-26-nested-table.pdf": { label: "A table inside a table cell", chip: "caught" },
  "synthetic-27-ragged-table.pdf": { label: "Rows whose columns do not line up", chip: "caught" },
  "synthetic-28-link-bare-url.pdf": {
    label: "Link text that is just the raw web address",
    chip: "caught",
  },
  "synthetic-29-link-click-here.pdf": {
    label: 'A link that says only "click here"',
    chip: "caught",
  },
  "synthetic-30-untagged-link.pdf": { label: "A clickable link no tag claims", chip: "caught" },
  "synthetic-31-empty-headings.pdf": {
    label: "Eight headings, six holding no text at all",
    chip: "caught",
  },
  "synthetic-32-note-without-id.pdf": {
    label: "A footnote no reader can trace back",
    chip: "caught",
  },
  "synthetic-33-unnamed-layer.pdf": {
    label: "A layer switch with no name to announce",
    chip: "caught",
  },
  "synthetic-34-rolemap-circular.pdf": {
    label: "A naming loop that could hang a parser",
    chip: "caught",
  },
  "synthetic-35-rolemap-remaps-standard.pdf": {
    label: "The standard rulebook words redefined",
    chip: "caught",
  },
  "synthetic-36-javascript-action.pdf": {
    label: "JavaScript actions hidden in the document",
    chip: "caught",
  },
  "synthetic-37-no-tab-order.pdf": { label: "No keyboard tab order on any page", chip: "caught" },
  "synthetic-38-actualtext-figure.pdf": {
    label: "A figure described the other legal way",
    chip: "held",
  },
  "synthetic-39-artifact-decoration.pdf": {
    label: "Decoration properly marked invisible",
    chip: "held",
  },
  "synthetic-40-language-span-good.pdf": {
    label: "A French passage properly declared",
    chip: "held",
  },
  "synthetic-41-long-doc-no-bookmarks.pdf": {
    label: "Twelve pages and no bookmarks",
    chip: "caught",
  },
  "synthetic-42-long-doc-with-bookmarks.pdf": {
    label: "The same twelve pages, with bookmarks",
    chip: "held",
  },
  "synthetic-43-cover-sheet.pdf": {
    label: "A one-page cover sheet — small is not a defect",
    chip: "held",
  },
  "synthetic-44-artifact-figure-conflict.pdf": {
    label: "Marked decorative, yet tagged as content, undescribed",
    chip: "caught",
  },
  "synthetic-45-rotated-pages.pdf": { label: "Pages rotated sideways", chip: "held" },
  "synthetic-46-link-good-twin.pdf": { label: "A link that says where it goes", chip: "held" },
  "synthetic-47-formula-no-alt.pdf": { label: "A formula with no spoken form", chip: "caught" },
  "synthetic-48-formula-good-twin.pdf": {
    label: "The same formula, spoken form included",
    chip: "held",
  },
  "synthetic-49-three-failures-one-file.pdf": {
    label: "Three unrelated defects in one file — all three flagged",
    chip: "caught",
  },
  "synthetic-50-kitchen-sink-good.pdf": {
    label: "Everything right at once — the grand good twin",
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
  "synthetic-51-canva-flat-poster.pdf": {
    label: "Canva default export: gorgeous and completely untagged",
    chip: "caught",
  },
  "synthetic-52-canva-missing-title.pdf": {
    label: "Never given a name — no title anywhere",
    chip: "caught",
  },
  "synthetic-53-canva-decorative-swarm.pdf": {
    label: "Twelve decorative shapes tagged as content, undescribed",
    chip: "caught",
  },
  "synthetic-54-canva-artifact-twin.pdf": {
    label: "The same shapes properly made invisible",
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
  "synthetic-55-canva-headline-image.pdf": {
    label: "A stylized headline that is a picture of words",
    chip: "caught",
  },
  "synthetic-56-canva-mixed-links.pdf": {
    label: 'Three links: one good, one raw address, one "here"',
    chip: "caught",
  },
  "synthetic-57-canva-no-language.pdf": { label: "No language declared anywhere", chip: "caught" },
  "synthetic-58-canva-square-page.pdf": {
    label: "A social-media square page, tagged right",
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
  "synthetic-59-canva-decorated-heading.pdf": {
    label: "A heading dressed in template ornaments",
    chip: "held",
  },
  "synthetic-60-canva-one-giant-p.pdf": {
    label: "Four pages of visual style, zero heading tags",
    chip: "caught",
  },
  "synthetic-61-canva-dangling-pg.pdf": { label: "A tag pointing at a deleted page", chip: "held" },
  "synthetic-62-canva-double-tagged.pdf": {
    label: "One passage claimed by two tags at once",
    chip: "held",
  },
  "synthetic-63-canva-blank-pages.pdf": { label: "Blank pages used as padding", chip: "held" },
  "synthetic-64-canva-h1-forest.pdf": {
    label: "Every text box its own H1 — reported honestly",
    chip: "held",
  },
  "synthetic-65-canva-story-no-bookmarks.pdf": {
    label: "A twelve-page photo story with no navigation",
    chip: "caught",
  },
  "synthetic-66-canva-vector-decor.pdf": {
    label: "Forty drawn shapes beneath properly tagged text",
    chip: "held",
  },
  "synthetic-67-canva-emoticon-alt.pdf": {
    label: 'An image described as ":-)" — the human share of the work',
    chip: "held",
  },
  "synthetic-68-canva-done-right.pdf": { label: "A Canva layout remediated by hand", chip: "held" },
  "synthetic-69-indesign-untagged-book.pdf": {
    label: "InDesign with tagging unchecked — pretty, not accessible",
    chip: "caught",
  },
  "synthetic-70-indesign-rolemap-styles.pdf": {
    label: "Custom style names, mapped correctly",
    chip: "held",
  },
  "synthetic-71-indesign-unmapped-tag.pdf": {
    label: "A custom tag with no mapping at all",
    chip: "held",
  },
  "synthetic-72-indesign-figures-no-alt.pdf": {
    label: "Three images, alt panel never opened",
    chip: "caught",
  },
  "synthetic-73-indesign-master-artifacts.pdf": {
    label: "Running headers properly made invisible",
    chip: "held",
  },
  "synthetic-74-indesign-toc-unlinked.pdf": {
    label: "A contents page with no links — nothing to punish",
    chip: "held",
  },
  "synthetic-75-indesign-toc-linked.pdf": {
    label: "A contents page properly linked",
    chip: "held",
  },
  "synthetic-76-indesign-bold-not-th.pdf": {
    label: "A header row that is only styled bold",
    chip: "caught",
  },
  "synthetic-77-indesign-threaded-reverse.pdf": {
    label: "Threaded frames tagged in reverse order",
    chip: "held",
  },
  "synthetic-78-indesign-spread-page.pdf": {
    label: "A facing-page spread, double wide",
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
  "synthetic-79-indesign-dangling-bookmark.pdf": {
    label: "A bookmark to a deleted page",
    chip: "held",
  },
  "synthetic-80-indesign-figure-caption.pdf": {
    label: "A figure grouped with its caption",
    chip: "held",
  },
  "synthetic-81-indesign-span-explosion.pdf": {
    label: "One paragraph shattered into 120 style runs",
    chip: "held",
  },
  "synthetic-82-indesign-empty-frames.pdf": {
    label: "Headings emptied in a late edit",
    chip: "caught",
  },
  "synthetic-83-indesign-crop-marks.pdf": {
    label: "Crop marks outside the trim box",
    chip: "held",
  },
  "synthetic-84-indesign-form-xobject-text.pdf": {
    label: "Text inside a placed drawing object",
    chip: "held",
  },
  "synthetic-85-indesign-soft-hyphens.pdf": {
    label: "Soft hyphens through justified text",
    chip: "held",
  },
  "synthetic-86-indesign-done-right.pdf": {
    label: "InDesign at its best — mapped, described, linked",
    chip: "held",
  },
  "synthetic-87-word-rasterized-effects.pdf": {
    label: "Word text effects: every styled line a picture",
    chip: "caught",
  },
  "synthetic-88-word-whitespace-table.pdf": {
    label: 'A "table" drawn with spaces — none hallucinated',
    chip: "held",
  },
  "synthetic-89-word-boilerplate-alt.pdf": {
    label: "Word's auto-alt: present, judged by the human share",
    chip: "held",
  },
  "synthetic-90-word-empty-spacers.pdf": {
    label: "Sixteen empty paragraphs as vertical spacing",
    chip: "held",
  },
  "synthetic-91-word-track-changes.pdf": {
    label: "Review comments shipped in the final file",
    chip: "held",
  },
  "synthetic-92-word-styles-good.pdf": {
    label: "Word styles used correctly: a clean H1-H2-H3 ladder",
    chip: "held",
  },
  "synthetic-93-word-fake-and-real-list.pdf": {
    label: 'A real list beside a typed dash "list"',
    chip: "caught",
  },
  "synthetic-94-word-merged-cells.pdf": {
    label: "A merged header spanning two columns",
    chip: "held",
  },
  "synthetic-95-word-info-title-only.pdf": {
    label: "A title in the classic metadata slot only",
    chip: "held",
  },
  "synthetic-96-word-print-to-pdf.pdf": {
    label: '"Print to PDF": three losses in one habit',
    chip: "caught",
  },
  "synthetic-97-word-done-right.pdf": { label: "Word done right, end to end", chip: "held" },
  "synthetic-98-tool-soup.pdf": {
    label: "Three tools' bad habits stapled into one file",
    chip: "caught",
  },
  "synthetic-99-remediated-brochure.pdf": {
    label: "A remediated four-page brochure",
    chip: "held",
  },
  "synthetic-100-the-hundredth.pdf": {
    label: "The hundredth document — perfect, and graded perfect",
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
  "synthetic-116-crosstab-scope-both.pdf": {
    label: "A cross-tab table scoped Column, Row, and Both — the corner header done right",
    chip: "bug",
  },
  "synthetic-117-indirect-attr-values.pdf": {
    label: "Scope and spans stored as references, the way Word writes them",
    chip: "bug",
  },
  "synthetic-118-language-mismatch.pdf": {
    label: "English text declaring itself French — a tag that is present and wrong",
    chip: "bug",
  },
  "synthetic-119-language-good-twin.pdf": {
    label: "The same document declared correctly, with one real French passage",
    chip: "held",
  },
  "synthetic-120-classmap-attributes.pdf": {
    label:
      "Header directions attached by class — the third legal route, caught before any file used it",
    chip: "bug",
  },
  "synthetic-121-simple-table-no-scope.pdf": {
    label:
      "A plain grid with no scope — PDF/UA asks for it, the law does not, and the grade follows the law",
    chip: "held",
  },
  "synthetic-122-unembedded-font-unscored.pdf": {
    label:
      "A font left unembedded — PDF/UA requires embedding, the law does not; reported, never scored",
    chip: "held",
  },
  "synthetic-123-nested-table-unscored.pdf": {
    label:
      "A table nested in a table cell — hard to navigate, still determinable; reported, never scored",
    chip: "held",
  },
  "synthetic-124-single-row-table.pdf": {
    label:
      "A one-row table misread as a crosstab — this trap was written first, watched fail, and forced the fix",
    chip: "bug",
  },
  "synthetic-154-plain-prose-no-visual-headings.pdf": {
    label: "Twelve pages of plain prose, no headings to tag — not accused",
    chip: "held",
  },
  "synthetic-155-descriptive-title-export-stamp.pdf": {
    label: "A real title with a download timestamp glued on — not a failure",
    chip: "held",
  },
  "synthetic-156-one-page-chart-one-bookmark.pdf": {
    label: "A one-page chart with one bookmark — one title is not sections",
    chip: "held",
  },
  "synthetic-125-wcag-clean-bp-debt.pdf": {
    label:
      "Passes WCAG 2.1 outright, and still has two things worth doing — a clean grade beside real advice",
    chip: "held",
    chipText: "HELD \u00b7 SCORED 100",
  },
};

// ---------------------------------------------------------------------------
// Twin orderings (2026-08-29): the corpus carries matched pairs — the same
// document with and without one defect. Beyond each file's own truth, the
// PAIR carries one more: the flawed twin must NEVER outscore the correct
// one, overall or in the defect's own category. This is monotonicity — a
// checker for which adding a defect can RAISE a score is broken in a way
// no single-file test can see. Checked after the per-file pass, same gate.
// ---------------------------------------------------------------------------
const TWIN_ORDERINGS: { bad: string; good: string; category: string }[] = [
  {
    bad: "synthetic-365-one-page-of-three-marked-as-decoration.pdf",
    good: "synthetic-366-the-same-notice-on-every-page-twin.pdf",
    category: "text_extractability",
  },
  {
    bad: "synthetic-367-russian-text-declared-english.pdf",
    good: "synthetic-368-russian-text-marked-inside-the-page-twin.pdf",
    category: "title_language",
  },
  {
    bad: "synthetic-361-most-tags-deleted.pdf",
    good: "synthetic-363-every-tag-in-place-twin.pdf",
    category: "text_extractability",
  },
  {
    bad: "synthetic-326-one-table-of-ten-with-headers.pdf",
    good: "synthetic-327-nine-tables-of-ten-with-headers-twin.pdf",
    category: "table_markup",
  },
  {
    bad: "synthetic-309-nine-tenths-of-the-text-outside-the-tags.pdf",
    good: "synthetic-310-four-lines-of-twenty-outside-the-tags-twin.pdf",
    category: "text_extractability",
  },
  {
    bad: "synthetic-305-language-code-that-is-no-language.pdf",
    good: "synthetic-307-three-letter-language-code-twin.pdf",
    category: "title_language",
  },
  {
    bad: "synthetic-301-form-tooltips-that-label-nothing.pdf",
    good: "synthetic-302-form-tooltips-that-are-labels-twin.pdf",
    category: "form_accessibility",
  },
  {
    bad: "synthetic-299-alt-text-that-describes-nothing.pdf",
    good: "synthetic-300-short-descriptions-that-are-descriptions-twin.pdf",
    category: "alt_text",
  },
  {
    bad: "synthetic-297-tagged-drawing-with-no-words-and-no-description.pdf",
    good: "synthetic-298-tagged-drawing-described-by-its-figure-twin.pdf",
    category: "text_extractability",
  },
  {
    bad: "synthetic-286-inner-figure-under-a-placeholder-description.pdf",
    good: "synthetic-285-described-figure-around-an-inner-figure.pdf",
    category: "alt_text",
  },
  {
    bad: "synthetic-282-top-row-headings-marked-as-row-headers.pdf",
    good: "synthetic-283-two-columns-of-row-labels-twin.pdf",
    category: "table_markup",
  },
  {
    bad: "synthetic-279-one-header-cell-at-the-end-of-a-table.pdf",
    good: "synthetic-281-title-row-then-header-row-twin.pdf",
    category: "table_markup",
  },
  {
    bad: "synthetic-264-same-image-reused-outside-the-tags.pdf",
    good: "synthetic-265-same-image-in-three-described-figures-twin.pdf",
    category: "alt_text",
  },
  {
    bad: "synthetic-262-body-text-marked-as-decoration.pdf",
    good: "synthetic-263-running-header-and-page-number-twin.pdf",
    category: "text_extractability",
  },
  {
    bad: "synthetic-261-tags-removed-by-a-later-save.pdf",
    good: "synthetic-01-well-built.pdf",
    category: "text_extractability",
  },
  {
    bad: "synthetic-260-tag-tree-the-catalog-does-not-use.pdf",
    good: "synthetic-01-well-built.pdf",
    category: "text_extractability",
  },
  {
    bad: "synthetic-258-small-icon-drawn-large.pdf",
    good: "synthetic-259-small-icon-drawn-large-decorative-twin.pdf",
    category: "alt_text",
  },
  {
    bad: "synthetic-256-photo-tagged-inside-a-paragraph.pdf",
    good: "synthetic-257-photo-in-paragraph-figure-twin.pdf",
    category: "alt_text",
  },
  {
    bad: "synthetic-250-unscoped-cell-tables-stored-backwards.pdf",
    good: "synthetic-251-every-cell-scoped-twin.pdf",
    category: "table_markup",
  },
  {
    bad: "synthetic-229-cover-heading-over-unmarked-sections.pdf",
    good: "synthetic-230-two-headings-over-unmarked-sections.pdf",
    category: "heading_structure",
  },
  {
    bad: "synthetic-179-untagged-section-headings.pdf",
    good: "synthetic-180-section-headings-tagged-twin.pdf",
    category: "heading_structure",
  },
  {
    bad: "synthetic-16-form-unlabeled.pdf",
    good: "synthetic-17-form-labeled.pdf",
    category: "form_accessibility",
  },
  {
    bad: "synthetic-41-long-doc-no-bookmarks.pdf",
    good: "synthetic-42-long-doc-with-bookmarks.pdf",
    category: "bookmarks",
  },
  {
    bad: "synthetic-47-formula-no-alt.pdf",
    good: "synthetic-48-formula-good-twin.pdf",
    category: "alt_text",
  },
  {
    bad: "synthetic-53-canva-decorative-swarm.pdf",
    good: "synthetic-54-canva-artifact-twin.pdf",
    category: "alt_text",
  },
];

// ---------------------------------------------------------------------------
/** `--only=260,261` builds and checks only the traps whose file name contains
 *  one of the parts — for writing a trap without waiting for the other 260. */
const ONLY =
  process.argv
    .find((a) => a.startsWith("--only="))
    ?.slice("--only=".length)
    .split(",")
    .filter(Boolean) ?? null;

/** `--shard=2/6` runs every sixth trap starting at the third, so six
 *  processes can cover the battery side by side while a rule is written. */
const SHARD = (() => {
  const m = /^--shard=(\d+)\/(\d+)$/.exec(process.argv.find((a) => a.startsWith("--shard=")) ?? "");
  return m ? { k: Number(m[1]), of: Number(m[2]) } : null;
})();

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
  for (const [index, s] of SAMPLES.entries()) {
    if (ONLY && !ONLY.some((part) => s.file.includes(part))) continue;
    if (SHARD && index % SHARD.of !== SHARD.k) continue;
    const buf = s.build();
    fs.writeFileSync(path.join(OUT_DIR, s.file), buf);
    let verdict: string;
    try {
      const r = await analyzePDF(buf, s.file);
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
  console.log(`\nSynthetic adversarial controls — ${SAMPLES.length} documents in ${OUT_DIR}\n`);
  for (const row of rows) console.log(row);
  if (ONLY || SHARD) {
    // A development aid, never the gate: twin orderings, the battery-wide
    // invariant and the manifest need every document, so a partial run
    // always exits non-zero and says why.
    console.log(`\nPARTIAL RUN: ${hardFailures} failure(s). Not a gate result.`);
    process.exit(hardFailures === 0 ? 3 : 1);
  }
  // Twin orderings — needs the results of the per-file pass above.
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
    // Only a fully verified run may refresh the reader-facing manifest.
    fs.writeFileSync(
      path.join(import.meta.dirname, "trap-manifest.json"),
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
    console.log(`trap-manifest.json refreshed (${SAMPLES.length} entries)`);
  }
  console.log(`\n${hardFailures === 0 ? "ALL TRUTHS HELD" : `${hardFailures} TRUTH(S) VIOLATED`}`);
  process.exit(hardFailures === 0 ? 0 : 1);
}
main();
