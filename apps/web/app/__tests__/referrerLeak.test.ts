import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
import { analyticsReferrer } from "../utils/analyticsUrl";
import {
  addressWithoutToken,
  dropTokenFromAddress,
  jobToken,
  recallJobToken,
  rememberJobToken,
} from "../utils/remediationToken";

/**
 * The repair page's address is /remediate/<jobId>?t=<token>, and the token is
 * the job's only credential. A report's address (/report/<id>) is its only
 * key. Neither may travel in a Referer header or reach the analytics script.
 *
 * Found 2026-12: a same-site footer link opened in a new tab (target=_blank
 * rel="noopener", no noreferrer) gave the new tab document.referrer = the
 * whole address, token included, and the analytics script reads
 * document.referrer. Closed three ways; each has its test here.
 */
const APP = resolve(__dirname, "..");
const WEB = resolve(APP, "..");

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "__tests__" || name === "node_modules") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) sources(full, out);
    else if (/\.(vue|ts)$/.test(name)) out.push(full);
  }
  return out;
}

describe("1. every link that opens a new tab sends no referrer", () => {
  it("target=_blank always comes with rel containing noopener and noreferrer", () => {
    const offenders: string[] = [];
    let seen = 0;
    for (const file of [...sources(APP), ...sources(resolve(WEB, "server"))]) {
      const src = readFileSync(file, "utf-8");
      // Each opening tag (or HTML string) that asks for a new tab.
      for (const m of src.matchAll(/<a\b[^>]*target=\\?["']_blank\\?["'][^>]*>/g)) {
        seen++;
        const rel = /rel=\\?["']([^"'\\]*)/.exec(m[0])?.[1] ?? "";
        if (!/\bnoopener\b/.test(rel) || !/\bnoreferrer\b/.test(rel)) {
          offenders.push(`${file.replace(WEB, "")}: ${m[0].replace(/\s+/g, " ").slice(0, 120)}`);
        }
      }
    }
    expect(seen).toBeGreaterThan(20); // the scan is really finding links
    expect(offenders).toEqual([]);
  });

  it("the layout's same-site new-tab links carry noreferrer", () => {
    const layout = readFileSync(resolve(APP, "layouts/default.vue"), "utf-8");
    for (const href of ["/announcements", "/data-retention", "/technical-details"]) {
      const tags = Array.from(
        layout.matchAll(new RegExp(`<a\\s[^>]*href="${href}"[^>]*target="_blank"[^>]*>`, "g")),
      );
      for (const t of tags) expect(t[0]).toContain('rel="noopener noreferrer"');
    }
    expect(layout).not.toMatch(/rel="noopener"/);
  });
});

describe("2. the pages whose address is a key ask the browser to send no referrer", () => {
  const config = readFileSync(resolve(WEB, "nuxt.config.ts"), "utf-8");

  it("routeRules set Referrer-Policy: no-referrer on all three, in every environment", () => {
    // The base routeRules block (not only $production).
    const base = config.slice(config.indexOf("  routeRules: {"), config.indexOf("$production"));
    for (const route of ["/remediate/**", "/report/**", "/page-report/**"]) {
      expect(base).toContain(`"${route}": { headers: { "Referrer-Policy": "no-referrer" } }`);
    }
    // And production does not put the site-wide policy back on them.
    const prod = config.slice(config.indexOf("$production"));
    for (const route of ["/remediate/**", "/report/**", "/page-report/**"]) {
      const rule = new RegExp(
        `"${route.replace(/[/*]/g, "\\$&")}": \\{\\s*headers: \\{[^}]*"Referrer-Policy": "no-referrer"`,
      );
      expect(prod).toMatch(rule);
    }
  });

  it("each page also sets the policy in its own head (a client-side visit has no response header)", () => {
    const head = readFileSync(resolve(APP, "utils/sharedReportHead.ts"), "utf-8");
    expect(head).toMatch(/name: "referrer", content: "no-referrer"/);
    const repair = readFileSync(resolve(APP, "pages/remediate/[jobId].vue"), "utf-8");
    expect(repair).toMatch(/name: "referrer", content: "no-referrer"/);
  });
});

describe("3. the repair page takes its token out of the address bar", () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("addressWithoutToken removes only ?t=", () => {
    expect(addressWithoutToken("https://a.test/remediate/j1?t=SECRET")).toBe("/remediate/j1");
    expect(addressWithoutToken("https://a.test/remediate/j1?x=1&t=SECRET&y=2#top")).toBe(
      "/remediate/j1?x=1&y=2#top",
    );
    expect(addressWithoutToken("https://a.test/remediate/j1")).toBeNull();
  });

  it("the token from the address is kept for this tab, and found again after a refresh", () => {
    // First load: the address carries it.
    expect(jobToken("j1", "SECRET")).toBe("SECRET");
    expect(recallJobToken("j1")).toBe("SECRET");
    // Refresh: the address no longer has it.
    expect(jobToken("j1", "")).toBe("SECRET");
    // Another job's token is its own.
    expect(jobToken("j2", "")).toBe("");
    rememberJobToken("j2", "OTHER");
    expect(jobToken("j2", "")).toBe("OTHER");
    expect(jobToken("j1", "")).toBe("SECRET");
  });

  it("dropTokenFromAddress rewrites the address and the router's own record of it", () => {
    window.history.replaceState(
      { current: "/remediate/j1?t=SECRET", back: "/", position: 3 },
      "",
      "/remediate/j1?t=SECRET",
    );
    dropTokenFromAddress();
    expect(window.location.pathname + window.location.search).toBe("/remediate/j1");
    expect(window.location.href).not.toContain("SECRET");
    // vue-router rewrites the address from state.current when the reader
    // moves on; left alone it would put the token back.
    expect(window.history.state).toEqual({ current: "/remediate/j1", back: "/", position: 3 });
  });

  it("does nothing when there is no token in the address", () => {
    window.history.replaceState({ current: "/remediate/j1" }, "", "/remediate/j1?x=1");
    dropTokenFromAddress();
    expect(window.location.search).toBe("?x=1");
    expect(window.history.state).toEqual({ current: "/remediate/j1" });
  });

  it("the page uses all of it: token resolved in setup, address cleaned once mounted", () => {
    const src = readFileSync(resolve(APP, "pages/remediate/[jobId].vue"), "utf-8");
    expect(src).toMatch(
      /const downloadToken = jobToken\(jobId, String\(route\.query\.t \?\? ""\)\)/,
    );
    expect(src).toMatch(/onMounted\(\(\) => \{\s*dropTokenFromAddress\(\);/);
  });
});

describe("the analytics script is never given a token or a report id", () => {
  const origin = "https://audit.example.test";

  it("a same-site referrer is reduced to its route", () => {
    expect(analyticsReferrer(`${origin}/remediate/8f0c-uuid?t=SECRET`, origin)).toBe(
      `${origin}/remediate`,
    );
    expect(analyticsReferrer(`${origin}/report/0123456789abcdef0123456789abcdef`, origin)).toBe(
      `${origin}/report`,
    );
    expect(analyticsReferrer(`${origin}/page-report/abc123#x`, origin)).toBe(
      `${origin}/page-report`,
    );
    expect(analyticsReferrer(`${origin}/trust?prefill=https://x.test/a.pdf`, origin)).toBe(
      `${origin}/trust`,
    );
  });

  it("an outside referrer, an empty one and an unreadable one are left as they are", () => {
    expect(analyticsReferrer("https://www.google.com/search?q=x", origin)).toBe(
      "https://www.google.com/search?q=x",
    );
    expect(analyticsReferrer("", origin)).toBe("");
    expect(analyticsReferrer("not a url", origin)).toBe("not a url");
  });

  it("the plugin sends a path-only address and replaces a same-site referrer before the script reads it", () => {
    const plugin = readFileSync(resolve(APP, "plugins/plausible.client.ts"), "utf-8");
    expect(plugin).toMatch(/window\.location\.origin \+ analyticsPagePath\(path\)/);
    expect(plugin).not.toMatch(/location\.href|fullPath|location\.search/);
    expect(plugin).toMatch(/analyticsReferrer\(document\.referrer, window\.location\.origin\)/);
    expect(plugin).toMatch(/Object\.defineProperty\(document, "referrer"/);
  });
});
