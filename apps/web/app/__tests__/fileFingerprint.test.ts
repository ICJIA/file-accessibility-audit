/** The file fingerprint: which exact file a report is about (2026-12-23). */
import "./test-helpers";
import fs from "node:fs";
import path from "node:path";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import DocumentMetadataCard from "../components/DocumentMetadataCard.vue";
import ReportFileBanner from "../components/ReportFileBanner.vue";
import sample from "../data/sampleReport.json";
import { compareResults, parseExportedReport } from "../utils/compareResults";
import { buildHtml } from "../utils/exportFormats/html";
import { buildJSON } from "../utils/exportFormats/json";
import { buildMarkdown } from "../utils/exportFormats/markdown";
import type { BrandingInfo, ReportResult } from "../utils/exportFormats/shared";
import { buildText } from "../utils/exportFormats/text";
import { fileHash, shortFingerprint } from "../utils/fileFingerprint";

const HASH = "3f9a12bc88d04e71".padEnd(64, "0");
const OTHER = "a".repeat(64);
const SHORT = "3f9a 12bc 88d0 4e71";
const old = sample as unknown as ReportResult;
const report: ReportResult = { ...old, contentHash: HASH };
const branding: BrandingInfo = {
  appName: "Audit",
  siteUrl: "https://audit.icjia.app",
  wcagVersion: "2.1",
  wcagUnderstandingBase: "https://www.w3.org/WAI/WCAG22/Understanding/",
};

describe("the fingerprint itself", () => {
  it("is the first 16 characters, in groups of four", () => {
    expect(shortFingerprint(report)).toBe(SHORT);
  });

  it("is nothing for a report without one, or with a value that is not a SHA-256", () => {
    for (const contentHash of [undefined, null, 7, "", "abc", HASH.toUpperCase(), `<b>${HASH}`]) {
      expect(fileHash({ contentHash })).toBeNull();
      expect(shortFingerprint({ contentHash })).toBeNull();
    }
    expect(fileHash(null)).toBeNull();
  });
});

describe("where it is shown", () => {
  it("under the file's name, and in full in the document details", () => {
    const banner = mount(ReportFileBanner, { props: { filename: "a.pdf", contentHash: HASH } });
    expect(banner.text()).toContain(`File fingerprint: ${SHORT}`);
    expect(mount(DocumentMetadataCard, { props: { result: report } }).text()).toContain(HASH);
  });

  it("in every export, in full", () => {
    for (const build of [buildText, buildMarkdown, buildHtml]) {
      const out = build(report, branding);
      expect(out).toContain(SHORT);
      expect(out).toContain(HASH);
      expect(build(old, branding)).not.toContain("fingerprint");
    }
    expect(JSON.parse(buildJSON(report, branding)).file.sha256).toBe(HASH);
    expect(JSON.parse(buildJSON(old, branding)).file.sha256).toBeNull();
  });

  it("nowhere on a report that has none", () => {
    expect(mount(ReportFileBanner, { props: { filename: "a.pdf" } }).text()).not.toMatch(/finger/i);
    expect(mount(DocumentMetadataCard, { props: { result: old } }).text()).not.toMatch(/finger/i);
  });

  it("on both report pages, in both views", () => {
    for (const page of ["pages/index.vue", "pages/report/[id].vue"]) {
      const src = fs.readFileSync(path.resolve(__dirname, "..", page), "utf8");
      const banners = src.match(/<ReportFileBanner\b[\s\S]*?\/>/g) ?? [];
      expect(banners, page).toHaveLength(2);
      for (const b of banners) expect(b, page).toContain(":content-hash=");
    }
  });
});

describe("the comparison", () => {
  it("knows the same file, also from an exported report", () => {
    const parsed = parseExportedReport(buildJSON(report, branding));
    if (!parsed.ok) throw new Error(parsed.message);
    expect(compareResults(parsed.report, report)!.sameContent).toBe(true);
    expect(compareResults(parsed.report, { ...report, contentHash: OTHER })!.sameContent).toBe(
      false,
    );
  });

  it("never says 'nothing changed' when one file has two different results", () => {
    const c = compareResults(
      { ...report, scoreProfiles: undefined, overallScore: 10, grade: "F" },
      report,
    )!;
    expect(c.sameContent).toBe(true);
    expect(c.summary).toMatch(/same file, so any difference comes from the check/);
    expect(c.summary).not.toMatch(/nothing changed/i);
  });
});
