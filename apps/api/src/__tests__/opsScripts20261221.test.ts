/**
 * Operations scripts, from the review of 2026-12-21. Each runs for real
 * against a scratch folder, with stand-ins for the commands it calls.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";
import { countsFrom } from "../../../../scripts/testCounts";

const root = resolve(__dirname, "../../../..");
let box = "";
const tool = (name: string, body: string) => {
  const file = join(box, "bin", name);
  writeFileSync(file, `#!/bin/bash\n${body}\n`);
  chmodSync(file, 0o755);
};
const run = (script: string, env: Record<string, string>, input = "") =>
  spawnSync("bash", [join(root, "scripts", script)], {
    encoding: "utf8",
    input,
    env: { ...process.env, BOX: box, PATH: `${join(box, "bin")}:${process.env.PATH}`, ...env },
  });

beforeEach(() => {
  box = mkdtempSync(join(tmpdir(), "ops-scripts-"));
  mkdirSync(join(box, "bin"));
});
afterEach(() => rmSync(box, { recursive: true, force: true }));

describe("check-nginx-config.sh", () => {
  it("sends the FIXED message again when it was not accepted the first time", () => {
    tool("curl", 'echo sent >> "$BOX/mails"; cat "$BOX/answer"');
    writeFileSync(
      join(box, "env"),
      "RESEND_API_KEY=k\nREPORT_FROM=a@example.org\nREPORT_TO=b@example.org\n",
    );
    mkdirSync(join(box, "state"));
    writeFileSync(join(box, "state/state"), "failed 1\n");
    const check = (answer: string) => {
      writeFileSync(join(box, "answer"), answer);
      return run("check-nginx-config.sh", {
        NGINX_CHECK_CMD: "true",
        NGINX_CHECK_STATE_DIR: join(box, "state"),
        NGINX_CHECK_ENV_FILE: join(box, "env"),
      });
    };
    const state = () => readFileSync(join(box, "state/state"), "utf8").split(" ")[0];
    const mails = () => readFileSync(join(box, "mails"), "utf8").trim().split("\n").length;

    expect(check("500").status).toBe(0); // nginx is fine; only the mail failed
    expect(state()).toBe("failed");
    expect(check("200").status).toBe(0);
    expect(state()).toBe("ok");
    expect(mails()).toBe(2);
    check("200");
    expect(mails()).toBe(2); // told once
  });
});

// Needs the sqlite3 command, which macOS and the CI image both have.
describe("clear-fleet-data.sh", () => {
  it("backs up after the API has stopped, so a check recorded as it stops is in the backup", () => {
    const file = join(box, "audit.db");
    const db = new Database(file);
    db.exec(
      "CREATE TABLE audit_log (n); CREATE TABLE shared_reports (n); INSERT INTO audit_log VALUES (1), (2);",
    );
    db.close();
    tool("pm2", '[ "$1" = stop ] && sqlite3 "$DB_PATH" "INSERT INTO audit_log VALUES (3)"; exit 0');
    const r = run("clear-fleet-data.sh", { DB_PATH: file }, "yes\n");
    expect(r.status, r.stdout + r.stderr).toBe(0);
    const backup = readdirSync(box).find((f) => f.startsWith("audit.db.bak-"))!;
    expect(existsSync(join(box, backup))).toBe(true);
    const count = (f: string) => {
      const d = new Database(f, { readonly: true });
      const n = (d.prepare("SELECT COUNT(*) AS n FROM audit_log").get() as { n: number }).n;
      d.close();
      return n;
    };
    expect(count(file)).toBe(0);
    expect(count(join(box, backup))).toBe(3);
  });
});

describe("the test summary", () => {
  const E = String.fromCharCode(27);
  it("reads the counts through the color codes CI prints", () => {
    const line = (label: string, rest: string) => `${E}[2m ${label} ${E}[22m ${rest}\n`;
    const passed = (n: number) => `${E}[1m${E}[32m${n} passed${E}[39m${E}[22m`;
    expect(countsFrom(line("Test Files", passed(212)) + line("     Tests", passed(3775)))).toEqual({
      passed: 3775,
      failed: 0,
      total: 3775,
      files: 212,
    });
  });
  it("reads failures beside passes, and says nothing when there is no summary", () => {
    expect(
      countsFrom(" Test Files  1 failed | 4 passed (5)\n      Tests  2 failed | 30 passed (32)\n"),
    ).toEqual({ passed: 30, failed: 2, total: 32, files: 5 });
    expect(countsFrom("No projects matched the filters\n").passed).toBeNull();
  });
  it("a suite that reports no test has not passed", () => {
    const src = readFileSync(join(root, "scripts/test.ts"), "utf8");
    expect(src).toContain("result.ok = code === 0 && (result.passed ?? 0) > 0;");
  });
});
