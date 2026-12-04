/**
 * The service checks a small document of its own, on a timer (2026-12-04).
 *
 * Every signal on /status was about a part: is qpdf installed, is the
 * database open, is the disk filling. None was "can a document actually be
 * checked right now". An operations review listed what all of them miss:
 * both analysis slots stuck, qpdf installed but failing on real files under
 * its memory limit, the child process that reads PDFs failing to start.
 * Every one of those leaves each upload failing while /status says "ok".
 *
 * So, every ANALYSIS.SELF_TEST_EVERY_MS, a tiny PDF built in memory goes
 * through the real path: a slot in the analysis line, the child process,
 * qpdf, pdf.js, the scorer. It is not an upload: nothing is recorded in
 * audit_log, nothing is counted, and the document holds one invented line.
 *
 * Two failures in a row put `self_test` in `degraded` (so the keyword
 * monitor fires); one success clears it. "The line is full" is not a
 * failure — a busy server is the tool working — and neither is the very
 * first run after a start, which is given a minute.
 */

/** A one-page, one-line PDF with a correct cross-reference table. */
export function buildSelfTestPdf(): Buffer {
  const stream = "BT /F1 18 Tf 72 720 Td (Self-test page) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

export interface SelfTestState {
  /** Runs finished, of either kind. */
  runs: number;
  consecutiveFailures: number;
  lastOkAtMs: number | null;
  /** One word for the last failure: never a message, a path or a stack. */
  lastFailure: "timeout" | "error" | null;
}

export function createSelfTest(
  check: () => Promise<unknown>,
  opts: { failAfter?: number; now?: () => number } = {},
) {
  const failAfter = opts.failAfter ?? 2;
  const now = opts.now ?? Date.now;
  const state: SelfTestState = {
    runs: 0,
    consecutiveFailures: 0,
    lastOkAtMs: null,
    lastFailure: null,
  };
  let running = false;

  async function runOnce(): Promise<void> {
    if (running) return; // the previous one is still going: that will be judged when it ends
    running = true;
    try {
      await check();
      state.consecutiveFailures = 0;
      state.lastOkAtMs = now();
      state.lastFailure = null;
    } catch (err) {
      // A full line (503) is the server being busy, not broken.
      if ((err as { status?: unknown } | null)?.status === 503) return;
      state.consecutiveFailures++;
      const e = err as { code?: unknown; killed?: unknown } | null;
      state.lastFailure = e?.code === "ETIMEDOUT" || e?.killed === true ? "timeout" : "error";
    } finally {
      state.runs++;
      running = false;
    }
  }

  return {
    runOnce,
    /** True once the check has failed `failAfter` times in a row. */
    failing: (): boolean => state.consecutiveFailures >= failAfter,
    state: (): SelfTestState => ({ ...state }),
  };
}
