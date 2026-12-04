import "./test-helpers";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick, reactive } from "vue";
import { useTokenColors } from "../composables/useTokenColors";
import DefaultLayout from "../layouts/default.vue";

// The header's site links collapse behind a Menu button on a narrow screen.
// These pin the parts a keyboard or screen-reader user depends on.
//
// Until 2026-12-04 every test here matched text in layouts/default.vue: that
// the file contained `@keydown.esc="closeMenu(true)"`, a `watch(` on the
// route, and so on. A closeMenu that did nothing passed them all. They now
// mount the layout and use the menu. What a stylesheet does (hide the links
// below the breakpoint) cannot be seen in this DOM, so that one test still
// reads main.css — and checks the class the layout really puts on the nav.
const css = readFileSync(resolve(__dirname, "../assets/css/main.css"), "utf8");

const g = globalThis as any;
const route = reactive({ fullPath: "/", path: "/", meta: {} as Record<string, unknown> });

function mountLayout() {
  return mount(DefaultLayout, {
    shallow: true,
    attachTo: document.body,
    // Unresolved here (Nuxt auto-imports them); none is part of the menu.
    global: {
      provide: { goAnalyze: () => {} },
      stubs: { AboutMenu: true, ServerStatusIndicator: true, UModal: true },
    },
  });
}
type Layout = ReturnType<typeof mountLayout>;
const button = (w: Layout) => w.find('[data-testid="site-menu-button"]');
const nav = (w: Layout) => w.find("nav#site-nav");

let previous: Record<string, unknown>;
beforeEach(() => {
  previous = { useRoute: g.useRoute, useTokenColors: g.useTokenColors };
  route.fullPath = "/";
  g.useRoute = () => route;
  g.useTokenColors = useTokenColors;
});
afterEach(() => {
  Object.assign(g, previous);
  document.body.innerHTML = "";
});

describe("narrow-screen site menu", () => {
  it("is a real button that says whether the menu is open and which element it controls", async () => {
    const w = mountLayout();
    const b = button(w);
    expect(b.element.tagName).toBe("BUTTON");
    expect(b.attributes("type")).toBe("button");
    // It names an element that exists, and that element is the nav.
    expect(w.find(`#${b.attributes("aria-controls")}`).element).toBe(nav(w).element);

    expect(b.attributes("aria-expanded")).toBe("false");
    expect(nav(w).classes()).not.toContain("is-open");
    await b.trigger("click");
    expect(b.attributes("aria-expanded")).toBe("true");
    expect(nav(w).classes()).toContain("is-open");
    await b.trigger("click");
    expect(b.attributes("aria-expanded")).toBe("false");
    expect(nav(w).classes()).not.toContain("is-open");
    w.unmount();
  });

  it("has a visible text name, and its icon is hidden from assistive technology", () => {
    const w = mountLayout();
    const b = button(w);
    expect(b.text()).toBe("Menu");
    expect(b.attributes("aria-label")).toBeUndefined();
    expect(b.findAll("svg")).toHaveLength(1);
    expect(b.find("svg").attributes("aria-hidden")).toBe("true");
    w.unmount();
  });

  it("is shown only below the breakpoint the stylesheet collapses the links at", () => {
    const w = mountLayout();
    // The button disappears at md (768px) and up...
    expect(button(w).classes()).toContain("md:hidden");
    // ...and below it the stylesheet hides the nav unless it carries the class
    // the open menu puts on it (checked on the mounted nav in the first test).
    expect(nav(w).classes()).toContain("site-nav");
    expect(css).toMatch(/@media \(max-width: 767\.98px\) \{\s+\.site-nav \{/);
    expect(css).toMatch(/\.site-nav:not\(\.is-open\) \{\s+display: none;/);
    w.unmount();
  });

  it("comes before the links in the document, so Tab moves from it into the opened menu", () => {
    const w = mountLayout();
    const position = button(w).element.compareDocumentPosition(nav(w).element);
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    w.unmount();
  });

  it("Escape closes it and puts focus back on the button", async () => {
    const w = mountLayout();
    const b = button(w);
    await b.trigger("click");
    expect(b.attributes("aria-expanded")).toBe("true");
    (document.body as HTMLElement).focus();
    expect(document.activeElement).not.toBe(b.element);

    await b.trigger("keydown", { key: "Escape" });
    expect(b.attributes("aria-expanded")).toBe("false");
    expect(nav(w).classes()).not.toContain("is-open");
    expect(document.activeElement).toBe(b.element);
    w.unmount();
  });

  it("closes when the page changes, without moving focus", async () => {
    const w = mountLayout();
    const b = button(w);
    await b.trigger("click");
    expect(b.attributes("aria-expanded")).toBe("true");
    const elsewhere = document.body.appendChild(document.createElement("button"));
    elsewhere.focus();

    route.fullPath = "/about";
    await nextTick();
    expect(b.attributes("aria-expanded")).toBe("false");
    expect(nav(w).classes()).not.toContain("is-open");
    expect(document.activeElement).toBe(elsewhere);
    w.unmount();
  });
});
