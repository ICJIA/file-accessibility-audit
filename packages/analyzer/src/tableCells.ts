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

/** Work left for one DOCUMENT, shared by all its tables: every row entry, node
 *  and content leaf costs one, whether or not it turns out to be a cell. Far
 *  above any real report (a 20-page table is about 5,000). */
export interface WorkBudget {
  left: number;
}
export const MAX_DOCUMENT_WORK = 400_000;
export const documentBudget = (): WorkBudget => ({ left: MAX_DOCUMENT_WORK });

/** A table inside a cell holds other people's cells: never read as part of
 *  this one. The policy says data cells are not quoted. */
const NOT_THIS_CELL: ReadonlySet<string | null> = new Set(["/Table", "/TR", "/TD", "/TH"]);

/** The content of one element: pdf.js ids, and the page of the first. */
export function contentOf(
  node: unknown,
  inheritedPage: unknown,
  r: CellReader,
  budget: WorkBudget = documentBudget(),
): { ids: string[]; pages: number[] } {
  const ids: string[] = [];
  const pages: number[] = [];
  const seen = new Set<unknown>();
  let visits = 0;
  const spent = (): boolean => {
    visits += 1;
    budget.left -= 1;
    return visits > MAX_CONTENT_NODES || budget.left < 0;
  };
  const leaf = (pageRef: unknown, mcid: unknown): void => {
    if (ids.length < MAX_CELL_IDS) {
      const id = r.contentId(pageRef, mcid);
      if (id) ids.push(id);
    }
    const page = typeof pageRef === "string" ? r.pageNumber(normRef(pageRef)) : undefined;
    if (page !== undefined && !pages.includes(page)) pages.push(page);
  };
  /** False when the work is spent: nothing more is read. */
  const walk = (n: unknown, pg: unknown, depth: number): boolean => {
    if (depth > 15) return true;
    if (spent()) return false;
    const x = r.resolve(n);
    if (!x || typeof x !== "object" || seen.has(x)) return true;
    seen.add(x);
    if (depth > 0 && NOT_THIS_CELL.has(r.tag(x))) return true;
    const page = typeof x["/Pg"] === "string" ? x["/Pg"] : pg;
    const k = x["/K"];
    for (const kid of Array.isArray(k) ? k : k === undefined ? [] : [k]) {
      if (typeof kid === "number") {
        if (spent()) return false;
        leaf(page, kid);
      } else if (kid && typeof kid === "object" && kid["/MCID"] !== undefined) {
        if (spent()) return false;
        leaf(typeof kid["/Pg"] === "string" ? kid["/Pg"] : page, kid["/MCID"]);
      } else if (!walk(kid, page, depth + 1)) return false;
    }
    return true;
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
  budget: WorkBudget = documentBudget(),
): { cells: HeaderCellLocation[]; firstPage?: number; rowPages: Array<number | undefined> } {
  const cells: HeaderCellLocation[] = [];
  /** For each column, how many more rows a cell above still covers. */
  let covered: number[] = [];
  const rowPages: Array<number | undefined> = [];
  const pending: Array<HeaderCellLocation & { rowIndex: number }> = [];
  const rowsSeen = new Set<unknown>();
  /** What each cell object says, read once however often it is listed. */
  const facts = new Map<
    unknown,
    { tag: string | null; cs: number; rs: number; scoped: boolean; fresh: boolean }
  >();
  const factsOf = (cell: unknown) => {
    const obj = r.resolve(cell);
    const known = facts.get(obj);
    if (known) return known;
    const tag = r.tag(cell);
    const isCell = tag === "/TH" || tag === "/TD";
    const f = {
      tag,
      cs: isCell ? Math.min(r.span(cell, "/ColSpan"), MAX_GRID_COLUMNS) : 1,
      rs: isCell ? Math.min(r.span(cell, "/RowSpan"), MAX_GRID_ROWS) : 1,
      scoped: tag === "/TH" && r.hasScope(cell),
      fresh: true,
    };
    facts.set(obj, f);
    return f;
  };
  for (const [rowIndex, tr] of trNodes.slice(0, MAX_GRID_ROWS).entries()) {
    if (budget.left <= 0) break;
    budget.left -= 1;
    const rowObj = r.resolve(tr);
    // The same row or cell listed again is not another one (analyzeTable's
    // own walk counts it once).
    if (!rowObj || rowsSeen.has(rowObj)) {
      rowPages.push(undefined);
      continue;
    }
    rowsSeen.add(rowObj);
    const kids = rowObj?.["/K"];
    const pageRef = typeof rowObj?.["/Pg"] === "string" ? rowObj["/Pg"] : tablePage;
    const rowCells: unknown[] = [];
    for (const c of Array.isArray(kids) ? kids : kids === undefined ? [] : [kids]) {
      budget.left -= 1;
      if (budget.left <= 0) break;
      const { tag } = factsOf(c);
      if (tag === "/TH" || tag === "/TD") rowCells.push(c);
    }
    const allHeaders = rowCells.length > 1 && rowCells.every((c) => factsOf(c).tag === "/TH");
    const next = covered.map((n) => Math.max(0, n - 1));
    let col = 0;
    let rowPage: number | undefined;
    for (const cell of rowCells) {
      while ((covered[col] ?? 0) > 0) col++;
      const fact = factsOf(cell);
      const { cs, rs } = fact;
      const again = !fact.fresh;
      fact.fresh = false;
      const needsIds =
        !again && pending.length < MAX_CELL_LOCATIONS && fact.tag === "/TH" && !fact.scoped;
      // The page of a row is the page of its first cell that has content.
      if ((!again && rowPage === undefined) || needsIds) {
        const { ids, pages } = contentOf(cell, pageRef, r, budget);
        rowPage ??= pages[0];
        if (needsIds) {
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
      for (let c = col; rs > 1 && c < Math.min(col + cs, MAX_GRID_COLUMNS); c++) {
        next[c] = Math.max(next[c] ?? 0, rs - 1);
      }
      col += cs;
      if (col > MAX_GRID_COLUMNS || budget.left <= 0) break;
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
  return { cells, rowPages, ...(known.length > 0 ? { firstPage: known[0] } : {}) };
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
