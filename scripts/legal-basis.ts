/**
 * scripts/legal-basis.ts — every point lost must name the law it broke.
 *
 *   pnpm legal-basis
 *
 * THE RULE (user decision, 2026-08-29): only WCAG 2.1 A/AA — the standard
 * ADA Title II and the Illinois IITAA name — may move a score. Everything
 * else is reported, never counted. This gate walks the whole corpus and
 * fails if ANY scored category sits below 100 without at least one failing
 * WCAG criterion attributed to it in the conformance verdict. A violation
 * means a deduction exists that the report itself cannot tie to the law —
 * the SiteImprove failure mode, caught mechanically.
 */
import fs from "node:fs";
import path from "node:path";
import { analyzeDocument } from "../apps/api/src/services/analyzer.js";
import {
  corpusFiles,
  describeError,
  judgeUnreadable,
  readUnreadableLedger,
  reportUnreadable,
  type Unreadable,
} from "./lib/corpus.js";

/** Floor for how many documents must actually analyse. See the check below. */
const MIN_DOCUMENTS = 120;

async function main() {
  const files = corpusFiles();

  const violations: Array<{ file: string; cat: string; score: number; firstFinding: string }> = [];
  let checked = 0;
  // A document that cannot be analysed is COUNTED and NAMED, never skipped in
  // silence (2026-12-04). This loop used to `catch { continue }`: an engine
  // that threw on most of the corpus left the gate green as long as 120
  // documents still got through, having said nothing about the rest.
  const unreadable: Unreadable[] = [];
  const analysed = new Set<string>();
  for (const f of files) {
    let r;
    try {
      r = await analyzeDocument(fs.readFileSync(f), path.basename(f));
    } catch (err) {
      unreadable.push({ file: path.basename(f), error: describeError(err) });
      continue;
    }
    checked++;
    analysed.add(path.basename(f));
    const conf = (r as any).conformance;
    const failing = new Set((conf?.failures ?? []).map((x: any) => x.category));
    for (const c of r.categories as any[]) {
      // A category the scorer reported as NOT ASSESSED (score null) may not
      // carry a confirmed WCAG failure: the report would be saying "we did
      // not assess this" and "this fails the law" about the same content.
      // Added 2026-08-31 — this gate skipped null scores entirely, and a
      // Word document that graded A while its verdict named a 1.3.1 Level A
      // failure passed every check in CI.
      if (c.score === null) {
        if (failing.has(c.id)) {
          violations.push({
            file: path.basename(f),
            cat: c.id,
            score: -1,
            firstFinding:
              "NOT ASSESSED, yet the verdict names a failing criterion for this category",
          });
        }
        continue;
      }
      if (c.score >= 100) {
        // THE CONVERSE (added 2026-09-01): a confirmed failing criterion
        // whose category lost nothing is the mirror-image violation — the
        // verdict says "does not meet WCAG 2.1" while every tile reads 100.
        // Found live: the malformed-lists rule asserted 1.3.1 against a
        // reading_order category no scorer ever deducts for.
        if (failing.has(c.id)) {
          violations.push({
            file: path.basename(f),
            cat: c.id,
            score: c.score,
            firstFinding: "scored 100, yet the verdict names a failing criterion for this category",
          });
        }
        continue;
      }
      if (!failing.has(c.id)) {
        const first = (c.findings ?? []).find(
          (x: string) =>
            typeof x === "string" && !x.startsWith("---") && !x.startsWith("  ") && x.trim(),
        );
        violations.push({
          file: path.basename(f),
          cat: c.id,
          score: c.score,
          firstFinding: String(first ?? "").slice(0, 90),
        });
      }
    }
  }

  // Every document that threw must be one a person has accepted as
  // unreadable (scripts/basis-unreadable.json); see scripts/lib/corpus.ts.
  const readable = reportUnreadable(
    judgeUnreadable(unreadable, analysed, readUnreadableLedger()),
    "legal-basis",
  );
  if (!readable) process.exitCode = 1;

  if (violations.length === 0) {
    // A FLOOR, not a formality (2026-08-31). With `controls/` empty, unbuilt,
    // or qpdf missing from the PATH this gate walked zero documents, found
    // zero violations, printed success and exited 0 — a green CI step proving
    // nothing. The corpus only ever grows; a sudden collapse is a broken
    // environment, not a clean bill.
    if (!readable) {
      console.log(
        `\nlegal-basis FAILED: ${checked} document(s) analysed with no violation, but the documents above could not be judged at all`,
      );
    } else if (checked < MIN_DOCUMENTS) {
      console.log(
        `only ${checked} document(s) could be analysed, below the floor of ${MIN_DOCUMENTS} — the corpus is missing or the pipeline is broken, so this gate proves nothing\n    (regenerate with: pnpm synthetic-controls && pnpm synthetic-office-controls)`,
      );
      process.exitCode = 1;
    } else {
      console.log(`EVERY POINT LOST NAMES THE LAW IT BROKE (${checked} documents)`);
    }
    return;
  }
  console.log(`${violations.length} deduction(s) with NO failing WCAG criterion behind them:\n`);
  const byCat = new Map<string, typeof violations>();
  for (const v of violations) {
    if (!byCat.has(v.cat)) byCat.set(v.cat, []);
    byCat.get(v.cat)!.push(v);
  }
  for (const [cat, list] of byCat) {
    console.log(`— ${cat} (${list.length} document(s)):`);
    for (const v of list.slice(0, 6)) {
      console.log(`    ${v.score}  ${v.file}`);
      console.log(`         ${v.firstFinding}`);
    }
    if (list.length > 6) console.log(`    ... and ${list.length - 6} more`);
  }
  process.exitCode = 1;
}
main();
