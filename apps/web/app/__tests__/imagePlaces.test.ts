/** "Image 7 has no alt text" — which one is Image 7? (2026-12-03) */
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import * as vue from "vue";
import "./test-helpers";
import { imagesToFix } from "~/utils/imagePlaces";
import { buildActionPlan } from "~/utils/actionPlan";
import { buildPrintablePlan } from "~/utils/printablePlan";
import PageMap from "~/components/PageMap.vue";
import ActionPlan from "~/components/ActionPlan.vue";

const image = (over: object = {}) => ({
  page: 4,
  onPage: 2,
  ofOnPage: 3,
  box: [0.05, 0.05, 0.35, 0.2],
  listed: 7,
  kind: "picture",
  ...over,
});
const detail = (img: unknown, k = 0) => ({
  code: "pdf.alt_text.where_image",
  kind: "failure",
  text: `Where: ${k}`,
  image: img,
});
const missing = {
  code: "pdf.alt_text.images_with_alt",
  kind: "signal",
  text: "3 of 10 image(s) have alternative text",
  count: 3,
  total: 10,
};
const category = (...details: any[]) => ({
  id: "alt_text",
  label: "Alt Text on Images",
  score: 30,
  grade: "F",
  severity: "Critical",
  findings: [missing, ...details].map((d) => d.text),
  findingDetails: [missing, ...details],
});
const plan = (...details: any[]) =>
  buildActionPlan([category(...details)], "pdf", "Microsoft Word")[0]!;
const only = (over: object = {}) => imagesToFix([detail(image(over))])!.images[0]!;

describe("an image, as a person finds it", () => {
  it("names the page, which picture, and where on the page", () => {
    expect(only()).toMatchObject({
      place: "Page 4 · Picture 2 of 3, counting from the top",
      position: "at the top left of the page, about a third of the page wide",
      action: "Describe it, or mark it as decoration if it carries no meaning",
      box: [0.05, 0.05, 0.35, 0.2],
    });
    expect(only().step).toBe(
      "Go to page 4: picture 2 of 3, counting from the top, at the top left of the page, about a third of the page wide (Image 7 in the findings). Describe it, or mark it as decoration if it carries no meaning.",
    );
  });

  it("says the only picture is the only one", () => {
    expect(only({ onPage: 1, ofOnPage: 1 }).place).toBe("Page 4 · The only picture on the page");
  });

  it("gives drawn shapes and pictures outside the tags their own fix", () => {
    expect(only({ kind: "drawn", box: undefined, onPage: undefined }).action).toMatch(
      /^A drawn shape, not a picture: mark it as decoration/,
    );
    const outside = only({ kind: "untagged", listed: undefined });
    expect(outside.action).toMatch(/^Outside the tags/);
    expect(outside.step).not.toContain("in the findings");
  });

  it("names several drawn shapes on a page as one place", () => {
    const shapes = only({
      kind: "drawn",
      box: undefined,
      onPage: undefined,
      listed: undefined,
      count: 3,
      listedAll: [6, 7, 9],
    });
    expect(shapes.place).toBe("Page 4 · 3 drawn shapes");
    expect(shapes.step).toBe(
      "Go to page 4: 3 drawn shapes (Images 6, 7, 9 in the findings). Drawn shapes, not pictures: mark each as decoration, or describe it if it carries meaning.",
    );
  });

  it("leaves out what the stored report does not say, and never throws", () => {
    const bare = only({
      onPage: undefined,
      ofOnPage: undefined,
      box: undefined,
      listed: undefined,
    });
    expect(bare.place).toBe("Page 4");
    expect(bare.position).toBe("");
    expect(bare.box).toBeNull();
    expect(bare.step).toBe(
      "Go to page 4. Describe it, or mark it as decoration if it carries no meaning.",
    );
    // A count that cannot be true is not shown.
    expect(only({ onPage: 5, ofOnPage: 3 }).place).toBe("Page 4");
    for (const bad of [
      null,
      7,
      "x",
      { kind: "picture" },
      image({ kind: "photo" }),
      image({ page: 0 }),
    ]) {
      expect(imagesToFix([detail(bad)])).toBeNull();
    }
    expect(imagesToFix("not a list")).toBeNull();
    expect(only({ box: [0, 0, 9, 9] }).box).toBeNull();
  });
});

describe("Where to fix it, for images, in the plan", () => {
  it("puts the places in the Acrobat steps, after the usual ones", () => {
    const s = plan(detail(image()), detail(image({ page: 9, onPage: 1, ofOnPage: 1 })));
    expect(s.whereImages?.images).toHaveLength(2);
    const acrobat = s.routes.find((r) => r.tool === "acrobat")!;
    expect(acrobat.steps.at(-1)).toMatch(/^Go to page 9: the only picture on the page/);
  });

  it("a report from before the places were named is as it was", () => {
    const s = plan();
    expect(s.whereImages).toBeUndefined();
  });

  it("shows the places before the steps, with a drawing of the page, and all on request", async () => {
    (globalThis as any).computed ??= vue.computed;
    const details = Array.from({ length: 8 }, (_, k) => detail(image({ page: k + 1 }), k));
    const w = mount(ActionPlan, {
      props: { steps: buildActionPlan([category(...details)], "pdf", "Microsoft Word") },
    });
    const box = w.get('[data-testid="step-where-images"]');
    expect(box.text()).toContain("Where to find each image");
    expect(box.findAll('[data-testid="step-where-image"]')).toHaveLength(5);
    const first = box.get('[data-testid="step-where-image"]');
    expect(first.findAll("p").map((p) => p.text())).toEqual([
      "Page 1 · Picture 2 of 3, counting from the top",
      "At the top left of the page, about a third of the page wide",
      "Describe it, or mark it as decoration if it carries no meaning.",
    ]);
    expect(box.findAll('[data-testid="page-map"]')).toHaveLength(5);
    expect(box.element.closest(".plan-step-body")).toBeNull();
    await w.get('[data-testid="step-where-images-all"]').trigger("click");
    expect(w.findAll('[data-testid="step-where-image"]')).toHaveLength(8);
  });

  it("is on paper too", () => {
    const s = plan(detail(image()));
    const html = buildPrintablePlan({ steps: [s], filename: "a.pdf" } as any);
    expect(html).toContain("Where to find each image");
    expect(html).toContain("Page 4 · Picture 2 of 3, counting from the top");
  });
});

describe("PageMap", () => {
  it("marks the picture's part of the page, hidden from screen readers", () => {
    const w = mount(PageMap, { props: { box: [0.05, 0.05, 0.45, 0.2] } });
    expect(w.attributes("aria-hidden")).toBe("true");
    const hit = w.get(".page-map-hit").attributes("style") ?? "";
    expect(hit).toContain("left: 5%");
    expect(hit).toContain("width: 40%");
    expect(w.text()).toBe("Here");
  });

  it("draws a tiny picture big enough to see, still inside the page", () => {
    const w = mount(PageMap, { props: { box: [0.97, 0.98, 0.99, 0.99] } });
    const hit = w.get(".page-map-hit").attributes("style") ?? "";
    expect(hit).toContain("width: 6%");
    expect(hit).toContain("left: 94%");
    expect(w.text()).toBe("");
  });

  it("leaves the word out of a mark too small to hold it", () => {
    for (const box of [
      [0.05, 0.3, 0.35, 0.45],
      [0.05, 0.3, 0.9, 0.39],
    ] as const)
      expect(mount(PageMap, { props: { box: [...box] } }).text()).toBe("");
  });
});
