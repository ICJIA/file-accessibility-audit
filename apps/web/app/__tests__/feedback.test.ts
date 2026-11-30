import "./test-helpers";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { nextTick, reactive } from "vue";
import { FEEDBACK } from "../../../../audit.config";
import {
  FEEDBACK_MAX,
  browserName,
  detailsText,
  feedbackText,
  isNewerVersion,
  loadDraft,
  platformName,
  routePattern,
  saveDraft,
} from "../utils/feedback";
import { useLiveVersion } from "../composables/useLiveVersion";

const g = globalThis as any;
const route = reactive({ fullPath: "/" });
g.useRoute = () => route;
g.useLiveVersion = useLiveVersion;
// The shared stub's version ("0.0.0-test") is not a release number.
const baseConfig = g.useRuntimeConfig();
g.useRuntimeConfig = () => ({ public: { ...baseConfig.public, appVersion: "1.0.0" } });
const FeedbackForm = (await import("../components/FeedbackForm.vue")).default;
const AboutMenu = (await import("../components/AboutMenu.vue")).default;

describe("the shared rules", () => {
  it("the page and the server agree on every limit", () => {
    expect(FEEDBACK_MAX).toEqual(FEEDBACK.MAX);
  });
  it("sends the kind of page, never the identifier that opens somebody's report", () => {
    expect(routePattern("/report/:id()")).toBe("/report/[id]");
    expect(routePattern("/remediate/:jobId()")).toBe("/remediate/[jobId]");
    expect(routePattern("/:slug(.*)*")).toBe("/[slug]");
    expect(routePattern(undefined)).toBe("");
  });
  it.each([
    ["1.185.0", "1.184.3", true],
    ["1.184.10", "1.184.9", true],
    ["1.184.3", "1.184.3", false],
    ["1.184.2", "1.184.3", false],
    ["unknown", "1.184.3", false],
    [undefined, "1.184.3", false],
    ["2.0.0-rc1", "1.184.3", false],
  ])("is %s newer than %s: %s", (live, mine, want) => {
    expect(isNewerVersion(live, mine)).toBe(want);
  });
  it.each([
    [
      "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/156.0.0.0 Safari/537.36 Edg/156.0.1",
      "Edge 156.0.1",
      "Windows",
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605 Version/27.0 Safari/605",
      "Safari 27.0",
      "macOS",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) CriOS/156.0 Safari/604",
      "Chrome 156.0",
      "iOS / iPadOS",
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0",
      "Firefox 150.0",
      "Linux",
    ],
    ["Mozilla/5.0 (Linux; Android 16) Chrome/156.0 Mobile Safari/537", "Chrome 156.0", "Android"],
    ["", "Unknown browser", "Unknown system"],
  ])("names the browser and system in %s", (ua, browser, system) => {
    expect(browserName(ua)).toBe(browser);
    expect(platformName(ua)).toBe(system);
  });
  it("unticking technical details removes them from what is sent", () => {
    const draft = { title: "T", description: "D", expected: "", includeDetails: false };
    expect(feedbackText("issue", draft, "Browser: X")).not.toContain("Browser");
    expect(feedbackText("issue", { ...draft, includeDetails: true }, "Browser: X")).toContain(
      "Browser: X",
    );
    expect(feedbackText("feature", { ...draft, expected: "E" }, "")).not.toContain("expected");
  });
  it("details never exceed the server's limit", () => {
    const env = Object.fromEntries(
      "appVersion liveVersion serverStatus engines fromPage browser platform screen window theme language timeZone preferences"
        .split(" ")
        .map((k) => [k, "x".repeat(900)]),
    );
    expect(detailsText(env as never).length).toBeLessThanOrEqual(FEEDBACK_MAX.details);
  });
  it("a damaged draft is an empty one", () => {
    localStorage.setItem("fa:feedback-draft:issue:v1", "{nonsense");
    expect(loadDraft("issue").title).toBe("");
    localStorage.setItem(
      "fa:feedback-draft:issue:v1",
      JSON.stringify({ title: 5, description: "ok" }),
    );
    expect(loadDraft("issue")).toMatchObject({ title: "", description: "ok" });
  });
});

describe("the form", () => {
  let ready: unknown;
  let answer: () => Response;
  const posts: any[] = [];
  beforeEach(() => {
    localStorage.clear();
    posts.length = 0;
    ready = { ready: true };
    answer = () => new Response('{"ok":true}', { status: 200 });
    g.useState("feedback-from").value = "/report/[id]";
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts.push(JSON.parse(String(init.body)));
        return answer();
      }
      if (url === "/api/feedback") return new Response(JSON.stringify(ready));
      return new Response(
        JSON.stringify({
          status: "ok",
          version: "9.9.9",
          engines: { qpdf: { ok: true, version: "11.9.0" } },
        }),
      );
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });
  const open = async (kind: "issue" | "feature" = "issue") => {
    const w = mount(FeedbackForm, { props: { kind }, attachTo: document.body });
    await flushPromises();
    return w;
  };
  const fill = async (w: Awaited<ReturnType<typeof open>>) => {
    await w.find('input[type="text"]').setValue("Title");
    await w.find("textarea").setValue("Words");
  };

  it("labels every field, and asks for no name", async () => {
    const w = await open();
    for (const el of w.findAll("input, textarea")) {
      const id = el.attributes("id");
      const labelled = id ? w.find(`label[for="${id}"]`).exists() : el.element.closest("label");
      expect(labelled).toBeTruthy();
    }
    expect(w.text()).not.toMatch(/your name/i);
  });
  it("sends exactly what it showed, with versions, engines and the page pattern", async () => {
    const w = await open();
    await fill(w);
    const shown = w.find('[data-testid="feedback-preview"]').text();
    expect(shown).toContain("Server version: 9.9.9");
    expect(shown).toContain("qpdf 11.9.0 ok");
    expect(shown).toContain("Came from page: /report/[id]");
    await w.find("form").trigger("submit");
    await flushPromises();
    expect(posts).toHaveLength(1);
    expect(shown).toContain(posts[0].details);
    expect(Object.keys(posts[0]).sort()).toEqual([
      "description",
      "details",
      "elapsedMs",
      "expected",
      "kind",
      "replyTo",
      "title",
      "website",
    ]);
  });
  it("after sending: says so, moves focus there, and forgets the draft", async () => {
    const w = await open();
    await fill(w);
    expect(localStorage.length).toBe(1);
    await w.find("form").trigger("submit");
    await flushPromises();
    expect(w.find('[data-testid="feedback-sent"]').exists()).toBe(true);
    expect(document.activeElement?.textContent).toContain("Sent");
    expect(localStorage.length).toBe(0);
  });
  it("an empty form sends nothing, says why, and moves focus to the first problem", async () => {
    const w = await open();
    await w.find("form").trigger("submit");
    await flushPromises();
    expect(posts).toHaveLength(0);
    const title = w.find('input[type="text"]');
    expect(title.attributes("aria-invalid")).toBe("true");
    expect(w.find(`#${CSS.escape(title.attributes("aria-describedby")!)}`).text()).toContain(
      "title",
    );
    expect(document.activeElement).toBe(title.element);
  });
  it("a failure keeps the text and says so in an alert", async () => {
    answer = () => new Response('{"error":"Not just now."}', { status: 502 });
    const w = await open();
    await fill(w);
    await w.find("form").trigger("submit");
    await flushPromises();
    const alert = w.find('[data-testid="feedback-problem"]');
    expect(alert.attributes("role")).toBe("alert");
    expect(alert.text()).toContain("Not just now.");
    expect((w.find("textarea").element as HTMLTextAreaElement).value).toBe("Words");
    expect(localStorage.length).toBe(1);
  });
  it("with email not set up: no Send button, and it says so", async () => {
    ready = { ready: false };
    const w = await open();
    expect(w.find('[data-testid="feedback-off"]').exists()).toBe(true);
    expect(w.find('button[type="submit"]').exists()).toBe(false);
    expect(w.text()).toContain("Copy the text");
  });
  it("a draft comes back, and is kept per form", async () => {
    saveDraft("issue", { title: "Kept", description: "", expected: "", includeDetails: true });
    expect(
      ((await open("issue")).find('input[type="text"]').element as HTMLInputElement).value,
    ).toBe("Kept");
    expect(
      ((await open("feature")).find('input[type="text"]').element as HTMLInputElement).value,
    ).toBe("");
  });
});

describe("what the review found (2026-11-30)", () => {
  const post = () =>
    new Promise<Response>((done) => (release = () => done(new Response('{"ok":true}'))));
  let release = () => {};
  const open = async () => {
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? post()
        : new Response(url === "/api/feedback" ? '{"ready":true}' : "{}"),
    );
    const w = mount(FeedbackForm, { props: { kind: "issue" }, attachTo: document.body });
    await flushPromises();
    return w;
  };
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });
  it("Clear leaves the technical-details choice off, and the choice survives a reload", async () => {
    const w = await open();
    await w.find('input[type="checkbox"]').setValue(false);
    expect(loadDraft("issue").includeDetails).toBe(false);
    await w.find("textarea").setValue("x");
    await w
      .findAll("button")
      .find((b) => b.text() === "Clear")!
      .trigger("click");
    await flushPromises();
    expect((w.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(false);
    expect((w.find("textarea").element as HTMLTextAreaElement).value).toBe("");
  });
  it("nothing can be typed while it is being sent", async () => {
    const w = await open();
    await w.find('input[type="text"]').setValue("T");
    await w.find("textarea").setValue("D");
    await w.find("form").trigger("submit");
    await nextTick();
    for (const el of w.findAll("textarea")) expect(el.attributes("readonly")).toBeDefined();
    expect(w.find('input[type="checkbox"]').attributes("disabled")).toBeDefined();
    release();
    await flushPromises();
  });
  it("text sent in another tab is dropped here, not stored again", async () => {
    const w = await open();
    await w.find("textarea").setValue("sent elsewhere");
    window.dispatchEvent(
      new StorageEvent("storage", { key: "fa:feedback-draft:issue:v1", newValue: null }),
    );
    await flushPromises();
    expect((w.find("textarea").element as HTMLTextAreaElement).value).toBe("");
    expect(localStorage.getItem("fa:feedback-draft:issue:v1")).toBeNull();
  });
  it("the update asks first whenever this tab holds work, using the real stored forms", async () => {
    const { holdsWork } = await import("../utils/feedback");
    const key = (f: string) =>
      readFileSync(resolve(__dirname, "../utils", f), "utf8").match(/const KEY = "([^"]+)"/)![1]!;
    sessionStorage.clear();
    expect(holdsWork()).toBe(false);
    for (const f of ["auditSession.ts", "batchSession.ts", "comparePrevious.ts"]) {
      sessionStorage.setItem(key(f), "{}");
      expect(holdsWork(), f).toBe(true);
      sessionStorage.clear();
    }
    expect(
      holdsWork({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe(false);
  });
  it("declining keeps the page; with no work there is no question", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload, href: "http://localhost/" });
    const ask = vi.fn(() => false);
    window.confirm = ask;
    g.useState("live-version").value = "9.0.0";
    const stubs = { NuxtLink: { template: "<a><slot /></a>" } };
    const w = mount(AboutMenu, { global: { stubs } });
    const button = w.find('[data-testid="about-menu-update"] button');
    sessionStorage.setItem("fa:audit-session:v1", "{}");
    await button.trigger("click");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
    sessionStorage.clear();
    await button.trigger("click");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe("the optional email address", () => {
  const posts: any[] = [];
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    posts.length = 0;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") posts.push(JSON.parse(String(init.body)));
      return new Response(url === "/api/feedback" ? '{"ready":true}' : "{}");
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });
  const open = async (kind: "issue" | "feature" = "issue") => {
    const w = mount(FeedbackForm, { props: { kind }, attachTo: document.body });
    await flushPromises();
    await w.find('input[type="text"]').setValue("T");
    await w.find("textarea").setValue("D");
    return w;
  };
  const send = async (w: Awaited<ReturnType<typeof open>>) => {
    await w.find("form").trigger("submit");
    await flushPromises();
  };
  it.each(["issue", "feature"] as const)(
    "is on the %s form, optional, and says what it is for",
    async (kind) => {
      const w = await open(kind);
      const el = w.find('input[type="email"]');
      expect(el.attributes("required")).toBeUndefined();
      expect(el.attributes("autocomplete")).toBe("email");
      expect(w.find(`label[for="${el.attributes("id")}"]`).text()).toContain("optional");
      const hint = w.find(`#${CSS.escape(el.attributes("aria-describedby")!)}`).text();
      expect(hint).toContain("Only if you want a response");
    },
  );
  it("sends without one, and says there will be no reply", async () => {
    const w = await open();
    expect(w.find('[data-testid="feedback-preview"]').text()).not.toContain("Reply to");
    await send(w);
    expect(posts[0].replyTo).toBe("");
    expect(w.text()).toContain("there will be no reply");
  });
  it("shows it before sending, sends it, and says a reply may come", async () => {
    const w = await open();
    await w.find('input[type="email"]').setValue(" me@example.net ");
    expect(w.find('[data-testid="feedback-preview"]').text()).toContain("Reply to: me@example.net");
    await send(w);
    expect(posts[0].replyTo).toBe("me@example.net");
    expect(w.text()).toContain("the address you gave");
  });
  it("is never stored in the browser, and is gone after sending or clearing", async () => {
    const w = await open();
    const el = () => w.find('input[type="email"]').element as HTMLInputElement;
    await w.find('input[type="email"]').setValue("me@example.net");
    expect(localStorage.length).toBe(1);
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("me@example.net");
    await w
      .findAll("button")
      .find((b) => b.text() === "Clear")!
      .trigger("click");
    await flushPromises();
    expect(el().value).toBe("");
    await w.find('input[type="text"]').setValue("T");
    await w.find("textarea").setValue("D");
    await w.find('input[type="email"]').setValue("me@example.net");
    await send(w);
    await w
      .findAll("button")
      .find((b) => b.text() === "Send another")!
      .trigger("click");
    await flushPromises();
    expect(el().value).toBe("");
  });
  it("a mistyped one is named, described and focused, and nothing is sent", async () => {
    const w = await open();
    const el = w.find('input[type="email"]');
    await el.setValue("not an address");
    Object.defineProperty(el.element, "validity", { value: { valid: false }, configurable: true });
    await send(w);
    expect(posts).toHaveLength(0);
    expect(el.attributes("aria-invalid")).toBe("true");
    const text = el
      .attributes("aria-describedby")!
      .split(" ")
      .map((id) => w.find(`#${CSS.escape(id)}`).text());
    expect(text.join(" ")).toContain("leave this empty");
    expect(document.activeElement).toBe(el.element);
  });
});

describe("the About menu", () => {
  const stubs = { NuxtLink: { props: ["to"], template: '<a :href="to"><slot /></a>' } };
  const open = async () => {
    const w = mount(AboutMenu, { attachTo: document.body, global: { stubs } });
    await w.find("button").trigger("click");
    return w;
  };
  beforeEach(() => {
    g.useState("live-version").value = "";
    g.useAuditInProgress().value = false;
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("lists the four entries, and Update only when there is one", async () => {
    const w = await open();
    expect(w.findAll("li").map((l) => l.text())).toEqual([
      "About this tool",
      "Report an issue",
      "Request a feature",
      "Status",
    ]);
    g.useState("live-version").value = "9.0.0";
    await nextTick();
    expect(w.find('[data-testid="about-menu-update"] button').text()).toContain("9.0.0");
    expect(w.find('[data-testid="about-menu-button"]').text()).toContain("update available");
  });
  it("offers no reload while an audit would be lost", async () => {
    g.useState("live-version").value = "9.0.0";
    g.useAuditInProgress().value = true;
    const w = await open();
    expect(w.find('[data-testid="about-menu-update"] button').exists()).toBe(false);
    expect(w.find('a[href="/status?html"]').attributes("target")).toBe("_blank");
  });
  it("says whether it is open and what it controls; Escape closes it and returns focus", async () => {
    const w = await open();
    const b = w.find('[data-testid="about-menu-button"]');
    expect(b.attributes("aria-expanded")).toBe("true");
    expect(w.find(`#${CSS.escape(b.attributes("aria-controls")!)}`).exists()).toBe(true);
    (w.find("a").element as HTMLElement).focus();
    await w.find("a").trigger("keydown", { key: "Escape" });
    expect(b.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(b.element);
  });
  it("closes when focus or a press goes elsewhere, and when the page changes", async () => {
    const w = await open();
    const b = w.find('[data-testid="about-menu-button"]');
    const outside = document.body.appendChild(document.createElement("button"));
    await w.find(".about-menu").trigger("focusout", { relatedTarget: outside });
    expect(b.attributes("aria-expanded")).toBe("false");
    await b.trigger("click");
    document.dispatchEvent(new Event("pointerdown"));
    await nextTick();
    expect(b.attributes("aria-expanded")).toBe("false");
    await b.trigger("click");
    route.fullPath = "/elsewhere";
    await nextTick();
    expect(b.attributes("aria-expanded")).toBe("false");
  });
});
