/**
 * The default layout, mounted: its landmarks, the skip link, and the header
 * title that starts a new audit.
 *
 * These replace seven tests in accessibility.test.ts that read
 * layouts/default.vue as text (2026-12-04): "contains `<main`", "contains
 * `<nav`", "matches /@click\.prevent="goAnalyze"/". A commented-out <main>, a
 * skip link whose handler did nothing, or a title link that no longer reset
 * anything passed all of them. layoutLandmarks.test.ts still holds the
 * pairings that only exist between files (print selectors, the stylesheet's
 * focus style); this file holds what the rendered layout does.
 */
import "./test-helpers";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, reactive } from "vue";
import { useTokenColors } from "../composables/useTokenColors";
import DefaultLayout from "../layouts/default.vue";

const g = globalThis as any;
const route = reactive({ fullPath: "/", path: "/", meta: {} as Record<string, unknown> });
const goAnalyze = vi.fn();
// One colour-mode object for the whole mounted tree, as @nuxtjs/color-mode
// gives: `preference` is what the visitor chose, `value` what is shown.
const colorMode = reactive({ value: "dark", preference: "dark" });

// The Scoring Rubric modal: its trigger (default slot) and its content, both
// rendered, so the links inside the rubric are on the page under test.
const UModal = defineComponent({
  name: "UModal",
  setup(_p, { slots }) {
    return () => h("div", [slots.default?.(), slots.content?.({ close: () => {} })]);
  },
});

function mountLayout() {
  return mount(DefaultLayout, {
    shallow: true,
    attachTo: document.body,
    slots: { default: '<p data-testid="page">The page</p>' },
    global: {
      provide: { goAnalyze },
      // Unresolved here (Nuxt auto-imports them); none is under test.
      stubs: { AboutMenu: true, ServerStatusIndicator: true, UModal },
    },
  });
}

let previous: Record<string, unknown>;
beforeEach(() => {
  previous = {
    useColorMode: g.useColorMode,
    useRoute: g.useRoute,
    useTokenColors: g.useTokenColors,
    useRuntimeConfig: g.useRuntimeConfig,
  };
  // The shared stub leaves the two configurable outside links empty, which
  // hides them. Production sets both.
  const base = previous.useRuntimeConfig as () => { public: Record<string, unknown> };
  g.useRuntimeConfig = () => ({
    public: {
      ...base().public,
      faqsUrl: "https://faqs.example.test/",
      githubUrl: "https://code.example.test/repo",
    },
  });
  route.fullPath = "/";
  route.meta = {};
  goAnalyze.mockReset();
  colorMode.value = "dark";
  colorMode.preference = "dark";
  g.useColorMode = () => colorMode;
  g.useRoute = () => route;
  g.useTokenColors = useTokenColors;
});
afterEach(() => {
  Object.assign(g, previous);
  document.body.innerHTML = "";
});

describe("default layout — landmarks (WCAG 1.3.1, 2.4.1)", () => {
  it("renders one header, one main, one footer, and a named nav inside the header", () => {
    const w = mountLayout();
    expect(w.findAll("header")).toHaveLength(1);
    expect(w.findAll("main")).toHaveLength(1);
    expect(w.findAll("footer")).toHaveLength(1);
    const nav = w.find("header nav");
    expect(nav.exists()).toBe(true);
    expect(nav.attributes("aria-label")).toBeTruthy();
    // Native elements already are the landmarks; a role would be redundant.
    for (const tag of ["header", "main", "footer"]) {
      expect(w.find(tag).attributes("role"), tag).toBeUndefined();
    }
    w.unmount();
  });

  it("the page's content is rendered inside main, and nowhere else", () => {
    const w = mountLayout();
    expect(w.findAll('[data-testid="page"]')).toHaveLength(1);
    expect(w.find('main [data-testid="page"]').exists()).toBe(true);
    w.unmount();
  });

  it("header, main and footer come in that order", () => {
    const w = mountLayout();
    const following = (a: string, b: string) =>
      w.find(a).element.compareDocumentPosition(w.find(b).element) &
      Node.DOCUMENT_POSITION_FOLLOWING;
    expect(following("header", "main")).toBeTruthy();
    expect(following("main", "footer")).toBeTruthy();
    w.unmount();
  });
});

describe("default layout — skip link (WCAG 2.4.1)", () => {
  it("is the first focusable element, and names a main that can take focus", () => {
    const w = mountLayout();
    const first = w.find("a[href], button, input, select, textarea, [tabindex]");
    expect(first.text()).toBe("Skip to main content");
    const target = first.attributes("href")!;
    expect(target).toBe("#main-content");
    const main = w.find("main");
    expect(`#${main.attributes("id")}`).toBe(target);
    // Not focusable by Tab, focusable by script: that is what -1 means.
    expect(main.attributes("tabindex")).toBe("-1");
    w.unmount();
  });

  it("pressing it moves focus to main and does not navigate", async () => {
    const w = mountLayout();
    const main = w.find("main").element as HTMLElement;
    main.scrollIntoView = vi.fn();
    expect(document.activeElement).not.toBe(main);

    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    w.find("a.skip-link").element.dispatchEvent(click);
    expect(document.activeElement).toBe(main);
    expect(main.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(click.defaultPrevented).toBe(true);
    w.unmount();
  });
});

// WCAG 2.1.1 Keyboard. The header title is the ONLY way to reset the app and
// start a new audit — the redundant "Analyze" nav links were removed in
// v1.41.0. It must therefore be operable without a mouse. A bare `@click` on
// the <h1> (which is what this was) gives no focus, no Enter activation and
// no role.
describe("default layout — the header title starts a new audit", () => {
  it("is a real link home inside the h1, the only h1", () => {
    const w = mountLayout();
    expect(w.findAll("h1")).toHaveLength(1);
    const link = w.find("h1 a");
    expect(link.attributes("href")).toBe("/");
    // A link is focusable by itself; nothing may take that away.
    expect(link.attributes("tabindex")).toBeUndefined();
    expect(link.text().length).toBeGreaterThan(0);
    w.unmount();
  });

  it("pressing the link resets the audit, once, without a page load", () => {
    const w = mountLayout();
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    w.find("h1 a").element.dispatchEvent(click);
    expect(goAnalyze).toHaveBeenCalledTimes(1);
    expect(click.defaultPrevented).toBe(true);
    w.unmount();
  });

  it("a press on the heading outside the link does nothing — the heading is not a control", () => {
    const w = mountLayout();
    w.find("h1").element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(goAnalyze).not.toHaveBeenCalled();
    w.unmount();
  });

  it("no second control named 'Analyze' duplicates it", () => {
    const w = mountLayout();
    const names = w.findAll("header a, header button").map((el) => el.text().trim());
    expect(names.length).toBeGreaterThan(3);
    expect(names.filter((n) => /^analyze$/i.test(n))).toEqual([]);
    w.unmount();
  });
});

describe("default layout — links that leave the site", () => {
  it("every new-tab link to another origin drops the opener and the referrer", () => {
    const w = mountLayout();
    const external = w
      .findAll('a[target="_blank"]')
      .filter((a) => /^https?:/.test(a.attributes("href") ?? ""));
    const hrefs = external.map((a) => a.attributes("href"));
    // The configured ones (bound :href, which a search of the source for
    // href="https never saw) and the ones written into the rubric.
    expect(hrefs).toContain("https://faqs.example.test/");
    expect(hrefs).toContain("https://code.example.test/repo");
    expect(hrefs).toContain("https://code.example.test/repo/blob/main/CHANGELOG.md");
    expect(hrefs.some((x) => x!.startsWith("https://www.w3.org/"))).toBe(true);
    expect(external.length).toBeGreaterThanOrEqual(6);
    for (const a of external) {
      const rel = (a.attributes("rel") ?? "").split(/\s+/);
      expect(rel, a.attributes("href")).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
    }
    w.unmount();
  });

  it("no new-tab link at all is left without noopener", () => {
    const w = mountLayout();
    for (const a of w.findAll('a[target="_blank"]')) {
      expect(a.attributes("rel") ?? "", a.attributes("href")).toMatch(/\bnoopener\b/);
    }
    w.unmount();
  });
});

describe("default layout — the colour-mode button", () => {
  const toggle = (w: ReturnType<typeof mountLayout>) =>
    w
      .findAll("header button")
      .filter((b) => /^Switch to (light|dark) mode$/.test(b.attributes("aria-label") ?? ""));

  it("is one button, named for what pressing it will do", async () => {
    const w = mountLayout();
    expect(toggle(w)).toHaveLength(1);
    expect(toggle(w)[0]!.attributes("aria-label")).toBe("Switch to light mode");
    expect(toggle(w)[0]!.attributes("type")).toBe("button");
    // Icon only: the name is the aria-label, the icon is decoration.
    expect(toggle(w)[0]!.text()).toBe("");
    expect(toggle(w)[0]!.find("svg").attributes("aria-hidden")).toBe("true");

    colorMode.value = "light";
    await nextTick();
    expect(toggle(w)[0]!.attributes("aria-label")).toBe("Switch to dark mode");
    w.unmount();
  });

  it("pressing it chooses the other theme, and pressing again chooses the first", async () => {
    const w = mountLayout();
    await toggle(w)[0]!.trigger("click");
    expect(colorMode.preference).toBe("light");

    colorMode.value = "light"; // the module applies the preference
    await nextTick();
    await toggle(w)[0]!.trigger("click");
    expect(colorMode.preference).toBe("dark");
    w.unmount();
  });
});
