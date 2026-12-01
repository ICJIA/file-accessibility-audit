/**
 * The exact cells a table finding means, as a person finds them: page, table,
 * row, column, the cell's words (2026-12-01, asked for by an author of
 * twenty-page tables: "where in the table, specifically?").
 *
 * Read from stored JSON, so every value is narrowed and nothing here throws.
 */
export interface CellPlace {
  /** "Page 8 · Table 3 of 3 · Row 4 · Column 1" */
  place: string;
  caption: string;
  text: string;
  /** "Set its Scope to Row" */
  action: string;
  /** A drawing of the table around the cell, or null when its size is not known. */
  map: CellMap | null;
  /** The instruction in full, for a numbered step. */
  step: string;
}

const whole = (v: unknown): number | null =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;
const words = (v: unknown, max: number): string =>
  typeof v === "string" ? v.slice(0, max).trim() : "";

const DECIDE =
  "Set its Scope to Column if it labels what is beneath it, Row if it labels what is across from it, or Both";

/** A part of the table around one cell. `rows` are row numbers; null is a gap
 *  ("and so on"). The same for `columns`. */
export interface CellMap {
  rows: Array<number | null>;
  columns: Array<number | null>;
  row: number;
  column: number;
}

/** 1, then the neighbours of `at`, with gaps marked: 1 … 27 28 [29] 30 31 …  */
function around(at: number, size: number, reach: number): Array<number | null> {
  const keep = new Set([1]);
  for (let n = Math.max(1, at - reach); n <= Math.min(size, at + reach); n++) keep.add(n);
  const out: Array<number | null> = [];
  let last = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    // A single number left out takes no more room than the mark that says so.
    if (n - last === 2) out.push(n - 1);
    else if (n - last > 2) out.push(null);
    out.push(n);
    last = n;
  }
  if (last === size - 1) out.push(size);
  else if (last < size) out.push(null);
  return out;
}

function cellMap(row: number, column: number, rows: unknown, columns: unknown): CellMap | null {
  const [r, c] = [whole(rows), whole(columns)];
  if (!r || !c || row > r || column > c) return null;
  return { rows: around(row, r, 2), columns: around(column, c, 2), row, column };
}

function cellPlace(raw: unknown): CellPlace | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const [table, tables, row, column] = [c.table, c.tables, c.row, c.column].map(whole);
  if (!table || !tables || !row || !column) return null;
  const page = whole(c.page);
  const rowOnPage = whole(c.rowOnPage);
  const caption = words(c.caption, 80);
  const text = words(c.text, 60);
  const place = [
    page ? `Page ${page}` : "Page not recorded in the file",
    tables > 1 ? `Table ${table} of ${tables}` : "",
    rowOnPage ? `Row ${rowOnPage} on that page (row ${row} of the table)` : `Row ${row}`,
    `Column ${column}`,
  ]
    .filter(Boolean)
    .join(" \u00b7 ");
  const scope = c.scope === "Row" || c.scope === "Column" ? c.scope : null;
  const action = scope ? `Set its Scope to ${scope}` : DECIDE;
  const at = `${rowOnPage ? `row ${rowOnPage} on that page (row ${row} of the table)` : `row ${row}`}, column ${column}`;
  const step =
    `${page ? `Go to page ${page}` : "Find the table"}` +
    `${tables > 1 ? `, table ${table} of ${tables}` : ""}${caption ? ` (\u201c${caption}\u201d)` : ""}. ` +
    `In the Table Editor, right-click the cell at ${at}${text ? `: \u201c${text}\u201d` : ""} \u2192 Table Cell Properties \u2192 ` +
    `${scope ? `set Scope to \u201c${scope}\u201d` : `${DECIDE[0]!.toLowerCase()}${DECIDE.slice(1)}`}.`;
  return { place, caption, text, action, step, map: cellMap(row, column, c.rows, c.columns) };
}

const CELL = "pdf.table_markup.scope_missing_cell";
const MORE = "pdf.table_markup.scope_missing_more_cells";
const UNPLACED = "pdf.table_markup.scope_missing_unplaced_cells";
const COUNTS = "pdf.table_markup.scope_missing_item";

export interface CellsToFix {
  cells: CellPlace[];
  /** "And 12 more…", when the engine listed only the first ones. */
  more: string;
  /** Some header in those tables already has its Scope. */
  partlyDone: boolean;
}

/** Found by finding code: no report from before the code has any. */
export function cellsToFix(findingDetails: unknown): CellsToFix | null {
  if (!Array.isArray(findingDetails)) return null;
  const cells: CellPlace[] = [];
  let more = "";
  let partlyDone = false;
  for (const raw of findingDetails as unknown[]) {
    const d = raw as Record<string, unknown> | null;
    if (!d || typeof d !== "object") continue;
    if (d.code === CELL) {
      const c = cellPlace(d.cell);
      if (c) cells.push(c);
    } else if (d.code === MORE || d.code === UNPLACED) {
      more = [more, words(d.text, 2000)].filter(Boolean).join(" ");
    } else if (d.code === COUNTS) {
      const [count, total] = [whole(d.count), whole(d.total)];
      if (count && total && count < total) partlyDone = true;
    }
  }
  return cells.length > 0 ? { cells, more, partlyDone } : null;
}
