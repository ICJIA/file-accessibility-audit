import "./test-helpers";
import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import SecurityPage from "../pages/security.vue";
import { SECURITY_AUDIT_ENTRIES } from "../data/securityAudits";
import {
  isSecurityReview,
  namedSecurityReviews,
  plainText,
  reviewDate,
  reviewScope,
} from "../utils/securityLog";

const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("security log helpers", () => {
  it("turns an entry's meta into plain text, a date and a scope", () => {
    const meta =
      "Reviewed <strong>2026-11-25</strong> &middot; scope: SECURITY-RELEVANT &mdash; one endpoint widened.";
    expect(plainText(meta)).toBe(
      "Reviewed 2026-11-25 · scope: SECURITY-RELEVANT — one endpoint widened.",
    );
    expect(reviewDate(meta)).toBe("2026-11-25");
    expect(reviewScope(meta)).toBe("SECURITY-RELEVANT — one endpoint widened");
  });

  it("leaves no markup or unknown entity in any real entry's folded line", () => {
    for (const e of SECURITY_AUDIT_ENTRIES) {
      const line = `${reviewDate(e.meta)} ${reviewScope(e.meta)}`;
      expect(line, e.version).not.toMatch(/[<>]/);
      expect(line, e.version).not.toMatch(/&[a-z]+;/i);
      expect(reviewScope(e.meta).length, e.version).toBeGreaterThan(0);
    }
  });
});

// The page calls useHead (a Nuxt auto-import); a plain mount has none.
(globalThis as any).useHead = () => {};

describe("/security page", () => {
  const mountPage = () =>
    mount(SecurityPage, {
      global: { stubs: { NuxtLink: { template: "<a><slot /></a>" } } },
    });

  it("shows the newest entry open and every earlier one folded, once, in two lists", () => {
    const w = mountPage();
    const latest = w.find('[data-testid="security-latest"]');
    expect(latest.text()).toContain(SECURITY_AUDIT_ENTRIES[0]!.version);
    // The newest is a card on the page, not inside any fold.
    expect(latest.element.closest("details")).toBeNull();

    const earlier = SECURITY_AUDIT_ENTRIES.slice(1);
    const reviews = w.findAll('details[data-testid="security-review"]');
    const others = w.findAll('details[data-testid="security-other"]');
    // No entry dropped and none shown twice.
    expect(reviews.length + others.length).toBe(earlier.length);
    expect(reviews).toHaveLength(earlier.filter(isSecurityReview).length);
    const versionOf = (d: (typeof reviews)[number]) => d.find("summary span span").text();
    const shown = [...reviews, ...others].map(versionOf);
    expect(new Set(shown).size).toBe(earlier.length);
    expect([...shown].sort()).toEqual(earlier.map((e) => e.version).sort());

    // Every row is folded, and each list keeps the record's order.
    expect([...reviews, ...others].every((d) => d.attributes("open") === undefined)).toBe(true);
    expect(reviews.map(versionOf)).toEqual(earlier.filter(isSecurityReview).map((e) => e.version));
    expect(others.map(versionOf)).toEqual(
      earlier.filter((e) => !isSecurityReview(e)).map((e) => e.version),
    );
    // Dated wherever the entry carries a date.
    const first = earlier.find(isSecurityReview)!;
    expect(reviews[0]!.find("summary").text()).toContain(reviewDate(first.meta));

    // The security reviews are on the page itself; the other entries are
    // behind one fold, which is closed.
    expect(reviews[0]!.element.parentElement!.closest("details")).toBeNull();
    const group = w.find('details[data-testid="security-other-group"]');
    expect(group.attributes("open")).toBeUndefined();
    expect(group.find("summary").text()).toContain(`${others.length} other entries`);
    expect(others.every((d) => d.element.parentElement!.closest("details") === group.element)).toBe(
      true,
    );
    w.unmount();
  });

  it("sorts an entry by a stated rule, and says nothing it cannot know about the rest", () => {
    const entry = (version: string, meta: string, badge?: string) => ({
      version,
      meta,
      body: [{ kind: "findings", items: [{ badge, html: "x" }] }],
    });
    // A rated finding, or a scope line that says so, is enough by itself.
    expect(isSecurityReview(entry("v9.9.9", "Reviewed 2030-01-01 · scope: wording.", "P2"))).toBe(
      true,
    );
    expect(
      isSecurityReview(entry("v9.9.8", "Reviewed 2030-01-01 &middot; scope: SECURITY RELEASE.")),
    ).toBe(true);
    expect(isSecurityReview(entry("v9.9.7", "Reviewed 2030-01-01 · scope: wording.", "Note"))).toBe(
      false,
    );
    // Every version named by hand is a real entry.
    const have = new Set(SECURITY_AUDIT_ENTRIES.map((e) => e.version));
    expect(namedSecurityReviews().filter((v) => !have.has(v))).toEqual([]);
    // The known reviews are in the first list.
    for (const v of ["v1.192.0", "v1.184.0", "v1.183.0", "v1.180.0", "v1.168.0", "v1.48.0"]) {
      expect(isSecurityReview(SECURITY_AUDIT_ENTRIES.find((e) => e.version === v)!), v).toBe(true);
    }
    // The second list is "every other release". It must never be described as
    // releases where nothing was found: nobody has checked that of each one.
    const page = read("pages/security.vue");
    expect(page).toContain("Every other release");
    expect(page).not.toMatch(/nothing (was )?found|no findings|routine/i);
  });

  it("the newest review lists findings beside their fixes", () => {
    const w = mountPage();
    const latest = w.find('[data-testid="security-latest"]');
    const newest = SECURITY_AUDIT_ENTRIES[0]!;
    const findings = newest.body.filter((b) => b.kind === "findings");
    if (findings.length) {
      expect(latest.findAll("li").length).toBeGreaterThan(0);
    }
    w.unmount();
  });

  it("the v1.180.0 red-team review records six findings, each with its fix", () => {
    const entry = SECURITY_AUDIT_ENTRIES.find((e) => e.version === "v1.180.0")!;
    const block = entry.body.find((b) => b.kind === "findings");
    expect(block && block.kind === "findings" ? block.items : []).toHaveLength(6);
    if (block && block.kind === "findings") {
      for (const item of block.items) expect(item.note, item.html.slice(0, 40)).toMatch(/Fix:/);
    }
  });

  it("is linked from the footer and from the trust page, and is in the sitemap and the browser checks", () => {
    const layout = read("layouts/default.vue");
    const footer = layout.slice(layout.indexOf("<footer"));
    expect(footer).toMatch(/href="\/security"[\s\S]*?Security\s*<\/a>/);
    const trust = read("pages/trust.vue");
    expect(trust).toMatch(/data-testid="trust-security-link"[\s\S]*?to="\/security"/);
    const root = resolve(__dirname, "../../../..");
    expect(readFileSync(resolve(root, "scripts/build-brief.mjs"), "utf8")).toContain(
      '{ path: "/security"',
    );
    expect(readFileSync(resolve(root, "scripts/e2e-smoke.ts"), "utf8")).toContain('"/security",');
  });

  it("draws entries with the same card the data policy uses, so the two cannot differ", () => {
    const page = read("pages/security.vue");
    expect(page).toContain(
      'import Section10AuditEntry from "~/components/dataRetention/Section10AuditEntry.vue";',
    );
    expect(page).toContain('from "~/data/securityAudits"');
    expect(page).not.toContain("v-html");
  });
});
