import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import { LATEST_SCHEMA_VERSION, runMigrations, schemaVersionOf } from "./migrations.js";
import { enableSecureDelete } from "./secureDelete.js";

const dbPath = process.env.DB_PATH || "./data/audit.db";

// Ensure the data directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db: InstanceType<typeof Database> = new Database(dbPath);

// The database holds file names and, in saved reports, short quotes from
// documents: readable by the service's own account only. SQLite gives the
// -wal and -shm files the same mode as this one. (Production's was already
// 0640; a fresh install took the account's default, often 0644.)
try {
  fs.chmodSync(dbPath, 0o600);
} catch {
  // an in-memory or read-only database, or a file system without modes
}

// Enable WAL mode for concurrent reads during writes
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
// A deleted row's bytes are overwritten, not just marked free — so a purged
// row is not left readable in the file or in a snapshot of it (secureDelete.ts).
enableSecureDelete(db);

// Numbered migrations keyed on PRAGMA user_version (see migrations.ts for
// the full migration list and — critically — the legacy-database
// fast-forward that lets an already-provisioned production database adopt
// version tracking without re-running any ALTER TABLE ADD COLUMN).
//
// ONLY THE API MIGRATES (2026-12-04). A second process that opens this file
// through this module starts from whatever source is on disk — which, in the
// minutes between a deploy's `git pull` and its restart, is the NEW code. The
// PDF repair's worker (removed in v1.208.0) was one, and a repair requested
// in that window migrated the live database before the deploy had taken its "before" snapshot, so a failed
// deploy could not be undone by restoring it (a review reproduced this: a
// worker took a version-18 database to 19). A process started with
// FILE_AUDIT_DB_ROLE=worker now changes nothing, and refuses a database
// whose version is not the one its code expects.
if (process.env.FILE_AUDIT_DB_ROLE === "worker") {
  const found = schemaVersionOf(db);
  if (found !== LATEST_SCHEMA_VERSION) {
    db.close();
    throw new Error(
      `the database is at schema version ${found} and this code expects ${LATEST_SCHEMA_VERSION}: ` +
        "a deploy is in progress or was rolled back. The API updates the database; a worker never does.",
    );
  }
} else {
  runMigrations(db);
}

/**
 * True when the database is NEWER than this code: an old version of the
 * service running on a database a newer one has migrated — what a rollback
 * leaves behind. Migrations have so far only added things, so old code keeps
 * working; the next one that renames or removes something would fail at
 * request time with nothing saying why. Reported as `schema_ahead` on
 * /status (it degrades, so the keyword monitor fires).
 */
export const schemaAhead: boolean = schemaVersionOf(db) > LATEST_SCHEMA_VERSION;
if (schemaAhead) {
  console.error(
    `[db] The database is at schema version ${schemaVersionOf(db)}; this code knows versions up to ${LATEST_SCHEMA_VERSION}. ` +
      "An older version of the service is running on a newer database (after a rollback?). Deploy the newer version again.",
  );
}

export default db;
