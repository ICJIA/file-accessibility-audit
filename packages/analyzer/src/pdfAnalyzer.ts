import type { PdfMetadata, PdfjsProgress } from "./pdfjsService.js";
import type { ScoringResult } from "./scorer.js";
import { runPdfInWorker } from "./pdfRunner.js";
import type { DocxMetadata } from "./docxService.js";
import type { PptxMetadata } from "./pptxService.js";
import type { XlsxMetadata } from "./xlsxService.js";
import type { PdfUaVerdict } from "@file-audit/shared";
import { ANALYSIS } from "#config";

// ---------------------------------------------------------------------------
// The analysis line: MAX_CONCURRENT_ANALYSES running, MAX_QUEUED_ANALYSES
// waiting, shared by every format.
//
// It was first-in-first-out with no idea who was asking (until 2026-12-04).
// A review showed what that allowed from ONE address, inside every rate
// limit: a 41 KB PDF that takes a slot for 60–100 seconds, sent a few at a
// time, held both slots and the front of the line, and everyone else's
// upload waited a minute and was told the server was busy.
//
// The line now knows the caller (a key the API derives from the address; see
// services/clientKey.ts — in memory only, never logged):
//
//   - a caller RUNS at most MAX_RUNNING_PER_CALLER analyses at once (one), so
//     one caller can never hold every slot. A slot can stand empty while that
//     caller's next document waits: that is the point. (A first version let a
//     caller take the second slot while nobody else was waiting. Replaying the
//     attack showed why not: the first two documents took both slots for two
//     minutes before anyone else arrived, and the first visitor after that
//     waited 60 seconds and was refused.)
//   - a caller may WAIT with at most MAX_QUEUED_PER_CALLER documents, so one
//     caller cannot fill the line;
//   - the next free slot goes to the waiting caller that has used the least
//     analysis time in the last CALLER_USAGE_WINDOW_MS, then to the one that
//     has waited longest — not simply to whoever is first.
//
// A call with no caller (the command-line tool, the repair worker) and a
// caller marked `uncapped` (the service token) are not limited, but take
// their turn in the same order.
// ---------------------------------------------------------------------------
const SEMAPHORE_TIMEOUT_MS = 60_000; // 60 seconds max wait

/** Who is asking for an analysis slot. */
export interface SlotCaller {
  /** Stable per-caller key. In memory only. */
  key: string;
  /** No per-caller limits (the service token). Still takes its turn. */
  uncapped?: boolean;
}

interface Waiter {
  caller: SlotCaller | undefined;
  since: number;
  resolve: () => void;
  reject: (err: Error) => void;
}

let activeAnalyses = 0;
const waitQueue: Waiter[] = [];
const runningBy = new Map<string, number>();
const usedBy = new Map<string, Array<{ at: number; ms: number }>>();

function busyError(message: string): Error {
  return Object.assign(new Error(message), { status: 503 });
}

function usedMs(key: string, now: number): number {
  const list = usedBy.get(key);
  if (!list) return 0;
  const from = now - ANALYSIS.CALLER_USAGE_WINDOW_MS;
  while (list.length && list[0]!.at < from) list.shift();
  if (!list.length) {
    usedBy.delete(key);
    return 0;
  }
  return list.reduce((sum, e) => sum + e.ms, 0);
}

/**
 * The record of who used how much is trimmed when it is read, and a caller
 * that never comes back is never read again. So every so often, and at once
 * if the record has grown large, callers with nothing inside the window are
 * dropped. Without this, many one-off callers would grow it without limit.
 */
const USAGE_SWEEP_EVERY_MS = 60_000;
const USAGE_SWEEP_AT_KEYS = 2_000;
let lastUsageSweep = 0;
function forgetIdleCallers(now: number): void {
  if (now - lastUsageSweep < USAGE_SWEEP_EVERY_MS && usedBy.size < USAGE_SWEEP_AT_KEYS) return;
  lastUsageSweep = now;
  for (const key of [...usedBy.keys()]) usedMs(key, now);
}

/** How many slots this caller may hold at once. */
function slotsAllowed(caller: SlotCaller | undefined): number {
  if (!caller || caller.uncapped) return ANALYSIS.MAX_CONCURRENT_ANALYSES;
  return ANALYSIS.MAX_RUNNING_PER_CALLER;
}

function mayStart(caller: SlotCaller | undefined): boolean {
  if (activeAnalyses >= ANALYSIS.MAX_CONCURRENT_ANALYSES) return false;
  if (!caller) return true;
  return (runningBy.get(caller.key) ?? 0) < slotsAllowed(caller);
}

function start(caller: SlotCaller | undefined): void {
  activeAnalyses++;
  if (caller) runningBy.set(caller.key, (runningBy.get(caller.key) ?? 0) + 1);
}

/** Give free slots to the waiters whose turn it is. */
function pump(): void {
  for (;;) {
    if (activeAnalyses >= ANALYSIS.MAX_CONCURRENT_ANALYSES || waitQueue.length === 0) return;
    const now = Date.now();
    let best: Waiter | null = null;
    let bestRank: [number, number, number] | null = null;
    for (const w of waitQueue) {
      if (!mayStart(w.caller)) continue;
      const rank: [number, number, number] = [
        w.caller ? (runningBy.get(w.caller.key) ?? 0) : 0,
        w.caller ? usedMs(w.caller.key, now) : 0,
        w.since,
      ];
      if (
        !bestRank ||
        rank[0] < bestRank[0] ||
        (rank[0] === bestRank[0] &&
          (rank[1] < bestRank[1] || (rank[1] === bestRank[1] && rank[2] < bestRank[2])))
      ) {
        best = w;
        bestRank = rank;
      }
    }
    if (!best) return;
    waitQueue.splice(waitQueue.indexOf(best), 1);
    start(best.caller);
    best.resolve();
  }
}

// Exported so the DOCX pipeline (services/analyzer.ts) shares the SAME
// concurrency budget as PDF — total in-flight analyses across both formats are
// bounded by ANALYSIS.MAX_CONCURRENT_ANALYSES, protecting the process memory.
export async function acquireSemaphore(caller?: SlotCaller): Promise<void> {
  const now = Date.now();
  if (waitQueue.length === 0 && mayStart(caller)) {
    start(caller);
    return;
  }
  // The line itself is bounded (2026-11-12). Every waiter already holds its
  // upload in memory, so an unbounded line was an unbounded memory commitment;
  // refusing at once is also kinder than a 60-second wait that ends in the
  // same 503.
  if (waitQueue.length >= ANALYSIS.MAX_QUEUED_ANALYSES) {
    throw busyError("Server busy — too many analyses queued. Please try again shortly.");
  }
  if (
    caller &&
    !caller.uncapped &&
    waitQueue.filter((w) => w.caller?.key === caller.key).length >= ANALYSIS.MAX_QUEUED_PER_CALLER
  ) {
    throw busyError(
      "Several of your documents are already waiting to be checked. This one will be accepted when one of them finishes.",
    );
  }
  return new Promise((resolve, reject) => {
    const entry: Waiter = { caller, since: now, resolve, reject };
    const timer = setTimeout(() => {
      const idx = waitQueue.indexOf(entry);
      if (idx >= 0) waitQueue.splice(idx, 1);
      reject(busyError("Server busy — too many analyses queued. Please try again shortly."));
      // Whoever this caller was holding back may be able to start now.
      pump();
    }, SEMAPHORE_TIMEOUT_MS);
    entry.resolve = () => {
      clearTimeout(timer);
      resolve();
    };
    waitQueue.push(entry);
    // A slot may be free for this waiter although an earlier one must wait.
    pump();
  });
}

/**
 * Give a slot back. `usedMs` is how long the analysis held it; it counts
 * toward that caller's recent analysis time.
 */
export function releaseSemaphore(caller?: SlotCaller, usedForMs = 0): void {
  activeAnalyses = Math.max(0, activeAnalyses - 1);
  if (caller) {
    const n = (runningBy.get(caller.key) ?? 0) - 1;
    if (n > 0) runningBy.set(caller.key, n);
    else runningBy.delete(caller.key);
    if (usedForMs > 0 && !caller.uncapped) {
      const now = Date.now();
      usedMs(caller.key, now); // drops this caller's entries older than the window
      const list = usedBy.get(caller.key) ?? [];
      list.push({ at: now, ms: usedForMs });
      usedBy.set(caller.key, list);
      forgetIdleCallers(now);
    }
  }
  pump();
}

/** Run `fn` holding one analysis slot, and charge its time to the caller. */
export async function withAnalysisSlot<T>(
  caller: SlotCaller | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  await acquireSemaphore(caller);
  const t0 = Date.now();
  try {
    return await fn();
  } finally {
    releaseSemaphore(caller, Date.now() - t0);
  }
}

/** Test hooks. */
export function _slotState(): { active: number; waiting: number } {
  return { active: activeAnalyses, waiting: waitQueue.length };
}
export function _usageKeys(): number {
  return usedBy.size;
}
export function _resetSlots(): void {
  lastUsageSweep = 0;
  activeAnalyses = 0;
  waitQueue.length = 0;
  runningBy.clear();
  usedBy.clear();
}

export interface AnalysisResult extends ScoringResult {
  filename: string;
  pageCount: number;
  fileType: "pdf" | "docx" | "pptx" | "xlsx";
  /** SHA-256 of the file's bytes, in hex (v1.205.0): which exact file this
   *  result is about. Set by analyzeDocument for every format. */
  contentHash?: string;
  /** PDF metadata — present only for PDF results. */
  pdfMetadata?: PdfMetadata;
  /** Word metadata — present only for DOCX results. */
  docxMetadata?: DocxMetadata;
  /** PowerPoint metadata — present only for PPTX results. */
  pptxMetadata?: PptxMetadata;
  /** Excel metadata — present only for XLSX results. */
  xlsxMetadata?: XlsxMetadata;
  /** PDF/UA-1 machine-check verdict (veraPDF). PDF results only. Attached by
   *  routes/analyze.ts even when veraPDF did not run (available:false, since
   *  v1.91.0) so the report can disclose the gap; absent on non-PDF results. */
  pdfUaVerdict?: PdfUaVerdict;
  /** veraPDF's machine-testable WCAG 2.2 second opinion (v1.97.0), attached
   *  by routes/analyze.ts. Absent on non-PDF results, on results predating
   *  the feature, and when VERAPDF_WCAG_ENABLED=false (an absent key renders
   *  nothing — never a false "Did not run"). Never read by the scorer. */
  wcagVerdict?: PdfUaVerdict;
}

// Kept exported from here: callers and tests have always imported it from
// this module. It lives beside the pipeline it serves now (pdfWorker.ts).
export { withTimeout } from "./pdfWorker.js";

/**
 * Audit one PDF.
 *
 * The parsing does NOT happen in this process (since 2026-11-25): it runs in
 * a child that is killed when its time or memory runs out — see pdfWorker.ts
 * for the measurements behind that. What stays here is the concurrency slot,
 * which bounds how many of those children exist at once.
 */
export async function analyzePDF(
  buffer: Buffer,
  filename: string,
  opts: { onPage?: PdfjsProgress; caller?: SlotCaller } = {},
): Promise<AnalysisResult> {
  await acquireSemaphore(opts.caller);
  const slotStart = Date.now();

  try {
    const result = await runPdfInWorker(buffer, undefined, undefined, opts.onPage);
    return {
      filename,
      pageCount: result.pageCount,
      fileType: "pdf",
      pdfMetadata: result.metadata,
      ...result.scoring,
    };
  } finally {
    releaseSemaphore(opts.caller, Date.now() - slotStart);
  }
}
