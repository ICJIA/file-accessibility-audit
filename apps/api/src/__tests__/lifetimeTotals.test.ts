/**
 * The all-time count is reported to the state: it never goes down, by any
 * route, and every figure that is called all-time adds up (2026-12-01).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { MIGRATIONS, runMigrationList, runMigrations } from "../db/migrations.js";
import { AUDIT_TOTALS_TABLE, extCase } from "../db/lifetimeTotals.js";
import { TABLE, carryForward, extSql } from "../../scripts/carry-forward.mjs";
import { collectAggregates, createStatusService, type StatusDb } from "../services/status.js";
import { createCheckCountMark } from "../services/checkCountMark.js";

const ROOT = path.resolve(__dirname, "../../../..");
const NAMES = ["a.pdf", "B.PDF", "c.docx", "d.pptx", "e.xlsx", "download", "f.doc.pdf", "x.tsv"];
const GRADES = ["A", "b", "C", "D", "F", null, "?"];
const EVENTS = ["analyze", "audit-url", "analyze-url", "rejected-upload", "analyze-failed"];
let dir: string;
beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), "totals-"))));
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

type DB = InstanceType<typeof Database>;
function make(file = ":memory:"): DB {
  const db = new Database(file);
  runMigrations(db);
  return db;
}
const stmt = (db: DB) =>
  db.prepare(
    `INSERT INTO audit_log (event_type, filename, grade, privileged, created_at, content_hash)
     VALUES (?, ?, ?, ?, datetime('now', ?), ?)`,
  );
/** A spread of every event, name, grade and tier; `days` ago. */
function seed(db: DB, n: number, days = 0): void {
  const s = stmt(db);
  for (let i = 0; i < n; i++) {
    s.run(
      EVENTS[i % EVENTS.length],
      NAMES[i % NAMES.length],
      GRADES[i % GRADES.length],
      [1, 0, null][i % 3],
      `-${days} days`,
      `h${i}`,
    );
  }
}
/** Every all-time figure the service publishes. */
function allTime(db: DB) {
  const a = collectAggregates(db as unknown as StatusDb, Date.now());
  expect(a.database).toBe("ok");
  const d = a.documents_audited;
  const r = a.documents_rejected;
  const add = (o: object) => Object.values(o).reduce((x: number, y) => x + (y as number), 0);
  expect(add(d.by_format_total)).toBe(d.total);
  expect(add(d.by_grade_total)).toBe(d.total);
  expect(add(r.by_format_total)).toBe(r.total);
  return {
    total: d.total,
    format: d.by_format_total,
    grade: d.by_grade_total,
    privileged: a.privileged_audits.total,
    refused: r.total,
    refusedFormat: r.by_format_total,
  };
}

describe("the all-time figures do not move when rows are deleted", () => {
  it("expiry, one row at a time, then everything", () => {
    const db = make();
    seed(db, 840);
    const before = allTime(db);
    expect(before.total).toBeGreaterThan(300);
    expect(before.refused).toBeGreaterThan(100);
    const ids = db.prepare("SELECT id FROM audit_log").pluck().all() as number[];
    for (const id of ids.slice(0, 60)) {
      db.prepare("DELETE FROM audit_log WHERE id = ?").run(id);
      expect(allTime(db)).toEqual(before);
    }
    db.exec("DELETE FROM audit_log");
    expect(db.prepare("SELECT COUNT(*) FROM audit_log").pluck().get()).toBe(0);
    expect(allTime(db)).toEqual(before);
  });

  it("the real 365-day sweep statement", () => {
    const src = fs.readFileSync(path.join(__dirname, "../services/remediationCleanup.ts"), "utf8");
    const sql = /`(DELETE FROM audit_log WHERE [^`]+)`/.exec(src)![1]!;
    const db = make();
    seed(db, 200, 400);
    seed(db, 100, 1);
    const before = allTime(db);
    const info = db.prepare(sql).run(Math.floor(Date.now() / 1000) - 365 * 86_400);
    expect(info.changes).toBe(200);
    expect(allTime(db)).toEqual(before);
  });

  it("the real clear-fleet-data.sh statement, run as that script runs it", () => {
    const sh = fs.readFileSync(path.join(ROOT, "scripts/clear-fleet-data.sh"), "utf8");
    const sql = /sqlite3 "\$DB" "(PRAGMA busy_timeout[\s\S]*?VACUUM;)"/.exec(sh)![1]!;
    const db = make();
    seed(db, 300);
    const before = allTime(db);
    db.exec(sql);
    expect(db.prepare("SELECT COUNT(*) FROM audit_log").pluck().get()).toBe(0);
    expect(allTime(db)).toEqual(before);
  });

  it("a deletion rolled back is not counted", () => {
    const db = make();
    seed(db, 50);
    const before = allTime(db);
    db.exec("BEGIN; DELETE FROM audit_log; ROLLBACK;");
    expect(allTime(db)).toEqual(before);
    expect(db.prepare("SELECT COUNT(*) FROM audit_totals").pluck().get()).toBe(0);
  });

  it("new checks after a deletion each add exactly one", () => {
    const db = make();
    seed(db, 50);
    db.exec("DELETE FROM audit_log");
    const before = allTime(db).total;
    for (let i = 1; i <= 5; i++) {
      stmt(db).run("analyze", "n.pdf", "A", 0, "-0 days", "z");
      expect(allTime(db).total).toBe(before + i);
    }
  });

  it("random inserts and deletes: never down, and always exactly the number inserted", () => {
    const db = make();
    let inserted = 0;
    let last = 0;
    let x = 12345;
    const rand = (n: number) => (x = (x * 1103515245 + 12345) & 0x7fffffff) % n;
    for (let i = 0; i < 1500; i++) {
      if (rand(3) > 0) {
        stmt(db).run(
          "analyze",
          NAMES[rand(8)],
          GRADES[rand(7)],
          rand(2),
          `-${rand(700)} days`,
          "h",
        );
        inserted += 1;
      } else {
        db.prepare("DELETE FROM audit_log WHERE id % ? = 0").run(2 + rand(30));
      }
      if (i % 10 === 0) {
        const now = allTime(db).total;
        expect(now).toBe(inserted);
        expect(now).toBeGreaterThanOrEqual(last);
        last = now;
      }
    }
    expect(db.prepare("SELECT SUM(n) FROM audit_totals").pluck().get()).toBeGreaterThan(200);
  });

  it("the totals themselves cannot be lowered, deleted or relabelled", () => {
    const db = make();
    seed(db, 50);
    db.exec("DELETE FROM audit_log");
    const before = allTime(db);
    for (const sql of [
      "UPDATE audit_totals SET n = n - 1",
      "UPDATE audit_totals SET n = 0",
      "DELETE FROM audit_totals",
      "UPDATE audit_totals SET event_type = 'x'",
      "UPDATE audit_totals SET grade = 'A'",
    ]) {
      expect(() => db.exec(sql), sql).toThrow(/never goes down/);
    }
    seed(db, 5);
    expect(() => db.exec("UPDATE audit_log SET event_type = 'x'")).toThrow(/different event/);
    db.exec("DELETE FROM audit_log WHERE id < 0");
    expect(allTime(db).grade.A).toBeGreaterThanOrEqual(before.grade.A);
  });

  it("no migration after 19 rebuilds audit_log without its triggers", () => {
    const db = make();
    const names = db
      .prepare("SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name")
      .pluck()
      .all();
    expect(names).toEqual([
      "audit_log_carry",
      "audit_log_fixed",
      "audit_totals_no_decrease",
      "audit_totals_no_delete",
    ]);
  });

  it("the totals keep nothing about a document", () => {
    const db = make();
    stmt(db).run("analyze", "Secret Person Name.pdf", "A", 0, "-0 days", "deadbeefhash");
    db.exec("DELETE FROM audit_log");
    expect(db.prepare("SELECT * FROM audit_totals").all()).toEqual([
      { event_type: "analyze", ext: "pdf", grade: "A", privileged: 0, n: 1 },
    ]);
  });

  it("the migration changes no figure on a database that already holds rows", () => {
    const db = new Database(":memory:");
    runMigrationList(
      db,
      MIGRATIONS.filter((m) => m.version < 19),
      0,
    );
    seed(db, 400);
    const rows = db.prepare("SELECT COUNT(*) FROM audit_log").pluck().get();
    runMigrations(db);
    expect(db.prepare("SELECT COUNT(*) FROM audit_log").pluck().get()).toBe(rows);
    const before = allTime(db);
    db.exec("DELETE FROM audit_log");
    expect(allTime(db)).toEqual(before);
  });
});

describe("restoring a snapshot", () => {
  const P = (f: string) => path.join(dir, f);

  it("the script's copies of the table and the file types are the migration's", () => {
    expect(TABLE).toBe(AUDIT_TOTALS_TABLE);
    expect(extSql("filename").replace(/\s+/g, " ")).toBe(extCase("filename").replace(/\s+/g, " "));
  });

  it("restore-db.sh itself: checks made, deleted and expired since the snapshot are all kept", () => {
    const live = make(P("audit.db"));
    live.pragma("journal_mode = WAL");
    seed(live, 200, 400);
    seed(live, 100);
    live.pragma("wal_checkpoint(TRUNCATE)");
    fs.writeFileSync(P("audit-2026-12-01T000000.db.gz"), gzipSync(fs.readFileSync(P("audit.db"))));
    seed(live, 70); // recorded since
    live.exec("DELETE FROM audit_log WHERE created_at < datetime('now','-365 days')"); // expired since
    seed(live, 15);
    live.exec(
      "DELETE FROM audit_log WHERE id IN (SELECT id FROM audit_log ORDER BY id DESC LIMIT 9)",
    );
    const before = allTime(live);
    live.close();
    const out = execFileSync(
      "bash",
      [path.join(ROOT, "scripts/restore-db.sh"), P("audit-2026-12-01T000000.db.gz"), P("audit.db")],
      { encoding: "utf8" },
    );
    expect(out).toMatch(/Carried forward 76 record\(s\)/);
    const back = make(P("audit.db"));
    expect(allTime(back)).toEqual(before);
    // As records, not only as totals: the recent figures need them.
    expect(back.prepare("SELECT COUNT(*) FROM audit_log").pluck().get()).toBe(376);
    // The expired rows are back as rows: expiring again does not count twice.
    back.exec("DELETE FROM audit_log WHERE created_at < datetime('now','-365 days')");
    expect(allTime(back)).toEqual(before);
    back.close();
  });

  it("doing it twice adds nothing", () => {
    const a = make(P("a.db"));
    seed(a, 40);
    const b = make(P("b.db"));
    b.close();
    const before = allTime(a);
    a.close();
    carryForward(P("a.db"), P("b.db"));
    carryForward(P("a.db"), P("b.db"));
    const c = make(P("b.db"));
    expect(allTime(c)).toEqual(before);
    c.close();
  });

  it("a snapshot from before the totals existed", () => {
    const snap = new Database(P("snap.db"));
    runMigrationList(
      snap,
      MIGRATIONS.filter((m) => m.version < 19),
      0,
    );
    seed(snap, 30);
    snap.close();
    fs.copyFileSync(P("snap.db"), P("live.db"));
    const live = make(P("live.db"));
    seed(live, 20);
    live.exec("DELETE FROM audit_log WHERE id % 3 = 0");
    const before = allTime(live);
    live.close();
    carryForward(P("live.db"), P("snap.db"));
    const back = make(P("snap.db"));
    expect(allTime(back)).toEqual(before);
    back.close();
  });

  it("an unreadable previous database: the restore stands, and says so", () => {
    const snap = make(P("s.db"));
    seed(snap, 10);
    snap.close();
    fs.writeFileSync(P("audit-2026-12-01T000000.db.gz"), gzipSync(fs.readFileSync(P("s.db"))));
    fs.writeFileSync(P("audit.db"), "not a database at all, just some bytes".repeat(50));
    const out = execFileSync(
      "bash",
      [
        "-c",
        `bash "${ROOT}/scripts/restore-db.sh" "${P("audit-2026-12-01T000000.db.gz")}" "${P("audit.db")}" 2>&1`,
      ],
      { encoding: "utf8" },
    );
    expect(out).toMatch(/could not be carried forward/);
    const back = make(P("audit.db"));
    expect(back.prepare("SELECT COUNT(*) FROM audit_log").pluck().get()).toBe(10);
    back.close();
  });
});

describe("a count that would be wrong is reported", () => {
  const service = (over: object) =>
    createStatusService({
      now: () => Date.now(),
      db: make() as unknown as StatusDb,
      probes: {
        qpdf: async () => ({ ok: true }),
        verapdf: async () => ({ ok: true }),
        chromium: async () => ({ ok: true }),
      },
      version: "1.0.0",
      startedAtMs: 0,
      remediationEnabled: false,
      backupStatusFile: "/nonexistent",
      diskPath: ".",
      ...over,
    });

  it("the mark: up is kept across restarts, down is refused, equal is fine", () => {
    const f = path.join(dir, "mark.json");
    expect(createCheckCountMark(f).ok(10)).toBe(true);
    const m = createCheckCountMark(f);
    expect(m.ok(10)).toBe(true);
    expect(m.ok(9)).toBe(false);
    expect(m.ok(9)).toBe(false);
    expect(m.ok(11)).toBe(true);
    expect(createCheckCountMark(f).ok(10)).toBe(false);
    expect(fs.statSync(f).mode & 0o777).toBe(0o600);
    expect(fs.readFileSync(f, "utf8")).toBe("11");
    fs.rmSync(f); // the operator accepts the loss
    expect(m.ok(10)).toBe(true);
  });

  it("a lower count degrades /status and the header, and is not hidden", async () => {
    const s = service({ countMark: { ok: () => false } });
    const p = await s.getStatus();
    expect(p.status).toBe("degraded");
    expect(p.degraded).toContain("check_count");
    expect(s.getHealthSummary().degraded).toContain("check_count");
    const fine = service({ countMark: { ok: () => true }, pendingWrites: () => 0 });
    expect((await fine.getStatus()).degraded ?? []).not.toContain("check_count");
  });

  it("checks waiting to be written degrade both", async () => {
    const s = service({ pendingWrites: () => 1 });
    expect((await s.getStatus()).degraded).toContain("audit_log");
    expect(s.getHealthSummary().degraded).toContain("audit_log");
  });

  it("an unreadable database is not a lower count", async () => {
    let asked = 0;
    const s = service({
      db: {
        prepare() {
          throw new Error("down");
        },
      },
      countMark: { ok: () => (asked++, false) },
    });
    expect((await s.getStatus()).degraded).not.toContain("check_count");
    expect(asked).toBe(0);
  });

  it("a slow engine check cannot make an older reading look like a loss", async () => {
    let release!: () => void;
    const slow = new Promise<{ ok: boolean }>((r) => (release = () => r({ ok: true })));
    const db = make();
    seed(db, 50);
    const mark = createCheckCountMark(path.join(dir, "m.json"));
    let now = Date.now();
    const s = service({
      db: db as unknown as StatusDb,
      now: () => now,
      countMark: mark,
      probes: { qpdf: () => slow, verapdf: () => slow, chromium: () => slow },
    });
    const first = s.getStatus();
    now += 5_000;
    seed(db, 50);
    s.getHealthSummary(); // moves the mark up meanwhile
    release();
    const p = await first;
    expect(p.degraded ?? []).not.toContain("check_count");
    expect(p.documents_audited.total).toBe(allTime(db).total);
  });

  it("the route wires both in", () => {
    const src = fs.readFileSync(path.join(__dirname, "../routes/status.ts"), "utf8");
    expect(src).toMatch(/pendingWrites: \(\) => pendingAuditWrites\(\)/);
    expect(src).toMatch(
      /createCheckCountMark\(path\.join\(defaultDataDir\(\), "check-count\.json"\)\)/,
    );
  });
});
