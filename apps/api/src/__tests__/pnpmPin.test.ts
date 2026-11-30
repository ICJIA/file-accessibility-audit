/**
 * pnpm is pinned in ONE place (2026-11-30). pnpm 11 stopped reading the
 * "pnpm" block in package.json, so the dependency overrides — each one a
 * security floor — were silently no longer applied by a newer pnpm. They now
 * live in pnpm-workspace.yaml, and package.json's "packageManager" names the
 * exact pnpm that CI, the server and every contributor run.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const pkg = JSON.parse(read("package.json")) as Record<string, unknown>;
const workspace = read("pnpm-workspace.yaml");

function yamlMap(text: string, key: string): Record<string, string> {
  const start = text.indexOf(`\n${key}:\n`);
  const out: Record<string, string> = {};
  if (start < 0) return out;
  for (const line of text.slice(start + key.length + 3).split("\n")) {
    const m = /^ {2}['"]?([^'":]+(?:@[^'":]+)?)['"]?:\s*['"]?([^'"]+?)['"]?\s*$/.exec(line);
    if (!m) {
      if (line.trim() === "" || line.startsWith("  ")) continue;
      break;
    }
    out[m[1]!] = m[2]!;
  }
  return out;
}

describe("pnpm is pinned in one place", () => {
  it("package.json names one exact pnpm 12 and no longer carries a pnpm settings block", () => {
    expect(String(pkg.packageManager)).toMatch(/^pnpm@12\.\d+\.\d+/);
    expect(pkg.pnpm).toBeUndefined();
  });

  it("the overrides in pnpm-workspace.yaml are the ones the lockfile was resolved with", () => {
    const declared = yamlMap(workspace, "overrides");
    const lock = read("pnpm-lock.yaml");
    const locked = yamlMap(lock.slice(lock.indexOf("\noverrides:\n")), "overrides");
    expect(Object.keys(declared).length).toBeGreaterThan(30);
    expect(locked).toEqual(declared);
  });

  it("the packages allowed to run build scripts are listed", () => {
    const allowed = yamlMap(workspace, "allowBuilds");
    for (const name of ["better-sqlite3", "esbuild", "puppeteer"]) {
      expect(allowed[name]).toBe("true");
    }
  });

  it("CI takes the version from package.json, not from its own number", () => {
    for (const wf of ["ci.yml", "prod-sentinels.yml"]) {
      const text = read(`.github/workflows/${wf}`);
      expect(text).toMatch(/pnpm\/action-setup@/);
      expect(text).not.toMatch(/pnpm\/action-setup@[^\n]*\n\s+with:\n\s+version:/);
    }
  });

  it("rebuild.sh stops before installing when the running pnpm is not the pinned major", () => {
    const sh = read("rebuild.sh");
    const check = sh.indexOf('_stage="pnpm-version"');
    const install = sh.indexOf("_run pnpm install --frozen-lockfile");
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(install);
    expect(sh).toMatch(/npm install -g pnpm@\$\{_pinned_pnpm%%\.\*\}/);
  });
});
