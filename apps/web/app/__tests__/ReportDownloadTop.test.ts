/**
 * The download beside the grade (owner request, 2026-12-23). People are asked
 * for the report together with the file, so it must be where the grade is.
 */
import "./test-helpers";
import fs from "node:fs";
import path from "node:path";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const exportText = vi.fn();
const exportHtml = vi.fn();
vi.mock("~/composables/useReportExport", () => ({
  useReportExport: () => ({
    exportText,
    exportHtml,
    exportMarkdown: vi.fn(),
    exportJSON: vi.fn(),
    exportPdfViaBrowserPrint: vi.fn(),
  }),
}));
import ReportDownloadTop from "../components/ReportDownloadTop.vue";

const result = { filename: "a.pdf" } as never;
const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "..", p), "utf8");

describe("ReportDownloadTop", () => {
  beforeEach(() => vi.clearAllMocks());

  it("one press downloads the text or the HTML report", async () => {
    const w = mount(ReportDownloadTop, { props: { result } });
    expect(w.findAll("button").map((b) => b.text())).toEqual(["Text (.txt)", "HTML (.html)"]);
    await w.find('[data-export="text"]').trigger("click");
    await w.find('[data-export="html"]').trigger("click");
    expect(exportText).toHaveBeenCalledWith(result);
    expect(exportHtml).toHaveBeenCalledWith(result);
  });

  it("points to every other format, and stays out of the downloaded report", () => {
    const w = mount(ReportDownloadTop, { props: { result } });
    expect(w.find('a[href="#export-section"]').text()).toBe("Other formats");
    expect(w.attributes("data-export-exclude")).toBeDefined();
  });

  it("sits right after the verdict, in both views of both report pages", () => {
    const view = read("components/ReportVisualView.vue");
    const slot = view.indexOf('<slot name="download" />');
    expect(slot).toBeGreaterThan(view.indexOf('part="verdict"'));
    expect(slot).toBeLessThan(view.indexOf("<SeverityTiles"));
    for (const page of ["pages/index.vue", "pages/report/[id].vue"]) {
      const src = read(page);
      expect(src.match(/<ReportDownloadTop /g), page).toHaveLength(2);
      expect(src, page).toContain("<template #download><ReportDownloadTop");
      expect(src, page).toContain('id="export-section"');
      const detailed = src.indexOf("<ReportDownloadTop", src.indexOf("<ScoreCard"));
      expect(detailed, page).toBeLessThan(src.indexOf("<ReportActionBanner"));
    }
  });
});
