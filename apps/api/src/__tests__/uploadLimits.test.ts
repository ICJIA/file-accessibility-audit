/**
 * The upload limits, exercised through the REAL multer instance on the real
 * routes: a file one byte over the published maximum is refused with 413,
 * and a request carrying two files is refused with 400.
 *
 * Why this file exists. A reviewer multiplied `uploadLimits.fileSize` by ten
 * and changed `files: 1` to `files: 5`, and the whole API suite passed each
 * time. errorHandler.test.ts proves what the handler does WHEN multer reports
 * LIMIT_FILE_SIZE; nothing proved that multer is configured to report it at
 * the size the site publishes.
 *
 * The app is the one production runs (app.ts) behind a real listener. No
 * part of the upload path is mocked.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { ANALYSIS } from "#config";

let server: Server;
let baseUrl = "";

beforeAll(async () => {
  const { createApp } = await import("../app.js");
  await new Promise<void>((r) => {
    server = createApp({ isDraining: () => false }).listen(0, "127.0.0.1", r);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

/** The number the site publishes, written out: a change must be deliberate. */
const PUBLISHED_MAX_MB = 25;
const LIMIT_BYTES = PUBLISHED_MAX_MB * 1024 * 1024;

function oneFile(bytes: number, name = "big.pdf"): FormData {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), name);
  return form;
}

const post = async (path: string, body: FormData) => {
  const res = await fetch(`${baseUrl}${path}`, { method: "POST", body });
  return { status: res.status, json: (await res.json().catch(() => null)) as any };
};

describe("upload size limit — the real multer instance", () => {
  it("the configured maximum is the published 25 MB", () => {
    expect(ANALYSIS.MAX_FILE_SIZE_MB).toBe(PUBLISHED_MAX_MB);
  });

  it.each(["/api/analyze", "/api/analyze-job"])(
    "%s refuses a file one byte over 25 MB with 413 FILE_TOO_LARGE",
    async (path) => {
      const r = await post(path, oneFile(LIMIT_BYTES + 1));
      expect(r.status).toBe(413);
      expect(r.json.code).toBe("FILE_TOO_LARGE");
      expect(r.json.error).toBe("This file is too large. The maximum upload size is 25 MB.");
    },
  );

  it("a file of exactly 25 MB is NOT refused for its size (it is read, and refused for what it is)", async () => {
    // 25 MB of zero bytes is not a document, so the answer is the content
    // check's 400 — which proves the size limit let it through to that check.
    const r = await post("/api/analyze", oneFile(LIMIT_BYTES));
    expect(r.status).toBe(400);
    expect(r.json.code).toBe("UNSUPPORTED_TYPE");
  });
});

describe("one file per request — the real multer instance", () => {
  const twoFiles = (secondField: string) => {
    const form = new FormData();
    const pdf = () => new Blob([new Uint8Array(64)], { type: "application/pdf" });
    form.append("file", pdf(), "first.pdf");
    form.append(secondField, pdf(), "second.pdf");
    return form;
  };

  it.each(["/api/analyze", "/api/analyze-job"])(
    "%s refuses two files in one request with 400 and multer's file-count refusal",
    async (path) => {
      const r = await post(path, twoFiles("file"));
      expect(r.status).toBe(400);
      expect(r.json.code).toBe("INVALID_REQUEST");
      // "Too many files" is LIMIT_FILE_COUNT — the `files: 1` limit, which
      // stops the second part before any of it is buffered. With that limit
      // loosened the request is still refused, but later and by a different
      // rule ("Unexpected field"), after the extra part was accepted.
      expect(r.json.error).toBe("Too many files");
    },
  );

  it("a second file under ANOTHER field name is refused by the same limit", async () => {
    const r = await post("/api/analyze", twoFiles("other"));
    expect(r.status).toBe(400);
    expect(r.json.error).toBe("Too many files");
  });

  it("one file alone is not refused by the count limit", async () => {
    const r = await post("/api/analyze", oneFile(64, "one.pdf"));
    // 64 zero bytes are not a PDF: the content check answers, not multer.
    expect(r.status).toBe(400);
    expect(r.json.code).toBe("UNSUPPORTED_TYPE");
    expect(r.json.error).not.toBe("Too many files");
  });
});
