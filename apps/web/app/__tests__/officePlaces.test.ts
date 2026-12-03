/** Word, PowerPoint, Excel: which picture, which table, which link? (2026-12-03) */
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import * as vue from "vue";
import "./test-helpers";
import { officeToFix } from "~/utils/officePlaces";
import { buildActionPlan } from "~/utils/actionPlan";
import { buildPrintablePlan } from "~/utils/printablePlan";
import ActionPlan from "~/components/ActionPlan.vue";

const place = (code: string, office: unknown) => ({
  code,
  kind: "failure",
  text: "Where: …",
  office,
});
const category = (id: string, ...details: any[]) => ({
  id,
  label: id,
  score: 50,
  grade: "F",
  severity: "Moderate",
  findings: details.map((d) => d.text),
  findingDetails: details,
});

describe("an Office place, as a person finds it", () => {
  it("reads the slide and name, and says what to do", () => {
    const w = officeToFix(
      [place("pptx.alt_text.where_image", { kind: "image", slide: 4, name: "Picture 3" })],
      "pptx",
    )!;
    expect(w.kind).toBe("image");
    expect(w.items[0]).toMatchObject({
      place: "Slide 4 · Picture 3",
      action:
        "Right-click it → View Alt Text, and describe it — or mark it as decorative if it carries no meaning",
    });
    expect(w.items[0]!.step).toMatch(/^Slide 4 · Picture 3: right-click it/);
  });

  it("keeps the count line, ignores another format's codes and hostile values, never throws", () => {
    const w = officeToFix(
      [
        place("xlsx.link_quality.where_link", { kind: "link", sheet: "Budget", cell: "B7" }),
        {
          code: "xlsx.link_quality.where_more",
          kind: "failure",
          text: "And 3 more link(s) like these.",
        },
        place("docx.link_quality.where_link", { kind: "link", section: "X" }),
        place("xlsx.link_quality.where_link", { kind: "nope" }),
        null,
        7,
      ],
      "xlsx",
    )!;
    expect(w.items.map((i) => i.place)).toEqual(["Sheet “Budget” · cell B7"]);
    expect(w.more).toBe("And 3 more link(s) like these.");
    expect(officeToFix("x", "docx")).toBeNull();
    expect(officeToFix([], "pdf")).toBeNull();
  });
});

describe("in the plan", () => {
  it("shows a box headed by what it lists, adds the places to the steps, and prints them", () => {
    (globalThis as any).computed ??= vue.computed;
    const details = Array.from({ length: 7 }, (_, k) =>
      place("docx.alt_text.where_image", {
        kind: "image",
        name: `Picture ${k + 1}`,
        section: "Budget",
      }),
    );
    const steps = buildActionPlan([category("alt_text", ...details)], "docx", null);
    const s = steps[0]!;
    expect(s.whereOffice?.items).toHaveLength(7);
    expect(s.routes[0]!.steps.at(-1)).toBe(
      "Under the heading “Budget” · Picture 7: right-click it → View Alt Text, and describe it — or mark it as decorative if it carries no meaning.",
    );
    const w = mount(ActionPlan, { props: { steps } });
    const box = w.get('[data-testid="step-where-office"]');
    expect(box.get("h4").text()).toBe("Where to find each image");
    expect(box.findAll('[data-testid="step-where-office-item"]')).toHaveLength(5);
    const html = buildPrintablePlan({ steps, filename: "a.docx" } as any);
    expect(html).toContain("Where to find each image");
    expect(html).toContain("Under the heading “Budget” · Picture 1");
  });
});
