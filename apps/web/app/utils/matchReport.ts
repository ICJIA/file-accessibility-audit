/**
 * Does this report belong to this file? (owner request, 2026-12-23)
 *
 * People submit a file together with its downloaded report. Since v1.205.0
 * every report carries the SHA-256 of the file it is about; this reads it back
 * out of a downloaded report so /match-report can compare it with the file.
 * Everything happens in the browser: neither file is sent anywhere.
 *
 * The answer is about WHICH FILE was checked, never about whether the report
 * is genuine: a downloaded report can be edited. No wording may claim more.
 *
 * The report is untrusted text. It is searched with patterns that take time in
 * proportion to its length, and is never placed in the page.
 */

/** Larger than any report this tool makes. */
export const MATCH_MAX_REPORT_BYTES = 20_000_000;

export type ReportFingerprint =
  | { ok: true; hash: string }
  | { ok: false; reason: "none" | "several" | "pdf" | "too-large"; message: string };

const MESSAGES = {
  none: "No fingerprint was found in that report. Reports downloaded before December 23, 2026 do not have one, and neither does a file that is not a report from this tool. Check the file here and download a new report.",
  several:
    "That report names more than one fingerprint, so it cannot be matched to one file. Ask for a new report, or check the file yourself.",
  pdf: "A report saved as PDF cannot be read here. Open it and compare its “File fingerprint” with the one shown under the document on this page, or ask for the Text or HTML report.",
  "too-large": "That file is too large to be a report from this tool.",
} as const;

const refuse = (reason: keyof typeof MESSAGES): ReportFingerprint => ({
  ok: false,
  reason,
  message: MESSAGES[reason],
});

/**
 * The fingerprint in a downloaded Text, HTML, Markdown or JSON report: all 64
 * characters where the report has them, otherwise the 16 it shows at the top.
 */
export function fingerprintInReport(text: string): ReportFingerprint {
  if (text.length > MATCH_MAX_REPORT_BYTES) return refuse("too-large");
  if (text.startsWith("%PDF-")) return refuse("pdf");
  // [^<>], not [^>]: a file full of "<" must not take quadratic time.
  const plain = text.replace(/<[^<>]*>/g, " ");
  const full = new Set<string>();
  for (const m of plain.matchAll(/sha-?256[^0-9a-z]{1,40}([0-9a-f]{64})(?![0-9a-z])/gi)) {
    full.add(m[1]!.toLowerCase());
  }
  const short = new Set<string>();
  for (const m of plain.matchAll(
    /file fingerprint:[\s*]{0,40}([0-9a-f]{4}) ([0-9a-f]{4}) ([0-9a-f]{4}) ([0-9a-f]{4})(?![0-9a-z])/gi,
  )) {
    short.add(m.slice(1, 5).join("").toLowerCase());
  }
  if (full.size > 1 || short.size > 1) return refuse("several");
  const [f] = full;
  const [s] = short;
  if (f && s && !f.startsWith(s)) return refuse("several");
  const hash = f ?? s;
  return hash ? { ok: true, hash } : refuse("none");
}

/** True when the report's fingerprint is the file's. `inReport` may be the
 *  short form, so it is compared as the start of the full value. */
export function fingerprintsMatch(fileHash: string, inReport: string): boolean {
  return inReport.length >= 16 && fileHash.startsWith(inReport);
}

/** SHA-256 of a file, in the browser, as 64 lowercase hex characters. */
export async function hashFile(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Which box a file belongs in, by its name. A swapped pair is the easy slip. */
export function looksLikeReport(filename: string): boolean {
  return /\.(txt|html?|md|json)$/i.test(filename);
}
