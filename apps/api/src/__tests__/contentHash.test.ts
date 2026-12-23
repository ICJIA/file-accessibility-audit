/**
 * Every audit names the exact file it is about (2026-12-23). The report prints
 * this value so that a file and its downloaded report can be matched; a wrong
 * one would call an honest pair a mismatch.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeDocument } from "../services/analyzer.js";
import { sealReport, verifyReportSeal } from "../services/reportSeal.js";
import { buildDocx } from "./helpers/minimalDocx.js";

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const pdf = readFileSync(resolve(__dirname, "fixtures/accessible.pdf"));

describe("the audit result's contentHash", () => {
  it("is the file's SHA-256, for a PDF and for an Office file", async () => {
    const docx = await buildDocx();
    for (const [file, name] of [
      [pdf, "a.pdf"],
      [docx, "a.docx"],
    ] as const) {
      expect((await analyzeDocument(file, name)).contentHash).toBe(sha(file));
    }
  }, 60_000);

  it("follows the bytes, not the name", async () => {
    const changed = Buffer.concat([pdf, Buffer.from("\n")]);
    const [first, renamed, edited] = [
      await analyzeDocument(pdf, "a.pdf"),
      await analyzeDocument(pdf, "b.pdf"),
      await analyzeDocument(changed, "a.pdf"),
    ];
    expect(renamed.contentHash).toBe(first.contentHash);
    expect(edited.contentHash).not.toBe(first.contentHash);
  }, 60_000);

  it("is covered by the server's seal", async () => {
    const sealed = sealReport(await analyzeDocument(pdf, "a.pdf"));
    expect(verifyReportSeal(sealed)).toBe(true);
    expect(verifyReportSeal({ ...sealed, contentHash: "0".repeat(64) })).toBe(false);
  }, 60_000);
});
