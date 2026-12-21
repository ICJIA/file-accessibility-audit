/**
 * Red/blue review of 2026-12-21.
 *
 * 1. One address could take all 16 job places of POST /api/analyze-job, the
 *    route the web page uses. Replayed against a running instance: a 138 KB
 *    PDF sent over and over from one address, inside every rate limit, and 9
 *    of 11 other visitors were refused (503) over 45 seconds. The analysis
 *    line behind the job store had been made fair on 2026-12-04; the store
 *    in front of it had not.
 * 2. A document fetched by link was in memory without being counted in the
 *    budget that uploads are counted in (services/heldDocuments.ts).
 * 3. The two hourly audit allowances counted an IPv6 caller by /64, where
 *    every other expensive limit counts the /56 one line is given.
 * 4. A document's type was worked out again at every step, and on every retry
 *    of a job waiting for the line, on the API's own thread.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

const { analyzeDocument, safeFetch, gate } = vi.hoisted(() => ({
  analyzeDocument: vi.fn(),
  safeFetch: vi.fn(),
  gate: { open: () => {}, wait: Promise.resolve() as Promise<void> },
}));

vi.mock("../services/analyzer.js", async (importActual) => ({
  ...(await importActual<typeof import("../services/analyzer.js")>()),
  analyzeDocument,
}));
vi.mock("../services/safeFetch.js", async (importActual) => ({
  ...(await importActual<typeof import("../services/safeFetch.js")>()),
  safeFetch,
}));
vi.mock("../services/veraPdfBuffer.js", () => ({
  runVeraPdfChecksOnBuffer: vi.fn(async () => null),
}));

import { ANALYSIS, ANALYZE_JOB, UPLOAD_GUARD } from "#config";
import JSZip from "jszip";
import { detectFileType } from "../services/analyzer.js";
import { _heldBytes, _resetHeld } from "../services/heldDocuments.js";
import { _resetAnalyzeJobs } from "../services/analyzeJobs.js";
import { _jobsOf, _resetJobShares } from "../services/jobShare.js";

const MB = 1024 * 1024;
const RESULT = { fileType: "pdf", pageCount: 1, overallScore: 90, grade: "A", categories: [] };

let api: Server;
let baseUrl = "";

beforeAll(async () => {
  const { createApp } = await import("../app.js");
  await new Promise<void>((r) => {
    api = createApp({ isDraining: () => false }).listen(0, "127.0.0.1", r);
  });
  baseUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
});
afterAll(async () => {
  api.closeAllConnections();
  await new Promise((r) => api.close(r));
});

beforeEach(() => {
  delete process.env.API_PRIVILEGED_TOKEN;
  _resetHeld();
  _resetAnalyzeJobs();
  _resetJobShares();
  gate.wait = new Promise<void>((r) => (gate.open = r));
  analyzeDocument.mockReset();
  analyzeDocument.mockImplementation(async (_b: Buffer, filename: string) => {
    await gate.wait;
    return { ...RESULT, filename };
  });
  safeFetch.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

const settle = async (done: () => boolean) => {
  for (let i = 0; i < 200 && !done(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(done()).toBe(true);
};

async function upload(ip: string, token?: string): Promise<Response> {
  const body = new FormData();
  body.append("file", new Blob(["%PDF-1.4\n%%EOF\n"], { type: "application/pdf" }), "a.pdf");
  return fetch(`${baseUrl}/api/analyze-job`, {
    method: "POST",
    headers: { "x-forwarded-for": ip, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body,
  });
}

describe("one caller cannot take every job place", () => {
  const SHARE = ANALYZE_JOB.MAX_UNFINISHED_JOBS_PER_CALLER;

  it("the share is what one caller can have in the analysis line, and under half the places", () => {
    expect(SHARE).toBe(ANALYSIS.MAX_RUNNING_PER_CALLER + ANALYSIS.MAX_QUEUED_PER_CALLER);
    expect(SHARE * 2).toBeLessThan(ANALYZE_JOB.MAX_UNFINISHED_JOBS);
  });

  it("the replayed attack: the 8th job from one address waits its turn; the next visitor is served", async () => {
    const mine: number[] = [];
    for (let i = 0; i < 16; i++) mine.push((await upload("198.51.100.7")).status);
    expect(mine.filter((s) => s === 202)).toHaveLength(SHARE);
    expect(mine.filter((s) => s === 429)).toHaveLength(16 - SHARE);
    expect((await upload("203.0.113.9")).status).toBe(202);
    gate.open();
    await settle(() => _jobsOf("198.51.100.7") === 0);
  });

  it("the refusal says when to come back and is not mistaken for a fault", async () => {
    for (let i = 0; i < SHARE; i++) await upload("198.51.100.8");
    const refused = await upload("198.51.100.8");
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    const body = (await refused.json()) as { code: string; error: string; details: string };
    expect(body.code).toBe("RATE_LIMITED");
    expect(body.details).toMatch(/still being checked/);
    gate.open();
    await settle(() => _jobsOf("198.51.100.8") === 0);
    expect((await upload("198.51.100.8")).status).toBe(202);
  });

  it("an IPv6 line is one caller across its /56", async () => {
    for (let i = 0; i < SHARE; i++) {
      expect((await upload(`2001:db8:1:${(0x200 + i).toString(16)}::1`)).status).toBe(202);
    }
    expect((await upload("2001:db8:1:2ff::1")).status).toBe(429);
    gate.open();
  });

  it("a place is given back when the audit fails, and when no file came", async () => {
    analyzeDocument.mockRejectedValue(new Error("no"));
    expect((await upload("198.51.100.9")).status).toBe(202);
    await settle(() => _jobsOf("198.51.100.9") === 0);
    const empty = await fetch(`${baseUrl}/api/analyze-job`, {
      method: "POST",
      headers: { "x-forwarded-for": "198.51.100.9" },
      body: new FormData(),
    });
    expect(empty.status).toBe(400);
    await settle(() => _jobsOf("198.51.100.9") === 0);
  });

  it("the service token has no share of its own", async () => {
    process.env.API_PRIVILEGED_TOKEN = "red-blue-20261221-token";
    for (let i = 0; i < SHARE + 2; i++) {
      expect((await upload("198.51.100.10", "red-blue-20261221-token")).status).toBe(202);
    }
    gate.open();
  });
});

describe.each(["/api/analyze-url", "/api/audit-url"])(
  "%s counts the document it fetches",
  (path) => {
    const ask = (ip: string) =>
      fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ url: `https://icjia.illinois.gov/files/${ip}.pdf` }),
      });
    const fetched = (bytes: number) => ({
      ok: true,
      status: 200,
      finalUrl: "https://icjia.illinois.gov/files/a.pdf",
      buffer: Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(bytes)]),
    });

    it("one address cannot have ten 25 MB fetches under way at once", async () => {
      let open = () => {};
      const net = new Promise<void>((r) => (open = r));
      let running = 0;
      let most = 0;
      safeFetch.mockImplementation(async () => {
        most = Math.max(most, ++running);
        await net;
        running--;
        return fetched(10);
      });
      const asked = Array.from({ length: 10 }, () => ask("198.51.100.20"));
      const allowed = UPLOAD_GUARD.MAX_HELD_BYTES_PER_CALLER / (ANALYSIS.MAX_FILE_SIZE_MB * MB);
      await settle(() => running === allowed);
      await new Promise((r) => setTimeout(r, 50));
      open();
      gate.open();
      const statuses = (await Promise.all(asked)).map((r) => r.status);
      expect(most).toBe(allowed);
      expect(statuses.filter((s) => s === 200)).toHaveLength(allowed);
      expect(statuses.filter((s) => s === 503)).toHaveLength(10 - allowed);
      expect(_heldBytes()).toBe(0);
    });

    it("holds the real size while it is analysed, and gives it back", async () => {
      safeFetch.mockResolvedValue(fetched(2 * MB));
      const asked = ask("198.51.100.21");
      await settle(() => analyzeDocument.mock.calls.length > 0);
      expect(_heldBytes()).toBe(2 * MB + 9);
      gate.open();
      expect((await asked).status).toBe(200);
      expect(_heldBytes()).toBe(0);
    });

    it("gives it back when the fetch fails or the file is not a document", async () => {
      safeFetch.mockResolvedValueOnce({ ...fetched(1), ok: false, status: 404 });
      expect((await ask("198.51.100.22")).status).toBe(502);
      safeFetch.mockResolvedValueOnce({ ...fetched(1), buffer: Buffer.from("<html>") });
      expect((await ask("198.51.100.22")).status).toBe(422);
      safeFetch.mockRejectedValueOnce(new Error("boom"));
      expect((await ask("198.51.100.22")).status).toBe(500);
      expect(_heldBytes()).toBe(0);
    });
  },
);

describe("the hourly audit allowances count an IPv6 line once", () => {
  it("two /64s of one /56 draw on one allowance; two /56s do not", async () => {
    const left = async (ip: string) =>
      Number(
        (
          await fetch(`${baseUrl}/api/analyze-url`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-forwarded-for": ip },
            body: "{}",
          })
        ).headers.get("ratelimit-remaining"),
      );
    const first = await left("2001:db8:77:100::1");
    expect(await left("2001:db8:77:1ff::1")).toBe(first - 1);
    expect(await left("2001:db8:77:200::1")).toBe(first);
  });
});

describe("a document's type is worked out once", () => {
  it("asking again about the same upload does not open the package again", async () => {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", "wordprocessingml.document");
    zip.file("word/document.xml", "<x/>");
    const buffer = await zip.generateAsync({ type: "nodebuffer" });
    const opened = vi.spyOn(JSZip, "loadAsync");
    expect(await Promise.all([detectFileType(buffer), detectFileType(buffer)])).toEqual([
      "docx",
      "docx",
    ]);
    expect(await detectFileType(buffer)).toBe("docx");
    expect(opened).toHaveBeenCalledTimes(1);
    // A copy is another document.
    expect(await detectFileType(Buffer.from(buffer))).toBe("docx");
    expect(opened).toHaveBeenCalledTimes(2);
    opened.mockRestore();
  });
});

describe("a file with no bytes", () => {
  it("is called empty, not a renamed file of another type", async () => {
    const { mapAnalyzeError } = await import("../services/analyzeCore.js");
    const { status, body } = mapAnalyzeError(
      { code: "UNSUPPORTED_FILE_TYPE" },
      { buffer: Buffer.alloc(0), originalname: "a.pdf" },
      false,
      { record: false },
    );
    expect(status).toBe(422);
    expect(body.code).toBe("FILE_EMPTY");
    expect(body.error).toBe("This file is empty.");
  });
});
