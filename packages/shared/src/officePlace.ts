/**
 * Where an image, table or link in a Word, PowerPoint or Excel file is, in
 * words a person can follow (2026-12-03). Office files have no fixed pages, so
 * a place is what the program itself shows: the slide, the sheet and cell, the
 * heading a thing sits under, and the name in the Selection Pane. The engine
 * writes these words into its findings and the web app into "Where to find
 * each …", from the same stored numbers and names.
 */
export type OfficeFormat = "docx" | "pptx" | "xlsx";

export interface OfficeLocation {
  /** "text": cells whose text is too faint to read (Excel, 2026-12-07). */
  kind: "image" | "table" | "link" | "text";
  slide?: number;
  sheet?: string;
  cell?: string;
  range?: string;
  /** The object's name in the Selection Pane ("Picture 3"); a table's name in Excel. */
  name?: string;
  /** The heading it sits under (Word). */
  section?: string;
  /** In a Word header, footer or note rather than the body. */
  part?: "header" | "footer" | "note";
  /** Its number among the document's tables (Word, PowerPoint). */
  n?: number;
  of?: number;
  rows?: number;
  columns?: number;
  url?: string;
  /** A drawn shape rather than a picture. */
  drawn?: boolean;
  /** An empty text box, left for people to type in (Excel, 2026-12-07). */
  textBox?: boolean;
  /** For "text": the first cells that have the fault, in sheet order. */
  cells?: string[];
  /** For "text": how many cells on the sheet have it, the listed ones included. */
  count?: number;
  /** For "text": the faintest pair of colours among them, and its ratio. */
  fg?: string;
  bg?: string;
  ratio?: number;
}

/** How many cell addresses one "text" place may list. */
export const MAX_PLACE_CELLS = 8;

const q = (s: string) => `“${s}”`;
const cut = (s: string, max: number) => {
  const c = [...s.replace(/\s+/g, " ").trim()];
  return c.length > max
    ? `${c
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : c.join("");
};

/** "Slide 4 · Picture 3", "Sheet “Budget” · cell B7", "Under the heading “Results” · Table 2 of 5 · 7 rows × 3 columns" … */
export function officePlaceLine(loc: OfficeLocation): string {
  const parts: string[] = [];
  if (loc.part) parts.push(`In the ${loc.part === "note" ? "footnotes or endnotes" : loc.part}`);
  if (loc.slide) parts.push(`Slide ${loc.slide}`);
  if (loc.sheet) parts.push(`Sheet ${q(cut(loc.sheet, 60))}`);
  if (loc.kind === "table" && loc.name && loc.sheet) parts.push(`Table ${q(cut(loc.name, 60))}`);
  if (loc.kind === "text" && loc.cells?.length) {
    const rest = (loc.count ?? loc.cells.length) - loc.cells.length;
    parts.push(
      `${loc.cells.length === 1 && rest <= 0 ? "cell" : "cells"} ${loc.cells.join(", ")}${rest > 0 ? ` and ${rest.toLocaleString("en-US")} more` : ""}`,
    );
  } else if (loc.range) parts.push(`cells ${loc.range}`);
  else if (loc.cell) parts.push(`cell ${loc.cell}`);
  if (loc.section && !loc.part) parts.push(`Under the heading ${q(cut(loc.section, 80))}`);
  if (loc.kind === "table" && loc.n && loc.of)
    parts.push(loc.of > 1 ? `Table ${loc.n} of ${loc.of}` : "The only table");
  if (loc.kind === "table" && loc.rows && loc.columns)
    parts.push(
      `${loc.rows} row${loc.rows === 1 ? "" : "s"} × ${loc.columns} column${loc.columns === 1 ? "" : "s"}`,
    );
  if (loc.kind === "image" && loc.name) parts.push(cut(loc.name, 60));
  if (loc.kind === "link" && loc.url) parts.push(`the link to ${cut(loc.url, 120)}`);
  if (parts.length === 0) parts.push("Place not recorded in the file");
  return parts.join(" · ");
}

/** What to do there, in the program that made the file. */
export function officeAction(loc: OfficeLocation, format: OfficeFormat): string {
  if (loc.kind === "text") {
    const pair =
      loc.fg && loc.bg && loc.ratio !== undefined
        ? `The text is ${loc.fg} on ${loc.bg}, a contrast of ${loc.ratio}:1. `
        : "";
    // Text in its background's own colour was put there to be hidden.
    const hidden =
      loc.ratio !== undefined && loc.ratio <= 1.05
        ? ". If nobody is meant to use these cells, hide their rows or columns, or delete them: text in the same color as its background is hidden from people who see the sheet, and still read aloud by a screen reader"
        : "";
    return `${pair}Change the font color or the fill so the text can be read${hidden}`;
  }
  if (loc.kind === "image" && loc.textBox && format === "pptx") {
    return "An empty text box with a fill or an outline. If it is left over, click its edge and press Delete. If text belongs in it, type the text. If it is only there to be looked at, right-click its edge → View Alt Text → Mark as decorative";
  }
  if (loc.kind === "image" && loc.textBox) {
    return "An empty text box. If people are meant to type here, use a cell instead (merge cells and turn on Wrap Text): a person moving through the cells with a keyboard or a screen reader does not reach a floating box. If it is not needed, delete it. Do not mark a box people must fill in as decorative";
  }
  if (loc.kind === "image") {
    return loc.drawn
      ? "A drawn shape: right-click it → View Alt Text → Mark as decorative, or describe it if it carries meaning"
      : "Right-click it → View Alt Text, and describe it — or mark it as decorative if it carries no meaning";
  }
  if (loc.kind === "table") {
    return format === "pptx"
      ? "Click in the table → Table Design → Table Style Options → check Header Row"
      : format === "xlsx"
        ? "Click in the table → Table Design → check Header Row"
        : "Click in the table → Table Design → check Header Row (and Table Properties → Row → Repeat as header row)";
  }
  return format === "xlsx"
    ? "Give the cell words that say where the link goes"
    : "Select the link → right-click → Edit Link, and type words in Text to display that say where it goes";
}

/** A place read from stored JSON, or null when it is not one. */
export function officeLocation(v: unknown): OfficeLocation | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.kind !== "image" && o.kind !== "table" && o.kind !== "link" && o.kind !== "text")
    return null;
  const whole = (n: unknown) =>
    typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : undefined;
  const str = (s: unknown, max: number) =>
    typeof s === "string" && s.trim() ? cut(s, max) : undefined;
  const ref = (s: unknown) =>
    typeof s === "string" && /^[A-Z]{1,3}\d{1,7}(:[A-Z]{1,3}\d{1,7})?$/.test(s) ? s : undefined;
  const loc: OfficeLocation = { kind: o.kind };
  const set = <K extends keyof OfficeLocation>(k: K, val: OfficeLocation[K] | undefined) => {
    if (val !== undefined) loc[k] = val;
  };
  set("slide", whole(o.slide));
  set("sheet", str(o.sheet, 60));
  set("cell", ref(o.cell));
  set("range", ref(o.range));
  set("name", str(o.name, 60));
  set("section", str(o.section, 80));
  set("part", o.part === "header" || o.part === "footer" || o.part === "note" ? o.part : undefined);
  const [n, of] = [whole(o.n), whole(o.of)];
  if (n && of && n <= of) {
    loc.n = n;
    loc.of = of;
  }
  set("rows", whole(o.rows));
  set("columns", whole(o.columns));
  set("url", str(o.url, 120));
  if (o.drawn === true) loc.drawn = true;
  if (o.textBox === true) loc.textBox = true;
  if (o.kind === "text") {
    const cells = Array.isArray(o.cells)
      ? o.cells
          .filter((c): c is string => typeof c === "string" && /^[A-Z]{1,3}\d{1,7}$/.test(c))
          .slice(0, MAX_PLACE_CELLS)
      : [];
    if (cells.length > 0) {
      loc.cells = cells;
      const count = whole(o.count);
      if (count && count >= cells.length) loc.count = count;
    }
    const hex = (v: unknown) =>
      typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v) ? v.toUpperCase() : undefined;
    const [fg, bg] = [hex(o.fg), hex(o.bg)];
    if (fg && bg && typeof o.ratio === "number" && o.ratio >= 1 && o.ratio <= 21) {
      loc.fg = fg;
      loc.bg = bg;
      loc.ratio = Math.round(o.ratio * 100) / 100;
    }
  }
  return loc;
}
