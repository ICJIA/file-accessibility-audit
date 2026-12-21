/** Defects found by the website review of 2026-12-21, one test each. */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mount } from "@vue/test-utils";
import { buildActionPlan } from "~/utils/actionPlan";
import { findingMark, firstActionableFinding } from "~/utils/findings";
import AutomationLimitBand from "~/components/AutomationLimitBand.vue";

const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const cat = (id: string, severity: string, findings: string[] = ["x"]) => ({
  id,
  label: id,
  severity,
  findings,
});

describe("the order of the fixes", () => {
  const others = [cat("heading_structure", "Critical"), cat("alt_text", "Critical")];
  it("puts adding tags first when a PDF has none: the other fixes are made on them", () => {
    for (const line of [
      "Document is NOT tagged — no StructTreeRoot found",
      "A tag structure (StructTreeRoot) is present but EMPTY — it references no paragraphs, headings, figures, tables, lists, or marked content.",
    ]) {
      const plan = buildActionPlan(
        [
          ...others,
          cat("text_extractability", "Moderate", ["PDF contains extractable text", line]),
        ],
        "pdf",
      );
      expect(plan.map((s) => s.categoryId)[0]).toBe("text_extractability");
      expect(plan.map((s) => s.rank)).toEqual([1, 2, 3]);
      expect(plan.map((s) => !!s.othersNeedThis)).toEqual([true, false, false]);
    }
  });
  it("stays by severity when the PDF has tags", () => {
    const plan = buildActionPlan(
      [cat("text_extractability", "Moderate", ["Some fonts are not embedded"]), ...others],
      "pdf",
    );
    expect(plan.map((s) => s.categoryId)[0]).toBe("heading_structure");
    expect(plan.some((s) => s.othersNeedThis)).toBe(false);
  });
});

describe("a line that says something is right", () => {
  const good = "PDF contains extractable text";
  const fonts =
    "All fonts are embedded — text will render correctly regardless of the user's installed fonts";
  const bad = "Document is NOT tagged — no StructTreeRoot found";
  it("does not wear its category's ✗", () => {
    expect(findingMark(good, 50).icon).toBe("✓");
    expect(findingMark(fonts, 20).icon).toBe("✓");
    expect(findingMark(bad, 50).icon).toBe("✗");
    expect(
      findingMark("Excel does not store a document language, so WCAG 3.1.1 is not assessed.", 0)
        .icon,
    ).toBe("•");
  });
  it("is not given as the problem", () => {
    expect(firstActionableFinding([good, bad])).toBe(bad);
  });
  it("is still written by the engine in those words", () => {
    const engine = readFileSync(
      resolve(__dirname, "../../../../packages/analyzer/src/scoring/pdf.ts"),
      "utf8",
    );
    expect(engine).toContain(`"${good}"`);
    expect(engine).toContain(`"${fonts}"`);
  });
});

it("the coverage note does not say a PDF's contrast was checked", () => {
  expect(mount(AutomationLimitBand).text().replace(/\s+/g, " ")).toContain(
    "in Office files, contrast clears the minimums",
  );
});

it("a report that is not there offers a way on", () => {
  for (const page of ["pages/report/[id].vue", "pages/page-report/[id].vue"]) {
    const error = read(page).split("<!-- Error -->")[1]!.split("<!-- Report -->")[0]!;
    expect(error).toContain('<NuxtLink to="/"');
    expect(error).toContain("ask them for a new one");
  }
});

it("starting over goes back to the Simple view and to the upload box", () => {
  const fn = read("pages/index.vue").split("function clearResults()")[1]!.split("\n}\n")[0]!;
  expect(fn).toContain('setViewMode("visual")');
  expect(fn).toContain('[data-testid="dropzone"]');
});
