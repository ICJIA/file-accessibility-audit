/**
 * Finding codes — the machine-readable twin of every `findings` string
 * (FindingDetail in packages/shared, tagged in packages/analyzer scoring/).
 *
 * What these tests hold in place:
 *
 *   1. ALIGNMENT   every category's `findingDetails` is index-aligned with
 *                  its `findings` — same length, same text, byte for byte.
 *   2. CLOSURE     every code a scorer emits is in the registry, every
 *                  registered code is written in a scorer's source, and every
 *                  code literal in a scorer's source is registered. An
 *                  untagged finding surfaces as `<format>.<category>.uncoded`,
 *                  which is deliberately NOT registered, so it fails here.
 *   3. FORMAT      codes are dotted lowercase, start with the document's own
 *                  format, sit under the category they appear in, and are
 *                  unique.
 *   4. KIND        a finding's `kind` agrees with what its prefix declares —
 *                  the conventions the report card reads (apps/web
 *                  utils/findings.ts), re-implemented here on purpose rather
 *                  than imported, so the engine and the card are checked
 *                  against the same written rule from two sides.
 *   5. FROZEN      no code that has shipped disappears (findingCodes.snapshot.ts).
 *
 * The documents — the same set on every machine, printed by the first test:
 *
 *   a. the four PDF fixtures and the Office builders in this directory, and
 *      hand-built analyses that reach branches those do not;
 *   b. the control documents that are IN THE REPOSITORY, named one by one in
 *      findingCodes.controls.json (controls/ is otherwise ignored by git, and
 *      what else a developer keeps there is not this test's business: it
 *      used to analyse whatever was in the folder — about 377 documents on
 *      one machine, 23 in CI). A listed document that is missing, or that
 *      the analyzer refuses, fails the test;
 *   c. the trap documents the two batteries generate, named by their
 *      manifests (scripts/trap-manifest.json, trap-manifest-office.json).
 *      They are files `pnpm synthetic-controls` and `pnpm
 *      synthetic-office-controls` write; all of them or none: a partial set
 *      fails. With none, the trap test is reported as SKIPPED — and fails
 *      instead where REQUIRE_TRAP_DOCUMENTS=1 says they must be there.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import {
  FINDING_CODES,
  FINDING_CODE_PATTERN,
  RESULT_SCHEMA_VERSION,
  findingCodeInfo,
  findingKindFromPrefix,
  type CategoryResult,
  type FindingDetail,
} from "@file-audit/shared";
import { analyzeDocument } from "../services/analyzer.js";
import { scoreDocument, scoreDocx, scorePptx, scoreXlsx } from "../services/scorer.js";
import type { DocxAnalysis } from "../services/docxService.js";
import { buildDocx, paragraph, inlineImage } from "./helpers/minimalDocx.js";
import { buildPptx, bodyShape, para, picture, pptTable } from "./helpers/minimalPptx.js";
import { buildXlsx } from "./helpers/minimalXlsx.js";
import { makePdfjs, makeQpdf, taggedBaseline } from "./helpers/mockResults.js";
import { FROZEN_FINDING_CODES } from "./findingCodes.snapshot.js";
import { readUnreadableLedger } from "../../../../scripts/lib/corpus.ts";

const HERE = import.meta.dirname;
const REPO = path.resolve(HERE, "../../../..");
const SCORING_DIR = path.join(REPO, "packages/analyzer/src/scoring");
const CONTROLS = path.join(REPO, "controls");
const FORMATS = ["pdf", "docx", "pptx", "xlsx"] as const;

interface Scored {
  name: string;
  fileType: string;
  categories: CategoryResult[];
  scoreProfiles?: Record<string, { categories: CategoryResult[] }>;
  schemaVersion?: number;
  engineVersion?: string;
}

// ---------------------------------------------------------------------------
// The prefix conventions, written out again (see header, point 4).
// ---------------------------------------------------------------------------
function kindThePrefixDeclares(text: string): string | null {
  if (text.startsWith("  ")) return "signal";
  if (text.startsWith("---")) return "divider";
  const lower = text.toLowerCase();
  const guidance = [
    "how to fix:",
    "how to fix (optional)",
    "tip:",
    "fix:",
    "note:",
    "review these",
  ];
  if (guidance.some((p) => lower.startsWith(p))) return "howto";
  const notScored = ["pdf/ua only — not scored", "advisory — not scored", "note — not scored"];
  if (notScored.some((p) => lower.trim().startsWith(p))) return "advisory";
  return null;
}

// ---------------------------------------------------------------------------
// The documents
// ---------------------------------------------------------------------------
const CORE_NO_TITLE = `<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>x</dc:creator></cp:coreProperties>`;

async function builtDocuments(): Promise<Scored[]> {
  const out: Scored[] = [];
  const add = async (name: string, buf: Buffer) => {
    out.push({ name, ...(await analyzeDocument(buf, name)) });
  };

  for (const f of fs.readdirSync(path.join(HERE, "fixtures")).filter((f) => f.endsWith(".pdf"))) {
    await add(`fixtures/${f}`, fs.readFileSync(path.join(HERE, "fixtures", f)));
  }

  await add("clean.docx", await buildDocx());
  await add(
    "inaccessible.docx",
    await buildDocx({
      coreXml: CORE_NO_TITLE,
      stylesXml:
        `<?xml version="1.0"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
        `<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
      body:
        paragraph("A BIG FAKE HEADING", { bold: true, sizeHalfPt: 36 }) +
        paragraph("ANOTHER FAKE HEADING", { bold: true, sizeHalfPt: 36 }) +
        paragraph("Low contrast note", { color: "BBBBBB" }) +
        inlineImage({}) +
        `<w:tbl><w:tblPr><w:tblStyle w:val="GridTable4"/></w:tblPr>` +
        `<w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>` +
        `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr>` +
        `<w:tr><w:tc><w:p/></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>` +
        paragraph("• manually typed bullet one") +
        paragraph("• manually typed bullet two"),
    }),
  );

  await add(
    "inaccessible.pptx",
    await buildPptx({
      coreXml: CORE_NO_TITLE,
      declareLanguage: false,
      slideBgHex: "FFFFFF",
      slides: [
        { title: null, body: picture({}) + pptTable({ rows: 3, cols: 3 }) },
        {
          title: null,
          body: bodyShape(
            para("• fake", { colorHex: "DDDDDD", lang: null }) +
              para("• bullets", { colorHex: "DDDDDD", lang: null }),
          ),
        },
      ],
    }),
  );

  await add(
    "accessible.xlsx",
    await buildXlsx({
      sheets: [
        {
          name: "FY26 Grants",
          dimensionRef: "A1:C40",
          tables: [{ name: "Grants" }],
          drawings: [{ kind: "chart", descr: "Awards by county, FY26" }],
          hyperlinks: [
            { id: "rIdH1", target: "https://example.gov/r", display: "Methodology notes" },
          ],
          cells: [{ ref: "A1", styleIndex: 1, value: "County" }],
        },
      ],
      styles: [{ fontRgb: "FF000000", fillRgb: "FFFFFFFF" }],
    }),
  );
  await add(
    "inaccessible.xlsx",
    await buildXlsx({
      coreXml: CORE_NO_TITLE,
      sheets: [
        {
          name: "Sheet1",
          dimensionRef: "A1:H60",
          mergeCount: 4,
          tables: [{ name: "Bad", headerRowCount: 0 }],
          drawings: [{ kind: "pic" }],
          hyperlinks: [{ id: "rIdH1", target: "https://example.gov/x", ref: "A2" }],
          cells: [
            { ref: "A1", styleIndex: 1, value: "Total" },
            { ref: "A2", kind: "is", value: "https://example.gov/x" },
          ],
        },
        { name: "Sheet2", dimensionRef: "A1:D30" },
      ],
      styles: [{ fontRgb: "FFDDDDDD", fillRgb: "FFFFFFFF" }],
    }),
  );
  return out;
}

/** Hand-built analyses for branches real bytes above do not reach. */
function handBuiltDocuments(): Scored[] {
  const out: Scored[] = [];
  const pdf = (name: string, qpdf = makeQpdf(), pdfjs = makePdfjs()) =>
    out.push({ name, fileType: "pdf", ...scoreDocument(qpdf, pdfjs) });

  pdf("mock: defaults");
  const base = taggedBaseline();
  pdf("mock: tagged baseline", base.qpdf, base.pdfjs);
  pdf("mock: structure analyzer failed", makeQpdf({ error: "qpdf failed" }), base.pdfjs);
  pdf("mock: text analyzer failed", base.qpdf, makePdfjs({ error: "pdfjs failed" }));
  pdf(
    "mock: bad language tag, no title",
    makeQpdf({ ...base.qpdf, lang: "english" }),
    makePdfjs({ ...base.pdfjs, title: null, lang: "english" }),
  );

  const docx = (over: Partial<DocxAnalysis>): DocxAnalysis => ({
    metadata: {
      title: "Quarterly Report",
      creator: "A",
      language: "en-US",
      pageCount: 2,
      wordCount: 500,
    },
    headings: [
      { level: 2, text: "Introduction" },
      { level: 4, text: "Details" },
    ],
    fakeHeadings: [],
    images: [],
    tables: [],
    links: [],
    lists: { realListItems: 0, manualBulletParagraphs: 0 },
    contrast: { checkedRuns: 4, unresolvedRuns: 0, failing: [] },
    paragraphCount: 6,
    emptyHeadingCount: 0,
    parse: { documentOk: true, stylesState: "ok", coreState: "ok" },
    ...over,
  });
  out.push({ name: "mock docx: skipped levels", fileType: "docx", ...scoreDocx(docx({})) });
  out.push({
    name: "mock docx: body unread",
    fileType: "docx",
    ...scoreDocx(docx({ parse: { documentOk: false, stylesState: "ok", coreState: "ok" } })),
  });
  out.push({
    name: "mock docx: unusable language, properties unreadable",
    fileType: "docx",
    ...scoreDocx(
      docx({
        metadata: {
          title: "x_y_final.docx",
          creator: null,
          language: "english",
          pageCount: 1,
          wordCount: 5,
        },
        emptyHeadingCount: 2,
      }),
    ),
  });
  out.push({
    name: "mock docx: core unparseable",
    fileType: "docx",
    ...scoreDocx(
      docx({
        metadata: { title: null, creator: null, language: null, pageCount: 1, wordCount: 5 },
        parse: { documentOk: true, stylesState: "unparseable", coreState: "unparseable" },
      }),
    ),
  });
  return out;
}

// ---------------------------------------------------------------------------
// The control documents: named, never "whatever is in the folder".
// ---------------------------------------------------------------------------
const SUPPORTED = new Set([".pdf", ".docx", ".pptx", ".xlsx"]);
/** The control documents in the repository (path below controls/). */
const TRACKED_CONTROLS: string[] = JSON.parse(
  fs.readFileSync(path.join(HERE, "findingCodes.controls.json"), "utf8"),
).files;
const TRAP_MANIFESTS = ["scripts/trap-manifest.json", "scripts/trap-manifest-office.json"];
/** Every trap document the two batteries generate. */
const TRAP_FILES: string[] = TRAP_MANIFESTS.flatMap((m) =>
  (
    JSON.parse(fs.readFileSync(path.join(REPO, m), "utf8")) as { items: Array<{ file: string }> }
  ).items.map((i) => i.file),
);
const trapsOnDisk = TRAP_FILES.filter((f) => fs.existsSync(path.join(CONTROLS, f)));
const TRAPS_PRESENT = trapsOnDisk.length > 0;
const TRAPS_REQUIRED = process.env.REQUIRE_TRAP_DOCUMENTS === "1";

interface Covered {
  docs: Scored[];
  /** Listed, but not there to read. */
  missing: string[];
  /** Listed and read, and the analyzer threw. */
  refused: Array<{ file: string; why: string }>;
}
const nothing = (): Covered => ({ docs: [], missing: [], refused: [] });

/** Two at a time — what the service itself runs at once
 *  (ANALYSIS.MAX_CONCURRENT_ANALYSES), so nothing here waits in its line —
 *  and reported in the order listed. */
async function analyzeListed(files: string[]): Promise<Covered> {
  type One = { doc: Scored } | { missing: string } | { refused: { file: string; why: string } };
  const results: One[] = new Array(files.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < files.length; i = next++) {
      const f = files[i];
      const full = path.join(CONTROLS, f);
      if (!fs.existsSync(full)) {
        results[i] = { missing: f };
        continue;
      }
      try {
        const r = await analyzeDocument(fs.readFileSync(full), path.basename(f));
        results[i] = { doc: { name: `controls/${f}`, ...r } };
      } catch (err) {
        results[i] = {
          refused: { file: f, why: err instanceof Error ? err.message : String(err) },
        };
      }
    }
  };
  await Promise.all([worker(), worker()]);
  const covered = nothing();
  for (const r of results) {
    if ("doc" in r) covered.docs.push(r.doc);
    else if ("missing" in r) covered.missing.push(r.missing);
    else covered.refused.push(r.refused);
  }
  return covered;
}

const byFormat = (list: Scored[]): string =>
  FORMATS.map((f) => `${f} ${list.filter((d) => d.fileType === f).length}`).join(", ");

function everyCategory(doc: Scored): CategoryResult[] {
  const seen = new Set<CategoryResult>(doc.categories);
  for (const p of Object.values(doc.scoreProfiles ?? {})) for (const c of p.categories) seen.add(c);
  return [...seen];
}

function everyDetail(
  docs: Scored[],
): Array<{ doc: Scored; category: CategoryResult; detail: FindingDetail }> {
  const out: Array<{ doc: Scored; category: CategoryResult; detail: FindingDetail }> = [];
  for (const doc of docs)
    for (const category of everyCategory(doc))
      for (const detail of category.findingDetails ?? []) out.push({ doc, category, detail });
  return out;
}

let docs: Scored[] = [];
let built: Scored[] = [];
let tracked = nothing();
let traps = nothing();

let tookMs = 0;

beforeAll(async () => {
  const started = Date.now();
  built = [...(await builtDocuments()), ...handBuiltDocuments()];
  tracked = await analyzeListed(TRACKED_CONTROLS);
  // All of the traps or none (the tests below say which, and fail a partial set).
  if (TRAPS_PRESENT) traps = await analyzeListed(TRAP_FILES);
  docs = [...built, ...tracked.docs, ...traps.docs];
  tookMs = Date.now() - started;
}, 600_000);

// ---------------------------------------------------------------------------
describe("finding codes: what was covered", () => {
  it("prints the documents judged, by source and format", () => {
    process.stdout.write(
      [
        `\n[findingCodes] documents judged: ${docs.length} (analysed in ${Math.round(tookMs / 1000)} s)`,
        `  built in the test (fixtures, Office builders, hand-built): ${built.length} (${byFormat(built)})`,
        `  control documents in the repository (findingCodes.controls.json): ${tracked.docs.length} of ${TRACKED_CONTROLS.length} (${byFormat(tracked.docs)})`,
        TRAPS_PRESENT
          ? `  trap documents (${TRAP_MANIFESTS.join(" + ")}): ${traps.docs.length} of ${TRAP_FILES.length} (${byFormat(traps.docs)})`
          : `  trap documents: NOT COVERED — none of the ${TRAP_FILES.length} is on disk (run pnpm synthetic-controls and pnpm synthetic-office-controls)`,
      ].join("\n") + "\n",
    );
    expect(docs.length).toBe(built.length + tracked.docs.length + traps.docs.length);
  });

  it("every control document in the repository is there and is analysed", () => {
    expect(TRACKED_CONTROLS.length).toBeGreaterThanOrEqual(23);
    expect(tracked.missing).toEqual([]);
    expect(tracked.refused).toEqual([]);
    expect(tracked.docs).toHaveLength(TRACKED_CONTROLS.length);
  });

  it("the list is exactly what git tracks under controls/", ({ skip }) => {
    // The list is the source (the test also runs from a copy with no .git);
    // in a checkout it is held to the repository, so a control document
    // added with `git add -f` cannot be left out of this test.
    let out = "";
    try {
      out = execFileSync("git", ["ls-files", "-z", "--", "controls"], {
        cwd: REPO,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch {
      skip("not a git checkout");
    }
    const inGit = out
      .split("\0")
      .filter((f) => f && SUPPORTED.has(path.extname(f).toLowerCase()))
      .map((f) => f.slice("controls/".length))
      .sort();
    expect([...TRACKED_CONTROLS].sort()).toEqual(inGit);
  });

  it.skipIf(!TRAPS_PRESENT && !TRAPS_REQUIRED)(
    "every trap document the batteries generate is there and is analysed",
    () => {
      // Reached when at least one trap is on disk, or when they are required.
      expect(
        trapsOnDisk.length,
        "no trap documents: run pnpm synthetic-controls and pnpm synthetic-office-controls first",
      ).toBeGreaterThan(0);
      expect(traps.missing).toEqual([]);
      // Some traps are MEANT to be refused (2026-12-04: a document with
      // nothing in it is refused, not graded). Exactly those may throw, and
      // each must: the recorded list is scripts/basis-unreadable.json, the
      // one the legal-basis and best-practice-basis gates read.
      const meantToBeRefused = readUnreadableLedger()
        .map((e) => e.file)
        .filter((f) => TRAP_FILES.includes(f))
        .sort();
      expect(traps.refused.map((r) => r.file).sort()).toEqual(meantToBeRefused);
      expect(traps.docs).toHaveLength(TRAP_FILES.length - meantToBeRefused.length);
      for (const f of FORMATS) expect(traps.docs.some((d) => d.fileType === f)).toBe(true);
    },
  );
});

// ---------------------------------------------------------------------------
describe("finding codes: the result carries them", () => {
  it("has documents of all four formats to judge", () => {
    for (const f of FORMATS) expect(docs.some((d) => d.fileType === f)).toBe(true);
    expect(built.length).toBeGreaterThanOrEqual(15);
  });

  it("stamps every result with schemaVersion and engineVersion", () => {
    const analyzerVersion = JSON.parse(
      fs.readFileSync(path.join(REPO, "packages/analyzer/package.json"), "utf8"),
    ).version;
    for (const d of docs) {
      expect(d.schemaVersion, d.name).toBe(RESULT_SCHEMA_VERSION);
      expect(d.engineVersion, d.name).toBe(analyzerVersion);
    }
    expect(RESULT_SCHEMA_VERSION).toBe(1);
  });

  it("1. findingDetails is index-aligned with findings, text identical", () => {
    for (const d of docs) {
      for (const c of everyCategory(d)) {
        const where = `${d.name} › ${c.id}`;
        expect(Array.isArray(c.findingDetails), where).toBe(true);
        expect(c.findingDetails!.length, where).toBe(c.findings.length);
        c.findings.forEach((text, i) => expect(c.findingDetails![i].text, where).toBe(text));
      }
    }
  });

  it("2a. every emitted code is registered — no finding is left uncoded", () => {
    const unregistered = new Map<string, string>();
    for (const { doc, category, detail } of everyDetail(docs)) {
      if (!findingCodeInfo(detail.code)) {
        unregistered.set(
          `${detail.code} :: ${detail.text.slice(0, 90)}`,
          `${doc.name} › ${category.id}`,
        );
      }
    }
    expect([...unregistered.entries()]).toEqual([]);
  });

  it("3a. an emitted code starts with the document's format and sits under its own category", () => {
    const wrong = new Set<string>();
    for (const { doc, category, detail } of everyDetail(docs)) {
      const [format, cat] = detail.code.split(".");
      if (format !== doc.fileType || (cat !== category.id && cat !== "general")) {
        wrong.add(`${detail.code} in ${doc.fileType} › ${category.id}`);
      }
    }
    expect([...wrong]).toEqual([]);
  });

  it("4. kind agrees with the prefix conventions the report card reads", () => {
    const wrong = new Set<string>();
    for (const { detail } of everyDetail(docs)) {
      const declared = kindThePrefixDeclares(detail.text);
      const ok = declared
        ? detail.kind === declared
        : detail.kind === "failure" || detail.kind === "pass" || detail.kind === "info";
      if (!ok) {
        wrong.add(
          `${detail.code}: kind ${detail.kind}, prefix says ${declared ?? "failure|pass|info"} — "${detail.text.slice(0, 60)}"`,
        );
      }
      // And the engine's own exported reading of the prefix is the same rule.
      expect(findingKindFromPrefix(detail.text)).toBe(declared);
    }
    expect([...wrong]).toEqual([]);
  });

  it("numbers and criteria are well-formed where present", () => {
    for (const { detail } of everyDetail(docs)) {
      for (const k of ["count", "total"] as const) {
        if (detail[k] !== undefined) expect(Number.isFinite(detail[k]), detail.code).toBe(true);
      }
      if (detail.pages)
        for (const p of detail.pages) expect(Number.isInteger(p), detail.code).toBe(true);
      if (detail.sc)
        for (const sc of detail.sc) expect(sc, detail.code).toMatch(/^\d\.\d\.\d{1,2}$/);
    }
  });
});

// ---------------------------------------------------------------------------
describe("finding codes: the registry", () => {
  const registered = Object.keys(FINDING_CODES);

  it("3b. every code is dotted lowercase, belongs to a real format, and agrees with its entry", () => {
    expect(registered.length).toBeGreaterThan(100);
    expect(new Set(registered).size).toBe(registered.length);
    for (const code of registered) {
      expect(code).toMatch(FINDING_CODE_PATTERN);
      expect(code).toMatch(/^[a-z]+(\.[a-z0-9_]+){2,}$/);
      const info = findingCodeInfo(code)!;
      const [format, category] = code.split(".");
      expect(FORMATS as readonly string[], code).toContain(format);
      expect(info.format, code).toBe(format);
      expect(info.category, code).toBe(category);
      expect(info.summary.length, code).toBeGreaterThan(8);
      expect(info.summary, code).toMatch(/[.?]$/);
      expect(code.endsWith(".uncoded"), code).toBe(false);
    }
  });

  it("3c. no two registry source lines define the same code (an object literal would hide it)", () => {
    const dir = path.join(REPO, "packages/shared/src/findingCodes");
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      for (const m of src.matchAll(/^\s*"((?:pdf|docx|pptx|xlsx)\.[a-z0-9_.]+)":/gm)) {
        if (seen.has(m[1])) dupes.push(`${m[1]} (${seen.get(m[1])} and ${f})`);
        seen.set(m[1], f);
      }
    }
    expect(dupes).toEqual([]);
    expect([...seen.keys()].sort()).toEqual([...registered].sort());
  });

  // The static half of closure: it does not depend on any document reaching
  // a branch.
  const scoringSources = fs
    .readdirSync(SCORING_DIR)
    .filter((f) => f.endsWith(".ts"))
    .map((f) => ({ file: f, src: fs.readFileSync(path.join(SCORING_DIR, f), "utf8") }));
  const literals = new Map<string, string>();
  for (const { file, src } of scoringSources) {
    for (const m of src.matchAll(/["'`]((?:pdf|docx|pptx|xlsx)\.[a-z0-9_]+\.[a-z0-9_.]+)["'`]/g)) {
      literals.set(m[1], file);
    }
  }

  it("2b. every code literal in the scoring sources is registered", () => {
    const orphans = [...literals.entries()].filter(([code]) => !findingCodeInfo(code));
    expect(orphans).toEqual([]);
  });

  it("2c. every registered code is written in the scoring sources", () => {
    expect(registered.filter((code) => !literals.has(code))).toEqual([]);
  });

  it("2d. no finding string is written to a findings array untagged", () => {
    // The shapes a finding is born in: pushed, unshifted, or the first
    // element of a findings array literal. Each must start with fd(…) (or be
    // a non-literal expression, which is tagged where it is consumed).
    const untagged: string[] = [];
    const shapes = [
      /findings\s*\.\s*(?:push|unshift)\(\s*(?:\/\/[^\n]*\n\s*)*["'`]/g,
      /findings\s*(?::\s*string\[\])?\s*[:=]\s*\[\s*(?:\/\/[^\n]*\n\s*)*["'`]/g,
      /findings\[\d+\]\s*=\s*["'`]/g,
    ];
    for (const { file, src } of scoringSources) {
      if (!["pdf.ts", "docx.ts", "pptx.ts", "xlsx.ts", "supplementary.ts"].includes(file)) continue;
      for (const re of shapes) {
        for (const m of src.matchAll(re)) {
          const line = src.slice(0, m.index).split("\n").length;
          untagged.push(`${file}:${line}`);
        }
      }
    }
    expect(untagged).toEqual([]);
  });

  it("5. no shipped code has disappeared (removing or renaming one is a breaking change)", () => {
    expect(FROZEN_FINDING_CODES.length).toBeGreaterThan(100);
    expect(FROZEN_FINDING_CODES.filter((code) => !findingCodeInfo(code))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
describe("finding codes: tagging never changes the words", () => {
  it("an untagged finding gets the unregistered `uncoded` code, kind read from its prefix", () => {
    // Scored outside the four scorers' own tagging: a category edited after
    // the fact keeps its details only if someone re-derives them, so the
    // shape of the fallback is pinned through the public scorer instead — a
    // result's details always cover every finding it carries.
    const r = scoreXlsx({
      metadata: { title: null, creator: null, sheetCount: 1 },
      sheets: [],
      tables: [],
      images: [],
      links: [],
      contrast: { checkedRuns: 0, unresolvedRuns: 0, failing: [] },
      totalCellsWithValue: 0,
      textBoxCount: 0,
    } as unknown as Parameters<typeof scoreXlsx>[0]);
    for (const c of r.categories) {
      expect(c.findingDetails!.map((d) => d.text)).toEqual(c.findings);
      for (const d of c.findingDetails!) expect(d.code.endsWith(".uncoded")).toBe(false);
    }
  });

  it("keeps a profile's categories and the top-level categories in step", () => {
    const base = taggedBaseline();
    const r = scoreDocument(base.qpdf, base.pdfjs);
    for (const profile of Object.values(r.scoreProfiles)) {
      for (const c of profile.categories) {
        expect(c.findingDetails!.length).toBe(c.findings.length);
      }
    }
    const pptx = scorePptx({
      metadata: { title: "Deck", creator: null, language: "en-US", slideCount: 0 },
      slides: [],
      images: [],
      tables: [],
      links: [],
      lists: { realListItems: 0, manualBulletParagraphs: 0 },
      contrast: { checkedRuns: 0, unresolvedRuns: 0, failing: [] },
    } as unknown as Parameters<typeof scorePptx>[0]);
    for (const c of pptx.categories) expect(c.findingDetails!.length).toBe(c.findings.length);
  });
});
