/**
 * "Page 140 of 200" while a long PDF is read (2026-12-03).
 *
 * A long report showed one unchanging step line for a minute or more, which
 * reads as a hang. pdf.js now says which page it is on, in each of its two
 * passes; the worker passes that to the API (at most every 250 ms), the job
 * keeps the latest numbers, and the page shows them. Numbers only: nothing
 * from the document travels this way.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { analyzeWithPdfjs } from "@file-audit/analyzer/pdfjsService";
import { runPdfInWorker } from "@file-audit/analyzer/pdfRunner";
import { PROGRESS_EVERY_MS } from "@file-audit/analyzer/pdfWorker";
import {
  _resetAnalyzeJobs,
  createAnalyzeJob,
  finishJob,
  markPages,
  pollAnalyzeJob,
} from "../services/analyzeJobs.js";
import { repeatedPagePdf } from "./helpers/hostilePdf.js";

const THREE_PAGES = repeatedPagePdf(3);

describe("pdf.js reports each page, in both passes", () => {
  it("calls onPage for every page of the text pass, then of the painting pass", async () => {
    const seen: Array<[number, number, number]> = [];
    await analyzeWithPdfjs(THREE_PAGES, {
      onPage: (pass, page, of) => seen.push([pass, page, of]),
    });
    expect(seen).toEqual([
      [1, 1, 3],
      [1, 2, 3],
      [1, 3, 3],
      [2, 1, 3],
      [2, 2, 3],
      [2, 3, 3],
    ]);
  });

  it("a callback that throws does not stop the reading", async () => {
    const r = await analyzeWithPdfjs(THREE_PAGES, {
      onPage: () => {
        throw new Error("a broken listener");
      },
    });
    expect(r.error ?? null).toBeNull();
  });
});

describe("the worker passes the pages to the API process", () => {
  it("the first page of each pass always arrives; the rest at most every 250 ms", async () => {
    expect(PROGRESS_EVERY_MS).toBe(250);
    const seen: Array<[number, number, number]> = [];
    const result = await runPdfInWorker(THREE_PAGES, undefined, undefined, (pass, page, of) =>
      seen.push([pass, page, of]),
    );
    expect(result.ok).toBe(true);
    expect(seen).toContainEqual([1, 1, 3]);
    expect(seen).toContainEqual([2, 1, 3]);
    for (const [, page, of] of seen) {
      expect(page).toBeGreaterThanOrEqual(1);
      expect(page).toBeLessThanOrEqual(of);
    }
  });
});

describe("the job keeps the latest numbers until it finishes", () => {
  beforeEach(() => _resetAnalyzeJobs());

  it("polls show the page, and nothing once the job is done", () => {
    const { id, token } = createAnalyzeJob(true)!;
    expect(pollAnalyzeJob(id, token)!.pages).toBeUndefined();
    markPages(id, 1, 140, 200);
    expect(pollAnalyzeJob(id, token)!.pages).toEqual({ pass: 1, page: 140, of: 200 });
    markPages(id, 2, 3, 200);
    expect(pollAnalyzeJob(id, token)!.pages).toEqual({ pass: 2, page: 3, of: 200 });
    finishJob(id, { error: { status: 500, body: { error: "x" } } as never });
    markPages(id, 2, 4, 200); // late news from a finished job changes nothing
    expect(pollAnalyzeJob(id, token)!.pages).toEqual({ pass: 2, page: 3, of: 200 });
  });
});
