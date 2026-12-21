import { stripVTControlCharacters } from "node:util";

export interface TestCounts {
  passed: number | null;
  failed: number | null;
  total: number | null;
  files: number | null;
}

/**
 * The counts in a vitest summary; null for one that is not there. CI prints
 * the summary in color, and the color codes sit between the words, so until
 * 2026-12-21 every CI run ended in a green "0 tests passed across 0 files".
 */
export function countsFrom(output: string): TestCounts {
  const plain = stripVTControlCharacters(output);
  const count = (label: string, word: string): number | null => {
    const line = new RegExp(`^.*\\b${label}\\s+(.*)$`, "m").exec(plain)?.[1];
    const n = line === undefined ? undefined : new RegExp(`(\\d+)\\s+${word}`).exec(line)?.[1];
    return n === undefined ? null : Number(n);
  };
  const both = (label: string): [number, number] | null => {
    const passed = count(label, "passed");
    const failed = count(label, "failed");
    return passed === null && failed === null ? null : [passed ?? 0, failed ?? 0];
  };
  const tests = both("Tests");
  const files = both("Test Files");
  return {
    passed: tests?.[0] ?? null,
    failed: tests?.[1] ?? null,
    total: tests ? tests[0] + tests[1] : null,
    files: files ? files[0] + files[1] : null,
  };
}
