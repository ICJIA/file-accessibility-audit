/**
 * XLSX (Excel) scoring — extracted verbatim from scorer.ts in the v1.34.0
 * structural split. scorer.ts re-exports scoreXlsx from here so no other
 * file's imports need to change.
 */
import { XLSX } from "#config";
import {
  MAX_PLACE_CELLS,
  UNHEADERED_DATA_TABLE_SCORE,
  officeAction,
  officePlaceLine,
  shareScore,
} from "@file-audit/shared";
import { classifyTitleShape } from "../titleShape.js";
import type { CategoryResult, HelpLink } from "@file-audit/shared";
import type { XlsxAnalysis } from "../xlsxService.js";
import {
  getGrade,
  getSeverity,
  classifyLinkText,
  clamp100,
  aggregateScore,
  applyAdvisorySeverity,
  applyWcagCriteria,
  type ScoringResult,
  placeholderAltFinding,
  fd,
  withFindingDetails,
  officeWhereFindings,
} from "./common.js";
import type { OfficeLocation } from "@file-audit/shared";
const imagePlace = (i: {
  name?: string;
  section?: string;
  location?: "header" | "footer" | "note";
  slide?: number;
  sheet?: string;
  cell?: string;
  drawnShape?: boolean;
  emptyTextBox?: boolean;
}): OfficeLocation => ({
  kind: "image",
  ...(i.slide ? { slide: i.slide } : {}),
  ...(i.sheet ? { sheet: i.sheet } : {}),
  ...(i.cell ? { cell: i.cell } : {}),
  ...(i.name ? { name: i.name } : {}),
  ...(i.section ? { section: i.section } : {}),
  ...(i.location ? { part: i.location } : {}),
  ...(i.drawnShape ? { drawn: true } : {}),
  ...(i.emptyTextBox ? { textBox: true } : {}),
});

/** How many sheets a contrast finding places one by one. */
const MAX_CONTRAST_SHEETS = 25;

/** "A1" before "B1" before "A2": the order a person reads a sheet in. */
function cellOrder(a: string, b: string): number {
  const at = (ref: string) => {
    const m = /^([A-Z]+)(\d+)$/.exec(ref);
    if (!m) return [0, 0];
    let col = 0;
    for (const ch of m[1]) col = col * 26 + (ch.charCodeAt(0) - 64);
    return [Number(m[2]), col];
  };
  const [ra, ca] = at(a);
  const [rb, cb] = at(b);
  return ra - rb || ca - cb;
}

/**
 * Where the text that fails contrast is (2026-12-07): one place a sheet, the
 * first cells in reading order, how many there are, and the faintest pair of
 * colours on that sheet. A budget form had 196 cells of white text on a white
 * fill and the report gave a count of styles and nothing else. Addresses and
 * colours only, never a cell's text. Never moves a score.
 */
export function contrastPlaces(failing: XlsxAnalysis["contrast"]["failing"]): OfficeLocation[] {
  const sheets = new Map<
    string,
    { cells: Set<string>; count: number; ratio: number; fg: string; bg: string }
  >();
  for (const f of failing) {
    for (const p of f.places ?? []) {
      let s = sheets.get(p.sheet);
      if (!s) {
        s = { cells: new Set(), count: 0, ratio: f.ratio, fg: f.foreground, bg: f.background };
        sheets.set(p.sheet, s);
      }
      for (const c of p.cells) s.cells.add(c);
      s.count += p.count;
      if (f.ratio < s.ratio) {
        Object.assign(s, { ratio: f.ratio, fg: f.foreground, bg: f.background });
      }
    }
  }
  return [...sheets].map(([sheet, s]) => ({
    kind: "text" as const,
    sheet,
    cells: [...s.cells].sort(cellOrder).slice(0, MAX_PLACE_CELLS),
    count: s.count,
    fg: s.fg,
    bg: s.bg,
    ratio: s.ratio,
  }));
}

import { drawnShapeFinding } from "../ooxml.js";
import { evaluateXlsxConformance } from "./conformance.js";
import { withholdUnreadCategories, UNREAD_BODY_WARNING } from "./docx.js";

// ===========================================================================
// XLSX (EXCEL) SCORING
// ===========================================================================
// Maps an XlsxAnalysis onto the same CategoryResult model the PDF/DOCX/PPTX
// pipelines use, then reuses the shared aggregateScore / generateSummary /
// applyWcagCriteria helpers and the XLSX conformance gate. The PDF, DOCX, and
// PPTX paths above are untouched.

const XLSX_HELP = {
  overview: {
    label: "Microsoft: Make your Excel documents accessible",
    url: "https://support.microsoft.com/en-us/office/make-your-excel-documents-accessible-to-people-with-disabilities-6cc05fc5-1314-48b5-8eb3-683e49b3e593",
  },
  altText: {
    label: "Microsoft: Add alt text to images",
    url: "https://support.microsoft.com/en-us/office/add-alternative-text-to-a-shape-picture-chart-smartart-graphic-or-other-object-44989b2a-903c-4d9a-b742-6a75b451c669",
  },
  sheetNames: {
    label: "Microsoft: Rename a worksheet",
    url: "https://support.microsoft.com/en-us/office/rename-a-worksheet-3f1f7148-ee83-404d-8ef0-9ff99fbad1f9",
  },
  tables: {
    label: "Microsoft: Create and format tables",
    url: "https://support.microsoft.com/en-us/office/create-and-format-tables-e81aa349-b006-4f8a-9806-5af9df0ac664",
  },
  contrast: {
    label: "WebAIM: Contrast Checker",
    url: "https://webaim.org/resources/contrastchecker/",
  },
} as const;

function xlsxCategory(
  id: string,
  label: string,
  weight: number,
  score: number | null,
  findings: string[],
  explanation: string,
  helpLinks: HelpLink[],
  notAssessed = false,
): CategoryResult {
  return {
    id,
    label,
    weight,
    score,
    grade: score === null ? null : getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation,
    helpLinks,
    notAssessed,
  };
}

function scoreXlsxText(a: XlsxAnalysis): CategoryResult {
  // The old version asserted "fully extractable text in real cells"
  // UNCONDITIONALLY — including for workbooks whose entire narrative lives
  // in drawing text boxes over an empty grid, or that are one pasted
  // screenshot. The claim is now keyed to evidence.
  if (a.totalCellsWithValue === 0) {
    const findings = [
      fd("xlsx.text_extractability.no_cell_values")(
        "No cell values were found in this workbook's visible sheets, so the usual Excel guarantee — extractable text in real cells — does not apply here.",
      ),
    ];
    if (a.textBoxCount > 0) {
      findings.push(
        fd("xlsx.text_extractability.text_boxes_hold_content", {
          count: a.textBoxCount,
        })`${a.textBoxCount} drawing text box(es) hold this workbook's text content. Text boxes float over the grid and are not reached by cell navigation — move important narrative into real cells where possible.`,
      );
    }
    findings.push(
      fd("xlsx.text_extractability.not_assessed")(
        "Text extractability was not assessed for this workbook.",
      ),
    );
    return xlsxCategory(
      "text_extractability",
      "Text Extractability",
      XLSX.SCORING_WEIGHTS.text_extractability,
      null,
      findings,
      "Excel normally stores real cell text screen readers can always read; this workbook has no cell values, so that guarantee could not be confirmed.",
      [XLSX_HELP.overview],
      true,
    );
  }
  const findings = [
    fd("xlsx.text_extractability.cells_extractable", {
      count: a.totalCellsWithValue,
    })`${a.totalCellsWithValue.toLocaleString()} cell(s) contain extractable, selectable values — unlike a scanned image, this content is always available to assistive technology.`,
  ];
  if (a.textBoxCount > 0) {
    findings.push(
      fd("xlsx.text_extractability.text_boxes_not_audited", {
        count: a.textBoxCount,
      })`Note: ${a.textBoxCount} drawing text box(es) also hold text that cell-based checks do not audit.`,
    );
  }
  return xlsxCategory(
    "text_extractability",
    "Text Extractability",
    XLSX.SCORING_WEIGHTS.text_extractability,
    100,
    findings,
    "Excel stores real cell text (never a flat image), so screen readers can always read the values. The remaining categories assess how well that data is structured.",
    [XLSX_HELP.overview],
  );
}

function scoreXlsxTitleLanguage(a: XlsxAnalysis): CategoryResult {
  const hasTitle = !!a.metadata.title;
  // The guard Word has had since 2026-09-01 (2026-10-05): an unparseable
  // properties part says nothing about the title — never scored as missing.
  const coreUnreadable = !hasTitle && a.parse?.coreState === "unparseable";
  // F25 IN EXCEL TOO (2026-10-05) — see scoreDocxTitleLanguage. Excel's
  // category is title-only (no language to declare), so half the title
  // credit is 75 here, the same figure as every other format.
  const shape = hasTitle ? classifyTitleShape(a.metadata.title!) : null;
  const findings: string[] = [];
  if (hasTitle) {
    findings.push(fd("xlsx.title_language.title_present")`Workbook title: "${a.metadata.title}"`);
    if (shape === "tool-generated") {
      findings.push(
        fd("xlsx.title_language.title_tool_generated")(
          "The title is a filename or tool-generated string rather than a descriptive title — screen readers announce it as the workbook name, so partial credit only.",
        ),
      );
      findings.push(
        fd("xlsx.title_language.title_tool_generated_fix")(
          'How to fix: In Excel: File → Info → Properties → Title — replace it with a descriptive title (e.g., "FY26 Grant Ledger").',
        ),
      );
    } else if (shape === "filename-shaped") {
      findings.push(
        fd(
          "xlsx.title_language.title_filename_shaped",
        )`Advisory — not scored: the title "${a.metadata.title}" reads like a filename or export string (underscores, hyphen chains, a timestamp or hash) but still names the workbook, so WCAG 2.4.2 is satisfied as far as a machine can tell — whether it describes the workbook well is a judgment for a person. Consider replacing it with a plain-language title (File → Info → Properties → Title).`,
      );
    }
  } else if (coreUnreadable) {
    findings.push(
      fd("xlsx.title_language.title_unreadable")(
        "The workbook's title could not be read — the file's core-properties part is unparseable, so it is not scored.",
      ),
    );
  } else {
    findings.push(
      fd("xlsx.title_language.title_missing")(
        "No workbook title is set. In Excel: File → Info → Properties → Title. Why it matters: when the file is open, screen readers such as NVDA and JAWS read its file name, but the Title is what a PDF or web page made from this file uses as its title — the name a screen reader announces there — and the U.S. Access Board's testing baseline requires a Title in every document. It is a one-minute fix. On a Mac: File → Properties → Summary → Title.",
      ),
    );
  }
  findings.push(
    fd("xlsx.title_language.language_not_stored")(
      "Excel does not store a document language, so WCAG 3.1.1 (Language of Page) is not automatically assessed for Excel workbooks.",
    ),
  );
  return xlsxCategory(
    "title_language",
    "Title & Language",
    XLSX.SCORING_WEIGHTS.title_language,
    // 50, not 0: a missing title costs HALF this category in every other
    // format (language being structurally absent in Excel is not the
    // author's fault and must not double the penalty).
    coreUnreadable ? 100 : !hasTitle ? 50 : shape === "tool-generated" ? 75 : 100,
    findings,
    "A meaningful workbook title is announced by screen readers when the file opens. Unlike Word or PowerPoint, Excel workbooks have no document-language property to declare, so that half of this check is always not assessed.",
    [XLSX_HELP.overview],
  );
}

function scoreXlsxSheetNames(a: XlsxAnalysis): CategoryResult {
  const visible = a.sheets.filter((s) => !s.hidden);
  if (visible.length === 0) {
    return xlsxCategory(
      "sheet_names",
      "Sheet Names",
      XLSX.SCORING_WEIGHTS.sheet_names,
      null,
      [fd("xlsx.sheet_names.no_visible_sheets")("No visible sheets were found.")],
      'Descriptive sheet names (not Excel defaults like "Sheet1") are the workbook\'s navigation — screen-reader users hear them when switching sheets.',
      [XLSX_HELP.sheetNames],
      false,
    );
  }
  const defaultNamed = visible.filter((s) => s.defaultNamed);
  // NOT SCORED (2026-08-29, the legal-only sweep): whether "Sheet1" fails
  // 2.4.6 is a judgment about labels' descriptiveness, not a mechanical
  // WCAG 2.1 failure — so default names may not move the grade. Reported,
  // never counted.
  const findings =
    defaultNamed.length === 0
      ? [
          fd("xlsx.sheet_names.all_descriptive", {
            count: visible.length,
          })`All ${visible.length} visible sheet(s) have descriptive names.`,
        ]
      : defaultNamed.map(
          (s) =>
            fd(
              "xlsx.sheet_names.default_name",
            )`Advisory — not scored: rename "${s.name}" to describe its contents — your grade is not affected, but sheet names are the workbook's navigation and screen-reader users hear them when switching sheets.`,
        );
  const hiddenCount = a.sheets.length - visible.length;
  if (hiddenCount > 0) {
    findings.push(
      fd("xlsx.sheet_names.hidden_sheets_excluded", {
        count: hiddenCount,
      })`Note: ${hiddenCount} hidden sheet(s) were excluded from this audit — hidden sheets are not presented to any reader, so their content, images, and styles do not drive findings (v1.95.0 disclosure).`,
    );
  }
  if ((a.hiddenObjectCount ?? 0) > 0) {
    findings.push(
      fd("xlsx.sheet_names.hidden_objects_excluded", {
        count: a.hiddenObjectCount,
      })`Note: ${a.hiddenObjectCount} hidden picture(s), chart(s) or group(s) on visible sheets were left out of this audit — nobody is shown them and screen readers do not read them. If you show one again, check the workbook again.`,
    );
  }
  // NOT ASSESSED, not 100 (user decision 2026-11-18, decision 3): nothing
  // in this category is ever graded, so a constant 100 at weight 0.18 only
  // padded every workbook's average. It is reported in full and kept out of
  // the grade.
  findings.push(
    fd("xlsx.sheet_names.reported_not_graded")(
      "Reported, not graded: whether a sheet name is descriptive enough is a judgment for a person, so this check never changes the grade.",
    ),
  );
  return xlsxCategory(
    "sheet_names",
    "Sheet Names",
    XLSX.SCORING_WEIGHTS.sheet_names,
    null,
    findings,
    'Descriptive sheet names (not Excel defaults like "Sheet1") are the workbook\'s navigation — screen-reader users hear them when switching sheets.',
    [XLSX_HELP.sheetNames],
    true,
  );
}

function scoreXlsxTableMarkup(a: XlsxAnalysis): CategoryResult {
  const hasDataSheet = a.sheets.some((s) => s.usedRangeCellCount >= 12);
  if (a.tables.length === 0 && !hasDataSheet) {
    return xlsxCategory(
      "table_markup",
      "Table Markup",
      XLSX.SCORING_WEIGHTS.table_markup,
      null,
      [fd("xlsx.table_markup.no_tables_or_data")("No tables or sizable data ranges were found.")],
      "Data laid out as a real Excel Table (with a header row) lets screen readers announce the relevant column header as a user moves across cells. Plain ranges of typed cells carry no such structure.",
      [XLSX_HELP.tables],
      false,
    );
  }

  let score = 100;
  const findings: string[] = [
    fd("xlsx.table_markup.defined_tables_found", {
      count: a.tables.length,
    })`${a.tables.length} defined table(s) found.`,
  ];
  // Headers that label nothing (2026-10-06, user decision: reported, never
  // scored): a header row still carrying the names Excel invents when a range
  // becomes a table without one. The structure exists, so 1.3.1 is met.
  const defaultNamed = a.tables.filter(
    (t) => t.hasHeaderRow && (t.defaultHeaderNames?.length ?? 0) > 0,
  );
  if (defaultNamed.length > 0) {
    const examples = [...new Set(defaultNamed.flatMap((t) => t.defaultHeaderNames ?? []))].slice(
      0,
      3,
    );
    findings.push(
      fd("xlsx.table_markup.default_header_names", {
        count: defaultNamed.length,
      })`Advisory — not scored: ${defaultNamed.length} table(s) still carry Excel's default header names (${examples.map((n) => `"${n}"`).join(", ")}) — the header row exists, so this is not counted against your grade, but its names say nothing about the columns. Type a real name into each header cell.`,
    );
  }

  // Mirrors the conformance gate (2026-09-01): a SINGLE-COLUMN defined table
  // carries no data-cell/header association to break, so the gate exempts it
  // from 1.3.1 — and a deduction the verdict cannot attribute may not move
  // the grade. (columnCount ?? 2) is the gate's own default for unparseable
  // refs.
  const headerless = a.tables.filter((t) => !t.hasHeaderRow && (t.columnCount ?? 2) >= 2);
  const singleColumnHeaderless = a.tables.filter(
    (t) => !t.hasHeaderRow && (t.columnCount ?? 2) < 2,
  );
  if (headerless.length > 0) {
    // The same arithmetic as Word and PowerPoint (2026-10-05): each
    // multi-column defined table scores 100 with a marked header row and
    // UNHEADERED_DATA_TABLE_SCORE without, averaged over those tables only —
    // a single-column list is not a table that passed. This subtracted 30
    // PER TABLE, so one headerless table read as Minor (70 — a grade the
    // same table could not reach in any other format) and four read as zero.
    const perTable = a.tables
      .filter((t) => (t.columnCount ?? 2) >= 2)
      .map((t) => (t.hasHeaderRow ? 100 : UNHEADERED_DATA_TABLE_SCORE));
    score = Math.round(perTable.reduce((x, y) => x + y, 0) / perTable.length);
    findings.push(
      fd("xlsx.table_markup.no_header_row", {
        count: headerless.length,
      })`${headerless.length} table(s) have no header row: ${headerless
        .map((t) => `"${t.name}" on "${t.sheetName}"`)
        .join(", ")}. In Excel: select the table → Table Design → check "Header Row".`,
    );
    findings.push(
      ...officeWhereFindings(
        "xlsx",
        "table_markup",
        headerless.map((t) => ({
          kind: "table" as const,
          sheet: t.sheetName,
          ...(t.name ? { name: t.name } : {}),
          ...(t.range ? { range: t.range } : {}),
        })),
      ),
    );
  }
  if (singleColumnHeaderless.length > 0) {
    findings.push(
      fd("xlsx.table_markup.single_column_no_header", {
        count: singleColumnHeaderless.length,
      })`Advisory — not scored: ${singleColumnHeaderless.length} single-column table(s) have the header row off (${singleColumnHeaderless
        .map((t) => `"${t.name}" on "${t.sheetName}"`)
        .join(
          ", ",
        )}). A one-column list carries no data-cell/header association to break, so your grade is not affected — but marking the header row still helps screen readers announce what the list holds.`,
    );
  }

  // Dataful sheets with no header semantics anywhere. Pivot sheets are
  // excluded — pivots materialize as plain cells and cannot be converted to
  // an Excel Table, so the advice would be wrong for them.
  const datafulWithoutTable = a.sheets.some(
    (s) => !s.hidden && s.usedRangeCellCount >= 12 && !s.hasDefinedTable && !s.hasPivot,
  );
  if (datafulWithoutTable && a.tables.length === 0) {
    // NOT SCORED (2026-08-29, the legal-only sweep): whether a used range of
    // ≥12 cells IS a data table is a heuristic — a sheet of calculations or
    // a list is not one — so this cannot be a confirmed 1.3.1 failure and
    // may not move the grade. (Defined tables WITHOUT a header row remain
    // scored and attributed: that is mechanical.) Reported, never counted.
    findings.push(
      fd("xlsx.table_markup.plain_ranges_no_table")(
        "Advisory — not scored: worksheet data is laid out as plain cell ranges with no defined Excel Table anywhere — your grade is not affected (whether a range is a data table is a judgment a person has to make), but a defined Table lets screen readers announce column headers while navigating. In Excel: select each data range → Insert → Table.",
      ),
    );
  } else if (datafulWithoutTable) {
    findings.push(
      fd("xlsx.table_markup.data_outside_tables")(
        "Note — not scored: some worksheet data sits outside the defined table(s) as plain ranges. Consider Insert → Table for those ranges too.",
      ),
    );
  }

  const pivotSheets = a.sheets.filter((s) => !s.hidden && s.hasPivot);
  if (pivotSheets.length > 0) {
    findings.push(
      fd("xlsx.table_markup.pivot_tables", {
        count: pivotSheets.length,
      })`Note — not scored: ${pivotSheets.length} sheet(s) contain pivot tables (${pivotSheets
        .map((s) => `"${s.name}"`)
        .join(", ")}). Pivots cannot become Excel Tables; verify their readability manually.`,
    );
  }

  // v1.95.0: data starting far from A1 makes screen-reader users wade
  // through empty cells to find it (they land at A1). Advisory only.
  const farStart = a.sheets.filter(
    (s) =>
      !s.hidden &&
      s.usedRangeCellCount >= 12 &&
      ((s.firstDataRow ?? 1) > 4 || (s.firstDataCol ?? 1) > 4),
  );
  if (farStart.length > 0) {
    findings.push(
      fd("xlsx.table_markup.data_starts_far_from_a1", {
        count: farStart.length,
      })`Note — not scored: on ${farStart
        .map(
          (s) =>
            `"${s.name}" data begins at row ${s.firstDataRow ?? "?"}, column ${s.firstDataCol ?? "?"}`,
        )
        .join(
          "; ",
        )} — screen readers land at A1, so leading blank rows/columns are dead space to navigate. Start data at or near A1.`,
    );
  }

  const mergedSheets = a.sheets.filter((s) => !s.hidden && s.mergedRangeCount > 0);
  if (mergedSheets.length > 0) {
    findings.push(
      fd("xlsx.table_markup.merged_cells", {
        count: mergedSheets.length,
      })`Note — not scored: ${mergedSheets.length} sheet(s) contain merged cells (${mergedSheets
        .map((s) => `"${s.name}": ${s.mergedRangeCount}`)
        .join(
          ", ",
        )}), which can confuse screen-reader navigation. Whether they harm depends on placement — review manually.`,
    );
  }

  // Plain cells and no defined table: nothing here was checked, so the
  // category is NOT ASSESSED rather than a free 100 (user decision
  // 2026-11-18, decision 3). Whether a block of cells is a data table needs
  // a person; the advisory above says how to make it one.
  if (a.tables.length === 0) {
    findings[0] = fd("xlsx.table_markup.not_checkable_no_defined_table")(
      'No defined Excel Table was found, so whether this workbook\'s data has header rows could not be checked automatically — this category does not count toward the grade. A person should check that each block of data has a header row, and turn it into a table (Insert → Table → "My table has headers").',
    );
    return xlsxCategory(
      "table_markup",
      "Table Markup",
      XLSX.SCORING_WEIGHTS.table_markup,
      null,
      findings,
      "Data laid out as a real Excel Table (with a header row) lets screen readers announce the relevant column header as a user moves across cells. Merged cells and plain, unstructured ranges are harder to navigate.",
      [XLSX_HELP.tables],
      true,
    );
  }

  return xlsxCategory(
    "table_markup",
    "Table Markup",
    XLSX.SCORING_WEIGHTS.table_markup,
    clamp100(score),
    findings,
    "Data laid out as a real Excel Table (with a header row) lets screen readers announce the relevant column header as a user moves across cells. Merged cells and plain, unstructured ranges are harder to navigate.",
    [XLSX_HELP.tables],
  );
}

function scoreXlsxAltText(a: XlsxAnalysis): CategoryResult {
  if (a.images.length === 0) {
    return xlsxCategory(
      "alt_text",
      "Alt Text on Images",
      XLSX.SCORING_WEIGHTS.alt_text,
      null,
      [fd("xlsx.alt_text.no_images")("No images were found.")],
      "Every meaningful image, chart, or graphic needs alternative text describing it for screen-reader users. Decorative images should be marked decorative instead.",
      [XLSX_HELP.altText],
      false,
    );
  }
  const nonDec = a.images.filter((i) => !i.decorative);
  if (nonDec.length === 0) {
    // N/A, matching DOCX: an all-decorative workbook has nothing to assess —
    // returning 100 lifted the weighted average as a reward for absence.
    return xlsxCategory(
      "alt_text",
      "Alt Text on Images",
      XLSX.SCORING_WEIGHTS.alt_text,
      null,
      [
        fd("xlsx.alt_text.all_decorative")(
          "All images are marked decorative, so none require alt text.",
        ),
      ],
      "Every meaningful image, chart, or graphic needs alternative text describing it for screen-reader users. Decorative images should be marked decorative instead.",
      [XLSX_HELP.altText],
      false,
    );
  }
  const missingAlt = nonDec.filter((i) => !i.altText || i.altText.trim().length === 0);
  // shareScore (packages/shared, 2026-10-05) — the one rule in every format.
  const score = shareScore(nonDec.length - missingAlt.length, nonDec.length);
  const findings = [
    fd("xlsx.alt_text.images_with_alt", {
      count: nonDec.length - missingAlt.length,
      total: nonDec.length,
    })`${nonDec.length - missingAlt.length} of ${nonDec.length} meaningful image(s) have alt text.`,
  ];
  if (missingAlt.length > 0) {
    findings.push(
      fd("xlsx.alt_text.images_missing_alt", {
        count: missingAlt.length,
        total: nonDec.length,
      })`${missingAlt.length} image(s) are missing alt text. In Excel: right-click each image → View Alt Text (some versions call it Edit Alt Text) and add a description.`,
    );
    findings.push(...officeWhereFindings("xlsx", "alt_text", missingAlt.map(imagePlace)));
    const placeholders = placeholderAltFinding(missingAlt);
    if (placeholders) findings.push(fd("xlsx.alt_text.placeholder_alt")(placeholders));
    // An empty text box is told apart from other drawn shapes (2026-12-07):
    // "mark it decorative" is the wrong advice for a box people must fill in.
    const boxes = missingAlt.filter((i) => i.emptyTextBox).length;
    if (boxes > 0) {
      findings.push(
        fd("xlsx.alt_text.empty_text_boxes", {
          count: boxes,
        })`${boxes} of them ${boxes === 1 ? "is an empty text box" : "are empty text boxes"} — a box drawn over the sheet with nothing typed in it. If people are meant to type in it (a narrative, a comment, an answer), it is the part of a form a keyboard or screen-reader user cannot reach: moving through the cells never lands on a floating box. Use a cell for the answer instead (merge cells, turn on Wrap Text, and put its label in the cell beside or above it). If the box is not needed, delete it. Do not mark a box people must fill in as decorative.`,
      );
    }
    const drawnShapes = drawnShapeFinding(
      missingAlt.filter((i) => !i.emptyTextBox),
      "Excel",
    );
    if (drawnShapes) findings.push(fd("xlsx.alt_text.drawn_shapes")(drawnShapes));
    const titleOnly = nonDec.filter((i) => i.titleOnly && !i.altText).length;
    if (titleOnly > 0) {
      findings.push(
        fd("xlsx.alt_text.title_only", {
          count: titleOnly,
        })`${titleOnly} of those have only the Title property filled — screen readers read the Description (alt text) field, not Title.`,
      );
    }
  }
  return xlsxCategory(
    "alt_text",
    "Alt Text on Images",
    XLSX.SCORING_WEIGHTS.alt_text,
    clamp100(score),
    findings,
    "Screen readers announce an image's alt text in place of the image. Without it, the image's information is lost.",
    [XLSX_HELP.altText],
  );
}

function scoreXlsxColorContrast(a: XlsxAnalysis): CategoryResult {
  const { checkedRuns, unresolvedRuns, failing } = a.contrast;
  // The styles nobody checked (2026-11-16) — see scorePptxColorContrast. A
  // clean "all meet the minimum" must not speak for cells it never judged.
  const unchecked =
    unresolvedRuns > 0
      ? [
          fd("xlsx.color_contrast.styles_unchecked", {
            count: unresolvedRuns,
          })`Advisory — not scored: ${unresolvedRuns} more cell style(s) could not be checked — automatic colors, patterned or gradient fills, cells inside a styled table, and sheets with a background picture are not assessed, so the result above does not cover them. Check those by eye or with a contrast checker.`,
        ]
      : [];
  if (checkedRuns === 0) {
    return xlsxCategory(
      "color_contrast",
      "Color Contrast",
      XLSX.SCORING_WEIGHTS.color_contrast,
      null,
      [
        fd("xlsx.color_contrast.nothing_checkable")(
          "No cell style with a resolvable font color was found to check — against its solid fill, or the white grid when the cell has no fill. (Literal, theme-based, and legacy indexed colors are all resolved; automatic colors, patterned or gradient fills, and sheets with a background picture are not.)",
        ),
      ],
      "Text must contrast enough with its background (≥4.5:1 normal, ≥3:1 large). Literal, theme-based, and legacy indexed cell-style colors are all resolved, so this is checked wherever a font color is set — against the cell's solid fill, or the white grid when the cell has no fill.",
      [XLSX_HELP.contrast],
      unresolvedRuns > 0,
    );
  }
  if (failing.length === 0) {
    return xlsxCategory(
      "color_contrast",
      "Color Contrast",
      XLSX.SCORING_WEIGHTS.color_contrast,
      100,
      [
        fd("xlsx.color_contrast.all_pass", {
          count: checkedRuns,
        })`${checkedRuns} cell style(s) checked; all meet the WCAG contrast minimum.`,
        ...unchecked,
      ],
      "Text must contrast enough with its background (≥4.5:1 normal, ≥3:1 large). Literal, theme-based, and legacy indexed cell-style colors are all resolved, so this is checked wherever a font color is set — against the cell's solid fill, or the white grid when the cell has no fill.",
      [XLSX_HELP.contrast],
    );
  }
  // Proportion of checked cell styles that pass, capped at 85 — mirroring
  // scoreDocxContrast/scorePptxColorContrast. A flat per-style subtraction
  // let a workbook where EVERY checked style fails still read as "Minor";
  // failing 100% of checked styles must not score anywhere near that.
  const score = Math.min(85, Math.round(((checkedRuns - failing.length) / checkedRuns) * 100));
  const worst = failing.reduce((x, y) => (x.ratio < y.ratio ? x : y));
  const places = contrastPlaces(failing);
  const where = [
    ...places.slice(0, MAX_CONTRAST_SHEETS).map(
      (loc) =>
        fd("xlsx.color_contrast.where_text", {
          office: loc,
        })`Where: ${officePlaceLine(loc)}. ${officeAction(loc, "xlsx")}.`,
    ),
    ...(places.length > MAX_CONTRAST_SHEETS
      ? [
          fd("xlsx.color_contrast.where_more", {
            count: places.length - MAX_CONTRAST_SHEETS,
          })`And ${places.length - MAX_CONTRAST_SHEETS} more sheet(s) with cells like these.`,
        ]
      : []),
  ];
  const findings = [
    fd("xlsx.color_contrast.below_minimum", {
      count: failing.length,
      total: checkedRuns,
    })`${checkedRuns} cell style(s) checked; ${failing.length} below the WCAG contrast minimum.`,
    fd(
      "xlsx.color_contrast.lowest_ratio",
    )`Lowest contrast ${worst.ratio}:1 (${worst.foreground} on ${worst.background}). Needs ≥4.5:1 (≥3:1 for large text).`,
    ...where,
    ...unchecked,
  ];
  return xlsxCategory(
    "color_contrast",
    "Color Contrast",
    XLSX.SCORING_WEIGHTS.color_contrast,
    clamp100(score),
    findings,
    "Text must contrast enough with its background (≥4.5:1 normal, ≥3:1 large). Literal, theme-based, and legacy indexed cell-style colors are all resolved, so this is checked wherever a font color is set — against the cell's solid fill, or the white grid when the cell has no fill.",
    [XLSX_HELP.contrast],
  );
}

function scoreXlsxLinkQuality(a: XlsxAnalysis): CategoryResult {
  if (a.links.length === 0) {
    return xlsxCategory(
      "link_quality",
      "Link Quality",
      XLSX.SCORING_WEIGHTS.link_quality,
      null,
      [fd("xlsx.link_quality.no_links")("No hyperlinks were found.")],
      "Link text should describe the destination. Empty link text and raw URLs are unhelpful out of context.",
      [XLSX_HELP.overview],
      false,
    );
  }
  // Unresolved links (no cell text AND no display attribute in the file)
  // cannot be judged — excluding them beats calling a working link "(empty)".
  const assessable = a.links.filter((l) => l.resolved);
  const unresolvedCount = a.links.length - assessable.length;
  if (assessable.length === 0) {
    return xlsxCategory(
      "link_quality",
      "Link Quality",
      XLSX.SCORING_WEIGHTS.link_quality,
      null,
      [
        fd("xlsx.link_quality.text_unresolved", {
          count: a.links.length,
        })`${a.links.length} link(s) found, but their text could not be resolved from the file — link quality was not assessed.`,
      ],
      "Link text should describe the destination. Empty link text and raw URLs are unhelpful out of context.",
      [XLSX_HELP.overview],
      true,
    );
  }
  // THE PDF PATH'S DOCTRINE, APPLIED AT LAST (2026-08-31). The 2026-08-29
  // legal-only sweep stopped the PDF scorer penalising weak link TEXT — 2.4.4
  // is satisfied by the text together with its context, which no text-only
  // check can weigh — but the three Office scorers were not swept, under a
  // comment in scoring/common.ts claiming they applied "the identical
  // doctrine". They did not: a Word document with two "click here" links
  // scored link_quality 0, Critical, capping the whole file at D, with the
  // verdict naming NO criterion at all — against a public promise that every
  // finding names the WCAG rule behind it. Neither corpus gate could see it:
  // legal-basis needs a control document with weak link text (none had one)
  // and best-practice-basis needs a failing criterion (there was none).
  //
  // Only an UNNAMED link is scored now: no text at all is a link with no
  // accessible name, which WCAG 4.1.2 (Level A) forbids outright, with no
  // context to weigh. Vague text is reported and never counted.
  const unnamed = assessable.filter((l) => classifyLinkText(l.text) === "unnamed");
  const vague = assessable.filter((l) => classifyLinkText(l.text) === "vague");
  const rawUrls = assessable.filter((l) => classifyLinkText(l.text) === "rawUrl");
  const score = shareScore(assessable.length - unnamed.length, assessable.length);
  const findings = [
    fd("xlsx.link_quality.links_assessed", {
      count: unnamed.length,
      total: assessable.length,
    })`${assessable.length} link(s) assessed; ${unnamed.length} with no link text at all.`,
  ];
  if (unresolvedCount > 0) {
    findings.push(
      fd("xlsx.link_quality.some_text_unresolved", {
        count: unresolvedCount,
      })`${unresolvedCount} additional link(s) had no resolvable text in the file and were not assessed.`,
    );
  }
  if (unnamed.length > 0) {
    findings.push(
      fd("xlsx.link_quality.links_unnamed", {
        count: unnamed.length,
        total: assessable.length,
      })`${unnamed.length} link(s) have no link text, so a screen reader announces the link with nothing to identify it. In Excel: right-click the cell → Edit Link, and type a descriptive phrase in "Text to display".`,
    );
    findings.push(
      ...officeWhereFindings(
        "xlsx",
        "link_quality",
        unnamed.map((l) => ({
          kind: "link" as const,
          ...(l.sheet ? { sheet: l.sheet } : {}),
          ...(l.cell ? { cell: l.cell } : {}),
          ...(l.url ? { url: l.url } : {}),
        })),
      ),
    );
  }
  if (vague.length > 0) {
    findings.push(
      fd("xlsx.link_quality.vague_text", {
        count: vague.length,
      })`Advisory — not scored against you: ${vague.length} link(s) use non-descriptive text (${vague
        .slice(0, 5)
        .map((l) => `"${l.text}"`)
        .join(
          ", ",
        )}). WCAG 2.4.4 lets the surrounding cell text supply a link's purpose, which an automated check cannot weigh, so this never affects your grade — but a descriptive phrase reads better in a screen reader's list of links.`,
    );
  }
  if (rawUrls.length > 0) {
    findings.push(
      fd("xlsx.link_quality.raw_urls", {
        count: rawUrls.length,
      })`Advisory — not scored against you: ${rawUrls.length} link(s) show the raw URL as their visible text. This satisfies WCAG 2.4.4, but a descriptive label reads better in a screen reader's list of links.`,
    );
  }
  return xlsxCategory(
    "link_quality",
    "Link Quality",
    XLSX.SCORING_WEIGHTS.link_quality,
    clamp100(score),
    findings,
    "Screen-reader users often pull up a list of links out of context, so each link's text must describe where it goes rather than showing a raw URL.",
    [XLSX_HELP.overview],
  );
}

function scoreXlsxForms(a: XlsxAnalysis): CategoryResult {
  // v1.95.0: evidence-based — legacy form/OLE controls are DETECTED and
  // disclosed; their accessibility semantics still are not machine-assessed.
  const controls = a.formControlCount ?? 0;
  const findings =
    controls > 0
      ? [
          fd("xlsx.form_accessibility.controls_detected", {
            count: controls,
          })`${controls} legacy form/OLE control(s) were detected on visible sheets. Their labels and keyboard behavior are not automatically assessed — verify with Excel's own Accessibility Checker and a screen reader.`,
        ]
      : [
          fd("xlsx.form_accessibility.no_controls")(
            "No form controls were detected on visible sheets. Interactive form semantics are not automatically assessed in this version.",
          ),
        ];
  return xlsxCategory(
    "form_accessibility",
    "Form Accessibility",
    0,
    null,
    findings,
    "Interactive form fields need accessible labels. Excel form controls are detected and disclosed here; their accessibility is not scored automatically.",
    [XLSX_HELP.overview],
    true,
  );
}

function buildXlsxCategories(a: XlsxAnalysis): CategoryResult[] {
  const categories = [
    scoreXlsxText(a),
    scoreXlsxTitleLanguage(a),
    scoreXlsxSheetNames(a),
    scoreXlsxTableMarkup(a),
    scoreXlsxAltText(a),
    scoreXlsxColorContrast(a),
    scoreXlsxLinkQuality(a),
    scoreXlsxForms(a),
  ];
  applyWcagCriteria(categories);
  // A perfect category that still reported something says so (v1.149.0).
  applyAdvisorySeverity(categories);
  return categories;
}

/**
 * Score an Excel (.xlsx) workbook. Produces the same ScoringResult shape as
 * scoreDocument (PDF) / scoreDocx / scorePptx, minus the PDF-only pdfUa/
 * adobeParity signals, so it flows through the existing report UI unchanged.
 */
export function scoreXlsx(analysis: XlsxAnalysis): ScoringResult {
  return withFindingDetails("xlsx", () => scoreXlsxUncoded(analysis));
}

function scoreXlsxUncoded(analysis: XlsxAnalysis): ScoringResult {
  const categories = buildXlsxCategories(analysis);
  const warnings: string[] = [];
  const unparsed = analysis.unparsedSheets ?? [];
  if (unparsed.length > 0) {
    // A visible sheet nobody read (2026-11-12) — see withholdUnreadCategories.
    warnings.push(UNREAD_BODY_WARNING);
    withholdUnreadCategories(
      categories,
      // Everything read from the sheets. The title comes from the properties
      // part and the sheet names from the workbook part, both of which were
      // read.
      new Set(
        categories.map((c) => c.id).filter((id) => id !== "title_language" && id !== "sheet_names"),
      ),
      `the sheet${unparsed.length > 1 ? "s" : ""} ${unparsed
        .slice(0, 5)
        .map((n) => `"${n}"`)
        .join(", ")}${unparsed.length > 5 ? ` and ${unparsed.length - 5} more` : ""}`,
      "xlsx",
    );
  }
  const conformance = evaluateXlsxConformance(analysis);
  const aggregate = aggregateScore(categories, false, "strict", conformance, "Excel workbook");
  return {
    overallScore: aggregate.overallScore,
    grade: aggregate.grade,
    isScanned: false,
    executiveSummary: aggregate.executiveSummary,
    categories,
    warnings,
    scoringMode: "strict",
    scoreProfiles: { strict: aggregate.profile, remediation: aggregate.profile },
    conformance,
    // pdfUa and adobeParity are intentionally omitted — PDF-only signals.
  };
}
