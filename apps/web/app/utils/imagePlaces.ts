/**
 * The exact images an alt-text finding means, as a person finds them: page,
 * which picture on the page, where on it (2026-12-03). The table cells'
 * counterpart (utils/tableCells.ts).
 *
 * Read from stored JSON, so every value is narrowed and nothing here throws.
 */
import { imagePlaceWords, pageBox, type PageBox } from "@file-audit/shared";

export interface ImagePlace {
  /** "Page 4 · Picture 2 of 3, counting from the top" */
  place: string;
  /** "halfway down the left side of the page, about half the page wide" */
  position: string;
  /** What to do with it. */
  action: string;
  /** Where to draw it on a small page, or null when its place is not known. */
  box: PageBox | null;
  /** The instruction in full, for a numbered step. */
  step: string;
}

export interface ImagesToFix {
  images: ImagePlace[];
  /** "And 12 more…", when the engine placed only the first ones. */
  more: string;
}

const whole = (v: unknown): number | null =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;
const words = (v: unknown, max: number): string =>
  typeof v === "string" ? v.slice(0, max).trim() : "";

const ACTIONS = {
  picture: "Describe it, or mark it as decoration if it carries no meaning",
  drawn:
    "A drawn shape, not a picture: mark it as decoration, or describe it if it carries meaning",
  untagged:
    "Outside the tags, so a screen reader never reaches it: tag it as a Figure and describe it, or mark it as a background artifact",
  intext:
    "Tagged as part of the text, not as a Figure, so a screen reader has no description to read: retag it as a Figure and describe it, or mark it as a background artifact",
} as const;

function imagePlace(raw: unknown): ImagePlace | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const kind =
    c.kind === "picture" || c.kind === "drawn" || c.kind === "untagged" || c.kind === "intext"
      ? c.kind
      : null;
  const page = whole(c.page);
  if (!kind || !page) return null;
  const [onPage, ofOnPage, listed, count] = [c.onPage, c.ofOnPage, c.listed, c.count].map(whole);
  const box = pageBox(c.box);
  // Several drawn shapes on the page, which have no place of their own.
  const shapes = kind === "drawn" && count && count > 1 ? count : null;
  const which = shapes
    ? `${shapes} drawn shapes`
    : onPage && ofOnPage && onPage <= ofOnPage
      ? ofOnPage === 1
        ? "The only picture on the page"
        : `Picture ${onPage} of ${ofOnPage}, counting from the top`
      : "";
  const place = [`Page ${page}`, which].filter(Boolean).join(" · ");
  const position = box ? imagePlaceWords(box) : "";
  const action = shapes
    ? "Drawn shapes, not pictures: mark each as decoration, or describe it if it carries meaning"
    : ACTIONS[kind];
  const all = Array.isArray(c.listedAll)
    ? c.listedAll
        .slice(0, 50)
        .map(whole)
        .filter((n): n is number => n !== null)
    : [];
  const named = listed
    ? ` (Image ${listed} in the findings)`
    : shapes && all.length > 0
      ? ` (Images ${all.join(", ")}${shapes > all.length ? " and more" : ""} in the findings)`
      : "";
  const step =
    `Go to page ${page}` +
    `${which ? `: ${which.charAt(0).toLowerCase()}${which.slice(1)}` : ""}` +
    `${position ? `, ${position}` : ""}${named}. ${action}.`;
  return { place, position, action, box, step };
}

const IMAGE = "pdf.alt_text.where_image";
const MORE = "pdf.alt_text.where_more_images";

/** Found by finding code: no report from before the code has any. */
export function imagesToFix(findingDetails: unknown): ImagesToFix | null {
  if (!Array.isArray(findingDetails)) return null;
  const images: ImagePlace[] = [];
  let more = "";
  for (const raw of findingDetails as unknown[]) {
    const d = raw as Record<string, unknown> | null;
    if (!d || typeof d !== "object") continue;
    if (d.code === IMAGE) {
      const p = imagePlace(d.image);
      if (p) images.push(p);
    } else if (d.code === MORE) {
      more = words(d.text, 2000);
    }
  }
  return images.length > 0 ? { images, more } : null;
}
