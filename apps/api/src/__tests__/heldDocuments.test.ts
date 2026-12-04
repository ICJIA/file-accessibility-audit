/**
 * One memory budget for uploads held in memory (2026-12-04).
 *
 * A security review: 28 files of 25 MB from one address took the API from
 * 103 MB to 801 MB, past the 768 MB at which PM2 restarts it. The two upload
 * routes limited how many documents they held, not how large, and not whose.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ANALYSIS, UPLOAD_GUARD } from "#config";
import { holdDocument, _heldBytes, _heldBytesFor, _resetHeld } from "../services/heldDocuments.js";

const MB = 1024 * 1024;
const A = { key: "198.51.100.7" };
const TOKEN = { key: "privileged", uncapped: true };
let n = 0;
const other = () => ({ key: `203.0.113.${n++}` });

beforeEach(() => {
  _resetHeld();
  n = 0;
});

describe("the budget", () => {
  it("one caller can hold three full-size documents and not a fourth", () => {
    const full = ANALYSIS.MAX_FILE_SIZE_MB * MB;
    expect(UPLOAD_GUARD.MAX_HELD_BYTES_PER_CALLER).toBe(3 * full);
    const held = [holdDocument(A, full), holdDocument(A, full), holdDocument(A, full)];
    expect(held.every(Boolean)).toBe(true);
    expect(holdDocument(A, full)).toBeNull();
    expect(holdDocument(A, 1)).toBeNull();
    // Someone else is not affected.
    expect(holdDocument(other(), full)).not.toBeNull();
  });

  it("the review's attack — 28 files of 25 MB from one address — is held to 75 MB", () => {
    let accepted = 0;
    for (let i = 0; i < 28; i++) if (holdDocument(A, 25 * MB)) accepted++;
    expect(accepted).toBe(3);
    expect(_heldBytes()).toBe(75 * MB);
  });

  it("everyone together is bounded too", () => {
    let accepted = 0;
    for (let i = 0; i < 40; i++) if (holdDocument(other(), 25 * MB)) accepted++;
    expect(accepted).toBe(UPLOAD_GUARD.MAX_HELD_BYTES / (25 * MB));
    expect(_heldBytes()).toBeLessThanOrEqual(UPLOAD_GUARD.MAX_HELD_BYTES);
    expect(holdDocument(other(), 1)).toBeNull();
  });

  it("the service token is not limited per caller, but counts toward the total", () => {
    let accepted = 0;
    for (let i = 0; i < 40; i++) if (holdDocument(TOKEN, 25 * MB)) accepted++;
    expect(accepted).toBe(UPLOAD_GUARD.MAX_HELD_BYTES / (25 * MB));
    expect(holdDocument(A, 25 * MB)).toBeNull();
  });

  it("giving a document back frees its bytes, once", () => {
    const release = holdDocument(A, 10 * MB)!;
    expect(_heldBytesFor(A.key)).toBe(10 * MB);
    release();
    release();
    expect(_heldBytes()).toBe(0);
    expect(_heldBytesFor(A.key)).toBe(0);
  });

  it("the numbers fit under the process memory limit", () => {
    const pm2 = readFileSync(join(__dirname, "../../../../ecosystem.config.cjs"), "utf8");
    const limitMb = Number(/API_MAX_MEMORY = "(\d+)M"/.exec(pm2)![1]);
    const ownMb = 250; // the process at rest, as the config comments record
    expect(
      (UPLOAD_GUARD.MAX_HELD_BYTES + UPLOAD_GUARD.MAX_RECEIVING_BYTES) / MB + ownMb,
    ).toBeLessThanOrEqual(limitMb);
  });
});

describe("both upload routes use it, and always give the bytes back", () => {
  const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

  it("/api/analyze holds the document before the audit and releases it in a finally", () => {
    const src = read("routes/analyze.ts");
    expect(src.indexOf("holdDocument(slotCaller(req), file.buffer.length)")).toBeGreaterThan(-1);
    expect(src.indexOf("holdDocument(")).toBeLessThan(src.indexOf("await performAudit("));
    expect(src).toMatch(/\} finally \{\s*releaseHeld\?\.\(\);/);
  });

  it("/api/analyze-job holds it before the job is created and releases it when the job ends", () => {
    const src = read("routes/analyzeJob.ts");
    expect(src.indexOf("holdDocument(caller, file.buffer.length)")).toBeGreaterThan(-1);
    expect(src.indexOf("holdDocument(")).toBeLessThan(src.indexOf("createAnalyzeJob("));
    // …and when no job could be created after all.
    expect(src).toMatch(/if \(!created\) \{\s*releaseHeld\(\);/);
    expect(src).toMatch(/\} finally \{\s*releaseHeld\(\);/);
  });
});

describe("a body the multipart parser refuses is the caller's mistake, not a crash", () => {
  it("answers 400 for the parser's own refusals (it used to be 500, logged in full)", async () => {
    const { statusOf } = await import("../middleware/errorHandler.js");
    // A 60,000-character file name produces the first of these.
    for (const message of [
      "Malformed part header",
      "Unexpected end of form",
      "Multipart: Boundary not found",
    ]) {
      expect(statusOf(new Error(message)), message).toBe(400);
    }
    // Anything else without a status is still a server fault.
    expect(statusOf(new Error("database is locked"))).toBe(500);
    expect(statusOf(new Error("Malformed something else"))).toBe(500);
  });
});
