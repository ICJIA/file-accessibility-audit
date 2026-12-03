/**
 * Where an image is on its page, in words a person can follow (2026-12-03).
 *
 * The analyzer writes these words into its findings and the web app writes
 * them under "Where to fix it", from the same stored numbers: both use this
 * file so the two never describe one picture differently.
 *
 * A box is [left, top, right, bottom] as fractions of the page, measured from
 * its top-left corner as a reader sees it.
 */
export type PageBox = [number, number, number, number];

/** A box read from stored JSON, or null when it is not one. */
export function pageBox(v: unknown): PageBox | null {
  if (!Array.isArray(v) || v.length !== 4) return null;
  if (!v.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1)) return null;
  const [l, t, r, b] = v as number[];
  return r! > l! && b! > t! ? [l!, t!, r!, b!] : null;
}

/** "at the top left of the page", "in the middle of the page" … */
export function imagePositionWords(box: PageBox): string {
  const [l, t, r, b] = box;
  const w = r - l;
  const h = b - t;
  if (w >= 0.9 && h >= 0.9) return "covering the whole page";
  const cx = (l + r) / 2;
  const cy = (t + b) / 2;
  const vertical = h >= 0.9 ? "" : cy < 1 / 3 ? "top" : cy < 2 / 3 ? "middle" : "bottom";
  const horizontal = w >= 0.9 ? "" : cx < 1 / 3 ? "left" : cx < 2 / 3 ? "" : "right";
  if (vertical === "middle" || !vertical) {
    if (horizontal) {
      return vertical
        ? `halfway down the ${horizontal} side of the page`
        : `down the ${horizontal} side of the page`;
    }
    return vertical ? "in the middle of the page" : "down the middle of the page";
  }
  return horizontal
    ? `at the ${vertical} ${horizontal} of the page`
    : `at the ${vertical} of the page`;
}

/** "the full width of the page", "about a third of the page wide" … */
export function imageSizeWords(box: PageBox): string {
  const [l, t, r, b] = box;
  const w = r - l;
  if (w >= 0.9 && b - t >= 0.9) return "";
  if (w >= 0.9) return "the full width of the page";
  if (w >= 0.6) return "most of the page wide";
  if (w >= 0.42) return "about half the page wide";
  if (w >= 0.29) return "about a third of the page wide";
  if (w >= 0.18) return "about a quarter of the page wide";
  return "small";
}

/** Both, as one phrase: "at the top left of the page, about a third of the page wide". */
export function imagePlaceWords(box: PageBox): string {
  const size = imageSizeWords(box);
  if (size === "small") return `small, ${imagePositionWords(box)}`;
  return [imagePositionWords(box), size].filter(Boolean).join(", ");
}
