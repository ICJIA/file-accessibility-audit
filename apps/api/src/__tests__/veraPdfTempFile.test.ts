/**
 * The copy of an upload that veraPDF reads from disk: who can open it, what
 * is in it, and that it is gone afterwards.
 *
 * parserHardening.test.ts checks this by reading veraPdfBuffer.ts and
 * matching `mode: 0o600` in its text. This file checks the file itself: the
 * real veraPdfBuffer and the real file system, with only the veraPDF program
 * stood in for — and the stand-in looks at the temp file at the moment the
 * real program would be reading it.
 */
import { describe, it, expect, vi, afterAll, beforeEach } from "vitest";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";

const { seen, root } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  // TMP_DIR must exist before the service is imported: it makes its own
  // owner-only folder INSIDE it.
  const root = mkdtempSync(join(tmpdir(), "verapdf-temp-file-test-"));
  process.env.TMP_DIR = root;
  return {
    root,
    seen: [] as Array<{ path: string; mode: number; dirMode: number; bytes: Buffer }>,
  };
});

// veraPDF must look installed: any file that exists will do for the path.
vi.mock("#config", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, any>;
  return {
    ...actual,
    REMEDIATION: { ...actual.REMEDIATION, VERAPDF_PATH: process.execPath },
  };
});

// The program itself. It is handed the temp path as an argument; it looks at
// the file exactly as the JVM would find it, then answers with nothing useful.
vi.mock("../services/execGroup.js", () => ({
  execFileKillingGroup: async (_bin: string, args: string[]) => {
    const fs = await vi.importActual<typeof import("node:fs")>("node:fs");
    const path = args.find((a) => a.endsWith(".pdf") && a.startsWith(root));
    if (path) {
      seen.push({
        path,
        mode: fs.statSync(path).mode & 0o777,
        dirMode: fs.statSync(dirname(path)).mode & 0o777,
        bytes: fs.readFileSync(path),
      });
    }
    return { stdout: "{}", stderr: "" };
  },
}));

import { runVeraPdfOnBuffer } from "../services/veraPdfBuffer.js";

afterAll(() => rmSync(root, { recursive: true, force: true }));
beforeEach(() => {
  seen.length = 0;
});

const PDF = Buffer.from("%PDF-1.7\n% the upload, byte for byte\n%%EOF\n");

describe("the temp copy veraPDF reads", () => {
  it("exists while veraPDF runs, holds exactly the upload, and only its owner can open it", async () => {
    await runVeraPdfOnBuffer(PDF);
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) {
      expect(s.mode.toString(8), "file mode").toBe("600");
      expect(s.dirMode.toString(8), "folder mode").toBe("700");
      expect(s.bytes.equals(PDF)).toBe(true);
      expect(s.path.startsWith(root)).toBe(true);
    }
  });

  it("is deleted when the check finishes, whatever veraPDF answered", async () => {
    await runVeraPdfOnBuffer(PDF);
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) expect(existsSync(s.path), s.path).toBe(false);
    // Nothing else was left beside it either.
    const folder = dirname(seen[0]!.path);
    expect(readdirSync(folder).filter((f) => f.endsWith(".pdf"))).toEqual([]);
  });

  it("each check gets a file of its own, with a name that cannot be guessed from the upload", async () => {
    await Promise.all([runVeraPdfOnBuffer(PDF), runVeraPdfOnBuffer(PDF)]);
    const names = new Set(seen.map((s) => s.path));
    expect(names.size).toBeGreaterThanOrEqual(2);
    for (const name of names) {
      expect(name).toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/);
    }
  });
});
