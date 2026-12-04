/**
 * scripts/lib/ledgerLog.ts — a written reason for every re-blessing of the
 * score ledger.
 *
 * `pnpm score-ledger --bless` rewrites every row of scripts/score-ledger.json
 * from whatever the engine says today. The ledger exists so that no score
 * moves without a deliberate decision, and the only thing standing between
 * that and "bless until green" was a person remembering to look at the diff:
 * the ledger was re-blessed in 52 commits.
 *
 * Now:
 *   - `--bless` refuses to run without `--reason "<why the scores moved>"`;
 *   - each bless appends one entry to scripts/score-ledger-log.json — the
 *     date, the reason, how many rows were added, removed and changed, every
 *     grade that moved (old → new), and the SHA-256 of the ledger it wrote;
 *   - the verify run and a unit test (scoreLedgerLog.test.ts) both fail when
 *     the ledger's content is not the content the newest entry recorded. An
 *     edit by hand, or a bless by an older copy of the script, cannot land
 *     without an entry that says what moved and why.
 *
 * The log is a record for review, not a secret: a person CAN write an entry
 * by hand. What they can no longer do is change the ledger and leave no
 * statement at all.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const LEDGER_LOG_PATH = path.join(import.meta.dirname, "..", "score-ledger-log.json");

/** The shortest reason accepted. "fix" explains nothing to a reviewer. */
export const MIN_REASON_LENGTH = 20;
/** Grade moves listed in full in one entry; beyond this only the count is kept. */
export const MAX_GRADE_MOVES_LISTED = 60;

export interface LedgerRowLike {
  score?: number;
  grade?: string;
  categories?: Record<string, string>;
  error?: string;
}

export interface GradeMove {
  file: string;
  from: string;
  to: string;
}

export interface LedgerLogEntry {
  date: string;
  reason: string;
  /** Rows in the ledger after this bless. */
  rows: number;
  rowsAdded: number;
  rowsRemoved: number;
  /** Rows present before and after whose score, grade, categories or error differ. */
  rowsChanged: number;
  /** Rows whose GRADE differs, however many are listed below. */
  gradesChanged: number;
  gradeMoves: GradeMove[];
  /** SHA-256 of scripts/score-ledger.json exactly as this bless wrote it. */
  ledgerSha256: string;
}

export interface LedgerLog {
  "//": string;
  entries: LedgerLogEntry[];
}

export const LOG_NOTE =
  'One entry per re-blessing of scripts/score-ledger.json, newest LAST. Written by `pnpm score-ledger --bless --reason "<why the scores moved>"`; scoreLedgerLog.test.ts and `pnpm score-ledger` fail when the ledger\'s content is not the one the newest entry recorded. See scripts/lib/ledgerLog.ts.';

export function sha256(text: string | Buffer): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

/**
 * The text after `--reason`, or an error to print. Accepts `--reason "text"`
 * and `--reason=text`.
 */
export function parseReason(argv: readonly string[]): { reason: string } | { error: string } {
  let raw: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--reason") raw = argv[i + 1];
    else if (a.startsWith("--reason=")) raw = a.slice("--reason=".length);
  }
  const usage =
    '\n    pnpm score-ledger --bless --reason "<what changed in the engine, and why the scores that moved are now right>"';
  if (raw === undefined || raw.startsWith("--")) {
    return {
      error: `--bless needs --reason: every re-blessing of the ledger is recorded with why the scores moved.${usage}`,
    };
  }
  const reason = raw.replace(/\s+/g, " ").trim();
  if (reason.length < MIN_REASON_LENGTH) {
    return {
      error: `the reason is too short (${reason.length} characters; at least ${MIN_REASON_LENGTH}). Say what changed and why the new scores are right.${usage}`,
    };
  }
  return { reason };
}

const rowKey = (r: LedgerRowLike | undefined): string =>
  r === undefined
    ? ""
    : JSON.stringify([
        r.score ?? null,
        r.grade ?? null,
        r.error ?? null,
        Object.entries(r.categories ?? {}).sort(([a], [b]) => a.localeCompare(b)),
      ]);

/** What a bless changed, row by row. A refused file has no grade: "error". */
export function summarizeBless(
  before: Record<string, LedgerRowLike>,
  after: Record<string, LedgerRowLike>,
): Pick<
  LedgerLogEntry,
  "rows" | "rowsAdded" | "rowsRemoved" | "rowsChanged" | "gradesChanged" | "gradeMoves"
> {
  const gradeOf = (r: LedgerRowLike) => r.grade ?? (r.error !== undefined ? "error" : "none");
  let rowsAdded = 0;
  let rowsChanged = 0;
  const moves: GradeMove[] = [];
  for (const file of Object.keys(after).sort()) {
    const was = before[file];
    const now = after[file]!;
    if (was === undefined) {
      rowsAdded++;
      continue;
    }
    if (rowKey(was) !== rowKey(now)) rowsChanged++;
    if (gradeOf(was) !== gradeOf(now)) moves.push({ file, from: gradeOf(was), to: gradeOf(now) });
  }
  const rowsRemoved = Object.keys(before).filter((f) => !(f in after)).length;
  return {
    rows: Object.keys(after).length,
    rowsAdded,
    rowsRemoved,
    rowsChanged,
    gradesChanged: moves.length,
    gradeMoves: moves.slice(0, MAX_GRADE_MOVES_LISTED),
  };
}

export function readLedgerLog(file: string = LEDGER_LOG_PATH): LedgerLog {
  if (!fs.existsSync(file)) return { "//": LOG_NOTE, entries: [] };
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<LedgerLog>;
  return { "//": LOG_NOTE, entries: parsed.entries ?? [] };
}

export function appendLedgerLog(entry: LedgerLogEntry, file: string = LEDGER_LOG_PATH): void {
  const log = readLedgerLog(file);
  log.entries.push(entry);
  fs.writeFileSync(file, `${JSON.stringify(log, null, 2)}\n`);
}

/**
 * Null when the ledger text is the one the newest log entry recorded;
 * otherwise the sentence to print.
 */
export function ledgerLogProblem(ledgerText: string | Buffer, log: LedgerLog): string | null {
  const newest = log.entries[log.entries.length - 1];
  if (!newest) {
    return "scripts/score-ledger-log.json has no entry: the ledger has never been blessed with a recorded reason";
  }
  const actual = sha256(ledgerText);
  if (actual === newest.ledgerSha256) return null;
  return (
    `scripts/score-ledger.json is not the ledger the newest log entry recorded ` +
    `(entry of ${newest.date}: ${newest.ledgerSha256.slice(0, 12)}…, file: ${actual.slice(0, 12)}…). ` +
    `The ledger was changed without a recorded reason — edited by hand, or blessed by a copy of the script that does not write the log. ` +
    `Re-bless it properly: pnpm score-ledger --bless --reason "<why the scores moved>"`
  );
}
