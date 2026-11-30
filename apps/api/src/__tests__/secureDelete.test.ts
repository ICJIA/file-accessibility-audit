/**
 * Deleted rows are really gone from the database file (db/secureDelete.ts).
 * These tests read the RAW FILE, the way someone holding a copy of it would.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COMPACTED_APPLICATION_ID, compactOnce, enableSecureDelete } from "../db/secureDelete.js";

const MARK = "PURGED-ROW-MARKER-7f3a";
let dir: string;
let file: string;

function fileHolds(text: string): boolean {
  const names = fs.readdirSync(dir);
  return names.some((n) => fs.readFileSync(path.join(dir, n)).includes(text));
}

function seedAndDelete(db: InstanceType<typeof Database>): void {
  db.exec("CREATE TABLE t (id INTEGER PRIMARY KEY, filename TEXT)");
  const ins = db.prepare("INSERT INTO t (filename) VALUES (?)");
  for (let i = 0; i < 400; i++) ins.run(`${MARK}-${i}-${"x".repeat(200)}`);
  db.exec("DELETE FROM t");
  db.pragma("wal_checkpoint(TRUNCATE)");
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "secure-delete-"));
  file = path.join(dir, "t.db");
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("secure delete", () => {
  it("the scan works: WITHOUT the setting a deleted row is still in the file", () => {
    const db = new Database(file);
    db.pragma("journal_mode = WAL");
    seedAndDelete(db);
    db.close();
    expect(fileHolds(MARK)).toBe(true);
  });

  it("with the setting on, a deleted row's bytes are not in the file", () => {
    const db = new Database(file);
    db.pragma("journal_mode = WAL");
    enableSecureDelete(db);
    expect(db.pragma("secure_delete", { simple: true })).toBe(1);
    seedAndDelete(db);
    db.close();
    expect(fileHolds(MARK)).toBe(false);
  });

  it("the application's own connection has the setting on", async () => {
    const { default: appDb } = await import("../db/sqlite.js");
    expect(appDb.pragma("secure_delete", { simple: true })).toBe(1);
  });
});

describe("one-time compaction", () => {
  it("removes rows deleted before the setting existed, once, and records it in the file", () => {
    const db = new Database(file);
    db.pragma("journal_mode = WAL");
    seedAndDelete(db); // deleted the old way: still in the file
    enableSecureDelete(db);
    expect(compactOnce(db)).toBe("compacted");
    db.pragma("wal_checkpoint(TRUNCATE)");
    expect(db.pragma("application_id", { simple: true })).toBe(COMPACTED_APPLICATION_ID);
    expect(compactOnce(db)).toBe("already");
    db.close();
    expect(fileHolds(MARK)).toBe(false);
  });

  it("a failure is reported, does not throw, and leaves the mark unset so it is retried", () => {
    const db = new Database(file);
    db.exec("CREATE TABLE t (id INTEGER PRIMARY KEY)");
    const messages: string[] = [];
    db.exec("BEGIN"); // VACUUM cannot run inside a transaction
    expect(compactOnce(db, (m) => messages.push(m))).toBe("failed");
    db.exec("ROLLBACK");
    expect(messages).toHaveLength(1);
    expect(db.pragma("application_id", { simple: true })).toBe(0);
    expect(compactOnce(db)).toBe("compacted");
    db.close();
  });
});
