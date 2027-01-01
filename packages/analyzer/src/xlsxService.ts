/**
 * XLSX (OOXML / SpreadsheetML) accessibility extractor on the shared
 * services/ooxml.ts core; output XlsxAnalysis feeds scoreXlsx().
 *
 * v1 boundaries (see the Phase 3 plan): contrast reads xl/styles.xml cell
 * formats (labeled "cell style #N"), not resolved cell values; hyperlink text
 * is the `display` attribute or ""; theme/indexed colors are unresolved.
 *
 * Security/correctness hardening (fix-2, red/blue audit): worksheet `<c>`
 * cells are now parsed for three interlocking reasons — (1) the MAX_CELLS cap
 * is derived from the actually-parsed cells (any depth), never the
 * self-reported `<dimension ref>`, which is attacker-controlled; (2) contrast
 * is evaluated only for cellXfs styles applied to a non-empty cell, so
 * unused/template styles (openpyxl, PhpSpreadsheet routinely emit these)
 * can't produce a false WCAG 1.4.3 finding; (3) defined tables, drawing
 * PARTS (rels), drawing objects (within an already-read part), and
 * hyperlinks are ALL capped by pre-counting the source rels/elements and
 * checking the accumulated total BEFORE the read/append loops (so one
 * oversized part can't flood the arrays — or a sheet declaring many drawing/
 * table rels can't force a huge read+parse fan-out — before the check
 * fires), bounded across all sheets — mirroring pptxService's
 * countShapesAnyDepth / countTextElementsAnyDepth cap-before-walk pattern.
 */
import JSZip from "jszip";
import { XLSX, OOXML } from "#config";
import {
  type PONode,
  parseXml,
  parseMainXml,
  assertMainPart,
  resolveRelTarget,
  PartlyUnreadableError,
  listedPart,
  readListedPart,
  partFinder,
  relationshipsUnreadable,
  tagOf,
  childrenOf,
  attrOf,
  firstChild,
  descendants,
  rawText,
  textOf,
  rootElement,
  parseRelationshipEntries,
  corePropertyText,
  drawingAltText,
  CONTRAST_MIN_NORMAL,
  CONTRAST_MIN_LARGE,
  normalizeHex,
  contrastRatio,
  readCapped,
  assertZipEntryCountBeforeParse,
  assertEntryNamesAgree,
  assertZipWithinLimits,
  buildSchemeColorMap,
  applyExcelTint,
  EXCEL_THEME_INDEX_ORDER,
  EXCEL_INDEXED_PALETTE,
  onOffEnabled,
  xsdBoolean,
  dropHiddenObjects,
  TEXTLESS_SHAPE_NEEDS_ALT,
  hasPictureFill,
  drawsSomething,
  EMPTY_TEXT_BOX_NAME,
} from "./ooxml.js";

export interface XlsxMetadata {
  title: string | null;
  creator: string | null;
  sheetCount: number;
}

export interface XlsxAnalysis {
  metadata: XlsxMetadata;
  /** Whether docProps/core.xml (title) was present and readable (2026-10-05,
   *  the guard Word has had since 2026-09-01): "could not be read" must never
   *  score or gate as "no title". Optional so stored payloads stay valid. */
  parse?: { coreState: "ok" | "absent" | "unparseable" };
  sheets: Array<{
    name: string;
    hidden: boolean;
    defaultNamed: boolean;
    mergedRangeCount: number;
    usedRangeCellCount: number;
    /** Cells actually present in the sheet's part. `usedRangeCellCount` can
     *  be 1 for a sheet with nothing in it (Excel declares the range "A1");
     *  this is 0 then (emptyDocument.ts, 2026-12-04). */
    cellCount?: number;
    hasDefinedTable: boolean;
    /** Sheet carries a pivot-table relationship (pivots materialize as plain
     *  cells — "Insert → Table" advice is wrong for them). */
    hasPivot?: boolean;
    /** 1-based row/column of the first non-empty cell (v1.95.0) — data
     *  starting far from A1 makes screen-reader users wade through blanks. */
    firstDataRow?: number | null;
    firstDataCol?: number | null;
  }>;
  tables: Array<{
    sheetName: string;
    name: string;
    hasHeaderRow: boolean;
    /** Column span from the table's ref range; null when unparseable. */
    columnCount?: number | null;
    /** Header names that are still Excel's own defaults ("Column1" …) or
     *  blank — written when a range becomes a table without a header row
     *  (2026-10-06). Reported, never scored. Absent on older payloads. */
    defaultHeaderNames?: string[];
    /** Its cells, as Excel writes them ("A1:D20"), for "Where to fix it". */
    range?: string;
  }>;
  images: Array<{
    altText: string | null;
    decorative: boolean;
    titleOnly: boolean;
    /** Only a file name or placeholder word (WCAG F30) — see drawingAltText. */
    placeholderAlt?: string;
    /** A plain drawn shape with no text and no picture fill (2026-11-12) —
     *  see TEXTLESS_SHAPE_NEEDS_ALT in ooxml.ts. Absent on pictures. */
    drawnShape?: boolean;
    /** A drawn shape with no text that Excel names a text box (2026-12-07):
     *  an empty box left for people to type in. Counted exactly as any other
     *  drawn shape; only the words of the finding differ. */
    emptyTextBox?: boolean;
    /** Where it is (2026-12-03): the sheet, the cell its top-left corner is
     *  anchored at, and the name Excel shows in the Selection Pane. */
    sheet?: string;
    cell?: string;
    name?: string;
  }>;
  /**
   * text = the linked cell's visible text (shared/inline/cached string),
   * falling back to the legacy `display` attribute. resolved: false means
   * NEITHER existed (the ref cell is absent from sheetData and no display
   * was written) — such links must be excluded from link-quality judgment,
   * never counted as empty-text violations.
   */
  /** `sheet` and `cell`: where the link is (2026-12-03). */
  links: Array<{
    text: string;
    url: string | null;
    resolved: boolean;
    sheet?: string;
    cell?: string;
  }>;
  contrast: {
    checkedRuns: number;
    unresolvedRuns: number;
    failing: Array<{
      text: string;
      ratio: number;
      foreground: string;
      background: string;
      large: boolean;
      /** The cells that use the style, by sheet (2026-12-07): the first few
       *  cell addresses and how many there are in all. Never a cell's text. */
      places?: Array<{ sheet: string; cells: string[]; count: number }>;
    }>;
  };
  /** Non-empty cells (value/inline-string/formula) across VISIBLE sheets —
   *  evidence for the text-extractability claim. */
  totalCellsWithValue: number;
  /** Drawing text boxes (xdr:sp with text) across visible sheets — content
   *  the cell-based checks cannot see; disclosed, not silently passed. */
  textBoxCount: number;
  /** Legacy form controls / OLE controls on visible sheets (v1.95.0) —
   *  detected and disclosed; their accessibility is not machine-assessed. */
  formControlCount?: number;
  /** Names of VISIBLE worksheets/chartsheets whose part is missing or could
   *  not be parsed (2026-11-12). They were skipped without a word, so a
   *  workbook with an unread sheet could be graded as clean. Absent/empty =
   *  every visible sheet was read. */
  unparsedSheets?: string[];
  /** Hidden pictures, charts and groups on visible sheets, left out of every
   *  check (2026-12-21). Absent when there are none. */
  hiddenObjectCount?: number;
}

export class XlsxParseError extends Error {
  code = "XLSX_PARSE_FAILED";
  constructor(message: string) {
    super(message);
    this.name = "XlsxParseError";
  }
}

// Excel's default sheet names in the common install locales (plus the
// "Name (2)" copy suffix Excel appends on duplication) — an English-only
// "Sheet1" check silently passed Hoja1/Feuil1/Tabelle1 workbooks.
const DEFAULT_SHEET_NAME_RE =
  /^(sheet|hoja|feuil|tabelle|foglio|planilha|blad|ark|taul|arkusz|munkalap|list|лист) ?\d+( \(\d+\))?$/i;

/** "AA" → 27. Base-26 spreadsheet column letters. */
function colToNumber(letters: string): number {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

/** Column span of a range ref: "A1:C4" → 3, "A1" → 1, malformed → null. */
function columnSpanOfRef(ref: string | undefined): number | null {
  if (!ref) return null;
  const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(ref.trim().toUpperCase());
  if (!m) return null;
  if (!m[3]) return 1;
  return Math.abs(colToNumber(m[3]) - colToNumber(m[1])) + 1;
}

/** Non-empty cells — a value, inline string, or formula child. */
/** A cell or range reference as Excel writes it ("B7", "A1:D20"), or
 *  undefined when it is not one — the value goes into a report. */
function cellRange(ref: string | undefined): string | undefined {
  const t = (ref ?? "").trim().toUpperCase();
  return /^\$?[A-Z]{1,3}\$?\d{1,7}(:\$?[A-Z]{1,3}\$?\d{1,7})?$/.test(t)
    ? t.replace(/\$/g, "")
    : undefined;
}

/** The top-left cell of a drawing anchor (xdr:from col/row, 0-based). */
function anchorCell(anchor: PONode): string | undefined {
  const from = firstChild(anchor, "from");
  if (!from) return undefined;
  const num = (tag: string) => {
    const el = firstChild(from, tag);
    const n = el ? Number(rawText(el)) : NaN;
    return Number.isInteger(n) && n >= 0 && n < 20_000_000 ? n : null;
  };
  const [col, row] = [num("col"), num("row")];
  return col === null || row === null ? undefined : `${columnLetters(col + 1)}${row + 1}`;
}

function countValueCells(sheetRoot: PONode): number {
  let n = 0;
  for (const cell of descendants(sheetRoot, "c")) {
    if (firstChild(cell, "v") || firstChild(cell, "is") || firstChild(cell, "f")) n++;
  }
  return n;
}

/** 1-based row/col of the first (top-left-most) non-empty cell, from each
 *  cell's own `r` ref (v1.95.0). Null when the sheet has no value cells or
 *  no parsable refs. */
function columnLetters(n: number): string {
  let s = "";
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26))
    s = String.fromCharCode(65 + ((k - 1) % 26)) + s;
  return s;
}

/**
 * Every cell's reference ("B7"), whether or not it writes one. The r
 * attribute is OPTIONAL on both <row> and <c> (ECMA-376 §18.3.1.73, .4): a row
 * without one follows the previous row, a cell without one follows the
 * previous cell in its row, and one that states its own moves the position.
 * Reading only the attribute (until 2026-10-06) lost a link's text and the
 * first data cell in workbooks that leave it out.
 */
export function cellReferences(sheetRoot: PONode): Map<PONode, string> {
  const refs = new Map<PONode, string>();
  const sheetData = firstChild(sheetRoot, "sheetData");
  if (!sheetData) return refs;
  let row = 0;
  for (const rowEl of childrenOf(sheetData)) {
    if (tagOf(rowEl) !== "row") continue;
    const r = Number(attrOf(rowEl, "r"));
    row = Number.isInteger(r) && r > 0 ? r : row + 1;
    let col = 0;
    for (const cell of childrenOf(rowEl)) {
      if (tagOf(cell) !== "c") continue;
      const m = /^([A-Z]+)(\d+)$/.exec((attrOf(cell, "r") ?? "").trim().toUpperCase());
      if (m) {
        col = colToNumber(m[1]!);
        refs.set(cell, `${m[1]}${m[2]}`);
      } else {
        col++;
        refs.set(cell, `${columnLetters(col)}${row}`);
      }
    }
  }
  return refs;
}

function firstDataCell(
  sheetRoot: PONode,
  refs: Map<PONode, string>,
): { row: number | null; col: number | null } {
  let minRow: number | null = null;
  let minCol: number | null = null;
  for (const cell of descendants(sheetRoot, "c")) {
    if (!(firstChild(cell, "v") || firstChild(cell, "is") || firstChild(cell, "f"))) continue;
    const ref = refs.get(cell) ?? attrOf(cell, "r");
    const m = ref ? /^([A-Z]+)(\d+)$/.exec(ref.toUpperCase()) : null;
    if (!m) continue;
    const col = colToNumber(m[1]);
    const row = Number(m[2]);
    if (minRow === null || row < minRow) minRow = row;
    if (minCol === null || col < minCol) minCol = col;
  }
  return { row: minRow, col: minCol };
}

/** Cells in a dimension ref: "A1:D20" → 80, "A1" → 1, malformed → 0. */
export function cellCountOfRef(ref: string | undefined): number {
  if (!ref) return 0;
  const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(ref.trim().toUpperCase());
  if (!m) return 0;
  if (!m[3]) return 1;
  const cols = Math.abs(colToNumber(m[3]) - colToNumber(m[1])) + 1;
  const rows = Math.abs(Number(m[4]) - Number(m[2])) + 1;
  return cols * rows;
}

/** Value-child tags that make a `<c>` cell non-empty: `<v>` (value), `<is>`
 *  (inline string), or `<f>` (formula). A bare `<c s="N"/>` with none of
 *  these is empty. */
const CELL_VALUE_CHILD_TAGS = new Set(["v", "is", "f"]);
function cellHasValue(c: PONode): boolean {
  return childrenOf(c).some((ch) => CELL_VALUE_CHILD_TAGS.has(tagOf(ch) ?? ""));
}

/**
 * Any-depth count of `<c>` cell elements under a worksheet root. This is what
 * the MAX_CELLS cap is checked against — NOT the self-reported `<dimension
 * ref>`, which is attacker-controlled: a hostile `<dimension ref="A1:A1"/>`
 * over a multi-megabyte `<sheetData>` would otherwise bypass the cap entirely
 * while the content walks (drawings, hyperlinks, tables) still process every
 * real cell's siblings. Any-depth (not a fixed sheetData>row>c assumption) so
 * unusual nesting can't hide volume from the cap either. Exported for direct
 * unit testing (mirrors pptx's countShapesAnyDepth / countTextElementsAnyDepth).
 */
export function countCellsAnyDepth(sheetRoot: PONode): number {
  return descendants(sheetRoot, "c").length;
}

/**
 * Collect the set of cellXfs indices (`<c s="N">`) applied to a NON-EMPTY
 * cell (see cellHasValue). collectStylesContrast below restricts itself to
 * this set — a style no visible cell uses can't produce a false WCAG 1.4.3
 * finding. A cell with no explicit `s` attribute uses style index 0 (Excel's
 * default "Normal" style).
 */
function collectAppliedCellStyles(
  sheetRoot: PONode,
  applied: Set<number>,
  notShown: Set<PONode>,
): void {
  for (const c of descendants(sheetRoot, "c")) {
    if (!cellHasValue(c) || notShown.has(c)) continue;
    const s = attrOf(c, "s");
    applied.add(s !== undefined ? Number(s) : 0);
  }
}

/**
 * The cells of a sheet that are in a hidden row or a hidden column (owner
 * decision, 2026-12-07). Contrast is about text a person can see: such a cell
 * is not displayed, and Excel's own cell movement steps over it, so its
 * colours are judged by nobody. A hidden SHEET has always been left out for
 * the same reason. A real budget form blanked its unused years with white
 * text on a white fill; hiding those columns is the ordinary fix, and until
 * now it did not clear the finding.
 *
 * Hidden means the hidden mark (which a filter and a collapsed outline also
 * write), or no size at all: a column of width 0, a row of height 0. A
 * narrow column is still shown. Used for contrast only — a hidden cell is
 * still content everywhere else.
 */
export function cellsNotShown(sheetRoot: PONode, refs: Map<PONode, string>): Set<PONode> {
  const known = NOT_SHOWN.get(sheetRoot);
  if (known) return known;
  const out = new Set<PONode>();
  NOT_SHOWN.set(sheetRoot, out);
  const sheetData = firstChild(sheetRoot, "sheetData");
  if (!sheetData) return out;
  const zero = (v: string | undefined) => v !== undefined && v.trim() !== "" && Number(v) === 0;
  // One slot a column, filled in a single pass however many <col> entries a
  // file writes and however they overlap: the work is the number of entries
  // plus the number of cells, never one multiplied by the other (a file can
  // write as many <col> entries as it likes).
  const edges = new Int32Array(MAX_COLUMNS + 2);
  let anyHiddenCol = false;
  for (const cols of childrenOf(sheetRoot)) {
    if (tagOf(cols) !== "cols") continue;
    for (const col of childrenOf(cols)) {
      if (tagOf(col) !== "col") continue;
      if (xsdBoolean(attrOf(col, "hidden")) !== true && !zero(attrOf(col, "width"))) continue;
      const [min, max] = [Number(attrOf(col, "min")), Number(attrOf(col, "max"))];
      if (!Number.isInteger(min) || !Number.isInteger(max)) continue;
      if (min < 1 || max < min || min > MAX_COLUMNS) continue;
      edges[min]!++;
      edges[Math.min(max, MAX_COLUMNS) + 1]!--;
      anyHiddenCol = true;
    }
  }
  const hiddenCol = new Uint8Array(MAX_COLUMNS + 1);
  if (anyHiddenCol) {
    for (let n = 1, open = 0; n <= MAX_COLUMNS; n++) {
      open += edges[n]!;
      if (open > 0) hiddenCol[n] = 1;
    }
  }
  for (const rowEl of childrenOf(sheetData)) {
    if (tagOf(rowEl) !== "row") continue;
    const rowHidden = xsdBoolean(attrOf(rowEl, "hidden")) === true || zero(attrOf(rowEl, "ht"));
    if (!rowHidden && !anyHiddenCol) continue;
    for (const cell of childrenOf(rowEl)) {
      if (tagOf(cell) !== "c") continue;
      if (rowHidden) {
        out.add(cell);
        continue;
      }
      const m = /^([A-Z]+)\d+$/.exec(refs.get(cell) ?? "");
      if (!m) continue;
      const n = colToNumber(m[1]!);
      if (n <= MAX_COLUMNS && hiddenCol[n] === 1) out.add(cell);
    }
  }
  return out;
}

/** Excel's last column, XFD. */
const MAX_COLUMNS = 16384;
/** A sheet's hidden cells are worked out once, however often they are asked for. */
const NOT_SHOWN = new WeakMap<PONode, Set<PONode>>();

export async function analyzeXlsx(buffer: Buffer): Promise<XlsxAnalysis> {
  let zip: JSZip;
  // Before JSZip allocates an object per entry (review 2026-11-18).
  const listedNames = assertZipEntryCountBeforeParse(
    buffer,
    OOXML.MAX_ZIP_ENTRIES,
    (m) => new XlsxParseError(m),
  );
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new XlsxParseError("The file is not a readable ZIP/XLSX package.");
  }

  // Aggregate zip-package limits (entry count + total declared uncompressed
  // size) — checked once, right after loadAsync, before any part is read.
  // See OOXML in #config for rationale; this closes the gap XLSX.
  // MAX_UNCOMPRESSED_BYTES leaves open (it only bounds any ONE part, not the
  // sum across every part a legal .xlsx can contain).
  assertZipWithinLimits(
    zip,
    {
      maxEntries: OOXML.MAX_ZIP_ENTRIES,
      maxTotalUncompressedBytes: OOXML.MAX_TOTAL_UNCOMPRESSED_BYTES,
    },
    (m) => new XlsxParseError(m),
  );

  assertEntryNamesAgree(listedNames, zip);
  const findPart = partFinder(zip);
  const read = (p: string): Promise<string | null> => {
    const f = findPart(p);
    return f
      ? readCapped(f, XLSX.MAX_UNCOMPRESSED_BYTES, p, (m) => new XlsxParseError(m))
      : Promise.resolve(null);
  };
  assertMainPart(await read("_rels/.rels"), "xl/workbook.xml");

  const workbookXml = await read("xl/workbook.xml");
  if (workbookXml === null) {
    throw new XlsxParseError("xl/workbook.xml is missing — the package is not an Excel workbook.");
  }
  const workbookRoot = rootElement(parseXml(workbookXml), "workbook");
  const coreXml = await read("docProps/core.xml");
  const coreRoot = rootElement(parseXml(coreXml), "coreProperties");
  const coreState: "ok" | "absent" | "unparseable" =
    coreXml === null ? "absent" : coreRoot ? "ok" : "unparseable";
  const workbookRelsXml = await read("xl/_rels/workbook.xml.rels");
  if (relationshipsUnreadable(workbookRelsXml)) throw unreadWorkbookPart("the list of its parts");
  const workbookRels = parseRelationshipEntries(workbookRelsXml);
  const listed = (kind: string, usual: string, rootTag: string, what: string) =>
    readListedPart(listedPart(workbookRels, kind, "xl", usual), rootTag, read, () =>
      unreadWorkbookPart(what),
    );

  const sheetEls = workbookRoot ? descendants(workbookRoot, "sheet") : [];
  if (sheetEls.length > XLSX.MAX_SHEETS) {
    throw new XlsxParseError(
      `This workbook has too many sheets (${sheetEls.length.toLocaleString()}) to analyze.`,
    );
  }

  const analysis: XlsxAnalysis = {
    parse: { coreState },
    metadata: {
      title: corePropertyText(coreRoot, "title"),
      creator: corePropertyText(coreRoot, "creator"),
      sheetCount: sheetEls.length,
    },
    sheets: [],
    tables: [],
    images: [],
    links: [],
    contrast: { checkedRuns: 0, unresolvedRuns: 0, failing: [] },
    totalCellsWithValue: 0,
    textBoxCount: 0,
    formControlCount: 0,
  };

  // Shared strings, indexed by <si> position. textOf concatenates every t
  // descendant, so plain <si><t> and rich-text <si><r><t>…</r> both resolve.
  // Needed to read hyperlink text from cells (real Excel writes no `display`
  // attribute — the visible link text IS the cell's string). Size is bounded
  // by the per-part uncompressed read cap.
  const { root: sstRoot } = await listed("sharedStrings", "sharedStrings.xml", "sst", "its text");
  const sharedItems = sstRoot ? childrenOf(sstRoot).filter((n) => tagOf(n) === "si") : [];
  const sharedStrings: string[] = sharedItems.map((si) => textOf(si));
  const sharedInks = sharedItems.map((si) => coloredRunFonts(si));

  let totalCells = 0;
  const appliedStyleIndices = new Set<number>();
  // Styles applied on a sheet with a background picture (Page Layout →
  // Background): a no-fill cell there shows the picture, not the white grid,
  // so its contrast cannot be judged (2026-10-05).
  const pictureSheetStyleIndices = new Set<number>();
  // Where each applied style's cells sit (2026-11-12): inside a defined table
  // that names a table style — which paints header rows and bands behind
  // cells with no fill of their own — or on the open grid. See
  // collectSheetContent.
  const tablePlacement: TablePlacement = {
    inStyledTable: new Set(),
    onGrid: new Set(),
    cells: new Map(),
    inks: new Map(),
    sharedInks,
    ruled: new Map(),
    ruledGroups: 0,
    ruleComparisons: 0,
    nextRuleId: 0,
  };
  // Cross-sheet accumulators for the defined-table, drawing-REL, drawing-
  // object, and hyperlink caps (FIX C, + D1 pre-merge re-audit). Kept local
  // (not on XlsxAnalysis) so the analysis OUTPUT shape is unchanged for
  // valid workbooks — mirrors pptx's local textElementCount.
  const contentCounts = {
    tables: 0,
    drawingRels: 0,
    drawingObjects: 0,
    hyperlinks: 0,
    // RB3-3 [pre-merge re-audit]: cumulative UNCOMPRESSED bytes actually
    // read from drawing + defined-table parts (all sheets combined). See
    // readAuxPart / XLSX.MAX_AUX_PART_BYTES.
    auxPartBytes: 0,
  };
  for (const sheetEl of sheetEls) {
    const name = attrOf(sheetEl, "name") ?? "";
    const state = attrOf(sheetEl, "state");
    const rid = attrOf(sheetEl, "id"); // r:id — removeNSPrefix strips the prefix
    const rel = workbookRels.find((r) => r.id === rid);
    const sheetPath = rel ? resolveRelTarget("xl", rel.target) : null;
    const sheetXml = sheetPath ? await read(sheetPath) : null;
    // parseMainXml: a sheet cut short is unparseable, not a shorter sheet.
    const parsed = parseMainXml(sheetXml, ["worksheet", "chartsheet"]);
    // Chartsheets (<chartsheet> root, xl/chartsheets/…) hold their chart in a
    // drawing rel like worksheets do — previously their root failed the
    // "worksheet" match and the whole sheet (chart alt text included)
    // silently vanished from the audit.
    const sheetRoot = rootElement(parsed, "worksheet") ?? rootElement(parsed, "chartsheet");
    const hidden = state === "hidden" || state === "veryHidden";
    // A visible worksheet or chartsheet that could not be read is recorded,
    // never skipped silently (2026-11-12). Other sheet kinds (Excel 4 macro
    // sheets, dialog sheets) have their own roots and are not audited.
    if (!hidden && !sheetRoot && (!rel || /\/(worksheet|chartsheet)$/.test(rel.type))) {
      (analysis.unparsedSheets ??= []).push(name);
    }

    // usedRangeCellCount: the LARGER of the self-declared <dimension ref>
    // and the actually-parsed cell count — streaming writers omit or stub
    // the dimension, which silently renormalized the format's highest-weight
    // category away. Never drives the MAX_CELLS security cap.
    const dimension = sheetRoot ? descendants(sheetRoot, "dimension")[0] : undefined;
    const declaredCellCount = cellCountOfRef(dimension ? attrOf(dimension, "ref") : undefined);

    const realCellCount = sheetRoot ? countCellsAnyDepth(sheetRoot) : 0;
    const usedRangeCellCount = Math.max(declaredCellCount, realCellCount);
    totalCells += realCellCount;
    if (totalCells > XLSX.MAX_CELLS) {
      throw new XlsxParseError(
        `This workbook has too many cells (${totalCells.toLocaleString()}+) to analyze.`,
      );
    }

    const merged = sheetRoot ? descendants(sheetRoot, "mergeCell").length : 0;

    // Rels path derived from the part's OWN directory (dir/_rels/name.rels),
    // so chartsheets and non-standard worksheet part names resolve too.
    const sheetRelsPath = sheetPath ? sheetPath.replace(/([^/]+)$/, "_rels/$1.rels") : null;
    const sheetRelsXml = sheetRelsPath ? await read(sheetRelsPath) : null;
    if (!hidden && relationshipsUnreadable(sheetRelsXml))
      throw unreadPart(name, "the list of its parts");
    const sheetRels = parseRelationshipEntries(sheetRelsXml);

    // Hidden sheets are not presented to any reader (≈ display:none for AT):
    // their lookup tables, reference images, and styles must not drive
    // findings or confirmed verdict claims. Skip content collection wholesale
    // and disclose the exclusion via the sheet record.
    let firstData: { row: number | null; col: number | null } = { row: null, col: null };
    if (!hidden && sheetRoot) {
      const refs = cellReferences(sheetRoot);
      const notShown = cellsNotShown(sheetRoot, refs);
      collectAppliedCellStyles(sheetRoot, appliedStyleIndices, notShown);
      if (firstChild(sheetRoot, "picture")) {
        collectAppliedCellStyles(sheetRoot, pictureSheetStyleIndices, notShown);
      }
      analysis.totalCellsWithValue += countValueCells(sheetRoot);
      firstData = firstDataCell(sheetRoot, refs);
      // Legacy form controls / OLE controls (v1.95.0): presence only.
      analysis.formControlCount =
        (analysis.formControlCount ?? 0) +
        descendants(sheetRoot, "control").length +
        descendants(sheetRoot, "oleObject").length;
      const sheetDir = sheetPath ? sheetPath.replace(/\/[^/]+$/, "") : "xl/worksheets";
      await collectSheetContent(
        analysis,
        name,
        sheetRoot,
        sheetRels,
        read,
        contentCounts,
        sharedStrings,
        sheetDir,
        refs,
        tablePlacement,
      );
    }

    analysis.sheets.push({
      name,
      hidden,
      defaultNamed: DEFAULT_SHEET_NAME_RE.test(name),
      mergedRangeCount: merged,
      usedRangeCellCount,
      cellCount: realCellCount,
      hasDefinedTable: sheetRels.some((r) => /\/table$/.test(r.type)),
      hasPivot: sheetRels.some((r) => /\/pivotTable$/.test(r.type)),
      firstDataRow: firstData.row,
      firstDataCol: firstData.col,
    });
  }

  // A VISIBLE SHEET THAT COULD NOT BE READ means no grade (owner's decision,
  // 2027-01-01). From 2026-11-12 only a workbook with no readable sheet was
  // refused; one of several was marked "incomplete" beside a grade that could
  // still be 100/A. scoring/xlsx.ts keeps its guard for an older analysis.
  const unreadCount = analysis.unparsedSheets?.length ?? 0;
  if (unreadCount > 0 && unreadCount === analysis.sheets.filter((sh) => !sh.hidden).length) {
    throw new XlsxParseError(
      "None of this workbook's visible sheets could be read — the sheet parts are missing, damaged, incomplete, or not valid XML.",
    );
  }
  if (unreadCount > 0) {
    const names = analysis.unparsedSheets!.slice(0, 3).map((n) => `"${shownSheetName(n)}"`);
    const more = unreadCount > 3 ? ` and ${unreadCount - 3} more` : "";
    throw new PartlyUnreadableError(
      `The sheet${unreadCount > 1 ? "s" : ""} ${names.join(", ")}${more} could not be read, so this workbook was not graded. Open it in Excel and save it again.`,
    );
  }

  // v1.95.0: the theme part powers theme= color resolution; the legacy
  // indexed palette (with any workbook override) powers indexed=.
  const schemeMap = buildSchemeColorMap(
    (await listed("theme", "theme/theme1.xml", "theme", "its theme")).root,
  );

  await collectStylesContrast(
    analysis,
    read,
    (await listed("styles", "styles.xml", "styleSheet", "its styles")).root,
    appliedStyleIndices,
    pictureSheetStyleIndices,
    schemeMap,
    tablePlacement,
  );
  return analysis;
}

/**
 * RB3-3 [pre-merge re-audit]: read an auxiliary (drawing/defined-table) part
 * through the SAME per-part cap `read` already enforces
 * (XLSX.MAX_UNCOMPRESSED_BYTES), plus a NEW cumulative budget across every
 * such part read in this workbook (XLSX.MAX_AUX_PART_BYTES). Checked
 * immediately after each read — before the (potentially expensive) parseXml
 * call on that part — so a workbook whose drawing/table parts collectively
 * exceed the budget is rejected as early as possible. Closes the gap
 * MAX_DRAWING_RELS/MAX_TABLES leave open on their own: a HANDFUL of
 * near-max-size, object-/row-sparse parts each pass the per-part cap and
 * never approach the rel-COUNT cap, yet still cost real wall-clock time to
 * read+parse (see the XLSX.MAX_AUX_PART_BYTES config comment).
 */
async function readAuxPart(
  partPath: string,
  read: (p: string) => Promise<string | null>,
  counts: { auxPartBytes: number },
): Promise<string | null> {
  const xml = await read(partPath);
  if (xml !== null) {
    counts.auxPartBytes += Buffer.byteLength(xml, "utf-8");
    if (counts.auxPartBytes > XLSX.MAX_AUX_PART_BYTES) {
      throw new XlsxParseError(
        `This workbook's drawing/table parts are too large (over ${Math.round(
          XLSX.MAX_AUX_PART_BYTES / (1024 * 1024),
        )} MB combined) to analyze.`,
      );
    }
  }
  return xml;
}

function unreadWorkbookPart(what: string): PartlyUnreadableError {
  return new PartlyUnreadableError(
    `Part of this workbook could not be read (${what}), so it was not graded. Open it in Excel and save it again.`,
  );
}

/** A sheet's name is the author's text, and a message reaches logs and terminals. */
function shownSheetName(name: string): string {
  return [...name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, " ")].slice(0, 60).join("");
}

/** A part a sheet uses could not be read, so there is no grade to give. */
function unreadPart(sheetName: string, what: string): PartlyUnreadableError {
  return new PartlyUnreadableError(
    `Part of the sheet "${shownSheetName(sheetName)}" could not be read (${what}), so this workbook was not graded. Open it in Excel and save it again.`,
  );
}

async function collectSheetContent(
  analysis: XlsxAnalysis,
  sheetName: string,
  sheetRoot: PONode | undefined,
  sheetRels: Array<{ id: string; target: string; type: string }>,
  read: (p: string) => Promise<string | null>,
  counts: {
    tables: number;
    drawingRels: number;
    drawingObjects: number;
    hyperlinks: number;
    auxPartBytes: number;
  },
  sharedStrings: string[],
  sheetDir: string,
  refs: Map<PONode, string>,
  tablePlacement: TablePlacement,
): Promise<void> {
  // Defined tables (the gate's only table signal): headerRowCount attribute
  // ABSENT means 1 (header on, Excel's default); explicit "0" means off.
  // FIX C (pre-count, cap-before-walk): each /table rel triggers a table-PART
  // read + parse — a fan-out READ amplifier, bounded only by the 30 MB
  // rels-part cap (~300k rels/sheet) × MAX_SHEETS. Count the rels and check the
  // accumulated cap BEFORE any part is read or pushed, so a malicious workbook
  // can't force a huge table-part read fan-out (or grow analysis.tables
  // unbounded). `counts` accumulates across sheets.
  const idsOnSheet = (tag: string): Set<string | undefined> =>
    new Set((sheetRoot ? descendants(sheetRoot, tag) : []).map((el) => attrOf(el, "id")));
  const tableRels = sheetRels.filter((r) => /\/table$/.test(r.type));
  counts.tables += tableRels.length;
  if (counts.tables > XLSX.MAX_TABLES) {
    throw new XlsxParseError(
      `This workbook has too many defined tables (${counts.tables.toLocaleString()}+) to analyze.`,
    );
  }
  const styledTableRanges: Array<NonNullable<ReturnType<typeof rangeOfRef>>> = [];
  let styledTableAnywhere = false;
  for (const rel of tableRels) {
    const tableXml = await readAuxPart(resolveRelTarget(sheetDir, rel.target), read, counts);
    const tableRoot = rootElement(parseMainXml(tableXml, ["table"]), "table");
    if (!tableRoot) {
      // Listed for the sheet and not placed on it: a leftover nobody sees.
      if (tableXml === null && !idsOnSheet("tablePart").has(rel.id)) continue;
      throw unreadPart(sheetName, "a table");
    }
    const columnsEl = firstChild(tableRoot, "tableColumns");
    const headerNames = columnsEl
      ? childrenOf(columnsEl)
          .filter((c) => tagOf(c) === "tableColumn")
          .map((c) => (attrOf(c, "name") ?? "").trim())
      : [];
    analysis.tables.push({
      sheetName,
      name: attrOf(tableRoot, "displayName") ?? attrOf(tableRoot, "name") ?? "",
      hasHeaderRow: attrOf(tableRoot, "headerRowCount") !== "0",
      columnCount: columnSpanOfRef(attrOf(tableRoot, "ref")),
      ...defaultNamesOf(headerNames),
      ...(cellRange(attrOf(tableRoot, "ref"))
        ? { range: cellRange(attrOf(tableRoot, "ref"))! }
        : {}),
    });
    // A TABLE STYLE PAINTS BEHIND NO-FILL CELLS (2026-11-12). A no-fill cell
    // was always judged against the white grid — but inside a defined table
    // whose tableStyleInfo names a style, the style shades the header row,
    // the bands, or everything (the Dark styles), and those fills live in
    // Excel's built-in definitions, not in this file. White header text in a
    // dark-styled table is the format's canonical accessible pattern and was
    // a confirmed 1:1 failure. Such cells are unresolved — Word's rule for
    // the cells of a styled table. A table with no style name paints
    // nothing, so the white grid still applies; a cell's OWN solid fill
    // always wins over the style and is still judged.
    const styleInfo = firstChild(tableRoot, "tableStyleInfo");
    const styleName = styleInfo ? (attrOf(styleInfo, "name") ?? "").trim() : "";
    if (styleName) {
      const range = rangeOfRef(attrOf(tableRoot, "ref"));
      // A styled table whose range cannot be read could be anywhere.
      if (range) styledTableRanges.push(range);
      else styledTableAnywhere = true;
    }
  }
  // One pass over the sheet's cells, however many styled tables it has (past
  // a small number of them, every cell is treated as possibly inside one —
  // unknown, never a failure — rather than testing each cell against each).
  if (sheetRoot) {
    const everywhere = styledTableAnywhere || styledTableRanges.length > 64;
    const none = !everywhere && styledTableRanges.length === 0;
    // Where a style's cells are, for contrast: only the cells that are shown.
    const notShown = cellsNotShown(sheetRoot, refs);
    const ruledRanges = ruledRangesOf(sheetRoot, tablePlacement);
    // The ranges that reach the row being read: cells come row by row.
    let ruledRow = -1;
    let onRow: RuledRange[] = [];
    const rulesOver = (cell: PONode): RuledRange[] | "everywhere" => {
      if (ruledRanges === "everywhere" || ruledRanges.length === 0) return ruledRanges;
      const at = rangeOfRef(refs.get(cell) ?? attrOf(cell, "r"));
      if (!at) return "everywhere";
      const work = tablePlacement.ruleComparisons;
      if (work > MAX_RULE_COMPARISONS) return "everywhere";
      tablePlacement.ruleComparisons +=
        1 + (at.row1 !== ruledRow ? ruledRanges.length : 0) + onRow.length;
      if (at.row1 !== ruledRow) {
        ruledRow = at.row1;
        onRow = ruledRanges.filter((r) => at.row1 >= r.range.row1 && at.row1 <= r.range.row2);
      }
      return onRow.filter((r) => at.col1 >= r.range.col1 && at.col1 <= r.range.col2);
    };
    for (const cell of descendants(sheetRoot, "c")) {
      if (!cellHasValue(cell) || notShown.has(cell)) continue;
      const st = attrOf(cell, "s");
      const styleIndex = st !== undefined ? Number(st) : 0;
      const inks = inksOfCell(cell, tablePlacement.sharedInks);
      const ruled = ruledCellsFor(tablePlacement, styleIndex, rulesOver(cell));
      if (ruled) {
        const ref = refs.get(cell) ?? attrOf(cell, "r");
        const at = everywhere || none ? null : rangeOfRef(ref);
        const inside =
          !none &&
          (everywhere ||
            !at ||
            styledTableRanges.some(
              (r) =>
                at.col1 >= r.col1 && at.col1 <= r.col2 && at.row1 >= r.row1 && at.row1 <= r.row2,
            ));
        notePlace(ruled.cells, "", sheetName, ref, inside);
        noteInksIn(ruled.inks, inks, sheetName, ref, inside);
        continue;
      }
      if (none) {
        noteInks(
          tablePlacement.inks,
          styleIndex,
          inks,
          sheetName,
          refs.get(cell) ?? attrOf(cell, "r"),
          false,
        );
        tablePlacement.onGrid.add(styleIndex);
        notePlace(
          tablePlacement.cells,
          styleIndex,
          sheetName,
          refs.get(cell) ?? attrOf(cell, "r"),
          false,
        );
        continue;
      }
      const at = everywhere ? null : rangeOfRef(refs.get(cell) ?? attrOf(cell, "r"));
      const inside =
        everywhere ||
        !at ||
        styledTableRanges.some(
          (r) => at.col1 >= r.col1 && at.col1 <= r.col2 && at.row1 >= r.row1 && at.row1 <= r.row2,
        );
      (inside ? tablePlacement.inStyledTable : tablePlacement.onGrid).add(styleIndex);
      const ref = refs.get(cell) ?? attrOf(cell, "r");
      noteInks(tablePlacement.inks, styleIndex, inks, sheetName, ref, inside);
      notePlace(tablePlacement.cells, styleIndex, sheetName, ref, inside);
    }
  }

  // Drawings: each direct child of wsDr is an anchor (oneCellAnchor,
  // twoCellAnchor, or absoluteAnchor); an anchor may hold several drawable
  // objects when shapes are grouped (xdr:grpSp). Collect every picture and
  // chart frame so grouped/second objects are never silently dropped.
  //
  // D1 (pre-merge re-audit, pre-count cap-before-walk): each /drawing rel
  // triggers a drawing-PART read + parse (await read → parseXml) — a
  // fan-out READ amplifier, bounded only by the 30 MB rels-part cap (~300k
  // rels/sheet) × MAX_SHEETS — exactly the same bug class as FIX C's table
  // rels above, but this loop was missed by that fix: previously the loop
  // read+parsed EVERY matching rel's target before the MAX_DRAWING_OBJECTS
  // check (further below) could ever fire on that part's content, so a
  // sheet declaring many drawing rels pointing at large-but-object-sparse
  // parts forced unbounded read+parse work. Count the rels and check the
  // accumulated cap BEFORE any part in this loop is read. `counts`
  // accumulates across sheets, mirroring counts.tables above.
  const drawingRels = sheetRels.filter((r) => /\/drawing$/.test(r.type));
  counts.drawingRels += drawingRels.length;
  if (counts.drawingRels > XLSX.MAX_DRAWING_RELS) {
    throw new XlsxParseError(
      `This workbook has too many drawing parts (${counts.drawingRels.toLocaleString()}+) to analyze.`,
    );
  }
  // The sheet says it has a drawing and nothing names it.
  if (sheetRoot && firstChild(sheetRoot, "drawing") && drawingRels.length === 0) {
    throw unreadPart(sheetName, "its pictures and charts");
  }
  for (const rel of drawingRels) {
    const drawingXml = await readAuxPart(resolveRelTarget(sheetDir, rel.target), read, counts);
    const drawingRoot = rootElement(parseMainXml(drawingXml, ["wsDr"]), "wsDr");
    // Skipped in silence until 2027-01-01: an undescribed picture whose drawing
    // part was missing or cut short turned 69/D into 100/A.
    if (!drawingRoot && drawingXml === null && !idsOnSheet("drawing").has(rel.id)) continue;
    if (!drawingRoot) throw unreadPart(sheetName, "its pictures and charts");
    // Drawing text boxes hold real narrative content (dataset descriptions,
    // legal notes) invisible to every cell-based check — counted so the
    // text-extractability claim can be honest about what it did not read.
    for (const sp of descendants(drawingRoot, "sp")) {
      if (textOf(sp).trim().length > 0) analysis.textBoxCount++;
    }
    // FIX C (pre-count, cap-before-walk): count every would-be-added drawing
    // object on the WHOLE part and check the accumulated cap BEFORE the
    // anchor/push loop appends anything — mirroring the MAX_CELLS pre-count and
    // pptx's countShapesAnyDepth-before-collectSlideContent. A post-append
    // check leaves a single-part burst window: one malicious 30 MB drawing part
    // could push millions of entries into analysis.images before firing.
    // Counting on drawingRoot (any depth) slightly over-counts vs the
    // cNvPr-gated push below — fine for a security cap, over-counting only
    // rejects sooner. `counts` accumulates across parts AND sheets.
    counts.drawingObjects +=
      descendants(drawingRoot, "pic").length +
      descendants(drawingRoot, "graphicFrame").length +
      descendants(drawingRoot, "sp").length +
      descendants(drawingRoot, "cxnSp").length;
    if (counts.drawingObjects > XLSX.MAX_DRAWING_OBJECTS) {
      throw new XlsxParseError(
        `This workbook has too many drawing objects (${counts.drawingObjects.toLocaleString()}+) to analyze.`,
      );
    }
    // The one drawn-shape rule (ooxml.ts, 2026-11-12), as PowerPoint applies
    // it: a group's own alt text or decorative mark covers its members —
    // Excel ignored group alt text and counted every member alone — and a
    // shape with no text is an image when it is filled with a picture, or
    // plain under TEXTLESS_SHAPE_NEEDS_ALT. A shape with text is a text box.
    // Each object's place: the sheet, the anchor's top-left cell, its name.
    const placed = <T extends object>(img: T, cNvPr: PONode | undefined, cell?: string): T => {
      const raw = (cNvPr ? (attrOf(cNvPr, "name") ?? "") : "").replace(/\s+/g, " ").trim();
      const name = raw ? [...raw].slice(0, 60).join("") : undefined;
      return { ...img, sheet: sheetName, ...(cell ? { cell } : {}), ...(name ? { name } : {}) };
    };
    const walkDrawing = (node: PONode, cell?: string): void => {
      for (const obj of childrenOf(node)) {
        const tag = tagOf(obj);
        if (tag === "pic" || tag === "graphicFrame") {
          const cNvPr = descendants(obj, "cNvPr")[0];
          if (cNvPr) analysis.images.push(placed(drawingAltText(cNvPr), cNvPr, cell));
        } else if (tag === "grpSp") {
          const nv = firstChild(obj, "nvGrpSpPr");
          const groupPr = nv ? firstChild(nv, "cNvPr") : undefined;
          const own = groupPr ? drawingAltText(groupPr) : null;
          if (own && (own.altText || own.decorative)) {
            // …unless every member is a text box: a group of text boxes is
            // text, in every format — nothing to count.
            if (!groupIsOnlyText(obj)) analysis.images.push(placed(own, groupPr, cell));
          } else walkDrawing(obj, cell);
        } else if (tag === "sp") {
          const nv = firstChild(obj, "nvSpPr");
          const cNvPr = nv ? firstChild(nv, "cNvPr") : undefined;
          const cNvSpPr = nv ? firstChild(nv, "cNvSpPr") : undefined;
          if (!cNvPr) continue;
          // Not drawn at all: a hidden object (the stand-in Excel writes for
          // a form control) or an empty text box.
          if (xsdBoolean(attrOf(cNvPr, "hidden")) === true) continue;
          if (textOf(obj).trim().length > 0) continue;
          // An empty text box that draws nothing — no fill, no outline — is
          // not there for anyone. One that draws something looks exactly
          // like a rectangle, and is what a form uses for a box to type in:
          // it is counted like the rectangle (owner decision, 2026-12-07).
          // Until then a marked box was never counted, so of two forms that
          // look alike one graded F and the other D.
          const marked = !!cNvSpPr && xsdBoolean(attrOf(cNvSpPr, "txBox")) === true;
          if (marked && !drawsSomething(obj)) continue;
          const plain = !hasPictureFill(firstChild(obj, "spPr"));
          if (plain && !TEXTLESS_SHAPE_NEEDS_ALT) continue;
          // AN EMPTY BOX LEFT TO TYPE IN (2026-12-07). A budget form put an
          // empty text box under each "… Narrative:" label for applicants to
          // fill in. Its shape carried no txBox mark, so it was counted (as it
          // still is) and described as "a rectangle, line, arrow", with the
          // advice to mark it decorative: the wrong fix for the one place a
          // person is asked to write. The only sign left in the file is the
          // name Excel gives a text box. It changes the words, not the count.
          const box = plain && (marked || EMPTY_TEXT_BOX_NAME.test(attrOf(cNvPr, "name") ?? ""));
          analysis.images.push(
            placed(
              {
                ...drawingAltText(cNvPr),
                ...(plain ? { drawnShape: true } : {}),
                ...(box ? { emptyTextBox: true } : {}),
              },
              cNvPr,
              cell,
            ),
          );
        } else if (tag === "cxnSp") {
          // A connector or line is a drawn shape like any other.
          const nv = firstChild(obj, "nvCxnSpPr");
          const cNvPr = nv ? firstChild(nv, "cNvPr") : undefined;
          if (!cNvPr || !TEXTLESS_SHAPE_NEEDS_ALT) continue;
          if (xsdBoolean(attrOf(cNvPr, "hidden")) === true) continue;
          analysis.images.push(placed({ ...drawingAltText(cNvPr), drawnShape: true }, cNvPr, cell));
        } else {
          walkDrawing(obj, anchorCell(obj) ?? cell); // anchors
        }
      }
    };
    // Hidden objects are left out, as hidden shapes always were (2026-12-21).
    // Those shapes include the stand-ins Excel writes for form controls, which
    // are nothing an author hid, so only the rest are reported as left out.
    const standIns = descendants(drawingRoot, "sp").filter((sp) => {
      const nv = firstChild(sp, "nvSpPr");
      const cNvPr = nv ? firstChild(nv, "cNvPr") : undefined;
      return !!cNvPr && xsdBoolean(attrOf(cNvPr, "hidden")) === true;
    }).length;
    const hiddenHere = dropHiddenObjects(drawingRoot) - standIns;
    if (hiddenHere > 0) analysis.hiddenObjectCount = (analysis.hiddenObjectCount ?? 0) + hiddenHere;
    walkDrawing(drawingRoot);
  }

  // Hyperlinks. Real Excel writes <hyperlink ref="B16" r:id="…"/> with NO
  // display attribute — the visible link text is the referenced CELL's text.
  // Resolve it (shared string, inline string, or cached value); fall back to
  // the legacy display attribute; and when neither exists mark the link
  // unresolved so link-quality scoring excludes it instead of calling a
  // perfectly good link "(empty)".
  if (sheetRoot) {
    const linkEls = descendants(sheetRoot, "hyperlink");
    // FIX C (pre-count, cap-before-walk): same guarantee for hyperlinks —
    // count the source <hyperlink> elements and check the accumulated cap
    // BEFORE the push loop, closing the same single-part burst window.
    // `counts` accumulates across sheets.
    counts.hyperlinks += linkEls.length;
    if (counts.hyperlinks > XLSX.MAX_HYPERLINKS) {
      throw new XlsxParseError(
        `This workbook has too many hyperlinks (${counts.hyperlinks.toLocaleString()}+) to analyze.`,
      );
    }
    // A ref may be a range ("A1:A3") — the text lives in its first cell.
    const firstCellOfRef = (link: PONode): string =>
      (attrOf(link, "ref") ?? "").split(":")[0].trim();
    const wantedRefs = new Set(linkEls.map(firstCellOfRef).filter((r) => r !== ""));
    const cellTextByRef = new Map<string, string>();
    if (wantedRefs.size > 0) {
      for (const cell of descendants(sheetRoot, "c")) {
        const ref = refs.get(cell) ?? attrOf(cell, "r");
        if (!ref || !wantedRefs.has(ref)) continue;
        const type = attrOf(cell, "t");
        let text: string;
        if (type === "s") {
          const vNode = firstChild(cell, "v");
          const idx = vNode ? Number(rawText(vNode)) : NaN;
          text =
            Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length
              ? sharedStrings[idx]
              : "";
        } else if (type === "inlineStr") {
          text = textOf(cell);
        } else {
          const vNode = firstChild(cell, "v");
          text = vNode ? rawText(vNode) : "";
        }
        cellTextByRef.set(ref, text.trim());
      }
    }
    const relMap = new Map(sheetRels.map((r) => [r.id, r.target]));
    for (const link of linkEls) {
      const rid = attrOf(link, "id");
      const cellText = cellTextByRef.get(firstCellOfRef(link));
      const display = attrOf(link, "display");
      const text = (cellText ? cellText : (display ?? cellText ?? "")).trim();
      const cell = cellRange(firstCellOfRef(link));
      analysis.links.push({
        text,
        url: rid && relMap.has(rid) ? relMap.get(rid)! : null,
        resolved: cellText !== undefined || display !== undefined,
        sheet: sheetName,
        ...(cell ? { cell } : {}),
      });
    }
  }
}

/** Whether every member of an xdr:grpSp (nested groups included) is a shape
 *  that carries text. A picture, frame, connector or textless shape makes it
 *  a drawing; an empty group is not text either. */
function groupIsOnlyText(group: PONode): boolean {
  let members = 0;
  const allText = (g: PONode): boolean => {
    for (const member of childrenOf(g)) {
      const tag = tagOf(member);
      if (tag === "grpSp") {
        if (!allText(member)) return false;
      } else if (tag === "sp") {
        members++;
        if (textOf(member).trim().length === 0) return false;
      } else if (tag === "pic" || tag === "graphicFrame" || tag === "cxnSp") {
        return false;
      }
    }
    return true;
  };
  return allText(group) && members > 0;
}

/** How many cell addresses are kept for one style on one sheet. */
const MAX_STYLE_CELLS_PER_SHEET = 12;
/** How many sheets are kept for one style. */
const MAX_STYLE_SHEETS = 64;

interface StyleCells {
  sheet: string;
  /** Cells on the open grid: the first few addresses, and the count. */
  grid: string[];
  gridCount: number;
  /** Cells inside a styled table, kept apart: a no-fill style is not judged
   *  there. */
  inside: string[];
  insideCount: number;
}

/** Record that a cell with a value uses a style. Addresses only. */
function notePlace<K>(
  cells: Map<K, StyleCells[]>,
  key: K,
  sheet: string,
  ref: string | undefined,
  inside: boolean,
): void {
  const address = ref && /^[A-Z]{1,3}\d{1,7}$/.test(ref) ? ref : undefined;
  let sheets = cells.get(key);
  if (!sheets) cells.set(key, (sheets = []));
  let entry = sheets.find((e) => e.sheet === sheet);
  if (!entry) {
    if (sheets.length >= MAX_STYLE_SHEETS) return;
    sheets.push((entry = { sheet, grid: [], gridCount: 0, inside: [], insideCount: 0 }));
  }
  if (inside) {
    entry.insideCount++;
    if (address && entry.inside.length < MAX_STYLE_CELLS_PER_SHEET) entry.inside.push(address);
  } else {
    entry.gridCount++;
    if (address && entry.grid.length < MAX_STYLE_CELLS_PER_SHEET) entry.grid.push(address);
  }
}

/**
 * CONDITIONAL FORMATTING (2026-12-23). A rule can repaint a cell when a
 * condition is met: white header text on a dark blue that a rule supplies was
 * judged against the white grid, 1:1, and cost the workbook its grade. Which
 * rules apply on screen needs Excel's formulas, which this tool does not run,
 * so a cell under a rule that COULD make failing text readable is left
 * unresolved. A cell no rule could rescue still fails.
 */
interface CellRule {
  /** The look the rule applies: a `dxf` inline (Excel 2010 extension), or its
   *  number in styles.xml. */
  dxf: PONode | number;
}
/** Rules that paint a color worked out from the values (color scales, data
 *  bars), or that this reader cannot place: the cell's look is unknown. */
const ANY_LOOK = "any" as const;
type RuleSet = CellRule[] | typeof ANY_LOOK;

/** A style's cells under one set of rules, kept apart until its colors are
 *  known. */
interface RuledCells {
  rules: RuleSet;
  cells: Map<string, StyleCells[]>;
  inks: Map<string, { font: PONode; cells: Map<string, StyleCells[]> }>;
}

/** Ranges with rules read on one sheet; more, and any cell may be under one. */
const MAX_RULED_RANGES = 1000;
/** Rules read for one range, and for one cell; more, and its look is unknown. */
const MAX_RULES_TOGETHER = 64;
/** Range-against-cell comparisons for one workbook. A file can pair a thousand
 *  ranges with a million cells; past this, any cell may be under a rule. */
const MAX_RULE_COMPARISONS = 40_000_000;
/** Different (style, rule set) pairs kept for one workbook. */
const MAX_RULED_GROUPS = 5000;

interface RuledRange {
  range: NonNullable<ReturnType<typeof rangeOfRef>>;
  rules: RuleSet;
  id: number;
}

/** A sheet's conditional-format ranges, or "everywhere". */
function ruledRangesOf(sheetRoot: PONode, placement: TablePlacement): RuledRange[] | "everywhere" {
  const out: RuledRange[] = [];
  for (const block of descendants(sheetRoot, "conditionalFormatting")) {
    const rules: CellRule[] = [];
    let any = false;
    for (const rule of childrenOf(block)) {
      if (tagOf(rule) !== "cfRule") continue;
      const type = attrOf(rule, "type");
      // An icon is drawn beside the text and changes no color.
      if (type === "iconSet") continue;
      if (type === "colorScale" || type === "dataBar") {
        any = true;
        continue;
      }
      const inline = firstChild(rule, "dxf");
      const id = attrOf(rule, "dxfId");
      if (inline) rules.push({ dxf: inline });
      else if (id !== undefined && /^\d+$/.test(id)) rules.push({ dxf: Number(id) });
    }
    if (rules.length > MAX_RULES_TOGETHER) any = true;
    if (!any && rules.length === 0) continue;
    // The range is an attribute, or an element in the 2010 extension.
    const own = attrOf(block, "sqref");
    const refs =
      own ??
      childrenOf(block)
        .filter((c) => tagOf(c) === "sqref")
        .map(rawText)
        .join(" ");
    const id = placement.nextRuleId++;
    for (const ref of refs.split(/\s+/)) {
      if (!ref) continue;
      const range = rangeOfRef(ref) ?? wholeLinesOf(ref);
      if (!range || out.length >= MAX_RULED_RANGES) return "everywhere";
      out.push({ range, rules: any ? ANY_LOOK : rules, id });
    }
  }
  return out;
}

/** "A:C" and "2:5": whole columns and whole rows. */
function wholeLinesOf(ref: string): ReturnType<typeof rangeOfRef> {
  const cols = /^\$?([A-Z]{1,3}):\$?([A-Z]{1,3})$/.exec(ref.toUpperCase());
  if (cols) return rangeOfRef(`${cols[1]}1:${cols[2]}1048576`);
  const rows = /^\$?(\d{1,7}):\$?(\d{1,7})$/.exec(ref);
  return rows ? rangeOfRef(`A${rows[1]}:XFD${rows[2]}`) : null;
}

/** The style's group for a cell under these rules, or null under none. */
function ruledCellsFor(
  placement: TablePlacement,
  styleIndex: number,
  over: RuledRange[] | "everywhere",
): RuledCells | null {
  if (over !== "everywhere" && over.length === 0) return null;
  let groups = placement.ruled.get(styleIndex);
  if (!groups) placement.ruled.set(styleIndex, (groups = new Map()));
  const unknown = over === "everywhere" || over.some((r) => r.rules === ANY_LOOK);
  let key = unknown ? ANY_LOOK : [...new Set(over.map((r) => r.id))].join(",");
  let group = groups.get(key);
  if (!group && placement.ruledGroups >= MAX_RULED_GROUPS) {
    key = ANY_LOOK;
    group = groups.get(key);
  }
  if (!group) {
    placement.ruledGroups++;
    let rules: RuleSet = ANY_LOOK;
    if (key !== ANY_LOOK && over !== "everywhere") {
      rules = over.flatMap((r) => (r.rules === ANY_LOOK ? [] : r.rules));
      if (rules.length > MAX_RULES_TOGETHER) rules = ANY_LOOK;
    }
    groups.set(key, (group = { rules, cells: new Map(), inks: new Map() }));
  }
  return group;
}

/** Add one set of places to another, sheet by sheet. */
function mergePlaces(into: Map<string, StyleCells[]>, from: StyleCells[] | undefined): void {
  if (!from) return;
  let sheets = into.get("");
  if (!sheets) into.set("", (sheets = []));
  mergeInto(sheets, from);
}
function mergeInto(sheets: StyleCells[], from: StyleCells[]): void {
  for (const f of from) {
    const same = sheets.find((e) => e.sheet === f.sheet);
    if (!same) {
      if (sheets.length < MAX_STYLE_SHEETS) {
        sheets.push({ ...f, grid: [...f.grid], inside: [...f.inside] });
      }
      continue;
    }
    same.gridCount += f.gridCount;
    same.insideCount += f.insideCount;
    same.grid = [...same.grid, ...f.grid].slice(0, MAX_STYLE_CELLS_PER_SHEET);
    same.inside = [...same.inside, ...f.inside].slice(0, MAX_STYLE_CELLS_PER_SHEET);
  }
}

/** cellXfs indices by where their non-empty cells sit on visible sheets: in
 *  the range of a defined table that names a table style, or on the open
 *  grid. A style can be in both. */
interface TablePlacement {
  /** Each applied style's cells, by sheet (2026-12-07). */
  cells: Map<number, StyleCells[]>;
  inStyledTable: Set<number>;
  onGrid: Set<number>;
  /** Words colored by themselves inside a cell (2026-12-23), by cell style and
   *  then by the run's font, with the cells they are in. */
  inks: Map<number, Map<string, { font: PONode; cells: Map<string, StyleCells[]> }>>;
  /** The colored run fonts of each shared string, by its index. */
  sharedInks: PONode[][];
  /** Cells under conditional formatting, by style and then by rule set. They
   *  are in none of the sets above until collectStylesContrast has judged
   *  them. */
  ruled: Map<number, Map<string, RuledCells>>;
  ruledGroups: number;
  ruleComparisons: number;
  nextRuleId: number;
}

/** Different run fonts kept for one cell style. */
const MAX_INKS_PER_STYLE = 64;

/** The fonts of the runs in a rich-text string that set a color of their own
 *  and hold visible text. `<si>` and `<is>` have the same content; the runs of
 *  a phonetic guide (`rPh`) are not `r` and are left out. */
function coloredRunFonts(item: PONode): PONode[] {
  const fonts: PONode[] = [];
  for (const run of childrenOf(item)) {
    if (tagOf(run) !== "r") continue;
    const font = firstChild(run, "rPr");
    if (font && firstChild(font, "color") && textOf(run).trim() !== "") fonts.push(font);
  }
  return fonts;
}

function inksOfCell(cell: PONode, sharedInks: PONode[][]): PONode[] {
  const type = attrOf(cell, "t");
  if (type === "inlineStr") {
    const is = firstChild(cell, "is");
    return is ? coloredRunFonts(is) : [];
  }
  if (type !== "s") return [];
  const v = firstChild(cell, "v");
  return (v && sharedInks[Number(rawText(v))]) || [];
}

/** What decides a run's contrast: its color, size and weight. */
function inkKey(font: PONode): string {
  return ["color", "sz", "b"]
    .map((tag) => {
      const el = firstChild(font, tag);
      if (!el) return "";
      return ["rgb", "theme", "tint", "indexed", "auto", "val"]
        .map((name) => attrOf(el, name) ?? "")
        .join(",");
    })
    .join("|");
}

function noteInks(
  inks: Map<number, Map<string, { font: PONode; cells: Map<string, StyleCells[]> }>>,
  styleIndex: number,
  fonts: PONode[],
  sheet: string,
  ref: string | undefined,
  inside: boolean,
): void {
  if (fonts.length === 0) return;
  let byKey = inks.get(styleIndex);
  if (!byKey) inks.set(styleIndex, (byKey = new Map()));
  noteInksIn(byKey, fonts, sheet, ref, inside);
}

function noteInksIn(
  byKey: Map<string, { font: PONode; cells: Map<string, StyleCells[]> }>,
  fonts: PONode[],
  sheet: string,
  ref: string | undefined,
  inside: boolean,
): void {
  const seen = new Set<string>();
  for (const font of fonts) {
    const key = inkKey(font);
    if (seen.has(key)) continue; // one cell, one place, however many runs
    seen.add(key);
    let ink = byKey.get(key);
    if (!ink) {
      if (byKey.size >= MAX_INKS_PER_STYLE) continue;
      byKey.set(key, (ink = { font, cells: new Map() }));
    }
    notePlace(ink.cells, "", sheet, ref, inside);
  }
}

/**
 * Sort one style's cells that are under conditional formatting: `unknown` says
 * whether the style's text (or, given a font, the words colored by themselves)
 * fails as it stands but could be repainted readable. Those stay out; the rest
 * are put with the style's other cells. True when any stayed out.
 */
function settleRuledCells(
  placement: TablePlacement,
  styleIndex: number,
  unknown: (rules: RuleSet, ink?: PONode) => boolean,
): boolean {
  let left = false;
  for (const group of placement.ruled.get(styleIndex)?.values() ?? []) {
    for (const [key, ink] of group.inks) {
      if (unknown(group.rules, ink.font)) {
        left = true;
        continue;
      }
      let byKey = placement.inks.get(styleIndex);
      if (!byKey) placement.inks.set(styleIndex, (byKey = new Map()));
      let known = byKey.get(key);
      if (!known) byKey.set(key, (known = { font: ink.font, cells: new Map() }));
      mergePlaces(known.cells, ink.cells.get(""));
    }
    if (unknown(group.rules)) {
      left = true;
      continue;
    }
    const places = group.cells.get("") ?? [];
    let own = placement.cells.get(styleIndex);
    if (!own) placement.cells.set(styleIndex, (own = []));
    mergeInto(own, places);
    if (places.some((p) => p.gridCount > 0)) placement.onGrid.add(styleIndex);
    if (places.some((p) => p.insideCount > 0)) placement.inStyledTable.add(styleIndex);
  }
  placement.ruled.delete(styleIndex);
  return left;
}

/** A cell or range ref as 1-based bounds: "B2:D9" → cols 2–4, rows 2–9;
 *  "B2" → that one cell; malformed → null. */
function rangeOfRef(
  ref: string | undefined,
): { col1: number; row1: number; col2: number; row2: number } | null {
  const m = /^\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec((ref ?? "").trim().toUpperCase());
  if (!m) return null;
  const c1 = colToNumber(m[1]!);
  const r1 = Number(m[2]);
  const c2 = m[3] ? colToNumber(m[3]) : c1;
  const r2 = m[4] ? Number(m[4]) : r1;
  return {
    col1: Math.min(c1, c2),
    row1: Math.min(r1, r2),
    col2: Math.max(c1, c2),
    row2: Math.max(r1, r2),
  };
}

/** The header names that are still Excel's own defaults ("Column1" …) or
 *  blank, as an optional field — absent when every header is a real name. */
function defaultNamesOf(names: string[]): { defaultHeaderNames?: string[] } {
  const defaults = names
    .filter((n) => n === "" || /^Column\d+$/.test(n))
    .slice(0, 12)
    .map((n) => n || "(blank)");
  return defaults.length > 0 ? { defaultHeaderNames: defaults } : {};
}

/** ARGB "FFRRGGBB" or plain "RRGGBB" → normalized 6-hex, else null. */
function argbToHex(v: string | undefined): string | null {
  if (!v) return null;
  if (/^[0-9a-fA-F]{8}$/.test(v)) return normalizeHex(v.slice(2));
  return normalizeHex(v);
}

async function collectStylesContrast(
  analysis: XlsxAnalysis,
  read: (p: string) => Promise<string | null>,
  stylesRoot: PONode | undefined,
  appliedStyleIndices: Set<number>,
  pictureSheetStyleIndices: Set<number>,
  schemeMap: Map<string, string>,
  tablePlacement: TablePlacement,
): Promise<void> {
  if (!stylesRoot) return;
  const fontsEl = descendants(stylesRoot, "fonts")[0];
  const fillsEl = descendants(stylesRoot, "fills")[0];
  const xfsEl = descendants(stylesRoot, "cellXfs")[0];
  if (!fontsEl || !fillsEl || !xfsEl) return;
  const fonts = childrenOf(fontsEl).filter((c) => tagOf(c) === "font");
  const fills = childrenOf(fillsEl).filter((c) => tagOf(c) === "fill");
  const xfs = childrenOf(xfsEl).filter((c) => tagOf(c) === "xf");

  // v1.95.0: the workbook may OVERRIDE the legacy indexed palette via
  // styles.xml <colors><indexedColors><rgbColor rgb="…"/>…, in index order.
  const indexedOverride: string[] = [];
  const colorsEl = descendants(stylesRoot, "colors")[0];
  const indexedColorsEl = colorsEl ? descendants(colorsEl, "indexedColors")[0] : undefined;
  if (indexedColorsEl) {
    for (const rc of childrenOf(indexedColorsEl)) {
      if (tagOf(rc) !== "rgbColor") continue;
      // Cap: no legitimate palette exceeds the 66 spec slots by much; a
      // forged million-entry override must not balloon this array. Indices
      // past the cap simply resolve as unresolved (honest).
      if (indexedOverride.length >= 256) break;
      indexedOverride.push(attrOf(rc, "rgb") ?? "");
    }
  }

  // Resolve one SpreadsheetML <color …/> element: rgb= (literal ARGB), then
  // theme= (+ tint), then indexed= (override palette, else the spec default).
  // Null = genuinely unresolvable (auto colors, missing slots).
  const resolveColorEl = (colorEl: PONode | undefined): string | null => {
    if (!colorEl) return null;
    const rgb = argbToHex(attrOf(colorEl, "rgb"));
    if (rgb) return rgb;
    const themeAttr = attrOf(colorEl, "theme");
    if (themeAttr !== undefined) {
      // Digits only: Number("") is 0, so a malformed empty attribute would
      // otherwise resolve to slot 0 (white in the stock theme) and could
      // fabricate a white-on-white contrast failure. Malformed → unresolved.
      const idx = /^\d+$/.test(themeAttr.trim()) ? Number(themeAttr.trim()) : NaN;
      const slot = Number.isInteger(idx) ? EXCEL_THEME_INDEX_ORDER[idx] : undefined;
      const base = slot ? schemeMap.get(slot) : undefined;
      if (base) {
        const tint = Number(attrOf(colorEl, "tint") ?? "0");
        return applyExcelTint(base, Number.isFinite(tint) ? tint : 0);
      }
      return null;
    }
    const indexedAttr = attrOf(colorEl, "indexed");
    if (indexedAttr !== undefined) {
      const idx = /^\d+$/.test(indexedAttr.trim()) ? Number(indexedAttr.trim()) : NaN;
      if (!Number.isInteger(idx) || idx < 0) return null;
      // An override palette replaces the table positionally: an entry that
      // EXISTS but cannot be read (missing/short/junk rgb) is unresolved —
      // never silently swapped for the spec default the workbook overrode.
      if (idx < indexedOverride.length) return argbToHex(indexedOverride[idx]);
      return normalizeHex(EXCEL_INDEXED_PALETTE[idx] ?? undefined);
    }
    return null;
  };

  const dxfsEl = firstChild(stylesRoot, "dxfs");
  const dxfs = dxfsEl ? childrenOf(dxfsEl).filter((c) => tagOf(c) === "dxf") : [];
  // The colors a set of rules can bring. `null` in a list: a color this reader
  // cannot name (a pattern, a gradient, "automatic").
  const looksOf = (rules: CellRule[]): { inks: (string | null)[]; fills: (string | null)[] } => {
    const inks = new Set<string | null>();
    const fills = new Set<string | null>();
    for (const rule of rules) {
      const dxf = typeof rule.dxf === "number" ? dxfs[rule.dxf] : rule.dxf;
      if (!dxf) continue;
      const font = firstChild(dxf, "font");
      const color = font && firstChild(font, "color");
      if (color) inks.add(resolveColorEl(color));
      const fill = firstChild(dxf, "fill");
      if (!fill) continue;
      const pattern = firstChild(fill, "patternFill");
      const type = pattern ? attrOf(pattern, "patternType") : undefined;
      // In a rule's look the color of a solid fill is bgColor, not fgColor as
      // in a cell's own fill; a rule with no pattern named is solid.
      const bgEl = pattern && firstChild(pattern, "bgColor");
      fills.add(bgEl && (type === undefined || type === "solid") ? resolveColorEl(bgEl) : null);
    }
    return { inks: [...inks], fills: [...fills] };
  };
  // The lightest and the darkest color of each list decide what is possible, so
  // a set of rules is boiled down to those once. `null`: some color is unknown.
  const extremes = new Map<CellRule[], { inks: string[]; fills: string[] } | null>();
  const ends = (colors: string[]): string[] => {
    const byLight = colors
      .map((c) => ({ c, light: contrastRatio(c, "000000") }))
      .sort((a, b) => a.light - b.light);
    return byLight.length > 2
      ? [byLight[0]!.c, byLight[byLight.length - 1]!.c]
      : byLight.map((e) => e.c);
  };
  /** Could these rules make failing text readable? */
  const couldRescue = (rules: RuleSet, ink: string, behind: string, large: boolean): boolean => {
    if (rules === ANY_LOOK) return true;
    let known = extremes.get(rules);
    if (known === undefined) {
      const { inks, fills } = looksOf(rules);
      known =
        inks.includes(null) || fills.includes(null)
          ? null
          : { inks: ends(inks as string[]), fills: ends(fills as string[]) };
      extremes.set(rules, known);
    }
    if (known === null) return true;
    const min = large ? CONTRAST_MIN_LARGE : CONTRAST_MIN_NORMAL;
    // Two rules can apply to one cell, one giving the text its color and the
    // other the fill, so every pair is possible.
    const { inks, fills } = known;
    return [ink, ...inks].some((i) => [behind, ...fills].some((b) => contrastRatio(i, b) >= min));
  };

  xfs.forEach((xf, idx) => {
    // FIX B: a style no NON-EMPTY cell applies produces no contrast signal at
    // all (not checked, not unresolved, not failing). openpyxl and
    // PhpSpreadsheet routinely emit unused/template cellXfs; evaluating every
    // <xf> unconditionally turned those into false WCAG 1.4.3 failures — even
    // an entirely empty <sheetData/> could "fail" contrast.
    if (!appliedStyleIndices.has(idx)) return;
    const font = fonts[Number(attrOf(xf, "fontId"))];
    const fill = fills[Number(attrOf(xf, "fillId"))];
    if (!font || !fill) return;
    const pattern = firstChild(fill, "patternFill");
    const patternType = pattern ? attrOf(pattern, "patternType") : undefined;
    const fgColorEl = pattern ? firstChild(pattern, "fgColor") : undefined;
    // NO fill — patternType="none" (Excel's fill 0), or a bare <patternFill/>
    // with neither a type nor a color — shows the white grid, the same
    // default page Word checks unshaded text against (2026-10-05). Until
    // then a no-fill cell was unresolved, so light-grey text typed straight
    // onto the grid was never caught in a workbook. A sheet background
    // picture replaces the white, so those styles stay unresolved.
    //
    // Nor is a no-fill cell inside a STYLED TABLE on the white grid
    // (2026-11-12): see collectSheetContent. A style applied only there is
    // unresolved; one that is also applied on the open grid is judged there,
    // against white, and its table cells are counted as the unresolved rest.
    const noFill =
      childrenOf(fill).length === 0 ||
      (!!pattern &&
        (patternType === "none" ||
          (patternType === undefined && !fgColorEl && !firstChild(pattern, "bgColor"))));
    const fontSize = (f: PONode): number => {
      const el = firstChild(f, "sz");
      return el ? Number(attrOf(el, "val")) : NaN;
    };
    const isLarge = (f: PONode, fallbackSize = NaN): boolean => {
      const own = fontSize(f);
      const sz = Number.isFinite(own) ? own : fallbackSize;
      // By value: <b val="0"/> is bold switched OFF (2026-10-06).
      const bNode = firstChild(f, "b");
      const bold = !!bNode && onOffEnabled(bNode);
      return (Number.isFinite(sz) && sz >= 18) || (bold && Number.isFinite(sz) && sz >= 14);
    };
    // Cells under conditional formatting first: those a rule could make
    // readable are left out here, and the rest join the style's other cells.
    const fgEarly = resolveColorEl(firstChild(font, "color"));
    const ruledLeft = settleRuledCells(tablePlacement, idx, (rules, inkFont) => {
      const own = patternType === "solid" ? resolveColorEl(fgColorEl) : noFill ? "FFFFFF" : null;
      const ink = inkFont ? resolveColorEl(firstChild(inkFont, "color")) : fgEarly;
      if (!own || !ink) return false;
      const large = inkFont ? isLarge(inkFont, fontSize(font)) : isLarge(font);
      const min = large ? CONTRAST_MIN_LARGE : CONTRAST_MIN_NORMAL;
      return contrastRatio(ink, own) < min && couldRescue(rules, ink, own, large);
    });
    if (ruledLeft) analysis.contrast.unresolvedRuns++;
    const inStyledTable = tablePlacement.inStyledTable.has(idx);
    const onlyInStyledTable = inStyledTable && !tablePlacement.onGrid.has(idx);
    const bg =
      patternType === "solid"
        ? fgColorEl
          ? resolveColorEl(fgColorEl)
          : null
        : noFill && !pictureSheetStyleIndices.has(idx) && !onlyInStyledTable
          ? "FFFFFF"
          : null;
    // Where failing text is. A no-fill style was judged against the white
    // grid, so only its cells on the grid are named; a style with its own
    // fill is the same wherever it sits.
    const placesOf = (cells: StyleCells[] | undefined) =>
      (cells ?? [])
        .map((e) => ({
          sheet: e.sheet,
          cells: noFill ? e.grid : [...e.grid, ...e.inside].slice(0, MAX_STYLE_CELLS_PER_SHEET),
          count: noFill ? e.gridCount : e.gridCount + e.insideCount,
        }))
        .filter((e) => e.count > 0);
    const check = (
      text: string,
      ink: string,
      behind: string,
      large: boolean,
      places: ReturnType<typeof placesOf>,
    ): void => {
      analysis.contrast.checkedRuns++;
      const ratio = contrastRatio(ink, behind);
      if (ratio >= (large ? CONTRAST_MIN_LARGE : CONTRAST_MIN_NORMAL)) return;
      analysis.contrast.failing.push({
        text,
        ratio: Math.round(ratio * 100) / 100,
        foreground: `#${ink}`,
        background: `#${behind}`,
        large,
        ...(places.length > 0 ? { places } : {}),
      });
    };

    const colorEl = firstChild(font, "color");
    const fg = resolveColorEl(colorEl);

    // WORDS COLORED BY THEMSELVES INSIDE A CELL (2026-12-23). Select part of a
    // cell's text, give it a color, and Excel stores that color with the text,
    // not with the cell's style, so pale red words in a cell of black text were
    // never looked at. Each is judged against the fill of the cell it is in; a
    // fill that cannot be read is not guessed at. A run in the cell's own color
    // is the style's text, judged below.
    if (bg) {
      const own = fg ? `${fg}|${isLarge(font)}` : "";
      const byLook = new Map<
        string,
        { color: string; large: boolean; places: ReturnType<typeof placesOf> }
      >();
      for (const ink of tablePlacement.inks.get(idx)?.values() ?? []) {
        const places = placesOf(ink.cells.get(""));
        if (places.length === 0) continue; // only inside a styled table
        const color = resolveColorEl(firstChild(ink.font, "color"));
        if (!color) continue;
        const large = isLarge(ink.font, fontSize(font));
        const look = `${color}|${large}`;
        if (look === own) continue;
        const same = byLook.get(look);
        if (same) same.places.push(...places);
        else byLook.set(look, { color, large, places });
      }
      for (const { color, large, places } of byLook.values()) {
        check(`colored words in cell style #${idx}`, color, bg, large, places);
      }
    }

    if (!colorEl) return; // default ink — nothing explicit to check
    // Every cell of this style is under a rule that could repaint it.
    if (ruledLeft && !tablePlacement.cells.has(idx)) return;
    if (!fg || !bg) {
      // Auto colors, non-solid patterns, gradients and picture-backed sheets
      // stay unresolved; rgb=, theme= (+tint) and indexed= all resolve since
      // v1.95.0.
      analysis.contrast.unresolvedRuns++;
      return;
    }
    if (noFill && inStyledTable) analysis.contrast.unresolvedRuns++; // its cells in the table
    check(`cell style #${idx}`, fg, bg, isLarge(font), placesOf(tablePlacement.cells.get(idx)));
  });
}
