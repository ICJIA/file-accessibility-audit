import "./test-helpers";
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import { errorPageView } from "../utils/errorPage";
import { pageTitle, PAGE_TITLE_SITE } from "../utils/pageTitle";
import ErrorPage from "../error.vue";

/**
 * The parts of the site every page shares: the error page, the <title>
 * form, the header's heading and the no-JavaScript notice (review 2026-12).
 */
const APP = resolve(__dirname, "..");
const read = (rel: string) => readFileSync(resolve(APP, rel), "utf-8");

function pages(dir = resolve(APP, "pages"), out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) pages(full, out);
    else if (name.endsWith(".vue")) out.push(full);
  }
  return out;
}

describe("the site's own error page (app/error.vue)", () => {
  it("exists, so Nuxt's stock page ('… | Nuxt', no landmarks) is never served", () => {
    expect(existsSync(resolve(APP, "error.vue"))).toBe(true);
  });

  function mountError(error: unknown) {
    const g = globalThis as any;
    const heads: Array<() => { title: string; meta: unknown[] }> = [];
    g.useHead = (input: () => { title: string; meta: unknown[] }) => heads.push(input);
    g.clearError = () => Promise.resolve();
    const wrapper = mount(ErrorPage, {
      props: { error: error as any },
      global: {
        stubs: {
          // The real layout supplies the header, <main> and footer.
          NuxtLayout: {
            render() {
              return h("main", { id: "main-content" }, (this as any).$slots.default?.());
            },
          },
        },
      },
    });
    return { wrapper, head: heads[heads.length - 1]!() };
  }

  it("a missing page: one <h1>, plain words, a link home, inside <main>", () => {
    const { wrapper, head } = mountError({ statusCode: 404, message: "Page not found: /zzz" });
    expect(wrapper.findAll("h1").length).toBe(1);
    expect(wrapper.find("h1").text()).toBe("Page not found");
    expect(wrapper.find("main h1").exists()).toBe(true);
    expect(wrapper.text()).toContain("Error 404");
    expect(wrapper.text()).toContain("no page at this address");
    const home = wrapper.find('a[href="/"]');
    expect(home.text()).toBe("Go to the home page");
    expect(head.title).toBe("Page not found — Accessibility Audit");
    expect(head.title).not.toMatch(/Nuxt/);
    expect(head.meta).toContainEqual({ name: "robots", content: "noindex" });
  });

  it("a server fault never shows the exception's own text", () => {
    const { wrapper } = mountError({
      statusCode: 500,
      message: "f.startsWith is not a function",
      stack: "at render (/srv/app/server/chunks/x.mjs:1:1)",
    });
    expect(wrapper.find("h1").text()).toBe("Something went wrong");
    expect(wrapper.html()).not.toContain("startsWith");
    expect(wrapper.html()).not.toContain("/srv/app");
    expect(wrapper.text()).toContain("Error 500");
  });

  it("uses the site's layout, and takes the status from the error", () => {
    const src = read("error.vue");
    expect(src).toMatch(/<NuxtLayout>/);
    expect(src).toMatch(/errorPageView\(props\.error\?\.statusCode \?\? props\.error\?\.status\)/);
    // The header's own heading steps aside on the error page (one <h1>).
    expect(read("layouts/default.vue")).toMatch(
      /siteNameIsHeading = computed\(\(\) => route\.path === "\/" && !pageError\.value\)/,
    );
  });

  it("errorPageView: plain wording for each kind, 500 for anything that is not a status", () => {
    expect(errorPageView(404).heading).toBe("Page not found");
    expect(errorPageView(410).heading).toBe("This page is gone");
    expect(errorPageView(429).heading).toBe("Too many requests");
    expect(errorPageView(503)).toMatchObject({ status: 503, heading: "Something went wrong" });
    expect(errorPageView(400).heading).toBe("This page cannot be shown");
    for (const odd of [undefined, null, 0, 200, 999, Number.NaN]) {
      expect(errorPageView(odd as number).status).toBe(500);
    }
    for (const code of [400, 404, 410, 429, 500]) {
      const v = errorPageView(code);
      expect(`${v.heading} ${v.message}`).not.toMatch(/\bstrong\b|undefined|null/i);
    }
  });
});

describe("page titles have one form: '<page> — Accessibility Audit'", () => {
  it("pageTitle builds it", () => {
    expect(PAGE_TITLE_SITE).toBe("Accessibility Audit");
    expect(pageTitle("About")).toBe("About — Accessibility Audit");
  });

  it("every page that sets a title sets it in that form", () => {
    const seen: string[] = [];
    for (const file of pages()) {
      const src = readFileSync(file, "utf-8");
      const rel = file.replace(APP, "");
      for (const m of src.matchAll(/^\s*title: (.+?),?$/gm)) {
        const value = m[1]!.trim();
        // Only <title> values: a string literal or a call. Object data inside
        // a page (step lists and the like) is not a head title.
        if (!/useHead\(/.test(src)) continue;
        const before = src.slice(0, m.index);
        const inHead = before.lastIndexOf("useHead(") > before.lastIndexOf("});");
        if (!inHead) continue;
        seen.push(rel);
        const ok =
          /^pageTitle\(/.test(value) || /— Accessibility Audit["'`]$/.test(value.replace(/,$/, ""));
        expect(ok, `${rel}: title: ${value}`).toBe(true);
      }
    }
    // The scan really is reading the pages' head blocks.
    expect(seen.length).toBeGreaterThanOrEqual(10);
  });

  it("the two shared-report pages get it through sharedReportHead", () => {
    expect(read("utils/sharedReportHead.ts")).toMatch(/const title = pageTitle\(name\)/);
  });

  it("the home page keeps the site's name alone", () => {
    const config = readFileSync(resolve(APP, "../nuxt.config.ts"), "utf-8");
    expect(config).toMatch(/title: appName,\s*titleTemplate: "%s"/);
    expect(read("pages/index.vue")).not.toMatch(/useHead\(\{\s*title:/);
  });
});

describe("one <h1> per page", () => {
  // Comments in the template talk about <h1>; only real tags are counted.
  const layout = read("layouts/default.vue")
    .split("<script setup")[0]!
    .replace(/<!--[\s\S]*?-->/g, "");

  it("the header's site name is an <h1> on the home page only", () => {
    expect(layout).toMatch(/<h1\s+v-if="siteNameIsHeading"/);
    expect(layout).toMatch(/<p\s+v-else\s+data-testid="site-name"/);
    expect((layout.match(/<h1[\s>]/g) ?? []).length).toBe(1);
  });

  it("both forms hold the same link home, with the reset", () => {
    const links =
      layout.match(/<a\s+href="\/"\s+class="[^"]*"\s+@click\.prevent="goAnalyze"/g) ?? [];
    expect(links.length).toBe(2);
  });

  it("every page that uses the layout brings its own <h1> (the home page uses the header's)", () => {
    for (const file of pages()) {
      const rel = file.replace(APP, "");
      if (rel === "/pages/index.vue") continue;
      // trust.vue renders its heading from trustBody.ts.
      if (rel === "/pages/trust.vue") continue;
      expect(readFileSync(file, "utf-8"), rel).toMatch(/<h1[\s>]/);
    }
  });
});

describe("with JavaScript off, the page says so", () => {
  const config = readFileSync(resolve(APP, "../nuxt.config.ts"), "utf-8");

  it("a <noscript> notice opens the body of every page", () => {
    expect(config).toMatch(/noscript: \[/);
    expect(config).toMatch(/tagPosition: "bodyOpen"/);
    expect(config).toContain("This tool needs JavaScript to check a file.");
  });

  it("its colours do not depend on the theme, which script applies", () => {
    const html = /innerHTML:\s*'([^']+)'/.exec(config)?.[1] ?? "";
    expect(html).toMatch(/background:#111;color:#fff/);
    expect(html).not.toMatch(/var\(--/);
  });
});

describe("smaller findings from the same review", () => {
  it("the upload error box's heading is an <h2>: the first heading after the <h1>", () => {
    const index = read("pages/index.vue");
    const box = index.slice(index.indexOf('v-if="!isBatchMode && analysisError"'));
    const heading = /<(h[1-6])\b[^>]*>\s*\{\{ analysisError\.error/.exec(box)?.[1];
    expect(heading).toBe("h2");
  });

  it("the technical explainer reads the audit-in-progress flag only once mounted", () => {
    // It hydrates late; bound straight to the flag, its status link had a
    // target, a rel and an extra <span> the server's HTML did not.
    const src = read("components/TechnicalExplainer.vue");
    const template = src.slice(0, src.lastIndexOf("<script setup"));
    expect(template).not.toMatch(/auditInProgress/);
    expect(template).toContain(`:target="statusInNewTab ? '_blank' : undefined"`);
    expect(template).toContain(`:rel="statusInNewTab ? 'noopener noreferrer' : undefined"`);
    expect(src).toMatch(
      /const statusInNewTab = computed\(\(\) => mounted\.value && auditInProgress\.value\)/,
    );
    expect(src).toMatch(/onMounted\(\(\) => \{\s*mounted\.value = true;/);
  });
});
