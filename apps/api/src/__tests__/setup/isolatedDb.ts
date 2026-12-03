/**
 * Every test file gets a database of its own (2026-12-03).
 *
 * db/sqlite.ts opens DB_PATH — or ./data/audit.db, the developer's own
 * database — the first time anything imports it. A test that reached the
 * database without setting DB_PATH first wrote its rows into that file, so
 * the count of documents checked on a developer's machine grew with every
 * `pnpm test` and stopped meaning anything. Run before each test file (vitest
 * `setupFiles`), this points DB_PATH, and the data directory beside it, at a
 * new empty folder. A test that sets DB_PATH itself still wins: it runs after
 * this.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";

const dir = mkdtempSync(join(tmpdir(), "audit-test-db-"));
process.env.DB_PATH = join(dir, "audit.db");
// The daily activity export writes beside the repository unless told
// otherwise; a test that sets its own still wins.
process.env.ACTIVITY_LOG_DIR = join(dir, "logs");

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});
