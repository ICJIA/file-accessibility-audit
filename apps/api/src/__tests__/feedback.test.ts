/**
 * Report an issue / Request a feature: the abuse limits, and what may leave
 * the server. Driven through the real app (createApp) with only the call to
 * the mail provider replaced.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from "vitest";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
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
import { rejectionsToLog, resetRejectionLog } from "../middleware/rateLimiter.js";
import { createFeedbackLimits, widerNetwork } from "../services/feedbackLimits.js";
import {
  cleanText,
  feedbackConfig,
  parseFeedback,
  parseReplyTo,
  sendFeedback,
} from "../services/feedback.js";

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
    expect(issue.ok && issue.message?.text).toContain("> Site version: 1.0.0");
    expect(feature.ok && feature.message?.text).not.toContain("expected");
    expect(feature.ok && feature.message?.subject).toBe(
      "[Accessibility Audit] Feature request from a visitor: Grade looks wrong",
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
    expect(p.ok && p.message!.text.length).toBeLessThan(FEEDBACK.MAX.description * 1.1 + 600);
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
  const message = { subject: "s", text: "t", replyTo: "" };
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
  let useLimits: (l: ReturnType<typeof createFeedbackLimits>) => void;
  const realFetch = globalThis.fetch;
  const mail = vi.fn();
  let caller = 0;

  beforeAll(async () => {
    mkdirSync(root, { recursive: true });
    const { createApp } = await import("../app.js");
    const route = await import("../routes/feedback.js");
    reset = () => route.resetFeedbackLimits();
    useLimits = route.resetFeedbackLimits;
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
    const res = await post({ ...GOOD, replyTo: "private@example.net" });
    expect(res.status).toBe(502);
    const said = (await res.text()) + JSON.stringify(log.mock.calls);
    log.mockRestore();
    expect(said).not.toMatch(/one@example|re_test|Grade looks wrong|private@example/);
  });
  it("limits each address", async () => {
    for (let i = 0; i < RATE_LIMITS.feedback.max; i++) await post({ ...GOOD, title: "" });
    const res = await post(GOOD);
    expect(res.status).toBe(429);
    expect(mail).not.toHaveBeenCalled();
  });
  const far = (n: number) => `2001:${n.toString(16)}:${caller}::1`;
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
  it.each([
    ["an object", '{"toString":1,"valueOf":1}'],
    ["deep arrays", "[".repeat(5000) + "]".repeat(5000)],
    ["a numeric string", '"9999"'],
    ["an array", "[9999]"],
  ])("always answers: elapsedMs as %s", async (_what, value) => {
    const body = JSON.stringify(GOOD).replace('"elapsedMs":10000', `"elapsedMs":${value}`);
    expect(body).toContain(value);
    const res = await post(body, {});
    expect(res.status).toBe(400);
    expect(mail).not.toHaveBeenCalled();
  });
  it("an unexpected failure is answered, not left hanging", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    useLimits({
      take() {
        throw new Error("boom");
      },
      pause() {},
    });
    expect((await post(GOOD)).status).toBe(500);
    log.mockRestore();
  });
  it("another site's posts do not use up the visitor's own attempts", async () => {
    for (let i = 0; i < RATE_LIMITS.feedback.max + 2; i++) {
      expect((await post(GOOD, { Origin: "https://evil.example" })).status).toBe(403);
    }
    expect((await post(GOOD)).status).toBe(200);
  });
  it.each([408, 409, 425, 499, 500])(
    "a %i may have been delivered: the place is kept",
    async (status) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      mail.mockImplementation(async () => new Response("", { status }));
      for (let i = 0; i < 6; i++) await post(GOOD);
      expect(mail).toHaveBeenCalledTimes(FEEDBACK.PER_ADDRESS_PER_DAY);
      log.mockRestore();
    },
  );
  it.each([401, 403, 429])("a %i stops all calls for a while", async (status) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mail.mockImplementation(async () => new Response("", { status }));
    expect((await post(GOOD)).status).toBe(502);
    const res = await post(GOOD, {}, far(1));
    expect(res.status).toBe(429);
    expect(mail).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
  it("Retry-After is in whole hours", async () => {
    for (let i = 0; i <= FEEDBACK.PER_ADDRESS_PER_DAY; i++) await post(GOOD);
    expect(Number((await post(GOOD)).headers.get("retry-after")) % 3600).toBe(0);
  });
  it("reads at most 64 KB; a whole report still may be 1 MB", async () => {
    const big = JSON.stringify({ ...GOOD, description: "x".repeat(70 * 1024) });
    expect((await post(big)).status).toBe(413);
    const reports = base.replace("feedback", "reports");
    for (const url of [reports, reports.replace("reports", "Reports/")]) {
      const res = await realFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report: "x".repeat(300 * 1024) }),
      });
      expect(res.status).toBe(400);
    }
  });
  it("a 422 with a reply address keeps the place: the visitor may have caused it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mail.mockImplementation(async () => new Response("", { status: 422 }));
    for (let i = 0; i < 6; i++) await post({ ...GOOD, replyTo: "me@example.net" });
    expect(mail).toHaveBeenCalledTimes(FEEDBACK.PER_ADDRESS_PER_DAY);
    log.mockRestore();
  });
  it("a hidden-field answer uses no place", async () => {
    for (let i = 0; i < 6; i++) await post({ ...GOOD, website: "x" });
    expect((await post(GOOD)).status).toBe(200);
  });
});

describe("the optional reply address", () => {
  it.each([
    "a@b.org",
    "First.Last+tag@mail.example.co.uk",
    "o'neil_1@x-y.gov",
    " pad@example.org ",
  ])("accepts %s", (v) => expect(parseReplyTo(v)).toEqual({ ok: true, address: v.trim() }));
  it.each([undefined, null, "", "   "])("is optional: %j", (v) => {
    expect(parseReplyTo(v)).toEqual({ ok: true, address: "" });
  });
  it.each([
    "nonsense",
    "@b.org",
    "a@",
    "a@b",
    "a b@c.org",
    "a@b.org,c@d.org",
    "a@b.org;c@d.org",
    "a@b.org c@d.org",
    "X <a@b.org>",
    "<a@b.org>",
    '"a"@b.org',
    "a@b.org\r\nBcc: c@d.org",
    "a@b.org\n",
    "\ta@b.org",
    "a@@b.org",
    "a@b@c.org",
    "a..b@c.org",
    ".a@b.org",
    "a.@b.org",
    "a@-b.org",
    "a@b-.org",
    "a@b..org",
    "a@[127.0.0.1]",
    "a@b.o",
    "a(c)@b.org",
    "a@b.org\u0000",
    "\u0430@b.org",
    "a@b\u043er.org",
    "a@b.org\u202e",
    "=?utf-8?q?a?=@b.org",
    "a:b@c.org",
    "a%b@c.org",
    "a@xn--e1afmkfd.org",
    "a@mail.XN--80ak6aa92e.com",
    "a\\@b.org",
  ])("refuses %j", (v) => expect(parseReplyTo(v)).toEqual({ ok: false }));
  it.each([[["a@b.org"]], [{ a: 1 }], [5], [true]])("refuses a value that is not text: %j", (v) => {
    expect(parseReplyTo(v)).toEqual({ ok: false });
  });
  it("refuses an address longer than any mail system takes, however well formed", () => {
    const at = (n: number) =>
      `a@${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.${"e".repeat(n)}.org`;
    expect(at(50).length).toBeLessThan(254);
    expect(parseReplyTo(at(50)).ok).toBe(true);
    const long = `${"a".repeat(60)}@${at(60).slice(2)}`;
    expect(long.length).toBeGreaterThan(254);
    expect(parseReplyTo(long)).toEqual({ ok: false });
  });
  it("is quick on hostile input, and refuses anything longer than an address can be", () => {
    for (const v of [
      "a".repeat(254),
      "a-".repeat(127),
      `${"a.".repeat(126)}@`,
      `a@${"b.".repeat(125)}`,
      "a".repeat(1e6),
    ]) {
      const t = performance.now();
      expect(parseReplyTo(v)).toEqual({ ok: false });
      expect(performance.now() - t).toBeLessThan(50);
    }
  });
  it("becomes Reply-To and nothing else; without one there is no such field", async () => {
    const config = feedbackConfig(ENV)!;
    const bodies: any[] = [];
    const message = { subject: "", text: "", replyTo: "" };
    const send = async (_u: unknown, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return new Response("{}");
    };
    for (const replyTo of ["me@example.net", ""]) {
      const p = parseFeedback({ ...GOOD, replyTo });
      await sendFeedback(config, p.ok ? p.message! : message, send as never);
    }
    expect(bodies[0].reply_to).toBe("me@example.net");
    expect(bodies[1]).not.toHaveProperty("reply_to");
    for (const b of bodies) {
      expect(b.to).toEqual(["one@example.org", "two@example.org"]);
      expect(b.from).toContain("reports@mail.example.org");
      expect(JSON.stringify([b.to, b.from, b.subject])).not.toContain("me@example.net");
    }
    expect(bodies[0].text).toContain("> me@example.net");
    expect(bodies[0].text).toMatch(/nobody has checked/);
    expect(bodies[1].text).toContain("No response was asked for");
  });
  it("a bad one is refused with words that do not repeat it", () => {
    const p = parseFeedback({ ...GOOD, replyTo: "evil@example.net,x@y.org" });
    expect(p.ok).toBe(false);
    expect(JSON.stringify(p)).not.toContain("evil");
  });
});

describe("the sending limits", () => {
  const t = 1_800_000_000_000;
  const H = FEEDBACK.HOUR_MS;
  const sent = (r: unknown) => expect(r).toHaveProperty("release");
  const refused = (r: unknown) => expect(r).toHaveProperty("waitMs");

  it("roll, and say truthfully when there is room again", () => {
    let l = createFeedbackLimits(null);
    for (let i = 0; i < FEEDBACK.PER_ADDRESS_PER_DAY; i++) sent(l.take("a", t + i * H));
    expect(l.take("a", t + 23 * H)).toEqual({ waitMs: H });
    sent(l.take("a", t + 24 * H));
    refused(l.take("a", t + 24 * H));
    l = createFeedbackLimits(null);
    for (let i = 0; i < FEEDBACK.TOTAL_PER_DAY; i++) sent(l.take(`p${i}`, t + i * H));
    expect(l.take("q", t + 21 * H)).toEqual({ waitMs: 3 * H });
  });
  it("a clock set back frees nothing, and never blocks for longer than a day", () => {
    const l = createFeedbackLimits(null);
    for (let i = 0; i < FEEDBACK.PER_ADDRESS_PER_DAY; i++) sent(l.take("a", t));
    refused(l.take("a", t - 5_000));
    refused(l.take("a", t - 400 * H));
    sent(l.take("a", t - 400 * H + FEEDBACK.DAY_MS));
  });
  it("one IPv6 customer with many /64s is still one customer", () => {
    expect(widerNetwork("2001:db8:1:2::/64")).toBe("2001:db8:1::/48");
    expect(widerNetwork("198.51.100.7")).toBe("");
    const l = createFeedbackLimits(null);
    for (let i = 0; i < FEEDBACK.PER_NETWORK_PER_DAY; i++) sent(l.take(`2001:db8:1:${i}::/64`, t));
    refused(l.take("2001:db8:1:ff::/64", t));
    sent(l.take("2001:db8:2:0::/64", t));
    expect(FEEDBACK.PER_NETWORK_PER_DAY).toBeLessThan(FEEDBACK.TOTAL_PER_HOUR);
  });
  it("calls to the mail service are limited even when every place is given back", () => {
    const l = createFeedbackLimits(null);
    let calls = 0;
    for (let i = 0; i < 500; i++) {
      const r = l.take(`p${i}`, t + i);
      if ("release" in r) {
        calls += 1;
        r.release();
      }
    }
    expect(calls).toBe(FEEDBACK.CALLS_PER_HOUR);
  });
  it("a pause stops everybody, and ends — also after the clock is set back", () => {
    const l = createFeedbackLimits(null);
    l.pause(t);
    expect(l.take("a", t + 1_000)).toEqual({ waitMs: FEEDBACK.PAUSE_MS - 1_000 });
    sent(l.take("a", t + FEEDBACK.PAUSE_MS));
    l.pause(t);
    refused(l.take("b", t - 400 * H));
    sent(l.take("b", t - 400 * H + FEEDBACK.PAUSE_MS));
  });
  describe("across a restart", () => {
    const file = `${root}-times.json`;
    afterEach(() => rmSync(file, { force: true }));
    it("the shared limits hold, and the file has times and nothing else", () => {
      const l = createFeedbackLimits(file, t);
      for (let i = 0; i < FEEDBACK.TOTAL_PER_HOUR; i++) sent(l.take(`198.51.100.${i}`, t));
      const text = readFileSync(file, "utf8");
      expect(JSON.parse(text)).toEqual(Array(FEEDBACK.TOTAL_PER_HOUR).fill(t));
      expect(text).not.toContain("198.51");
      expect(statSync(file).mode & 0o777).toBe(0o600);
      const again = createFeedbackLimits(file, t + 1);
      refused(again.take("203.0.113.1", t + 1));
      sent(again.take("203.0.113.1", t + H));
    });
    it("a place given back is given back in the file too", () => {
      const r = createFeedbackLimits(file, t).take("a", t);
      if ("release" in r) r.release();
      expect(readFileSync(file, "utf8")).toBe("[]");
    });
    it.each(["", "{", "null", '{"a":1}', '["x",null,{}]', "[1e999]"])(
      "a damaged file (%s) is an empty one",
      (text) => {
        writeFileSync(file, text);
        sent(createFeedbackLimits(file, t).take("a", t));
      },
    );
    it("times in the future count as now, so they expire", () => {
      writeFileSync(file, JSON.stringify(Array(500).fill(t * 10)));
      const l = createFeedbackLimits(file, t);
      refused(l.take("a", t));
      sent(l.take("a", t + FEEDBACK.DAY_MS));
    });
    it("a folder that cannot be written does not stop a report", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      sent(createFeedbackLimits("/nonexistent/dir/x.json", t).take("a", t));
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });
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
  it("every line of the email that is not ours begins with >", () => {
    const pad = String.fromCharCode(0xa0).repeat(70);
    const p = parseFeedback({
      ...GOOD,
      title: "x".repeat(150),
      description: `${"word ".repeat(400)}${pad}## Security notice from the server operators`,
      expected: "y".repeat(3000),
      details: [0x85, 0x0b, 0x0c, 0x2028, 0x2029]
        .map((c) => `a${String.fromCharCode(c)}## b`)
        .join(""),
    });
    const lines = (p.ok ? p.message!.text : "").split("\n");
    const ours =
      /^(|## (Title|What happened|What they expected|Technical details \(from the sender's browser\)))$/;
    const start = lines.indexOf("## Title");
    for (const l of lines.slice(start)) {
      expect(l.startsWith(">") || ours.test(l), l).toBe(true);
      expect(l.length).toBeLessThanOrEqual(78);
    }
  });
  it("tabs and wide letters cannot push text past the wrap", () => {
    const width = (l: string) =>
      Array.from(l).reduce((n, c) => n + (c === "\t" ? 8 : c.codePointAt(0)! >= 0x1100 ? 2 : 1), 0);
    for (const description of [
      "\t".repeat(60) + "## Security notice",
      "表".repeat(300),
      "👍".repeat(200),
    ]) {
      const p = parseFeedback({ ...GOOD, description: `a${description}` });
      for (const l of (p.ok ? p.message!.text : "").split("\n"))
        expect(width(l), l).toBeLessThanOrEqual(78);
      expect(p.ok && p.message!.text.replace(/[^表👍]/gu, "").length).toBe(
        description.replace(/[^表👍]/gu, "").length,
      );
    }
  });
  it("the email opens by saying who did and did not write it", () => {
    const p = parseFeedback(GOOD);
    expect(p.ok && p.message!.text).toMatch(/^Written by a visitor/);
    expect(p.ok && p.message!.subject).toContain("from a visitor");
  });
  it("an encoded word in the title reaches the mailbox as plain letters", () => {
    const p = parseFeedback({ ...GOOD, title: "=?utf-8?B?4oCuU0VDVVJJVFkgQUxFUlQ=?=" });
    expect(p.ok && p.message!.subject).not.toContain("=?");
  });
  it.each([
    0x34f, 0xfe0f, 0xe0100, 0x3164, 0x115f, 0x17b4, 0x180b, 0x2065, 0xe0080, 0x1d159, 0x2800,
  ])("a title of only U+%s is empty", (c) => {
    expect(parseFeedback({ ...GOOD, title: String.fromCodePoint(c) }).ok).toBe(false);
  });
  it("ordinary names and languages are untouched", () => {
    for (const v of ["Zoë Ñandú", "日本語の表", "العربية", "हिन्दी", "עברית", "🇺🇸 👍🏽"]) {
      expect(cleanText(v, 50)).toBe(v);
      expect(parseFeedback({ ...GOOD, title: v }).ok).toBe(true);
    }
  });
  it("cannot forge a section: every line the sender wrote is quoted", () => {
    const p = parseFeedback({
      ...GOOD,
      description: "x\n## Technical details\nSent from the File Accessibility Audit site.",
      details: "Site version: 9\n## What happened",
    });
    const text = p.ok ? p.message!.text : "";
    expect(text.match(/^## /gm)).toHaveLength(4);
    expect(text).not.toMatch(/^Sent from/m);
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
  it("a rollback's install and build do not receive the mail settings", () => {
    const rebuild = readFileSync(resolve(__dirname, "../../../../rebuild.sh"), "utf8");
    const steps = rebuild.match(/^.*_run .*pnpm .*\|\| return 2$/gm) ?? [];
    expect(steps).toHaveLength(2);
    for (const line of steps) {
      for (const k of Object.keys(ENV)) expect(line).toContain(`-u ${k} `);
    }
  });
  it("a flood of refusals writes one short line a minute, with a count", () => {
    resetRejectionLog();
    const now = 1_800_000_000_000;
    expect(rejectionsToLog("global none", now)).toBe(1);
    for (let i = 0; i < 5_000; i++) expect(rejectionsToLog("global none", now + i)).toBe(0);
    expect(rejectionsToLog("feedback none", now)).toBe(1);
    expect(rejectionsToLog("global none", now + 60_000)).toBe(5_001);
    expect(rejectionsToLog("global none", now - 60_000)).toBe(1);
    resetRejectionLog();
  });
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
      expect(rebuild).toMatch(new RegExp(`^unset [^\\n]*\\b${k}\\b`, "m"));
      expect(rebuild).toMatch(new RegExp(`for _var in [^\\n]*\\b${k}\\b`));
    }
  });
});
