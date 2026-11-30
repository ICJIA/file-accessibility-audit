/**
 * Report an issue / Request a feature: the abuse limits, and what may leave
 * the server. Driven through the real app (createApp) with only the call to
 * the mail provider replaced.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

const { root } = vi.hoisted(() => {
  const root = `${process.env.TMPDIR ?? "/tmp"}/feedback-test-${process.pid}-${Date.now()}`;
  process.env.DB_PATH = `${root}/test.db`;
  process.env.ACTIVITY_LOG_DIR = `${root}/logs`;
  return { root };
});

import { DEPLOY, FEEDBACK, RATE_LIMITS } from "#config";
import { cleanText, feedbackConfig, parseFeedback, sendFeedback } from "../services/feedback.js";

const ENV = {
  RESEND_API_KEY: "re_test_secret",
  REPORT_FROM: "reports@mail.example.org",
  REPORT_TO: "one@example.org,two@example.org",
};
const GOOD = {
  kind: "issue",
  title: "Grade looks wrong",
  description: "It says F.",
  expected: "A",
  details: "Site version: 1.0.0",
  website: "",
  elapsedMs: 10_000,
};

describe("configuration", () => {
  it("reads several recipients, trimmed and without repeats", () => {
    expect(
      feedbackConfig({ ...ENV, REPORT_TO: " one@example.org, two@example.org,one@example.org," })!
        .to,
    ).toEqual(["one@example.org", "two@example.org"]);
  });
  it.each([
    ["no key", { RESEND_API_KEY: "" }],
    ["no sender", { REPORT_FROM: "" }],
    ["no recipient", { REPORT_TO: " , " }],
    ["one bad recipient among good ones", { REPORT_TO: "one@example.org,nonsense" }],
    ["a line break in the sender", { REPORT_FROM: "a@b.org\nBcc: x@y.org" }],
    ["a display name in the sender", { REPORT_FROM: "X <a@b.org>" }],
    ["a key that is not plain text", { RESEND_API_KEY: "a b" }],
    ["too many recipients", { REPORT_TO: [1, 2, 3, 4, 5, 6].map((n) => `${n}@b.org`).join(",") }],
  ])("is off with %s", (_why, change) => {
    expect(feedbackConfig({ ...ENV, ...change })).toBeNull();
  });
});

describe("what a report may contain", () => {
  it("an issue carries its fields, a feature request never carries 'expected'", () => {
    const issue = parseFeedback(GOOD);
    const feature = parseFeedback({ ...GOOD, kind: "feature" });
    expect(issue.ok && issue.message?.text).toContain("## What they expected\n> A");
    expect(issue.ok && issue.message?.text).toContain("Site version: 1.0.0");
    expect(feature.ok && feature.message?.text).not.toContain("expected");
    expect(feature.ok && feature.message?.subject).toBe(
      "[Accessibility Audit] Feature request: Grade looks wrong",
    );
  });
  it("the subject is one line, whatever the title holds", () => {
    const breaks = [0x0a, 0x0d, 0x85, 0x2028, 0x2029].map((c) => String.fromCharCode(c));
    const p = parseFeedback({ ...GOOD, title: `a${breaks.join("b")}Bcc: x@y.org` });
    for (const c of breaks) expect(p.ok && p.message!.subject.includes(c)).toBe(false);
  });
  it("control characters and direction overrides are removed, half characters repaired", () => {
    expect(cleanText("a\u0000\u001b‮b\ud800\tc\r\nd", 50)).toBe("ab�\tc\nd");
  });
  it("every field is cut to its limit, by whole characters", () => {
    expect(Array.from(cleanText("😀".repeat(500), 150))).toHaveLength(150);
    const p = parseFeedback({ ...GOOD, description: "x".repeat(50_000) });
    expect(p.ok && p.message!.text.length).toBeLessThan(FEEDBACK.MAX.description + 600);
  });
  it.each([
    ["no title", { title: "  " }],
    ["no description", { description: "" }],
    ["an unknown kind", { kind: "spam" }],
    ["fields that are not text", { title: { a: 1 }, description: ["x"] }],
    ["sent too fast", { elapsedMs: 10 }],
    ["no time given", { elapsedMs: undefined }],
  ])("refuses %s", (_why, change) => {
    expect(parseFeedback({ ...GOOD, ...change }).ok).toBe(false);
  });
  it.each([[null], ["text"], [[]], [1]])("refuses a body that is not an object: %j", (b) => {
    expect(parseFeedback(b).ok).toBe(false);
  });
  it("the hidden field filled in: answered as sent, nothing to send", () => {
    expect(parseFeedback({ ...GOOD, website: "x" })).toEqual({ ok: true, message: null });
  });
});

describe("sending", () => {
  const config = feedbackConfig(ENV)!;
  const message = { subject: "s", text: "t" };
  it("goes to the one provider address, in one email to every recipient, as plain text", async () => {
    const send = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await sendFeedback(config, message, send as never)).toEqual({ ok: true, status: 200 });
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(init.body))).toEqual({
      from: "File Accessibility Audit <reports@mail.example.org>",
      to: ["one@example.org", "two@example.org"],
      subject: "s",
      text: "t",
    });
  });
  it("a refusal and a network failure are both reported, never thrown", async () => {
    const refuse = async () => new Response("to one@example.org", { status: 422 });
    const fail = async () => {
      throw new Error("re_test_secret");
    };
    expect(await sendFeedback(config, message, refuse as never)).toEqual({
      ok: false,
      status: 422,
    });
    expect(await sendFeedback(config, message, fail as never)).toEqual({ ok: false, status: null });
  });
});

describe("the route", () => {
  let server: Server;
  let base = "";
  let reset: () => void;
  const realFetch = globalThis.fetch;
  const mail = vi.fn();
  let caller = 0;

  beforeAll(async () => {
    mkdirSync(root, { recursive: true });
    const { createApp } = await import("../app.js");
    reset = (await import("../routes/feedback.js")).resetFeedbackTotal;
    const app = createApp();
    await new Promise<void>((r) => {
      server = app.listen(0, "127.0.0.1", r);
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/feedback`;
  });
  afterAll(async () => {
    globalThis.fetch = realFetch;
    for (const k of Object.keys(ENV)) delete process.env[k];
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    rmSync(root, { recursive: true, force: true });
  });
  beforeEach(() => {
    Object.assign(process.env, ENV);
    reset();
    caller += 1;
    mail.mockReset().mockImplementation(async () => new Response("{}", { status: 200 }));
    globalThis.fetch = ((url: unknown, init?: RequestInit) =>
      String(url).startsWith("https://api.resend.com")
        ? mail(url, init)
        : realFetch(url as never, init)) as never;
  });

  const post = (body: unknown, headers: Record<string, string> = {}, ip = `198.51.100.${caller}`) =>
    realFetch(base, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: DEPLOY.DEV_FRONTEND_URL,
        "X-Forwarded-For": ip,
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  it("says whether it is ready, and never to whom", async () => {
    const res = await realFetch(base);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ ready: true });
    delete process.env.RESEND_API_KEY;
    expect(await (await realFetch(base)).json()).toEqual({ ready: false });
  });
  it("sends a good report and answers without any address", async () => {
    const res = await post(GOOD);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('{"ok":true}');
    expect(mail).toHaveBeenCalledTimes(1);
  });
  it("adds nothing about the caller: no IP address, no browser string", async () => {
    await post(GOOD, { "User-Agent": "Secret-Agent/9" }, "203.0.113.77");
    const sent = JSON.stringify(mail.mock.calls[0]);
    expect(sent).not.toContain("203.0.113.77");
    expect(sent).not.toContain("Secret-Agent");
  });
  it("a recipient or sender in the body is ignored", async () => {
    await post({
      ...GOOD,
      to: "evil@example.net",
      from: "evil@example.net",
      bcc: "evil@example.net",
    });
    expect(JSON.stringify(mail.mock.calls[0])).not.toContain("evil");
  });
  it.each([
    ["another site", { Origin: "https://evil.example" }, 403],
    ["no origin", { Origin: "" }, 403],
    ["not JSON", { "Content-Type": "text/plain" }, 415],
  ])("refuses a post from %s", async (_why, headers, status) => {
    const res = await post(GOOD, headers as Record<string, string>);
    expect(res.status).toBe(status);
    expect(mail).not.toHaveBeenCalled();
  });
  it("503 when it is not set up; 400 when empty; a bot is told it worked", async () => {
    expect((await post({ ...GOOD, title: "" })).status).toBe(400);
    expect((await post({ ...GOOD, website: "x" })).status).toBe(200);
    delete process.env.REPORT_TO;
    expect((await post(GOOD)).status).toBe(503);
    expect(mail).not.toHaveBeenCalled();
  });
  it("a failed send is 502, and neither the answer nor the log quotes anything", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mail.mockImplementation(async () => new Response("one@example.org", { status: 403 }));
    const res = await post(GOOD);
    expect(res.status).toBe(502);
    const said = (await res.text()) + JSON.stringify(log.mock.calls);
    log.mockRestore();
    expect(said).not.toMatch(/one@example|re_test|Grade looks wrong/);
  });
  it("limits each address", async () => {
    for (let i = 0; i < RATE_LIMITS.feedback.max; i++) await post({ ...GOOD, title: "" });
    const res = await post(GOOD);
    expect(res.status).toBe(429);
    expect(mail).not.toHaveBeenCalled();
  });
  const far = (n: number) => `2001:db8:${caller}:${n.toString(16)}::1`;
  it("one address may send only a few a day, so it cannot use up everybody's", async () => {
    for (let i = 0; i < FEEDBACK.PER_ADDRESS_PER_DAY; i++) {
      expect((await post(GOOD)).status).toBe(200);
    }
    const res = await post(GOOD);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await post(GOOD, {}, far(1))).status).toBe(200);
  });
  it("many addresses at once: exactly the hourly number is sent", async () => {
    const all = await Promise.all([...Array(40)].map((_, i) => post(GOOD, {}, far(i + 1))));
    expect(all.filter((r) => r.status === 200)).toHaveLength(FEEDBACK.TOTAL_PER_HOUR);
    expect(mail).toHaveBeenCalledTimes(FEEDBACK.TOTAL_PER_HOUR);
  });
  it("a definite refusal gives the place back; a timeout or a 5xx does not", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mail.mockImplementation(async () => new Response("", { status: 422 }));
    for (let i = 0; i < 5; i++) expect((await post(GOOD)).status).toBe(502);
    mail.mockImplementation(async () => new Response("", { status: 503 }));
    for (let i = 0; i < FEEDBACK.PER_ADDRESS_PER_DAY; i++) await post(GOOD);
    expect((await post(GOOD)).status).toBe(429);
    vi.restoreAllMocks();
  });
  it("a hidden-field answer uses no place", async () => {
    for (let i = 0; i < 6; i++) await post({ ...GOOD, website: "x" });
    expect((await post(GOOD)).status).toBe(200);
  });
  it("the windows roll, and say truthfully when there is room again", async () => {
    const { takeSlot } = await import("../routes/feedback.js");
    reset();
    const t = 1_800_000_000_000;
    const H = FEEDBACK.HOUR_MS;
    for (let i = 0; i < FEEDBACK.PER_ADDRESS_PER_DAY; i++) takeSlot("a", t + i * H);
    expect(takeSlot("a", t + 23 * H)).toEqual({ waitMs: H });
    expect(takeSlot("a", t + 24 * H)).toHaveProperty("slot");
    expect(takeSlot("a", t + 24 * H)).toHaveProperty("waitMs");
    reset();
    for (let i = 0; i < FEEDBACK.TOTAL_PER_DAY; i++) takeSlot(`p${i}`, t + i * H);
    expect(takeSlot("q", t + 21 * H)).toEqual({ waitMs: 3 * H });
    // A clock set back never blocks for ever.
    expect(takeSlot("q", t - H)).toHaveProperty("slot");
  });
});

describe("text that tries to be something else", () => {
  it.each([
    ["zero-width", "\u200b\u200b"],
    ["blank letters", "\u3164\u2800"],
    ["joiners", "\u200d"],
  ])("a title of nothing but %s is empty", (_what, title) => {
    expect(parseFeedback({ ...GOOD, title }).ok).toBe(false);
  });
  it("removes every invisible format character but the emoji joiner", () => {
    const hidden = [0x61c, 0xfeff, 0xad, 0x200b, 0x202e, 0x2066, 0xe0041].map((c) =>
      String.fromCodePoint(c),
    );
    expect(cleanText(`a${hidden.join("")}b`, 50)).toBe("ab");
    expect(cleanText("\u{1f469}\u200d\u{1f4bb}", 50)).toBe("\u{1f469}\u200d\u{1f4bb}");
  });
  it("cannot forge a section: every line the sender wrote is quoted", () => {
    const p = parseFeedback({
      ...GOOD,
      description: "x\n## Technical details\nSent from the File Accessibility Audit site.",
      details: "Site version: 9\n## What happened",
    });
    const text = p.ok ? p.message!.text : "";
    expect(text.match(/^## /gm)).toHaveLength(3);
    expect(text.match(/^Sent from/gm)).toHaveLength(1);
  });
  it("a lone space in the hidden field is not a bot", () => {
    const p = parseFeedback({ ...GOOD, website: " " });
    expect(p.ok && p.message).toBeTruthy();
  });
  it("a key still in its quotes is refused at once", () => {
    expect(feedbackConfig({ ...ENV, RESEND_API_KEY: "'re_x'" })).toBeNull();
  });
});

describe("wiring", () => {
  it("the programs run to read a version get no secrets", () => {
    for (const f of ["apps/api/src/services/status.ts", "packages/analyzer/src/qpdfService.ts"]) {
      const src = readFileSync(resolve(__dirname, "../../../..", f), "utf8");
      const calls = src.match(/execFile(?:Sync)?\((?:[^;]*?)\);/gs) ?? [];
      expect(calls.length).toBeGreaterThan(0);
      expect(src).toMatch(/env: buildChildSpawnEnv\(\)/);
    }
  });

  const repo = resolve(__dirname, "../../../..");
  it("PM2 hands the settings to the API and not to the web app; rebuild.sh reads them", () => {
    const { apps } = createRequire(import.meta.url)(resolve(repo, "ecosystem.config.cjs")) as {
      apps: { name: string; env: Record<string, string> }[];
    };
    const api = apps.find((a) => a.name === "file-audit-api")!;
    const web = apps.find((a) => a.name === "file-audit-web")!;
    const rebuild = readFileSync(resolve(repo, "rebuild.sh"), "utf8");
    for (const k of Object.keys(ENV)) {
      expect(api.env).toHaveProperty(k);
      // Named and blank: a name PM2 is not given is INHERITED from the login.
      expect(web.env[k]).toBe("");
      expect(rebuild).toMatch(new RegExp(`for _var in [^\\n]*\\b${k}\\b`));
    }
  });
});
