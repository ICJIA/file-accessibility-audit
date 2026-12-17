/**
 * The guided tour of /sample-report (2026-12-17). Its position, focus trap and
 * look need a real browser and are checked there (scripts/e2e-smoke.ts); here:
 * every stop has something to point at, it never starts by itself, and real
 * reports link to it without being touched by it.
 */
import "./test-helpers";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import ReportVisualView from "../components/ReportVisualView.vue";
import SampleReportTour from "../components/SampleReportTour.vue";
import sample from "../data/sampleReport.json";
import { TOUR_STARTED_EVENT } from "../utils/analyticsEvent";
import { SAMPLE_TOUR_STEPS, TOUR_HREF } from "../utils/sampleTour";

const UPopover = {
  props: ["open", "content", "reference", "modal", "ui"],
  emits: ["update:open"],
  template: '<div v-if="open" role="dialog" class="popover"><slot name="content" /></div>',
};
const stubs = { UPopover, AppTooltip: true, Teleport: true };
const result = sample as Record<string, any>;
let wrapper: ReturnType<typeof mount> | null = null;

async function mountTour() {
  wrapper = mount(
    defineComponent({
      render: () => h("div", [h(SampleReportTour), h(ReportVisualView, { result })]),
    }),
    { attachTo: document.body, global: { stubs } },
  );
  await flushPromises();
  return wrapper;
}
const card = () => wrapper!.find('[data-testid="sample-tour-card"]');
const click = async (text: string) => {
  await card()
    .findAll("button")
    .find((b) => b.text().includes(text))!
    .trigger("click");
  await flushPromises();
};

beforeEach(() => {
  window.scrollTo = vi.fn() as any;
  window.history.replaceState(null, "", "/sample-report");
});
afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
});

describe("the sample report's guided tour", () => {
  it("has something to point at for every stop, at both widths", async () => {
    const w = await mountTour();
    for (const s of SAMPLE_TOUR_STEPS) {
      expect(w.find(s.selector).exists(), s.id).toBe(true);
      if (s.narrowSelector) expect(w.find(s.narrowSelector).exists(), s.id).toBe(true);
    }
  });

  it("does not start by itself", async () => {
    await mountTour();
    expect(card().exists()).toBe(false);
  });

  it("goes through every stop, back, and ends on its own button", async () => {
    const w = await mountTour();
    const start = w.find('[data-testid="sample-tour-start"]');
    await start.trigger("click");
    await flushPromises();
    for (const [i, s] of SAMPLE_TOUR_STEPS.entries()) {
      expect(card().find("h2").text()).toBe(s.title);
      expect(card().text()).toContain(`Stop ${i + 1} of ${SAMPLE_TOUR_STEPS.length}`);
      expect(w.find('[data-testid="sample-tour-frame"]').exists()).toBe(true);
      if (i === 1) {
        await click("Back");
        expect(card().find("h2").text()).toBe(SAMPLE_TOUR_STEPS[0]!.title);
        await click("Next");
      }
      await click(i === SAMPLE_TOUR_STEPS.length - 1 ? "Finish" : "Next");
    }
    expect(card().exists()).toBe(false);
    expect(w.find('[data-testid="sample-tour-frame"]').exists()).toBe(false);
  });

  it("counts a start once: the name and the plain page, not the steps", async () => {
    const plausible = vi.fn();
    vi.stubGlobal("plausible", plausible);
    window.history.replaceState(null, "", TOUR_HREF);
    await mountTour();
    await flushPromises();
    await click("Next");
    await click("Skip tour");
    vi.unstubAllGlobals();
    expect(plausible.mock.calls).toEqual([
      [TOUR_STARTED_EVENT, { u: `${window.location.origin}/sample-report` }],
    ]);
  });

  it("gives its dialog a name, and can be skipped", async () => {
    const w = await mountTour();
    await w.find('[data-testid="sample-tour-start"]').trigger("click");
    await flushPromises();
    const name = w.find(".popover").attributes("aria-labelledby")!;
    expect(w.find(`#${name}`).text()).toBe(SAMPLE_TOUR_STEPS[0]!.title);
    await click("Skip tour");
    expect(card().exists()).toBe(false);
  });

  it("starts from a real report's link, once: the address is cleaned", async () => {
    window.history.replaceState(null, "", TOUR_HREF);
    await mountTour();
    await flushPromises();
    expect(card().exists()).toBe(true);
    expect(window.location.search).toBe("");
  });

  it("leaves out a stop whose section is not on the page", async () => {
    wrapper = mount(SampleReportTour, { attachTo: document.body, global: { stubs } });
    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(card().exists()).toBe(false);
  });

  it("is offered on a real report as a link in a new tab, and not in the sample or an export", () => {
    const link = (tourLink?: boolean, r = result) =>
      mount(ReportVisualView, { props: { result: r, tourLink }, global: { stubs } }).find(
        '[data-testid="report-tour-link"]',
      );
    const p = link(true);
    expect(p.find("a").attributes()).toMatchObject({ href: TOUR_HREF, target: "_blank" });
    expect(p.text()).toContain("opens in a new tab");
    expect(p.attributes("data-export-exclude")).toBeDefined();
    expect(link().exists()).toBe(false);
    expect(link(true, { ...result, categories: [] }).exists()).toBe(false);
  });
});
