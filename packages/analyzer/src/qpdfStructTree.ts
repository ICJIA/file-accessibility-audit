/**
 * Pure PDF structure-tree walkers used by qpdfService.ts's JSON-object-graph
 * analysis: reference normalization/resolution, the RoleMap tag mapper, and
 * the table/heading tree walkers. Nothing here spawns a process or touches
 * the filesystem — nested-table detection, document-order heading
 * collection, and per-table structural analysis (headers, scope, row
 * structure, nesting, captions, column consistency, header associations)
 * operate purely on the already-parsed `qpdf --json` object map.
 *
 * Extracted verbatim from qpdfService.ts in the v1.34.0 structural split.
 * qpdfService.ts re-exports TableAnalysis (imported directly by some tests)
 * and imports the walker functions back for its own object-graph walk and
 * post-processing passes.
 */

import {
  contentOf,
  locateUnscopedHeaders,
  documentBudget,
  type WorkBudget,
  type CellReader,
  type HeaderCellLocation,
} from "./tableCells.js";

export interface TableAnalysis {
  hasHeaders: boolean;
  headerCount: number;
  dataCellCount: number;
  hasScope: boolean;
  scopeMissingCount: number;
  hasRowStructure: boolean;
  rowCount: number;
  hasNestedTable: boolean;
  hasCaption: boolean;
  hasConsistentColumns: boolean | null;
  columnCounts: number[];
  /** True when the header-to-data relationship is determinable from the
   *  table's SHAPE alone — headers confined to one axis (a single header row,
   *  or a single header column), no spanned cells, consistent columns.
   *
   *  This is the WCAG-vs-PDF/UA line, drawn where the standards actually draw
   *  it (2026-08-29). WCAG 1.3.1 asks that relationships be *programmatically
   *  determinable*; in a plain one-header-row grid a marked <TH> row already
   *  makes them so, and /Scope adds nothing a screen reader needs. PDF/UA
   *  requires /Scope regardless. So a missing /Scope on a table like this is a
   *  PDF/UA readiness item, not a legal failure, and must not move the grade.
   *  When headers run along BOTH axes, or cells span, the association is NOT
   *  determinable without /Scope or /Headers — and then it is a real 1.3.1
   *  failure and is scored. */
  simpleHeaderLayout: boolean;
  /** The table has <TH> cells, but none where a header is: none in the first
   *  row (after any one-cell title rows) and none starting a row of data
   *  cells (2026-12-04). A lone <TH> in the last cell, or a totals row tagged
   *  <TH>, labels no column and no row — the table has no header structure,
   *  and is scored as a table without header cells. False when the table has
   *  no <TR> rows (position unknown). Absent on stored payloads. */
  headersMisplaced?: boolean;
  /** The header cells sit on ONE edge and every one of them carries the Scope
   *  of the OTHER edge: a top row of headers all marked Scope "Row" (so each
   *  claims to label the first row, and no column has a header), or a first
   *  column of headers all marked "Column" (2026-12-04). An explicit Scope
   *  overrides what the table's shape suggests, so the association a screen
   *  reader is given is wrong. Absent on stored payloads. */
  scopeWrongDirection?: boolean;
  hasHeaderAssociation: boolean;
  /** The first marked-content ids of the table's cells, in structure order,
   *  in pdf.js's own form ("p12R_mc3" — page object, then MCID), so the
   *  scorer can find this table's region on the page in the pdf.js pass and
   *  ask whether anything is DRAWN there (2026-10-06). Capped; optional for
   *  stored payloads. */
  contentIds?: string[];
  /** Header cells with no Scope, placed (tableCells.ts). Never read by a
   *  score. Absent when the table has none, and on stored payloads. */
  unscopedCells?: HeaderCellLocation[];
  /** The page the table's first row is on, when the file says. */
  firstPage?: number;
  /** pdf.js ids of the caption's text. */
  captionIds?: string[];
  /** When the rows do not all span the same number of grid columns: the
   *  number most rows span, and the rows that differ (1-based, with the page
   *  of each where the file says), at most MAX_UNEVEN_ROWS of them
   *  (2026-12-03). For the report's "Where to fix it"; never read by a score. */
  usualColumns?: number;
  unevenRows?: Array<{ row: number; columns: number; page?: number }>;
  unevenRowCount?: number;
}

/** How many odd rows of one table are named one by one. */
export const MAX_UNEVEN_ROWS = 25;

/** pdf.js's marked-content id for an MCID on the page whose object reference
 *  is `pageRef` ("12 0 R" → "p12R_mc3"; a non-zero generation "12 2 R" →
 *  "p12R2_mc3"), or null when the reference is not one. */
export function pdfjsContentId(pageRef: unknown, mcid: unknown): string | null {
  if (typeof pageRef !== "string" || typeof mcid !== "number" || !Number.isInteger(mcid)) {
    return null;
  }
  const m = /^\s*(\d+)\s+(\d+)\s+R\s*$/.exec(pageRef.replace(/^obj:/, ""));
  if (!m) return null;
  return `p${m[1]}R${m[2] === "0" ? "" : m[2]}_mc${mcid}`;
}

const MAX_TABLE_CONTENT_IDS = 24;
const MAX_CELL_ATTRIBUTES = 32;
/** Header cells whose Scope is read for scopeWrongDirection. A table with more
 *  is not judged on it. */
const MAX_HEADER_SCOPES = 2000;

// Normalize an object-map KEY to the reference-VALUE form: qpdf JSON v2 keys
// the object map as "obj:N 0 R" while indirect-reference values inside
// objects are "N 0 R". Every comparison between a map key and a value ref
// must go through this, or it silently never matches on qpdf ≥ 11.
export function normRef(r: string): string {
  return r.replace(/^obj:/, "");
}

// Resolve a ref like "9 0 R" to its object, trying both "obj:9 0 R" and "9 0 R" key formats
export function resolveRef(ref: string, objects: any): any {
  if (!ref || typeof ref !== "string") return null;
  return objects[ref] ?? objects[`obj:${ref}`] ?? null;
}

/**
 * Write a list of children that is its own object (`/K 30 0 R`, where object 30
 * is an array or a content number) back into the element, in place. That form
 * is legal and means the same, but no walk of the tag tree read it: every tag
 * below it looked like a leftover (red/blue review, 2027-01-01).
 *
 * Each list is given to ONE element. A tag has one parent, so no real file
 * shares a list, and a made-up one that shared a long list among thousands of
 * elements would make every walk read it thousands of times.
 */
export function inlineIndirectKids(objects: Record<string, any>): void {
  const given = new Set<string>();
  const seen = new Set<any>();
  const queue: any[] = Object.values(objects);
  while (queue.length > 0) {
    const o = queue.pop();
    if (!o || typeof o !== "object" || seen.has(o)) continue;
    seen.add(o);
    if (Array.isArray(o)) {
      // A list of children: the ones written in place have lists of their own.
      for (const kid of o) if (kid && typeof kid === "object") queue.push(kid);
      continue;
    }
    // The tag tree's root may be written inside the catalog.
    if (o["/StructTreeRoot"]) queue.push(o["/StructTreeRoot"]);
    const kids = o["/K"];
    if (typeof kids === "string" && /^(obj:)?\d+ \d+ R$/.test(kids)) {
      const target = resolveRef(kids, objects);
      if (typeof target === "number") o["/K"] = target;
      else if (Array.isArray(target) && !given.has(normRef(kids))) {
        given.add(normRef(kids));
        o["/K"] = target;
      }
    }
    if (o["/K"] && typeof o["/K"] === "object") queue.push(o["/K"]);
  }
}

/**
 * Every structure element actually reachable from the structure-tree root, by
 * walking /K transitively.
 *
 * WHY THIS AND NOT A BACK-POINTER TEST (2026-08-28): orphan pruning used to
 * ask, of each element alone, "does it carry a /P, or does some /K name it?"
 * That is true of an element inside a subtree that is ITSELF detached, and
 * such subtrees are common leftovers from editors that assemble or replace
 * pages (Canva, InDesign, Word round-trips). coltons-task-force-2025-A0.pdf
 * carries a <Part> with no /P that nothing names, holding two <Figure>
 * elements that point back to it: each figure looked reachable, the subtree
 * hangs off nothing, and the document lost a grade for two images that are on
 * no page, in no ParentTree, and reachable by no screen reader. Its author
 * said the figures "aren't in the text" and she was right.
 *
 * Reachability is a property of the path to the root, so it is computed from
 * the root. Iterative and visited-guarded: a malformed tree can contain
 * cycles, and a large report has tens of thousands of nodes.
 */
export function collectLiveStructRefs(
  root: any,
  objects: any,
  /** Added to and returned; what is already in it is not walked again. */
  live: Set<string> = new Set<string>(),
  /** An element this says yes to is reached, and what is in it is not. */
  stopAt: (element: any) => boolean = () => false,
): Set<string> {
  if (!root || typeof root !== "object") return live;
  const queue: unknown[] = [root["/K"]];
  let visits = 0;
  while (queue.length > 0 && visits < MAX_LIVE_STRUCT_NODES) {
    const node = queue.pop();
    visits++;
    if (node === null || node === undefined) continue;
    if (Array.isArray(node)) {
      for (const child of node) queue.push(child);
      continue;
    }
    if (typeof node === "string" && /^(obj:)?\d+ \d+ R$/.test(node)) {
      const ref = normRef(node);
      if (live.has(ref)) continue; // also the cycle guard
      live.add(ref);
      const resolved = resolveRef(ref, objects);
      if (
        resolved &&
        typeof resolved === "object" &&
        resolved["/K"] !== undefined &&
        !stopAt(resolved)
      ) {
        queue.push(resolved["/K"]);
      }
      continue;
    }
    // An inline kid dictionary: no ref of its own, but its children count.
    if (typeof node === "object" && (node as any)["/K"] !== undefined && !stopAt(node)) {
      queue.push((node as any)["/K"]);
    }
    // Anything else (an MCID integer, an /MCR or /OBJR dict) is content, not a
    // structure element, and needs no entry here.
  }
  return live;
}

/** Bound on the reachability walk — far above any real document's tag count,
 *  so it never truncates a genuine tree, and finite on a malformed one. */
const MAX_LIVE_STRUCT_NODES = 500_000;

/**
 * The document catalog: the object the trailer's /Root names.
 *
 * A file can hold more than one object that calls itself a catalog — an
 * earlier one left behind by an incremental save, or one planted there — and
 * only the trailer's is the document's. `known` is false when the object map
 * carries no trailer at all (the parser's unit fixtures, which pass bare
 * object maps); the first /Type /Catalog object is then returned, as before.
 */
export function findCatalog(objects: Record<string, any>): { catalog: any | null; known: boolean } {
  const trailer = objects["trailer"];
  const rootRef = trailer && typeof trailer === "object" ? trailer["/Root"] : undefined;
  if (typeof rootRef === "string") {
    const resolved = resolveRef(rootRef, objects);
    if (resolved && typeof resolved === "object") return { catalog: resolved, known: true };
  } else if (rootRef && typeof rootRef === "object") {
    return { catalog: rootRef, known: true };
  }
  for (const obj of Object.values(objects)) {
    const o = obj as any;
    if (o && typeof o === "object" && o["/Type"] === "/Catalog")
      return { catalog: o, known: false };
  }
  return { catalog: null, known: false };
}

/**
 * Locate the structure tree root.
 *
 * The Catalog's /StructTreeRoot entry is the ONLY pointer to it, and it may
 * be either an indirect reference OR a DIRECT dictionary written inline in the
 * Catalog. Scanning top-level objects for /Type == /StructTreeRoot — which is
 * what every walker used to do — cannot see the inline form at all, because
 * the dictionary is nested inside the Catalog and is never its own entry in
 * the object map. The symptom was a real, populated tree reported as depth 0
 * with no headings and no MCIDs.
 *
 * A tree the catalog does not name is not the document's (2026-12-04). Until
 * then any object with /Type /StructTreeRoot was accepted when the catalog
 * named none, so a file whose tags had been removed by a later save — the old
 * tree still in its bytes — or a file with a tag tree simply left unattached,
 * was graded as a fully tagged document: 100/A for a file no screen reader
 * can find a single tag in. The top-level scan survives only for an object
 * map with no catalog in it at all, which no real PDF is.
 */
export function findStructTreeRoot(objects: Record<string, any>): any | null {
  const { catalog } = findCatalog(objects);
  if (catalog) {
    const raw = catalog["/StructTreeRoot"];
    if (typeof raw === "string") {
      const resolved = resolveRef(raw, objects);
      return resolved && typeof resolved === "object" ? resolved : null;
    }
    return raw && typeof raw === "object" ? raw : null;
  }
  for (const obj of Object.values(objects)) {
    if ((obj as any)?.["/Type"] === "/StructTreeRoot") return obj;
  }
  return null;
}

/** The standard structure types of ISO 32000-1 §14.8.4 (Table 333–338 —
 *  grouping, block, inline, illustration, and ruby/warichu types). Used by
 *  the RoleMap-validity census: a custom /S value whose RoleMap chain does
 *  not END on one of these is invisible semantics to assistive technology
 *  (Matterhorn 02-001). "/Artifact" is included pragmatically: it is not a
 *  structure type in the spec's table, but real-world trees carry it and it
 *  must not be reported as an unmapped custom tag. */
export const STANDARD_STRUCT_TYPES: ReadonlySet<string> = new Set(
  [
    "Document",
    "Part",
    "Art",
    "Sect",
    "Div",
    "BlockQuote",
    "Caption",
    "TOC",
    "TOCI",
    "Index",
    "NonStruct",
    "Private",
    "P",
    "H",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "L",
    "LI",
    "Lbl",
    "LBody",
    "Table",
    "TR",
    "TH",
    "TD",
    "THead",
    "TBody",
    "TFoot",
    "Span",
    "Quote",
    "Note",
    "Reference",
    "BibEntry",
    "Code",
    "Link",
    "Annot",
    "Ruby",
    "RB",
    "RT",
    "RP",
    "Warichu",
    "WT",
    "WP",
    "Figure",
    "Formula",
    "Form",
    "Artifact",
  ].map((t) => `/${t}`),
);

/**
 * Resolve a tag through the RoleMap TRANSITIVELY. ISO 32000-1 permits a
 * RoleMap entry to target another mapped type (Custom → MyPara → P), and
 * authoring tools emit such chains — single-hop resolution (the behavior
 * through v1.91.0) left the INTERMEDIATE name, so chained headings, tables,
 * lists, and figures silently vanished from every census that keyed on the
 * standard tag. The walk is cycle-guarded: a circular map (Matterhorn
 * 02-003) stops at the first revisited name and returns the tag reached so
 * far — the circularity itself is reported separately by the parser's
 * RoleMap-validity census, never inferred here.
 */
export function mapToStandardTag(
  tag: string | null | undefined,
  roleMap: Record<string, string>,
): string | null {
  if (!tag) return null;
  let current = tag;
  const seen = new Set<string>();
  // RB-1 (v1.94.0 red/blue): the hop cap bounds a HOSTILE RoleMap authored
  // as one enormous chain — without it, resolution is O(chain length) per
  // struct element in the main Express process. Real chains are 2–3 hops;
  // 32 is beyond anything an authoring tool emits, and a chain cut short
  // resolves to a non-standard name, which the validity census then reports.
  const MAX_HOPS = 32;
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const next = roleMap[current];
    if (next === undefined || seen.has(current)) break;
    seen.add(current);
    current = next;
  }
  return current;
}

// Walk a /Table struct element's subtree and record the object refs of any
// DESCENDANT /Table elements (nested tables). Only ref-string children can be
// top-level objects in the map, so only those need to be recorded for the
// nested-table filter; inline nested tables are never top-level candidates.
export function collectDescendantTableRefs(
  tableObj: any,
  objects: Record<string, any>,
  roleMap: Record<string, string>,
  out: Set<string>,
): void {
  const visited = new Set<any>();
  const walk = (node: any, depth: number): void => {
    if (depth > 50 || !node || typeof node !== "object") return;
    if (visited.has(node)) return;
    visited.add(node);
    const kids = node["/K"];
    if (kids === undefined || kids === null) return;
    const items = Array.isArray(kids) ? kids : [kids];
    for (const item of items) {
      if (typeof item === "number") continue;
      if (item && typeof item === "object" && item["/MCID"] !== undefined) continue;
      if (typeof item === "string") {
        const child = resolveRef(item, objects);
        if (!child) continue;
        if (mapToStandardTag(child["/S"], roleMap) === "/Table") out.add(item);
        walk(child, depth + 1);
      } else if (item && typeof item === "object") {
        // Inline child: can't be a top-level candidate, but recurse so a
        // ref-based nested table deeper inside it is still found.
        walk(item, depth + 1);
      }
    }
  };
  walk(tableObj, 0);
}

// Walk the structure tree from StructTreeRoot in document (reading) order and
// return headings in that order. Mirrors the heading detection in the flat
// object scan (mapToStandardTag + H/H1–H6) but preserves /K traversal order.
// Returns [] when there is no StructTreeRoot or no reachable headings, letting
// the caller keep the flat-scan result as a fallback.
export function collectHeadingsInOrder(
  objects: Record<string, any>,
  roleMap: Record<string, string>,
): Array<{ level: string; tag: string }> {
  const root = findStructTreeRoot(objects);
  if (!root) return [];

  const headings: Array<{ level: string; tag: string }> = [];
  const visited = new Set<any>();
  const walk = (node: any, depth: number): void => {
    if (depth > 200 || !node || typeof node !== "object") return;
    if (visited.has(node)) return;
    visited.add(node);

    const rawS = node["/S"];
    if (typeof rawS === "string") {
      const tag = mapToStandardTag(rawS, roleMap);
      if (tag === "/H" || /^\/H[1-6]$/.test(tag || "")) {
        headings.push({ level: tag!.replace("/", ""), tag: rawS });
      }
    }

    const kids = node["/K"];
    if (kids === undefined || kids === null) return;
    const items = Array.isArray(kids) ? kids : [kids];
    for (const item of items) {
      if (typeof item === "number") continue;
      if (item && typeof item === "object" && item["/MCID"] !== undefined) continue;
      if (typeof item === "string") {
        const child = resolveRef(item, objects);
        if (child) walk(child, depth + 1);
      } else if (item && typeof item === "object") {
        walk(item, depth + 1);
      }
    }
  };
  walk(root, 0);
  return headings;
}

export function analyzeTable(
  tableObj: any,
  objects: any,
  roleMap: Record<string, string> = {},
  pageNumber: (pageRef: string) => number | undefined = () => undefined,
  budget: WorkBudget = documentBudget(),
): TableAnalysis {
  const result: TableAnalysis = {
    hasHeaders: false,
    headerCount: 0,
    dataCellCount: 0,
    hasScope: false,
    scopeMissingCount: 0,
    hasRowStructure: false,
    rowCount: 0,
    hasNestedTable: false,
    hasCaption: false,
    hasConsistentColumns: null,
    columnCounts: [],
    simpleHeaderLayout: false,
    hasHeaderAssociation: false,
    contentIds: [],
  };

  const kids = tableObj["/K"];
  if (!kids) return result;

  // Resolve a node that may be a ref string or inline object
  const resolve = (node: any): any => {
    if (typeof node === "string") return resolveRef(node, objects);
    return node && typeof node === "object" ? node : null;
  };

  // Resolve an attribute VALUE that may itself be an indirect reference.
  //
  // ISO 32000 lets ANY value be indirect, and real exporters use that freely:
  // Word writes /Scope, /ColSpan and /RowSpan as references to shared scalar
  // objects (`/Scope 65 0 R` → `/Column`) so that repeated values are stored
  // once. Resolving only the containing /A dictionary and then reading the
  // key straight out of it yields the literal string "65 0 R" — which is not
  // "/Column", and not a number.
  //
  // That cost a correctly built DoIT syllabus TWO false findings at once
  // (2026-08-29): all 19 of its scoped headers reported as "missing Scope",
  // and its properly spanned 7x3 table reported as having inconsistent
  // columns, because every span read as 1. The RowSpan carry-over below was
  // right all along — it was being fed 1s.
  //
  // Falls back to the ORIGINAL value when a reference cannot be resolved: a
  // dangling ref still proves the key was written, which is what presence
  // checks like /Headers ask. (For /Scope the unresolved string simply is not
  // a valid scope name, so it still reads as unscoped — correct either way.)
  const derefValue = (v: any): any => {
    if (typeof v !== "string" || !/^\d+\s+\d+\s+R$/.test(v)) return v;
    const resolved = resolveRef(v, objects);
    return resolved === undefined || resolved === null ? v : resolved;
  };

  // Attributes can ALSO be attached BY CLASS: an element names a class in /C,
  // and the structure tree root's /ClassMap maps that name to an attribute
  // dictionary (or an array of them). That is the third legal route, beside
  // an inline /A dictionary and a reference to one — and nothing exercised it
  // until scripts/encoding-invariance.ts did on its first run (2026-08-29),
  // where a table scoped entirely through a class map scored 89/B instead of
  // 100/A. Resolved lazily: only a document that actually uses /C pays for
  // the structure-tree-root lookup.
  let classMapCache: Record<string, any> | null = null;
  const classMap = (): Record<string, any> => {
    if (classMapCache) return classMapCache;
    const root = findStructTreeRoot(objects);
    const cm = root ? resolve(root["/ClassMap"]) : null;
    const resolvedMap: Record<string, any> = cm && typeof cm === "object" ? cm : {};
    classMapCache = resolvedMap;
    return resolvedMap;
  };

  /** Every attribute dictionary that applies to a node: /A (an inline dict, a
   *  reference, or an array of either) plus any classes named in /C. */
  const attrDictsOf = (resolved: any): any[] => {
    const out: any[] = [];
    const push = (a: any) => {
      const r = resolve(a);
      if (r && typeof r === "object") out.push(r);
    };
    const attrs = resolved["/A"];
    // A cell has a handful of these. The bound is for a file built to be slow.
    if (Array.isArray(attrs)) attrs.slice(0, MAX_CELL_ATTRIBUTES).forEach(push);
    else if (attrs) push(attrs);
    const cls = resolved["/C"];
    const names = Array.isArray(cls) ? cls : cls ? [cls] : [];
    for (const n of names.slice(0, MAX_CELL_ATTRIBUTES)) {
      if (typeof n === "string") push(classMap()[n]);
    }
    return out;
  };

  // Get the tag of a node
  const getTag = (node: any): string | null => {
    const resolved = resolve(node);
    return mapToStandardTag(resolved?.["/S"] || null, roleMap);
  };

  // Check if a TH node has a /Scope attribute.
  //
  // ISO 32000-1 Table 384 defines THREE legal values — Row, Column, and
  // **Both** — and this accepted only two until 2026-08-29. /Both is the
  // correct markup for the corner header of a cross-tab table, the cell that
  // labels its row AND its column, so the files most carefully marked up were
  // the ones penalised: a DoIT reference document with all seven headers
  // scoped (three Row, three Column, one Both) was docked 89/B, because
  // hasScope requires EVERY header to qualify and one /Both failed the test.
  // Matched by the advice copy in scoring/pdf.ts, which used to steer authors
  // away from /Both — both fixed together.
  const SCOPE_VALUES = new Set(["/column", "/row", "/both"]);
  const hasNodeScope = (node: any): boolean => {
    const resolved = resolve(node);
    if (!resolved) return false;
    return attrDictsOf(resolved).some((r) => {
      const scope = derefValue(r["/Scope"]);
      // Case-folded: the value is a PDF name, and viewers treat names as
      // case-sensitive, but an exporter writing /column should be read as
      // scoped rather than silently reported as missing.
      return typeof scope === "string" && SCOPE_VALUES.has(scope.toLowerCase());
    });
  };

  /** A header cell's Scope, lower-cased ("/row", "/column", "/both"), or
   *  null when it has none. */
  const scopeOfNode = (node: any): string | null => {
    const resolved = resolve(node);
    if (!resolved) return null;
    for (const r of attrDictsOf(resolved)) {
      const scope = derefValue(r["/Scope"]);
      if (typeof scope === "string" && SCOPE_VALUES.has(scope.toLowerCase()))
        return scope.toLowerCase();
    }
    return null;
  };

  // Check if a TD node has /Headers association
  const hasNodeHeaders = (node: any): boolean => {
    const resolved = resolve(node);
    if (!resolved) return false;
    if (derefValue(resolved["/Headers"])) return true;
    return attrDictsOf(resolved).some((r) => !!derefValue(r["/Headers"]));
  };

  // Read a cell's /ColSpan or /RowSpan. Spans live in the cell's /A
  // attribute dict(s) per ISO 32000 (owner /Table); accept a direct key too
  // for leniency, mirroring hasNodeScope. Defaults to 1.
  const spanOf = (cellNode: any, key: "/ColSpan" | "/RowSpan"): number => {
    const resolved = resolve(cellNode);
    if (!resolved) return 1;
    let v: any = derefValue(resolved[key]);
    if (v === undefined) {
      for (const r of attrDictsOf(resolved)) {
        const candidate = derefValue(r[key]);
        if (candidate !== undefined) {
          v = candidate;
          break;
        }
      }
    }
    return typeof v === "number" && v >= 1 ? Math.floor(v) : 1;
  };

  // Walk the table subtree collecting all signals in a single pass.
  // `visited` is required for both correctness and cost: a /K entry may name
  // an ancestor (cycle) or a shared child (DAG), and without it every PATH
  // through the graph is re-expanded — counting the same cells once per path
  // and turning a handful of objects into exponential work. Matches the guard
  // collectDescendantTableRefs/collectHeadingsInOrder already use.
  const visited = new Set<any>();
  const contentIds = result.contentIds!;
  const addContentId = (pageRef: unknown, mcid: unknown): void => {
    if (contentIds.length >= MAX_TABLE_CONTENT_IDS) return;
    const id = pdfjsContentId(pageRef, mcid);
    if (id) contentIds.push(id);
  };
  const walk = (node: any, depth: number, inheritedPage: unknown = null): void => {
    if (depth > 15 || !node) return;
    const resolved = resolve(node);
    if (!resolved) return;
    if (visited.has(resolved)) return;
    visited.add(resolved);
    const tag = getTag(resolved);
    const page = typeof resolved["/Pg"] === "string" ? resolved["/Pg"] : inheritedPage;

    if (tag === "/TH") {
      result.headerCount++;
      if (hasNodeScope(resolved)) {
        result.hasScope = true;
      } else {
        result.scopeMissingCount++;
      }
    }
    if (tag === "/TD") {
      result.dataCellCount++;
      if (hasNodeHeaders(resolved)) {
        result.hasHeaderAssociation = true;
      }
    }
    if (tag === "/Table" && depth > 0) {
      result.hasNestedTable = true;
    }
    if (tag === "/Caption") {
      result.hasCaption = true;
    }

    // Recurse into children
    const childKids = resolved["/K"];
    if (!childKids) return;
    const items = Array.isArray(childKids) ? childKids : [childKids];
    for (const item of items) {
      if (typeof item === "number") {
        addContentId(page, item);
        continue;
      }
      if (item && typeof item === "object" && item["/MCID"] !== undefined) {
        addContentId(typeof item["/Pg"] === "string" ? item["/Pg"] : page, item["/MCID"]);
        continue;
      }
      walk(item, depth + 1, page);
    }
  };

  // Walk the entire table subtree
  walk(tableObj, 0);

  result.hasHeaders = result.headerCount > 0;
  // hasScope is true only when ALL TH have scope
  if (result.headerCount > 0 && result.scopeMissingCount === 0) {
    result.hasScope = true;
  } else {
    result.hasScope = false;
    if (result.headerCount === 0) result.scopeMissingCount = 0;
  }

  // Check row structure: direct children of table should be TR (or THead/TBody/TFoot containing TR)
  const directKids = Array.isArray(kids) ? kids : [kids];
  let trCount = 0;
  for (const kid of directKids) {
    const tag = getTag(kid);
    if (tag === "/TR") trCount++;
    if (tag === "/THead" || tag === "/TBody" || tag === "/TFoot") {
      // Check for TR inside section
      const sectionResolved = resolve(kid);
      const sectionKids = sectionResolved?.["/K"];
      if (sectionKids) {
        const sItems = Array.isArray(sectionKids) ? sectionKids : [sectionKids];
        for (const s of sItems) {
          if (getTag(s) === "/TR") trCount++;
        }
      }
    }
  }
  result.rowCount = trCount;
  result.hasRowStructure = trCount > 0;

  // Column consistency: effective grid columns per TR, honoring /ColSpan and
  // /RowSpan. A cell with /ColSpan n occupies n columns in its row; a cell
  // with /RowSpan m also occupies its column(s) in the following m-1 rows
  // (tracked via carryover). Counting raw cells instead flagged correctly
  // spanned tables as "inconsistent column counts".
  const trNodes: any[] = [];
  for (const kid of directKids) {
    const tag = getTag(kid);
    if (tag === "/TR") {
      trNodes.push(kid);
    } else if (tag === "/THead" || tag === "/TBody" || tag === "/TFoot") {
      const sectionResolved = resolve(kid);
      const sectionKids = sectionResolved?.["/K"];
      if (sectionKids) {
        const sItems = Array.isArray(sectionKids) ? sectionKids : [sectionKids];
        for (const s of sItems) {
          if (getTag(s) === "/TR") trNodes.push(s);
        }
      }
    }
  }

  const reader: CellReader = {
    tag: (n) => getTag(n),
    span: spanOf,
    hasScope: hasNodeScope,
    resolve,
    contentId: pdfjsContentId,
    pageNumber,
  };
  const located = locateUnscopedHeaders(trNodes, tableObj["/Pg"], reader, budget);
  if (located.cells.length > 0) result.unscopedCells = located.cells;
  if (located.firstPage !== undefined) result.firstPage = located.firstPage;
  for (const kid of directKids) {
    if (getTag(kid) !== "/Caption") continue;
    const { ids } = contentOf(kid, tableObj["/Pg"], reader, budget);
    if (ids.length > 0) result.captionIds = ids;
    break;
  }

  // Header geometry, for simpleHeaderLayout (see the field's comment).
  const headerRowIdx = new Set<number>();
  const headerColIdx = new Set<number>();
  let anySpannedCell = false;
  // Per row, for headersMisplaced and scopeWrongDirection: how many cells,
  // how many of them headers, and whether the row STARTS with a header.
  const rowShape: Array<{ cells: number; headers: number; startsWithHeader: boolean }> = [];
  const headerScopes: Array<string | null> = [];

  let rowSpanCarry: Array<{ rowsLeft: number; cols: number }> = [];
  for (const [rowIdx, trNode] of trNodes.entries()) {
    let effectiveCols = rowSpanCarry.reduce((sum, c) => sum + c.cols, 0);
    rowSpanCarry = rowSpanCarry
      .map((c) => ({ rowsLeft: c.rowsLeft - 1, cols: c.cols }))
      .filter((c) => c.rowsLeft > 0);

    const trResolved = resolve(trNode);
    const rowKids = trResolved?.["/K"];
    const shape = { cells: 0, headers: 0, startsWithHeader: false };
    rowShape.push(shape);
    if (rowKids) {
      const items = Array.isArray(rowKids) ? rowKids : [rowKids];
      for (const item of items) {
        const tag = getTag(item);
        if (tag !== "/TH" && tag !== "/TD") continue;
        const colSpan = spanOf(item, "/ColSpan");
        const rowSpan = spanOf(item, "/RowSpan");
        if (colSpan > 1 || rowSpan > 1) anySpannedCell = true;
        if (tag === "/TH") {
          headerRowIdx.add(rowIdx);
          headerColIdx.add(effectiveCols); // column position before this cell
          if (effectiveCols === 0) shape.startsWithHeader = true;
          shape.headers++;
          if (headerScopes.length < MAX_HEADER_SCOPES) headerScopes.push(scopeOfNode(item));
        }
        shape.cells++;
        effectiveCols += colSpan;
        if (rowSpan > 1) {
          rowSpanCarry.push({ rowsLeft: rowSpan - 1, cols: colSpan });
        }
      }
    }
    result.columnCounts.push(effectiveCols);
  }

  // Headers confined to ONE axis, nothing spanned, grid regular.
  const headersInFirstRowOnly = headerRowIdx.size === 1 && headerRowIdx.has(0);
  const headersInFirstColOnly = headerColIdx.size === 1 && headerColIdx.has(0);
  // A one-row (or one-column) table sets BOTH flags at once — its only header
  // position is row 0 AND column 0 simultaneously — yet there is exactly one
  // relationship such a header could express, so it is simple, not a
  // crosstab. The genuinely ambiguous both-flags case is a lone corner header
  // over a real 2-D grid, which stays complex. Caught by trap
  // synthetic-124-single-row-table (a one-row [TH TD TD] was docked 89/B).
  const singleRow = trNodes.length === 1;
  const singleColumn = result.columnCounts.length > 0 && result.columnCounts.every((c) => c <= 1);
  result.simpleHeaderLayout =
    !anySpannedCell &&
    result.headerCount > 0 &&
    // Exactly one axis — a table with headers along the top AND down the side
    // needs /Scope to say which is which.
    (headersInFirstRowOnly !== headersInFirstColOnly ||
      (headersInFirstRowOnly && headersInFirstColOnly && (singleRow || singleColumn)));

  // WHERE the header cells are (2026-12-04). "Has a <TH> somewhere" passed a
  // table whose only header cell was its last cell, and one whose totals row
  // was tagged <TH>: nothing labelled a column or a row, and both scored 100.
  // A table has header structure when its first row holds header cells —
  // the first row after any one-cell rows, which are titles laid across the
  // table — or when some row of data cells starts with one. Unknown without
  // <TR> rows, and then nothing changes.
  if (result.headerCount > 0 && trNodes.length > 0) {
    const firstGridRow = Math.max(
      0,
      rowShape.findIndex((r) => r.cells >= 2),
    );
    const columnHeaders = [...headerRowIdx].some((r) => r <= firstGridRow);
    const rowHeaders = rowShape.some((r) => r.startsWithHeader && r.cells > r.headers);
    result.headersMisplaced = !columnHeaders && !rowHeaders;

    // …and whether their Scope says the opposite of where they are. Only
    // the unmistakable cases: EVERY header on one edge, two or more of them,
    // data beyond that edge, and every one explicitly scoped the other way.
    const everyScope = (v: string): boolean =>
      headerScopes.length === result.headerCount && headerScopes.every((s) => s === v);
    const topRowOnly =
      headerRowIdx.size === 1 &&
      headerRowIdx.has(firstGridRow) &&
      trNodes.length - firstGridRow >= 2 &&
      result.headerCount >= 2;
    const firstColumnOnly =
      headerColIdx.size === 1 &&
      headerColIdx.has(0) &&
      result.headerCount >= 2 &&
      rowShape.every((r) => r.headers === 0 || (r.startsWithHeader && r.cells > r.headers));
    result.scopeWrongDirection =
      !result.headersMisplaced &&
      ((topRowOnly && everyScope("/row")) || (firstColumnOnly && everyScope("/column")));
  }

  if (result.columnCounts.length > 0) {
    const first = result.columnCounts[0];
    result.hasConsistentColumns = result.columnCounts.every((c) => c === first);
  }
  if (result.hasConsistentColumns === false) {
    // The odd rows are the ones that differ from what most rows span — not
    // from the first row, which is as often the odd one (a title row).
    const tally = new Map<number, number>();
    for (const c of result.columnCounts) tally.set(c, (tally.get(c) ?? 0) + 1);
    const usual = [...tally].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]![0];
    const odd = result.columnCounts
      .map((columns, i) => ({ row: i + 1, columns, page: located.rowPages[i] }))
      .filter((r) => r.columns !== usual);
    result.usualColumns = usual;
    result.unevenRowCount = odd.length;
    result.unevenRows = odd
      .slice(0, MAX_UNEVEN_ROWS)
      .map(({ row, columns, page }) => ({ row, columns, ...(page !== undefined ? { page } : {}) }));
  }

  return result;
}
