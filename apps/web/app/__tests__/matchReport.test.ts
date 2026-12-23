/**
 * Submissions (v1.206.0): matching a downloaded report to its file, every
 * report of a batch in one ZIP, and telling versions of a file by name.
 */
import "./test-helpers";
import { createHash } from "node:crypto";
import { describe, it, expect, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import JSZip from "jszip";
(globalThis as any).useHead = () => {};
import MatchReportPage from "../pages/match-report.vue";
import BatchSummaryTable from "../components/BatchSummaryTable.vue";
import FileFingerprint from "../components/FileFingerprint.vue";
import ReportFileBanner from "../components/ReportFileBanner.vue";
import {
  MATCH_MAX_REPORT_BYTES,
  fingerprintInReport,
  fingerprintsMatch,
  hashFile,
} from "../utils/matchReport";
import { batchReportEntries, buildBatchZip, safeEntryName } from "../utils/batchReports";
import { looksLikeSameDocument } from "../utils/versionName";
import { buildHtml, buildJSON, buildMarkdown, buildText } from "../composables/useReportExport";

const BYTES = "the bytes of a document";
const HASH = createHash("sha256").update(BYTES).digest("hex");
const OTHER = createHash("sha256").update("another").digest("hex");
const branding = {
  appName: "Audit",
  siteUrl: "https://audit.icjia.app",
  wcagVersion: "2.1",
  wcagUnderstandingBase: "https://www.w3.org/WAI/WCAG22/Understanding/",
};
const result = (filename = "report.pdf", contentHash: string | undefined = HASH): any => ({
  filename,
  fileType: "pdf",
  pageCount: 2,
  overallScore: 55,
  grade: "F",
  executiveSummary: "Summary.",
  contentHash,
  warnings: [],
  categories: [
    {
      id: "alt_text",
      label: "Alt Text",
      weight: 0.15,
      score: 0,
      grade: "F",
      severity: "Critical",
      findings: ["1 image has no description"],
    },
  ],
});

describe("reading the fingerprint out of a downloaded report", () => {
  const BUILDERS = { text: buildText, html: buildHtml, markdown: buildMarkdown, json: buildJSON };
  for (const [name, build] of Object.entries(BUILDERS)) {
    it(`the real ${name} download gives back the full fingerprint`, () => {
      expect(fingerprintInReport(build(result(), branding))).toEqual({ ok: true, hash: HASH });
    });
  }

  it("so does the HTML copy of the page, from the components that draw it", () => {
    const banner = mount(ReportFileBanner, {
      props: { filename: "report.pdf", contentHash: HASH } as never,
    }).html();
    const details = mount(FileFingerprint, { props: { result: result() } as never }).html();
    expect(fingerprintInReport(banner + details)).toEqual({ ok: true, hash: HASH });
    // The top line alone is the short form, and still enough to match.
    expect(fingerprintInReport(banner)).toEqual({ ok: true, hash: HASH.slice(0, 16) });
  });

  it("a report without one is refused, never called different", () => {
    const old = buildText(result("report.pdf", ""), branding);
    expect(fingerprintInReport(old)).toMatchObject({ ok: false, reason: "none" });
    expect(fingerprintInReport("")).toMatchObject({ ok: false, reason: "none" });
  });

  it("two fingerprints that disagree are refused", () => {
    const two = `SHA-256: ${HASH}\nSHA-256: ${OTHER}`;
    expect(fingerprintInReport(two)).toMatchObject({ ok: false, reason: "several" });
    const edited = buildText(result(), branding).replace(HASH, OTHER);
    expect(fingerprintInReport(edited)).toMatchObject({ ok: false, reason: "several" });
  });

  it("a PDF report is explained, not reported as having no fingerprint", () => {
    expect(fingerprintInReport("%PDF-1.7 …")).toMatchObject({ ok: false, reason: "pdf" });
  });

  it("hostile input takes time in proportion to its length", () => {
    const started = Date.now();
    for (const unit of ["<", "file fingerprint:   ", "sha256 ", "abcd "]) {
      fingerprintInReport(unit.repeat(Math.floor(3_000_000 / unit.length)));
    }
    expect(Date.now() - started).toBeLessThan(8_000);
    expect(fingerprintInReport("x".repeat(MATCH_MAX_REPORT_BYTES + 1))).toMatchObject({
      reason: "too-large",
    });
  }, 20_000);

  it("the browser's hash is the server's hash", async () => {
    expect(await hashFile(new Blob([BYTES]))).toBe(HASH);
    expect(fingerprintsMatch(HASH, HASH.slice(0, 16))).toBe(true);
    expect(fingerprintsMatch(HASH, OTHER)).toBe(false);
    expect(fingerprintsMatch(HASH, "")).toBe(false);
  });
});

describe("/match-report", () => {
  async function choose(w: ReturnType<typeof mount>, id: string, file: File) {
    const input = w.find(`[data-testid="${id}"]`);
    Object.defineProperty(input.element, "files", { value: [file], configurable: true });
    await input.trigger("change");
    await new Promise((r) => setTimeout(r, 20));
    await flushPromises();
  }
  const documentFile = new File([BYTES], "report.pdf");
  const reportFile = (hash = HASH) =>
    new File([buildText(result("report.pdf", hash), branding)], "report.txt");

  it("says Same file for the file the report was made from, and sends nothing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const w = mount(MatchReportPage);
    await choose(w, "match-document", documentFile);
    expect(w.find('[data-testid="match-verdict"]').exists()).toBe(false);
    await choose(w, "match-report", reportFile());
    expect(w.find('[data-testid="match-verdict"]').text()).toMatch(/^Same file/);
    expect(w.find('[role="status"]').text()).toContain("Same file");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("says Different file, and a new choice replaces the answer", async () => {
    const w = mount(MatchReportPage);
    await choose(w, "match-document", documentFile);
    await choose(w, "match-report", reportFile(OTHER));
    expect(w.find('[data-testid="match-verdict"]').text()).toMatch(/^Different file/);
    await choose(w, "match-report", reportFile());
    expect(w.find('[data-testid="match-verdict"]').text()).toMatch(/^Same file/);
  });

  it("a swapped pair gets an explanation, never a verdict", async () => {
    const w = mount(MatchReportPage);
    await choose(w, "match-document", reportFile());
    await choose(w, "match-report", new File(["PK"], "report.docx"));
    expect(w.find('[data-testid="match-verdict"]').exists()).toBe(false);
    expect(w.find('[data-testid="match-document-error"]').text()).toMatch(/looks like a report/);
    expect(w.find('[data-testid="match-report-error"]').text()).toMatch(/looks like the document/);
    expect(w.find('[role="status"]').text()).toMatch(/looks like a report/);
  });

  it("says that a match does not vouch for the grade", () => {
    expect(mount(MatchReportPage).text()).toMatch(/does not show whether the report was edited/);
  });
});

describe("every report of a batch in one ZIP file", () => {
  const item = (id: string, filename: string, extra = {}): any => ({
    id,
    filename,
    status: "done",
    result: result(filename),
    error: null,
    ...extra,
  });
  const items = [
    item("1", "report.pdf"),
    item("2", "Report.docx"),
    item("3", "../../evil\\name.pdf"),
    item("4", "broken.pdf", { status: "error", result: null, error: { error: "Unreadable" } }),
  ];

  it("holds one report for each finished file and the summary, with no name twice", async () => {
    const entries = batchReportEntries(items, "text", branding);
    const zip = await JSZip.loadAsync(await (await buildBatchZip(entries)).arrayBuffer());
    const names = Object.keys(zip.files);
    expect(names).toHaveLength(4);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(4);
    expect(names.every((n) => !/[\\/]/.test(n) && !n.startsWith("."))).toBe(true);
    expect(await zip.file(names[0]!)!.async("string")).toContain(HASH);
    expect(await zip.file("batch-summary.csv")!.async("string")).toContain("broken.pdf");
  });

  it("a name is always usable", () => {
    expect(safeEntryName("..")).toBe("report");
    expect(safeEntryName('a:b*c?"d')).toBe("a_b_c__d");
  });

  it("the buttons download it and say so; with nothing finished there are none", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const url = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    const w = mount(BatchSummaryTable, { props: { items, activeIndex: 0 } });
    await w.find('[data-testid="batch-zip-html"]').trigger("click");
    await vi.waitFor(() =>
      expect(w.find('[data-testid="batch-summary-status"]').text()).toBe(
        "3 reports downloaded as one ZIP file.",
      ),
    );
    expect(click).toHaveBeenCalledTimes(1);
    // The format is in the name: the Text ZIP must not replace the HTML one.
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toMatch(
      /^accessibility-reports-html-\d{4}-\d{2}-\d{2}\.zip$/,
    );
    click.mockRestore();
    url.mockRestore();
    const none = mount(BatchSummaryTable, { props: { items: [items[3]], activeIndex: 0 } });
    expect(none.find('[data-testid^="batch-zip"]').exists()).toBe(false);
  });
});

describe("names that look like versions of one document", () => {
  it.each([
    ["report.pdf", "report-v2.pdf"],
    ["report.pdf", "Report (1).pdf"],
    ["report.docx", "report_final.pdf"],
    ["report.pdf", "Copy of report.pdf"],
    ["report v1.pdf", "report v2 final.pdf"],
  ])("%s and %s", (a, b) => expect(looksLikeSameDocument(a, b)).toBe(true));
  it.each([
    ["report-2025.pdf", "report-2026.pdf"],
    ["minutes-1.pdf", "minutes-2.pdf"],
    ["final.pdf", "new.pdf"],
    ["budget.xlsx", "report.pdf"],
  ])("not %s and %s", (a, b) => expect(looksLikeSameDocument(a, b)).toBe(false));
});
