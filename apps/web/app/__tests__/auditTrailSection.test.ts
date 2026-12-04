import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * /data-retention § 6 shows the schema of the two remediation tables. It is
 * read by auditors as a statement of fact, so it is held to the migrations
 * that create the real tables (review 2026-12: it still showed a FOREIGN KEY
 * that migration 15 removed in v1.88.2).
 */
const section = readFileSync(
  resolve(__dirname, "../components/dataRetention/Section06AuditTrail.vue"),
  "utf-8",
);
const migrations = readFileSync(resolve(__dirname, "../../../api/src/db/migrations.ts"), "utf-8");

/** The text a reader sees inside the first <pre> (tags removed). */
const shownSql = section
  .slice(section.indexOf("<pre"), section.indexOf("</pre>"))
  .replace(/<[^>]+>/g, "")
  .replace(/&gt;/g, ">");

/** Column names of `CREATE TABLE <name> ( … );` in a block of SQL. */
function columns(sql: string, table: string): string[] {
  const m = new RegExp(`CREATE TABLE(?: IF NOT EXISTS)? ${table} \\(([\\s\\S]*?)\\n\\s*\\);`).exec(
    sql,
  );
  expect(m, `CREATE TABLE ${table} not found`).not.toBeNull();
  return m![1]!
    .split("\n")
    .map((l) => l.replace(/--.*$/, "").trim())
    .filter((l) => l && !/^(CHECK|FOREIGN KEY|PRIMARY KEY|UNIQUE)\b/.test(l))
    .map((l) => l.split(/\s+/)[0]!.replace(/,$/, ""));
}

describe("data-retention § 6: the displayed schema matches the real one", () => {
  it("remediation_events has the columns migration 15 gives it, in order", () => {
    const real = columns(migrations, "remediation_events_v15");
    expect(real).toEqual(["id", "job_id", "event", "occurred_at", "details"]);
    expect(columns(shownSql, "remediation_events")).toEqual(real);
  });

  it("shows no foreign key on remediation_events, because the real table has none", () => {
    // What the migration builds:
    const v15 = /CREATE TABLE remediation_events_v15 \(([\s\S]*?)\);/.exec(migrations)![1]!;
    expect(v15).not.toMatch(/REFERENCES|FOREIGN KEY/i);
    // What the page shows as SQL (the comment that says there is none is not a constraint):
    const table = /CREATE TABLE remediation_events \(([\s\S]*?)\n\);/.exec(shownSql)![1]!;
    const withoutComments = table.replace(/--.*$/gm, "");
    expect(withoutComments).not.toMatch(/REFERENCES|FOREIGN KEY/i);
    // The last column is not left with a trailing comma.
    expect(withoutComments.trim().endsWith(",")).toBe(false);
  });

  it("remediation_jobs lists every column the migrations create", () => {
    const base = columns(migrations, "remediation_jobs");
    const added = Array.from(
      migrations.matchAll(/ALTER TABLE remediation_jobs ADD COLUMN (\w+)/g),
      (m) => m[1]!,
    );
    const dropped = Array.from(
      migrations.matchAll(/ALTER TABLE remediation_jobs DROP COLUMN (\w+)/g),
      (m) => m[1]!,
    );
    expect(dropped).toContain("email"); // migration 11: no identifiers are stored
    const real = [...new Set([...base, ...added])].filter((c) => !dropped.includes(c));
    const shown = columns(shownSql, "remediation_jobs");
    for (const col of real) expect(shown, `missing column ${col}`).toContain(col);
    for (const col of shown) expect(real, `column ${col} is not in the migrations`).toContain(col);
  });
});

describe("data-retention § 6: the event list fits a 320px screen", () => {
  it("is one column until there is room for two", () => {
    const grid = /<div\s+data-testid="event-types"\s+class="([^"]+)"/.exec(section)?.[1] ?? "";
    expect(grid).toMatch(/(^|\s)grid-cols-1(\s|$)/);
    expect(grid).not.toMatch(/(^|\s)grid-cols-2(\s|$)/);
    expect(grid).toMatch(/min-\[420px\]:grid-cols-2/);
    // …and a long name may break instead of widening the page.
    expect(grid).toContain("[&>span]:[overflow-wrap:anywhere]");
    expect(grid).toContain("[&>span]:min-w-0");
  });
});
