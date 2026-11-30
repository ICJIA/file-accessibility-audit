/**
 * Every whole copy of the database has a limit in time (data-retention review
 * 2026-11-30). scripts/backup-db.sh — the nightly job — deletes pre-deploy
 * snapshots and set-aside copies older than BACKUP_SET_ASIDE_MAX_AGE_DAYS.
 * The real script is run against a real database in a temp tree.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = path.resolve(__dirname, "../../../../scripts/backup-db.sh");
const DAY = 86_400_000;

let root: string;
let dbPath: string;
let backups: string;

function touch(file: string, ageDays: number): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "x");
  const t = new Date(Date.now() - ageDays * DAY);
  fs.utimesSync(file, t, t);
}

function run(env: Record<string, string> = {}): string {
  return execFileSync("bash", [SCRIPT], {
    env: { ...process.env, DB_PATH: dbPath, BACKUP_DIR: backups, ...env },
    encoding: "utf8",
  });
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "set-aside-age-"));
  dbPath = path.join(root, "data", "audit.db");
  backups = path.join(root, "backups");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.exec("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, filename TEXT)");
  db.close();
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe("nightly backup: age limit on the other copies of the database", () => {
  it("deletes pre-deploy snapshots and set-aside copies older than 5 days, and nothing else", () => {
    const oldPre = path.join(backups, "pre-deploy", "audit-2026-01-01T000000.db.gz");
    const newPre = path.join(backups, "pre-deploy", "audit-2026-11-29T000000.db.gz");
    const oldRestore = `${dbPath}.pre-restore-20260101-000000`;
    const oldRestoreWal = `${dbPath}.pre-restore-20260101-000000-wal`;
    const newRestore = `${dbPath}.pre-restore-20261129-000000`;
    const oldBak = `${dbPath}.bak-20260101-000000`;
    const unrelatedOld = path.join(path.dirname(dbPath), "report-seal.key");
    const unrelatedPre = path.join(backups, "pre-deploy", "notes.txt");
    touch(oldPre, 6);
    touch(newPre, 4);
    touch(oldRestore, 6);
    touch(oldRestoreWal, 6);
    touch(newRestore, 1);
    touch(oldBak, 30);
    touch(unrelatedOld, 400);
    touch(unrelatedPre, 400);

    const out = run();

    expect(fs.existsSync(oldPre)).toBe(false);
    expect(fs.existsSync(oldRestore)).toBe(false);
    expect(fs.existsSync(oldRestoreWal)).toBe(false);
    expect(fs.existsSync(oldBak)).toBe(false);
    expect(fs.existsSync(newPre)).toBe(true);
    expect(fs.existsSync(newRestore)).toBe(true);
    expect(fs.existsSync(unrelatedOld)).toBe(true);
    expect(fs.existsSync(unrelatedPre)).toBe(true);
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(out).toMatch(/other database copies older than 5 days deleted: 4/);
    // The nightly snapshot itself was written and is untouched.
    expect(fs.readdirSync(backups).filter((f) => /^audit-.*\.db\.gz$/.test(f))).toHaveLength(1);
  });

  it("honours BACKUP_SET_ASIDE_MAX_AGE_DAYS", () => {
    const pre = path.join(backups, "pre-deploy", "audit-2026-11-20T000000.db.gz");
    touch(pre, 6);
    run({ BACKUP_SET_ASIDE_MAX_AGE_DAYS: "14" });
    expect(fs.existsSync(pre)).toBe(true);
    run({ BACKUP_SET_ASIDE_MAX_AGE_DAYS: "5" });
    expect(fs.existsSync(pre)).toBe(false);
  });

  it("does not prune while rebuild.sh is writing a pre-deploy snapshot", () => {
    const oldRestore = `${dbPath}.pre-restore-20260101-000000`;
    touch(oldRestore, 6);
    const out = run({ BACKUP_DIR: path.join(backups, "pre-deploy") });
    expect(fs.existsSync(oldRestore)).toBe(true);
    expect(out).not.toMatch(/other database copies/);
  });
});
