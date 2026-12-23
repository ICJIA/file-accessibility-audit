/**
 * Tests that need a program outside Node — Chromium, qpdf — skip themselves
 * on a machine that does not have it. That is right on a contributor's
 * laptop and wrong in CI: a runner that lost Chromium would skip the only
 * tests that drive a real browser, and the run would stay green.
 *
 * REQUIRE_TEST_TOOLS names the tools that MUST be present, as a
 * comma-separated list ("chromium,qpdf"). The CI workflow sets it on the
 * test step. Where it names a tool that is missing, `skipUnlessAvailable`
 * registers a test that FAILS in place of the skipped block, so the skip is
 * a red build and says why. Where it is unset, nothing changes.
 *
 * Usage:
 *     describe.skipIf(skipUnlessAvailable("chromium", chromiumAvailable))("…", () => { … });
 */
import { describe, it } from "vitest";

export type TestTool = "chromium" | "qpdf" | "bwrap";

/** The tools this environment has promised to have. */
export function requiredTools(env: NodeJS.ProcessEnv = process.env): Set<string> {
  return new Set(
    (env.REQUIRE_TEST_TOOLS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** What to do about a tool-gated block: run it, skip it, or fail the run. */
export function toolVerdict(
  tool: TestTool,
  available: boolean,
  env: NodeJS.ProcessEnv = process.env,
): "run" | "skip" | "fail" {
  if (available) return "run";
  return requiredTools(env).has(tool) ? "fail" : "skip";
}

export function missingToolMessage(tool: TestTool): string {
  return (
    `${tool} is not available, and REQUIRE_TEST_TOOLS says it must be. ` +
    `The tests that need ${tool} would have been skipped, and the run would have passed without them. ` +
    `Install ${tool} in this environment, or remove it from REQUIRE_TEST_TOOLS if that is really intended.`
  );
}

/**
 * For `describe.skipIf(...)`: true when the block must be skipped. If the
 * tool is missing but required, a failing test is registered first.
 */
export function skipUnlessAvailable(tool: TestTool, available: boolean): boolean {
  const verdict = toolVerdict(tool, available);
  if (verdict === "fail") {
    describe(`required tool: ${tool}`, () => {
      it(`${tool} is available in an environment that requires it`, () => {
        throw new Error(missingToolMessage(tool));
      });
    });
  }
  return verdict !== "run";
}
