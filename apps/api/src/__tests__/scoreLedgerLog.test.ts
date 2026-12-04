/**
 * The score ledger cannot change without a recorded reason.
 *
 * scripts/score-ledger.json pins every control document's score. `--bless`
 * rewrites all of it from whatever the engine says today, and for 52 commits
 * the only guard was a person remembering to read the diff. Now a bless must
 * carry `--reason`, each one is appended to scripts/score-ledger-log.json
 * with what moved, and THIS TEST fails when the ledger on disk is not the
 * ledger the newest entry recorded — a hand edit, or a bless made by a copy
 * of the script that writes no entry.
 *
 * To fix a failure here, do not edit the hash. Re-bless:
 *     pnpm score-ledger --bless --reason "<why the scores moved>"
 */
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  appendLedgerLog,
  ledgerLogProblem,
  parseReason,
  readLedgerLog,
  sha256,
  summarizeBless,
  MAX_GRADE_MOVES_LISTED,
  MIN_REASON_LENGTH,
} from "../../../../scripts/lib/ledgerLog.ts";

const ROOT = resolve(__dirname, "../../../..");
const LEDGER = resolve(ROOT, "scripts/score-ledger.json");

describe("the ledger on disk is the ledger its log recorded", () => {
  it("the newest log entry's hash is the hash of scripts/score-ledger.json", () => {
    const log = readLedgerLog();
    expect(log.entries.length).toBeGreaterThan(0);
    const newest = log.entries[log.entries.length - 1]!;
    expect(
      sha256(readFileSync(LEDGER)),
      'scripts/score-ledger.json changed without a log entry. Re-bless with: pnpm score-ledger --bless --reason "<why the scores moved>"',
    ).toBe(newest.ledgerSha256);
    expect(ledgerLogProblem(readFileSync(LEDGER), log)).toBeNull();
  });

  it("the newest entry describes the ledger it points at", () => {
    const newest = readLedgerLog().entries.at(-1)!;
    const ledger = JSON.parse(readFileSync(LEDGER, "utf8")) as { entries: Record<string, unknown> };
    expect(newest.rows).toBe(Object.keys(ledger.entries).length);
  });

  it("every entry has a date, a real reason, its counts and a hash; dates never go backwards", () => {
    const { entries } = readLedgerLog();
    let previous = "";
    for (const e of entries) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.date >= previous, `${e.date} follows ${previous}`).toBe(true);
      previous = e.date;
      expect(e.reason.trim().length).toBeGreaterThanOrEqual(MIN_REASON_LENGTH);
      expect(e.ledgerSha256).toMatch(/^[a-f0-9]{64}$/);
      for (const n of [e.rows, e.rowsAdded, e.rowsRemoved, e.rowsChanged, e.gradesChanged]) {
        expect(Number.isInteger(n) && n >= 0).toBe(true);
      }
      expect(e.gradeMoves.length).toBeLessThanOrEqual(e.gradesChanged);
      for (const m of e.gradeMoves) expect(m.from).not.toBe(m.to);
    }
  });
});

describe("ledgerLogProblem", () => {
  const entry = (text: string) => ({
    date: "2026-12-04",
    reason: "a reason long enough to count",
    rows: 1,
    rowsAdded: 0,
    rowsRemoved: 0,
    rowsChanged: 0,
    gradesChanged: 0,
    gradeMoves: [],
    ledgerSha256: sha256(text),
  });

  it("no problem when the text is the recorded one", () => {
    expect(
      ledgerLogProblem("ledger v1\n", { "//": "", entries: [entry("ledger v1\n")] }),
    ).toBeNull();
  });

  it("ONE changed character is a problem, and the sentence says how to fix it", () => {
    const problem = ledgerLogProblem("ledger v2\n", { "//": "", entries: [entry("ledger v1\n")] });
    expect(problem).toMatch(/not the ledger the newest log entry recorded/);
    expect(problem).toMatch(/pnpm score-ledger --bless --reason/);
  });

  it("only the NEWEST entry counts: matching an older one is still a problem", () => {
    const log = { "//": "", entries: [entry("old\n"), entry("new\n")] };
    expect(ledgerLogProblem("new\n", log)).toBeNull();
    expect(ledgerLogProblem("old\n", log)).not.toBeNull();
  });

  it("an empty log is a problem", () => {
    expect(ledgerLogProblem("x", { "//": "", entries: [] })).toMatch(/no entry/);
  });
});

describe("parseReason", () => {
  it('accepts --reason "text" and --reason=text', () => {
    expect(
      parseReason(["--bless", "--reason", "Table headers in row two now count as headers"]),
    ).toEqual({
      reason: "Table headers in row two now count as headers",
    });
    expect(parseReason(["--reason=Table headers in row two now count", "--bless"])).toEqual({
      reason: "Table headers in row two now count",
    });
  });

  it("collapses whitespace, so a reason is one line in the log", () => {
    expect(parseReason(["--reason", "  Image census  now\ncounts   inline images  "])).toEqual({
      reason: "Image census now counts inline images",
    });
  });

  it.each([
    [["--bless"]],
    [["--bless", "--reason"]],
    [["--bless", "--reason", "--verbose"]],
    [["--bless", "--reason", ""]],
    [["--bless", "--reason", "fix"]],
    [["--bless", "--reason", "   .   "]],
    [["--bless", "--reason=bless"]],
    [["--bless", "--reason", "x".repeat(MIN_REASON_LENGTH - 1)]],
  ])("refuses %j", (argv) => {
    const r = parseReason(argv);
    expect("error" in r).toBe(true);
    expect((r as { error: string }).error).toMatch(/pnpm score-ledger --bless --reason/);
  });
});

describe("summarizeBless", () => {
  const row = (score: number, grade: string, alt = "100|No issues found") => ({
    score,
    grade,
    categories: { alt_text: alt },
  });

  it("counts rows added, removed and changed, and lists every grade that moved", () => {
    const before = {
      "a.pdf": row(95, "A"),
      "b.pdf": row(85, "B"),
      "c.pdf": row(72, "C"),
      "gone.pdf": row(50, "F"),
      "refused.pdf": { error: "not a document" },
    };
    const after = {
      "a.pdf": row(95, "A"),
      "b.pdf": row(79, "C", "45|Moderate"),
      "c.pdf": row(74, "C"),
      "new.pdf": row(100, "A"),
      "refused.pdf": row(60, "D"),
    };
    expect(summarizeBless(before, after)).toEqual({
      rows: 5,
      rowsAdded: 1,
      rowsRemoved: 1,
      rowsChanged: 3,
      gradesChanged: 2,
      gradeMoves: [
        { file: "b.pdf", from: "B", to: "C" },
        { file: "refused.pdf", from: "error", to: "D" },
      ],
    });
  });

  it("a category verdict that changed under an unchanged score is a changed row", () => {
    const s = summarizeBless(
      { "a.pdf": row(79, "C", "45|Moderate") },
      { "a.pdf": row(79, "C", "50|Moderate") },
    );
    expect(s.rowsChanged).toBe(1);
    expect(s.gradesChanged).toBe(0);
  });

  it("nothing changed: all zeros", () => {
    const same = { "a.pdf": row(95, "A") };
    expect(summarizeBless(same, { "a.pdf": row(95, "A") })).toEqual({
      rows: 1,
      rowsAdded: 0,
      rowsRemoved: 0,
      rowsChanged: 0,
      gradesChanged: 0,
      gradeMoves: [],
    });
  });

  it("a mass movement keeps the true count and lists only the first moves", () => {
    const before: Record<string, ReturnType<typeof row>> = {};
    const after: Record<string, ReturnType<typeof row>> = {};
    for (let i = 0; i < MAX_GRADE_MOVES_LISTED + 25; i++) {
      before[`f${String(i).padStart(3, "0")}.pdf`] = row(95, "A");
      after[`f${String(i).padStart(3, "0")}.pdf`] = row(60, "D");
    }
    const s = summarizeBless(before, after);
    expect(s.gradesChanged).toBe(MAX_GRADE_MOVES_LISTED + 25);
    expect(s.gradeMoves).toHaveLength(MAX_GRADE_MOVES_LISTED);
  });
});

describe("appendLedgerLog", () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it("adds the entry LAST and keeps the earlier ones", () => {
    dir = mkdtempSync(join(tmpdir(), "ledger-log-"));
    const file = join(dir, "log.json");
    const entry = (date: string, text: string) => ({
      date,
      reason: "a reason long enough to count",
      rows: 1,
      rowsAdded: 0,
      rowsRemoved: 0,
      rowsChanged: 0,
      gradesChanged: 0,
      gradeMoves: [],
      ledgerSha256: sha256(text),
    });
    appendLedgerLog(entry("2026-12-04", "one"), file);
    appendLedgerLog(entry("2026-12-05", "two"), file);
    const log = readLedgerLog(file);
    expect(log.entries.map((e) => e.date)).toEqual(["2026-12-04", "2026-12-05"]);
    expect(ledgerLogProblem("two", log)).toBeNull();
    expect(readFileSync(file, "utf8").endsWith("\n")).toBe(true);
  });
});

describe("pnpm score-ledger, the real script, on a throwaway corpus", () => {
  // The real script, the real engine, one real PDF — with the ledger, the log
  // and the corpus all redirected to a temp folder, so nothing here can touch
  // scripts/score-ledger.json whatever the script does.
  //
  // A NEW folder for every test, and each test that needs a blessed ledger
  // blesses it itself: the first version shared one folder, and failed under
  // --sequence.shuffle, in the very commit series that removed that mistake
  // from eight other files.
  let dir: string;
  let env: NodeJS.ProcessEnv;
  const run = (...args: string[]) =>
    spawnSync(
      "pnpm",
      ["exec", "tsx", "--tsconfig", "scripts/tsconfig.json", "scripts/score-ledger.ts", ...args],
      { cwd: ROOT, encoding: "utf8", env },
    );
  const ledgerFile = () => join(dir, "ledger.json");
  const logFile = () => join(dir, "log.json");

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "score-ledger-e2e-"));
    mkdirSync(join(dir, "controls"));
    copyFileSync(resolve(__dirname, "fixtures/accessible.pdf"), join(dir, "controls", "one.pdf"));
    env = {
      ...process.env,
      SCORE_LEDGER_CONTROLS: join(dir, "controls"),
      SCORE_LEDGER_PATH: ledgerFile(),
      SCORE_LEDGER_LOG_PATH: logFile(),
      SCORE_LEDGER_MIN_COMPARED: "1",
    };
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** A ledger blessed with a reason, for the tests about what happens AFTER. */
  const blessed = () => {
    const r = run("--bless", "--reason", "First bless of the throwaway corpus used by this test");
    expect(r.status, r.stderr).toBe(0);
    return readFileSync(ledgerFile(), "utf8");
  };

  const realLedger = () => sha256(readFileSync(LEDGER));

  it("--bless without --reason refuses at once and writes nothing", () => {
    const before = realLedger();
    const r = run("--bless");
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--bless needs --reason/);
    expect(existsSync(ledgerFile())).toBe(false);
    expect(existsSync(logFile())).toBe(false);
    expect(realLedger()).toBe(before);
  }, 60_000);

  it("--bless with a reason too short to mean anything refuses the same way", () => {
    const r = run("--bless", "--reason", "bless");
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/too short/);
    expect(existsSync(ledgerFile())).toBe(false);
    expect(existsSync(logFile())).toBe(false);
  }, 60_000);

  it("--bless with a reason writes the ledger AND a log entry carrying its hash; the gate then passes", () => {
    const before = realLedger();
    const r = run("--bless", "--reason", "First bless of the throwaway corpus used by this test");
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(
      /recorded in scripts\/score-ledger-log\.json: 0 row\(s\) changed, 1 added/,
    );

    const log = readLedgerLog(logFile());
    expect(log.entries).toHaveLength(1);
    expect(log.entries[0]).toMatchObject({
      reason: "First bless of the throwaway corpus used by this test",
      rows: 1,
      rowsAdded: 1,
      rowsRemoved: 0,
      rowsChanged: 0,
      gradesChanged: 0,
    });
    expect(log.entries[0]!.ledgerSha256).toBe(sha256(readFileSync(ledgerFile())));

    const verify = run();
    expect(verify.status, verify.stderr).toBe(0);
    expect(verify.stdout).toMatch(/NO SCORE MOVED/);
    // The real ledger was never touched.
    expect(realLedger()).toBe(before);
  }, 120_000);

  it("a ledger edited by hand afterwards fails the gate as an UNRECORDED change — even an edit that moves no score", () => {
    const text = blessed();
    const edited = text.replace(/"blessed": "\d{4}-\d{2}-\d{2}"/, '"blessed": "1999-01-01"');
    expect(edited).not.toBe(text);
    writeFileSync(ledgerFile(), edited);
    try {
      const verify = run();
      expect(verify.status).toBe(1);
      expect(verify.stderr).toMatch(/UNRECORDED LEDGER CHANGE/);
      expect(verify.stdout).not.toMatch(/NO SCORE MOVED/);
    } finally {
      writeFileSync(ledgerFile(), text);
    }
  }, 120_000);

  it("a hand edit that DOES move a score is reported as both: unrecorded, and drift", () => {
    const text = blessed();
    const ledger = JSON.parse(text) as { entries: Record<string, { score: number }> };
    ledger.entries["one.pdf"]!.score = ledger.entries["one.pdf"]!.score === 0 ? 1 : 0;
    writeFileSync(ledgerFile(), `${JSON.stringify(ledger, null, 2)}\n`);
    try {
      const verify = run();
      expect(verify.status).toBe(1);
      expect(verify.stderr).toMatch(/UNRECORDED LEDGER CHANGE/);
      expect(verify.stderr).toMatch(/SCORE DRIFT/);
    } finally {
      writeFileSync(ledgerFile(), text);
    }
  }, 120_000);
});
