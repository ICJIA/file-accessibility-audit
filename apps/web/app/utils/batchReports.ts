/**
 * Every report of a batch in one ZIP file (2026-12-23). A person who checked
 * 25 files had to open and download 25 reports one at a time.
 *
 * Built in the browser from the reports already on the page. The HTML is the
 * report builder's own (exportFormats/html.ts), not a copy of the page: only
 * one report of a batch is on the page at a time. jszip is loaded when the
 * button is pressed, so nobody else downloads it.
 */
import { buildHtml } from "~/utils/exportFormats/html";
import { buildText } from "~/utils/exportFormats/text";
import { baseFilename, type BrandingInfo, type ReportResult } from "~/utils/exportFormats/shared";
import { batchSummaryCsv, summarizeBatch, type BatchSummaryInput } from "~/utils/batchSummary";

export type BatchReportFormat = "html" | "text";

/** A name every system can write, and that cannot climb out of the folder a
 *  ZIP is unpacked into: the uploaded file chose it, not this tool. */
export function safeEntryName(name: string): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g, "_")
    .replace(/^[.\s]+/, "")
    .slice(0, 180);
  return cleaned || "report";
}

/** The ZIP's contents: one report for each finished file, and the summary. */
export function batchReportEntries(
  items: BatchSummaryInput[],
  format: BatchReportFormat,
  branding: BrandingInfo,
): Array<{ name: string; content: string }> {
  const ext = format === "html" ? "html" : "txt";
  const taken = new Set<string>();
  const entries: Array<{ name: string; content: string }> = [];
  for (const item of items) {
    if (item.status !== "done" || !item.result) continue;
    const result = item.result as ReportResult;
    const base = safeEntryName(baseFilename(result));
    // report.docx and report.pdf would both be "report-accessibility-report-…".
    // Compared without case: Windows and macOS would overwrite one with the other.
    let name = `${base}.${ext}`;
    for (let n = 2; taken.has(name.normalize("NFC").toLowerCase()); n++) {
      name = `${base} (${n}).${ext}`;
    }
    taken.add(name.normalize("NFC").toLowerCase());
    entries.push({
      name,
      content: format === "html" ? buildHtml(result, branding) : buildText(result, branding),
    });
  }
  if (entries.length > 0) {
    entries.push({ name: "batch-summary.csv", content: batchSummaryCsv(summarizeBatch(items)) });
  }
  return entries;
}

export async function buildBatchZip(
  entries: Array<{ name: string; content: string }>,
): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const e of entries) zip.file(e.name, e.content);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
