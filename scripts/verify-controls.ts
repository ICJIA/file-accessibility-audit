/**
 * scripts/verify-controls.ts
 *
 * One-off verification harness. Runs the production PDF-analysis pipeline
 * against the before-and-after pair in `controls/` and prints a structured report:
 *
 *   pnpm tsx scripts/verify-controls.ts
 *
 * Not wired into CI. Not a test. Deliberately standalone so it can be run
 * ad-hoc when someone wants to sanity-check the engine against the known
 * pre/post remediation pair.
 */

import fs from "node:fs";
import path from "node:path";
import { analyzePDF } from "../apps/api/src/services/pdfAnalyzer.js";
import type { AnalysisResult } from "../apps/api/src/services/pdfAnalyzer.js";
import type { CategoryResult } from "../apps/api/src/services/scorer.js";
import { SCORING_PROFILES } from "../audit.config.js";

const CONTROLS_DIR = path.resolve(import.meta.dirname, "..", "controls");
const BASELINE = "FY_22_ICJIA_Annual_Report_7c7ba4f4f0.pdf";
const REMEDIATED = "FY_22_ICJIA_Annual_Report_7c7ba4f4f0-remediated.pdf";

const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const RESET = "\x1b[0m";
const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const YELLOW = "\x1b[33m";

interface InvariantResult {
  id: string;
  pass: boolean;
  reason: string;
}

function padRight(s: string, n: number): string {
  if (s.length >= n) return s;
  return s + " ".repeat(n - s.length);
}

function fmtScore(score: number | null): string {
  return score === null ? "N/A" : String(score);
}

function fmtDelta(a: number | null, b: number | null): string {
  if (a === null && b === null) return "—";
  if (a === null) return `N/A → ${b}`;
  if (b === null) return `${a} → N/A`;
  const d = b - a;
  const sign = d > 0 ? "+" : d < 0 ? "" : "±";
  return `${a} → ${b} (${sign}${d})`;
}

function categoryById(cats: CategoryResult[], id: string): CategoryResult | undefined {
  return cats.find((c) => c.id === id);
}

function printCategoryTable(title: string, cats: CategoryResult[]): void {
  console.log(`  ${BOLD}${title}${RESET}`);
  console.log(
    `  ${DIM}${padRight("id", 22)}${padRight("weight", 9)}${padRight(
      "score",
      7,
    )}${padRight("grade", 7)}severity${RESET}`,
  );
  for (const c of cats) {
    console.log(
      `  ${padRight(c.id, 22)}${padRight(
        (c.weight * 100).toFixed(1) + "%",
        9,
      )}${padRight(fmtScore(c.score), 7)}${padRight(c.grade ?? "—", 7)}${c.severity ?? "—"}`,
    );
  }
}

async function main(): Promise<void> {
  console.log(`${BOLD}PDF Accessibility Engine — Controls Verification${RESET}\n`);

  // --- Load fixtures ------------------------------------------------------
  const baselinePath = path.join(CONTROLS_DIR, BASELINE);
  const remediatedPath = path.join(CONTROLS_DIR, REMEDIATED);

  for (const p of [baselinePath, remediatedPath]) {
    if (!fs.existsSync(p)) {
      console.error(`${RED}FATAL:${RESET} fixture missing at ${p}`);
      process.exit(1);
    }
  }

  const baselineBuf = fs.readFileSync(baselinePath);
  const remediatedBuf = fs.readFileSync(remediatedPath);

  // --- Run engine ---------------------------------------------------------
  let baseline: AnalysisResult;
  let remediated: AnalysisResult;

  try {
    console.log(`${DIM}Analyzing baseline:    ${BASELINE}${RESET}`);
    baseline = await analyzePDF(baselineBuf, BASELINE);
    console.log(`${DIM}Analyzing remediated:  ${REMEDIATED}${RESET}\n`);
    remediated = await analyzePDF(remediatedBuf, REMEDIATED);
  } catch (err) {
    console.error(`${RED}FATAL:${RESET} analyzePDF threw — pipeline is broken.`);
    console.error(err);
    process.exit(2);
  }

  // --- Per-fixture report -------------------------------------------------
  for (const [label, r] of [
    ["BASELINE", baseline],
    ["REMEDIATED", remediated],
  ] as const) {
    console.log(`${BOLD}── ${label}: ${r.filename}${RESET}`);
    console.log(`  ${DIM}pages:${RESET} ${r.pageCount}   ${DIM}isScanned:${RESET} ${r.isScanned}`);
    console.log(
      `  ${DIM}Overall:${RESET} ${r.scoreProfiles.strict.overallScore}/100 (${r.scoreProfiles.strict.grade})`,
    );
    if (r.warnings.length > 0) {
      console.log(`  ${YELLOW}warnings:${RESET}`);
      for (const w of r.warnings) console.log(`    - ${w}`);
    }
    console.log();
    printCategoryTable("Categories", r.scoreProfiles.strict.categories);
    console.log();
  }

  // --- Comparative delta --------------------------------------------------
  console.log(`${BOLD}── Comparative Delta (baseline → remediated)${RESET}`);
  console.log(`  ${DIM}${padRight("category", 22)}score${RESET}`);
  const categoryIds = baseline.scoreProfiles.strict.categories.map((c) => c.id);
  for (const id of categoryIds) {
    const bStrict = categoryById(baseline.scoreProfiles.strict.categories, id);
    const rStrict = categoryById(remediated.scoreProfiles.strict.categories, id);
    console.log(`  ${padRight(id, 22)}${fmtDelta(bStrict?.score ?? null, rStrict?.score ?? null)}`);
  }
  console.log();

  // --- Invariants ---------------------------------------------------------
  const invariants: InvariantResult[] = [];

  const inv = (id: string, pass: boolean, reason: string): void => {
    invariants.push({ id, pass, reason });
  };

  // 1. pipeline-no-errors
  const allWarnings = [...baseline.warnings, ...remediated.warnings];
  inv(
    "pipeline-no-errors",
    allWarnings.length === 0,
    allWarnings.length === 0
      ? "no warnings on either fixture"
      : `warnings: ${allWarnings.join(" | ")}`,
  );

  // 2. one-profile: the second ("Practical") profile was retired in v1.21.
  //    Its slot is still sent, holding the same result, for older consumers.
  const sameProfile = [baseline, remediated].every(
    (r) => JSON.stringify(r.scoreProfiles.remediation) === JSON.stringify(r.scoreProfiles.strict),
  );
  inv(
    "one-profile",
    sameProfile,
    sameProfile ? "the retired slot repeats the strict result" : "the two slots disagree",
  );

  // 3. scores-in-range
  const allScores: Array<{ file: string; profile: string; cat: string; score: number | null }> = [];
  for (const [file, r] of [
    ["baseline", baseline],
    ["remediated", remediated],
  ] as const) {
    for (const c of r.scoreProfiles.strict.categories) {
      allScores.push({ file, profile: "strict", cat: c.id, score: c.score });
    }
  }
  const outOfRange = allScores.filter(
    (s) => s.score !== null && (!Number.isInteger(s.score) || s.score < 0 || s.score > 100),
  );
  inv(
    "scores-in-range",
    outOfRange.length === 0,
    outOfRange.length === 0
      ? `checked ${allScores.length} scores, all in [0..100] or null`
      : `out of range: ${outOfRange.map((s) => `${s.file}/${s.profile}/${s.cat}=${s.score}`).join(", ")}`,
  );

  // 4. weights-match-config
  const mismatches: string[] = [];
  for (const [file, r] of [
    ["baseline", baseline],
    ["remediated", remediated],
  ] as const) {
    for (const c of r.scoreProfiles.strict.categories) {
      const expected = (SCORING_PROFILES.strict.weights as Record<string, number>)[c.id];
      if (expected === undefined || Math.abs(expected - c.weight) > 1e-9) {
        mismatches.push(`${file}/strict/${c.id}: got ${c.weight}, expected ${expected}`);
      }
    }
  }
  inv(
    "weights-match-config",
    mismatches.length === 0,
    mismatches.length === 0
      ? "every returned weight matches SCORING_PROFILES"
      : mismatches.join(" | "),
  );

  // Helper for per-category invariants.
  const bStrictCats = baseline.scoreProfiles.strict.categories;
  const rStrictCats = remediated.scoreProfiles.strict.categories;

  // 5. bookmarks-improved (short documents may be N/A; these have 37 pages, so
  //    bookmarks apply).
  const bBookStrict = categoryById(bStrictCats, "bookmarks")?.score ?? null;
  const rBookStrict = categoryById(rStrictCats, "bookmarks")?.score ?? null;
  const bookImproved =
    (rBookStrict ?? -1) >= (bBookStrict ?? -1) &&
    ((bBookStrict === null && rBookStrict !== null) ||
      (bBookStrict !== null && rBookStrict !== null && rBookStrict >= bBookStrict));
  inv(
    "bookmarks-improved",
    bookImproved,
    `strict: ${fmtScore(bBookStrict)} → ${fmtScore(rBookStrict)}`,
  );

  // 6. alt-text-improved
  const bAltStrict = categoryById(bStrictCats, "alt_text")?.score ?? null;
  const rAltStrict = categoryById(rStrictCats, "alt_text")?.score ?? null;
  const altImproved =
    (bAltStrict === null && rAltStrict !== null) ||
    (bAltStrict !== null && rAltStrict !== null && rAltStrict >= bAltStrict);
  inv(
    "alt-text-improved",
    altImproved,
    `strict: ${fmtScore(bAltStrict)} → ${fmtScore(rAltStrict)}`,
  );

  // 7. heading-strict-still-failing (<50 on both)
  const bHeadStrict = categoryById(bStrictCats, "heading_structure")?.score ?? null;
  const rHeadStrict = categoryById(rStrictCats, "heading_structure")?.score ?? null;
  const headLow =
    bHeadStrict !== null && rHeadStrict !== null && bHeadStrict < 50 && rHeadStrict < 50;
  inv(
    "heading-strict-still-failing",
    headLow,
    `strict: ${fmtScore(bHeadStrict)} → ${fmtScore(rHeadStrict)}  (expected < 50 on both)`,
  );

  // 8. table-strict-still-failing (<70 on both)
  const bTblStrict = categoryById(bStrictCats, "table_markup")?.score ?? null;
  const rTblStrict = categoryById(rStrictCats, "table_markup")?.score ?? null;
  const tblLow = bTblStrict !== null && rTblStrict !== null && bTblStrict < 70 && rTblStrict < 70;
  inv(
    "table-strict-still-failing",
    tblLow,
    `strict: ${fmtScore(bTblStrict)} → ${fmtScore(rTblStrict)}  (expected < 70 on both)`,
  );

  // 9. categories-count: every weighted category, once, and nothing unknown.
  //    PDF/UA is reported, never scored, so it must not be among them.
  const weights = SCORING_PROFILES.strict.weights as Record<string, number>;
  const weighted = Object.keys(weights).filter((id) => weights[id]! > 0);
  const countOk = [bStrictCats, rStrictCats].every((cats) => {
    const ids = cats.map((c) => c.id as string);
    return (
      new Set(ids).size === ids.length &&
      weighted.every((id) => ids.includes(id)) &&
      ids.every((id) => id in weights) &&
      !ids.includes("pdf_ua_compliance")
    );
  });
  inv(
    "categories-count",
    countOk,
    `${bStrictCats.length} / ${rStrictCats.length} categories, ${weighted.length} of them weighted`,
  );

  // --- Print invariants ---------------------------------------------------
  console.log(`${BOLD}── Rule Validation${RESET}`);
  let passCount = 0;
  for (const i of invariants) {
    const tag = i.pass ? `${GREEN}PASS${RESET}` : `${RED}FAIL${RESET}`;
    console.log(`  [${tag}] ${padRight(i.id, 30)} ${i.reason}`);
    if (i.pass) passCount++;
  }
  console.log();
  const verdict =
    passCount === invariants.length
      ? `${GREEN}${BOLD}engine produces valid scores${RESET}`
      : `${RED}${BOLD}engine has issues — see FAIL rows above${RESET}`;
  console.log(
    `${BOLD}Summary:${RESET} ${passCount}/${invariants.length} invariants passed — ${verdict}`,
  );

  if (passCount !== invariants.length) {
    process.exitCode = 3;
  }
}

main().catch((err) => {
  console.error(`${RED}Unhandled error:${RESET}`, err);
  process.exit(4);
});
