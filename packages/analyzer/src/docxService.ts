/**
 * DOCX (OOXML / WordprocessingML) accessibility extractor.
 *
 * A `.docx` is a ZIP archive of XML parts. Unlike PDF — which needs the qpdf
 * subprocess and pdfjs to recover structure from a binary format — Word's
 * structure is already explicit in the XML, so this is pure JavaScript:
 * unzip with jszip, parse the relevant parts with fast-xml-parser, and read
 * the accessibility-relevant signals directly.
 *
 * The output `DocxAnalysis` is the DOCX analogue of `QpdfResult` + `PdfjsResult`
 * and feeds `scoreDocx()` in scorer.ts.
 */
import { ScriptCensus, type DominantScript } from "./scriptPlausibility.js";
import JSZip from "jszip";
import { DOCX, OOXML } from "#config";
import {
  type PONode,
  parseXml,
  parseMainXml,
  tagOf,
  childrenOf,
  attrOf,
  firstChild,
  descendants,
  rawText,
  textOf,
  LanguageSampler,
  addLanguagePrimary,
  predominantLanguage,
  rootElement,
  parseRelationships,
  parseRelationshipEntries,
  corePropertyText,
  drawingAltText,
  MANUAL_BULLET_RE,
  textWithTabs,
  CONTRAST_MIN_NORMAL,
  CONTRAST_MIN_LARGE,
  normalizeHex,
  contrastRatio,
  readCapped as ooxmlReadCapped,
  assertZipEntryCountBeforeParse,
  assertEntryNamesAgree,
  assertZipWithinLimits,
  buildSchemeColorMap,
  WORD_THEME_COLOR_MAP,
  applyWordTintShade,
  onOffEnabled,
  resolveRelTarget,
  assertMainPart,
  PartlyUnreadableError,
  listedPart,
  partFinder,
  relationshipsUnreadable,
  TEXTLESS_SHAPE_NEEDS_ALT,
  hasPictureFill,
  xsdBoolean,
} from "./ooxml.js";
import { wordPagePictures } from "./pagePictures.js";
import { findTypedTables, type TypedTable } from "./typedTables.js";
import { placeholderAltOf } from "./placeholderAlt.js";

export interface DocxMetadata {
  title: string | null;
  creator: string | null;
  /** Resolved default document language (styles docDefaults, else dc:language). */
  language: string | null;
  pageCount: number | null;
  wordCount: number | null;
}

export interface DocxAnalysis {
  metadata: DocxMetadata;
  /** Headings from real heading styles, in document order. */
  headings: Array<{ level: number; text: string }>;
  /** Bold, large, styleless paragraphs that visually read as headings. */
  fakeHeadings: Array<{
    text: string;
    /** The paragraph comes before the document's first real heading
     *  (2026-12-04: one such line is a letterhead — see
     *  docxLookalikeHeadings in scoring/common.ts). */
    beforeFirstHeading?: boolean;
  }>;
  /** Heading-styled paragraphs with no text (spacing habit) — advisory. */
  emptyHeadingCount: number;
  /** Inline/anchored images with their alt text (null when missing). */
  images: Array<{
    altText: string | null;
    decorative: boolean;
    titleOnly: boolean;
    /** Where the image lives when it is not in the body (2026-10-05): a page
     *  header or footer — the letterhead logo — or a foot/endnote. Absent
     *  for body images and on stored payloads. */
    location?: "header" | "footer" | "note";
    /** Only a file name or placeholder word (WCAG F30) — see drawingAltText. */
    placeholderAlt?: string;
    /** A plain drawn shape with no text and no picture fill (2026-11-12) —
     *  see TEXTLESS_SHAPE_NEEDS_ALT in ooxml.ts. Absent on pictures. */
    drawnShape?: boolean;
    /** Where it is, for the report's "Where to fix it" (2026-12-03): the
     *  name Word shows in the Selection Pane ("Picture 3"), and the heading
     *  it sits under. Never read by a score. */
    name?: string;
    section?: string;
  }>;
  tables: Array<{
    hasHeaderRow: boolean;
    /** The only marked header row is a one-cell title laid across the table;
     *  the row of column headings under it is not marked (2026-12-04).
     *  `hasHeaderRow` is false when this is set. */
    headerRowIsTitle?: boolean;
    rowCount: number;
    colCount: number;
    hasNestedTable: boolean;
    /** The heading the table sits under (2026-12-03). */
    section?: string;
    /** No table style, borders, shading, or header semantics anywhere —
     *  overwhelmingly a layout grid; the gate must not assert 1.3.1 on it. */
    looksLikeLayout?: boolean;
    /** The header row is marked but every one of its cells is empty
     *  (2026-10-06). Reported, never scored. Absent on older payloads. */
    emptyHeaderRow?: boolean;
    /** Cells merged horizontally (gridSpan > 1) or vertically (vMerge) —
     *  Microsoft's own checker flags merged/split cells (v1.95.0). */
    mergedCellCount?: number;
  }>;
  /** Hyperlinks with display text and resolved target (null if unresolved). */
  /** `section`: the heading the link sits under (2026-12-03). */
  links: Array<{
    text: string;
    url: string | null;
    section?: string;
    /** In a page header, a footer or a note rather than the body (2026-12-04). */
    location?: "header" | "footer" | "note";
  }>;
  lists: {
    /** Paragraphs that are real list items (`<w:numPr>`). */
    realListItems: number;
    /** Paragraphs that begin with a literal bullet/number but are not list items. */
    manualBulletParagraphs: number;
  };
  contrast: {
    /** Runs with a fully resolved foreground + background color. */
    checkedRuns: number;
    /** Runs whose color is automatic, or may be a table style's. */
    unresolvedRuns: number;
    failing: Array<{
      text: string;
      ratio: number;
      foreground: string;
      background: string;
      large: boolean;
      /** The color comes from a style, not from the text itself. */
      fromStyle?: boolean;
    }>;
  };
  paragraphCount: number;
  // -------------------------------------------------------------------------
  // v1.95.0 Office-pass censuses. Optional so hand-built scorer fixtures stay
  // terse; the extractor always populates them.
  // -------------------------------------------------------------------------
  /** Distinct run-level languages (primary subtags) that differ from the
   *  document default — the 3.1.2 evidence the PDF gate already surfaces.
   *  Capped at 8. */
  runLanguages?: string[];
  /** True when the document sets no default language and `metadata.language`
   *  is the one declared on most of its text (2026-10-06). */
  languageFromText?: boolean;
  /** The first ~4,000 characters of body text — the sample the declared
   *  language is checked against (2026-10-05, as PDF's textSample). Never
   *  leaves the worker; no document text is stored with a report. */
  textSample?: string;
  /** Every language (primary subtag) declared anywhere in the body or the
   *  styles. A mismatch is never asserted for a language listed here: where
   *  the file marks it, a screen reader switches to it. */
  declaredLanguages?: string[];
  /** The alphabet most of the text is written in, when it is not the Latin one
   *  (scriptPlausibility.ts, 2026-12-23). */
  dominantScript?: DominantScript | null;
  /** Languages declared for text in other alphabets. Word keeps the language of
   *  Chinese, Japanese and Korean text in w:eastAsia and of right-to-left text
   *  in w:bidi, beside the w:val of the rest. Kept apart from
   *  `declaredLanguages`: they say nothing about Latin text. */
  otherScriptLanguages?: string[];
  /** Floating (anchored) drawings — content whose reading position is not
   *  the text flow (wp:anchor, vs wp:inline). */
  floatingObjectCount?: number;
  /** Modern content controls (w:sdt) in the body. */
  contentControlCount?: number;
  /** Legacy form fields (FORMTEXT / FORMCHECKBOX / FORMDROPDOWN). */
  legacyFieldCount?: number;
  /** Runs of 3+ consecutive empty paragraphs (spacing-by-blank-lines). */
  emptyParagraphRunCount?: number;
  /** Table rows whose every cell is empty (spacing rows). */
  emptyTableRowCount?: number;
  /** Characters of text in the BODY — headers, footers and notes are not
   *  counted (2026-11-12) — the evidence behind the text-extractability
   *  claim, as Excel's totalCellsWithValue is. Absent on older payloads and
   *  hand-built fixtures, where the claim stays as it was. */
  textCharCount?: number;
  /** Page-sized pictures, when the document is made of them and has almost no
   *  text (2026-12-22) — see pagePictures.ts. Absent otherwise. */
  pagePictureCount?: number;
  /** Rows of text lined up with tabs or spaces (2026-12-22). Reported, never
   *  scored — see typedTables.ts. Absent when there are none. */
  typedTables?: TypedTable[];
  /** The body holds hidden text or objects (2026-12-21): "some" were left out
   *  of every check; "all" means nothing else is there, so they were checked
   *  as they are. Absent when there is none. */
  hiddenContent?: "some" | "all";
  /** Per-part parse outcomes, so the conformance gate can distinguish "the
   *  part said X" from "the part could not be read" (no false confirmed
   *  claims from unread parts, no false clean verdicts from unparsed ones). */
  parse: {
    documentOk: boolean;
    stylesState: "ok" | "absent" | "unparseable";
    coreState: "ok" | "absent" | "unparseable";
  };
}

/** Thrown when the buffer is not a readable WordprocessingML package. */
export class DocxParseError extends Error {
  code = "DOCX_PARSE_FAILED";
  constructor(message: string) {
    super(message);
    this.name = "DocxParseError";
  }
}

// ---------------------------------------------------------------------------
// Heading style map
// ---------------------------------------------------------------------------

interface StyleInfo {
  /** styleId → heading level 1–6. */
  headingLevels: Map<string, number>;
  /** styleIds whose resolved pPr carries real numbering (style-level lists). */
  numberedStyles: Set<string>;
  /** Paragraph styles that are structural without being headings — Word's
   *  "Title" and "Subtitle" (by id or name). Their runs are large and bold by
   *  design and must never read as fake headings (2026-09-02). */
  structuralStyles: Set<string>;
  /** Paragraph styles of a generated table of contents ("toc 1" … "toc 9",
   *  "table of figures"). */
  tocStyles: Set<string>;
  /** Run properties a paragraph style contributes to its runs, resolved
   *  through the basedOn chain: bold and size in half-points, null when the
   *  chain never sets them. */
  styleRun: Map<string, { bold: boolean | null; sizeHalfPt: number | null }>;
  /** The same for CHARACTER styles (a run's w:rStyle), through their own
   *  basedOn chain (2026-12-04). */
  charStyleRun: Map<string, { bold: boolean | null; sizeHalfPt: number | null }>;
  /** The id of the default paragraph style (w:default="1", usually
   *  "Normal") — the style every unstyled paragraph already has, so never
   *  evidence that a line was made to look like a heading. */
  defaultParagraphStyleId: string | null;
  /** docDefaults rPrDefault size in half-points, if declared (Word's own
   *  default is 22 = 11 pt when absent). */
  defaultSizeHalfPt: number | null;
}

/**
 * Resolve heading levels and style-level numbering from styles.xml.
 * A style is a heading when its NAME/ID matches the built-ins, OR when its
 * resolved `w:outlineLvl` (own pPr or inherited through the `basedOn` chain)
 * is 0–5 — the actual outline semantics Word uses for the Nav pane and for
 * H1–H6 tags on PDF export. Agency templates routinely define custom heading
 * styles (`ChapterTitle` etc.) detectable only this way; missing them made
 * real headings invisible AND re-flagged them as fake headings.
 */
function buildStyleInfo(stylesRoot: PONode | undefined): StyleInfo {
  const headingLevels = new Map<string, number>();
  const numberedStyles = new Set<string>();
  const structuralStyles = new Set<string>();
  const tocStyles = new Set<string>();
  const styleRun = new Map<string, { bold: boolean | null; sizeHalfPt: number | null }>();
  const charStyleRun = new Map<string, { bold: boolean | null; sizeHalfPt: number | null }>();
  let defaultParagraphStyleId: string | null = null;
  let defaultSizeHalfPt: number | null = null;
  if (!stylesRoot)
    return {
      headingLevels,
      numberedStyles,
      structuralStyles,
      tocStyles,
      styleRun,
      charStyleRun,
      defaultParagraphStyleId,
      defaultSizeHalfPt,
    };
  {
    const rPrDefault = descendants(stylesRoot, "rPrDefault")[0];
    const rPr = rPrDefault ? firstChild(rPrDefault, "rPr") : undefined;
    const sz = rPr ? firstChild(rPr, "sz") : undefined;
    const val = sz ? Number(attrOf(sz, "val")) : NaN;
    defaultSizeHalfPt = Number.isFinite(val) ? val : null;
  }

  const styleNodes = new Map<string, PONode>();
  const charStyleNodes = new Map<string, PONode>();
  for (const style of descendants(stylesRoot, "style")) {
    const styleId = attrOf(style, "styleId");
    if (!styleId) continue;
    if (attrOf(style, "type") === "character") charStyleNodes.set(styleId, style);
    if (attrOf(style, "type") !== "paragraph") continue;
    styleNodes.set(styleId, style);
    if (defaultParagraphStyleId === null && xsdBoolean(attrOf(style, "default")) === true)
      defaultParagraphStyleId = styleId;
  }
  // Character styles: bold and size through their own basedOn chain.
  for (const [styleId, style] of charStyleNodes) {
    let bold: boolean | null = null;
    let sizeHalfPt: number | null = null;
    let cursor: PONode | undefined = style;
    const seen = new Set<string>([styleId]);
    for (let hop = 0; cursor && hop < 8; hop++) {
      const rPr = firstChild(cursor, "rPr");
      if (rPr) {
        const b = firstChild(rPr, "b");
        if (bold === null && b) bold = onOffEnabled(b);
        if (sizeHalfPt === null) {
          const sz = firstChild(rPr, "sz");
          const val = sz ? Number(attrOf(sz, "val")) : NaN;
          if (Number.isFinite(val)) sizeHalfPt = val;
        }
      }
      const basedOn = firstChild(cursor, "basedOn");
      const parentId: string | undefined = basedOn ? attrOf(basedOn, "val") : undefined;
      if (!parentId || seen.has(parentId)) break;
      seen.add(parentId);
      cursor = charStyleNodes.get(parentId);
    }
    charStyleRun.set(styleId, { bold, sizeHalfPt });
  }

  const ownOutlineLevel = (style: PONode): number | null => {
    const pPr = firstChild(style, "pPr");
    const outline = pPr ? firstChild(pPr, "outlineLvl") : undefined;
    const val = outline ? Number(attrOf(outline, "val")) : NaN;
    return Number.isInteger(val) && val >= 0 && val <= 5 ? val + 1 : null;
  };
  const ownNumbering = (style: PONode): boolean => {
    const pPr = firstChild(style, "pPr");
    const numPr = pPr ? firstChild(pPr, "numPr") : undefined;
    if (!numPr) return false;
    const numId = firstChild(numPr, "numId");
    return !numId || attrOf(numId, "val") !== "0";
  };

  for (const [styleId, style] of styleNodes) {
    const nameNode = firstChild(style, "name");
    const nameVal = nameNode ? (attrOf(nameNode, "val") ?? "") : "";
    let level: number | null = null;
    const byName = /^heading\s*([1-6])$/i.exec(nameVal.trim());
    const byId = /^Heading([1-6])$/.exec(styleId);
    if (byName) level = Number(byName[1]);
    else if (byId) level = Number(byId[1]);
    if (/^(title|subtitle)$/i.test(nameVal.trim()) || /^(Title|Subtitle)$/.test(styleId)) {
      structuralStyles.add(styleId);
    }
    if (
      /^(toc \d|table of figures)$/i.test(nameVal.trim()) ||
      /^(TOC\d|TableofFigures)$/.test(styleId)
    ) {
      tocStyles.add(styleId);
    }

    // Walk the basedOn chain (cycle-guarded) for outlineLvl, numbering, and
    // the run properties (bold, size) the style hands its runs.
    let numbered = false;
    let runBold: boolean | null = null;
    let runSize: number | null = null;
    let cursor: PONode | undefined = style;
    const seen = new Set<string>();
    for (let hop = 0; cursor && hop < 8; hop++) {
      if (level === null) level = ownOutlineLevel(cursor);
      if (!numbered) numbered = ownNumbering(cursor);
      {
        const rPr = firstChild(cursor, "rPr");
        if (rPr) {
          if (runBold === null && firstChild(rPr, "b")) {
            runBold = onOffEnabled(firstChild(rPr, "b")!);
          }
          if (runSize === null) {
            const sz = firstChild(rPr, "sz");
            const val = sz ? Number(attrOf(sz, "val")) : NaN;
            if (Number.isFinite(val)) runSize = val;
          }
        }
      }
      const basedOn = firstChild(cursor, "basedOn");
      const parentId: string | undefined = basedOn ? attrOf(basedOn, "val") : undefined;
      if (!parentId || seen.has(parentId)) break;
      seen.add(parentId);
      // The chain can also END at a built-in heading style matched by id/name.
      if (level === null) {
        const byParentId = /^Heading([1-6])$/.exec(parentId);
        if (byParentId) level = Number(byParentId[1]);
      }
      cursor = styleNodes.get(parentId);
    }

    if (level) headingLevels.set(styleId, level);
    if (numbered) numberedStyles.add(styleId);
    styleRun.set(styleId, { bold: runBold, sizeHalfPt: runSize });
  }
  return {
    headingLevels,
    numberedStyles,
    structuralStyles,
    tocStyles,
    styleRun,
    charStyleRun,
    defaultParagraphStyleId,
    defaultSizeHalfPt,
  };
}

/** The document's default language, read from where Word declares it
 *  (2026-10-05): docDefaults' rPrDefault, else the default paragraph style
 *  (w:default="1", normally Normal). This read the first w:lang with a value
 *  anywhere in styles.xml — ANY style's — so a "French Quote" character style
 *  could become the language of an English document, and the declared-
 *  language check would then accuse it of a mismatch it does not have. */
function stylesDefaultLang(stylesRoot: PONode | undefined): string | null {
  if (!stylesRoot) return null;
  const langOf = (rPr: PONode | undefined): string | null => {
    const lang = rPr ? firstChild(rPr, "lang") : undefined;
    const val = lang ? (attrOf(lang, "val") ?? "").trim() : "";
    return val || null;
  };
  const docDefaults = firstChild(stylesRoot, "docDefaults");
  const rPrDefault = docDefaults ? firstChild(docDefaults, "rPrDefault") : undefined;
  const fromDefaults = langOf(rPrDefault ? firstChild(rPrDefault, "rPr") : undefined);
  if (fromDefaults) return fromDefaults;
  const defaultParagraphStyle = childrenOf(stylesRoot).find(
    (st) =>
      tagOf(st) === "style" &&
      attrOf(st, "type") === "paragraph" &&
      ["1", "true", "on"].includes(attrOf(st, "default") ?? ""),
  );
  return langOf(defaultParagraphStyle ? firstChild(defaultParagraphStyle, "rPr") : undefined);
}

/** Characters of body text per declared run language (2026-10-06): a run's
 *  own w:lang, else its character style's, else its paragraph style's (the
 *  default paragraph style when it names none) — styles resolved through
 *  basedOn. The input to predominantLanguage when the document declares no
 *  default: Set Proofing Language on a selection writes exactly these marks. */
function wordTextLanguageTally(
  body: PONode,
  stylesRoot: PONode | undefined,
): { chars: Map<string, number>; total: number } {
  const styles = new Map<string, { lang: string | null; basedOn: string | null }>();
  let defaultParagraphStyleId: string | null = null;
  for (const st of stylesRoot ? childrenOf(stylesRoot) : []) {
    if (tagOf(st) !== "style") continue;
    const id = attrOf(st, "styleId");
    if (!id) continue;
    if (
      attrOf(st, "type") === "paragraph" &&
      ["1", "true", "on"].includes(attrOf(st, "default") ?? "")
    ) {
      defaultParagraphStyleId = id;
    }
    const rPr = firstChild(st, "rPr");
    const lang = rPr ? firstChild(rPr, "lang") : undefined;
    const basedOn = firstChild(st, "basedOn");
    styles.set(id, {
      lang: (lang ? (attrOf(lang, "val") ?? "").trim() : "") || null,
      basedOn: basedOn ? (attrOf(basedOn, "val") ?? null) : null,
    });
  }
  const resolve = (start: string | null | undefined): string | null => {
    let id = start ?? null;
    for (let depth = 0; id && depth < 10; depth++) {
      const st = styles.get(id);
      if (!st) return null;
      if (st.lang) return st.lang;
      id = st.basedOn;
    }
    return null;
  };
  const chars = new Map<string, number>();
  let total = 0;
  // Runs of THIS paragraph only: nested paragraphs (text boxes) are visited
  // on their own from the descendants(body, "p") loop below.
  const visit = (node: PONode, paragraphLang: string | null): void => {
    for (const child of childrenOf(node)) {
      const t = tagOf(child);
      if (t === "r") {
        const text = childrenOf(child)
          .filter((c) => tagOf(c) === "t")
          .map((c) => rawText(c))
          .join("");
        const n = text.trim().length;
        if (n === 0) continue;
        total += n;
        const rPr = firstChild(child, "rPr");
        const own = rPr ? firstChild(rPr, "lang") : undefined;
        const rStyle = rPr ? firstChild(rPr, "rStyle") : undefined;
        const lang =
          (own ? (attrOf(own, "val") ?? "").trim() : "") ||
          resolve(rStyle ? attrOf(rStyle, "val") : null) ||
          paragraphLang;
        if (lang) chars.set(lang, (chars.get(lang) ?? 0) + n);
      } else if (t !== "p" && t !== "txbxContent" && t !== "pPr" && t !== "rPr") {
        visit(child, paragraphLang);
      }
    }
  };
  for (const p of descendants(body, "p")) {
    const pPr = firstChild(p, "pPr");
    const pStyle = pPr ? firstChild(pPr, "pStyle") : undefined;
    visit(p, resolve((pStyle ? attrOf(pStyle, "val") : null) ?? defaultParagraphStyleId));
  }
  return { chars, total };
}

// ---------------------------------------------------------------------------
// Tracked deletions (2026-12-04)
// ---------------------------------------------------------------------------

/**
 * Take tracked DELETIONS that have not been accepted out of a parsed Word
 * part, before anything reads it: `w:del` (deleted runs, with their text in
 * w:delText and any pictures they hold) and `w:moveFrom` (the old place of
 * moved text). They are struck through on screen and gone the moment the
 * changes are accepted — not the document. Read as live, a deleted picture
 * was an image missing alt text, and its words would be counted twice once
 * moved.
 *
 * Returns the paragraphs that lost content, so a heading whose words were all
 * a pending deletion is not then reported as "a heading style on a blank
 * line": it is a heading somebody is in the middle of removing.
 */
function dropTrackedDeletions(root: PONode): Set<PONode> {
  const touched = new Set<PONode>();
  const visit = (node: PONode, paragraph: PONode | null): void => {
    const tag = tagOf(node);
    if (!tag || tag === "#text") return;
    const kids = node[tag];
    if (!Array.isArray(kids)) return;
    const here = tag === "p" ? node : paragraph;
    const kept: PONode[] = [];
    for (const child of kids as PONode[]) {
      const childTag = tagOf(child);
      if (childTag === "del" || childTag === "moveFrom") {
        // Only a deletion that HOLDS something is content taken out; the
        // empty w:del inside w:rPr or w:trPr is a mark on a paragraph or row.
        const held = child[childTag];
        if (Array.isArray(held) && held.length > 0 && here) touched.add(here);
        continue;
      }
      kept.push(child);
      visit(child, here);
    }
    if (kept.length !== kids.length) node[tag] = kept;
  };
  visit(root, null);
  return touched;
}

// ---------------------------------------------------------------------------
// Hidden content (2026-12-21, owner decision)
// ---------------------------------------------------------------------------

/** What a part of the document holds: something a reader gets, something
 *  hidden from every reader, both, or neither. */
interface Holds {
  visible: boolean;
  hidden: boolean;
}
const VISIBLE: Holds = { visible: true, hidden: false };
const HIDDEN: Holds = { visible: false, hidden: true };

/** Things that go when all they held was hidden. A paragraph, a table row and
 *  the rest have rules of their own below. */
const HOLDER_TAGS = new Set(["hyperlink", "fldSimple", "sdt", "tbl", "grpSp"]);
/** Content in its own right, whatever is or is not inside it. */
const MARK_TAGS = new Set(["sym", "footnoteReference", "endnoteReference", "ffData", "imagedata"]);
const VML_SHAPE_TAGS = new Set(["shape", "rect", "roundrect", "oval", "line", "polyline", "group"]);
const GROUP_MEMBER_TAGS = new Set(["wsp", "pic", "graphicFrame", "grpSp"]);
const VML_HIDDEN_RE = /(?:^|;)\s*visibility\s*:\s*hidden/i;

/**
 * Take HIDDEN content out of a parsed Word part before anything reads it:
 * text formatted as Hidden (w:vanish, on the text or through its styles),
 * drawings switched off in the Selection Pane (wp:docPr hidden="1", or
 * `visibility:hidden` on an old VML shape), and the links, paragraphs and
 * tables that held nothing else. Word neither shows nor prints them and a
 * screen reader does not read them, yet a hidden picture was an image missing
 * alt text and a hidden note was pale text.
 *
 * IF NOTHING WOULD BE LEFT, nothing is taken out: a document that is hidden
 * from end to end is checked as it is, the rule a deck of hidden slides has.
 *
 * `paragraphs` are those that lost content but had to stay (they carry a
 * section's settings), so a heading style on one is not then called "a
 * heading style on a blank line".
 */
function dropHiddenContent(
  root: PONode,
  styles: StyleBackgrounds,
): { found: "none" | "some" | "all"; paragraphs: Set<PONode> } {
  const paragraphs = new Set<PONode>();
  const edits: Array<() => void> = [];
  /** Runs of a field whose whole result is hidden: the field goes with it. */
  const hiddenFieldRuns = new Set<PONode>();

  // The text's own setting, else its styles'. "Hidden" is a switch each style
  // flips, so set by the character style AND the paragraph style it is off.
  const runHidden = (run: PONode, paragraph: PONode | null): boolean => {
    const rPr = firstChild(run, "rPr");
    const own = rPr ? firstChild(rPr, "vanish") : undefined;
    if (own) return onOffEnabled(own);
    const rStyle = rPr ? firstChild(rPr, "rStyle") : undefined;
    const char = styles.of(rStyle ? attrOf(rStyle, "val") : undefined).hidden;
    const para = paragraph
      ? styles.of(paragraphStyleId(paragraph) ?? styles.defaultParagraphStyleId).hidden
      : undefined;
    return char && para ? false : (char ?? para ?? false);
  };

  const markHiddenFields = (p: PONode): void => {
    let runs: PONode[] = [];
    let shown = false;
    let hid = false;
    let state: "idle" | "instr" | "display" = "idle";
    for (const run of ownRuns(p)) {
      const fldChar = firstChild(run, "fldChar");
      const type = fldChar ? attrOf(fldChar, "fldCharType") : undefined;
      if (type === "begin") {
        [runs, shown, hid, state] = [[], false, false, "instr"];
      } else if (type === "separate" && state === "instr") state = "display";
      if (state === "idle") continue;
      runs.push(run);
      if (state === "display" && textOf(run).trim() !== "") {
        if (runHidden(run, p)) hid = true;
        else shown = true;
      }
      if (type === "end") {
        if (hid && !shown) for (const r of runs) hiddenFieldRuns.add(r);
        state = "idle";
      }
    }
  };

  const visit = (node: PONode, paragraph: PONode | null, inGroup: boolean): Holds => {
    const tag = tagOf(node);
    if (!tag || tag === "#text") return { visible: false, hidden: false };
    if (tag === "t") return { visible: rawText(node).trim() !== "", hidden: false };
    if (MARK_TAGS.has(tag)) return VISIBLE;
    const kids = node[tag];
    if (!Array.isArray(kids)) return { visible: false, hidden: false };
    const here = tag === "p" ? node : paragraph;
    if (tag === "p") markHiddenFields(node);
    // Only the branch every other walk reads (childrenOf) says anything.
    const branch =
      tag === "AlternateContent"
        ? ((kids as PONode[]).find((k) => tagOf(k) === "Choice") ??
          (kids as PONode[]).find((k) => tagOf(k) === "Fallback"))
        : undefined;
    const holds: Holds = { visible: false, hidden: false };
    const kept: PONode[] = [];
    for (const child of kids as PONode[]) {
      if (tag === "AlternateContent" && child !== branch) {
        kept.push(child);
        continue;
      }
      const { keep, holds: h } = judge(child, here, inGroup || tag === "wgp" || tag === "grpSp");
      if (keep) kept.push(child);
      holds.visible ||= h.visible;
      holds.hidden ||= h.hidden;
    }
    if (kept.length !== kids.length) edits.push(() => void (node[tag] = kept));
    return holds;
  };

  const judge = (
    child: PONode,
    paragraph: PONode | null,
    inGroup: boolean,
  ): { keep: boolean; holds: Holds } => {
    const gone = { keep: false, holds: HIDDEN };
    const tag = tagOf(child) ?? "";
    if (tag === "r" && hiddenFieldRuns.has(child)) return gone;
    if (tag === "r" && runHidden(child, paragraph)) {
      // Field codes are often hidden (index entries always are): a run that
      // is part of a field's machinery stays, so the field still reads.
      const field = childrenOf(child).some((c) =>
        ["fldChar", "instrText"].includes(tagOf(c) ?? ""),
      );
      if (field) return { keep: true, holds: { visible: false, hidden: false } };
      const any = visit(child, paragraph, inGroup);
      return { keep: false, holds: { visible: false, hidden: any.visible || any.hidden } };
    }
    if (tag === "drawing") {
      const docPr = descendants(child, "docPr")[0];
      if (docPr && xsdBoolean(attrOf(docPr, "hidden")) === true) return gone;
    }
    if (inGroup && GROUP_MEMBER_TAGS.has(tag)) {
      const holder = tag === "pic" ? firstChild(child, "nvPicPr") : child;
      const cNvPr = holder ? firstChild(holder, "cNvPr") : undefined;
      if (cNvPr && xsdBoolean(attrOf(cNvPr, "hidden")) === true) return gone;
    }
    if (VML_SHAPE_TAGS.has(tag) && VML_HIDDEN_RE.test(attrOf(child, "style") ?? "")) return gone;

    const holds = visit(child, paragraph, inGroup);
    const onlyHidden = holds.hidden && !holds.visible;
    if (tag === "p" && onlyHidden) {
      const pPr = firstChild(child, "pPr");
      if (!pPr || !firstChild(pPr, "sectPr")) return { keep: false, holds };
      paragraphs.add(child);
      return { keep: true, holds };
    }
    if (HOLDER_TAGS.has(tag) && onlyHidden) return { keep: false, holds };
    if (tag === "tr" && onlyHidden) {
      const trPr = firstChild(child, "trPr");
      const mark = trPr ? firstChild(trPr, "hidden") : undefined;
      return { keep: !(mark && onOffEnabled(mark)), holds };
    }
    // A shape or drawing is something to see even with nothing in it — unless
    // its words are what was hidden: it was a text box, and stays out of the
    // picture count it was never in.
    if (tag === "wsp" || tag === "drawing" || tag === "pict" || tag === "object") {
      const pictureFill = tag === "wsp" && hasPictureFill(firstChild(child, "spPr"));
      if (onlyHidden && !pictureFill) return { keep: false, holds };
      return { keep: true, holds: { visible: true, hidden: holds.hidden } };
    }
    if (VML_SHAPE_TAGS.has(tag)) {
      return onlyHidden
        ? { keep: false, holds }
        : { keep: true, holds: { visible: true, hidden: holds.hidden } };
    }
    if (tag === "pic" || tag === "graphicFrame") return { keep: true, holds: VISIBLE };
    return { keep: true, holds };
  };

  const { visible, hidden } = visit(root, null, false);
  if (!hidden) return { found: "none", paragraphs };
  if (!visible) return { found: "all", paragraphs: new Set() };
  for (const edit of edits) edit();
  return { found: "some", paragraphs };
}

// ---------------------------------------------------------------------------
// Run properties (for fake-heading + contrast heuristics)
// ---------------------------------------------------------------------------

interface RunProps {
  bold: boolean;
  sizeHalfPt: number | null;
}

/** What a run looks like once the styles are followed (2026-12-04): its own
 *  formatting first, then its character style (w:rStyle) and what that is
 *  based on, then the paragraph's style and what THAT is based on — Word's
 *  own order, the nearest setting winning. Only formatting written on the
 *  run itself was read until then, so a document that put the bold-and-large
 *  look of its section titles into a style had no look-alike headings at all.
 *
 *  The DEFAULT paragraph style and the document defaults are deliberately
 *  not consulted: every plain paragraph has them, so they are how the body
 *  looks, never how a line was made to stand out. */
function runProps(run: PONode, paragraphStyleId?: string, styles?: StyleInfo): RunProps {
  const rPr = firstChild(run, "rPr");
  // The element's VALUE, not its presence: python-docx writes run.bold =
  // False as <w:b w:val="0"/>, which read as bold made every short 14-pt
  // plain line a typed heading (2026-10-06, the Office encoding gate).
  const bNode = rPr ? firstChild(rPr, "b") : undefined;
  let bold: boolean | null = bNode ? onOffEnabled(bNode) : null;
  const szNode = rPr ? firstChild(rPr, "sz") : undefined;
  const szVal = szNode ? attrOf(szNode, "val") : undefined;
  let sizeHalfPt: number | null = szVal ? Number(szVal) : null;
  if (styles && (bold === null || sizeHalfPt === null)) {
    const rStyle = rPr ? firstChild(rPr, "rStyle") : undefined;
    const charStyleId = rStyle ? attrOf(rStyle, "val") : undefined;
    const inherited = [
      charStyleId ? styles.charStyleRun.get(charStyleId) : undefined,
      paragraphStyleId && paragraphStyleId !== styles.defaultParagraphStyleId
        ? styles.styleRun.get(paragraphStyleId)
        : undefined,
    ];
    for (const from of inherited) {
      if (!from) continue;
      if (bold === null && from.bold !== null) bold = from.bold;
      if (sizeHalfPt === null && from.sizeHalfPt !== null) sizeHalfPt = from.sizeHalfPt;
    }
  }
  return { bold: bold === true, sizeHalfPt };
}

/** A paragraph's style id, if any (`<w:pPr><w:pStyle w:val>`). */
function paragraphStyleId(p: PONode): string | undefined {
  const pPr = firstChild(p, "pPr");
  const pStyle = pPr ? firstChild(pPr, "pStyle") : undefined;
  return pStyle ? attrOf(pStyle, "val") : undefined;
}

const FAKE_HEADING_MAX_LEN = 120;
const FAKE_HEADING_MIN_HALF_PT = 28; // 14pt

/** A paragraph's OWN runs — not runs hosted inside a nested drawing/text
 *  box, whose paragraphs are walked in their own right. Without this, a
 *  paragraph hosting a text box was judged by the text box's content and the
 *  same words were evaluated twice. */
function ownRuns(p: PONode): PONode[] {
  const out: PONode[] = [];
  const walk = (node: PONode): void => {
    for (const c of childrenOf(node)) {
      const t = tagOf(c);
      if (t === "drawing" || t === "pict" || t === "txbxContent") continue;
      if (t === "r") {
        out.push(c);
        continue;
      }
      walk(c); // hyperlink / smartTag / ins wrappers
    }
  };
  walk(p);
  return out;
}

function ownRunText(p: PONode): string {
  return ownRuns(p)
    .map((r) =>
      childrenOf(r)
        .filter((c) => tagOf(c) === "t")
        .map((t) => rawText(t))
        .join(""),
    )
    .join("");
}

/** Bold + large + short + styleless → looks like a heading but isn't tagged.
 *
 *  EVERY run that carries text must be bold and large (2026-11-16) — the rule
 *  PowerPoint's typedHeading took in v1.171.0. One qualifying run was enough
 *  until then, so "Deadline: applications close on March 3." with only its
 *  first word in bold was a heading typed by hand, a scored 1.3.1 finding
 *  against a sentence. A heading is styled as a whole; a run of spaces
 *  between two runs says nothing either way. */
function isFakeHeading(
  p: PONode,
  headingStyles: Map<string, number>,
  structuralStyles: Set<string> = new Set(),
  styles?: StyleInfo,
  bodyHalfPt = 0,
): boolean {
  const styleId = paragraphStyleId(p);
  if (styleId && (headingStyles.has(styleId) || structuralStyles.has(styleId))) return false;
  const text = ownRunText(p).trim();
  if (!text || text.length > FAKE_HEADING_MAX_LEN) return false;
  const textRuns = ownRuns(p).filter((r) =>
    childrenOf(r).some((c) => tagOf(c) === "t" && rawText(c).trim() !== ""),
  );
  return (
    textRuns.length > 0 &&
    textRuns.every((r) => {
      const { bold, sizeHalfPt } = runProps(r, styleId, styles);
      return (
        bold &&
        sizeHalfPt !== null &&
        sizeHalfPt >= FAKE_HEADING_MIN_HALF_PT &&
        sizeHalfPt > bodyHalfPt
      );
    })
  );
}

/**
 * The size of the document's ordinary text, in half-points: the largest size
 * that MORE THAN HALF of all its text reaches without being bold (2026-12-21,
 * owner decision). In a large-print notice set in 18 pt, a bold 18-pt line is
 * emphasis, exactly as a bold 12-pt line is in a 12-pt letter; every one of
 * them was a heading typed by hand. A line LARGER than the text around it is
 * still judged. 0 when no size has a majority (a page of titles, mostly bold
 * text), which leaves the 14-pt rule as it was.
 */
function ordinaryTextHalfPt(
  paragraphs: PONode[],
  headingStyles: Map<string, number>,
  styles: StyleInfo,
): number {
  const fallback =
    (styles.defaultParagraphStyleId
      ? styles.styleRun.get(styles.defaultParagraphStyleId)?.sizeHalfPt
      : null) ??
    styles.defaultSizeHalfPt ??
    0;
  const plain = new Map<number, number>();
  let total = 0;
  for (const p of paragraphs) {
    const styleId = paragraphStyleId(p);
    if (styleId && headingStyles.has(styleId)) continue;
    for (const r of ownRuns(p)) {
      let chars = 0;
      for (const c of childrenOf(r)) if (tagOf(c) === "t") chars += rawText(c).trim().length;
      if (chars === 0) continue;
      total += chars;
      const { bold, sizeHalfPt } = runProps(r, styleId, styles);
      const size = sizeHalfPt ?? fallback;
      if (!bold) plain.set(size, (plain.get(size) ?? 0) + chars);
    }
  }
  let reached = 0;
  for (const size of [...plain.keys()].sort((a, b) => b - a)) {
    reached += plain.get(size)!;
    if (reached * 2 > total) return size;
  }
  return 0;
}

/** Which list a paragraph is an item of, and at what level; null when none. */
function listMembership(p: PONode, styles: StyleInfo): { list: string; level: string } | null {
  const styleId = paragraphStyleId(p);
  if (styleId && styles.headingLevels.has(styleId)) return null;
  if (hasDirectNumbering(p)) {
    const numPr = firstChild(firstChild(p, "pPr")!, "numPr")!;
    const val = (tag: string): string | undefined => {
      const n = firstChild(numPr, tag);
      return n ? attrOf(n, "val") : undefined;
    };
    return { list: `num:${val("numId") ?? styleId ?? ""}`, level: val("ilvl") ?? "0" };
  }
  if (styleId && styles.numberedStyles.has(styleId))
    return { list: `style:${styleId}`, level: "0" };
  const typed = MANUAL_BULLET_RE.exec(textWithTabs(p));
  return typed ? { list: /\d/.test(typed[1]!) ? "typed:number" : "typed:mark", level: "0" } : null;
}

/**
 * An ITEM OF A LIST is not a heading, however bold and large (2026-12-21,
 * owner decision): four bold "Bring gloves" lines were four headings typed by
 * hand. Being numbered is not enough, though — "1. Eligibility", bold, over a
 * page of rules is a section title with Word's numbering switched on, and the
 * commonest look-alike there is. The difference is what it stands next to:
 * an item has another item of the SAME list directly above or below it. One
 * at another level counts only when it does not itself look like a heading,
 * so "1. Scope" over "1.1 Who may apply" stays two titles.
 */
function isListItemAmongItems(
  paragraphs: PONode[],
  index: number,
  styles: StyleInfo,
  looksLikeHeading: (p: PONode) => boolean,
): boolean {
  const own = listMembership(paragraphs[index]!, styles);
  if (!own) return false;
  for (const dir of [-1, 1]) {
    let j = index + dir;
    while (paragraphs[j] && textOf(paragraphs[j]!).trim() === "") j += dir;
    const near = paragraphs[j] ? listMembership(paragraphs[j]!, styles) : null;
    if (!near || near.list !== own.list) continue;
    if (near.level === own.level || !looksLikeHeading(paragraphs[j]!)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Images, tables, links
// ---------------------------------------------------------------------------

/** The members of a wordprocessingGroup that are images in their own right,
 *  each with its own alt text (pic:cNvPr / wps:cNvPr): pictures, charts, and
 *  shapes that carry no text — picture-filled always, plain ones by the
 *  shared TEXTLESS_SHAPE_NEEDS_ALT rule. A nested group whose own properties
 *  carry alt text or the decorative mark covers ITS members. Text boxes are
 *  text; drawings hosted inside a member's text are separate w:drawing
 *  elements and are judged by extractImages' own loop. */
/** A group member's own name (the one Word's Selection Pane shows under the
 *  group). Without it every member was placed by the GROUP's name, so two
 *  undescribed pictures in one group were two identical lines (2026-12-04). */
function memberName(cNvPr: PONode | undefined): { name?: string } {
  const t = ((cNvPr ? attrOf(cNvPr, "name") : undefined) ?? "").replace(/\s+/g, " ").trim();
  return t ? { name: [...t].slice(0, 40).join("") } : {};
}

function groupMemberImages(group: PONode, out: DocxAnalysis["images"]): void {
  for (const member of childrenOf(group)) {
    const tag = tagOf(member);
    if (tag === "pic" || tag === "graphicFrame") {
      const cNvPr = descendants(member, "cNvPr")[0];
      out.push({
        ...(cNvPr ? drawingAltText(cNvPr) : { altText: null, decorative: false, titleOnly: false }),
        ...memberName(cNvPr),
      });
    } else if (tag === "wsp") {
      if (descendants(member, "txbxContent").some((tb) => textOf(tb).trim() !== "")) continue;
      const plain = !hasPictureFill(firstChild(member, "spPr"));
      if (plain && !TEXTLESS_SHAPE_NEEDS_ALT) continue;
      const cNvPr = firstChild(member, "cNvPr");
      out.push({
        ...(cNvPr ? drawingAltText(cNvPr) : { altText: null, decorative: false, titleOnly: false }),
        ...(plain ? { drawnShape: true } : {}),
        ...memberName(cNvPr),
      });
    } else if (tag === "grpSp") {
      const cNvPr = firstChild(member, "cNvPr");
      const own = cNvPr ? drawingAltText(cNvPr) : null;
      if (own && (own.altText || own.decorative)) out.push(own);
      else groupMemberImages(member, out);
    }
  }
}

/** Whether every member of a group (nested groups included) is a shape that
 *  carries text. A picture, chart, connector or textless shape makes it a
 *  drawing; an empty group is not text either. */
function groupIsOnlyText(group: PONode): boolean {
  let members = 0;
  const allText = (g: PONode): boolean => {
    for (const member of childrenOf(g)) {
      const tag = tagOf(member);
      if (tag === "grpSp") {
        if (!allText(member)) return false;
      } else if (tag === "wsp") {
        members++;
        if (!descendants(member, "txbxContent").some((tb) => textOf(tb).trim() !== ""))
          return false;
      } else if (tag === "pic" || tag === "graphicFrame" || tag === "cxnSp") {
        return false;
      }
    }
    return true;
  };
  return allText(group) && members > 0;
}

/** The heading each drawing, link, field and table sits under, by node. */
export type SectionMap = Map<PONode, string>;

/** A heading quoted as a place is cut like the outline's (80 characters). */
const truncateSection = (t: string): string => {
  const c = [...t.replace(/\s+/g, " ").trim()];
  return c.length > 80 ? `${c.slice(0, 79).join("").trimEnd()}…` : c.join("");
};

/** Names longer than this are cut: a name is for finding, not reading. */
const MAX_PLACE_NAME = 60;
const placeName = (v: string | undefined): string | undefined => {
  const t = (v ?? "").replace(/\s+/g, " ").trim();
  return t ? [...t].slice(0, MAX_PLACE_NAME).join("") : undefined;
};

function extractImages(body: PONode, sections?: SectionMap): DocxAnalysis["images"] {
  const images: DocxAnalysis["images"] = [];
  // Every image a drawing yields carries that drawing's place.
  const placed = (start: number, name: string | undefined, section: string | undefined) => {
    for (let i = start; i < images.length; i++) {
      const img = images[i]!;
      // A member of a group keeps its own name and gains the group's.
      if (name && img.name !== undefined && img.name !== name)
        img.name = [...`${img.name} in ${name}`].slice(0, MAX_PLACE_NAME).join("");
      else if (name && img.name === undefined) img.name = name;
      if (section && img.section === undefined) img.section = section;
    }
  };
  for (const drawing of descendants(body, "drawing")) {
    const start = images.length;
    const docPrNode = descendants(drawing, "docPr")[0];
    drawingImages(drawing, images);
    placed(
      start,
      placeName(docPrNode ? attrOf(docPrNode, "name") : undefined),
      sections?.get(drawing),
    );
  }
  legacyImages(body, images, sections);
  return images;
}

/** The pictures that belong to a drawing ITSELF — not the ones inside the
 *  text it holds. A picture typed into a text box is a w:drawing of its own
 *  inside the box's w:txbxContent, and extractImages judges it in its own
 *  right; counting it as the BOX's picture too made a box of words with a
 *  described picture an undescribed image (2026-12-04). */
function ownPictures(drawing: PONode): PONode[] {
  const out: PONode[] = [];
  const visit = (n: PONode): void => {
    for (const c of childrenOf(n)) {
      const t = tagOf(c);
      if (t === "txbxContent") continue;
      if (t === "pic") out.push(c);
      visit(c);
    }
  };
  visit(drawing);
  return out;
}

function drawingImages(drawing: PONode, images: DocxAnalysis["images"]): void {
  {
    const docPr = descendants(drawing, "docPr")[0];
    if (!docPr) return;
    // Classify the drawing by its graphicData payload URI. A
    // wordprocessingShape (or group) whose payload is TEXT — a text box,
    // pull quote, sidebar — is not non-text content: assistive technology
    // reads its words directly, and this analyzer's text walks already cover
    // them. Requiring alt on it (and failing 1.1.1 without it) was a false
    // positive. A shape with no text is an image when it is filled with a
    // picture; a PLAIN textless shape follows TEXTLESS_SHAPE_NEEDS_ALT in
    // ooxml.ts — the one switch all three formats share since 2026-11-12,
    // and on (owner decision): it needs alt text or the decorative mark.
    // A missing/unknown URI falls through to "image" (the safe default);
    // anything containing an actual picture stays an image regardless.
    const graphicData = descendants(drawing, "graphicData")[0];
    const uri = graphicData ? (attrOf(graphicData, "uri") ?? "") : "";
    if (uri.endsWith("/wordprocessingGroup")) {
      // A GROUP (2026-11-12): its own alt text or decorative mark covers its
      // members — one announced object. With none, each member is judged on
      // its own alt text. Only the outer wp:docPr was read until then, so a
      // group of two described pictures scored "0 of 1 have alt text".
      const own = drawingAltText(docPr);
      const wgp = graphicData ? firstChild(graphicData, "wgp") : undefined;
      if (wgp) {
        // With its own alt text the group is ONE image unless every member
        // is a text box — a group of text boxes is text, in every format,
        // and its alt text is harmless but nothing to count. Without, each
        // member that is an image is judged on its own.
        if (own.altText || own.decorative) {
          if (!groupIsOnlyText(wgp)) images.push(own);
          return;
        }
        groupMemberImages(wgp, images);
        return;
      }
      // No readable group payload: the drawing as a whole, as before.
      const hasText = descendants(drawing, "txbxContent").some((tb) => textOf(tb).trim() !== "");
      if (hasText && ownPictures(drawing).length === 0) return;
      images.push(own);
      return;
    }
    if (uri.endsWith("/wordprocessingShape")) {
      // A box that holds anything to read — words, or a picture typed into
      // it, which is counted as itself — is not an image.
      const hasText = descendants(drawing, "txbxContent").some(
        (tb) => textOf(tb).trim() !== "" || descendants(tb, "drawing").length > 0,
      );
      const hasPicture = ownPictures(drawing).length > 0;
      if (hasText && !hasPicture) return;
      const wsp = graphicData ? firstChild(graphicData, "wsp") : undefined;
      const plain =
        !hasText && !hasPicture && !hasPictureFill(wsp ? firstChild(wsp, "spPr") : undefined);
      if (plain) {
        if (TEXTLESS_SHAPE_NEEDS_ALT) images.push({ ...drawingAltText(docPr), drawnShape: true });
        return;
      }
    }
    images.push(drawingAltText(docPr));
  }
}

function legacyImages(body: PONode, images: DocxAnalysis["images"], sections?: SectionMap): void {
  // Legacy VML images (w:pict / v:imagedata) — compat-mode and old-template
  // documents store images this way with alt on the v:shape. (AlternateContent
  // fallback picts never reach here — the walker flattens to the Choice
  // branch — so these are genuine standalone legacy images.)
  //
  // Embedded OLE objects too (2026-11-12): an embedded worksheet, equation or
  // chart is a w:object holding the same v:shape + v:imagedata preview (beside
  // an o:OLEObject), with its alt text in the same v:shape `alt` attribute. A
  // document whose only graphic was an embedded Excel chart read "No images
  // were found".
  //
  // NOT a legacy ActiveX control: a check box or command button is a w:object
  // too, with the same picture stand-in, beside a w:control. It is a form
  // control (the forms category's business), not an image wanting alt text.
  for (const host of [...descendants(body, "pict"), ...descendants(body, "object")]) {
    if (tagOf(host) === "object" && descendants(host, "control").length > 0) continue;
    for (const shape of descendants(host, "shape")) {
      if (descendants(shape, "imagedata").length === 0) continue;
      const alt = attrOf(shape, "alt")?.trim();
      const placeholderAlt = placeholderAltOf(alt);
      images.push({
        altText: alt && !placeholderAlt ? alt : null,
        decorative: false,
        titleOnly: false,
        ...(placeholderAlt ? { placeholderAlt } : {}),
        ...(sections?.get(host) ? { section: sections.get(host) } : {}),
      });
    }
  }
}

/** A table's OWN descendants with the given tag — never those of a table
 *  nested inside one of its cells, which is a table in its own right. */
function ownDescendants(tbl: PONode, tag: string): PONode[] {
  const out: PONode[] = [];
  const visit = (n: PONode): void => {
    for (const c of childrenOf(n)) {
      const t = tagOf(c);
      if (t === "tbl") continue;
      if (t === tag) out.push(c);
      visit(c);
    }
  };
  visit(tbl);
  return out;
}

/** Top-level tables only — a `<w:tbl>` not contained in another `<w:tbl>`. */
function topLevelTables(node: PONode): PONode[] {
  const out: PONode[] = [];
  const visit = (n: PONode): void => {
    for (const c of childrenOf(n)) {
      if (tagOf(c) === "tbl") out.push(c);
      else visit(c);
    }
  };
  visit(node);
  return out;
}

/** Whether a `<w:shd>` actually paints anything. `w:val="nil"` is an
 *  explicit "no shading". With the common `w:val="clear"` only the fill
 *  shows, so `w:fill="auto"` — or no fill at all — means none: the exact
 *  element Word writes on every run and cell of content pasted from a web
 *  page, Outlook or Teams. A theme fill is a fill. Any other pattern value
 *  is treated as visible, conservatively. (2026-10-05: counting the bare
 *  element made pasted borderless layout grids read as data tables.) */
function isVisibleShading(shd: PONode): boolean {
  const val = (attrOf(shd, "val") ?? "clear").toLowerCase();
  if (val === "nil") return false;
  if (val !== "clear") return true;
  const fill = (attrOf(shd, "fill") ?? "auto").toLowerCase();
  return fill !== "auto" || attrOf(shd, "themeFill") !== undefined;
}

/** Whether one border element (w:top, w:insideH …) draws a line. "nil" and
 *  "none" are explicit NO border — what Google Docs, LibreOffice and pasted
 *  web content write for an invisible grid (2026-10-06, trap 186). Counting
 *  the bare element made such grids read as data tables, the border twin of
 *  the 2026-10-05 "no shading" bug. */
function isVisibleBorder(el: PONode): boolean {
  const val = (attrOf(el, "val") ?? "").trim().toLowerCase();
  return val !== "nil" && val !== "none";
}

/** A w:tblBorders / w:tcBorders container with at least one visible edge. */
function drawsBorders(container: PONode | undefined): boolean {
  return !!container && childrenOf(container).some(isVisibleBorder);
}

/** Whether a table STYLE draws anything — a visible border or shading in its
 *  table, cell, or conditional-format (w:tblStylePr) properties, following
 *  w:basedOn (2026-10-06, trap 187). A style that draws nothing — Google
 *  Docs' "a", Word's own Normal Table — is no style: the table is as bare on
 *  the page as one with no style at all. A style the part does not define is
 *  treated as drawn, the pre-2026-10-06 behavior for every named style:
 *  nothing proves it draws nothing — except Word's built-in Normal Table
 *  ("TableNormal"), which by definition never does. */
function buildTableStyleDraws(stylesRoot: PONode | undefined): (id: string) => boolean {
  const defs = new Map<string, PONode>();
  for (const st of stylesRoot ? childrenOf(stylesRoot) : []) {
    if (tagOf(st) !== "style" || attrOf(st, "type") !== "table") continue;
    const id = attrOf(st, "styleId");
    if (id) defs.set(id, st);
  }
  const drawsHere = (st: PONode): boolean =>
    [st, ...childrenOf(st).filter((c) => tagOf(c) === "tblStylePr")].some((props) => {
      const tblPr = firstChild(props, "tblPr");
      const tcPr = firstChild(props, "tcPr");
      const shd = [tblPr && firstChild(tblPr, "shd"), tcPr && firstChild(tcPr, "shd")];
      return (
        drawsBorders(tblPr ? firstChild(tblPr, "tblBorders") : undefined) ||
        drawsBorders(tcPr ? firstChild(tcPr, "tcBorders") : undefined) ||
        shd.some((x) => !!x && isVisibleShading(x))
      );
    });
  const memo = new Map<string, boolean>();
  const draws = (id: string, depth: number): boolean => {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const st = defs.get(id);
    let result: boolean;
    if (!st) result = id !== "TableNormal";
    else if (depth > 10 || drawsHere(st)) result = true;
    else {
      const basedOn = firstChild(st, "basedOn");
      const parent = basedOn ? (attrOf(basedOn, "val") ?? "").trim() : "";
      result = parent ? draws(parent, depth + 1) : false;
    }
    memo.set(id, result);
    return result;
  };
  return (id) => draws(id, 0);
}

/** Table Design → Header Row, as Word stores it: w:tblLook's explicit
 *  firstRow attribute (Word 2010+), else bit 0x0020 of the legacy hex w:val
 *  Word 2007 wrote (current Word writes both, consistently). */
function tblLookFirstRow(look: PONode | undefined): boolean {
  if (!look) return false;
  const explicit = attrOf(look, "firstRow");
  if (explicit !== undefined) return /^(1|true|on)$/i.test(explicit);
  const hex = attrOf(look, "val");
  if (hex === undefined || !/^[0-9a-f]{1,4}$/i.test(hex)) return false;
  return (parseInt(hex, 16) & 0x0020) !== 0;
}

function extractTables(
  body: PONode,
  tableStyleDraws: (id: string) => boolean,
  sections?: SectionMap,
): DocxAnalysis["tables"] {
  // EVERY table, nested ones included (2026-11-12). Only top-level tables were
  // judged, so a data table placed inside a layout table — a bare 2×2 grid or
  // a 1×1 wrapper, both common ways to position one — was never scored: the
  // same unheadered table read 45 at the top level and 100 inside a wrapper.
  // Each table is judged on its OWN rows, cells, borders and shading, so the
  // wrapper is not counted twice and does not inherit the look of the table
  // it holds (a bare grid around a shaded data table is still a bare grid).
  return descendants(body, "tbl").map((tbl) => {
    const rows = childrenOf(tbl).filter((c) => tagOf(c) === "tr");
    let cellCols = 0;
    let hasHeaderRow = false;
    let secondRowIsHeader = false;
    let anyTblHeaderMark = false;
    let hasNestedTable = false;
    let mergedCellCount = 0;
    for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
      const row = rows[rowIdx];
      const cells = childrenOf(row).filter((c) => tagOf(c) === "tc");
      cellCols = Math.max(cellCols, cells.length);
      // Merged cells (v1.95.0): gridSpan > 1 spans columns; a vMerge child
      // (with or without val="restart") marks vertical merging. Advisory
      // downstream — Microsoft's checker flags them; placement decides harm.
      for (const tc of cells) {
        const tcPr = firstChild(tc, "tcPr");
        if (!tcPr) continue;
        const gridSpan = firstChild(tcPr, "gridSpan");
        const spanVal = gridSpan ? Number(attrOf(gridSpan, "val")) : NaN;
        if (Number.isFinite(spanVal) && spanVal > 1) mergedCellCount++;
        else if (firstChild(tcPr, "vMerge")) mergedCellCount++;
      }
      const trPr = firstChild(row, "trPr");
      const tblHeader = trPr ? firstChild(trPr, "tblHeader") : undefined;
      if (tblHeader) {
        anyTblHeaderMark = true;
        // Word honors repeat-header only on the top row(s), and w:val="0"
        // means the user explicitly UNCHECKED it — both previously counted
        // as "has header row".
        if (rowIdx === 0 && onOffEnabled(tblHeader)) hasHeaderRow = true;
        if (rowIdx === 1 && onOffEnabled(tblHeader)) secondRowIsHeader = true;
      }
      if (cells.some((tc) => descendants(tc, "tbl").length > 0)) hasNestedTable = true;
    }
    const tblPr = firstChild(tbl, "tblPr");
    // THE HEADER ROW CHECKBOX COUNTS (2026-10-05). Table Design → Header Row
    // is how Microsoft tells authors to mark a header row; its Accessibility
    // Checker accepts it ("the header box selected"), Word 365 tags that row
    // <TH> when saving to tagged PDF (axes4, the makers of PAC: only Word 2016
    // and earlier ignored it), and the PowerPoint and Excel paths here have
    // always honored their identical checkbox. Repeat Header Rows (above) was
    // the only route this checker accepted, so a real agency agenda with the
    // box ticked graded D for "no header row".
    //
    // It is deliberately NOT a header MARK for looksLikeLayout below: Word
    // ticks it on every table it inserts, so it says nothing about whether a
    // borderless, unstyled grid is data or layout.
    if (!hasHeaderRow && tblPr && tblLookFirstRow(firstChild(tblPr, "tblLook"))) {
      hasHeaderRow = true;
    }
    // What the table DRAWS decides layout vs data, not which elements it
    // carries (2026-10-06): a style that draws nothing, or borders that are
    // all switched off, leave a bare grid; borders on the table's OWN cells
    // draw one (only table-level borders were ever checked).
    const styleEl = tblPr ? firstChild(tblPr, "tblStyle") : undefined;
    const styleId = styleEl ? (attrOf(styleEl, "val") ?? "").trim() : "";
    const ownCellBorders = rows.some((row) =>
      childrenOf(row)
        .filter((c) => tagOf(c) === "tc")
        .some((tc) => {
          const tcPr = firstChild(tc, "tcPr");
          return drawsBorders(tcPr ? firstChild(tcPr, "tcBorders") : undefined);
        }),
    );
    const looksLikeLayout =
      !anyTblHeaderMark &&
      !(styleId && tableStyleDraws(styleId)) &&
      !drawsBorders(tblPr ? firstChild(tblPr, "tblBorders") : undefined) &&
      !ownCellBorders &&
      !ownDescendants(tbl, "shd").some(isVisibleShading);
    const grid = firstChild(tbl, "tblGrid");
    const gridCols = grid ? childrenOf(grid).filter((c) => tagOf(c) === "gridCol").length : 0;
    const firstRowCells = rows[0] ? childrenOf(rows[0]).filter((c) => tagOf(c) === "tc") : [];
    // A TITLE ROW IS NOT A HEADER ROW (2026-12-04). When the marked first
    // row is ONE cell laid across a table of two or more columns — a title —
    // the column headings are in the row under it, and that row is a header
    // row only if it is marked too (Repeat Header Rows on both). The Header
    // Row box reaches only the first row. With the title alone marked, Word
    // hands a screen reader the title as the heading of every column, and
    // tags the real headings as data when it saves a PDF.
    let headerRowIsTitle = false;
    if (
      hasHeaderRow &&
      firstRowCells.length === 1 &&
      cellCols >= 2 &&
      rows.length >= 3 &&
      !secondRowIsHeader
    ) {
      hasHeaderRow = false;
      headerRowIsTitle = true;
    }
    const emptyHeaderRow =
      hasHeaderRow &&
      firstRowCells.length > 0 &&
      firstRowCells.every((tc) => textOf(tc).trim() === "");
    return {
      hasHeaderRow,
      rowCount: rows.length,
      colCount: Math.max(cellCols, gridCols),
      hasNestedTable,
      looksLikeLayout,
      ...(emptyHeaderRow ? { emptyHeaderRow } : {}),
      ...(headerRowIsTitle ? { headerRowIsTitle } : {}),
      mergedCellCount,
      ...(sections?.get(tbl) ? { section: sections.get(tbl) } : {}),
    };
  });
}

/** Table rows whose every cell has no text — blank rows used as spacing,
 *  which a screen reader announces as empty rows to sit through (v1.95.0). */
function countEmptyTableRows(body: PONode): number {
  let empty = 0;
  for (const tbl of topLevelTables(body)) {
    for (const row of childrenOf(tbl).filter((c) => tagOf(c) === "tr")) {
      const cells = childrenOf(row).filter((c) => tagOf(c) === "tc");
      // A cell holding only an image (logo/signature rows) is content, not
      // spacing — same exclusion the blank-paragraph census applies.
      const isEmptyCell = (tc: PONode): boolean =>
        textOf(tc).trim() === "" && descendants(tc, "drawing").length === 0;
      if (cells.length > 0 && cells.every(isEmptyCell)) empty++;
    }
  }
  return empty;
}

const HYPERLINK_INSTR_RE = /HYPERLINK\s+"([^"]+)"/i;

function extractLinks(
  body: PONode,
  relMap: Map<string, string>,
  sections?: SectionMap,
): DocxAnalysis["links"] {
  const at = (node: PONode) => {
    const section = sections?.get(node);
    return section ? { section } : {};
  };
  // A hyperlink wrapping a picture has no <w:t>; Word exposes the picture's
  // alt text as the link's accessible name, and so must this census — a
  // linked logo with alt used to be reported as a link with no name at all
  // (WCAG 4.1.2), which it is not (2026-09-02). A linked picture WITHOUT
  // alt stays empty: that one is the real F89 defect.
  const pictureAlt = (h: PONode): string => {
    for (const docPr of descendants(h, "docPr")) {
      const { altText, decorative } = drawingAltText(docPr);
      if (altText && !decorative) return altText.trim();
    }
    return "";
  };
  const links: DocxAnalysis["links"] = descendants(body, "hyperlink").map((h) => {
    const text = textOf(h).trim() || pictureAlt(h);
    const id = attrOf(h, "id");
    const url = id && relMap.has(id) ? relMap.get(id)! : null;
    return { text, url, ...at(h) };
  });

  // Field-code hyperlinks — legacy documents and mail-merge output store
  // links as fields, not w:hyperlink elements. Two serializations:
  //   simple  — <w:fldSimple w:instr=' HYPERLINK "url" '>display runs</w:fldSimple>
  //   complex — runs bracketed by <w:fldChar begin/separate/end>, with the
  //             instruction in <w:instrText> runs and the display text
  //             between separate and end.
  for (const fld of descendants(body, "fldSimple")) {
    const instr = attrOf(fld, "instr") ?? "";
    const m = HYPERLINK_INSTR_RE.exec(instr);
    if (m) links.push({ text: textOf(fld).trim(), url: m[1], ...at(fld) });
  }
  for (const p of descendants(body, "p")) {
    let state: "idle" | "instr" | "display" = "idle";
    let instr = "";
    let display = "";
    for (const run of descendants(p, "r")) {
      const fldChar = firstChild(run, "fldChar");
      const charType = fldChar ? attrOf(fldChar, "fldCharType") : undefined;
      if (charType === "begin") {
        state = "instr";
        instr = "";
        display = "";
        continue;
      }
      if (charType === "separate") {
        state = state === "instr" ? "display" : state;
        continue;
      }
      if (charType === "end") {
        const m = HYPERLINK_INSTR_RE.exec(instr);
        if (m) links.push({ text: display.trim(), url: m[1], ...at(p) });
        state = "idle";
        continue;
      }
      if (state === "instr") {
        for (const it of descendants(run, "instrText")) instr += rawText(it);
      } else if (state === "display") {
        display += textOf(run);
      }
    }
  }
  return links;
}

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

/** Direct paragraph numbering — numId="0" is Word's explicit "numbering
 *  removed" marker and must NOT count as a real list item. */
function hasDirectNumbering(p: PONode): boolean {
  const pPr = firstChild(p, "pPr");
  const numPr = pPr ? firstChild(pPr, "numPr") : undefined;
  if (!numPr) return false;
  const numId = firstChild(numPr, "numId");
  return !numId || attrOf(numId, "val") !== "0";
}

function extractLists(paragraphs: PONode[], styleInfo: StyleInfo): DocxAnalysis["lists"] {
  // Two passes: classify every paragraph, then count typed enumerators only
  // when ADJACENT to another one (2026-09-01). A list has at least two items
  // by nature; a lone "1. Call to order" or "- see note" is a label, and a
  // single such line used to zero the category and cap the document at D.
  const status: Array<"real" | "manual" | "text" | "transparent"> = paragraphs.map((p) => {
    const styleId = paragraphStyleId(p);
    // Built-in List Bullet / List Number carry their numbering on the STYLE,
    // not the paragraph — the most common real-list form in agency documents.
    const styleNumbered = !!styleId && styleInfo.numberedStyles.has(styleId);
    if (hasDirectNumbering(p) || styleNumbered) return "real";
    // A numbered HEADING ("1. Introduction") is outline numbering, not a
    // hand-typed list — counting it as a manual bullet zeroed the list
    // category on properly structured policy documents.
    if (styleId && styleInfo.headingLevels.has(styleId)) return "text";
    // A table of contents is Word's own list of links: "1.<tab>Purpose<tab>3"
    // on every line, typed by nobody.
    if (styleId && styleInfo.tocStyles.has(styleId)) return "text";
    if (MANUAL_BULLET_RE.test(textWithTabs(p))) return "manual";
    // Empty and image-only paragraphs are TRANSPARENT for the neighborhood
    // test below — a quick guide's screenshot between steps does not break
    // its numbered list.
    if (!textOf(p).trim()) return "transparent";
    return "text";
  });
  const isListEvidence = (v: string | null) => v === "real" || v === "manual";
  const nearEvidence = (i: number): boolean => {
    for (const dir of [-1, 1]) {
      let steps = 0;
      for (let j = i + dir; j >= 0 && j < status.length; j += dir) {
        const v = status[j];
        if (v === "transparent") continue; // empties/images don't consume distance
        steps++;
        if (isListEvidence(v)) return true;
        if (steps >= 2) break;
      }
    }
    return false;
  };
  let realListItems = 0;
  let manualBulletParagraphs = 0;
  for (let i = 0; i < status.length; i++) {
    if (status[i] === "real") realListItems++;
    // A typed enumerator counts only with LIST EVIDENCE nearby — another
    // typed item or a real list item within two non-transparent paragraphs
    // (2026-09-01). Calibrated on three real shapes: a lone "1. Call to
    // order" amid minutes prose is a label and zeroed the category for one
    // line; a typed item directly beside a real list continues it (trap
    // 140); and the Freshservice guide's "1. step / explanation / 2. step"
    // pattern is one numbered list with body text between items.
    else if (status[i] === "manual" && nearEvidence(i)) manualBulletParagraphs++;
  }
  return { realListItems, manualBulletParagraphs };
}

// ---------------------------------------------------------------------------
// Color contrast (WCAG 1.4.3)
// ---------------------------------------------------------------------------
// 4.5:1 / 3:1 are the fixed definition of SC 1.4.3, not tunable policy, so they
// live here rather than in audit.config.ts.

const LARGE_HALF_PT = 36; // ≥18pt
const LARGE_BOLD_HALF_PT = 28; // ≥14pt bold

/** Resolve a Word theme-color reference (themeColor + optional themeTint/
 *  themeShade attrs) against the pre-built scheme map. Null when the name is
 *  unknown or the theme lacks the slot — the caller then treats the run as
 *  unresolved, exactly like before v1.95.0. */
function resolveWordThemeColor(
  node: PONode,
  schemeMap: Map<string, string>,
  colorAttr: string,
  tintAttr: string,
  shadeAttr: string,
): string | null {
  const themeName = attrOf(node, colorAttr);
  if (!themeName) return null;
  const slot = WORD_THEME_COLOR_MAP[themeName];
  if (!slot) return null;
  const base = schemeMap.get(slot);
  if (!base) return null;
  return applyWordTintShade(base, attrOf(node, tintAttr), attrOf(node, shadeAttr));
}

/** Background fill of a run/paragraph/cell/table properties node: undefined
 *  when it carries no w:shd at all, null when its w:shd says "no shading", a
 *  hex colour when the shading is one colour, "unknown" when it paints
 *  something that is not one known colour. (undefined and null differ only
 *  for style inheritance: an explicit "none" stops a style's shading.)
 *
 *  Read by PATTERN (2026-11-12). w:val="clear" (and an absent val) shows the
 *  fill — explicit, or (v1.95.0) a resolvable theme fill; "auto" is none.
 *  w:val="solid" paints the pattern colour (w:color) over the whole area, so
 *  the fill is hidden: this read w:fill regardless, and judged white text on
 *  a solid black pattern against the white fill beneath it. Any other
 *  pattern (pct10 … pct90, stripes, grids) mixes the two colours. */
function shdFill(
  propsNode: PONode | undefined,
  schemeMap: Map<string, string>,
): string | "unknown" | null | undefined {
  if (!propsNode) return undefined;
  const shd = firstChild(propsNode, "shd");
  if (!shd) return undefined;
  const val = (attrOf(shd, "val") ?? "clear").trim().toLowerCase();
  if (val === "nil") return null;
  if (val === "solid") {
    return (
      normalizeHex(attrOf(shd, "color")) ??
      resolveWordThemeColor(shd, schemeMap, "themeColor", "themeTint", "themeShade") ??
      "unknown"
    );
  }
  if (val !== "clear") return "unknown";
  const explicit = normalizeHex(attrOf(shd, "fill"));
  if (explicit) return explicit;
  const themed = resolveWordThemeColor(
    shd,
    schemeMap,
    "themeFill",
    "themeFillTint",
    "themeFillShade",
  );
  if (themed) return themed;
  // A theme fill that cannot be resolved still paints something.
  return attrOf(shd, "themeFill") !== undefined ? "unknown" : null;
}

/** Word's text-highlight colours (ST_HighlightColor) — a fixed palette of
 *  sixteen names, each one colour. */
const WORD_HIGHLIGHT_COLORS: Record<string, string> = {
  black: "000000",
  blue: "0000FF",
  cyan: "00FFFF",
  green: "00FF00",
  magenta: "FF00FF",
  red: "FF0000",
  yellow: "FFFF00",
  white: "FFFFFF",
  darkBlue: "000080",
  darkCyan: "008080",
  darkGreen: "008000",
  darkMagenta: "800080",
  darkRed: "800000",
  darkYellow: "808000",
  darkGray: "808080",
  lightGray: "C0C0C0",
};

/** A run's highlight (Home → Text Highlight Color): the colour drawn behind
 *  its glyphs, over any shading. undefined = no w:highlight element; null =
 *  w:val="none"; "unknown" = a value outside the palette. PowerPoint's judgeRun has read
 *  highlights since v1.166.0; Word's never were (2026-11-12), so white text
 *  on a black highlight was a confirmed 1:1 failure against the page. */
function runHighlight(rPr: PONode | undefined): string | "unknown" | null | undefined {
  const hl = rPr ? firstChild(rPr, "highlight") : undefined;
  if (!hl) return undefined;
  const val = (attrOf(hl, "val") ?? "").trim();
  if (val === "" || val === "none") return null;
  return WORD_HIGHLIGHT_COLORS[val] ?? "unknown";
}

type Background = string | "unknown" | null | undefined;

/** The backgrounds a style hands the text it is applied to, resolved through
 *  w:basedOn: its run properties' highlight and shading (a character style,
 *  or a paragraph style's w:rPr) and its paragraph shading (w:pPr). */
interface StyleBackground {
  /** The nearest w:color the style or what it is based on sets; "unknown"
   *  when the chain could not be followed (2026-12-21). */
  color: PONode | "unknown" | undefined;
  /** Hidden text (w:vanish): shown to nobody. */
  hidden: boolean | undefined;
  highlight: Background;
  runShd: Background;
  paraShd: Background;
}
const NO_STYLE_BACKGROUND: StyleBackground = {
  color: undefined,
  hidden: undefined,
  highlight: undefined,
  runShd: undefined,
  paraShd: undefined,
};

interface StyleBackgrounds {
  of: (styleId: string | undefined) => StyleBackground;
  /** The paragraph style a paragraph naming none takes (w:default="1"). */
  defaultParagraphStyleId: string | undefined;
  /** styles.xml is present but could not be parsed: what a named style
   *  paints is unknown. */
  unreadable: boolean;
  /** The w:color the document defaults set, if any. */
  defaultColor: PONode | undefined;
}

/**
 * HIGHLIGHT AND SHADING SET BY A STYLE (2026-11-12). Only a run's and a
 * paragraph's OWN properties were read, so white text in a character style
 * that highlights it, or in a banner paragraph style that shades it, was
 * judged against the page: "#FFFFFF on #FFFFFF", Critical. Each style is
 * followed through its basedOn chain, the nearest setting winning — the same
 * walk buildStyleInfo makes for size and weight. A chain that loops or runs
 * past ten styles cannot be resolved: whatever it had not yet set is
 * "unknown", never "nothing". A basedOn or style reference naming a style
 * the part does not define ends the chain, as it does in Word.
 */
function buildStyleBackgrounds(
  stylesRoot: PONode | undefined,
  schemeMap: Map<string, string>,
  unreadable: boolean,
): StyleBackgrounds {
  const defs = new Map<string, PONode>();
  let defaultParagraphStyleId: string | undefined;
  for (const st of stylesRoot ? childrenOf(stylesRoot) : []) {
    if (tagOf(st) !== "style") continue;
    const id = attrOf(st, "styleId");
    if (!id) continue;
    defs.set(id, st);
    if (
      attrOf(st, "type") === "paragraph" &&
      ["1", "true", "on"].includes(attrOf(st, "default") ?? "")
    ) {
      defaultParagraphStyleId = id;
    }
  }
  const memo = new Map<string, StyleBackground>();
  const of = (styleId: string | undefined): StyleBackground => {
    if (!styleId) return NO_STYLE_BACKGROUND;
    const cached = memo.get(styleId);
    if (cached) return cached;
    const out: StyleBackground = { ...NO_STYLE_BACKGROUND };
    const seen = new Set<string>();
    let id: string | undefined = styleId;
    let broken = false;
    for (let hop = 0; id; hop++) {
      if (hop >= 10 || seen.has(id)) {
        broken = true;
        break;
      }
      seen.add(id);
      const st = defs.get(id);
      if (!st) break;
      const rPr = firstChild(st, "rPr");
      const pPr = firstChild(st, "pPr");
      if (out.color === undefined && rPr) out.color = firstChild(rPr, "color");
      const vanish = rPr ? firstChild(rPr, "vanish") : undefined;
      if (out.hidden === undefined && vanish) out.hidden = onOffEnabled(vanish);
      if (out.highlight === undefined) out.highlight = runHighlight(rPr);
      if (out.runShd === undefined) out.runShd = shdFill(rPr, schemeMap);
      if (out.paraShd === undefined) out.paraShd = shdFill(pPr, schemeMap);
      const basedOn = firstChild(st, "basedOn");
      id = basedOn ? (attrOf(basedOn, "val") ?? "").trim() || undefined : undefined;
    }
    if (broken) {
      if (out.color === undefined) out.color = "unknown";
      if (out.highlight === undefined) out.highlight = "unknown";
      if (out.runShd === undefined) out.runShd = "unknown";
      if (out.paraShd === undefined) out.paraShd = "unknown";
    }
    memo.set(styleId, out);
    return out;
  };
  const docDefaults = stylesRoot ? firstChild(stylesRoot, "docDefaults") : undefined;
  const rPrDefault = docDefaults ? firstChild(docDefaults, "rPrDefault") : undefined;
  const defaultRPr = rPrDefault ? firstChild(rPrDefault, "rPr") : undefined;
  const defaultColor = defaultRPr ? firstChild(defaultRPr, "color") : undefined;
  return { of, defaultParagraphStyleId, unreadable, defaultColor };
}

/** WCAG's large-text exemption (≥18 pt, or ≥14 pt bold) resolved the way
 *  Word resolves it: the run's own size and weight first, else the paragraph
 *  style's (through basedOn), else docDefaults. Until 2026-09-02 only the
 *  run-level `w:sz` counted, so a grey 16-pt bold Heading 1 whose size lived
 *  in the style was held to 4.5:1 and accused of a 1.4.3 failure it did not
 *  have. */
function isLargeRun(
  rPr: PONode | undefined,
  inherited: { bold: boolean | null; sizeHalfPt: number | null } = { bold: null, sizeHalfPt: null },
): boolean {
  const szNode = rPr ? firstChild(rPr, "sz") : undefined;
  const ownSz = szNode ? Number(attrOf(szNode, "val")) : NaN;
  const sz = Number.isFinite(ownSz) ? ownSz : inherited.sizeHalfPt;
  if (sz === null || !Number.isFinite(sz)) return false;
  const bNode = rPr ? firstChild(rPr, "b") : undefined;
  const bold = bNode ? onOffEnabled(bNode) : (inherited.bold ?? false);
  return sz >= LARGE_HALF_PT || (bold && sz >= LARGE_BOLD_HALF_PT);
}

/**
 * Background context carried down the document tree during the contrast walk.
 * `unresolved: true` means the effective background genuinely cannot be
 * determined from the file in v1 (table-style banding, shape/text-box fills) —
 * such runs are counted as unresolved and are NEVER compared against an
 * assumed white. Assuming white here produced confirmed 1.4.3 failures at
 * "1:1" for the canonical accessible pattern: white text on dark-shaded
 * table header cells.
 */
interface BgContext {
  bg: string | null;
  unresolved: boolean;
  styledTable: boolean;
}

function extractContrast(
  body: PONode | undefined,
  documentBg: string | null,
  schemeMap: Map<string, string>,
  styleInfo?: StyleInfo,
  styleBackgrounds?: StyleBackgrounds,
): DocxAnalysis["contrast"] {
  // What a paragraph's style hands its runs (bold, size), for the large-text
  // exemption; docDefaults when the style says nothing.
  const inheritedFor = (
    pPr: PONode | undefined,
  ): { bold: boolean | null; sizeHalfPt: number | null } => {
    const pStyle = pPr ? firstChild(pPr, "pStyle") : undefined;
    const styleId = pStyle ? attrOf(pStyle, "val") : undefined;
    const fromStyle = styleId ? styleInfo?.styleRun.get(styleId) : undefined;
    return {
      bold: fromStyle?.bold ?? null,
      sizeHalfPt: fromStyle?.sizeHalfPt ?? styleInfo?.defaultSizeHalfPt ?? null,
    };
  };
  let checkedRuns = 0;
  let unresolvedRuns = 0;
  const failing: DocxAnalysis["contrast"]["failing"] = [];
  if (!body) return { checkedRuns, unresolvedRuns, failing };

  // A run's own visible text is its direct <w:t> children only — descendants
  // would pull in text-box content hosted inside the run's <w:drawing>,
  // which is walked separately (with its own unresolved background context).
  const runOwnText = (run: PONode): string =>
    childrenOf(run)
      .filter((c) => tagOf(c) === "t")
      .map((t) => rawText(t))
      .join("");

  const processRun = (run: PONode, pPr: PONode | undefined, ctx: BgContext): void => {
    const text = runOwnText(run).trim();
    if (!text) return;
    const rPr = firstChild(run, "rPr");
    const rStyleEl = rPr ? firstChild(rPr, "rStyle") : undefined;
    const rStyleId = rStyleEl ? attrOf(rStyleEl, "val") : undefined;
    const pStyleEl = pPr ? firstChild(pPr, "pStyle") : undefined;
    const pStyleId = pStyleEl ? attrOf(pStyleEl, "val") : undefined;
    const fromChar = styleBackgrounds?.of(rStyleId) ?? NO_STYLE_BACKGROUND;
    const fromPara =
      styleBackgrounds?.of(pStyleId ?? styleBackgrounds.defaultParagraphStyleId) ??
      NO_STYLE_BACKGROUND;
    // THE COLOR A STYLE SETS (2026-12-21, owner decision). Only the run's own
    // color was read, so pale gray set in a style was "could not be resolved"
    // and scored 100, where the same gray on the text itself scored 69/D. The
    // order is Word's: the run, its character style, its paragraph style, the
    // document defaults — each style through its basedOn chain.
    const ownColor = rPr ? firstChild(rPr, "color") : undefined;
    const styleColor = (): PONode | "unknown" | undefined => {
      const ownVanish = rPr ? firstChild(rPr, "vanish") : undefined;
      const hidden = ownVanish ? onOffEnabled(ownVanish) : (fromChar.hidden ?? fromPara.hidden);
      if (hidden) return "unknown";
      if (fromChar.color) return fromChar.color;
      // A table style can color its cells' text, over the default paragraph
      // style and the document defaults; which cells is not worked out here.
      const isDefault = !pStyleId || pStyleId === styleBackgrounds?.defaultParagraphStyleId;
      if (ctx.styledTable && (isDefault || !fromPara.color)) return "unknown";
      return fromPara.color ?? styleBackgrounds?.defaultColor;
    };
    const inheritedColor = ownColor ? undefined : styleColor();
    const colorNode = ownColor ?? (inheritedColor === "unknown" ? undefined : inheritedColor);
    // v1.95.0: explicit val first; else the THEME reference (themeColor +
    // tint/shade), resolved through word/theme/theme1.xml — most Word text
    // is theme-colored, and leaving it unresolved made the format's
    // headline machine check mostly silent. val="auto" remains unresolved
    // (honest: Word picks the color when it draws the page).
    const explicitFg = colorNode ? normalizeHex(attrOf(colorNode, "val")) : null;
    const themeFg = colorNode
      ? resolveWordThemeColor(colorNode, schemeMap, "themeColor", "themeTint", "themeShade")
      : null;
    const fg = explicitFg ?? themeFg;
    if (!fg) {
      unresolvedRuns++;
      return;
    }
    // Run/paragraph shading beats the inherited context; an unresolved
    // context without local shading means the pair cannot be judged.
    // The highlight is drawn over the run's shading, which is drawn over
    // the paragraph's. Each is the run's or paragraph's own setting, else
    // its character style's, else its paragraph style's (the first one that
    // SAYS anything — an explicit "none" stops the style's); see
    // buildStyleBackgrounds.
    const said = (...values: Background[]): Background => values.find((v) => v !== undefined);
    const stated =
      said(runHighlight(rPr), fromChar.highlight, fromPara.highlight) ??
      said(shdFill(rPr, schemeMap), fromChar.runShd, fromPara.runShd) ??
      said(shdFill(pPr, schemeMap), fromPara.paraShd);
    // A named style in a styles part that could not be read may paint
    // anything behind this run.
    const localBg =
      !stated && styleBackgrounds?.unreadable && (rStyleId || pStyleId) ? "unknown" : stated;
    const bg =
      localBg === "unknown"
        ? null
        : (localBg ?? (ctx.unresolved ? null : (ctx.bg ?? documentBg ?? "FFFFFF")));
    if (!bg) {
      unresolvedRuns++;
      return;
    }
    checkedRuns++;
    const ratio = contrastRatio(fg, bg);
    // Size and weight from the character style too, the way its color is.
    const paraRun = inheritedFor(pPr);
    const charRun = rStyleId ? styleInfo?.charStyleRun.get(rStyleId) : undefined;
    const large = isLargeRun(rPr, {
      bold: charRun?.bold ?? paraRun.bold,
      sizeHalfPt: charRun?.sizeHalfPt ?? paraRun.sizeHalfPt,
    });
    const min = large ? CONTRAST_MIN_LARGE : CONTRAST_MIN_NORMAL;
    if (ratio < min) {
      failing.push({
        text,
        ratio: Math.round(ratio * 100) / 100,
        foreground: `#${fg}`,
        background: `#${bg}`,
        large,
        ...(ownColor ? {} : { fromStyle: true }),
      });
    }
  };

  const visitParagraph = (p: PONode, ctx: BgContext): void => {
    const pPr = firstChild(p, "pPr");
    const walkInline = (node: PONode, c: BgContext): void => {
      for (const child of childrenOf(node)) {
        const t = tagOf(child);
        if (t === "r") {
          processRun(child, pPr, c);
          walkInline(child, c); // the run may host a drawing (text box)
        } else if (t === "drawing" || t === "pict") {
          visitBlock(child, { bg: null, unresolved: true, styledTable: false });
        } else {
          walkInline(child, c); // hyperlink / ins / smartTag wrappers
        }
      }
    };
    walkInline(p, ctx);
  };

  const visitBlock = (node: PONode, ctx: BgContext): void => {
    const t = tagOf(node);
    if (t === "p") {
      visitParagraph(node, ctx);
      return;
    }
    if (t === "tbl") {
      // A table style can band-shade rows/columns; without resolving the
      // style part that background is unknown, so cells of a styled table
      // (lacking their own explicit fill) become unresolved. An explicit
      // table-level shd is resolvable and becomes the cells' default.
      const tblPr = firstChild(node, "tblPr");
      const tableShd = shdFill(tblPr, schemeMap);
      const tableBg = tableShd === "unknown" ? null : tableShd;
      const styled = !!(tblPr && firstChild(tblPr, "tblStyle"));
      const tableCtx: BgContext = {
        bg: tableBg ?? ctx.bg,
        unresolved: tableShd === "unknown" || ctx.unresolved || (styled && !tableBg),
        styledTable: styled,
      };
      for (const c of childrenOf(node)) visitBlock(c, tableCtx);
      return;
    }
    if (t === "tc") {
      const cellFill = shdFill(firstChild(node, "tcPr"), schemeMap);
      const cellCtx: BgContext =
        cellFill === "unknown"
          ? { bg: null, unresolved: true, styledTable: ctx.styledTable }
          : cellFill
            ? { bg: cellFill, unresolved: false, styledTable: ctx.styledTable }
            : ctx;
      for (const c of childrenOf(node)) visitBlock(c, cellCtx);
      return;
    }
    if (t === "drawing" || t === "pict") {
      const shapeCtx: BgContext = { bg: null, unresolved: true, styledTable: false };
      for (const c of childrenOf(node)) visitBlock(c, shapeCtx);
      return;
    }
    for (const c of childrenOf(node)) visitBlock(c, ctx);
  };

  visitBlock(body, { bg: documentBg, unresolved: false, styledTable: false });
  return { checkedRuns, unresolvedRuns, failing };
}

// ---------------------------------------------------------------------------
// Extractor
// ---------------------------------------------------------------------------

/**
 * DOCX-flavored wrapper over the shared capped ZIP reader — errors surface
 * as DocxParseError by default so route-level DOCX_PARSE_FAILED mapping
 * keeps working. (analyzer.ts imports this for [Content_Types].xml
 * detection reads too, though it discards the specific error type.) The
 * error factory is overridable — matching the shared readCapped's own
 * optional makeError — for any future caller that wants a different error
 * subclass from this exact byte-cap/read logic.
 */
export function readCapped(
  f: JSZip.JSZipObject,
  cap: number,
  partName: string,
  makeError: (message: string) => Error = (m) => new DocxParseError(m),
): Promise<string> {
  return ooxmlReadCapped(f, cap, partName, makeError);
}

/** A part the document uses could not be read, so there is no grade to give. */
function unreadPart(what: string): PartlyUnreadableError {
  return new PartlyUnreadableError(
    `Part of this document could not be read (${what}), so it was not graded. Open it in Word and save it again.`,
  );
}

export async function analyzeDocx(buffer: Buffer): Promise<DocxAnalysis> {
  let zip: JSZip;
  // Before JSZip allocates an object per entry (review 2026-11-18).
  const listedNames = assertZipEntryCountBeforeParse(
    buffer,
    OOXML.MAX_ZIP_ENTRIES,
    (m) => new DocxParseError(m),
  );
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new DocxParseError("The file is not a readable ZIP/DOCX package.");
  }

  // Aggregate zip-package limits (entry count + total declared uncompressed
  // size) — checked once, right after loadAsync, before any part is read.
  // See OOXML in #config for rationale; this closes the gap DOCX.
  // MAX_UNCOMPRESSED_BYTES leaves open (it only bounds any ONE part, not the
  // sum across every part a legal .docx can contain).
  assertZipWithinLimits(
    zip,
    {
      maxEntries: OOXML.MAX_ZIP_ENTRIES,
      maxTotalUncompressedBytes: OOXML.MAX_TOTAL_UNCOMPRESSED_BYTES,
    },
    (m) => new DocxParseError(m),
  );

  assertEntryNamesAgree(listedNames, zip);
  const findPart = partFinder(zip);
  const read = (p: string): Promise<string | null> => {
    const f = findPart(p);
    return f ? readCapped(f, DOCX.MAX_UNCOMPRESSED_BYTES, p) : Promise.resolve(null);
  };
  assertMainPart(await read("_rels/.rels"), "word/document.xml");

  const documentXml = await read("word/document.xml");
  if (documentXml === null) {
    throw new DocxParseError("word/document.xml is missing — the package is not a Word document.");
  }
  const coreXml = await read("docProps/core.xml");
  const appXml = await read("docProps/app.xml");
  const relsXml = await read("word/_rels/document.xml.rels");
  const docRels = parseRelationshipEntries(relsXml);
  const stylesPart = listedPart(docRels, "styles", "word", "styles.xml");
  const stylesXml = await read(stylesPart.name);
  const themePart = listedPart(docRels, "theme", "word", "theme/theme1.xml");
  const settingsPart = listedPart(docRels, "settings", "word", "settings.xml");
  // v1.95.0: the theme part powers theme-color contrast resolution (the
  // pptx path's approach, ported). Only the map outlives this statement.
  const schemeMap = buildSchemeColorMap(rootElement(parseXml(await read(themePart.name)), "theme"));

  const docRoot = rootElement(parseMainXml(documentXml, ["document"]), "document");
  const paragraphsWithDeletions = docRoot ? dropTrackedDeletions(docRoot) : new Set<PONode>();
  const body = docRoot ? firstChild(docRoot, "body") : undefined;
  // A BODY THAT CANNOT BE READ IS REFUSED (2026-11-12) — PDF's rule that both
  // analyzers failing never reaches scoring. Scoring it produced a grade from
  // the title and language alone (100/A) for a document nobody had read.
  // parseMainXml also rejects a part cut short, which the lenient parser
  // would otherwise hand back as a shorter document.
  if (!body) {
    throw new DocxParseError(
      "word/document.xml could not be read — the document body is damaged, incomplete, or not valid XML.",
    );
  }
  // Content Word pulls in from another file kept inside this one. It is on the
  // page and in no part read here.
  const pullsInAnotherFile = (root: PONode) =>
    descendants(root, "altChunk").length > 0 || descendants(root, "subDoc").length > 0;
  if (pullsInAnotherFile(body)) throw unreadPart("content from another file");
  if (relationshipsUnreadable(relsXml)) throw unreadPart("the list of its parts");
  const stylesRoot = rootElement(parseMainXml(stylesXml, ["styles"]), "styles");
  // Colors, headings and languages come from the styles: without them pale
  // text went from 69/D to 100/A.
  if ((stylesXml !== null || stylesPart.listed) && !stylesRoot) throw unreadPart("its styles");
  const coreRoot = rootElement(parseXml(coreXml), "coreProperties");
  const appRoot = rootElement(parseXml(appXml), "Properties");

  const relMap = parseRelationships(relsXml);

  const styleInfo = buildStyleInfo(stylesRoot);
  const headingStyles = styleInfo.headingLevels;
  const styleBackgrounds = buildStyleBackgrounds(
    stylesRoot,
    schemeMap,
    stylesXml !== null && !stylesRoot,
  );
  // Before anything reads the body.
  const hidden = dropHiddenContent(body, styleBackgrounds);

  // --- metadata ---
  const coreText = (tag: string): string | null => corePropertyText(coreRoot, tag);
  // The document default first; with none, the language declared on most of
  // the text (predominantLanguage — 2026-10-06, PowerPoint's rule too).
  const defaultLanguage = stylesDefaultLang(stylesRoot) ?? coreText("language");
  let textLanguage: string | null = null;
  if (!defaultLanguage && body) {
    const tally = wordTextLanguageTally(body, stylesRoot);
    textLanguage = predominantLanguage(tally.chars, tally.total);
  }
  const language = defaultLanguage ?? textLanguage;
  const numFromApp = (tag: string): number | null => {
    if (!appRoot) return null;
    const node = firstChild(appRoot, tag);
    if (!node) return null;
    const n = Number(rawText(node).trim());
    return Number.isFinite(n) ? n : null;
  };

  const headings: DocxAnalysis["headings"] = [];
  const fakeHeadings: DocxAnalysis["fakeHeadings"] = [];
  const paragraphs = body ? descendants(body, "p") : [];
  // Paragraphs hosted inside DATA-shaped tables (two or more rows AND
  // columns — the only tables that have header cells) and inside text boxes
  // are still walked for real headings, but never judged as FAKE ones: a
  // bold 14-pt table header cell or callout box is not "text functioning as
  // a heading" (F2), and a text box's mc:Choice/mc:Fallback twins would
  // count the same line twice. A one-row or one-column table is a layout
  // container — a banner holding the document's title in 22-pt bold IS a
  // visual heading and stays in scope (2026-09-02).
  const hostedParagraphs = new Set<PONode>();
  if (body) {
    for (const tbl of descendants(body, "tbl")) {
      const rows = childrenOf(tbl).filter((c) => tagOf(c) === "tr");
      const cols = Math.max(
        0,
        ...rows.map((r) => childrenOf(r).filter((c) => tagOf(c) === "tc").length),
      );
      if (rows.length < 2 || cols < 2) continue;
      for (const hp of descendants(tbl, "p")) hostedParagraphs.add(hp);
    }
    for (const host of descendants(body, "txbxContent")) {
      for (const hp of descendants(host, "p")) hostedParagraphs.add(hp);
    }
  }

  // Bound the extract passes: a doc within the size cap but made of millions of
  // tiny elements would still burn CPU/heap across the ~10 tree walks below.
  if (paragraphs.length > DOCX.MAX_PARAGRAPHS) {
    throw new DocxParseError(
      `This document has too many paragraphs (${paragraphs.length.toLocaleString()}) to analyze.`,
    );
  }

  let emptyHeadingCount = 0;
  // Each heading paragraph's text, for the places below (2026-12-03).
  const headingOf = new Map<PONode, string>();
  const directOutlineLevel = (p: PONode): number | undefined => {
    const pPr = firstChild(p, "pPr");
    const outline = pPr ? firstChild(pPr, "outlineLvl") : undefined;
    const val = outline ? Number(attrOf(outline, "val")) : NaN;
    return Number.isInteger(val) && val >= 0 && val <= 5 ? val + 1 : undefined;
  };
  const bodyHalfPt = ordinaryTextHalfPt(paragraphs, headingStyles, styleInfo);
  const looksLikeHeading = (p: PONode): boolean =>
    isFakeHeading(p, headingStyles, styleInfo.structuralStyles, styleInfo, bodyHalfPt);
  for (const [index, p] of paragraphs.entries()) {
    const styleId = paragraphStyleId(p);
    const level = (styleId ? headingStyles.get(styleId) : undefined) ?? directOutlineLevel(p);
    if (level) {
      const text = textOf(p).trim();
      // An empty Heading-styled paragraph (spacing habit) is not a heading —
      // it would inflate the outline and could satisfy "starts at H1" with
      // nothing.
      //
      // GUARDED 2026-08-31, when this count began to carry a SCORED WCAG
      // 1.3.1 finding. textOf() collects w:t only, so a heading built from a
      // picture (an agency letterhead or banner) or from a symbol glyph has
      // no text and was being counted as "a heading style applied to a blank
      // line" — then accused of a Level A failure, with the fix telling the
      // author to delete a line that is not blank. The blank-PARAGRAPH
      // advisory further down this file already applied the drawing guard;
      // the deduction inherited none of that discipline.
      const carriesNonTextContent =
        descendants(p, "drawing").length > 0 ||
        descendants(p, "pict").length > 0 ||
        descendants(p, "sym").length > 0;
      // A heading whose content is a DESCRIBED picture — an agency masthead
      // or a banner — is a real heading: a screen reader announces the alt
      // text when it lands there, so the alt text IS the heading's text.
      // Counting it as no heading at all (2026-08-31) made a document of
      // picture headings report "No headings were found" and read as though
      // its outline began a level down. An UNdescribed picture heading is
      // left alone deliberately: it is silent to a screen reader, but the
      // alt-text category already owns that defect and must not be
      // double-counted here.
      const describedPictureHeading = (): string | null => {
        if (text || descendants(p, "drawing").length === 0) return null;
        for (const drawing of descendants(p, "drawing")) {
          for (const docPr of descendants(drawing, "docPr")) {
            const { altText, decorative } = drawingAltText(docPr);
            if (altText && !decorative) return altText.trim();
          }
        }
        return null;
      };
      const pictureHeadingText = describedPictureHeading();
      if (text || pictureHeadingText) headingOf.set(p, text || pictureHeadingText!);
      if (text) headings.push({ level, text });
      else if (pictureHeadingText) headings.push({ level, text: pictureHeadingText });
      else if (
        !carriesNonTextContent &&
        !paragraphsWithDeletions.has(p) &&
        !hidden.paragraphs.has(p)
      )
        emptyHeadingCount++;
    } else if (
      !hostedParagraphs.has(p) &&
      looksLikeHeading(p) &&
      !isListItemAmongItems(paragraphs, index, styleInfo, looksLikeHeading)
    ) {
      fakeHeadings.push({
        text: textOf(p).trim(),
        ...(headings.length === 0 ? { beforeFirstHeading: true } : {}),
      });
    }
  }

  const bgNode = docRoot ? firstChild(docRoot, "background") : undefined;
  const documentBg = bgNode ? normalizeHex(attrOf(bgNode, "color")) : null;

  // The heading every drawing, link, field and table sits under — walked in
  // document order with the paragraphs above. Heading text is already quoted
  // in reports (the outline); nothing else of the document is.
  const sections: SectionMap = new Map();
  {
    let current: string | undefined;
    const firstParagraphSection = new Map<PONode, string>();
    for (const p of paragraphs) {
      const h = headingOf.get(p);
      if (h) current = truncateSection(h);
      if (!current) continue;
      firstParagraphSection.set(p, current);
      for (const tag of ["drawing", "pict", "object", "hyperlink", "fldSimple"]) {
        for (const node of descendants(p, tag)) sections.set(node, current);
      }
      sections.set(p, current);
    }
    if (body) {
      for (const tbl of descendants(body, "tbl")) {
        const first = descendants(tbl, "p")[0];
        const section = first ? firstParagraphSection.get(first) : undefined;
        if (section) sections.set(tbl, section);
      }
    }
  }
  const images = body ? extractImages(body, sections) : [];
  const pagePictureCount = wordPagePictures(body, images.length);
  const typedTables = findTypedTables(
    body,
    (p) => {
      const styleId = paragraphStyleId(p);
      return (
        headingOf.has(p) ||
        hasDirectNumbering(p) ||
        (!!styleId && (styleInfo.numberedStyles.has(styleId) || styleInfo.tocStyles.has(styleId)))
      );
    },
    (p) => sections.get(p),
  );
  const links = body ? extractLinks(body, relMap, sections) : [];
  const contrast = extractContrast(body, documentBg, schemeMap, styleInfo, styleBackgrounds);

  // Auxiliary story parts — headers/footers (letterhead logos are the most
  // common image in agency documents), footnotes, and endnotes. Their
  // images, hyperlinks (each part has its OWN rels), and contrast runs were
  // previously invisible. Text-box content inside them is walked by the same
  // extractors.
  //
  // ONLY THE PARTS A SECTION USES (2026-11-12). Parts were picked by file
  // name, so the first-page and even-page headers Word keeps in the package
  // after "Different First Page" / "Different Odd & Even Pages" is switched
  // off — each holding its own copy of the letterhead logo — tripled one
  // undescribed image. A header or footer is on a page only when a section
  // references it AND its kind is switched on: the default kind always, the
  // first-page kind when that section sets w:titlePg, the even-page kind
  // when settings.xml sets w:evenAndOddHeaders. A section that names none of
  // a kind continues the previous section's. The same image in two in-use
  // parts is still counted once per part.
  const settingsRoot = rootElement(parseXml(await read(settingsPart.name)), "settings");
  const evenAndOdd = settingsRoot ? firstChild(settingsRoot, "evenAndOddHeaders") : undefined;
  const evenAndOddHeaders = !!evenAndOdd && onOffEnabled(evenAndOdd);
  // By the name the part is STORED under: forty spellings of one name in the
  // list of parts are one part, read once.
  const inUseParts = new Set<string>();
  const use = (name: string) => inUseParts.add(findPart(name)?.name ?? name);
  {
    const carried = new Map<string, string>(); // "headerReference:first" → part
    for (const sectPr of body ? descendants(body, "sectPr") : []) {
      for (const ref of childrenOf(sectPr)) {
        const refTag = tagOf(ref);
        if (refTag !== "headerReference" && refTag !== "footerReference") continue;
        const target = relMap.get(attrOf(ref, "id") ?? "");
        const kind = attrOf(ref, "type") ?? "default";
        carried.set(`${refTag}:${kind}`, target ? resolveRelTarget("word", target) : "");
      }
      const titlePgEl = firstChild(sectPr, "titlePg");
      const titlePg = !!titlePgEl && onOffEnabled(titlePgEl);
      for (const [key, part] of carried) {
        const kind = key.split(":")[1];
        if (
          kind === "default" ||
          (kind === "first" && titlePg) ||
          (kind === "even" && evenAndOddHeaders)
        ) {
          if (!part) throw unreadPart("a header or footer");
          use(part);
        }
      }
    }
  }
  for (const notes of ["word/footnotes.xml", "word/endnotes.xml"]) {
    if (findPart(notes)) use(notes);
  }
  // Notes stored under another name are still notes: Word follows the list.
  for (const rel of docRels) {
    if (/\/(footnotes|endnotes)$/.test(rel.type)) use(resolveRelTarget("word", rel.target));
  }
  const auxPartNames = [...inUseParts].sort();
  for (const partName of auxPartNames) {
    const partXml = await read(partName);
    const roots = parseMainXml(partXml, ["hdr", "ftr", "footnotes", "endnotes"]);
    const partRoot =
      rootElement(roots, "hdr") ??
      rootElement(roots, "ftr") ??
      rootElement(roots, "footnotes") ??
      rootElement(roots, "endnotes");
    // Skipped in silence until 2027-01-01: an undescribed logo in a header
    // that was cut short, or missing, turned 69/D into 100/A.
    if (!partRoot) throw unreadPart("a header, footer or note");
    if (pullsInAnotherFile(partRoot)) throw unreadPart("content from another file");
    dropTrackedDeletions(partRoot);
    if (hidden.found !== "all") dropHiddenContent(partRoot, styleBackgrounds);
    const partRelsXml = await read(partName.replace(/([^/]+)$/, "_rels/$1.rels"));
    if (relationshipsUnreadable(partRelsXml)) throw unreadPart("a header, footer or note");
    const partRels = parseRelationships(partRelsXml);
    const location = rootElement(roots, "hdr")
      ? "header"
      : rootElement(roots, "ftr")
        ? "footer"
        : "note";
    images.push(...extractImages(partRoot).map((img) => ({ ...img, location }) as const));
    links.push(...extractLinks(partRoot, partRels).map((l) => ({ ...l, location }) as const));
    const partContrast = extractContrast(
      partRoot,
      documentBg,
      schemeMap,
      styleInfo,
      styleBackgrounds,
    );
    contrast.checkedRuns += partContrast.checkedRuns;
    contrast.unresolvedRuns += partContrast.unresolvedRuns;
    contrast.failing.push(...partContrast.failing);
  }

  const partState = (
    xml: string | null,
    root: PONode | undefined,
  ): "ok" | "absent" | "unparseable" => (xml === null ? "absent" : root ? "ok" : "unparseable");

  // ------ v1.95.0 censuses ------
  // Run-level languages (Matterhorn-style 3.1.2 evidence, the PDF gate's
  // approach): distinct primary subtags on runs that differ from the doc
  // default. Word's autodetect scatters these; whether each is a real
  // foreign passage is exactly the judgment a machine cannot make.
  const docPrimary = (language ?? "").toLowerCase().split("-")[0];
  const runLangSet = new Set<string>();
  // Without a resolved document language there is no baseline to differ
  // from — generator files stamp en-US on runs routinely, and "passages
  // alongside the main language" would contradict the missing-language
  // finding on the same report.
  if (body && docPrimary) {
    for (const langNode of descendants(body, "lang")) {
      const val = (attrOf(langNode, "val") ?? "").trim();
      if (!val) continue;
      // Primary subtags are 2–3 ASCII letters (BCP 47) — anything else is a
      // forged/corrupt value and must not flow into report/reason strings.
      const primary = val.toLowerCase().split("-")[0];
      if (!/^[a-z]{2,3}$/.test(primary)) continue;
      if (primary !== docPrimary && runLangSet.size < 8) runLangSet.add(primary);
    }
  }

  // Declared-language plausibility inputs (2026-10-05) — see ooxml.ts.
  const languageSampler = new LanguageSampler();
  languageSampler.add(paragraphs);
  const declaredLanguageSet = new Set<string>();
  for (const root of [body, stylesRoot]) {
    if (!root) continue;
    for (const l of descendants(root, "lang"))
      addLanguagePrimary(declaredLanguageSet, attrOf(l, "val"));
  }
  const scripts = new ScriptCensus();
  for (const p of paragraphs) scripts.add(textOf(p));
  const otherScriptLanguageSet = new Set<string>();
  for (const root of [body, stylesRoot]) {
    if (!root) continue;
    for (const l of descendants(root, "lang")) {
      addLanguagePrimary(otherScriptLanguageSet, attrOf(l, "eastAsia"));
      addLanguagePrimary(otherScriptLanguageSet, attrOf(l, "bidi"));
    }
  }

  // Floating (anchored) drawings — reading position not guaranteed by flow.
  const floatingObjectCount = body ? descendants(body, "anchor").length : 0;

  // Forms: modern content controls + legacy form fields. Only sdts whose
  // properties declare an INTERACTIVE type count — Word wraps its automatic
  // TOC, cover pages, citations, and bibliographies in w:sdt too
  // (w:docPartObj etc.), and those must not read as form controls.
  const SDT_INTERACTIVE_TYPES = ["text", "comboBox", "dropDownList", "date", "checkbox", "picture"];
  let contentControlCount = 0;
  if (body) {
    for (const sdt of descendants(body, "sdt")) {
      const sdtPr = firstChild(sdt, "sdtPr");
      if (sdtPr && SDT_INTERACTIVE_TYPES.some((t) => firstChild(sdtPr, t))) contentControlCount++;
    }
  }
  let legacyFieldCount = 0;
  if (body) {
    // Word routinely splits one field's instruction across several
    // instrText runs (rsid/proofing boundaries), so match against the
    // CONCATENATED instruction text — the same reason extractLinks
    // accumulates across the fldChar state machine. Word-boundary anchors
    // keep two adjacent fields from fusing into a false token.
    const LEGACY_FIELD_RE = /\b(FORMTEXT|FORMCHECKBOX|FORMDROPDOWN)\b/g;
    const joined = descendants(body, "instrText")
      .map((it) => rawText(it))
      .join("");
    legacyFieldCount += (joined.match(LEGACY_FIELD_RE) ?? []).length;
    for (const fld of descendants(body, "fldSimple")) {
      legacyFieldCount += ((attrOf(fld, "instr") ?? "").match(LEGACY_FIELD_RE) ?? []).length;
    }
  }

  // Spacing-by-blank-paragraphs: runs of 3+ consecutive empty paragraphs in
  // the BODY FLOW only (a screen reader sits through each one). Paragraphs
  // inside table cells are a table construct — the empty-row census owns
  // those, and chaining across cell boundaries would double-report them
  // with the wrong fix advice.
  let emptyParagraphRunCount = 0;
  let consecutiveEmpty = 0;
  const bodyFlowParagraphs = body ? childrenOf(body).filter((c) => tagOf(c) === "p") : [];
  for (const p of bodyFlowParagraphs) {
    if (textOf(p).trim() === "" && descendants(p, "drawing").length === 0) {
      consecutiveEmpty++;
      if (consecutiveEmpty === 3) emptyParagraphRunCount++;
    } else {
      consecutiveEmpty = 0;
    }
  }
  const emptyTableRowCount = body ? countEmptyTableRows(body) : 0;

  return {
    metadata: {
      title: coreText("title"),
      creator: coreText("creator"),
      language,
      pageCount: numFromApp("Pages"),
      wordCount: numFromApp("Words"),
    },
    headings,
    fakeHeadings,
    emptyHeadingCount,
    images,
    tables: body ? extractTables(body, buildTableStyleDraws(stylesRoot), sections) : [],
    links,
    lists: extractLists(paragraphs, styleInfo),
    contrast,
    paragraphCount: paragraphs.length,
    runLanguages: [...runLangSet].sort(),
    ...(textLanguage ? { languageFromText: true } : {}),
    textSample: languageSampler.text(language),
    declaredLanguages: [...declaredLanguageSet].sort(),
    dominantScript: scripts.dominant(),
    otherScriptLanguages: [...otherScriptLanguageSet].sort(),
    floatingObjectCount,
    contentControlCount,
    legacyFieldCount,
    emptyParagraphRunCount,
    emptyTableRowCount,
    // BODY text only: a footer reading "Page 1" is not the document's
    // content and must not restore the "fully extractable" claim for a
    // document of scanned pages — as Excel's count is of cell values, not of
    // its page headers and footers.
    textCharCount: textOf(body).trim().length,
    ...(pagePictureCount > 0 ? { pagePictureCount } : {}),
    ...(typedTables.length > 0 ? { typedTables } : {}),
    ...(hidden.found !== "none" ? { hiddenContent: hidden.found } : {}),
    parse: {
      documentOk: !!body,
      stylesState: partState(stylesXml, stylesRoot),
      coreState: partState(coreXml, coreRoot),
    },
  };
}
