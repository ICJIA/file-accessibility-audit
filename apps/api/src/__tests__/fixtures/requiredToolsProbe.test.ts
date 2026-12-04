/**
 * Not part of the suite's meaning: a stand-in for a tool-gated test file,
 * run as a child process by requiredTools.test.ts with
 * REQUIRED_TOOLS_PROBE_MISSING=1, which makes it report Chromium as missing.
 * Its gated block is then skipped — unless REQUIRE_TEST_TOOLS names chromium,
 * when the run must fail.
 *
 * In an ordinary run of the suite the variable is unset, the "tool" is
 * present, and both tests simply pass.
 */
import { describe, it, expect } from "vitest";
import { skipUnlessAvailable } from "../helpers/requiredTools.js";

const chromiumAvailable = process.env.REQUIRED_TOOLS_PROBE_MISSING !== "1";

describe.skipIf(skipUnlessAvailable("chromium", chromiumAvailable))("needs the tool", () => {
  it("would use the tool", () => {
    expect(true).toBe(true);
  });
});

describe("needs nothing", () => {
  it("runs everywhere", () => {
    expect(skipUnlessAvailable("chromium", true)).toBe(false);
  });
});
