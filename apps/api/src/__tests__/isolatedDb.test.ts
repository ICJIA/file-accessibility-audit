/**
 * The tests never touch the developer's own database (2026-12-03).
 *
 * Before setup/isolatedDb.ts, route tests that reached the database without
 * setting DB_PATH wrote into apps/api/data/audit.db: five of them added three
 * rows to it in one run, so the local count of documents checked grew with
 * every `pnpm test`. This holds the wiring: the setup file is registered, and
 * the database and data directory a test sees are in a temporary folder.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { defaultDataDir } from "../services/dataDir.js";

describe("each test file has a database of its own", () => {
  it("is registered as a setup file", () => {
    const config = readFileSync(resolve(__dirname, "../../vitest.config.ts"), "utf8");
    expect(config).toMatch(/setupFiles:\s*\[\s*"\.\/src\/__tests__\/setup\/isolatedDb\.ts"\s*\]/);
  });

  it("puts the database and the data directory in a temporary folder", () => {
    const path = process.env.DB_PATH ?? "";
    expect(path).not.toBe("");
    expect(realpathSync(resolve(path, ".."))).toContain(realpathSync(tmpdir()));
    expect(resolve(defaultDataDir())).not.toBe(resolve("./data"));
    // The activity export too (red/blue 2026-12-03).
    expect(realpathSync(resolve(process.env.ACTIVITY_LOG_DIR!, ".."))).toBe(
      realpathSync(resolve(path, "..")),
    );
  });

  it("opens that database, not data/audit.db", async () => {
    const { default: db } = await import("../db/sqlite.js");
    expect(realpathSync(db.name)).toBe(realpathSync(process.env.DB_PATH!));
  });
});
