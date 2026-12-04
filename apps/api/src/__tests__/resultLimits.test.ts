/**
 * Red/blue review 2026-11-30, finding 2: a few-kilobyte document could make
 * the analysis hand a 70–145 MB result to the API process. Real child
 * processes, hostile files built here.
 */
import { describe, expect, it } from "vitest";
import { ANALYSIS } from "#config";
import { buildDocx } from "./helpers/minimalDocx.js";
import { analyzeDocument } from "@file-audit/analyzer";
import { clipLongStrings, resultByteSize, resultTooLarge } from "@file-audit/analyzer/resultLimits";

/** A PDF whose six Info entries all point at one `mb`-megabyte string. */
function infoBombPdf(mb: number): Buffer {
  const big = "A".repeat(mb * 1024 * 1024);
  const objs: string[] = [];
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
  objs[3] =
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << >> >>";
  // One stroked line: a page with nothing painted on it is refused as blank
  // (2026-12-04), and this test is about the size of the report.
  objs[4] = "<< /Length 16 >>\nstream\n0 0 m 9 9 l S\n\nendstream";
  objs[5] = `(${big})`;
  objs[6] =
    "<< /Title 5 0 R /Author 5 0 R /Subject 5 0 R /Keywords 5 0 R /Creator 5 0 R /Producer 5 0 R >>";
  let body = "%PDF-1.5\n";
  const offs: number[] = [];
  for (let i = 1; i < objs.length; i++) {
    offs[i] = body.length;
    body += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = body.length;
  body += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) body += `${String(offs[i]).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

function longestString(value: unknown): number {
  let max = 0;
  const walk = (v: unknown): void => {
    if (typeof v === "string") max = Math.max(max, v.length);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(value);
  return max;
}

describe("a document's own strings cannot inflate its report", () => {
  it("PDF: six Info entries pointing at a 4 MB string give a normal-sized report", async () => {
    const result = await analyzeDocument(infoBombPdf(4), "bomb.pdf");
    const bytes = resultByteSize(result);
    // Before the fix this was about 72 MB.
    expect(bytes).toBeLessThan(400_000);
    expect(longestString(result)).toBeLessThanOrEqual(ANALYSIS.MAX_RESULT_STRING_CHARS);
  }, 60_000);

  it("Word: a 6 MB title in docProps/core.xml gives a normal-sized report", async () => {
    // Built here, from nothing: a test may not depend on a document that is
    // only on one person's machine (the first version of this test borrowed
    // one from controls/, which is not in the repository, and failed in CI).
    const buf = await buildDocx({
      coreXml: `<?xml version="1.0" encoding="UTF-8"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${"T".repeat(6 * 1024 * 1024)}</dc:title><dc:creator>${"C".repeat(6 * 1024 * 1024)}</dc:creator></cp:coreProperties>`,
    });
    // (stored uncompressed, about 12 MB: still inside the 25 MB upload limit)
    expect(buf.length).toBeLessThan(ANALYSIS.MAX_FILE_SIZE_MB * 1024 * 1024);
    const result = await analyzeDocument(buf, "bomb.docx");
    expect(resultByteSize(result)).toBeLessThan(1_000_000);
    expect(longestString(result)).toBeLessThanOrEqual(ANALYSIS.MAX_RESULT_STRING_CHARS);
  }, 60_000);
});

describe("resultLimits", () => {
  it("clips every long string, in place, at any depth — and leaves short ones alone", () => {
    const v = { a: "x".repeat(10), b: ["y".repeat(50), { c: "z".repeat(50), n: 7, t: null }] };
    const out = clipLongStrings(v, 20);
    expect(out).toBe(v);
    expect(v.a).toBe("x".repeat(10));
    expect((v.b[0] as string).length).toBe(20);
    expect((v.b[0] as string).endsWith("…")).toBe(true);
    expect((v.b[1] as { c: string }).c.length).toBe(20);
  });

  it("survives a cycle", () => {
    const a: Record<string, unknown> = { s: "q".repeat(100) };
    a.self = a;
    expect(() => clipLongStrings(a, 10)).not.toThrow();
    expect((a.s as string).length).toBe(10);
  });

  it("many strings under the per-string limit are still caught by the whole-result limit", () => {
    const many = { findings: Array.from({ length: 3000 }, () => "f".repeat(3000)) };
    clipLongStrings(many);
    expect(resultTooLarge(many)).toBe(true);
    expect(resultTooLarge({ ok: true, score: 90 })).toBe(false);
    expect(ANALYSIS.MAX_RESULT_BYTES).toBe(4 * 1024 * 1024);
  });
});
