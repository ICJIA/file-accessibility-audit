/**
 * Bounds on what an analysis process may hand back (red/blue review,
 * 2026-11-30).
 *
 * A document's own strings — its title, author, keywords — were copied into
 * the result at whatever length the file gave them, and the scorer then
 * repeats the title in several places. A 5 KB PDF whose six Info entries all
 * point at one 4 MB string produced a 72 MB result; a 27 KB .docx, 145 MB.
 * The child stayed under its own memory ceiling, so the whole result crossed
 * into the API process, which stringified it, sealed it, and held it for up
 * to ten minutes per upload: six uploads took the API past its memory cap.
 *
 * Two bounds, both applied where the result is made:
 *
 *   clipLongStrings  — no single string in a result is longer than
 *                      ANALYSIS.MAX_RESULT_STRING_CHARS. Real reports are
 *                      nowhere near it: across the reference documents the
 *                      longest string is under 1,000 characters.
 *   resultByteSize   — the result as a whole. A worker refuses to send one
 *                      over ANALYSIS.MAX_RESULT_BYTES (the largest real
 *                      report measured is about 0.3 MB) and reports the
 *                      document as needing more than the checker allows.
 */
import { ANALYSIS } from "#config";

const ELLIPSIS = "…";

/** Shorten every string in `value` (in place) to at most `max` characters. */
export function clipLongStrings<T>(value: T, max: number = ANALYSIS.MAX_RESULT_STRING_CHARS): T {
  const clip = (s: string): string =>
    s.length > max ? s.slice(0, Math.max(0, max - 1)) + ELLIPSIS : s;
  const seen = new Set<object>();
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        const v = node[i];
        if (typeof v === "string") node[i] = clip(v);
        else walk(v);
      }
      return;
    }
    if (Buffer.isBuffer(node) || ArrayBuffer.isView(node)) return;
    const rec = node as Record<string, unknown>;
    for (const key of Object.keys(rec)) {
      const v = rec[key];
      if (typeof v === "string") rec[key] = clip(v);
      else walk(v);
    }
  };
  if (typeof value === "string") return clip(value) as T;
  walk(value);
  return value;
}

/** Size of the result as the JSON the API would send, in bytes. */
export function resultByteSize(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value) ?? "", "utf8");
}

/** True when a result is too large to hand to the API process. */
export function resultTooLarge(
  value: unknown,
  maxBytes: number = ANALYSIS.MAX_RESULT_BYTES,
): boolean {
  return resultByteSize(value) > maxBytes;
}

export const RESULT_TOO_LARGE_MESSAGE =
  "analysis was stopped: the document produced a larger report than the checker allows";
