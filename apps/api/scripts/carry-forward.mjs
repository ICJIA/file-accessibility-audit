// Run by scripts/restore-db.sh after a snapshot is put in place:
//
//   node carry-forward.mjs <previous-db> <restored-db>
//
// A snapshot is older than the database it replaces, so restoring one would
// lower the all-time count of checks. This copies the audit_log rows recorded
// since the snapshot, then makes every all-time total at least what it was.
// Exit 1 = it could not be done (the previous database is unreadable): the
// restore stands, and /status reports "check_count" if the count is lower.
import Database from "better-sqlite3";

const EXTS = ["pdf", "docx", "pptx", "xlsx", "doc", "xls", "ppt", "rtf", "csv", "tsv"];
export const extSql = (col) => `CASE
    ${EXTS.map((e) => `WHEN lower(${col}) LIKE '%.${e}' THEN '${e}'`).join("\n    ")}
    ELSE '' END`;

export const TABLE = `CREATE TABLE IF NOT EXISTS audit_totals (
  event_type TEXT NOT NULL,
  ext TEXT NOT NULL,
  grade TEXT NOT NULL,
  privileged INTEGER NOT NULL,
  n INTEGER NOT NULL CHECK (n >= 0),
  PRIMARY KEY (event_type, ext, grade, privileged)
)`;

const has = (db, name) =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name) !== undefined;
const columns = (db) => db.pragma("table_info(audit_log)").map((c) => c.name);

/** Every all-time total, live rows and carried ones together. */
export function totals(db) {
  const out = new Map();
  const tier = columns(db).includes("privileged") ? "coalesce(privileged,-1)" : "-1";
  const rows = db
    .prepare(
      `SELECT event_type e, ${extSql("filename")} x, coalesce(grade,'') g, ${tier} p, COUNT(*) n
         FROM audit_log GROUP BY 1,2,3,4`,
    )
    .all();
  if (has(db, "audit_totals")) {
    rows.push(
      ...db.prepare("SELECT event_type e, ext x, grade g, privileged p, n FROM audit_totals").all(),
    );
  }
  for (const r of rows) {
    const key = JSON.stringify([r.e, r.x, r.g, r.p]);
    out.set(key, (out.get(key) ?? 0) + r.n);
  }
  return out;
}

const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);

export function carryForward(oldPath, newPath) {
  const prev = new Database(oldPath, { readonly: true, fileMustExist: true });
  const next = new Database(newPath, { fileMustExist: true });
  try {
    if (prev.pragma("integrity_check", { simple: true }) !== "ok") {
      throw new Error("the previous database is damaged");
    }
    const before = totals(prev);
    // Ids only grow (AUTOINCREMENT), so a row above the snapshot's highest id
    // was recorded after it. sqlite_sequence remembers ids already deleted.
    const seq = next.prepare("SELECT seq FROM sqlite_sequence WHERE name='audit_log'").get();
    const cols = columns(prev).filter((c) => columns(next).includes(c));
    const rows = prev
      .prepare(`SELECT ${cols.join(", ")} FROM audit_log WHERE id > ? ORDER BY id`)
      .all(seq?.seq ?? 0);
    const insert = next.prepare(
      `INSERT INTO audit_log (${cols.join(", ")}) VALUES (${cols.map((c) => "@" + c).join(", ")})`,
    );
    let carried = 0;
    next
      .transaction(() => {
        next.exec(TABLE);
        for (const r of rows) insert.run(r);
        // Rows recorded since the snapshot and already deleted again.
        const now = totals(next);
        for (const [key, n] of before) {
          const missing = n - (now.get(key) ?? 0);
          if (missing <= 0) continue;
          next
            .prepare(
              `INSERT INTO audit_totals (event_type, ext, grade, privileged, n)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT (event_type, ext, grade, privileged) DO UPDATE SET n = n + excluded.n`,
            )
            .run(...JSON.parse(key), missing);
          carried += missing;
        }
      })
      .immediate();
    return { rows: rows.length, carried, before: sum(before), after: sum(totals(next)) };
  } finally {
    prev.close();
    next.close();
  }
}

if (process.argv[1]?.endsWith("carry-forward.mjs")) {
  try {
    const r = carryForward(process.argv[2], process.argv[3]);
    console.log(
      `==> Carried forward ${r.rows} record(s) made since the snapshot, and ${r.carried} more in the totals.`,
    );
    console.log(`    All-time records: ${r.before} before, ${r.after} now.`);
  } catch (err) {
    console.error(`    carry-forward: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}
