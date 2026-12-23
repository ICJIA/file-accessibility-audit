/**
 * qpdf that reports success and says nothing (2026-12-23). Ubuntu 26.04's
 * AppArmor profile for qpdf did this inside the isolation, and the document
 * was graded on what was left: 100/A for a file nobody had looked into.
 */
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const box = mkdtempSync(path.join(tmpdir(), "qpdf-silent-"));

async function withQpdf(script: string) {
  const bin = path.join(box, `qpdf-${Math.random().toString(36).slice(2)}`);
  writeFileSync(bin, `#!/bin/sh\n${script}\n`);
  chmodSync(bin, 0o755);
  vi.stubEnv("QPDF_PATH", bin);
  vi.resetModules();
  return import("@file-audit/analyzer/qpdfService");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("a qpdf that cannot be heard", () => {
  it("is an error, not a document without structure", async () => {
    const { analyzeWithQpdfAsync } = await withQpdf("exit 0");
    await expect(analyzeWithQpdfAsync(Buffer.from("%PDF-1.7"))).rejects.toThrow(
      "qpdf finished without any output",
    );
  });

  it("is told apart from a qpdf that could not read the file", async () => {
    const { analyzeWithQpdfAsync } = await withQpdf("echo damaged >&2; exit 2");
    const result = await analyzeWithQpdfAsync(Buffer.from("%PDF-1.7"));
    expect(result.error).toBe("QPDF parsing failed");
    rmSync(box, { recursive: true, force: true });
  });
});
