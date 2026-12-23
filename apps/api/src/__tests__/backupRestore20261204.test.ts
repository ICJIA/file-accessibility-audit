/**
 * Backup and restore, from the operations review of 2026-12-04.
 *
 * 1. restore-db.sh "refuses nothing": restored under a running writer, the
 *    writer kept writing to the file that had been moved aside, and the
 *    restored file was ignored until the next restart, when those writes
 *    disappeared. The review reproduced it. It now refuses while any process
 *    has the database open.
 * 2. backup-db.mjs held the whole database in memory, several times over,
 *    and cannot read a file over 2 GiB that way at all. It now streams.
 */
import { describe, it, expect, afterAll } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";
import { runMigrations } from "../db/migrations.js";

const ROOT = resolve(__dirname, "../../../..");
const RESTORE = join(ROOT, "scripts/restore-db.sh");
const BACKUP = join(ROOT, "apps/api/scripts/backup-db.mjs");
const box = mkdtempSync(join(tmpdir(), "backup-restore-"));
afterAll(() => rmSync(box, { recursive: true, force: true }));

const hasLsof = spawnSync("bash", ["-c", "command -v lsof || command -v fuser"]).status === 0;

function makeDb(file: string, rows: number): void {
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  runMigrations(db);
  const ins = db.prepare(
    "INSERT INTO audit_log (event_type, filename, score, grade, content_hash) VALUES ('analyze', ?, 80, 'B', ?)",
  );
  for (let i = 0; i < rows; i++) ins.run(`file-${i}.pdf`, `hash-${i}`);
  db.pragma("wal_checkpoint(TRUNCATE)");
  db.close();
}
function backup(db: string, dest: string) {
  const res = spawnSync(process.execPath, [BACKUP, "--db", db, "--dest", dest], {
    encoding: "utf8",
  });
  expect(res.status, res.stderr).toBe(0);
  return readdirSync(dest).find((f) => /\.db\.gz$/.test(f))!;
}
const count = (file: string): number => {
  const db = new Database(file, { readonly: true });
  const n = db.prepare("SELECT COUNT(*) FROM audit_log").pluck().get() as number;
  db.close();
  return n;
};

describe("restore-db.sh refuses to restore under a running writer", () => {
  it("refuses while a process has the database open, and changes nothing", async () => {
    // Not skipped where neither tool exists: without one the script cannot
    // protect a restore at all, and that should be seen, not passed over.
    expect(hasLsof, "lsof or fuser must be installed for restore-db.sh to detect a writer").toBe(
      true,
    );
    const dir = join(box, "busy");
    const db = join(dir, "audit.db");
    spawnSync("mkdir", ["-p", dir]);
    makeDb(db, 10);
    const snap = join(dir, "backups", backup(db, join(dir, "backups")));
    // A separate process that keeps the database open, as the API does.
    const holder = spawn(
      process.execPath,
      [
        "-e",
        `const D=require(${JSON.stringify(require.resolve("better-sqlite3"))});const d=new D(${JSON.stringify(db)});d.prepare("SELECT 1").get();console.log("open");setInterval(()=>{},1000);`,
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    await new Promise<void>((r) => holder.stdout.once("data", () => r()));
    try {
      const res = spawnSync("bash", [RESTORE, snap, db], { encoding: "utf8" });
      expect(res.status).toBe(1);
      expect(res.stderr).toContain("REFUSED — the database is open in process(es)");
      expect(res.stderr).toContain(String(holder.pid));
      expect(res.stderr).toContain("Nothing has been changed");
      expect(readdirSync(dir).filter((f) => f.includes("pre-restore"))).toEqual([]);
      expect(count(db)).toBe(10);

      // --force restores anyway, and says what it is doing.
      const forced = spawnSync("bash", [RESTORE, "--force", snap, db], { encoding: "utf8" });
      expect(forced.status, forced.stderr).toBe(0);
      expect(forced.stderr).toContain("restoring anyway (--force)");
    } finally {
      holder.kill("SIGKILL");
    }
  }, 60_000);

  it("restores when nothing has the database open", () => {
    const dir = join(box, "idle");
    const db = join(dir, "audit.db");
    spawnSync("mkdir", ["-p", dir]);
    makeDb(db, 25);
    const snap = join(dir, "backups", backup(db, join(dir, "backups")));
    const res = spawnSync("bash", [RESTORE, snap, db], { encoding: "utf8" });
    expect(res.status, res.stderr).toBe(0);
    expect(count(db)).toBe(25);
  }, 60_000);

  it("the runbook's rebuild-from-nothing steps restore BEFORE the API is first started", () => {
    const runbook = readFileSync(join(ROOT, "docs/runbook.md"), "utf8");
    const section = runbook.slice(runbook.indexOf("## 8. Building a server from nothing"));
    const restore = section.search(/restore-db\.sh/);
    const start = section.search(/pm2 start ecosystem\.config\.cjs/);
    expect(restore).toBeGreaterThan(-1);
    expect(start).toBeGreaterThan(-1);
    expect(restore).toBeLessThan(start);
  });
});

describe("backup-db.mjs streams the database", () => {
  it("no longer reads or (de)compresses a whole file in memory", () => {
    const src = readFileSync(BACKUP, "utf8").replace(/^\s*\/\/.*$/gm, "");
    expect(src).not.toMatch(/\bgzipSync\b|\bgunzipSync\b|\breadFileSync\b/);
    expect(src).toContain("createGzip()");
    expect(src).toContain("createGunzip()");
  });

  it("a snapshot of a database with a large table verifies and restores row for row", () => {
    const dir = join(box, "stream");
    const db = join(dir, "audit.db");
    spawnSync("mkdir", ["-p", dir]);
    makeDb(db, 20_000);
    const snap = join(dir, "backups", backup(db, join(dir, "backups")));
    expect(statSync(snap).mode & 0o777).toBe(0o600);
    const verify = spawnSync(process.execPath, [BACKUP, "--verify", snap], { encoding: "utf8" });
    expect(verify.status, verify.stderr).toBe(0);
    const target = join(dir, "restored.db");
    const res = spawnSync("bash", [RESTORE, snap, target], { encoding: "utf8" });
    expect(res.status, res.stderr).toBe(0);
    expect(count(target)).toBe(20_000);
  }, 120_000);

  it("--verify leaves no plain copy of the database behind", () => {
    // A temp folder of its own: in the shared one, another test file's
    // --verify running at the same moment made this fail (2026-12-23).
    const tmp = join(box, "verify-tmp");
    mkdirSync(tmp);
    const dir = join(box, "stream");
    const snap = join(
      dir,
      "backups",
      readdirSync(join(dir, "backups")).find((f) => f.endsWith(".db.gz"))!,
    );
    const res = spawnSync(process.execPath, [BACKUP, "--verify", snap], {
      encoding: "utf8",
      env: { ...process.env, TMPDIR: tmp },
    });
    expect(res.status, res.stderr).toBe(0);
    expect(readdirSync(tmp)).toEqual([]);
    expect(existsSync(snap)).toBe(true);
  }, 60_000);
});
