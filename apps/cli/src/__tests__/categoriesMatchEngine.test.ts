/**
 * The CLI's category list is bound to the engine's.
 *
 * Why this file exists. CATEGORY_IDS decides which categories reach the
 * publist CSV, the HTML report and the cache. It is a hand-kept list, and it
 * has now fallen behind the engine twice: slide_titles and sheet_names
 * (RB3-1), then list_structure — a scored category for Word (0.09) and
 * PowerPoint (0.07) that the CLI silently dropped from all three outputs
 * while its 176 tests passed.
 *
 * The four REAL scorers are run here and every category id they return must
 * be in the list and have a column heading. The next category added to a
 * scorer fails this file until the CLI carries it.
 */
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { DOCX, PPTX, XLSX, SCORING_PROFILES } from "#config";
import { scoreDocument, scoreDocx, scorePptx, scoreXlsx } from "@file-audit/analyzer";
import type { AnalysisResult } from "@file-audit/analyzer";
import { CATEGORY_IDS, CATEGORY_LABELS } from "../lib/categories.js";
import { initCache, upsertResult, getAllSuccessful } from "../lib/cache.js";
import { generateCsv } from "../lib/csv.js";
import { generateHtml } from "../lib/html.js";
import type { Publication } from "../lib/graphql.js";

type Arg<F> = F extends (a: infer A, ...rest: never[]) => unknown ? A : never;

const pdfResult = () =>
  scoreDocument(
    {
      hasStructTree: true,
      hasLang: true,
      lang: "en-US",
      hasOutlines: true,
      outlineCount: 5,
      outlineTitles: [],
      hasAcroForm: false,
      formFields: [],
      images: [],
      imageObjectCount: 0,
      headings: [{ level: "H1", tag: "/H1" }],
      tables: [],
      lists: [],
      paragraphCount: 0,
      hasMarkInfo: true,
      isMarkedContent: true,
      hasRoleMap: false,
      roleMapEntries: [],
      tabOrderPages: 2,
      totalPageCount: 2,
      langSpans: [],
      fonts: [],
      hasPdfUaIdentifier: true,
      pdfUaPart: "1",
      artifactCount: 0,
      actualTextCount: 0,
      expansionTextCount: 0,
      isEncrypted: false,
      accessibilityAllowed: null,
      displayDocTitle: true,
      hasXfa: false,
      needsRendering: false,
      suspectsFlag: false,
      structTreeDepth: 3,
      contentOrder: [0, 1, 2],
      structTreeMcidsByPage: {},
      error: null,
    } as unknown as Parameters<typeof scoreDocument>[0],
    {
      pageCount: 2,
      hasText: true,
      textLength: 5000,
      title: "Report",
      author: null,
      subject: null,
      lang: "en-US",
      hasOutlines: true,
      outlineCount: 5,
      links: [],
      imageCount: 0,
      emptyPages: [],
      metadata: {
        creator: null,
        producer: null,
        creationDate: null,
        modDate: null,
        pdfVersion: null,
        isEncrypted: false,
        keywords: null,
        author: null,
        subject: null,
        pageCount: 2,
      },
      error: null,
      contentStreamMcidsByPage: {},
    } as unknown as Parameters<typeof scoreDocument>[1],
  );

const wordResult = () =>
  scoreDocx({
    metadata: { title: "Report", creator: "x", language: "en-US", pageCount: 2, wordCount: 500 },
    headings: [{ level: 1, text: "Introduction" }],
    fakeHeadings: [],
    images: [],
    tables: [],
    links: [],
    // Manual bullets, so list_structure is scored and not merely present.
    lists: { realListItems: 0, manualBulletParagraphs: 6 },
    contrast: { checkedRuns: 4, unresolvedRuns: 0, failing: [] },
    paragraphCount: 12,
    emptyHeadingCount: 0,
    parse: { documentOk: true, stylesState: "ok", coreState: "ok" },
  } as unknown as Arg<typeof scoreDocx>);

const deckResult = () =>
  scorePptx({
    metadata: { title: "Deck", creator: "x", language: "en-US", slideCount: 1 },
    slides: [{ index: 1, title: "Welcome", titleIsFirstShape: true, shapeCount: 2 }],
    fakeHeadings: [],
    images: [],
    tables: [],
    links: [],
    lists: { realListItems: 0, manualBulletParagraphs: 0 },
    contrast: { checkedRuns: 1, unresolvedRuns: 0, failing: [] },
    hasMedia: false,
    shapeCount: 2,
  } as unknown as Arg<typeof scorePptx>);

const workbookResult = () =>
  scoreXlsx({
    metadata: { title: "Ledger", creator: "x", sheetCount: 1 },
    sheets: [
      {
        name: "Grants",
        hidden: false,
        defaultNamed: false,
        mergedRangeCount: 0,
        usedRangeCellCount: 80,
        hasDefinedTable: true,
      },
    ],
    tables: [{ sheetName: "Grants", name: "Grants", hasHeaderRow: true }],
    images: [],
    links: [],
    contrast: { checkedRuns: 1, unresolvedRuns: 0, failing: [] },
    totalCellsWithValue: 40,
    textBoxCount: 0,
  } as unknown as Arg<typeof scoreXlsx>);

const FORMATS = [
  ["PDF", pdfResult],
  ["Word", wordResult],
  ["PowerPoint", deckResult],
  ["Excel", workbookResult],
] as const;

const listed = new Set<string>(CATEGORY_IDS);

describe("CATEGORY_IDS carries every category the engine returns", () => {
  it.each(FORMATS)(
    "%s: every category id the scorer returns is in the CLI's list",
    (_name, run) => {
      const ids = run().categories.map((c) => c.id);
      expect(ids.length).toBeGreaterThan(5);
      expect(ids.filter((id) => !listed.has(id))).toEqual([]);
    },
  );

  it.each(FORMATS)("%s: each has a column heading of the CLI's own", (_name, run) => {
    // The CLI's headings are its own, shorter than the engine's ("Alt Text",
    // not "Alt Text on Images"), and the CSV's readers know them — so they
    // are not required to match, only to exist.
    for (const c of run().categories) {
      expect(CATEGORY_LABELS[c.id], c.id).toMatch(/\S/);
    }
  });

  it("every category that carries weight in the configuration is in the list, for all four formats", () => {
    const weighted = new Set([
      ...Object.keys(SCORING_PROFILES.strict.weights),
      ...Object.keys(DOCX.SCORING_WEIGHTS),
      ...Object.keys(PPTX.SCORING_WEIGHTS),
      ...Object.keys(XLSX.SCORING_WEIGHTS),
    ]);
    expect([...weighted].filter((id) => !listed.has(id))).toEqual([]);
  });

  it("list_structure is there by name: Word 0.09 and PowerPoint 0.07 score it", () => {
    expect(DOCX.SCORING_WEIGHTS.list_structure).toBe(0.09);
    expect(PPTX.SCORING_WEIGHTS.list_structure).toBe(0.07);
    expect(listed.has("list_structure")).toBe(true);
    expect(CATEGORY_LABELS.list_structure).toBe("List Structure");
  });

  it("no id is listed twice and every listed id has a label", () => {
    expect(listed.size).toBe(CATEGORY_IDS.length);
    for (const id of CATEGORY_IDS) expect(CATEGORY_LABELS[id], id).toBeTruthy();
  });
});

describe("a Word result's list_structure reaches the cache, the CSV and the HTML", () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  const pub: Publication = {
    id: "1",
    title: "Quarterly Report",
    slug: "quarterly-report",
    fileURL: "https://example.gov/quarterly.docx",
    publicationDate: "2026-01-01",
    pubType: "Report",
    summary: null,
    tags: null,
  };

  it("the real scorer's list_structure score is stored, exported and rendered", () => {
    const scored = wordResult();
    const list = scored.categories.find((c) => c.id === "list_structure")!;
    // Scored, and not 100: a constant could not pass for it below.
    expect(typeof list.score).toBe("number");
    expect(list.score).toBeLessThan(100);

    dir = mkdtempSync(join(tmpdir(), "cli-categories-"));
    const db = initCache(dir);
    upsertResult(db, pub, {
      ...scored,
      filename: "quarterly.docx",
      pageCount: 2,
      fileType: "docx",
    } as unknown as AnalysisResult);
    const rows = getAllSuccessful(db);
    db.close();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.list_structure_score).toBe(list.score);
    expect(rows[0]!.list_structure_severity).toBe(list.severity);

    const csv = generateCsv(rows);
    const lines = csv.trim().split("\n");
    const headerLine = lines.find((l) => l.startsWith("Title,"))!;
    const header = headerLine.split(",");
    const column = header.indexOf("List Structure");
    expect(column).toBeGreaterThan(-1);
    const dataLine = lines[lines.indexOf(headerLine) + 1]!;
    expect(dataLine.split(",")[column]).toBe(String(list.score));

    const html = generateHtml(rows, new Date("2026-01-02T00:00:00Z"));
    expect(html).toContain('data-key="cat_list_structure">List Structure<');
    expect(html).toContain(`"list_structure":{"s":${list.score},`);
  });

  it("a cache made before the category existed gains its columns, and keeps its rows", () => {
    dir = mkdtempSync(join(tmpdir(), "cli-categories-old-"));
    // A cache as an older release left it: no list_structure_* columns.
    const old = new Database(join(dir, "cache.db"));
    old.exec(
      "CREATE TABLE publist_cache (file_url TEXT PRIMARY KEY, title TEXT, overall_score INTEGER, grade TEXT, status TEXT NOT NULL DEFAULT 'success')",
    );
    old
      .prepare(
        "INSERT INTO publist_cache (file_url, title, overall_score, grade) VALUES (?, ?, ?, ?)",
      )
      .run("https://example.gov/old.pdf", "Old", 77, "C");
    old.close();

    const db = initCache(dir);
    const columns = new Set(
      (db.prepare("PRAGMA table_info(publist_cache)").all() as Array<{ name: string }>).map(
        (c) => c.name,
      ),
    );
    for (const id of CATEGORY_IDS) {
      for (const suffix of ["score", "grade", "severity"]) {
        expect(columns.has(`${id}_${suffix}`), `${id}_${suffix}`).toBe(true);
      }
    }
    const kept = db.prepare("SELECT title, overall_score FROM publist_cache").all();
    expect(kept).toEqual([{ title: "Old", overall_score: 77 }]);
    // Opening it a second time changes nothing and does not throw.
    db.close();
    initCache(dir).close();
  });
});
