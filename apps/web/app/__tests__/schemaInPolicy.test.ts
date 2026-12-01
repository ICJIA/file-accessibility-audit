/** The policy's inventory of the database is the database (2026-12-01: a table
 *  was added and § 8a went on saying "exactly four"). */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { MIGRATIONS, runMigrations } from "../../../api/src/db/migrations";

const read = (f: string) =>
  readFileSync(resolve(__dirname, "../components/dataRetention", f), "utf8").replace(/\s+/g, " ");
const Database = createRequire(resolve(__dirname, "../../../api/package.json"))("better-sqlite3");
const db = new Database(":memory:");
runMigrations(db);
const names = (type: string) =>
  db
    .prepare("SELECT name FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%'")
    .pluck()
    .all(type) as string[];
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

describe("§ 8a and the database", () => {
  const s8a = read("Section08aStorageVerification.vue");

  it("states the true number of tables, and has a row for each", () => {
    const tables = names("table");
    expect(s8a).toContain(`exactly <strong>${WORDS[tables.length]} tables</strong>`);
    for (const t of tables) {
      expect(s8a, t).toContain(`<td class="py-2.5 pr-4 font-mono">${t}</td>`);
    }
  });

  it("speaks of the newest migration", () => {
    expect(s8a).toContain(`migration ${MIGRATIONS[MIGRATIONS.length - 1]!.version} adds`);
  });

  it("no table has a binary column", () => {
    for (const t of names("table")) {
      for (const c of db.pragma(`table_info(${t})`))
        expect(c.type, `${t}.${c.name}`).not.toBe("BLOB");
    }
  });

  it("the totals' columns are the ones it lists", () => {
    const cols = db.pragma("table_info(audit_totals)").map((c: { name: string }) => c.name);
    expect(cols).toEqual(["event_type", "ext", "grade", "privileged", "n"]);
    expect(s8a).toContain("event, file type, grade and request tier");
  });

  it("§ 7, § 7a and § 8 say that the totals are kept", () => {
    const s7 = read("Section07RetentionTable.vue");
    expect(s7).toContain("Kept, for the all-time count of documents checked");
    expect(s7).toContain("Only a number is kept");
    expect(s7).not.toContain("This — and only this — is what the nightly backup");
    expect(read("Section08Stored.vue")).toContain("All-time totals");
  });
});
