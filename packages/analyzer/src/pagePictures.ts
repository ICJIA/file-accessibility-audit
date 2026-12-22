/**
 * Office documents made of pictures of pages (2026-12-22, owner decision).
 *
 * A scan pasted into Word or PowerPoint is a picture of words. One typed line
 * beside it was enough to earn "the content is always available to assistive
 * technology" and 100/A. PDF has had this rule since 2026-12-04
 * (documentIsPicturesOfPages); this is its Office form. As there, a
 * description on the picture changes nothing: it cannot stand in for a page.
 */
import {
  type PONode,
  attrOf,
  childrenOf,
  descendants,
  drawingAltText,
  firstChild,
  hasPictureFill,
  tagOf,
  textOf,
} from "./ooxml.js";

/** PDF's allowance for a page number, a footer or a stamp (PAGE_PICTURE_MAX_CHARS). */
const WORD_MAX_CHARS_PER_PICTURE = 100;
/** PDF asks for 90% of the page, but Word places a scan INSIDE the margins. A
 *  page shrunk to fit 1.25-inch margins, Word's old default, is 71% as wide
 *  and as tall as the paper. Both sides must reach this, so a banner or a
 *  half-page photograph does not. */
const WORD_MIN_SIDE = 0.7;

/** Slides have no margins, so a picture of a slide covers nearly all of it. */
const SLIDE_MIN_COVER = 0.8;
/** Placeholders that hold a footer, a date or a slide number. */
const SLIDE_FURNITURE = new Set(["ftr", "dt", "sldNum", "hdr"]);

const EMU_PER_TWIP = 635;
const EMU_PER_PT = 12700;
const LETTER = { w: 12240 * EMU_PER_TWIP, h: 15840 * EMU_PER_TWIP };
/** ECMA-376's default slide, 10 x 7.5 inches. */
const DEFAULT_SLIDE = { w: 9144000, h: 6858000 };

interface Size {
  w: number;
  h: number;
}

const visibleChars = (node: PONode): number => textOf(node).replace(/\s/g, "").length;

function sizeFrom(node: PONode | undefined, w: string, h: string, unit = 1): Size | null {
  const width = Number(node && attrOf(node, w)) * unit;
  const height = Number(node && attrOf(node, h)) * unit;
  return width > 0 && height > 0 ? { w: width, h: height } : null;
}

/** The first node `match` accepts, not looking inside a text box's text. */
function findOutsideText(node: PONode, match: (n: PONode) => boolean): PONode | undefined {
  for (const child of childrenOf(node)) {
    if (tagOf(child) === "txbxContent") continue;
    if (match(child)) return child;
    const inner = findOutsideText(child, match);
    if (inner) return inner;
  }
  return undefined;
}

/** A quarter turn swaps the sides the reader sees. */
function turned(size: Size, spPr: PONode | undefined): Size {
  const xfrm = spPr ? firstChild(spPr, "xfrm") : undefined;
  const quarterTurns = Math.round(Number((xfrm && attrOf(xfrm, "rot")) ?? 0) / 5400000);
  return Math.abs(quarterTurns % 2) === 1 ? { w: size.h, h: size.w } : size;
}

/** A w:drawing's size when it is ONE picture (a pic, or a shape filled with
 *  one). A group is a composition, not a scan. */
function wordPictureSize(drawing: PONode): Size | null {
  const frame = firstChild(drawing, "inline") ?? firstChild(drawing, "anchor");
  if (!frame || descendants(frame, "wgp").length > 0) return null;
  const picture = findOutsideText(
    frame,
    (n) => tagOf(n) === "pic" || (tagOf(n) === "wsp" && hasPictureFill(firstChild(n, "spPr"))),
  );
  const size = sizeFrom(firstChild(frame, "extent"), "cx", "cy");
  return picture && size ? turned(size, firstChild(picture, "spPr")) : null;
}

/** An old-style picture's size, from style="width:468pt;height:9in". */
function vmlPictureSize(shape: PONode): Size | null {
  if (descendants(shape, "imagedata").length === 0) return null;
  const style = attrOf(shape, "style") ?? "";
  const side = (name: string): number => {
    const m = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([\\d.]+)(pt|in)`, "i").exec(style);
    return m ? Number(m[1]) * (m[2]!.toLowerCase() === "in" ? 72 : 1) * EMU_PER_PT : 0;
  };
  const size = { w: side("width"), h: side("height") };
  return size.w > 0 && size.h > 0 ? size : null;
}

/**
 * How many page-sized pictures the document consists of, or 0 when it is not
 * made of them. `imageCount` is every image in the body: page-sized ones must
 * be more than half, as PDF asks of its pages.
 */
export function wordPagePictures(body: PONode, imageCount: number): number {
  let count = 0;
  let pending: Size[] = [];
  // A section's page size stands at its END, so sizes wait for it.
  const closeSection = (sectPr: PONode | undefined): void => {
    const page = sizeFrom(sectPr && firstChild(sectPr, "pgSz"), "w", "h", EMU_PER_TWIP) ?? LETTER;
    count += pending.filter(
      (s) => s.w >= page.w * WORD_MIN_SIDE && s.h >= page.h * WORD_MIN_SIDE,
    ).length;
    pending = [];
  };
  for (const block of childrenOf(body)) {
    for (const drawing of descendants(block, "drawing")) {
      const size = wordPictureSize(drawing);
      if (size) pending.push(size);
    }
    for (const pict of descendants(block, "pict")) {
      for (const shape of descendants(pict, "shape")) {
        const size = vmlPictureSize(shape);
        if (size) pending.push(size);
      }
    }
    const sectPr = tagOf(block) === "sectPr" ? block : descendants(block, "sectPr")[0];
    if (sectPr) closeSection(sectPr);
  }
  closeSection(undefined);
  if (count === 0 || count * 2 <= imageCount) return 0;
  return visibleChars(body) <= count * WORD_MAX_CHARS_PER_PICTURE ? count : 0;
}

export function slideSize(presentation: PONode | undefined): Size {
  const sldSz = presentation ? firstChild(presentation, "sldSz") : undefined;
  return sizeFrom(sldSz, "cx", "cy") ?? DEFAULT_SLIDE;
}

const isFurniture = (shape: PONode): boolean => {
  const ph = descendants(firstChild(shape, "nvSpPr") ?? {}, "ph")[0];
  return !!ph && SLIDE_FURNITURE.has(attrOf(ph, "type") ?? "");
};

/** Whether this slide is a picture of a slide: one picture, not marked
 *  decorative, covers it, and nobody typed anything on it. `shapes` are its
 *  visible top-level shapes. ANY title or typed text rules a slide out, unlike
 *  a Word page: words over a full photograph are ordinary slide design. */
export function slideIsPicture(shapes: Iterable<PONode>, size: Size): boolean {
  const all = [...shapes];
  if (all.some((s) => visibleChars(s) > 0 && !isFurniture(s))) return false;
  for (const shape of all) {
    const tag = tagOf(shape);
    const spPr = firstChild(shape, "spPr");
    if (tag !== "pic" && !(tag === "sp" && hasPictureFill(spPr))) continue;
    const props = descendants(shape, "cNvPr")[0];
    if (props && drawingAltText(props).decorative) continue;
    const xfrm = spPr ? firstChild(spPr, "xfrm") : undefined;
    const picture = sizeFrom(xfrm && firstChild(xfrm, "ext"), "cx", "cy");
    if (picture && picture.w * picture.h >= size.w * size.h * SLIDE_MIN_COVER) return true;
  }
  return false;
}
