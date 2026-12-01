/**
 * The all-time totals that never go down (owner's rule, 2026-12-01: the count
 * of checks is reported to the state).
 *
 * audit_log rows are deleted — at 365 days, by clear-fleet-data.sh, by hand.
 * A trigger INSIDE the database adds every deleted row to `audit_totals` in
 * the same statement, so it cannot be skipped by a new code path or by the
 * sqlite3 command line, and a deletion that is rolled back is not counted.
 * All-time = the rows still here + audit_totals.
 *
 * A total holds an event type, a file type, a grade and the request tier, and
 * how many. No name, no fingerprint, no date: nothing about any document.
 *
 * Two things a trigger does not see, so do not use them on audit_log: DROP
 * TABLE (a rebuild — migration authors: copy every row, and recreate these
 * triggers), and REPLACE.
 *
 * apps/api/scripts/carry-forward.mjs holds a copy of the CREATE TABLE and the
 * ext expression for snapshots older than this migration; lifetimeTotals.test
 * keeps them the same.
 */
export const extCase = (col: string): string => `CASE
    ${["pdf", "docx", "pptx", "xlsx", "doc", "xls", "ppt", "rtf", "csv", "tsv"]
      .map((e) => `WHEN lower(${col}) LIKE '%.${e}' THEN '${e}'`)
      .join("\n    ")}
    ELSE '' END`;

export const AUDIT_TOTALS_TABLE = `CREATE TABLE IF NOT EXISTS audit_totals (
  event_type TEXT NOT NULL,
  ext TEXT NOT NULL,
  grade TEXT NOT NULL,
  privileged INTEGER NOT NULL,
  n INTEGER NOT NULL CHECK (n >= 0),
  PRIMARY KEY (event_type, ext, grade, privileged)
)`;

export const LIFETIME_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS audit_log_carry BEFORE DELETE ON audit_log BEGIN
  INSERT INTO audit_totals (event_type, ext, grade, privileged, n)
  VALUES (OLD.event_type, ${extCase("OLD.filename")}, coalesce(OLD.grade, ''),
          coalesce(OLD.privileged, -1), 1)
  ON CONFLICT (event_type, ext, grade, privileged) DO UPDATE SET n = n + 1;
END;
CREATE TRIGGER IF NOT EXISTS audit_log_fixed BEFORE UPDATE OF id, event_type ON audit_log
WHEN NEW.id IS NOT OLD.id OR NEW.event_type IS NOT OLD.event_type BEGIN
  SELECT RAISE(ABORT, 'an audit_log row cannot become a different event');
END;
CREATE TRIGGER IF NOT EXISTS audit_totals_no_delete BEFORE DELETE ON audit_totals BEGIN
  SELECT RAISE(ABORT, 'audit_totals never goes down');
END;
CREATE TRIGGER IF NOT EXISTS audit_totals_no_decrease BEFORE UPDATE ON audit_totals
WHEN NEW.n < OLD.n OR NEW.event_type IS NOT OLD.event_type OR NEW.ext IS NOT OLD.ext
  OR NEW.grade IS NOT OLD.grade OR NEW.privileged IS NOT OLD.privileged BEGIN
  SELECT RAISE(ABORT, 'audit_totals never goes down');
END;`;
