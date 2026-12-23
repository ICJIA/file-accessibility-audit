/**
 * A tool-gated test block that is skipped where the tool is REQUIRED must
 * turn the run red (helpers/requiredTools.ts). CI sets
 * REQUIRE_TEST_TOOLS=chromium,qpdf,bwrap on its test step.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { missingToolMessage, requiredTools, toolVerdict } from "./helpers/requiredTools.js";

describe("toolVerdict", () => {
  it("a tool that is present always runs", () => {
    expect(toolVerdict("chromium", true, {})).toBe("run");
    expect(toolVerdict("chromium", true, { REQUIRE_TEST_TOOLS: "chromium" })).toBe("run");
  });

  it("a missing tool is a skip where nothing requires it", () => {
    expect(toolVerdict("chromium", false, {})).toBe("skip");
    expect(toolVerdict("chromium", false, { REQUIRE_TEST_TOOLS: "" })).toBe("skip");
    expect(toolVerdict("chromium", false, { REQUIRE_TEST_TOOLS: "qpdf" })).toBe("skip");
  });

  it("a missing tool is a FAILURE where it is required", () => {
    expect(toolVerdict("chromium", false, { REQUIRE_TEST_TOOLS: "chromium,qpdf" })).toBe("fail");
    expect(toolVerdict("qpdf", false, { REQUIRE_TEST_TOOLS: "chromium,qpdf" })).toBe("fail");
    expect(toolVerdict("qpdf", false, { REQUIRE_TEST_TOOLS: " QPDF , chromium " })).toBe("fail");
  });

  it("the list is read as names, not as a substring", () => {
    expect([...requiredTools({ REQUIRE_TEST_TOOLS: "chromium, qpdf,," })].sort()).toEqual([
      "chromium",
      "qpdf",
    ]);
    expect(toolVerdict("qpdf", false, { REQUIRE_TEST_TOOLS: "notqpdf" })).toBe("skip");
  });

  it("the failure says which tool, and that tests would have been skipped", () => {
    expect(missingToolMessage("chromium")).toMatch(/chromium is not available/);
    expect(missingToolMessage("chromium")).toMatch(/would have been skipped/);
  });
});

describe("the wiring", () => {
  const root = resolve(__dirname, "../../../..");

  it("CI requires every tool on the step that runs the tests", () => {
    const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");
    const testStep =
      /- name: Test\n(?:\s+#.*\n)*\s+env:\n\s+REQUIRE_TEST_TOOLS: (\S+)\n\s+run: pnpm test\n/.exec(
        ci,
      );
    expect(testStep, "the Test step sets REQUIRE_TEST_TOOLS and runs pnpm test").not.toBeNull();
    expect(testStep![1]!.split(",").sort()).toEqual(["bwrap", "chromium", "qpdf"]);
    // And all are installed before that step runs.
    const before = ci.slice(0, testStep!.index);
    expect(before).toMatch(/apt-get install -y -q qpdf/);
    expect(before).toMatch(/puppeteer browsers install chrome/);
    expect(before).toMatch(/run: sudo bash scripts\/setup-isolation\.sh/);
  });

  it("every tool-gated block in the API tests goes through skipUnlessAvailable", () => {
    // A new `describe.skipIf(!somethingAvailable)` would bring the silent
    // skip back. rebuildScript.test.ts gates on bash and git, which every
    // environment that can run this suite has; it is the one exception.
    const dir = resolve(root, "apps/api/src/__tests__");
    const hits = execFileSync(
      "grep",
      ["-rnE", "\\.(skipIf|runIf)\\(", dir, "--include=*.test.ts"],
      { encoding: "utf8" },
    )
      .trim()
      .split("\n")
      .filter((line) => !line.includes("rebuildScript.test.ts"))
      .filter((line) => !line.includes("requiredTools.test.ts"))
      // A platform gate is not a tool gate: the code under test exists on one
      // platform only, and CI runs on it.
      .filter((line) => !/runIf\(process\.platform === "linux"\)/.test(line))
      // findingCodes.test.ts skips its trap check where the generated traps
      // are absent, and has a switch of its own that turns that skip into a
      // failure (REQUIRE_TRAP_DOCUMENTS=1).
      .filter((line) => !line.includes("skipIf(!TRAPS_PRESENT && !TRAPS_REQUIRED)"));
    expect(hits.length).toBeGreaterThan(0);
    for (const line of hits) {
      expect(line, "a skipIf that is not routed through skipUnlessAvailable").toMatch(
        /skipIf\(skipUnlessAvailable\("(chromium|qpdf|bwrap)", \w+\)\)/,
      );
    }
  });

  it("a required but missing tool really fails a run (a child vitest, with the tool reported missing)", () => {
    // The whole mechanism, end to end: a throwaway test file whose block is
    // gated on a tool that is "missing", run once without the requirement
    // (exit 0, block skipped) and once with it (exit 1, naming the tool).
    const run = (env: Record<string, string>) => {
      try {
        const out = execFileSync(
          "pnpm",
          ["exec", "vitest", "run", "src/__tests__/fixtures/requiredToolsProbe.test.ts"],
          {
            cwd: resolve(root, "apps/api"),
            encoding: "utf8",
            env: {
              ...process.env,
              REQUIRE_TEST_TOOLS: "",
              REQUIRED_TOOLS_PROBE_MISSING: "1",
              ...env,
            },
            stdio: ["ignore", "pipe", "pipe"],
          },
        );
        return { code: 0, out };
      } catch (err) {
        const e = err as { status?: number; stdout?: string; stderr?: string };
        return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
      }
    };
    const relaxed = run({});
    expect(relaxed.code, relaxed.out).toBe(0);
    expect(relaxed.out).toMatch(/1 skipped/);

    const required = run({ REQUIRE_TEST_TOOLS: "chromium" });
    expect(required.code).not.toBe(0);
    expect(required.out).toMatch(
      /chromium is not available, and REQUIRE_TEST_TOOLS says it must be/,
    );
  }, 120_000);
});
