/**
 * The WCAG 2.2-only notes have a list of their own (2026-12-04).
 *
 * For a PDF with form fields the engine notes two criteria that exist only
 * in WCAG 2.2. They used to sit inside `conformance.notAssessed`, which every
 * surface counts and labels as WCAG 2.1, so they were counted as WCAG 2.1
 * criteria. The engine now sends them as `conformance.notAssessedBeyond21`.
 * These tests hold three things on every surface that lists the not-checked
 * criteria — the Visual view's check-by-hand panel, the Detailed view's
 * verdict panel, the technical report, the Text, Markdown and HTML exports,
 * and the two printables (2026-12-17):
 *
 *   1. the two notes are shown, under a label that says they are WCAG 2.2
 *      criteria and not part of the WCAG 2.1 grade, each one linked;
 *   2. the WCAG 2.1 count counts only the WCAG 2.1 list;
 *   3. a report without the field renders exactly as it did before.
 */
import "./test-helpers";
import { describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";
import ManualReviewCard from "../components/ManualReviewCard.vue";
import ScoreCard from "../components/ScoreCard.vue";
import PrintPlanButton from "../components/PrintPlanButton.vue";
import TechnicalReport from "../components/TechnicalReport.vue";
import { buildMarkdown, buildHtml, buildText } from "../composables/useReportExport";
import { BEYOND_WCAG_21_LABEL, BEYOND_WCAG_21_NOTE, beyondWcag21 } from "../utils/beyondWcag21";

const W21 = "https://www.w3.org/WAI/WCAG21/Understanding/";
const W22 = "https://www.w3.org/WAI/WCAG22/Understanding/";
const NOT_ASSESSED = [
  {
    sc: "1.4.1",
    name: "Use of Color",
    level: "A",
    reason: "needs eyes",
    url: `${W21}use-of-color.html`,
  },
  {
    sc: "1.4.5",
    name: "Images of Text",
    level: "AA",
    reason: "needs eyes",
    url: `${W21}images-of-text.html`,
  },
  {
    sc: "3.1.2",
    name: "Language of Parts",
    level: "AA",
    reason: "needs ears",
    url: `${W21}language-of-parts.html`,
  },
];
const BEYOND = [
  {
    sc: "2.5.8",
    name: "Target Size (Minimum)",
    level: "AA",
    reason: "beyond the standard your grade measures",
    url: `${W22}target-size-minimum.html`,
  },
  {
    sc: "3.3.7",
    name: "Redundant Entry",
    level: "A",
    reason: "beyond the standard your grade measures",
    url: `${W22}redundant-entry.html`,
  },
];
const conformance = (withBeyond: boolean) => ({
  status: "no-automated-failures" as const,
  headline: "No automated WCAG failures were detected.",
  failures: [],
  notAssessed: NOT_ASSESSED,
  ...(withBeyond ? { notAssessedBeyond21: BEYOND } : {}),
});
const cat = (id: string, label: string) => ({
  id,
  label,
  weight: 10,
  score: 100,
  grade: "A",
  severity: "No issues found",
  findings: ["ok"],
  explanation: "x",
  helpLinks: [],
});
const result = (withBeyond: boolean) => ({
  filename: "form.pdf",
  fileType: "pdf",
  pageCount: 2,
  overallScore: 100,
  grade: "A",
  isScanned: false,
  executiveSummary: "Passed every automated check.",
  categories: [
    cat("form_accessibility", "Form Accessibility"),
    cat("title_language", "Title & Language"),
  ],
  warnings: [],
  conformance: conformance(withBeyond),
});
const branding = {
  appName: "ICJIA Publication Accessibility Audit",
  siteUrl: "https://audit.icjia.app",
  wcagVersion: "2.1",
  wcagUnderstandingBase: W21,
};

describe("beyondWcag21 — reading the list from a report that may be anything", () => {
  it("returns the notes the engine sent", () => {
    expect(beyondWcag21(conformance(true)).map((n) => n.sc)).toEqual(["2.5.8", "3.3.7"]);
  });

  it("returns nothing for a report without the field, or with no verdict at all", () => {
    expect(beyondWcag21(conformance(false))).toEqual([]);
    for (const v of [undefined, null, "x", 7, [], {}]) expect(beyondWcag21(v)).toEqual([]);
  });

  it("never throws on a forged list, and keeps only entries that are what they say", () => {
    const forged = {
      notAssessedBeyond21: [
        null,
        "2.5.8",
        { sc: 258, name: "x" },
        { sc: "<script>", name: "x" },
        { sc: "2.5.8" },
        {
          sc: "2.5.8",
          name: "Target Size (Minimum)",
          level: 3,
          url: { toString: () => "javascript:1" },
        },
      ],
    };
    expect(beyondWcag21(forged)).toEqual([
      { sc: "2.5.8", name: "Target Size (Minimum)", level: "", url: "" },
    ]);
    expect(beyondWcag21({ notAssessedBeyond21: "nope" })).toEqual([]);
    const huge = { notAssessedBeyond21: Array.from({ length: 500 }, () => BEYOND[0]) };
    expect(beyondWcag21(huge)).toHaveLength(20);
  });

  it("the label says which standard, in plain words", () => {
    expect(BEYOND_WCAG_21_LABEL).toBe("WCAG 2.2 criteria — not part of the WCAG 2.1 grade");
    expect(BEYOND_WCAG_21_NOTE).toMatch(/exist only in WCAG 2\.2/);
    expect(BEYOND_WCAG_21_NOTE).toMatch(/not counted/);
  });
});

describe("Visual view — the check-by-hand panel", () => {
  const mountCard = (withBeyond: boolean) =>
    mount(ManualReviewCard, {
      props: {
        categories: result(withBeyond).categories,
        conformance: conformance(withBeyond) as never,
      },
    });

  it("shows the two notes in their own list, each linked", () => {
    const w = mountCard(true);
    const box = w.find('[data-testid="beyond-wcag-21"]');
    expect(box.exists()).toBe(true);
    expect(box.find("h3").text()).toBe(BEYOND_WCAG_21_LABEL);
    expect(box.text()).toContain(BEYOND_WCAG_21_NOTE);
    const links = box.findAll("a");
    expect(links.map((a) => a.text())).toEqual([
      "2.5.8 Target Size (Minimum)",
      "3.3.7 Redundant Entry",
    ]);
    expect(links.map((a) => a.attributes("href"))).toEqual(BEYOND.map((b) => b.url));
    for (const a of links) expect(a.attributes("rel")).toContain("noopener");
  });

  it("counts only the WCAG 2.1 list in the count sentence", () => {
    const text = mountCard(true).text().replace(/\s+/g, " ");
    expect(text).toMatch(/3 WCAG \d\.\d criteria were not machine-checked/);
    expect(text).not.toMatch(/5 WCAG/);
  });

  it("renders exactly as before for a report without the field", () => {
    const before = mountCard(false);
    expect(before.find('[data-testid="beyond-wcag-21"]').exists()).toBe(false);
    expect(before.text()).not.toContain("WCAG 2.2 criteria");
    // Apart from the new block, the two renderings are the same markup.
    const withBlock = mountCard(true);
    withBlock.find('[data-testid="beyond-wcag-21"]').element.remove();
    const tidy = (h: string) => h.replace(/<!--[^]*?-->/g, "").replace(/\s+/g, " ");
    expect(tidy(withBlock.html())).toBe(tidy(before.html()));
  });

  it("does not link an unsafe address", () => {
    const w = mount(ManualReviewCard, {
      props: {
        categories: result(true).categories,
        conformance: {
          ...conformance(false),
          notAssessedBeyond21: [{ ...BEYOND[0], url: "javascript:alert(1)" }],
        } as never,
      },
    });
    const a = w.find('[data-testid="beyond-wcag-21"] a');
    expect(a.attributes("href") ?? "").not.toContain("javascript");
  });
});

describe("Detailed view — the verdict panel and the technical report", () => {
  it("ScoreCard lists the notes apart from the WCAG 2.1 list, linked", () => {
    const w = mount(ScoreCard, { props: { result: result(true) as never } });
    const p = w.find('[data-testid="beyond-wcag-21"]');
    expect(p.exists()).toBe(true);
    expect(p.text()).toContain(BEYOND_WCAG_21_LABEL);
    expect(p.findAll("a").map((a) => a.attributes("href"))).toEqual(BEYOND.map((b) => b.url));
    // The WCAG 2.1 sentence does not name them.
    const na = w.findAll("p").find((x) => x.text().startsWith("Not evaluated automatically"))!;
    expect(na.text()).toContain("1.4.5 Images of Text");
    expect(na.text()).not.toContain("2.5.8");
    expect(na.text()).not.toContain("3.3.7");
  });

  it("ScoreCard shows nothing new for a report without the field", () => {
    const w = mount(ScoreCard, { props: { result: result(false) as never } });
    expect(w.find('[data-testid="beyond-wcag-21"]').exists()).toBe(false);
    expect(w.text()).not.toContain("WCAG 2.2 criteria");
  });

  it("TechnicalReport lists the notes apart, linked, and nothing for an older report", () => {
    const w = mount(TechnicalReport, { props: { result: result(true), wcagVersion: "2.1" } });
    const p = w.find('[data-testid="beyond-wcag-21"]');
    expect(p.exists()).toBe(true);
    expect(p.findAll("a").map((a) => a.text())).toEqual([
      "2.5.8 Target Size (Minimum)",
      "3.3.7 Redundant Entry",
    ]);
    const old = mount(TechnicalReport, { props: { result: result(false), wcagVersion: "2.1" } });
    expect(old.find('[data-testid="beyond-wcag-21"]').exists()).toBe(false);
  });
});

describe("exports — Text, Markdown, HTML", () => {
  it("Text: the notes under their own label, each with its link", () => {
    const text = buildText(result(true) as never, branding);
    const at = text.indexOf(`${BEYOND_WCAG_21_LABEL}:`);
    expect(at).toBeGreaterThan(text.indexOf("Not evaluated automatically"));
    const block = text.slice(at, at + 600);
    expect(block).toContain("  - 2.5.8 Target Size (Minimum)");
    expect(block).toContain(BEYOND[0]!.url);
    expect(block).toContain("  - 3.3.7 Redundant Entry");
    expect(block).toContain(BEYOND[1]!.url);
    // The WCAG 2.1 list does not hold them.
    const na = text.slice(text.indexOf("Not evaluated automatically"), at);
    expect(na).not.toContain("2.5.8");
  });

  it("Markdown: the notes as links, in their own sentence", () => {
    const md = buildMarkdown(result(true) as never, branding);
    const line = md.split("\n").find((l) => l.includes("WCAG 2.2 criteria"))!;
    expect(line).toContain(`[2.5.8 Target Size (Minimum)](${BEYOND[0]!.url})`);
    expect(line).toContain(`[3.3.7 Redundant Entry](${BEYOND[1]!.url})`);
    const na = md.split("\n").find((l) => l.includes("Not evaluated automatically"))!;
    expect(na).not.toContain("2.5.8");
  });

  it("HTML: the notes as links, in their own paragraph", () => {
    const html = buildHtml(result(true) as never, branding);
    const at = html.indexOf("WCAG 2.2 criteria — not part of the WCAG 2.1 grade");
    expect(at).toBeGreaterThan(0);
    const block = html.slice(at, html.indexOf("</p>", at));
    expect(block).toContain(`href="${BEYOND[0]!.url}"`);
    expect(block).toContain(`href="${BEYOND[1]!.url}"`);
    expect(block).toContain("2.5.8 Target Size (Minimum)");
  });

  it("an unsafe address is never written into an export as a link", () => {
    const bad = result(true);
    bad.conformance.notAssessedBeyond21 = [{ ...BEYOND[0]!, url: "javascript:alert(1)" }];
    for (const out of [
      buildText(bad as never, branding),
      buildMarkdown(bad as never, branding),
      buildHtml(bad as never, branding),
    ])
      expect(out).not.toContain("javascript:alert");
  });

  it("a report without the field exports exactly as it did before", () => {
    for (const build of [buildText, buildMarkdown, buildHtml]) {
      const without = build(result(false) as never, branding);
      expect(without).not.toContain("WCAG 2.2 criteria");
      // An empty list is the same as no list.
      const empty = result(false) as Record<string, any>;
      empty.conformance.notAssessedBeyond21 = [];
      expect(build(empty as never, branding)).toBe(without);
    }
  });
});

// Driven through the buttons a reader presses: the list could be built right
// and never handed over.
describe("the printable action steps and the personal checklist", () => {
  async function printed(which: "print-plan" | "print-checklist", r: unknown): Promise<Document> {
    let html = "";
    const realBlob = globalThis.Blob;
    const open = vi.spyOn(window, "open").mockReturnValue({} as Window);
    const url = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    vi.stubGlobal(
      "Blob",
      class extends realBlob {
        constructor(parts: BlobPart[], o?: BlobPropertyBag) {
          super(parts, o);
          html = String(parts[0]);
        }
      },
    );
    try {
      const w = mount(PrintPlanButton, { props: { result: r as never } });
      await w.get(`[data-testid="${which}"]`).trigger("click");
      w.unmount();
    } finally {
      vi.stubGlobal("Blob", realBlob);
      open.mockRestore();
      url.mockRestore();
    }
    expect(html).toContain("<!doctype html>");
    return new DOMParser().parseFromString(html, "text/html");
  }
  const heading = (d: Document) =>
    [...d.querySelectorAll("h2")].find((h) => h.textContent === BEYOND_WCAG_21_LABEL);
  const listAfter = (h: Element) => {
    expect(h.nextElementSibling?.textContent).toBe(BEYOND_WCAG_21_NOTE);
    return [...h.nextElementSibling!.nextElementSibling!.querySelectorAll("li")];
  };

  it("action steps: the notes under their own heading, each one linked", async () => {
    const rows = listAfter(heading(await printed("print-plan", result(true)))!);
    expect(rows.map((r) => r.querySelector("a")?.getAttribute("href"))).toEqual(
      BEYOND.map((b) => b.url),
    );
    expect(rows[0]!.textContent).toContain("2.5.8 Target Size (Minimum)");
  });

  it("checklist: a labelled box for each, outside the number of checks to make", async () => {
    const d = await printed("print-checklist", result(true));
    const rows = listAfter(heading(d)!);
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      const box = r.querySelector('input[type="checkbox"]')!;
      expect(d.querySelectorAll(`#${box.id}`)).toHaveLength(1);
      expect(r.querySelector(`label[for="${box.id}"]`)?.textContent).toMatch(/WCAG \d\.\d\.\d/);
    }
    const boxes = d.querySelectorAll('input[type="checkbox"]').length;
    expect(d.querySelector(".how")?.textContent).toContain(`These ${boxes - 2} item`);
  });

  it("an unsafe address is not printed, and an older report prints without the heading", async () => {
    const bad = result(true);
    bad.conformance.notAssessedBeyond21 = [{ ...BEYOND[0]!, url: "javascript:alert(1)" }];
    for (const which of ["print-plan", "print-checklist"] as const) {
      expect((await printed(which, bad)).documentElement.outerHTML).not.toContain("javascript:");
      expect(heading(await printed(which, result(false)))).toBeUndefined();
    }
  });
});
