/**
 * Red/blue review 2026-11-30, finding 1: one caller could hold every place
 * in the upload line with stalled connections, so every other upload got 503.
 * A real HTTP server, the real middleware chain (guard → capacity → multer).
 */
import http from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#config", async (orig) => {
  const real = await orig<typeof import("#config")>();
  return {
    ...real,
    UPLOAD_GUARD: {
      MAX_RECEIVING_PER_CALLER: 4,
      BODY_IDLE_TIMEOUT_MS: 1_200,
      RATE_GRACE_MS: 1_500,
      MIN_BYTES_PER_SECOND: 500,
      MAX_RECEIVING_BYTES: 250_000,
      MAX_RECEIVING_BYTES_PER_CALLER: 205_000,
    },
  };
});

const { uploadGuardFor, guardKey, _receivingFor, _receivingBytes, _resetUploadGuard } =
  await import("../middleware/uploadGuard.js");
const uploadGuard = uploadGuardFor(60_000);
const { requireUploadCapacity, _reservedUploadSlots, _resetUploadSlots, uploadSlotLimit } =
  await import("../services/uploadSlots.js");
const { uploadMiddleware } = await import("../middleware/uploadMiddleware.js");

let server: http.Server;
let port: number;
const sockets: net.Socket[] = [];

beforeEach(async () => {
  _resetUploadGuard();
  _resetUploadSlots();
  const app = express();
  app.post(
    "/up",
    uploadGuard,
    requireUploadCapacity,
    uploadMiddleware.single("file"),
    (req, res) => {
      res.json({ bytes: req.file?.size ?? 0 });
    },
  );
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  port = (server.address() as AddressInfo).port;
});
afterEach(async () => {
  for (const s of sockets.splice(0)) s.destroy();
  // Let every release run before the next test resets the counters.
  await vi.waitFor(() => expect(_reservedUploadSlots()).toBe(0), { timeout: 5_000 });
  await new Promise((r) => server.close(r));
});

const BOUNDARY = "xBOUNDARYx";
function body(bytes: number): Buffer {
  return Buffer.concat([
    Buffer.from(
      `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="a.pdf"\r\nContent-Type: application/pdf\r\n\r\n`,
    ),
    Buffer.alloc(bytes, 0x41),
    Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
  ]);
}

/** Open a connection, send the headers and the first 200 bytes, then nothing. */
function stalled(): Promise<net.Socket> {
  return new Promise((resolve) => {
    const s = net.connect(port, "127.0.0.1", () => {
      const b = body(50_000);
      s.write(
        `POST /up HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=${BOUNDARY}\r\nContent-Length: ${b.length}\r\n\r\n`,
      );
      s.write(b.subarray(0, 200));
      setTimeout(() => resolve(s), 80);
    });
    s.on("error", () => {});
    sockets.push(s);
  });
}

async function upload(bytes: number): Promise<{ status: number; json: any }> {
  const b = body(bytes);
  const res = await fetch(`http://127.0.0.1:${port}/up`, {
    method: "POST",
    headers: { "content-type": `multipart/form-data; boundary=${BOUNDARY}` },
    body: new Uint8Array(b),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

describe("upload guard", () => {
  it("an ordinary upload still arrives whole (the guard does not consume the stream)", async () => {
    const r = await upload(30_000);
    expect(r.status).toBe(200);
    expect(r.json.bytes).toBe(30_000);
    expect(_receivingFor("127.0.0.1")).toBe(0);
    await vi.waitFor(() => expect(_reservedUploadSlots()).toBe(0));
  });

  it("one address cannot hold the line: its 5th upload still arriving is refused, and takes no place", async () => {
    for (let i = 0; i < 4; i++) await stalled();
    expect(_receivingFor("127.0.0.1")).toBe(4);
    expect(_reservedUploadSlots()).toBe(4);
    const r = await upload(1000);
    expect(r.status).toBe(429);
    expect(r.json.code).toBe("RATE_LIMITED");
    // 4 of the line's places at most — never all of them.
    expect(_reservedUploadSlots()).toBe(4);
    expect(_reservedUploadSlots()).toBeLessThan(uploadSlotLimit());
  });

  it("a stalled upload is cut off and its place freed", async () => {
    const s = await stalled();
    let received = "";
    s.on("data", (d) => (received += d.toString()));
    expect(_reservedUploadSlots()).toBe(1);
    await vi.waitFor(
      () => {
        expect(_reservedUploadSlots()).toBe(0);
        expect(_receivingFor("127.0.0.1")).toBe(0);
        // The place is freed a moment before the 408 reaches this socket:
        // wait for the response too (it read empty on about one run in eight
        // on a busy machine, 2026-12-03).
        expect(received).toMatch(/"code":"TIMEOUT"/);
      },
      { timeout: 5_000, interval: 100 },
    );
    expect(received).toMatch(/^HTTP\/1\.1 408/);
  });

  it("a trickle — never silent, never finishing — is cut off for being too slow", async () => {
    const b = body(50_000);
    const result = await new Promise<string>((resolve) => {
      const s = net.connect(port, "127.0.0.1", () => {
        s.write(
          `POST /up HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=${BOUNDARY}\r\nContent-Length: ${b.length}\r\n\r\n`,
        );
        s.write(b.subarray(0, 200));
        // one byte every 300 ms: the idle check (1.2 s) never fires
        let i = 200;
        const t = setInterval(() => {
          if (s.destroyed) return clearInterval(t);
          s.write(b.subarray(i, ++i));
        }, 300);
        s.on("close", () => clearInterval(t));
      });
      let out = "";
      s.on("data", (d) => (out += d.toString()));
      s.on("close", () => resolve(out));
      s.on("error", () => {});
      sockets.push(s);
    });
    expect(result).toMatch(/^HTTP\/1\.1 408/);
    expect(result).toMatch(/too slowly/);
    await vi.waitFor(() => expect(_reservedUploadSlots()).toBe(0));
  });

  it("all callers together: uploads still arriving cannot pass the byte total", async () => {
    // 4 stalled uploads of ~50 KB each are admitted (~200 KB of 250 KB)…
    for (let i = 0; i < 4; i++) await stalled();
    expect(_receivingBytes()).toBeGreaterThan(190_000);
    // …a 5th from ANOTHER caller (the service token is exempt from the
    // per-caller count, never from the total) would pass it: 503, no place.
    const b = body(55_000);
    process.env.API_PRIVILEGED_TOKEN = "test-token-for-guard";
    try {
      const res = await fetch(`http://127.0.0.1:${port}/up`, {
        method: "POST",
        headers: {
          "content-type": `multipart/form-data; boundary=${BOUNDARY}`,
          authorization: "Bearer test-token-for-guard",
        },
        body: new Uint8Array(b),
      });
      expect(res.status).toBe(503);
      expect((await res.json()).code).toBe("SERVER_BUSY");
    } finally {
      delete process.env.API_PRIVILEGED_TOKEN;
    }
    expect(_reservedUploadSlots()).toBe(4);
  });

  it("one address may hold only a share of the byte total", async () => {
    // Three ~50 KB uploads from this address: ~150 KB of its 205 KB share.
    for (let i = 0; i < 3; i++) await stalled();
    // A fourth, of 58 KB, would pass the share (the per-address COUNT of 4
    // would still allow it): 429, and the total is left for other callers.
    const r = await upload(58_000);
    expect(r.status).toBe(429);
    expect(_receivingBytes()).toBeLessThan(250_000 - 58_000);
  });

  it("an IPv6 caller is counted by its /56, an IPv4 caller by its address", () => {
    expect(guardKey("2001:db8:1:ab12::/64")).toBe("2001:db8:1:ab00::/56");
    expect(guardKey("2001:db8:1:abff::/64")).toBe("2001:db8:1:ab00::/56");
    expect(guardKey("2001:db8:1:ac00::/64")).toBe("2001:db8:1:ac00::/56");
    expect(guardKey("203.0.113.9")).toBe("203.0.113.9");
    expect(guardKey("unknown")).toBe("unknown");
  });

  it("a slow upload that keeps sending is NOT cut off", async () => {
    const b = body(4_000);
    const result = await new Promise<string>((resolve) => {
      const s = net.connect(port, "127.0.0.1", async () => {
        s.write(
          `POST /up HTTP/1.1\r\nHost: x\r\nConnection: close\r\nContent-Type: multipart/form-data; boundary=${BOUNDARY}\r\nContent-Length: ${b.length}\r\n\r\n`,
        );
        // ~2.4 s in all — twice the idle limit — but never silent for long.
        const step = Math.ceil(b.length / 8);
        for (let i = 0; i < b.length; i += step) {
          s.write(b.subarray(i, i + step));
          await new Promise((r) => setTimeout(r, 300));
        }
      });
      let out = "";
      s.on("data", (d) => (out += d.toString()));
      s.on("close", () => resolve(out));
      sockets.push(s);
    });
    expect(result).toMatch(/^HTTP\/1\.1 200/);
    expect(result).toMatch(/"bytes":4000/);
  });
});
