/**
 * The published rate tiers: anonymous and privileged, for audits (per hour)
 * and for all requests (per minute).
 *
 * Why this file exists. A reviewer changed the anonymous audit limit from 500
 * to 5000 an hour in audit.config.ts and every test passed. rateLimiter.test.ts
 * proves the two-tier MECHANISM with limits of its own (2 and 6); nothing
 * held the numbers the README and the runbook tell people, and nothing held
 * the real limiters to them.
 *
 * Three layers, all reading the same RATE_LIMITS the limiters are built from:
 *   1. the constants equal the numbers below, written out;
 *   2. the REAL analyzeLimiter and globalLimiter, behind a real listener,
 *      announce those limits in their RateLimit headers for each tier;
 *   3. the two documents that quote the numbers still quote these numbers.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import express from "express";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { RATE_LIMITS } from "#config";
import { analyzeLimiter, globalLimiter } from "../middleware/rateLimiter.js";

/** The published numbers. Do not derive these from the configuration. */
const PUBLISHED = {
  analyze: { windowSeconds: 3600, anonymous: 500, privileged: 5000 },
  global: { windowSeconds: 60, anonymous: 100, privileged: 1000 },
};

const TOKEN = "rate-tier-test-token-0123456789";

describe("rate tiers — the configuration equals the published numbers", () => {
  it("audits: 500 an hour without a token, 5000 an hour with one", () => {
    expect(RATE_LIMITS.analyze).toEqual({ windowMs: 3_600_000, anon: 500, privileged: 5000 });
  });

  it("all requests: 100 a minute without a token, 1000 a minute with one", () => {
    expect(RATE_LIMITS.global).toEqual({ windowMs: 60_000, anon: 100, privileged: 1000 });
  });

  it("the privileged tier is the larger one in both", () => {
    expect(RATE_LIMITS.analyze.privileged).toBeGreaterThan(RATE_LIMITS.analyze.anon);
    expect(RATE_LIMITS.global.privileged).toBeGreaterThan(RATE_LIMITS.global.anon);
  });
});

describe("rate tiers — the real limiters announce the published numbers", () => {
  let server: Server;
  let baseUrl = "";

  beforeAll(async () => {
    const app = express();
    app.get("/analyze", analyzeLimiter, (_req, res) => res.json({ ok: true }));
    app.get("/global", globalLimiter, (_req, res) => res.json({ ok: true }));
    await new Promise<void>((r) => {
      server = app.listen(0, "127.0.0.1", r);
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });

  afterEach(() => {
    delete process.env.API_PRIVILEGED_TOKEN;
  });

  /** One request; the limit and window the limiter says applied to it. */
  async function announced(path: string, token?: string) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    const policy = res.headers.get("ratelimit-policy") ?? "";
    return {
      status: res.status,
      limit: Number(res.headers.get("ratelimit-limit")),
      remaining: Number(res.headers.get("ratelimit-remaining")),
      windowSeconds: Number(/;w=(\d+)/.exec(policy)?.[1]),
    };
  }

  it.each(["analyze", "global"] as const)(
    "%s limiter, no token: the anonymous tier",
    async (name) => {
      const r = await announced(`/${name}`);
      expect(r.status).toBe(200);
      expect(r.limit).toBe(PUBLISHED[name].anonymous);
      expect(r.windowSeconds).toBe(PUBLISHED[name].windowSeconds);
      expect(r.remaining).toBeLessThan(r.limit);
    },
  );

  it.each(["analyze", "global"] as const)(
    "%s limiter, the configured token: the privileged tier",
    async (name) => {
      process.env.API_PRIVILEGED_TOKEN = TOKEN;
      const r = await announced(`/${name}`, TOKEN);
      expect(r.status).toBe(200);
      expect(r.limit).toBe(PUBLISHED[name].privileged);
      expect(r.windowSeconds).toBe(PUBLISHED[name].windowSeconds);
    },
  );

  it.each(["analyze", "global"] as const)(
    "%s limiter, a WRONG token: the anonymous tier, not the privileged one",
    async (name) => {
      process.env.API_PRIVILEGED_TOKEN = TOKEN;
      const r = await announced(`/${name}`, `${TOKEN}-wrong`);
      expect(r.limit).toBe(PUBLISHED[name].anonymous);
    },
  );

  it.each(["analyze", "global"] as const)(
    "%s limiter, a token when the server has none configured: the anonymous tier",
    async (name) => {
      const r = await announced(`/${name}`, TOKEN);
      expect(r.limit).toBe(PUBLISHED[name].anonymous);
    },
  );
});

describe("rate tiers — the documents that quote the numbers", () => {
  const root = resolve(__dirname, "../../../..");
  const read = (file: string) => readFileSync(resolve(root, file), "utf8");

  it("README: the limits table quotes the audit tiers", () => {
    const row = read("README.md")
      .split("\n")
      .find((line) => line.startsWith("| Rate limit "));
    expect(row, "the README limits table has a 'Rate limit' row").toBeDefined();
    const m = /\|\s*(\d+)\/hour per IP \((\d+)\/hour with a privileged token/.exec(row!);
    expect(
      m,
      `the row reads "<n>/hour per IP (<n>/hour with a privileged token": ${row}`,
    ).not.toBeNull();
    expect(Number(m![1])).toBe(RATE_LIMITS.analyze.anon);
    expect(Number(m![2])).toBe(RATE_LIMITS.analyze.privileged);
  });

  it("runbook: the rate-limit paragraph quotes the anonymous tiers", () => {
    const text = read("docs/runbook.md").replace(/\s+/g, " ");
    const m = /(\d+) requests a minute overall, (\d+) audits an hour/.exec(text);
    expect(
      m,
      'the runbook says "<n> requests a minute overall, <n> audits an hour"',
    ).not.toBeNull();
    expect(Number(m![1])).toBe(RATE_LIMITS.global.anon);
    expect(Number(m![2])).toBe(RATE_LIMITS.analyze.anon);
  });
});
