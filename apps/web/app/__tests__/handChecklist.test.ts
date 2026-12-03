/** A checklist of the checks only a person can make, to tick and sign (2026-12-03). */
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import * as vue from "vue";
import "./test-helpers";
import { buildHandChecklist } from "~/utils/handChecklist";
import PrintPlanButton from "~/components/PrintPlanButton.vue";

const opts = {
  filename: "annual-report.pdf",
  fileTypeLabel: "PDF",
  generatedAt: new Date("2026-12-03T12:00:00Z"),
  manualChecks: [
    {
      id: "alt_text",
      label: "Alt Text on Images",
      verified: "Every image has alternative text.",
      confirm: "Read each description: does it say what the picture shows?",
    },
    {
      id: "heading_structure",
      label: "Heading Structure",
      verified: "No headings were found.",
      confirm: "Check whether the document has sections that need headings.",
      tone: "caution" as const,
    },
  ],
  notAssessed: [
    { sc: "1.4.3", name: "Contrast (Minimum)", level: "AA", reason: "Not measured in PDFs." },
  ],
};

const doc = (html: string) => new DOMParser().parseFromString(html, "text/html");

describe("the checklist page", () => {
  it("gives every check a labelled box to tick, and a place to sign", () => {
    const d = doc(buildHandChecklist(opts));
    const boxes = [...d.querySelectorAll('input[type="checkbox"]')];
    expect(boxes).toHaveLength(3);
    for (const b of boxes) {
      const label = d.querySelector(`label[for="${b.id}"]`);
      expect(label?.textContent?.trim().length).toBeGreaterThan(0);
    }
    expect(d.querySelector(".sign")?.textContent).toMatch(/Checked by.*Date.*Signature/s);
    expect(d.querySelector("h1")?.textContent).toBe("Checks only a person can make");
    expect(d.body.textContent).toContain("These 3 items need a person");
  });

  it("puts a check that was skipped with the unchecked items, never under passed", () => {
    const d = doc(buildHandChecklist(opts));
    const [passed, unchecked] = [...d.querySelectorAll("h2 + ol")];
    expect(passed!.textContent).toContain("Alt Text on Images");
    expect(passed!.textContent).not.toContain("Heading Structure");
    expect(unchecked!.textContent).toContain("Heading Structure");
    expect(unchecked!.textContent).toContain("WCAG 1.4.3 Contrast (Minimum) (Level AA)");
    expect(unchecked!.textContent).toContain("Not measured in PDFs.");
  });

  it("escapes everything that comes from the report", () => {
    const html = buildHandChecklist({
      ...opts,
      filename: "<img src=x onerror=alert(1)>.pdf",
      notAssessed: [{ sc: "1.1.1", name: "<b>x</b>", level: "A", reason: "<script>1</script>" }],
    });
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>1");
    expect(html).not.toContain("<b>x</b>");
  });

  it("does not throw on a malformed stored report, and leaves the bad entries out (red/blue 2026-12-03)", () => {
    const html = buildHandChecklist({
      filename: "a.pdf",
      manualChecks: [null, { label: 5 }, opts.manualChecks[0]] as never,
      notAssessed: [null, { sc: 5 }, { name: null }, opts.notAssessed[0]] as never,
    });
    const d = doc(html);
    expect(d.querySelectorAll('input[type="checkbox"]')).toHaveLength(2);
  });

  it("says so when the report lists nothing, and still asks for a read-through", () => {
    const html = buildHandChecklist({ filename: "a.pdf" });
    expect(html).toContain("lists no checks for a person");
    expect(html).not.toContain('type="checkbox"');
  });
});

describe("the card that opens it", () => {
  it("sits beside the action steps when there is something to check", () => {
    (globalThis as any).computed ??= vue.computed;
    const w = mount(PrintPlanButton, {
      props: {
        result: {
          filename: "a.pdf",
          fileType: "pdf",
          overallScore: 100,
          grade: "A",
          categories: [
            {
              id: "alt_text",
              label: "Alt Text on Images",
              score: 100,
              grade: "A",
              severity: "Pass",
              findings: ["All 2 tagged image(s) have alternative text"],
            },
          ],
        } as any,
      },
    });
    const btn = w.find('[data-testid="print-checklist"]');
    expect(btn.exists()).toBe(true);
    expect(btn.text()).toBe("Checklist for a person");
    expect(w.find('[data-testid="print-plan"]').exists()).toBe(true);
  });
});
