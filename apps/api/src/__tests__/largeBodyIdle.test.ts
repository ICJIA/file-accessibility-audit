/** Large JSON bodies that stop, or trickle, give up their place (2026-12-01). */
import express from "express";
import net from "node:net";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("#config", async (orig) => {
  const real = (await orig()) as typeof import("#config");
  return {
    ...real,
    REQUEST_BODY: {
      ...real.REQUEST_BODY,
      LARGE_IDLE_MS: 1_500,
      LARGE_GRACE_MS: 3_500,
      LARGE_MIN_BYTES_PER_SECOND: 4_096,
    },
  };
});
const { largeBodyGuard, largeJson, arrivingLargeBodies } =
  await import("../middleware/bodyParsers.js");

let server: Server;
let port: number;
beforeAll(async () => {
  const app = express();
  app.post("/x", largeBodyGuard, largeJson, (req, res) => {
    res.json({ n: JSON.stringify(req.body).length });
  });
  await new Promise<void>((r) => (server = app.listen(0, "127.0.0.1", () => r())));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

function post(bytes: number, per: number, everyMs: number) {
  return new Promise<{ reply: string; ms: number }>((resolve) => {
    const body = `"${"a".repeat(bytes - 2)}"`.replace(/^/, "[").replace(/$/, "]");
    const t0 = Date.now();
    let reply = "";
    let at = 0;
    const s = net.connect(port, "127.0.0.1", () => {
      s.write(
        `POST /x HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n`,
      );
    });
    const send = setInterval(() => {
      if (at < body.length && !s.destroyed && (at === 0 || per > 0)) {
        s.write(body.slice(at, at + Math.max(per, 1)));
        at += Math.max(per, 1);
      }
    }, everyMs);
    const end = () => {
      clearInterval(send);
      s.destroy();
      resolve({ reply, ms: Date.now() - t0 });
    };
    s.on("data", (d) => {
      reply += d;
      if (reply.includes("\r\n\r\n")) setTimeout(end, 30);
    });
    s.on("error", () => {});
    s.on("close", end);
  });
}

describe("a large body while it arrives", () => {
  it("stopped: 408, and its place is free", async () => {
    const r = await post(50_000, 0, 50);
    expect(r.reply).toMatch(/^HTTP\/1\.1 408/);
    expect(r.ms).toBeLessThan(3_300);
    expect(arrivingLargeBodies()).toBe(0);
  });

  it("a byte now and then is never 'stopped', and is cut off all the same", async () => {
    const r = await post(50_000, 1, 200);
    expect(r.reply).toMatch(/^HTTP\/1\.1 408/);
    expect(r.ms).toBeGreaterThan(3_000);
    expect(r.ms).toBeLessThan(5_500);
    expect(arrivingLargeBodies()).toBe(0);
  });

  it("slow but honest (25 KB a second, past the grace time) is read to the end", async () => {
    const r = await post(125_000, 2_500, 100);
    expect(r.ms).toBeGreaterThan(4_000);
    expect(r.reply).toMatch(/^HTTP\/1\.1 200/);
    expect(arrivingLargeBodies()).toBe(0);
  });
});

describe("the limiters on those routes", () => {
  it("count an IPv6 connection by its /56", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../middleware/rateLimiter.ts", import.meta.url), "utf8");
    for (const n of ["reportsLimiter", "bulkLimiter"]) {
      const at = src.indexOf(`export const ${n}`);
      expect(src.slice(at, at + 500), n).toContain("keyGenerator: (req) => guardKey(ipKey(req))");
    }
    const { guardKey, clientKeyFromIp } = await import("../services/clientKey.js");
    const k = (ip: string) => guardKey(clientKeyFromIp(ip));
    expect(k("2001:db8:1:200::1")).toBe(k("2001:db8:1:2ff::1"));
    expect(k("2001:db8:1:200::1")).not.toBe(k("2001:db8:1:300::1"));
    expect(k("192.0.2.1")).toBe("192.0.2.1");
  });
});
