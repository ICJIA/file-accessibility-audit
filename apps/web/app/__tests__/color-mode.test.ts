import "./test-helpers";
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

// ---------------------------------------------------------------------------
// What is NOT here any more (2026-12-04)
// ---------------------------------------------------------------------------
// Nine contrast tests computed ratios on two tables of hex values typed into
// this file ("from main.css"), so a change to main.css could not fail them,
// and two more only checked that main.css mentioned some variable names. The
// real tokens, parsed from main.css for both themes, are tested in
// accessibility.test.ts ("WCAG 2.1 colour contrast of the real tokens"); a
// token that is missing fails there by name.
//
// The default layout's toggle is tested mounted, in layoutBehaviour.test.ts.

// ---------------------------------------------------------------------------
// Color Mode Toggle Present
// ---------------------------------------------------------------------------
describe("Color Mode Toggle", () => {
  it("shared report page contains a color mode toggle button", () => {
    const content = readFileSync(resolve(__dirname, "..", "pages/report/[id].vue"), "utf-8");
    expect(content).toContain("toggleColorMode");
    expect(content).toContain("useColorMode");
  });
});

// ---------------------------------------------------------------------------
// No Hardcoded Dark Colors in Templates
// ---------------------------------------------------------------------------
describe("No hardcoded dark-only colors in templates", () => {
  const sourceFiles = [
    "components/DropZone.vue",
    "components/ScoreCard.vue",
    "components/ReportContent.vue",
    "components/ProcessingOverlay.vue",
    "layouts/default.vue",
    "pages/index.vue",
    "pages/report/[id].vue",
  ];

  for (const file of sourceFiles) {
    it(`${file} does not use hardcoded bg-[#111111]`, () => {
      const content = readFileSync(resolve(__dirname, "..", file), "utf-8");
      const templateMatch = content.match(/<template>([\s\S]*?)<\/template>/);
      if (templateMatch) {
        expect(templateMatch[1]).not.toContain("bg-[#111111]");
      }
    });

    it(`${file} does not use hardcoded bg-[#0a0a0a]`, () => {
      const content = readFileSync(resolve(__dirname, "..", file), "utf-8");
      const templateMatch = content.match(/<template>([\s\S]*?)<\/template>/);
      if (templateMatch) {
        expect(templateMatch[1]).not.toContain("bg-[#0a0a0a]");
      }
    });

    it(`${file} does not use hardcoded border-[#222222]`, () => {
      const content = readFileSync(resolve(__dirname, "..", file), "utf-8");
      const templateMatch = content.match(/<template>([\s\S]*?)<\/template>/);
      if (templateMatch) {
        expect(templateMatch[1]).not.toContain("border-[#222222]");
      }
    });

    it(`${file} does not use text-neutral-400 (should use CSS var)`, () => {
      const content = readFileSync(resolve(__dirname, "..", file), "utf-8");
      const templateMatch = content.match(/<template>([\s\S]*?)<\/template>/);
      if (templateMatch) {
        expect(templateMatch[1]).not.toContain("text-neutral-400");
      }
    });
  }
});

// ---------------------------------------------------------------------------
// Branding Config
// ---------------------------------------------------------------------------
describe("Branding Configuration", () => {
  it("audit.config.ts includes DEFAULT_COLOR_MODE", () => {
    const content = readFileSync(resolve(__dirname, "../../../../audit.config.ts"), "utf-8");
    expect(content).toContain("DEFAULT_COLOR_MODE");
    expect(content).toContain("'dark'");
  });

  it("nuxt.config.ts configures colorMode", () => {
    const content = readFileSync(resolve(__dirname, "../../nuxt.config.ts"), "utf-8");
    expect(content).toContain("colorMode");
    expect(content).toContain("DEFAULT_COLOR_MODE");
  });
});
