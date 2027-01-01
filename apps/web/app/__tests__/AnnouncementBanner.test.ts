import "./test-helpers";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import AnnouncementBanner from "../components/AnnouncementBanner.vue";
import {
  ANNOUNCEMENTS,
  ANNOUNCEMENT_BANNER_MAX_WORDS,
  ANNOUNCEMENT_BANNER_SENTENCES,
} from "../../../../audit.config";
import { splitSentences, summarizeAnnouncement } from "../utils/announcementSummary";

const STORAGE_KEY = "a11y-audit:dismissed-announcements";

const TEST_ANNOUNCEMENT = {
  id: "test-x",
  badge: "New",
  text: "hi",
  linkText: "go",
  linkTo: "/x",
  requiresWcagVersion: "2.2",
};

// Override useRuntimeConfig to inject a test announcement. The global stub in
// test-helpers returns announcements: [], so we replace it here for all tests
// in this file.
const mockUseRuntimeConfig = vi.fn(() => ({
  public: {
    wcagVersion: "2.2",
    announcements: [TEST_ANNOUNCEMENT],
  },
}));

beforeEach(() => {
  // Clear localStorage before each test for isolation.
  localStorage.clear();
  // Inject the announcement-aware config stub.
  vi.stubGlobal("useRuntimeConfig", mockUseRuntimeConfig);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("AnnouncementBanner", () => {
  it("renders the banner on first mount (no prior dismissal)", async () => {
    const wrapper = mount(AnnouncementBanner);
    // onMounted fires synchronously in @vue/test-utils (happy-dom env)
    await nextTick();
    expect(wrapper.find('[role="region"]').exists()).toBe(true);
    expect(wrapper.text()).toContain("hi");
    expect(wrapper.text()).toContain("New");
  });

  it("renders a standing “What's New” heading so the banner reads as new changes", async () => {
    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    expect(wrapper.text()).toContain("What's New");
  });

  it("permanently dismisses: banner gone after dismiss + never shown on fresh mount", async () => {
    // --- First mount: banner visible ---
    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    expect(wrapper.find('[role="region"]').exists()).toBe(true);

    // Click the dismiss button.
    await wrapper.find('button[aria-label="Dismiss announcement"]').trigger("click");
    await nextTick();

    // Banner should be gone immediately.
    expect(wrapper.find('[role="region"]').exists()).toBe(false);

    // localStorage must contain the dismissed id.
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
    expect(stored).toContain(TEST_ANNOUNCEMENT.id);

    // --- Second mount (simulates a future session / reload) ---
    const wrapper2 = mount(AnnouncementBanner);
    await nextTick();

    // PERMANENT dismissal: banner must NOT appear even on a brand-new instance.
    expect(wrapper2.find('[role="region"]').exists()).toBe(false);
  });

  it("is hidden when no matching announcement exists (announcements empty)", async () => {
    vi.stubGlobal("useRuntimeConfig", () => ({
      public: { wcagVersion: "2.2", announcements: [] },
    }));
    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    expect(wrapper.find('[role="region"]').exists()).toBe(false);
  });

  it("is hidden when wcagVersion does not match requiresWcagVersion", async () => {
    vi.stubGlobal("useRuntimeConfig", () => ({
      public: {
        wcagVersion: "2.1",
        announcements: [{ ...TEST_ANNOUNCEMENT, requiresWcagVersion: "2.2" }],
      },
    }));
    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    expect(wrapper.find('[role="region"]').exists()).toBe(false);
  });

  it("dismiss button has accessible aria-label", async () => {
    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    const btn = wrapper.find('button[aria-label="Dismiss announcement"]');
    expect(btn.exists()).toBe(true);
  });

  it("accumulates multiple dismissed ids in localStorage", async () => {
    // Pre-seed a different id already dismissed.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(["other-id"]));

    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    await wrapper.find('button[aria-label="Dismiss announcement"]').trigger("click");
    await nextTick();

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
    expect(stored).toContain("other-id");
    expect(stored).toContain(TEST_ANNOUNCEMENT.id);
  });

  it("gracefully ignores corrupt (non-array) localStorage", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ corrupted: true }));
    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    // Must not throw; with no valid dismissed-id list, the banner still shows.
    expect(wrapper.find('[role="region"]').exists()).toBe(true);
  });

  it("always offers the archive link so dismissed updates stay reachable", async () => {
    const wrapper = mount(AnnouncementBanner);
    await nextTick();
    const archive = wrapper
      .findAll("a")
      .find((a) => a.attributes("href") === "/announcements" || a.text().includes("See all"));
    expect(archive).toBeTruthy();
  });

  // ---------------------------------------------------------------------
  // Long entries are cut to their opening sentences. The banner sits directly
  // above the drop zone, so a ~900-character entry (the real ones reach that)
  // pushed the tool itself off the first screen. The archive holds the whole
  // entry; the banner links to it.
  //
  // These test the WIRING — that the component actually calls the summarizer
  // and renders the link. The cutting rules themselves are covered in
  // announcementSummary.test.ts.
  // ---------------------------------------------------------------------
  describe("long entries are cut to their opening sentences", () => {
    const LONG = "One. Two. Three. Four. Five. Six.";
    const SHORT = "One. Two.";

    function mountWith(text: string) {
      vi.stubGlobal(
        "useRuntimeConfig",
        vi.fn(() => ({
          public: {
            wcagVersion: "2.2",
            announcements: [{ id: "long-x", badge: "Improved", text }],
          },
        })),
      );
      return mount(AnnouncementBanner);
    }

    function fullUpdateLink(wrapper: ReturnType<typeof mount>) {
      return wrapper.findAll("a").find((a) => a.text().includes("Read the full update"));
    }

    it("shows only the opening sentences of a long entry", async () => {
      const wrapper = mountWith(LONG);
      await nextTick();
      // Two sentences at most (owner's rule, 2026-11-24; it was four).
      expect(wrapper.text()).toContain("Two.");
      expect(wrapper.text()).not.toContain("Three.");
      expect(wrapper.text()).not.toContain("Six.");
    });

    it("offers a click-through to the full entry when it cut something", async () => {
      const wrapper = mountWith(LONG);
      await nextTick();
      const link = fullUpdateLink(wrapper);
      expect(link).toBeTruthy();
      // `to`, not `href`: the NuxtLink stub is a bare <a>, so props fall
      // through as raw attributes (same reason linkExternal reads `external`).
      expect(link!.attributes("to")).toBe("/announcements");
    });

    it("separates the cut text from the link with a space", async () => {
      // Without it the rendered line reads "…Two.Read the full update".
      const wrapper = mountWith(LONG);
      await nextTick();
      expect(wrapper.text()).toContain("Two. Read the full update");
    });

    it("separates the link from an entry's own link, when the entry has one", async () => {
      // Vue's condense mode drops whitespace-only text between two elements
      // when it contains a newline, so these two underlined links rendered
      // touching: "Read the full updateHow the audit works".
      vi.stubGlobal(
        "useRuntimeConfig",
        vi.fn(() => ({
          public: {
            wcagVersion: "2.2",
            announcements: [
              {
                id: "both-x",
                badge: "New",
                text: LONG,
                linkText: "How the audit works",
                linkTo: "/technical-details",
              },
            ],
          },
        })),
      );
      const wrapper = mount(AnnouncementBanner);
      await nextTick();
      expect(wrapper.text()).toContain("Read the full update · How the audit works");
    });

    it("shows a short entry whole, with no click-through link", async () => {
      // The link must never promise text that does not exist.
      const wrapper = mountWith(SHORT);
      await nextTick();
      expect(wrapper.text()).toContain("One. Two.");
      expect(fullUpdateLink(wrapper)).toBeUndefined();
    });

    it("keeps the archive link either way, because dismissal must not hide it", async () => {
      for (const text of [LONG, SHORT]) {
        const wrapper = mountWith(text);
        await nextTick();
        expect(wrapper.text()).toContain("See all updates");
      }
    });

    it("renders the real newest announcement through the summarizer", async () => {
      // End-to-end against shipped copy: a summarizer wired to the wrong
      // field shows up here and nowhere else.
      //
      // Deliberately NOT asserting the newest entry is long enough to be cut
      // — that would turn a short release announcement into a failing build.
      // The property is that the banner agrees with the summarizer either
      // way: it shows what the summarizer returned, offers the link exactly
      // when something was cut, and never leaks a sentence that was cut.
      const newest = ANNOUNCEMENTS[0] as { text: string; summary?: string };
      // An entry's own hand-written summary is what the banner shows; the
      // full text is then always "more", so the link is always offered.
      const { text: expected, truncated } = newest.summary
        ? { text: summarizeAnnouncement(newest.summary).text, truncated: true }
        : summarizeAnnouncement(newest.text);
      vi.stubGlobal(
        "useRuntimeConfig",
        vi.fn(() => ({
          public: { wcagVersion: "2.2", announcements: [{ ...newest }] },
        })),
      );
      const wrapper = mount(AnnouncementBanner);
      await nextTick();
      const rendered = wrapper.text();

      expect(rendered).toContain(expected);
      expect(Boolean(fullUpdateLink(wrapper))).toBe(truncated);
      for (const cut of splitSentences(newest.text).slice(ANNOUNCEMENT_BANNER_SENTENCES)) {
        expect(rendered).not.toContain(cut);
      }
    });
  });

  // ---------------------------------------------------------------------
  // THE BANNER RULE (owner's instruction, 2026-11-24): "reduce the what's new
  // showing to two sentences max." The banner had grown to ~130 words and
  // filled the whole first screen of a phone. This is the gate the next
  // release's announcement has to pass — see the doc-comment above
  // ANNOUNCEMENTS in audit.config.ts.
  // ---------------------------------------------------------------------
  describe("the banner rule: two sentences at most", () => {
    const newest = ANNOUNCEMENTS[0] as { id: string; text: string; summary?: string };
    const bannerText = newest.summary
      ? newest.summary.trim()
      : summarizeAnnouncement(newest.text).text;

    it("the configured limit is itself two sentences or fewer", () => {
      expect(ANNOUNCEMENT_BANNER_SENTENCES).toBeLessThanOrEqual(2);
      expect(ANNOUNCEMENT_BANNER_MAX_WORDS).toBeLessThanOrEqual(40);
    });

    it("the newest entry's banner text is at most two sentences", () => {
      expect(
        splitSentences(bannerText).length,
        `${newest.id}: the banner text has more than two sentences — shorten its \`summary\``,
      ).toBeLessThanOrEqual(2);
    });

    it("the newest entry's banner text is at most 40 words", () => {
      const words = bannerText.split(/\s+/).filter(Boolean).length;
      expect(
        words,
        `${newest.id}: the banner text is ${words} words — write a shorter \`summary\` (the full story stays in \`text\`)`,
      ).toBeLessThanOrEqual(ANNOUNCEMENT_BANNER_MAX_WORDS);
    });

    it("the newest entry's banner text is date-neutral", () => {
      // The banner stays up long after the day it was written; "Today's
      // review" was still showing a week later.
      expect(bannerText).not.toMatch(/\b(today|yesterday|this (week|morning|afternoon))\b/i);
    });

    it("the rule is checked against a sentence the splitter can actually count", () => {
      // Sabotage check on the gate itself: three sentences must fail it.
      expect(splitSentences("One. Two. Three.").length).toBeGreaterThan(2);
    });

    it("a hand-written summary is shown instead of the opening of the full text", async () => {
      const wrapper = mountWithEntry({
        id: "sum-x",
        badge: "Improved",
        summary: "Short one. Short two.",
        text: "Long one. Long two. Long three. Long four.",
      });
      await nextTick();
      expect(wrapper.text()).toContain("Short one. Short two.");
      expect(wrapper.text()).not.toContain("Long one.");
      // The full entry says more than the summary, so the link is offered.
      const link = wrapper.findAll("a").find((a) => a.text().includes("Read the full update"));
      expect(link?.attributes("to")).toBe("/announcements");
    });

    it("a summary that breaks the rule is still cut to two sentences on screen", async () => {
      const wrapper = mountWithEntry({
        id: "sum-y",
        badge: "Improved",
        summary: "S one. S two. S three.",
        text: "Long one. Long two. Long three. Long four.",
      });
      await nextTick();
      expect(wrapper.text()).toContain("S two.");
      expect(wrapper.text()).not.toContain("S three.");
    });

    it("the full text of the newest entry is kept whole for /announcements", () => {
      // Shortening the banner must not shorten the archive.
      expect(newest.text.length).toBeGreaterThanOrEqual(bannerText.length);
    });

    function mountWithEntry(entry: Record<string, unknown>) {
      vi.stubGlobal(
        "useRuntimeConfig",
        vi.fn(() => ({ public: { wcagVersion: "2.2", announcements: [entry] } })),
      );
      return mount(AnnouncementBanner);
    }
  });

  // ---------------------------------------------------------------------
  // v1.39.0 regression: /status is a Nitro SERVER route, not a Vue page.
  // A plain NuxtLink navigates client-side, so the Vue router finds no match
  // and renders its own "Page not found: /status" — the server is never
  // contacted. `external` forces a real document navigation. This shipped
  // broken; the test exists so it cannot ship broken again.
  // ---------------------------------------------------------------------
  describe("linkExternal", () => {
    function mountWith(announcement: Record<string, unknown>) {
      vi.stubGlobal(
        "useRuntimeConfig",
        vi.fn(() => ({
          public: { wcagVersion: "2.2", announcements: [announcement] },
        })),
      );
      return mount(AnnouncementBanner);
    }

    it("marks a server-route link as external", async () => {
      const wrapper = mountWith({
        id: "ext",
        badge: "New",
        text: "t",
        linkText: "status",
        linkTo: "/status",
        linkExternal: true,
      });
      await nextTick();
      const link = wrapper.findAll("a").find((a) => a.text().includes("status"));
      expect(link).toBeTruthy();
      // The NuxtLink stub passes `external` through to the anchor as a string.
      expect(link!.attributes("external")).toBe("true");
    });

    it("leaves an ordinary in-app link non-external", async () => {
      const wrapper = mountWith({
        id: "int",
        badge: "New",
        text: "t",
        linkText: "page",
        linkTo: "/wcag-2-2",
      });
      await nextTick();
      const link = wrapper.findAll("a").find((a) => a.text().includes("page"));
      expect(link).toBeTruthy();
      // Explicitly false, not merely absent — an ordinary page link must keep
      // SPA navigation rather than forcing a full document reload.
      expect(link!.attributes("external")).toBe("false");
    });

    it("every REAL announcement deep-linking a /trust #fragment is linkExternal: true", async () => {
      // The /trust modals open via CSS :target, which only re-evaluates on a
      // REAL hash navigation — the router's pushState does not reliably
      // trigger it. So any banner deep-linking a /trust #fragment must
      // render as a plain <a> (linkExternal), or the modal silently fails
      // to open. NOT a blanket hash rule: /#matterhorn is the deliberate
      // counter-example — the landing page opens that expander with its own
      // route-hash WATCHER, so a router link is correct there. The rule is
      // about :target pages, and /trust is one.
      const { ANNOUNCEMENTS } = await import("../../../../audit.config");
      for (const a of ANNOUNCEMENTS as unknown as Array<{
        id?: unknown;
        linkTo?: unknown;
        linkExternal?: unknown;
      }>) {
        const to = typeof a.linkTo === "string" ? a.linkTo : "";
        if (to.startsWith("/trust") && to.includes("#")) {
          expect(
            a.linkExternal,
            `${String(a.id)} deep-links ${to} — :target needs a real navigation, set linkExternal: true`,
          ).toBe(true);
        }
      }
    });

    it("every REAL announcement pointing at /status carries linkExternal: true", async () => {
      // The two tests above prove the component honours the flag; this one
      // proves the DATA sets it. v1.89.0 shipped an entry linking to
      // /status?html without the flag — every banner click landed on the SPA
      // 404 while the direct URL worked, the third time this class of bug
      // reached production (v1.39.0: the component; v1.89.0: the data).
      const { ANNOUNCEMENTS } = await import("../../../../audit.config");
      expect(ANNOUNCEMENTS.length).toBeGreaterThan(0);
      for (const a of ANNOUNCEMENTS as ReadonlyArray<Record<string, unknown>>) {
        const to = typeof a.linkTo === "string" ? a.linkTo : "";
        if (to === "/status" || to.startsWith("/status?")) {
          expect(a.linkExternal, `${String(a.id)} links to ${to} (a Nitro server route)`).toBe(
            true,
          );
        }
      }
    });
  });
});

describe("layout stability — the banner must not appear after hydration", () => {
  // The banner used to start hidden and reveal itself in onMounted, so a
  // dismissed one never flashed. It is ~250px tall and sits above everything,
  // so appearing after hydration pushed the heading, the drop zone and the
  // whole page down — a single 0.067 layout shift that was essentially the
  // landing page's entire CLS (0.104 throttled, over Google's 0.1 "good"
  // threshold), paid by every FIRST-TIME visitor to spare returning
  // dismissers a brief flash. First-time visitors are who the banner is for.
  //
  // The property that fixes it: visible before any mount hook runs.

  it("is visible in its initial render, before onMounted can hide it", () => {
    // Deliberately synchronous — no await, no flushPromises. Awaiting would
    // let onMounted run and make this pass for the wrong reason, which is
    // exactly the bug it guards.
    localStorage.clear();
    const w = mount(AnnouncementBanner);
    expect(w.find('[role="region"]').exists()).toBe(true);
  });

  it("still hides after mount when this announcement was dismissed", async () => {
    localStorage.setItem("a11y-audit:dismissed-announcements", JSON.stringify(["test-x"]));
    const w = mount(AnnouncementBanner);
    await nextTick();
    expect(w.find('[role="region"]').exists()).toBe(false);
  });
});

describe("announcement copy can never carry a stale trap total (v1.138.2)", () => {
  // The user found /trust#all-traps "showing 115" — the modal itself was
  // correct (124, self-updating from the trap manifests), but two DATED
  // announcement entries still said "All 115 traps held" and linked with
  // "See all 115 trap documents". A dated entry's body may state a count as
  // history ONLY with the "then in the battery" qualifier; its link text may
  // never carry a count at all, because the link points at a live page.
  it("no linkText hardcodes a trap count", () => {
    for (const a of ANNOUNCEMENTS as unknown as Array<{ id: string; linkText?: string }>) {
      expect(
        /\d+\s+trap/i.test(a.linkText ?? ""),
        `${a.id}: linkText "${a.linkText}" hardcodes a trap count — it points at a live page and will go stale`,
      ).toBe(false);
    }
  });

  it("a body naming a trap total marks it as historical", () => {
    for (const a of ANNOUNCEMENTS as unknown as Array<{ id: string; text: string }>) {
      // Digit totals ("All 115 traps") and word-number status claims
      // ("passed all eighteen") both stale the same way; and "one real bug"
      // staled the moment bug #2 landed — countless phrasing only.
      const m =
        a.text.match(/[Aa]ll (\d+) traps\b(?! then in the battery)/) ??
        a.text.match(/passed all (\w+)\b(?! then in the battery)/) ??
        a.text.match(/\b(one) real bug\b/);
      expect(
        m,
        `${a.id}: "${m?.[0]}" is a fixed count that will go stale — qualify it as historical ("then in the battery") or write it countless`,
      ).toBeNull();
    }
  });
});
