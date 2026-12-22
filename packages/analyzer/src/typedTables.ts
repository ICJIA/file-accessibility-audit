/**
 * Tables typed with the Tab key or the space bar (2026-12-22, owner decision:
 * reported, NEVER scored).
 *
 * Lines pushed into columns look like a table and are read as run-together
 * sentences: WCAG 1.3.1 when they really are data. But the shape is not proof.
 * Of 403 Word files measured, the only one that was not a typed list was a
 * form lined up with tabs. So the report asks for a look and takes no points.
 */
import {
  type PONode,
  attrOf,
  childrenOf,
  descendants,
  tagOf,
  textOf,
  textWithTabs,
} from "./ooxml.js";

const MIN_ROWS = 3;
/** Two columns are nearly always a list or a memo's To / From / Date block. */
const MIN_COLUMNS = 3;
const COLUMN_GAP = /\t+|[ \u00a0]{3,}/;
/** Lines to write on, and dots leading to a page number. */
const FILL_IN = /_{4,}|\.{5,}|…{2,}/;
/** "1." "a)" "(iv)" or a bullet, alone in the first column: a typed list. */
const LIST_MARK = /^(?:\(?(?:\d{1,3}|[a-z]|[ivxlc]{1,6})[.)]|[^\p{L}\p{N}\s]|o)$/iu;

export interface TypedTable {
  rows: number;
  columns: number;
  /** The heading it sits under. */
  section?: string;
}

/** The line's columns, or null when it is not a row. A blank first column is
 *  kept: the corner of a table is often empty. */
function columnsOf(p: PONode): string[] | null {
  const text = textWithTabs(p);
  if (FILL_IN.test(text)) return null;
  // Leader dots are a contents list or a price list, not a grid.
  if (descendants(p, "tab").some((t) => !["none", undefined].includes(attrOf(t, "leader"))))
    return null;
  const cells = text.split(COLUMN_GAP).map((c) => c.trim());
  while (cells.length > 0 && cells.at(-1) === "") cells.pop();
  const filled = cells.filter(Boolean);
  if (cells.length < MIN_COLUMNS || filled.length < MIN_COLUMNS - 1) return null;
  return LIST_MARK.test(filled[0]!) ? null : cells;
}

/** A line of labels to fill in ("Arrest Made:   Yes   No"). */
const isFormLine = (cells: string[]): boolean => cells.some((c) => c.endsWith(":"));

/** @param skip paragraphs that are something else already: list items,
 *  headings, a table of contents. */
export function findTypedTables(
  body: PONode,
  skip: (p: PONode) => boolean,
  sectionOf: (p: PONode) => string | undefined,
): TypedTable[] {
  const found: TypedTable[] = [];
  let first: PONode | undefined;
  let rows: string[][] = [];
  const close = (): void => {
    const width = rows[0]?.length ?? 0;
    const columns = Array.from({ length: width }, (_, i) => rows.some((r) => r[i])).filter(
      Boolean,
    ).length;
    const forms = rows.filter(isFormLine).length;
    if (first && rows.length >= MIN_ROWS && columns >= MIN_COLUMNS && forms * 2 <= rows.length) {
      const section = sectionOf(first);
      found.push({ rows: rows.length, columns, ...(section ? { section } : {}) });
    }
    rows = [];
  };
  const visit = (node: PONode): void => {
    for (const child of childrenOf(node)) {
      const tag = tagOf(child);
      if (tag === "sdt" || tag === "sdtContent") visit(child);
      else if (tag === "p") {
        if (!textOf(child).trim()) continue; // a blank line between rows
        const cells = skip(child) ? null : columnsOf(child);
        if (!cells || (rows.length > 0 && cells.length !== rows[0]!.length)) close();
        if (cells) {
          if (rows.length === 0) first = child;
          rows.push(cells);
        }
      } else if (tag === "tbl") close();
    }
  };
  visit(body);
  close();
  return found;
}
