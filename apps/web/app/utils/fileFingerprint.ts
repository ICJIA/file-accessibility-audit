/**
 * The file's fingerprint: which exact file a report is about (owner request,
 * 2026-12-23). People are asked for a file together with its downloaded
 * report, and a report named only the file, so nothing showed whether the two
 * still belonged together after an edit.
 *
 * It is the SHA-256 of the file, computed by the server (`contentHash`,
 * packages/analyzer/src/analyzer.ts). Shown short, for comparing by eye; the
 * full value is in the document details and in the exports, for a program.
 *
 * It says which file was checked. It does not prove that a downloaded report
 * was not edited afterwards, so no wording here may claim that.
 */

export const FINGERPRINT_LABEL = "File fingerprint";

export const FINGERPRINT_NOTE =
  "The fingerprint changes when the file changes, even if it is only saved again. To see whether this report belongs to a file, check that file with this tool, or use its page “Match a report to its file”: the two fingerprints must be the same.";

/** The full SHA-256, or null: reports from before v1.205.0 and web-page
 *  reports have none, and a stored value of any other shape is not shown. */
export function fileHash(result: unknown): string | null {
  const h = (result as { contentHash?: unknown } | null | undefined)?.contentHash;
  return typeof h === "string" && /^[0-9a-f]{64}$/.test(h) ? h : null;
}

/** "3f9a 12bc 88d0 4e71": the first 16 characters, in groups to compare. */
export function shortFingerprint(result: unknown): string | null {
  const h = fileHash(result);
  return h ? h.slice(0, 16).replace(/(.{4})(?=.)/g, "$1 ") : null;
}
