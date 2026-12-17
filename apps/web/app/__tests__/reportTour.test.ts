/**
 * The guided tour of a report (2026-12-17). Its position, focus trap and
 * look need a real browser and are checked there (scripts/e2e-smoke.ts); here:
 * every stop has something to point at, it never starts by itself, and a real
 * report offers the tour of itself.
 */
import "./test-helpers";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import ReportVisualView from "../components/ReportVisualView.vue";
import ReportTour from "../components/ReportTour.vue";
import sample from "../data/sampleReport.json";
import { TOUR_STARTED_EVENT } from "../utils/analyticsEvent";
import { REPORT_TOUR_STEPS, TOUR_HREF } from "../utils/reportTour";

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
      render: () => h("div", [h(ReportTour, { autostart: true }), h(ReportVisualView, { result })]),
    }),
    { attachTo: document.body, global: { stubs } },
  );
  await flushPromises();
  return wrapper;
}
const card = () => wrapper!.find('[data-testid="report-tour-card"]');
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
    for (const s of REPORT_TOUR_STEPS) {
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
    const start = w.find('[data-testid="report-tour-start"]');
    await start.trigger("click");
    await flushPromises();
    for (const [i, s] of REPORT_TOUR_STEPS.entries()) {
      expect(card().find("h2").text()).toBe(s.title);
      expect(card().text()).toContain(`Stop ${i + 1} of ${REPORT_TOUR_STEPS.length}`);
      expect(w.find('[data-testid="report-tour-frame"]').exists()).toBe(true);
      if (i === 1) {
        await click("Back");
        expect(card().find("h2").text()).toBe(REPORT_TOUR_STEPS[0]!.title);
        await click("Next");
      }
      await click(i === REPORT_TOUR_STEPS.length - 1 ? "Finish" : "Next");
    }
    expect(card().exists()).toBe(false);
    expect(w.find('[data-testid="report-tour-frame"]').exists()).toBe(false);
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
    await w.find('[data-testid="report-tour-start"]').trigger("click");
    await flushPromises();
    const name = w.find(".popover").attributes("aria-labelledby")!;
    expect(w.find(`#${name}`).text()).toBe(REPORT_TOUR_STEPS[0]!.title);
    await click("Skip tour");
    expect(card().exists()).toBe(false);
  });

  it("starts from a link to the sample that asks for it, once: the address is cleaned", async () => {
    window.history.replaceState(null, "", TOUR_HREF);
    await mountTour();
    await flushPromises();
    expect(card().exists()).toBe(true);
    expect(window.location.search).toBe("");
  });

  it("leaves out a stop whose section is not on the page", async () => {
    wrapper = mount(ReportTour, { attachTo: document.body, global: { stubs } });
    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(card().exists()).toBe(false);
  });

  it("runs on the reader's own report, and leaves out what that report does not have", async () => {
    window.history.replaceState(
      null,
      "",
      "/report/0b9c7c1e-1111-4222-8333-444455556666?tour=start",
    );
    const plausible = vi.fn();
    vi.stubGlobal("plausible", plausible);
    const clean = {
      ...result,
      categories: result.categories.filter((c: any) => c.score === null || c.score === 100),
      scoreProfiles: undefined,
      conformance: { ...result.conformance, failures: [], verdict: "no-failures-detected" },
    };
    wrapper = mount(ReportVisualView, {
      props: { result: clean, tour: true },
      attachTo: document.body,
      global: { stubs },
    });
    await flushPromises();
    expect(card().exists(), "the address starts only the sample's tour").toBe(false);
    const offer = wrapper.find('[data-testid="report-tour"]');
    expect(offer.attributes("data-export-exclude")).toBeDefined();
    expect(offer.find("a").exists(), "no link to another report").toBe(false);
    expect(offer.find("button").text()).toBe("Take a tour of this report");
    await offer.find("button").trigger("click");
    await flushPromises();
    vi.unstubAllGlobals();
    expect(card().text()).toContain("Stop 1 of 4");
    expect(plausible.mock.calls).toEqual([
      [TOUR_STARTED_EVENT, { u: `${window.location.origin}/report` }],
    ]);
  });

  it("is not offered by the sample's own report view, or where there are no categories", () => {
    const offered = (props: Record<string, unknown>) =>
      mount(ReportVisualView, { props: props as any, global: { stubs } })
        .find('[data-testid="report-tour"]')
        .exists();
    expect(offered({ result })).toBe(false);
    expect(offered({ result: { ...result, categories: [] }, tour: true })).toBe(false);
  });
});
