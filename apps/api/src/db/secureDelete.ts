/**
 * Deleted rows are really gone from the database file (v1.184.0).
 *
 * SQLite's default is to mark a deleted row's space as free and leave the old
 * bytes where they were until something else is written over them. Every
 * retention purge in services/remediationCleanup.ts is a DELETE, so a purged
 * row — a file name, a saved report's quoted labels — stayed readable in the
 * raw file (and in every snapshot copied from it) by anyone holding the file
 * and a hex editor, for as long as that page went unused. The data-retention
 * policy says a purged row is gone once the snapshots that held it rotate
 * out; this file is what makes that true.
 *
 *   enableSecureDelete  — `PRAGMA secure_delete = ON`: from now on a deleted
 *                         row's bytes are overwritten with zeros. A
 *                         per-connection setting, so db/sqlite.ts applies it
 *                         to every connection it opens (API and worker).
 *   compactOnce         — rows deleted BEFORE that setting existed are still
 *                         in the file's free pages. One `VACUUM` rewrites the
 *                         file without them. It is recorded in the database
 *                         file itself (`PRAGMA application_id`), so it runs
 *                         once per database file — and again, correctly, for
 *                         a file restored from a snapshot taken before it.
 *
 * compactOnce never throws: a database another process has open (a detached
 * remediation worker) makes VACUUM fail with SQLITE_BUSY, and that must not
 * stop the API from starting. The mark is not written, so the next start
 * tries again.
 */
import type Database from "better-sqlite3";

type DB = InstanceType<typeof Database>;

/** "FAA" + 1: this file has been compacted since secure_delete was turned on. */
export const COMPACTED_APPLICATION_ID = 0x46414101;

export function enableSecureDelete(db: DB): void {
  db.pragma("secure_delete = ON");
}

export type CompactOutcome = "already" | "compacted" | "failed";

export function compactOnce(
  db: DB,
  onError: (message: string) => void = (m) => console.error(m),
): CompactOutcome {
  try {
    if (db.pragma("application_id", { simple: true }) === COMPACTED_APPLICATION_ID) {
      return "already";
    }
    db.exec("VACUUM");
    db.pragma(`application_id = ${COMPACTED_APPLICATION_ID}`);
    return "compacted";
  } catch (e) {
    onError(
      `[db] one-time compaction did not run (${(e as Error).message}); it is tried again at the next start`,
    );
    return "failed";
  }
}
