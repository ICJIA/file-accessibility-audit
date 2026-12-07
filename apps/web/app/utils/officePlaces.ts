/**
 * The images, tables and links a Word, PowerPoint or Excel finding means, as
 * a person finds them (2026-12-03): the slide, the sheet and cell, the
 * heading a thing sits under, its name in the Selection Pane. The words come
 * from the shared package, so the report says what the engine's findings say.
 *
 * Read from stored JSON: every value is narrowed and nothing here throws.
 */
import {
  officeAction,
  officeLocation,
  officePlaceLine,
  type OfficeFormat,
  type OfficeLocation,
} from "@file-audit/shared";

export interface OfficePlace {
  place: string;
  action: string;
  step: string;
}

export interface OfficeToFix {
  /** The noun in the box's heading, "Where to find each …": "image", "table",
   *  "link", or "group of cells" for text that is too faint. */
  kind: Exclude<OfficeLocation["kind"], "text"> | "group of cells";
  items: OfficePlace[];
  /** "And 12 more …", when the engine placed only the first ones. */
  more: string;
}

const PLACE =
  /^(docx|pptx|xlsx)\.(alt_text|table_markup|link_quality|color_contrast)\.where_(image|table|link|text)$/;
const MORE = /^(docx|pptx|xlsx)\.(alt_text|table_markup|link_quality|color_contrast)\.where_more$/;

/** Found by finding code: no report from before the codes has any. */
export function officeToFix(
  findingDetails: unknown,
  format: string | null | undefined,
): OfficeToFix | null {
  if (format !== "docx" && format !== "pptx" && format !== "xlsx") return null;
  if (!Array.isArray(findingDetails)) return null;
  const items: OfficePlace[] = [];
  let kind: OfficeToFix["kind"] | null = null;
  let more = "";
  for (const raw of findingDetails as unknown[]) {
    const d = raw as Record<string, unknown> | null;
    if (!d || typeof d !== "object" || typeof d.code !== "string") continue;
    if (MORE.test(d.code) && typeof d.text === "string") {
      more = d.text.slice(0, 300).trim();
      continue;
    }
    if (!PLACE.test(d.code) || !d.code.startsWith(`${format}.`)) continue;
    const loc = officeLocation(d.office);
    if (!loc) continue;
    if (items.length >= 50) continue;
    kind ??= loc.kind === "text" ? "group of cells" : loc.kind;
    const place = officePlaceLine(loc);
    const action = officeAction(loc, format as OfficeFormat);
    items.push({
      place,
      action,
      step: `${place}: ${action.charAt(0).toLowerCase()}${action.slice(1)}.`,
    });
  }
  return items.length > 0 && kind ? { kind, items, more } : null;
}
