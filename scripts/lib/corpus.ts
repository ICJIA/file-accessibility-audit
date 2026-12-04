/**
 * scripts/lib/corpus.ts — walking the control corpus, and counting what could
 * not be read.
 *
 * `legal-basis` and `best-practice-basis` each wrapped the analysis of a
 * document in `catch { continue }`. A document the engine could not read was
 * skipped without a word, so an engine that threw on most of the corpus left
 * both gates green as long as 120 documents still got through. The two gates
 * prove something about every document they LOOK at; this module is what
 * makes them say which documents they could not look at, and fail when that
 * set is not exactly the one a person has accepted.
 *
 * The accepted set is scripts/basis-unreadable.json: the base names of the
 * control documents that are expected to be refused (there are deliberately
 * broken files in the corpus), each with the reason. It is keyed by name, not
 * by count, so it means the same thing on a developer machine with the whole
 * corpus and in CI with the tracked files and the generated traps: a listed
 * file that is absent is simply not there.
 *
 *   - a document that throws and is NOT listed fails the gate;
 *   - a listed document that now analyses is reported (the list is stale) and
 *     fails the gate too, so the list cannot quietly become a place to park
 *     failures;
 *   - every failure is printed with the engine's own message.
 */
import fs from "node:fs";
import path from "node:path";

export const CORPUS_ROOTS = ["controls"];
export const CORPUS_EXTS = new Set([".pdf", ".docx", ".pptx", ".xlsx"]);
export const UNREADABLE_LEDGER = path.join(import.meta.dirname, "..", "basis-unreadable.json");

/** Every document in the corpus: the roots and one level of folders below. */
export function corpusFiles(roots: readonly string[] = CORPUS_ROOTS): string[] {
  const files: string[] = [];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const entry of fs.readdirSync(root)) {
      // Dotfiles are never documents (macOS AppleDouble `._*` stubs, .DS_Store).
      if (entry.startsWith(".")) continue;
      const p = path.join(root, entry);
      if (fs.statSync(p).isDirectory()) {
        for (const sub of fs.readdirSync(p)) {
          if (sub.startsWith(".")) continue;
          if (CORPUS_EXTS.has(path.extname(sub).toLowerCase())) files.push(path.join(p, sub));
        }
      } else if (CORPUS_EXTS.has(path.extname(entry).toLowerCase())) {
        files.push(p);
      }
    }
  }
  return files.sort();
}

export interface Unreadable {
  /** Base name of the document. */
  file: string;
  /** The engine's own error code or message, one line. */
  error: string;
}

export interface UnreadableEntry {
  file: string;
  /** Why this document is expected to be refused. */
  reason: string;
}

/** One line describing a thrown value: its code if it has one, and its message. */
export function describeError(err: unknown): string {
  const e = (err ?? {}) as { code?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? `${e.code}: ` : "";
  const message = typeof e.message === "string" ? e.message : String(err);
  return `${code}${message}`.replace(/\s+/g, " ").trim().slice(0, 200);
}

export function readUnreadableLedger(file: string = UNREADABLE_LEDGER): UnreadableEntry[] {
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { files?: UnreadableEntry[] };
  return parsed.files ?? [];
}

export interface UnreadableVerdict {
  /** Threw, and nobody has accepted that. Fails the gate. */
  unexpected: Unreadable[];
  /** Threw, as recorded. */
  expected: Unreadable[];
  /** Recorded as unreadable, present in this corpus, and analysed. Fails the gate. */
  nowReadable: string[];
  ok: boolean;
}

/**
 * Compare what threw with what is accepted.
 *
 * @param failures  every document that threw, in this run
 * @param analysed  base names of the documents that analysed, in this run
 * @param accepted  the ledger
 */
export function judgeUnreadable(
  failures: readonly Unreadable[],
  analysed: ReadonlySet<string>,
  accepted: readonly UnreadableEntry[],
): UnreadableVerdict {
  const acceptedNames = new Set(accepted.map((a) => a.file));
  const unexpected = failures.filter((f) => !acceptedNames.has(f.file));
  const expected = failures.filter((f) => acceptedNames.has(f.file));
  const nowReadable = accepted.map((a) => a.file).filter((name) => analysed.has(name));
  return {
    unexpected,
    expected,
    nowReadable,
    ok: unexpected.length === 0 && nowReadable.length === 0,
  };
}

/** Print the verdict. Returns true when the gate may pass on this count. */
export function reportUnreadable(verdict: UnreadableVerdict, gate: string): boolean {
  const { unexpected, expected, nowReadable } = verdict;
  if (expected.length > 0) {
    console.log(
      `${gate}: ${expected.length} document(s) could not be analysed, as recorded in ${path.basename(UNREADABLE_LEDGER)}:`,
    );
    for (const f of expected) console.log(`    ${f.file}  —  ${f.error}`);
  }
  if (unexpected.length > 0) {
    console.log(
      `\n${gate}: ${unexpected.length} document(s) could NOT be analysed and are not recorded as unreadable.` +
        `\nA document this gate cannot read is a document it says nothing about:\n`,
    );
    for (const f of unexpected) console.log(`    ${f.file}\n         ${f.error}`);
    console.log(
      `\nIf the engine is wrong, fix it. If a document is MEANT to be refused, record it in` +
        `\nscripts/${path.basename(UNREADABLE_LEDGER)} with the reason.`,
    );
  }
  if (nowReadable.length > 0) {
    console.log(
      `\n${gate}: ${nowReadable.length} document(s) are recorded as unreadable but analysed in this run.` +
        `\nRemove them from scripts/${path.basename(UNREADABLE_LEDGER)} (the record must stay exact):\n`,
    );
    for (const name of nowReadable) console.log(`    ${name}`);
  }
  return verdict.ok;
}
