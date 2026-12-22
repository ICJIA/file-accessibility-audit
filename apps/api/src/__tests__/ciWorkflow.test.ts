/**
 * `main` requires one check, "CI passed" (2026-12-22). It is only as good as
 * its list: a job missing from `needs` could fail without stopping anything,
 * and a gate dropped from the workflow would fail nothing at all.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../..");
const ci = fs.readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8");
const jobsText = ci.slice(ci.indexOf("\njobs:\n"));
const jobs = [...jobsText.matchAll(/^ {2}([a-z0-9_-]+):$/gm)].map((m) => m[1]!);
const passed = jobsText.slice(jobsText.indexOf("\n  passed:\n"));

describe("the CI workflow", () => {
  it('"CI passed" waits for every other job, and runs even when one failed', () => {
    const needs = /needs: \[([^\]]+)\]/
      .exec(passed)![1]!
      .split(",")
      .map((s) => s.trim());
    expect(needs.sort()).toEqual(jobs.filter((j) => j !== "passed").sort());
    expect(passed).toMatch(/name: CI passed\n\s+if: always\(\)/);
  });

  it("still runs every check", () => {
    // Written out on purpose: removing one is a decision, not an accident.
    for (const command of ["audit --prod --audit-level high", "lint", "format:check", "typecheck"])
      expect(ci).toContain(`run: pnpm ${command}\n`);
    for (const command of ["build", "test", "e2e", "encoding-invariance"])
      expect(ci).toContain(`run: pnpm ${command}\n`);
    expect(ci).toContain("run: pnpm office-encoding-invariance\n");
    expect(ci).toContain("script: synthetic-controls\n");
    expect(ci).toContain("script: synthetic-office-controls\n");
    expect(ci).toContain(
      "gate: [score-ledger, legal-basis, best-practice-basis, resave-invariance]\n",
    );
  });

  it("no step is allowed to fail quietly, and every action is pinned to a commit", () => {
    expect(ci).not.toMatch(/continue-on-error/);
    for (const [, ref] of ci.matchAll(/uses: \S+@(\S+)/g)) expect(ref).toMatch(/^[0-9a-f]{40}$/);
  });
});
