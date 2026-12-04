/**
 * The service's own test document (operations review, 2026-12-04): every
 * signal on /status was about a part being present; none said an upload
 * would actually be checked.
 */
import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { runMigrations } from "../db/migrations.js";
import { analyzePDF } from "../services/pdfAnalyzer.js";
import { buildSelfTestPdf, createSelfTest } from "../services/selfTest.js";
import { createStatusService } from "../services/status.js";
import { skipUnlessAvailable } from "./helpers/requiredTools.js";

const hasQpdf = spawnSync("qpdf", ["--version"]).status === 0;

describe("the test document", () => {
  it("is a small PDF with a correct cross-reference table", () => {
    const pdf = buildSelfTestPdf();
    expect(pdf.length).toBeLessThan(1000);
    const text = pdf.toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    const xref = Number(/startxref\n(\d+)\n%%EOF/.exec(text)![1]);
    expect(text.slice(xref, xref + 4)).toBe("xref");
    for (const m of text.matchAll(/^(\d{10}) 00000 n $/gm)) {
      expect(text.slice(Number(m[1])).match(/^\d+ 0 obj/)).not.toBeNull();
    }
  });

  it.skipIf(skipUnlessAvailable("qpdf", hasQpdf))("qpdf finds nothing wrong with it", () => {
    const dir = mkdtempSync(join(tmpdir(), "self-test-pdf-"));
    try {
      writeFileSync(join(dir, "t.pdf"), buildSelfTestPdf());
      const res = spawnSync("qpdf", ["--check", join(dir, "t.pdf")], { encoding: "utf8" });
      expect(res.status, res.stdout + res.stderr).toBe(0);
      expect(res.stdout + res.stderr).toContain("No syntax or stream encoding errors found");
      expect(res.stdout + res.stderr).not.toMatch(/WARNING/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.skipIf(skipUnlessAvailable("qpdf", hasQpdf))(
    "goes through the real analysis path — child process, qpdf, pdf.js, scorer — and comes back",
    async () => {
      const result = await analyzePDF(buildSelfTestPdf(), "self-test.pdf");
      expect(result.fileType).toBe("pdf");
      expect(result.pageCount).toBe(1);
      expect(typeof result.overallScore).toBe("number");
    },
    60_000,
  );
});

describe("when it counts as failing", () => {
  const boom = () => Promise.reject(new Error("the child process did not start"));

  it("one failure is not yet a failure; two in a row are; one success clears it", async () => {
    let fail = true;
    const t = createSelfTest(() => (fail ? boom() : Promise.resolve()));
    await t.runOnce();
    expect(t.failing()).toBe(false);
    await t.runOnce();
    expect(t.failing()).toBe(true);
    expect(t.state()).toMatchObject({ consecutiveFailures: 2, lastFailure: "error", runs: 2 });
    fail = false;
    await t.runOnce();
    expect(t.failing()).toBe(false);
    expect(t.state().lastOkAtMs).not.toBeNull();
  });

  it("a full analysis line is the server being busy, not broken", async () => {
    const t = createSelfTest(() =>
      Promise.reject(Object.assign(new Error("busy"), { status: 503 })),
    );
    for (let i = 0; i < 5; i++) await t.runOnce();
    expect(t.failing()).toBe(false);
    expect(t.state().consecutiveFailures).toBe(0);
  });

  it("a timeout is named as one, and nothing of the error's text is kept", async () => {
    const t = createSelfTest(() =>
      Promise.reject(
        Object.assign(new Error("/tmp/file-audit-tmp/abc.pdf took too long"), {
          code: "ETIMEDOUT",
        }),
      ),
    );
    await t.runOnce();
    expect(t.state().lastFailure).toBe("timeout");
    expect(JSON.stringify(t.state())).not.toContain("file-audit-tmp");
  });

  it("a run that is still going is not started again on top of itself", async () => {
    let started = 0;
    let finish!: () => void;
    const t = createSelfTest(
      () =>
        new Promise<void>((r) => {
          started++;
          finish = r;
        }),
    );
    const first = t.runOnce();
    await t.runOnce();
    expect(started).toBe(1);
    finish();
    await first;
  });
});

describe("/status", () => {
  it("names self_test as degraded while it is failing, in both the payload and the health summary", async () => {
    const db = new Database(":memory:");
    runMigrations(db);
    const make = (failing: boolean) =>
      createStatusService({
        now: () => Date.now(),
        db: db as never,
        probes: {
          qpdf: async () => ({ ok: true, version: "11" }),
          verapdf: async () => ({ ok: true, version: "1" }),
          chromium: async () => ({ ok: true, version: "1" }),
        } as never,
        version: "0.0.0",
        startedAtMs: Date.now(),
        remediationEnabled: false,
        backupStatusFile: join(tmpdir(), "no-such-backup-status.json"),
        diskPath: tmpdir(),
        selfTestFailing: () => failing,
      });
    const bad = make(true);
    expect((await bad.getStatus()).degraded).toContain("self_test");
    expect(bad.getHealthSummary().systems.find((s) => s.id === "self_test")).toMatchObject({
      label: "Checking a test document",
      ok: false,
    });
    expect((await make(false).getStatus()).degraded).not.toContain("self_test");
  });

  it("the running service starts the check a minute after it starts, then on a timer", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(join(__dirname, "../index.ts"), "utf8");
    expect(src).toContain(
      "setInterval(() => void selfTest.runOnce(), ANALYSIS.SELF_TEST_EVERY_MS)",
    );
    expect(src).toContain("setTimeout(() => void selfTest.runOnce(), 60_000)");
  });
});
