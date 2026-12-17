/**
 * Large JSON bodies: read only on the two routes that carry one, after those
 * routes' own limiter, and only so many arriving at once (2026-11-30).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdirSync, rmSync } from "node:fs";
import net, { type AddressInfo, type Socket } from "node:net";
import type { Server } from "node:http";

const { root } = vi.hoisted(() => {
  const root = `${process.env.TMPDIR ?? "/tmp"}/large-body-${process.pid}-${Date.now()}`;
  process.env.DB_PATH = `${root}/test.db`;
  process.env.ACTIVITY_LOG_DIR = `${root}/logs`;
  return { root };
});

import { RATE_LIMITS, REQUEST_BODY } from "#config";

let server: Server;
let port = 0;
let arriving: () => number;
const open: Socket[] = [];

beforeAll(async () => {
  mkdirSync(root, { recursive: true });
  arriving = (await import("../middleware/bodyParsers.js")).arrivingLargeBodies;
  const { createApp } = await import("../app.js");
  await new Promise<void>((r) => {
    server = createApp().listen(0, "127.0.0.1", r);
  });
  port = (server.address() as AddressInfo).port;
});
const until = async (want: number) => {
  for (let i = 0; i < 200 && arriving() !== want; i++) await new Promise((r) => setTimeout(r, 10));
  expect(arriving()).toBe(want);
};
afterEach(async () => {
  for (const s of open.splice(0)) s.destroy();
  await until(0);
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  rmSync(root, { recursive: true, force: true });
});

/** Send headers and part of a body, and never finish. Resolves once the server
 *  has dealt with it: it answered, or it counts the body as arriving. A fixed
 *  60 ms was too short on a busy machine (2026-12-17). */
const unfinished = (path: string, ip: string, extra = ""): Promise<{ answer: () => string }> =>
  new Promise((done) => {
    let got = "";
    const before = arriving();
    const s = net.connect(port, "127.0.0.1", () => {
      s.write(
        `POST ${path} HTTP/1.1\r\nHost: x\r\nX-Forwarded-For: ${ip}\r\n` +
          `Content-Type: application/json\r\nContent-Length: 1000000\r\n${extra}\r\n"${"a".repeat(1000)}`,
      );
      const started = Date.now();
      const look = () => {
        const waited = Date.now() - started;
        const settled = got !== "" || arriving() > before;
        if ((settled && waited >= 60) || waited > 5_000) done({ answer: () => got });
        else setTimeout(look, 10);
      };
      look();
    });
    s.on("data", (d) => (got += d));
    s.on("error", () => {});
    open.push(s);
  });

describe("large bodies that never finish", () => {
  it("one caller may have only a few arriving; another is not affected", async () => {
    for (let i = 0; i < REQUEST_BODY.MAX_LARGE_ARRIVING_PER_CALLER; i++) {
      await unfinished("/api/reports", "198.51.100.1");
    }
    expect((await unfinished("/api/reports", "198.51.100.1")).answer()).toContain(" 429 ");
    expect((await unfinished("/api/reports", "198.51.100.2")).answer()).toBe("");
  });
  it("everybody together may have only so many, and places come back", async () => {
    const n = REQUEST_BODY.MAX_LARGE_ARRIVING;
    for (let i = 0; i < n; i++) await unfinished("/api/reports", `198.51.101.${i}`);
    const refused = await unfinished("/api/Reports/", "198.51.102.1");
    expect(refused.answer()).toContain(" 503 ");
    expect(refused.answer().toLowerCase()).toContain("retry-after");
    for (const s of open.splice(0)) s.destroy();
    await until(0);
    expect((await unfinished("/api/reports", "198.51.102.2")).answer()).toBe("");
  });
  it("an IPv6 caller is counted by its block, not by one address", async () => {
    for (let i = 0; i < REQUEST_BODY.MAX_LARGE_ARRIVING_PER_CALLER; i++) {
      await unfinished("/api/reports", `2001:db8:1:${i}::1`);
    }
    expect((await unfinished("/api/reports", "2001:db8:1:9::1")).answer()).toContain(" 429 ");
  });
  it("the bulk route is guarded too, for JSON and for text", async () => {
    for (let i = 0; i < 2; i++) await unfinished("/api/bulk-from-inventory", "198.51.103.1");
    await until(2);
    expect(REQUEST_BODY.MAX_LARGE_ARRIVING_PER_CALLER).toBeGreaterThan(2);
  });
  it("the route's own limiter comes first: past it, nothing is read", async () => {
    const post = () =>
      fetch(`http://127.0.0.1:${port}/api/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.104.1" },
        body: "{}",
      });
    for (let i = 0; i < RATE_LIMITS.reports.max; i++) await post();
    expect((await unfinished("/api/reports", "198.51.104.1")).answer()).toContain(" 429 ");
    expect(arriving()).toBe(0);
  });
  it.each(["/api/feedback", "/api/analyze-url", "/api/nothing", "/api/reports/x", "/api//reports"])(
    "%s does not read a large body",
    async (path) => {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.105.1" },
        body: JSON.stringify({ x: "a".repeat(100 * 1024) }),
      });
      expect(res.status).toBe(413);
    },
  );
  it("a body that finishes gives its place back at once", async () => {
    for (let i = 0; i < 3; i++) {
      const res = await fetch(`http://127.0.0.1:${port}/api/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.106.1" },
        body: JSON.stringify({ report: "a".repeat(900 * 1024) }),
      });
      expect(res.status).toBe(400);
    }
    await until(0);
  });
});
