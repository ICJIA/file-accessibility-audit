/**
 * The rule the two corpus gates share for documents they could not read
 * (scripts/lib/corpus.ts): a document that throws must be one a person has
 * recorded as unreadable, and a recorded one must still be unreadable.
 *
 * `pnpm legal-basis` and `pnpm best-practice-basis` each used to skip a
 * throwing document with `catch { continue }`. The gates themselves take
 * minutes and need the corpus; the decision they now make is a pure function
 * and is tested here. (The whole gates were sabotage-tested by hand as well:
 * with DOCX_ENABLED=false every Word control throws, the old legal-basis
 * stayed green and both new gates turn red. See the commit message.)
 */
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  corpusFiles,
  describeError,
  judgeUnreadable,
  readUnreadableLedger,
  UNREADABLE_LEDGER,
} from "../../../../scripts/lib/corpus.ts";

const accepted = [{ file: "not-a-document.pptx", reason: "a web page with a .pptx name" }];

describe("judgeUnreadable", () => {
  it("nothing threw and nothing is recorded: the gate may pass", () => {
    const v = judgeUnreadable([], new Set(["a.pdf", "b.docx"]), []);
    expect(v).toEqual({ unexpected: [], expected: [], nowReadable: [], ok: true });
  });

  it("ONE document that throws and is not recorded fails the gate, and is named", () => {
    const v = judgeUnreadable(
      [{ file: "report.docx", error: "DOCX_PARSE_FAILED: bad zip" }],
      new Set(["a.pdf"]),
      accepted,
    );
    expect(v.ok).toBe(false);
    expect(v.unexpected).toEqual([{ file: "report.docx", error: "DOCX_PARSE_FAILED: bad zip" }]);
  });

  it("an engine that throws on most of the corpus fails the gate however many documents still analyse", () => {
    const failures = Array.from({ length: 150 }, (_, i) => ({ file: `w${i}.docx`, error: "boom" }));
    const analysed = new Set(Array.from({ length: 227 }, (_, i) => `p${i}.pdf`));
    const v = judgeUnreadable(failures, analysed, accepted);
    expect(v.ok).toBe(false);
    expect(v.unexpected).toHaveLength(150);
  });

  it("a recorded document that throws is expected, and passes", () => {
    const v = judgeUnreadable(
      [{ file: "not-a-document.pptx", error: "UNSUPPORTED_FILE_TYPE" }],
      new Set(["a.pdf"]),
      accepted,
    );
    expect(v.ok).toBe(true);
    expect(v.expected).toHaveLength(1);
    expect(v.unexpected).toEqual([]);
  });

  it("a recorded document that is not in this checkout is ignored (CI has fewer files)", () => {
    expect(judgeUnreadable([], new Set(["a.pdf"]), accepted).ok).toBe(true);
  });

  it("a recorded document that ANALYSES fails the gate: the record must stay exact", () => {
    const v = judgeUnreadable([], new Set(["a.pdf", "not-a-document.pptx"]), accepted);
    expect(v.ok).toBe(false);
    expect(v.nowReadable).toEqual(["not-a-document.pptx"]);
  });

  it("being recorded excuses that one name only", () => {
    const v = judgeUnreadable(
      [
        { file: "not-a-document.pptx", error: "x" },
        { file: "Not-A-Document.pptx", error: "x" },
        { file: "other.pptx", error: "x" },
      ],
      new Set(),
      accepted,
    );
    expect(v.unexpected.map((u) => u.file)).toEqual(["Not-A-Document.pptx", "other.pptx"]);
    expect(v.ok).toBe(false);
  });
});

describe("describeError", () => {
  it("leads with the engine's code when there is one, on one line, bounded", () => {
    expect(
      describeError(Object.assign(new Error("bad\n  zip"), { code: "DOCX_PARSE_FAILED" })),
    ).toBe("DOCX_PARSE_FAILED: bad zip");
    expect(describeError(new Error("plain"))).toBe("plain");
    expect(describeError("a string")).toBe("a string");
    expect(describeError(undefined)).toBe("undefined");
    expect(describeError(new Error("x".repeat(500))).length).toBe(200);
  });
});

describe("corpusFiles", () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it("documents in the root and one folder down, sorted; no dotfiles, no other types", () => {
    dir = mkdtempSync(join(tmpdir(), "corpus-files-"));
    mkdirSync(join(dir, "doit"));
    mkdirSync(join(dir, "doit", "deeper"));
    for (const f of [
      "b.pdf",
      "a.DOCX",
      "notes.txt",
      "._b.pdf",
      ".DS_Store",
      "doit/c.xlsx",
      "doit/._c.xlsx",
      "doit/readme.md",
      "doit/deeper/d.pptx",
    ]) {
      writeFileSync(join(dir, f), "x");
    }
    expect(corpusFiles([dir]).map((p) => p.slice(dir!.length + 1))).toEqual([
      "a.DOCX",
      "b.pdf",
      "doit/c.xlsx",
    ]);
  });

  it("a root that does not exist is an empty corpus, not a crash (the document floor catches it)", () => {
    expect(corpusFiles([join(tmpdir(), "no-such-corpus-root-xyz")])).toEqual([]);
  });
});

describe("the recorded list itself (scripts/basis-unreadable.json)", () => {
  it("every entry names a document and says why it is meant to be unreadable", () => {
    const entries = readUnreadableLedger();
    expect(entries.length).toBeGreaterThan(0);
    for (const e of entries) {
      expect(e.file, JSON.stringify(e)).toMatch(/\.(pdf|docx|pptx|xlsx)$/i);
      expect(e.reason.trim().length, e.file).toBeGreaterThan(30);
    }
    expect(new Set(entries.map((e) => e.file)).size).toBe(entries.length);
  });

  it("is a short list: an allowance, not a place to park failures", () => {
    // Raising this number is a decision: say why in the commit that does it.
    // 3 -> 6 on 2026-12-04: five TRAPS whose designed truth is a refusal were
    // added (a PDF with no pages, blank pages, a deck with no slides, an
    // empty workbook, an empty Word body — refused as empty, not graded),
    // beside the one real not-a-document. Each is generated by the trap
    // batteries, which assert the refusal itself; none is a parked failure.
    // 6 -> 9 on 2027-01-01: three more such traps (376, 381, 383), each a file
    // that can only be read in part, which is refused instead of graded 100/A.
    expect(readUnreadableLedger().length).toBeLessThanOrEqual(9);
  });

  it("a missing file reads as no allowance at all", () => {
    expect(readUnreadableLedger(`${UNREADABLE_LEDGER}.does-not-exist`)).toEqual([]);
  });
});
