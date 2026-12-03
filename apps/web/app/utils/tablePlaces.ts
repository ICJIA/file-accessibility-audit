/**
 * The tables a table finding means as a whole — no header cells, or rows of
 * uneven width — as a person finds them: page, which table, its size, and
 * for uneven rows which rows (2026-12-03). The single cells are in
 * utils/tableCells.ts.
 *
 * Read from stored JSON, so every value is narrowed and nothing here throws.
 */
export interface TablePlace {
  /** "Page 27 · Table 3 of 4 · 12 rows × 3 columns" */
  place: string;
  /** "Rows 1 and 12 are short: most rows span 3 columns" … */
  detail: string;
  action: string;
  /** The instruction in full, for a numbered step. */
  step: string;
}

export interface TablesToFix {
  tables: TablePlace[];
  /** "And 30 more tables…", when the engine placed only the first ones. */
  more: string;
}

const whole = (v: unknown): number | null =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;

const NO_HEADERS =
  "Mark the cells of its first row as header cells (TH), or of its first column if its labels run down the side";
const UNEVEN =
  "Add the missing cells, or correct the span of a cell that should cover more than one column or row";

function tablePlace(raw: unknown): TablePlace | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  const problem = t.problem === "no-headers" || t.problem === "uneven" ? t.problem : null;
  const [table, tables] = [t.table, t.tables].map(whole);
  if (!problem || !table || !tables || table > tables) return null;
  const [page, rows, columns, usual, count] = [
    t.page,
    t.rows,
    t.columns,
    t.usualColumns,
    t.unevenRowCount,
  ].map(whole);
  const place = [
    page ? `Page ${page}` : "Page not recorded in the file",
    tables > 1 ? `Table ${table} of ${tables}` : "",
    rows && columns
      ? `${rows} row${rows === 1 ? "" : "s"} × ${columns} column${columns === 1 ? "" : "s"}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  let detail = "No cell is marked as a header";
  if (problem === "uneven") {
    const odd = (Array.isArray(t.unevenRows) ? t.unevenRows : [])
      .slice(0, 25)
      .map((r) => {
        const x = (r ?? {}) as Record<string, unknown>;
        const [row, cols, p] = [x.row, x.columns, x.page].map(whole);
        return row && cols
          ? `row ${row} spans ${cols}${p && p !== page ? ` (page ${p})` : ""}`
          : null;
      })
      .filter((s): s is string => s !== null);
    const more = count && count > odd.length ? `; and ${count - odd.length} more` : "";
    detail =
      (usual
        ? `Most rows span ${usual} column${usual === 1 ? "" : "s"}`
        : "Its rows span different numbers of columns") +
      (odd.length ? `; ${odd.join("; ")}${more}` : "");
  }
  const action = problem === "no-headers" ? NO_HEADERS : UNEVEN;
  const step =
    `${page ? `Go to page ${page}` : "Find the table"}` +
    `${tables > 1 ? `, table ${table} of ${tables}` : ""}. ${detail}. ${action}.`;
  return { place, detail, action, step };
}

const TABLE = "pdf.table_markup.where_table";
const MORE = "pdf.table_markup.where_more_tables";

/** Found by finding code: no report from before the code has any. */
export function tablesToFix(findingDetails: unknown): TablesToFix | null {
  if (!Array.isArray(findingDetails)) return null;
  const tables: TablePlace[] = [];
  const more: string[] = [];
  for (const raw of findingDetails as unknown[]) {
    const d = raw as Record<string, unknown> | null;
    if (!d || typeof d !== "object") continue;
    if (d.code === MORE && typeof d.text === "string") more.push(d.text.slice(0, 2000).trim());
    if (d.code !== TABLE) continue;
    const p = tablePlace(d.table);
    if (p) tables.push(p);
  }
  return tables.length > 0 ? { tables, more: more.slice(0, 2).join(" ") } : null;
}
