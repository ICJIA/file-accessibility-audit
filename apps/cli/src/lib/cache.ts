import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import type { AnalysisResult } from "@file-audit/analyzer";
import type { Publication } from "./graphql.js";
import { CATEGORY_IDS } from "./categories.js";
import { VERSION } from "../version.js";

export interface CachedRow {
  file_url: string;
  title: string | null;
  publication_date: string | null;
  pub_type: string | null;
  overall_score: number | null;
  grade: string | null;
  text_extractability_score: number | null;
  text_extractability_grade: string | null;
  text_extractability_severity: string | null;
  title_language_score: number | null;
  title_language_grade: string | null;
  title_language_severity: string | null;
  heading_structure_score: number | null;
  heading_structure_grade: string | null;
  heading_structure_severity: string | null;
  alt_text_score: number | null;
  alt_text_grade: string | null;
  alt_text_severity: string | null;
  pdf_ua_compliance_score: number | null;
  pdf_ua_compliance_grade: string | null;
  pdf_ua_compliance_severity: string | null;
  bookmarks_score: number | null;
  bookmarks_grade: string | null;
  bookmarks_severity: string | null;
  table_markup_score: number | null;
  table_markup_grade: string | null;
  table_markup_severity: string | null;
  color_contrast_score: number | null;
  color_contrast_grade: string | null;
  color_contrast_severity: string | null;
  link_quality_score: number | null;
  link_quality_grade: string | null;
  link_quality_severity: string | null;
  form_accessibility_score: number | null;
  form_accessibility_grade: string | null;
  form_accessibility_severity: string | null;
  reading_order_score: number | null;
  reading_order_grade: string | null;
  reading_order_severity: string | null;
  supplementary_score: number | null;
  supplementary_grade: string | null;
  supplementary_severity: string | null;
  slide_titles_score: number | null;
  slide_titles_grade: string | null;
  slide_titles_severity: string | null;
  sheet_names_score: number | null;
  sheet_names_grade: string | null;
  sheet_names_severity: string | null;
  list_structure_score: number | null;
  list_structure_grade: string | null;
  list_structure_severity: string | null;
  critical_findings: string | null;
  page_count: number | null;
  summary: string | null;
  tags: string | null;
  status: string;
  error_message: string | null;
  audited_at: string | null;
  /** Version of the scoring engine that produced this row (see getCached). */
  engine_version: string | null;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS publist_cache (
  file_url TEXT PRIMARY KEY,
  title TEXT,
  publication_date TEXT,
  pub_type TEXT,
  overall_score INTEGER,
  grade TEXT,
  text_extractability_score INTEGER,
  text_extractability_grade TEXT,
  text_extractability_severity TEXT,
  title_language_score INTEGER,
  title_language_grade TEXT,
  title_language_severity TEXT,
  heading_structure_score INTEGER,
  heading_structure_grade TEXT,
  heading_structure_severity TEXT,
  alt_text_score INTEGER,
  alt_text_grade TEXT,
  alt_text_severity TEXT,
  pdf_ua_compliance_score INTEGER,
  pdf_ua_compliance_grade TEXT,
  pdf_ua_compliance_severity TEXT,
  bookmarks_score INTEGER,
  bookmarks_grade TEXT,
  bookmarks_severity TEXT,
  table_markup_score INTEGER,
  table_markup_grade TEXT,
  table_markup_severity TEXT,
  color_contrast_score INTEGER,
  color_contrast_grade TEXT,
  color_contrast_severity TEXT,
  link_quality_score INTEGER,
  link_quality_grade TEXT,
  link_quality_severity TEXT,
  form_accessibility_score INTEGER,
  form_accessibility_grade TEXT,
  form_accessibility_severity TEXT,
  reading_order_score INTEGER,
  reading_order_grade TEXT,
  reading_order_severity TEXT,
  supplementary_score INTEGER,
  supplementary_grade TEXT,
  supplementary_severity TEXT,
  slide_titles_score INTEGER,
  slide_titles_grade TEXT,
  slide_titles_severity TEXT,
  sheet_names_score INTEGER,
  sheet_names_grade TEXT,
  sheet_names_severity TEXT,
  list_structure_score INTEGER,
  list_structure_grade TEXT,
  list_structure_severity TEXT,
  critical_findings TEXT,
  page_count INTEGER,
  summary TEXT,
  tags TEXT,
  status TEXT NOT NULL DEFAULT 'success',
  error_message TEXT,
  audited_at TEXT DEFAULT (datetime('now')),
  engine_version TEXT
);
`;

export function initCache(cacheDir?: string): Database.Database {
  const dir = cacheDir ?? join(homedir(), ".a11y-audit");
  mkdirSync(dir, { recursive: true });
  const dbPath = join(dir, "cache.db");
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);
  // Migrate: add columns if missing (safe to run repeatedly)
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN summary TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN tags TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN pdf_ua_compliance_score INTEGER");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN pdf_ua_compliance_grade TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN pdf_ua_compliance_severity TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN color_contrast_score INTEGER");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN color_contrast_grade TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN color_contrast_severity TEXT");
  } catch {}
  // RB3-1 [IMPORTANT, pre-merge re-audit]: slide_titles (PPTX) and
  // sheet_names (XLSX) are each the highest-weighted category for their
  // format but were missing from both the CREATE TABLE schema and
  // upsertResult's CATEGORY_IDS loop — silently dropped for every pptx/xlsx
  // publist audit. Additive + idempotent, same pattern as
  // pdf_ua_compliance_*/color_contrast_* above: a fresh DB gets the columns
  // from SCHEMA already; an existing DB gets them here (no data loss).
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN slide_titles_score INTEGER");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN slide_titles_grade TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN slide_titles_severity TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN sheet_names_score INTEGER");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN sheet_names_grade TEXT");
  } catch {}
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN sheet_names_severity TEXT");
  } catch {}
  // EVERY category in CATEGORY_IDS gets its three columns (2026-12-04), so a
  // category added to the list can no longer be missing from an existing
  // cache: upsertResult writes `${id}_score` for each id, and a missing
  // column makes that INSERT throw. This is what adds list_structure_* to a
  // cache made before it was listed. Identifiers come from a constant in this
  // repository, never from input.
  const present = new Set(
    (db.prepare("PRAGMA table_info(publist_cache)").all() as Array<{ name: string }>).map(
      (c) => c.name,
    ),
  );
  for (const id of CATEGORY_IDS) {
    for (const [suffix, type] of [
      ["score", "INTEGER"],
      ["grade", "TEXT"],
      ["severity", "TEXT"],
    ] as const) {
      const column = `${id}_${suffix}`;
      if (!present.has(column)) db.exec(`ALTER TABLE publist_cache ADD COLUMN ${column} ${type}`);
    }
  }
  // engine_version (2026-11-12): which release of the scoring engine wrote
  // the row. Rows written before this column existed keep NULL, which never
  // equals a real version — so they are re-audited once, as they should be.
  try {
    db.exec("ALTER TABLE publist_cache ADD COLUMN engine_version TEXT");
  } catch {}
  return db;
}

/**
 * A cached row is only an answer for the engine that produced it.
 *
 * The cache used to be keyed on the URL alone, so after a scoring release a
 * plain re-run kept every old score and audited only new publications — one
 * CSV, two scoring models, nothing on the page to tell them apart. A
 * successful row now counts as cached only when `engine_version` matches the
 * running engine (apps/cli/src/version.ts — the six package versions move
 * together, so the CLI's version IS the engine's).
 *
 * Permanent errors (404/410/403) say nothing about scoring — the file is
 * simply not there — so they stay cached across versions.
 */
export function getCached(
  db: Database.Database,
  fileURL: string,
  engineVersion: string = VERSION,
): CachedRow | undefined {
  return db
    .prepare(
      `SELECT * FROM publist_cache
        WHERE file_url = ?
          AND ((status = 'success' AND engine_version = ?) OR status = 'permanent_error')`,
    )
    .get(fileURL, engineVersion) as CachedRow | undefined;
}

/** Successful rows scored by a DIFFERENT engine version (or by a build that
 *  predates version tracking). They are re-audited, never reported. */
export function getStaleCount(db: Database.Database, engineVersion: string = VERSION): number {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM publist_cache
        WHERE status = 'success' AND (engine_version IS NULL OR engine_version <> ?)`,
    )
    .get(engineVersion) as { cnt: number };
  return row.cnt;
}

export function upsertResult(
  db: Database.Database,
  pub: Publication,
  result: AnalysisResult,
  engineVersion: string = VERSION,
): void {
  const catMap: Record<
    string,
    { score: number | null; grade: string | null; severity: string | null }
  > = {};
  for (const cat of result.categories) {
    catMap[cat.id] = {
      score: cat.score,
      grade: cat.grade,
      severity: cat.severity,
    };
  }

  // Collect critical findings
  const criticalFindings: string[] = [];
  for (const cat of result.categories) {
    if (cat.severity === "Critical") {
      for (const f of cat.findings) {
        criticalFindings.push(f);
      }
    }
  }

  const cols = ["file_url", "title", "publication_date", "pub_type", "overall_score", "grade"];
  const vals: any[] = [
    pub.fileURL,
    pub.title,
    pub.publicationDate,
    pub.pubType,
    result.overallScore,
    result.grade,
  ];

  for (const catId of CATEGORY_IDS) {
    const c = catMap[catId];
    cols.push(`${catId}_score`, `${catId}_grade`, `${catId}_severity`);
    vals.push(c?.score ?? null, c?.grade ?? null, c?.severity ?? null);
  }

  cols.push(
    "critical_findings",
    "page_count",
    "summary",
    "tags",
    "status",
    "error_message",
    "audited_at",
    "engine_version",
  );
  vals.push(
    criticalFindings.length > 0 ? criticalFindings.join("; ") : null,
    result.pageCount,
    pub.summary ?? null,
    pub.tags ? JSON.stringify(pub.tags) : null,
    "success",
    null,
    new Date().toISOString(),
    engineVersion,
  );

  const placeholders = cols.map(() => "?").join(", ");
  const sql = `INSERT OR REPLACE INTO publist_cache (${cols.join(", ")}) VALUES (${placeholders})`;
  db.prepare(sql).run(...vals);
}

export function upsertError(
  db: Database.Database,
  pub: Publication,
  errorMessage: string,
  permanent = false,
  engineVersion: string = VERSION,
): void {
  const status = permanent ? "permanent_error" : "error";
  db.prepare(
    `
    INSERT OR REPLACE INTO publist_cache (file_url, title, publication_date, pub_type, summary, tags, status, error_message, audited_at, engine_version)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?)
  `,
  ).run(
    pub.fileURL,
    pub.title,
    pub.publicationDate,
    pub.pubType,
    pub.summary ?? null,
    pub.tags ? JSON.stringify(pub.tags) : null,
    status,
    errorMessage,
    engineVersion,
  );
}

/** Every successful row scored by THIS engine version. Rows from another
 *  version are left out on purpose: a report must never mix scoring models
 *  (a stale row whose publication is still listed has already been re-audited
 *  by the time this is called; one that is no longer listed has no business
 *  in a current report). */
export function getAllSuccessful(
  db: Database.Database,
  engineVersion: string = VERSION,
): CachedRow[] {
  return db
    .prepare(
      "SELECT * FROM publist_cache WHERE status = 'success' AND engine_version = ? ORDER BY title ASC",
    )
    .all(engineVersion) as CachedRow[];
}

export function getErrorCount(db: Database.Database): number {
  const row = db
    .prepare("SELECT COUNT(*) as cnt FROM publist_cache WHERE status = ?")
    .get("error") as { cnt: number };
  return row.cnt;
}

export function backfillMetadata(db: Database.Database, pubs: Publication[]): number {
  const stmt = db.prepare(
    "UPDATE publist_cache SET summary = ?, tags = ? WHERE file_url = ? AND summary IS NULL",
  );
  let count = 0;
  const pubMap = new Map(pubs.map((p) => [p.fileURL, p]));
  const rows = db
    .prepare("SELECT file_url FROM publist_cache WHERE summary IS NULL AND status = ?")
    .all("success") as { file_url: string }[];
  for (const row of rows) {
    const pub = pubMap.get(row.file_url);
    if (pub) {
      stmt.run(pub.summary ?? null, pub.tags ? JSON.stringify(pub.tags) : null, row.file_url);
      count++;
    }
  }
  return count;
}

export function clearCache(db: Database.Database): void {
  db.prepare("DELETE FROM publist_cache").run();
}
