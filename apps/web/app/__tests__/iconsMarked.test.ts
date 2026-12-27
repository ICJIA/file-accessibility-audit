/**
 * Every inline icon says what it is to a screen reader: either it is
 * decorative (`aria-hidden="true"`), or it is a picture with a name
 * (`role="img"` and a label). One with neither may be read out as an unnamed
 * graphic, and is reported by IBM's Equal Access Checker as "A non-decorative
 * SVG element must have an accessible name" (WCAG 1.1.1; found by a11yblick on
 * /sample-report and /data-retention, 2026-12-27).
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const app = resolve(__dirname, "..");
const files = (readdirSync(app, { recursive: true }) as string[]).filter((f) => f.endsWith(".vue"));

describe("inline icons", () => {
  it("are each marked decorative or given a name", () => {
    const unmarked: string[] = [];
    let seen = 0;
    for (const file of files) {
      const src = readFileSync(resolve(app, file), "utf-8");
      for (const tag of src.matchAll(/<svg\b[^>]*>/g)) {
        seen++;
        const decorative = /\saria-hidden="true"/.test(tag[0]);
        const named = /\srole="img"/.test(tag[0]) && /\s:?aria-label(ledby)?=/.test(tag[0]);
        if (!decorative && !named)
          unmarked.push(`${file}:${src.slice(0, tag.index).split("\n").length}`);
      }
    }
    expect(seen).toBeGreaterThan(0);
    expect(unmarked).toEqual([]);
  });
});
