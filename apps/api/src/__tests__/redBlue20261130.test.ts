/**
 * Red/blue review 2026-11-30 — the API-surface findings. The real app
 * (createApp) on an ephemeral port; raw sockets where the attack is a body
 * that never finishes.
 */
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import type http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "redblue-1130-"));
process.env.DB_PATH = path.join(tmp, "test.db");
process.env.ACTIVITY_LOG_DIR = path.join(tmp, "logs");

vi.mock("#config", async (orig) => {
  const real = await orig<typeof import("#config")>();
  return { ...real, REQUEST_BODY: { ...real.REQUEST_BODY, DEADLINE_MS: 700 } };
});

let server: http.Server;
let port: number;
const SRC = path.resolve(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(SRC, p), "utf8");

beforeAll(async () => {
  const { createApp } = await import("../app.js");
  server = createApp().listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  port = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(tmp, { recursive: true, force: true });
});

/** Send headers and part of a body, never finish; resolve with whatever comes back. */
function unfinished(
  pathName: string,
  type: string,
  declared: number,
  sent: number,
  waitMs: number,
): Promise<{ reply: string; ms: number }> {
  return new Promise((resolve) => {
    const started = Date.now();
    let reply = "";
    const s = net.connect(port, "127.0.0.1", () => {
      s.write(
        `POST ${pathName} HTTP/1.1\r\nHost: x\r\nContent-Type: ${type}\r\nContent-Length: ${declared}\r\n\r\n`,
      );
      s.write(Buffer.alloc(sent, 0x20));
    });
    const finish = (): void => {
      s.destroy();
      resolve({ reply, ms: Date.now() - started });
    };
    s.on("data", (d) => {
      reply += d.toString();
      if (/\r\n\r\n/.test(reply)) setTimeout(finish, 30);
    });
    s.on("error", () => {});
    s.on("close", () => resolve({ reply, ms: Date.now() - started }));
    setTimeout(finish, waitMs);
  });
}

describe("finding 1: a request is counted before any of its body is held", () => {
  it("the global rate limiter is mounted before the body parser", () => {
    const app = read("app.ts");
    expect(app.indexOf("app.use(globalLimiter)")).toBeGreaterThan(0);
    expect(app.indexOf("app.use(globalLimiter)")).toBeLessThan(app.indexOf("app.use(jsonParser)"));
    expect(app).not.toMatch(/app\.use\(bodyParsers\)/);
    expect(app).not.toMatch(/textParser/);
  });

  it("the 5 MB text parser is on the bulk route only, after its limiter", () => {
    const bulk = read("routes/bulk-from-inventory.ts");
    expect(bulk).toMatch(
      /bulkLimiter,\s*(\/\/[^\n]*\n\s*)*largeBodyGuard,\s*largeJson,\s*textParser,/,
    );
    for (const f of fs.readdirSync(path.join(SRC, "routes"))) {
      if (f === "bulk-from-inventory.ts") continue;
      expect(read(`routes/${f}`), f).not.toMatch(/textParser/);
    }
  });

  it("text sent to a path that does not exist is answered at once, not buffered", async () => {
    const r = await unfinished("/api/no-such-route", "text/plain", 5_000_000, 200_000, 3000);
    expect(r.reply).toMatch(/^HTTP\/1\.1 404/);
    expect(r.ms).toBeLessThan(600);
  });

  it("a JSON body that never finishes is cut off at the deadline", async () => {
    const r = await unfinished("/api/reports", "application/json", 900_000, 1000, 4000);
    expect(r.reply).toMatch(/^HTTP\/1\.1 408/);
    expect(r.ms).toBeGreaterThanOrEqual(600);
    expect(r.ms).toBeLessThan(2500);
  });

  it("a body on a GET is held to the same deadline (decided by the body, not the method)", async () => {
    const r = await new Promise<{ reply: string; ms: number }>((resolve) => {
      const started = Date.now();
      let reply = "";
      const s = net.connect(port, "127.0.0.1", () => {
        s.write(
          "GET /api/health HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 900000\r\n\r\n{",
        );
      });
      s.on("data", (d) => (reply += d.toString()));
      s.on("error", () => {});
      s.on("close", () => resolve({ reply, ms: Date.now() - started }));
      setTimeout(() => s.destroy(), 4000);
    });
    expect(r.reply).toMatch(/^HTTP\/1\.1 408/);
    expect(r.ms).toBeLessThan(2500);
  });

  it("a page audit's address is cleaned on the result itself, before it is stored or returned", () => {
    const page = read("routes/audit-url-page.ts");
    const clean = page.indexOf("result.url = storedUrlLabel(result.url);");
    expect(clean).toBeGreaterThan(0);
    expect(clean).toBeLessThan(page.indexOf("INSERT INTO shared_reports"));
  });

  it("a failed qpdf check's reason goes through the same path-stripping as every other event text", () => {
    expect(read("jobs/remediate.ts")).not.toMatch(/reason: \(e as Error\)\.message/);
  });

  it("headers get 20 seconds, not Node's 60", () => {
    expect(read("index.ts")).toMatch(/server\.headersTimeout = REQUEST_BODY\.HEADERS_TIMEOUT_MS/);
  });
});

describe("findings 4–6: the bulk route", () => {
  it("a report is stored under the name in the address, never the caller's label", async () => {
    const { storedNameFromUrl } = await import("../routes/bulk-from-inventory.js");
    const label = "WITHDRAWN - this report is under investigation, see http://evil.example/login";
    expect(storedNameFromUrl("https://icjia.illinois.gov/files/annual-report.pdf", label)).toBe(
      "annual-report.pdf",
    );
    expect(storedNameFromUrl("https://icjia.illinois.gov/", label)).not.toMatch(/[:/]/);
    expect(storedNameFromUrl("not a url", "a<b>.pdf")).toBe("a_b_.pdf");
    const bulk = read("routes/bulk-from-inventory.ts");
    expect(bulk).not.toMatch(/\.run\(\s*id,\s*entry\.filename/);
    expect(bulk).toMatch(/filename: storedName,/);
  });

  it("the caller's label is cut to length, and the remote status text is never relayed", () => {
    const bulk = read("routes/bulk-from-inventory.ts");
    expect(bulk).toMatch(/FILENAME\.MAX_LENGTH/);
    expect(bulk).not.toMatch(/statusText/);
  });
});

describe("finding 4: force is for the service token", () => {
  it("both link routes honour force only for a privileged caller", () => {
    const doc = read("routes/audit-url.ts");
    expect(doc).toMatch(/const force = forceAsked && privileged;/);
    const page = read("routes/audit-url-page.ts");
    expect(page).toMatch(/const force =\s*isPrivilegedRequest\(req\) &&/);
  });

  it("a cached answer carries the name from this request's address", () => {
    expect(read("routes/audit-url.ts")).not.toMatch(/filename: existing\.filename/);
  });
});

describe("smaller findings", () => {
  it("a HEAD on a finished analyze job does not use the result up", async () => {
    const store = await import("../services/analyzeJobs.js");
    const job = store.createAnalyzeJob(true)!;
    store.finishJob(job.id, { result: { overallScore: 91 } as never });
    const url = `http://127.0.0.1:${port}/api/analyze-job/${job.id}?t=${job.token}`;
    const head = await fetch(url, { method: "HEAD" });
    expect(head.status).toBe(405);
    const get = await fetch(url);
    expect(get.status).toBe(200);
    expect(JSON.stringify(await get.json())).toContain("91");
  });

  it("a download name cut through a surrogate pair can still be encoded", async () => {
    const { wellFormed } = await import("../routes/remediate.js");
    const cut = `${"a".repeat(249)}😀`.slice(0, 250);
    expect(() => encodeURIComponent(cut)).toThrow();
    expect(() => encodeURIComponent(wellFormed(cut))).not.toThrow();
    expect(wellFormed("plain 😀 name")).toBe("plain 😀 name");
  });
});

describe("the error log cannot be made to forge lines or drive a terminal", () => {
  it("control characters are written as \\xNN and continuation lines are indented", async () => {
    const { formatErrorLogEntry, neutralizeForLog } = await import("../services/errorLog.js");
    const hostile = new Error(
      "bad \x1b]0;pwned\x07\x1b[2J\n2026-11-30T00:00:00Z [error] forged line\r\nsecond\x00",
    );
    const entry = formatErrorLogEntry(
      "error",
      ["Analysis error:", hostile],
      Date.UTC(2026, 10, 30),
    );
    // eslint-disable-next-line no-control-regex
    expect(entry).not.toMatch(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/);
    expect(entry).toContain("\\x1b]0;pwned\\x07");
    // Only the real entry starts at the left margin with a timestamp.
    const atMargin = entry.split("\n").filter((l) => /^\d{4}-\d{2}-\d{2}T/.test(l));
    expect(atMargin).toHaveLength(1);
    expect(neutralizeForLog("plain text\twith a tab")).toBe("plain text\twith a tab");
  });
});

describe("page audit: a dedicated Worker is not available to the page", () => {
  it("the hardening script removes Worker along with the other socket-capable globals", async () => {
    const { PAGE_HARDENING_SOURCE } = await import("../services/pageAuditor.js");
    for (const name of ["WebSocket", "SharedWorker", "Worker", "WebTransport"]) {
      expect(PAGE_HARDENING_SOURCE).toContain(`"${name}"`);
    }
  });
});

describe("type detection reads at most 1 MB of [Content_Types].xml", () => {
  it("a package whose content-types part inflates past 1 MB is not a document", async () => {
    const JSZip = (await import("jszip")).default;
    const { detectFileType, CONTENT_TYPES_MAX_BYTES } =
      await import("@file-audit/analyzer/analyzer");
    expect(CONTENT_TYPES_MAX_BYTES).toBe(1024 * 1024);
    const zip = new JSZip();
    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0"?><Types>${" ".repeat(3 * 1024 * 1024)}</Types>`,
    );
    zip.file("word/document.xml", "<w:document/>");
    const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    expect(buf.length).toBeLessThan(20_000);
    expect(await detectFileType(buf)).toBeNull();
  });
});
