/** A check the database refused is kept and written later, with its own time. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const dir = vi.hoisted(() => {
  const d = `${process.env.TMPDIR ?? "/tmp"}/pending-${process.pid}-${Date.now()}`;
  process.env.DB_PATH = `${d}/audit.db`;
  return d;
});
const { default: db } = await import("../db/sqlite.js");
const log = await import("../services/auditLog.js");
const check = (n: string) =>
  log.recordAudit({ filename: n, score: 90, grade: "A", contentHash: "h", privileged: false });
const refuse = () =>
  db.exec(
    "CREATE TEMP TRIGGER stop BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT, 'disk full'); END",
  );
const allow = () => db.exec("DROP TRIGGER stop");
const rows = () =>
  db.prepare("SELECT filename, created_at FROM audit_log ORDER BY id").all() as {
    filename: string;
    created_at: string;
  }[];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  log._resetPendingAudits();
  db.exec("DELETE FROM audit_log");
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("records the database refused", () => {
  it("wait, are counted as waiting, and are written once each", () => {
    expect(dir.startsWith(os.tmpdir()) || dir.startsWith("/tmp")).toBe(true);
    expect(path.resolve(process.env.DB_PATH!)).toBe(path.resolve(dir, "audit.db"));
    refuse();
    expect(() => check("a.pdf")).not.toThrow();
    check("b.pdf");
    log.retryPendingAudits();
    expect(log.pendingAuditWrites()).toBe(2);
    expect(rows()).toEqual([]);
    allow();
    log.retryPendingAudits();
    log.retryPendingAudits();
    expect(log.pendingAuditWrites()).toBe(0);
    expect(rows().map((r) => r.filename)).toEqual(["a.pdf", "b.pdf"]);
  });

  it("are retried by themselves, and keep the time of the check", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
      refuse();
      check("late.pdf");
      allow();
      vi.setSystemTime(new Date("2026-12-01T10:07:00Z"));
      vi.advanceTimersByTime(5_000);
      expect(rows()).toEqual([{ filename: "late.pdf", created_at: "2026-12-01 10:00:00" }]);
      expect(log.pendingAuditWrites()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("failed audits and refusals wait too", () => {
    refuse();
    log.recordAuditFailure({
      eventType: "analyze",
      privileged: false,
      filename: "f.pdf",
      reason: "timeout",
    });
    log.recordRejectedUpload({ filename: "r.doc", privileged: false });
    expect(log.pendingAuditWrites()).toBe(2);
    allow();
    log.retryPendingAudits();
    expect(rows()).toHaveLength(2);
  });

  it("more than can be kept are still reported, for as long as the process runs", () => {
    refuse();
    for (let i = 0; i < 5_003; i++) check("x.pdf");
    expect(log.pendingAuditWrites()).toBe(5_003);
    allow();
    log.retryPendingAudits();
    expect(rows()).toHaveLength(5_000);
    expect(log.pendingAuditWrites()).toBe(3);
  });

  it("are tried once more as the process ends", () => {
    const src = fs.readFileSync(path.join(__dirname, "../services/auditLog.ts"), "utf8");
    expect(src).toMatch(/process\.once\("exit", \(\) => \{[\s\S]{0,80}retryPendingAudits\(\)/);
  });
});
