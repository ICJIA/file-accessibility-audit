/**
 * Where, exactly, is the header cell that has no Scope? (2026-12-01)
 *
 * An author of twenty-page tables was told "1 of 10 <TH> missing /Scope" and
 * had to open every cell to find it. The tag tree already says which row and
 * column a cell is in and which page its content is on; this reads it.
 *
 * Nothing here affects a score. Where a fact is not in the file it is left
 * out — a page or a column that is guessed sends the author to the wrong cell.
 */
import { resolveRef, normRef } from "./qpdfStructTree.js";

export interface HeaderCellLocation {
  /** 1-based, counting every row of the table, header rows included. */
  row: number;
  /** 1-based grid column, counting spans. */
  column: number;
  /** 1-based page of the cell's own content. Absent when the file does not say. */
  page?: number;
  /** 1-based among the table's rows that start on that page. Present only
   *  when the table runs over more than one page. */
  rowOnPage?: number;
  /** The value the position settles; absent when a person has to decide. */
  scope?: "Row" | "Column";
  /** pdf.js marked-content ids of the cell, for its words. */
  ids: string[];
}

/** Bounds: a hostile table must not cost more than a real one. */
export const MAX_CELL_LOCATIONS = 500;
const MAX_CELL_IDS = 12;
const MAX_GRID_COLUMNS = 500;
const MAX_GRID_ROWS = 20_000;
const MAX_CONTENT_NODES = 200;

export interface CellReader {
  /** The cell's standard tag ("/TH", "/TD", …). */
  tag(node: unknown): string | null;
  span(node: unknown, key: "/ColSpan" | "/RowSpan"): number;
  hasScope(node: unknown): boolean;
  resolve(node: unknown): any;
  contentId(pageRef: unknown, mcid: unknown): string | null;
  pageNumber(pageRef: string): number | undefined;
}

/** The content of one element: pdf.js ids, and the page of the first. */
export function contentOf(
  node: unknown,
  inheritedPage: unknown,
  r: CellReader,
): { ids: string[]; pages: number[] } {
  const ids: string[] = [];
  const pages: number[] = [];
  const seen = new Set<unknown>();
  let visits = 0;
  const leaf = (pageRef: unknown, mcid: unknown): void => {
    const id = r.contentId(pageRef, mcid);
    if (id && ids.length < MAX_CELL_IDS) ids.push(id);
    const page = typeof pageRef === "string" ? r.pageNumber(normRef(pageRef)) : undefined;
    if (page !== undefined && !pages.includes(page)) pages.push(page);
  };
  const walk = (n: unknown, pg: unknown, depth: number): void => {
    if (depth > 15 || visits++ > MAX_CONTENT_NODES) return;
    const x = r.resolve(n);
    if (!x || typeof x !== "object" || seen.has(x)) return;
    seen.add(x);
    const page = typeof x["/Pg"] === "string" ? x["/Pg"] : pg;
    const k = x["/K"];
    for (const kid of Array.isArray(k) ? k : k === undefined ? [] : [k]) {
      if (typeof kid === "number") leaf(page, kid);
      else if (kid && typeof kid === "object" && kid["/MCID"] !== undefined) {
        leaf(typeof kid["/Pg"] === "string" ? kid["/Pg"] : page, kid["/MCID"]);
      } else walk(kid, page, depth + 1);
    }
  };
  walk(node, inheritedPage, 0);
  return { ids, pages };
}

/**
 * The unscoped header cells of one table, placed on the grid the table really
 * draws: a cell that spans rows pushes the cells below it along, wherever in
 * the row it sits.
 */
export function locateUnscopedHeaders(
  trNodes: unknown[],
  tablePage: unknown,
  r: CellReader,
): { cells: HeaderCellLocation[]; firstPage?: number } {
  const cells: HeaderCellLocation[] = [];
  /** For each column, how many more rows a cell above still covers. */
  let covered: number[] = [];
  const rowPages: Array<number | undefined> = [];
  const pending: Array<HeaderCellLocation & { rowIndex: number }> = [];
  for (const [rowIndex, tr] of trNodes.slice(0, MAX_GRID_ROWS).entries()) {
    const rowObj = r.resolve(tr);
    const kids = rowObj?.["/K"];
    const pageRef = typeof rowObj?.["/Pg"] === "string" ? rowObj["/Pg"] : tablePage;
    const rowCells = (Array.isArray(kids) ? kids : kids === undefined ? [] : [kids]).filter(
      (c: unknown) => r.tag(c) === "/TH" || r.tag(c) === "/TD",
    );
    const allHeaders = rowCells.length > 1 && rowCells.every((c: unknown) => r.tag(c) === "/TH");
    const next = covered.map((n) => Math.max(0, n - 1));
    let col = 0;
    let rowPage: number | undefined;
    for (const cell of rowCells) {
      while ((covered[col] ?? 0) > 0) col++;
      const cs = Math.min(r.span(cell, "/ColSpan"), MAX_GRID_COLUMNS);
      const rs = Math.min(r.span(cell, "/RowSpan"), MAX_GRID_ROWS);
      const needsIds = r.tag(cell) === "/TH" && !r.hasScope(cell);
      // The page of a row is the page of its first cell that has content.
      if (rowPage === undefined || needsIds) {
        const { ids, pages } = contentOf(cell, pageRef, r);
        rowPage ??= pages[0];
        if (needsIds && pending.length < MAX_CELL_LOCATIONS) {
          pending.push({
            rowIndex,
            row: rowIndex + 1,
            column: col + 1,
            ...(pages.length > 0 ? { page: pages[0] } : {}),
            // A row of nothing but headers labels what is beneath it; a header
            // at the start of a row of data labels that row. The corner could
            // be either, or both, and anything else is for a person.
            ...(allHeaders && col > 0
              ? { scope: "Column" as const }
              : !allHeaders && col === 0 && rowIndex > 0 && rowCells.length > 1
                ? { scope: "Row" as const }
                : {}),
            ids,
          });
        }
      }
      for (let c = col; c < Math.min(col + cs, MAX_GRID_COLUMNS); c++) {
        if (rs > 1) next[c] = Math.max(next[c] ?? 0, rs - 1);
      }
      col += cs;
      if (col > MAX_GRID_COLUMNS) break;
    }
    rowPages.push(rowPage);
    covered = next;
  }
  const known = rowPages.filter((p): p is number => p !== undefined);
  const severalPages = new Set(known).size > 1;
  for (const { rowIndex, ...cell } of pending) {
    // Only counted when every row up to here has a known page and the cell is
    // on its row's page: otherwise the number would be a guess.
    if (
      severalPages &&
      cell.page !== undefined &&
      rowPages[rowIndex] === cell.page &&
      !rowPages.slice(0, rowIndex + 1).includes(undefined)
    ) {
      const n = rowPages.slice(0, rowIndex + 1).filter((p) => p === cell.page).length;
      // On the table's first page the two counts are the same number.
      if (n !== cell.row) cell.rowOnPage = n;
    }
    cells.push(cell);
  }
  return { cells, ...(known.length > 0 ? { firstPage: known[0] } : {}) };
}

/**
 * The position of each structure element named in `wanted`, in the order a
 * reader meets them. Objects are stored in any order: a real report kept its
 * three tables backwards, and its "Table 1" was the author's Table 3.
 */
export function structReadingOrder(
  root: any,
  objects: any,
  wanted: ReadonlySet<string>,
): Map<string, number> {
  const order = new Map<string, number>();
  if (!root || typeof root !== "object" || wanted.size === 0) return order;
  const seen = new Set<unknown>();
  const stack: unknown[] = [root["/K"]];
  for (let visits = 0; stack.length > 0 && visits < 500_000; visits++) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) stack.push(node[i]);
      continue;
    }
    let x: any = node;
    if (typeof node === "string") {
      const ref = normRef(node);
      x = resolveRef(ref, objects);
      if (wanted.has(ref) && !order.has(ref)) order.set(ref, order.size);
    }
    if (!x || typeof x !== "object" || seen.has(x)) continue;
    seen.add(x);
    if (x["/K"] !== undefined) stack.push(x["/K"]);
  }
  return order;
}

/** Text from the document, made fit to quote inside one line of a report. */
export function quotable(text: string, max: number): string {
  const clean = text
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/gu, "")
    .trim();
  const chars = [...clean];
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : clean;
}
