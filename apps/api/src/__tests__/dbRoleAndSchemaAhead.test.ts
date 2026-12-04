/**
 * Who may change the database's schema, and what happens when the database
 * is newer than the code (2026-12-04).
 *
 * An operations review ran the repair worker's own entry point against a
 * scratch database at version 18: afterwards it was at 19, with a new table
 * and four triggers. The worker opens the database through db/sqlite.ts,
 * which migrated on every open. During a deploy the worker starts from the
 * NEW source before the deploy has taken its "before" snapshot.
 */
import { describe, it, expect, afterEach } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";
import {
  LATEST_SCHEMA_VERSION,
  MIGRATIONS,
  runMigrationList,
  runMigrations,
  schemaVersionOf,
} from "../db/migrations.js";
import { createStatusService } from "../services/status.js";

const apiRoot = resolve(__dirname, "../..");
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A database file migrated up to `version` and no further. */
function databaseAt(version: number): string {
  const dir = mkdtempSync(join(tmpdir(), "db-role-"));
  dirs.push(dir);
  const file = join(dir, "audit.db");
  const db = new Database(file);
  runMigrationList(
    db,
    MIGRATIONS.filter((m) => m.version <= version),
    0,
  );
  db.close();
  return file;
}
function versionOf(file: string): number {
  const db = new Database(file, { readonly: true });
  const v = schemaVersionOf(db);
  db.close();
  return v;
}
/** Import db/sqlite.ts in a fresh process, as the worker or as the API. */
function openAs(role: "worker" | "api", file: string) {
  return spawnSync(
    process.execPath,
    ["--import", "tsx", "-e", 'await import("./src/db/sqlite.ts"); console.log("opened");'],
    {
      cwd: apiRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        DB_PATH: file,
        FILE_AUDIT_DB_ROLE: role === "worker" ? "worker" : "",
      },
    },
  );
}

describe("only the API migrates the database", () => {
  it("LATEST_SCHEMA_VERSION is the newest migration", () => {
    expect(LATEST_SCHEMA_VERSION).toBe(Math.max(...MIGRATIONS.map((m) => m.version)));
  });

  it("a worker opening an OLDER database changes nothing and refuses to run", () => {
    const file = databaseAt(LATEST_SCHEMA_VERSION - 1);
    const res = openAs("worker", file);
    expect(res.status).not.toBe(0);
    expect(res.stderr).toContain(`expects ${LATEST_SCHEMA_VERSION}`);
    expect(res.stdout).not.toContain("opened");
    expect(versionOf(file)).toBe(LATEST_SCHEMA_VERSION - 1);
  }, 30_000);

  it("a worker opening a current database runs", () => {
    const file = databaseAt(LATEST_SCHEMA_VERSION);
    const res = openAs("worker", file);
    expect(res.stdout).toContain("opened");
    expect(res.status).toBe(0);
  }, 30_000);

  it("the API still migrates an older database", () => {
    const file = databaseAt(LATEST_SCHEMA_VERSION - 1);
    const res = openAs("api", file);
    expect(res.stdout).toContain("opened");
    expect(versionOf(file)).toBe(LATEST_SCHEMA_VERSION);
  }, 30_000);

  it("the repair worker is started with that role", () => {
    const src = readFileSync(join(apiRoot, "src/services/remediationQueue.ts"), "utf8");
    expect(src).toContain('env: { ...buildChildSpawnEnv(), FILE_AUDIT_DB_ROLE: "worker" }');
  });
});

describe("a database newer than the code", () => {
  it("old code on a newer database says so and keeps running", () => {
    const file = databaseAt(LATEST_SCHEMA_VERSION);
    const db = new Database(file);
    db.pragma(`user_version = ${LATEST_SCHEMA_VERSION + 1}`);
    db.close();
    const res = openAs("api", file);
    expect(res.stdout).toContain("opened");
    expect(res.stderr).toContain("An older version of the service is running on a newer database");
    expect(versionOf(file)).toBe(LATEST_SCHEMA_VERSION + 1);
  }, 30_000);

  it("/status and the health summary report it as degraded, by name", async () => {
    const db = new Database(":memory:");
    runMigrations(db);
    const make = (ahead: boolean) =>
      createStatusService({
        now: () => Date.now(),
        db: db as never,
        probes: {
          qpdf: async () => ({ ok: true, version: "11" }),
          verapdf: async () => ({ ok: true, version: "1" }),
          chromium: async () => ({ ok: true, version: "1" }),
        } as never,
        version: "0.0.0",
        startedAtMs: Date.now(),
        remediationEnabled: false,
        backupStatusFile: join(tmpdir(), "no-such-backup-status.json"),
        diskPath: tmpdir(),
        schemaAhead: () => ahead,
      });
    const ahead = make(true);
    expect((await ahead.getStatus()).degraded).toContain("schema_ahead");
    const summary = ahead.getHealthSummary();
    expect(summary.degraded).toContain("schema_ahead");
    expect(summary.systems.find((s) => s.id === "schema_ahead")).toMatchObject({
      label: "Database version",
      ok: false,
    });
    expect((await make(false).getStatus()).degraded).not.toContain("schema_ahead");
  });
});
