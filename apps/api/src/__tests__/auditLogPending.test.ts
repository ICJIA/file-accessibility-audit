/** A check the database refused is kept and written later, with its own time. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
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
    expect(rows()).toHaveLength(500); // a batch at a time
    log.flushPendingAudits();
    expect(rows()).toHaveLength(5_000);
    expect(log.pendingAuditWrites()).toBe(3);
  });

  it("a locked database is waited for once, not once per record, and holds up no request", () => {
    const other = new Database(process.env.DB_PATH!);
    db.pragma("busy_timeout = 300");
    other.exec("BEGIN IMMEDIATE");
    const t0 = Date.now();
    for (let i = 0; i < 2_000; i++) check(`l${i}.pdf`);
    log.retryPendingAudits();
    expect(log.flushPendingAudits()).toBe(2_000);
    expect(Date.now() - t0).toBeLessThan(3_000);
    expect(db.pragma("busy_timeout", { simple: true })).toBe(300);
    other.exec("ROLLBACK");
    other.close();
    log.retryPendingAudits();
    check("after.pdf");
    expect(log.flushPendingAudits()).toBe(0);
    expect(rows()).toHaveLength(2_001);
    expect(new Set(rows().map((r) => r.filename)).size).toBe(2_001);
  });

  it("one record that can never be written holds up no other", () => {
    db.exec(
      "CREATE TEMP TRIGGER one BEFORE INSERT ON audit_log WHEN NEW.filename = 'bad.pdf' BEGIN SELECT RAISE(ABORT, 'no'); END",
    );
    check("bad.pdf");
    check("good.pdf");
    expect(log.flushPendingAudits()).toBe(1);
    expect(rows().map((r) => r.filename)).toEqual(["good.pdf"]);
    db.exec("DROP TRIGGER one");
    expect(log.flushPendingAudits()).toBe(0);
    expect(rows()).toHaveLength(2);
  });

  it("a disk that fills part-way through a batch: none lost, none twice", () => {
    refuse();
    for (let i = 0; i < 400; i++) check(`${i}-${"n".repeat(180)}.pdf`);
    allow();
    db.exec("VACUUM");
    const used = db.pragma("page_count", { simple: true }) as number;
    db.pragma(`max_page_count = ${used + 3}`);
    log.retryPendingAudits();
    expect(rows()).toHaveLength(0);
    expect(log.pendingAuditWrites()).toBe(400);
    db.pragma("max_page_count = 1000000");
    expect(log.flushPendingAudits()).toBe(0);
    expect(new Set(rows().map((r) => r.filename)).size).toBe(400);
    expect(rows()).toHaveLength(400);
  });

  it("a normal stop writes them before the database is closed", () => {
    const src = fs.readFileSync(path.join(__dirname, "../index.ts"), "utf8");
    expect(src).toMatch(/closeDatabase: \(\) => \{\s*flushPendingAudits\(\);\s*db\.close\(\);/);
  });

  it("are tried once more as the process ends", () => {
    const src = fs.readFileSync(path.join(__dirname, "../services/auditLog.ts"), "utf8");
    expect(src).toMatch(/process\.once\("exit", \(\) => \{[\s\S]{0,80}flushPendingAudits\(\)/);
  });
});
