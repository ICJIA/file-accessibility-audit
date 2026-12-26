import "./test-helpers";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import Section10 from "../components/dataRetention/Section10SecurityAudits.vue";
import SecurityPage from "../pages/security.vue";
import { isSecurityReview } from "../utils/securityLog";
import { SECURITY_AUDIT_ENTRIES } from "../data/securityAudits";

// § 10 of the data-retention page is the auditor-facing security history: one
// dated entry per release, going back to v1.18.0. It used to be 3,273 lines of
// hand-written markup — ~46 lines of identical Tailwind boilerplate per
// release, 536 duplicated class attributes — and is now data plus one
// renderer.
//
// Three things have to keep holding, and none of them is "the markup looks
// right":
//
//   1. Nothing dangerous gets into the data, because the renderer uses v-html.
//      That is safe only because the strings are authored in this repository
//      and compiled into the bundle. This file is what makes that a checked
//      claim rather than a comment.
//   2. Every badge the data uses has a colour. A typo'd badge would otherwise
//      render as an unstyled word in the middle of a sentence.
//   3. The current release has an entry. AGENTS.md lists it as a release step;
//      the announcement banner was missed once when a step was only written
//      down, so this one is enforced.

const source = readFileSync(resolve(__dirname, "../data/securityAudits.ts"), "utf-8");

const shippingVersion = (): string =>
  JSON.parse(readFileSync(resolve(__dirname, "../../package.json"), "utf-8")).version;

// The technical entries: docs/security-reviews/, one file per 20 minor
// versions. They were a README section until 2026-12-18.
const readmeHistory = (): string => {
  const dir = resolve(__dirname, "../../../../docs/security-reviews");
  return readdirSync(dir)
    .filter((n) => /^v\d+\.\d+-v\d+\.\d+\.md$/.test(n))
    .map((n) => readFileSync(resolve(dir, n), "utf-8"))
    .join("\n");
};

const rank = (v: string): number => v.split(".").reduce((acc, n) => acc * 1000 + Number(n), 0);

describe("the data carries prose, not capability", () => {
  // The whole safety argument for the renderer's v-html is that these strings
  // are inert formatting. If that stops being true, this is where it should
  // break — loudly, and before it ships.
  const strings = source.slice(source.indexOf("SECURITY_AUDIT_ENTRIES"));

  it("uses only inline formatting tags", () => {
    const tags = new Set(Array.from(strings.matchAll(/<\/?([a-z][a-z0-9]*)/gi), (m) => m[1]!));
    expect([...tags].sort()).toEqual(["a", "br", "code", "em", "strong"]);
  });

  it("carries no script, no event handler, and no inline style", () => {
    expect(strings).not.toMatch(/<script|<iframe|<object|<embed|<form|<svg/i);
    expect(strings).not.toMatch(/\son[a-z]+\s*=/i);
    expect(strings).not.toMatch(/\sstyle\s*=/i);
  });

  it("carries no URL-bearing attribute other than a plain https href", () => {
    // src=, srcset=, data:, javascript: — anything that fetches or executes.
    expect(strings).not.toMatch(/\bsrc(set)?\s*=/i);
    expect(strings).not.toMatch(/javascript:|data:/i);
    // https to the outside world, or a root-relative path to a page of our
    // own. Nothing protocol-relative, and nothing that could be a scheme.
    for (const [, href] of strings.matchAll(/href=\\?"([^"\\]*)/g)) {
      expect(href).toMatch(/^(https:\/\/|\/[a-z])/);
    }
  });

  it("interpolates nothing — every entry is a literal", () => {
    // A template literal here would mean something computed reaches v-html.
    expect(strings).not.toMatch(/\$\{/);
    expect(strings).not.toMatch(/`/);
  });
});

// Every entry is drawn on /security; § 10 of the policy draws the newest one
// and links there (2026-12-18). The page calls useHead, a Nuxt auto-import.
(globalThis as any).useHead = () => {};
const stubs = { NuxtLink: { props: ["to"], template: '<a :href="to"><slot /></a>' } };
const mountAll = () => mount(SecurityPage, { global: { stubs } });
const mountSection = () => mount(Section10, { global: { stubs } });

describe("every entry is renderable", () => {
  const html = mountAll().html();

  it("renders one card per entry", () => {
    expect(html.match(/<article/g)?.length).toBe(SECURITY_AUDIT_ENTRIES.length);
    expect(SECURITY_AUDIT_ENTRIES.length).toBeGreaterThanOrEqual(65);
  });

  it("names each card by its own version heading, so no two cards sound alike", () => {
    const names = mountAll()
      .findAll("article")
      .map((card) => {
        const id = card.attributes("aria-labelledby");
        const heading = card.find("h3");
        expect(id).toBeTruthy();
        expect(heading.attributes("id")).toBe(id);
        return { id, name: heading.text() };
      });
    expect(new Set(names.map((n) => n.id)).size).toBe(SECURITY_AUDIT_ENTRIES.length);
    expect(new Set(names.map((n) => n.name)).size).toBe(SECURITY_AUDIT_ENTRIES.length);
  });

  it("renders every version heading", () => {
    for (const e of SECURITY_AUDIT_ENTRIES) expect(html).toContain(`>${e.version}<`);
  });

  it("renders the inline markup as markup, not as visible angle brackets", () => {
    // The findings' follow-up notes were rendered with {{ }} at first, so 28
    // of them printed literal "<strong>" to the reader.
    expect(mountAll().text()).not.toMatch(/<(strong|em|code|br)/);
  });

  it("gives every badge a colour", () => {
    const used = new Set(
      SECURITY_AUDIT_ENTRIES.flatMap((e) => e.body)
        .flatMap((b) => ("items" in b ? b.items : []))
        .map((i) => i.badge)
        .filter(Boolean),
    );
    expect(used.size).toBeGreaterThan(5);
    for (const badge of used) {
      // The badge word must be wrapped in a tinted pill, not left bare.
      expect(html).toMatch(new RegExp(`bg-[a-z]+-700/30[^"]*"[^>]*>${badge}<`));
    }
  });
});

describe("§ 10 of the data policy points at the full record", () => {
  // The section used to carry every entry: 82,000 of the policy's 101,000
  // words. It shows the newest and links to /security.
  const section = mountSection();
  const html = section.html();

  it("keeps the section's own anchor, which the page's contents list links to", () => {
    expect(html).toContain('id="security-audits"');
  });

  it("draws the newest entry and no other", () => {
    expect(html.match(/<article/g)?.length).toBe(1);
    expect(html).toContain(`>${SECURITY_AUDIT_ENTRIES[0]!.version}<`);
    expect(html).not.toContain("<details");
  });

  it("links to /security and gives the same two counts that page gives", () => {
    const link = section.find('[data-testid="s10-full-record"]');
    expect(link.attributes("href")).toBe("/security");
    const total = SECURITY_AUDIT_ENTRIES.length;
    const reviews = SECURITY_AUDIT_ENTRIES.filter(isSecurityReview).length;
    expect(link.text()).toContain(`all ${total} entries`);
    const summary = section.find('[data-testid="s10-summary"]').text();
    expect(summary).toContain(`${total} so far`);
    expect(summary).toContain(`${reviews} are security reviews`);
    const page = mountAll().find('[data-testid="security-summary"]').text();
    expect(page).toContain(`${total} entries`);
    expect(page).toContain(`${reviews} entries are security reviews`);
  });
});

describe("the history stays a history", () => {
  it("is newest-first", () => {
    const ranked = SECURITY_AUDIT_ENTRIES.map((e) =>
      /^v\d+\.\d+\.\d+$/.test(e.version) ? rank(e.version.slice(1)) : 0,
    ).filter((r) => r > 0);
    expect([...ranked].sort((a, b) => b - a)).toEqual(ranked);
  });

  it("dates every release entry and says what was reviewed", () => {
    for (const e of SECURITY_AUDIT_ENTRIES) {
      if (!/^v\d+\.\d+\.\d+$/.test(e.version)) continue; // "v1.17.0 and earlier"
      expect(e.meta, e.version).toMatch(/<strong>\d{4}-\d{2}-\d{2}<\/strong>/);
      expect(e.body.length, e.version).toBeGreaterThan(0);
    }
  });

  it("has an entry for the version being shipped", () => {
    // AGENTS.md step 4 of the release checklist. This is the auditor-facing
    // record; skipping it on a bug-fix release leaves a gap in the evidence.
    // It was documented but not enforced, and v1.63.1 shipped without one —
    // which is how this test came to exist.
    expect(SECURITY_AUDIT_ENTRIES.map((e) => e.version)).toContain(`v${shippingVersion()}`);
  });

  it("has a technical entry (docs/security-reviews) for the version being shipped", () => {
    // The technical-framed half of the same record (step 3). It drifted the
    // same way and for the same reason, so it is held to the same rule.
    expect(readmeHistory()).toContain(`### v${shippingVersion()} —`);
  });
});

describe("the record has no gaps", () => {
  // Once the shipping-version check existed it was worth asking how far back
  // it held: 27 releases had no § 10 entry and 29 no README entry, almost all
  // small follow-up corrections. Those are now backfilled from each release's
  // own changelog and marked as recorded after the fact, so completeness is
  // true — which makes it worth asserting, since a per-release check alone
  // cannot tell you the archive behind it is intact.
  const releases = Array.from(
    readFileSync(resolve(__dirname, "../../../../CHANGELOG.md"), "utf-8").matchAll(
      /^## \[(\d+\.\d+\.\d+)\]/gm,
    ),
    (m) => m[1]!,
  ).filter((v) => rank(v) >= rank("1.18.0"));

  it("covers every release since v1.18.0 in § 10", () => {
    // v1.18.0 is where the format began; § 10's oldest entry says so, and
    // points at the commit history for anything earlier.
    const have = new Set(SECURITY_AUDIT_ENTRIES.map((e) => e.version));
    expect(releases.filter((v) => !have.has(`v${v}`))).toEqual([]);
  });

  it("covers every release since v1.18.0 in docs/security-reviews", () => {
    const history = readmeHistory();
    expect(releases.filter((v) => !history.includes(`### v${v} —`))).toEqual([]);
  });

  it("says which entries were written after the fact rather than backdating them", () => {
    // The backfilled entries are marked in both places. An unmarked
    // reconstruction would be a compliance record quietly claiming to be
    // contemporaneous, which is worse than the gap it replaced.
    expect(source.match(/entry recorded 2026-08-08/g)?.length).toBeGreaterThan(20);
    expect(readmeHistory()).toContain("(entry recorded 2026-08-08)");
  });
});
