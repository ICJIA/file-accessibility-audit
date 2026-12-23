/**
 * Shared scoring types and helpers used by 2+ of the format scorers (PDF,
 * DOCX, PPTX, XLSX): the ScoringResult/PdfUaSignals result shapes, the
 * grade/severity thresholds, the WCAG-criteria annotator, and the
 * weighted-average aggregator. Extracted verbatim from scorer.ts in the
 * v1.34.0 structural split — scorer.ts re-exports ScoringResult/PdfUaSignals
 * from here so no other file's imports need to change.
 */
import { isRealLanguageSubtag } from "../languageSubtags.js";
import {
  GRADE_THRESHOLDS,
  SEVERITY_THRESHOLDS,
  SCORING_PROFILES,
  WCAG_CATEGORY_MAP,
} from "#config";
import {
  applyAdvisorySeverity,
  capScoreBySeverity,
  officeAction,
  officePlaceLine,
  type FindingCode,
  type OfficeFormat,
  type OfficeLocation,
} from "@file-audit/shared";
import type {
  CategoryResult,
  ScoreProfileResult,
  ScoringMode,
  WeightedProfile,
} from "@file-audit/shared";
import type { AdobeParityResult } from "./adobeParity.js";
import type { TableAnalysis } from "../qpdfStructTree.js";
import type { TableRegion } from "../pdfjsService.js";
import { detectLanguageMismatch, LANGUAGE_NAMES } from "../languagePlausibility.js";
import type { LanguageMismatch } from "../languagePlausibility.js";
import {
  detectScriptMismatch,
  latinLanguageName,
  scriptMismatchGateReason,
  SCRIPTS,
  type DominantScript,
  type ScriptMismatch,
} from "../scriptPlausibility.js";
import type { ConformanceVerdict } from "./conformance.js";
import { generateSummary } from "./summary.js";
import { fd } from "./findingDetails.js";

// Finding codes (findingDetails.ts) — re-exported so the four scorers import
// their tagging helpers from the same place as everything else they share.
export { fd, fdEach, withFindingDetails, type FindingMeta } from "./findingDetails.js";

// Machine-checkable PDF/UA-1 (ISO 14289-1) signals, summarized for the report's
// "Conformance signals" panel. These are SIGNALS, not a conformance verdict —
// a full PDF/UA-1 validation (the Matterhorn Protocol's failure conditions,
// many requiring human judgment) needs PAC or veraPDF. Sourced from pdfjs (XMP
// + content stream) and qpdf (structure tree, MarkInfo, fonts).
export interface PdfUaSignals {
  /** A PDF/UA identifier (pdfuaid:part) is declared in the XMP metadata. */
  hasIdentifier: boolean;
  /** The declared part number, e.g. "1" for PDF/UA-1. */
  part: string | null;
  /** Document has a logical structure tree (StructTreeRoot). */
  isTagged: boolean;
  /** MarkInfo /Marked true — real content is distinguished from artifacts. */
  isMarkedContent: boolean;
  /** Count of /Artifact marked-content runs (headers, footers, page numbers). */
  artifactRunCount: number;
  /** Depth of the structure tree (flat ≈ 1; richly nested ≥ 3). */
  structTreeDepth: number;
  fontCount: number;
  embeddedFontCount: number;
  /** All fonts are embedded (vacuously true when the document has no fonts). */
  allFontsEmbedded: boolean;
  /** A default document language is declared. */
  hasLanguage: boolean;
  /** A document title is present in the metadata. */
  hasTitle: boolean;
}

/** One entry of QpdfResult.fonts — kept structural so this module needs no
 *  qpdfService import. */
export interface FontCensusEntry {
  name: string;
  embedded: boolean;
  baseFonts?: string[];
}

// Subset-embedding prefix ("UEMGVF+Calibri" → "Calibri"), stripped when
// correlating qpdf's descriptor census with pdfjs's usage census.
const SUBSET_PREFIX = /^[A-Z]{6}\+/;

/**
 * Split a document's non-embedded fonts into those that actually paint
 * visible, non-whitespace text (flagged — a real garbling risk) and those
 * that never do (exempt). Word processors emit inter-run whitespace in the
 * paragraph's default font, and OCR layers paint in invisible mode 3; a font
 * that never shows a glyph cannot garble anything — a space extracts from
 * the encoding, not the font program — and Adobe Preflight passes such files
 * because it evaluates fonts *used for rendering*. Exemption requires the
 * pdfjs usage census: when `visibleTextFontNames` is absent (pre-v1.79.0
 * stored reports, or a text run whose font pdfjs could not resolve) every
 * non-embedded font stays flagged — the legacy behavior. A font entry whose
 * names cannot be matched errs toward flagged, never toward exempt.
 */
export function splitNonEmbeddedFonts(
  fonts: FontCensusEntry[],
  visibleTextFontNames: string[] | undefined,
): { flagged: FontCensusEntry[]; exempt: FontCensusEntry[] } {
  const notEmbedded = fonts.filter((f) => !f.embedded);
  if (!visibleTextFontNames) return { flagged: notEmbedded, exempt: [] };
  const visible = new Set(visibleTextFontNames.map((n) => n.replace(SUBSET_PREFIX, "")));
  const paintsVisibleText = (f: FontCensusEntry): boolean =>
    [f.name, ...(f.baseFonts ?? [])].some((n) => visible.has(n.replace(SUBSET_PREFIX, "")));
  return {
    flagged: notEmbedded.filter(paintsVisibleText),
    exempt: notEmbedded.filter((f) => !paintsVisibleText(f)),
  };
}

export interface ScoringResult {
  overallScore: number;
  grade: string;
  isScanned: boolean;
  executiveSummary: string;
  categories: CategoryResult[];
  warnings: string[];
  scoringMode: ScoringMode;
  scoreProfiles: Record<ScoringMode, ScoreProfileResult>;
  // Adobe Acrobat's built-in Accessibility Checker runs 32 binary rules, most
  // of which pass vacuously on documents with sparse structure. This field
  // mirrors that 32-rule output alongside our verdict so users can reconcile
  // the divergence. NOT an aggregated "Adobe score" — qualitative only.
  // PDF-only: Adobe Acrobat parity report. Optional — omitted for .docx.
  adobeParity?: AdobeParityResult;
  // Binary WCAG 2.1 conformance verdict, computed independently of the
  // weighted score. The score is a prioritised-readiness metric with partial
  // credit; this is the honest pass/fail answer. See conformance.ts.
  conformance: ConformanceVerdict;
  // PDF-only: machine-checkable PDF/UA-1 signals, surfaced as a "conformance
  // signals" panel. Optional — omitted for .docx (no PDF/UA concept applies).
  pdfUa?: PdfUaSignals;
  /** Which generation of Matterhorn engine censuses produced this result
   *  (v1.94.0 writes 2). The report page's Matterhorn panel demotes
   *  census-backed checkpoints to veraPDF-era coverage when this is absent —
   *  a stored report from before the censuses must never render "No
   *  machine-detected issues" for a check that never existed (RB-review F7). */
  matterhornCensusGeneration?: number;
  /** Version of the result's shape — RESULT_SCHEMA_VERSION (packages/shared);
   *  1 is the release that added `findingDetails` to every category. Always
   *  set by the four scorers (withFindingDetails); optional in the type only
   *  because stored reports and hand-built results predate it. */
  schemaVersion?: number;
  /** The analyzer package's version at the time this result was computed.
   *  Always set by the four scorers; optional for the same reason. */
  engineVersion?: string;
}

/**
 * True when a StructTreeRoot exists but demonstrably references NO content —
 * the document is "tagged" only in the sense that the root object is present.
 *
 * WHY: both the scorer and the conformance gate used to treat the mere
 * PRESENCE of a StructTreeRoot as proof of tagging. A file whose tag tree
 * holds nothing (every character of body text outside it) therefore scored a
 * perfect Text Extractability and returned "no automated WCAG failures",
 * while the SAME file with the root stripped correctly failed 1.3.1 — so
 * adding an empty root laundered a failing document into a clean verdict.
 * A screen reader following those tags gets exactly what it gets from an
 * untagged file: nothing.
 *
 * Deliberately a CONJUNCTION of independent signals, and every one of them
 * must be present-and-empty rather than merely absent. An extraction gap in
 * any single signal can then only suppress the finding, never fabricate it —
 * the same "assert from measured evidence, never from a missing field"
 * discipline the rest of the gate follows.
 *
 * `textLength` is the raw character count, NOT the 50-char `hasText`
 * heuristic: the claim being made is "this text is outside the tree", which
 * is only meaningful if there is text at all.
 */
export function structTreeIsContentFree(
  qpdf: {
    hasStructTree: boolean;
    paragraphCount?: number;
    headings?: unknown[];
    images?: unknown[];
    tables?: unknown[];
    lists?: unknown[];
    contentOrder?: number[];
    structTreeMcidsByPage?: Record<number, number[]>;
  },
  pdfjs: { textLength?: number },
): boolean {
  if (!qpdf.hasStructTree) return false;
  // There must be text that the tree is failing to cover.
  if (!(typeof pdfjs.textLength === "number" && pdfjs.textLength > 0)) return false;
  // No content-bearing structure element of any kind.
  if (qpdf.paragraphCount !== 0) return false;
  for (const list of [qpdf.headings, qpdf.images, qpdf.tables, qpdf.lists]) {
    if (!Array.isArray(list) || list.length > 0) return false;
  }
  // No marked content reachable from the tree, by either collection route.
  if (!Array.isArray(qpdf.contentOrder) || qpdf.contentOrder.length > 0) return false;
  const byPage = qpdf.structTreeMcidsByPage;
  if (!byPage || typeof byPage !== "object") return false;
  if (Object.keys(byPage).length > 0) return false;
  return true;
}

/** More than this share of a document's visible text inside /Artifact runs
 *  means its body, not its page furniture, is marked as decoration.
 *
 *  Measured on the real test set (98 PDFs, 2026-12-04): running headers,
 *  footers and page numbers put at most 19% of a document's text in artifact
 *  runs (median 0.06%), and the next document up is at 100% — eight files
 *  whose entire text is one artifact run per page. Nothing lies between, so
 *  "most of the text" is the line, with room on both sides. */
export const ARTIFACT_TEXT_MAJORITY = 0.5;
/** …and at least this many characters: a three-word page is not a body. */
export const ARTIFACT_TEXT_MIN_CHARS = 200;

/**
 * Is most of this tagged document's text marked as decoration?
 *
 * An /Artifact run tells assistive technology to skip what is inside it. It
 * is the right mark for a page number or a running header; around a
 * document's own words it hides them — the page looks complete and a screen
 * reader is given a fraction of it (WCAG 1.3.1). Returns the counts, or null
 * when the rule does not apply (no tags, or pdf.js fields absent on a stored
 * payload).
 */
export function textMarkedAsArtifact(
  qpdf: { hasStructTree: boolean },
  pdfjs: {
    artifactVisibleChars?: number;
    taggedVisibleChars?: number;
    untaggedVisibleChars?: number;
  },
): { artifactChars: number; totalChars: number; share: number } | null {
  if (!qpdf.hasStructTree) return null;
  const artifactChars = pdfjs.artifactVisibleChars;
  if (typeof artifactChars !== "number" || artifactChars < ARTIFACT_TEXT_MIN_CHARS) return null;
  const totalChars =
    artifactChars + (pdfjs.taggedVisibleChars ?? 0) + (pdfjs.untaggedVisibleChars ?? 0);
  const share = artifactChars / Math.max(1, totalChars);
  return share > ARTIFACT_TEXT_MAJORITY ? { artifactChars, totalChars, share } : null;
}

/**
 * Whole pages marked as decoration, in a document that is otherwise readable
 * (2026-12-23). textMarkedAsArtifact() above takes the documents that are
 * mostly hidden; this takes the rest. `share` is of the document's visible text.
 */
export function pagesMarkedAsArtifact(
  qpdf: { hasStructTree: boolean },
  pdfjs: Parameters<typeof textMarkedAsArtifact>[1] & {
    decorationPages?: { count: number; pages: number[]; chars: number };
  },
): { count: number; pages: number[]; chars: number; share: number } | null {
  const found = pdfjs.decorationPages;
  if (!qpdf.hasStructTree || !found || textMarkedAsArtifact(qpdf, pdfjs)) return null;
  const total =
    (pdfjs.artifactVisibleChars ?? 0) +
    (pdfjs.taggedVisibleChars ?? 0) +
    (pdfjs.untaggedVisibleChars ?? 0);
  return { ...found, share: found.chars / Math.max(1, total) };
}

/** "page 3", or "pages 3, 5, 8 and 2 more". */
export function hiddenPageNames(found: { count: number; pages: number[] }): string {
  const more = found.count - found.pages.length;
  return `page${found.count === 1 ? "" : "s"} ${found.pages.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}

/** From this share of a document's visible text, words that no tag leads to
 *  fail 1.3.1.
 *
 *  Measured on 680 tagged PDFs from past agency audits (2026-12-23): one has
 *  text its tags do not lead to at all (a tag root with nothing in it, 100%),
 *  the next two are at 13% and 9%, and every other is at 3% or less. */
export const TEXT_OUTSIDE_TREE_MIN_SHARE = 0.2;
/** …and at least this many characters, as in the rules beside it. */
export const TEXT_OUTSIDE_TREE_MIN_CHARS = 200;

/**
 * Text that is marked on the page as tagged, but that no tag refers to.
 *
 * Tagging has two halves: a numbered mark around the words on the page, and a
 * tag in the tree that names the number. A screen reader starts from the tree,
 * so when tags are deleted, or the tree is empty, the words are never reached,
 * though every one of them still carries its mark. The count of tagged text
 * looked at the marks alone, and a report with four fifths of its tags deleted
 * scored 100 (2026-12-23).
 *
 * `share` is of all text that is not decoration, and counts text with no mark
 * at all too, since neither can be reached. Null when the rule does not apply
 * or the evidence is not there: no tags, a tree that could not be walked to the
 * end, a stored result from before.
 */
export function textOutsideTagTree(
  qpdf: { hasStructTree: boolean; allTreeMcidsByPage?: Record<number, number[]> | null },
  pdfjs: {
    taggedCharsByMcid?: Record<number, Record<string, number>>;
    untaggedVisibleChars?: number;
  },
): {
  lostChars: number;
  unreachedChars: number;
  totalChars: number;
  share: number;
  pages: number[];
} | null {
  if (!qpdf.hasStructTree || !qpdf.allTreeMcidsByPage || !pdfjs.taggedCharsByMcid) return null;
  let lostChars = 0;
  let reached = 0;
  const pages: number[] = [];
  for (const [page, runs] of Object.entries(pdfjs.taggedCharsByMcid)) {
    const inTree = new Set((qpdf.allTreeMcidsByPage[Number(page)] ?? []).map(String));
    let lostHere = 0;
    for (const [ids, chars] of Object.entries(runs)) {
      // "?" is a mark whose number could not be read: no claim about it.
      if (ids.split(",").some((id) => id === "?" || inTree.has(id))) reached += chars;
      else lostHere += chars;
    }
    lostChars += lostHere;
    if (lostHere > 0 && pages.length < 12) pages.push(Number(page));
  }
  const unreachedChars = lostChars + (pdfjs.untaggedVisibleChars ?? 0);
  const totalChars = unreachedChars + reached;
  const share = unreachedChars / Math.max(1, totalChars);
  return lostChars >= TEXT_OUTSIDE_TREE_MIN_CHARS && share >= TEXT_OUTSIDE_TREE_MIN_SHARE
    ? { lostChars, unreachedChars, totalChars, share, pages }
    : null;
}

/**
 * A tagged PDF with no text and no stored picture: whatever is on its pages
 * is DRAWN — lines, shapes, fills (a blank file never gets here: it is
 * refused, emptyDocument.ts). "described" when the tags hold at least one
 * figure and every figure has a text alternative; "undescribed" otherwise;
 * null when this is not that kind of document.
 *
 * Shared by the text-extractability scorer and the conformance gate so the
 * grade never counts what the verdict does not name (2026-12-04: such a page
 * was Critical beside "no automated failures").
 */
export function drawingsOnlyDocument(
  qpdf: { hasStructTree: boolean; imageObjectCount: number; images: Array<{ hasAlt: boolean }> },
  pdfjs: { error?: string | null; textLength: number; imageCount: number },
): "described" | "undescribed" | null {
  if (pdfjs.error || !qpdf.hasStructTree) return null;
  if (pdfjs.textLength !== 0 || pdfjs.imageCount > 0 || qpdf.imageObjectCount > 0) return null;
  return qpdf.images.length > 0 && qpdf.images.every((f) => f.hasAlt) ? "described" : "undescribed";
}

/**
 * Which of a Word document's look-alike headings are scored, and which one —
 * if any — is a letterhead line.
 *
 * ONE LINE ABOVE THE FIRST HEADING IS A LETTERHEAD (owner decision,
 * 2026-12-04). In a document that HAS real headings, a SINGLE paragraph that
 * only looks like a heading and sits ABOVE the first real heading is a
 * letterhead or title line — an organisation's name over an agenda — not an
 * unmarked section heading: it is not scored and no criterion is asserted.
 * Two or more such lines above the first real heading are scored as before,
 * and so is every look-alike line after it. (A document with NO real
 * headings is the older one-is-a-title rule, VISUAL_HEADINGS_FOR_FAILURE, and
 * is not touched here.)
 *
 * The one function scoreDocxHeadings and the Word conformance gate both call,
 * so the grade and the verdict cannot disagree about which lines count.
 */
export function docxLookalikeHeadings<T extends { beforeFirstHeading?: boolean }>(a: {
  headings: readonly unknown[];
  fakeHeadings: readonly T[];
}): { scored: T[]; letterhead: T | null } {
  const above = a.fakeHeadings.filter((f) => f.beforeFirstHeading === true);
  const letterhead = a.headings.length > 0 && above.length === 1 ? above[0]! : null;
  return {
    scored: letterhead ? a.fakeHeadings.filter((f) => f !== letterhead) : [...a.fakeHeadings],
    letterhead,
  };
}

/**
 * Does this table have header cells where a header is?
 *
 * `hasHeaders` says only that a <TH> exists somewhere in the table. One in
 * the last cell, or a totals row tagged <TH>, labels no column and no row
 * (TableAnalysis.headersMisplaced, 2026-12-04) — such a table is scored, and
 * named in the verdict, as a table without header cells. The one predicate
 * the PDF table scorer and the conformance gate share.
 */
export function hasHeaderStructure(t: {
  hasHeaders: boolean;
  headersMisplaced?: boolean;
}): boolean {
  return t.hasHeaders && t.headersMisplaced !== true;
}

/**
 * Is this document pictures of pages?
 *
 * A page almost wholly covered by one image, with almost no real text on it,
 * is a picture of a page (pdfjsService: pagePictureCount). When MOST of a
 * document's pages are, the document is an image of text — whatever alt text
 * the pictures carry, and whether or not a footer line was typed under each.
 * A description does not make a page of words readable, searchable or
 * resizable.
 *
 * "Most" is more than half. Measured on the real test set (98 PDFs,
 * 2026-12-04): reports with full-page cover art have 1 or 2 such pages —
 * at most 2 of 38 in a long report, and 2 of 4 in the one four-page report
 * with picture covers front and back, which is exactly half and must not
 * trigger. Scanned documents have all of them.
 */
export function documentIsPicturesOfPages(pdfjs: {
  error?: string | null;
  pageCount?: number;
  pagePictureCount?: number;
  pagePicturePages?: number[];
}): { count: number; total: number; pages: number[] } | null {
  if (pdfjs.error) return null;
  const count = pdfjs.pagePictureCount;
  const total = pdfjs.pageCount;
  if (typeof count !== "number" || typeof total !== "number" || total <= 0) return null;
  return count > 0 && count * 2 > total
    ? { count, total, pages: pdfjs.pagePicturePages ?? [] }
    : null;
}

/**
 * The most Text Extractability can score when `share` of the visible text
 * cannot be reached through the tags (painted outside them, or marked as
 * decoration).
 *
 *   a tenth or less  → 50   (Moderate; the floor of the rule that applies it)
 *   a tenth to half  → 50 falling to 40   (still Moderate)
 *   more than half   → 40 falling to 0    (Critical: most of the text)
 *
 * Until 2026-12-04 this was one flat 50 from a tenth to all of the text, so a
 * document a screen reader could read a tenth of sat in the same band as one
 * with a stray paragraph outside its tags. "Most of the text" is the line
 * between Moderate and Critical — the same line the artifact rule uses.
 */
export function unreachableTextCeiling(share: number): number {
  const s = Math.min(1, Math.max(0.1, share));
  return Math.round(s <= 0.5 ? 50 - ((s - 0.1) / 0.4) * 10 : (40 * (1 - s)) / 0.5);
}

/**
 * How many painted CONTENT images have no <Figure> tag covering them —
 * images that participate in the reading order and require a text
 * alternative, but are absent from the structure tree entirely.
 *
 * Returns null when the question cannot be answered from measured evidence
 * (pdfjs failed, or it never reported artifact coverage), so callers can stay
 * honest instead of guessing.
 *
 * WHY `nonArtifactImageCount` AND NOT the raw image count: the raw count
 * includes decorative graphics the author correctly marked as /Artifact, and
 * that noise is exactly why this signal used to be advisory-only. pdfjs walks
 * the content stream and already excludes anything inside an /Artifact run,
 * so what remains is the set that genuinely needs alt text.
 *
 * WHY per image, by the run it is painted in (v1.166.1): this used to be
 * images painted minus <Figure> tags, and a count cannot tell which image
 * belongs to which tag. One figure that paints a picture AND its drop
 * shadow — a real Word for Microsoft 365 export drew its logo exactly so —
 * made the shadow a phantom "untagged" image (that document fell from C to
 * D, and a fully repaired copy still could not rise above C). Clamping at
 * zero also let vector-only figures (44 figures over 5 rasters is real,
 * observed in controls/) hide images that no tag reached at all. Now an
 * image is untagged exactly when the finding says so: none of the runs it
 * is painted inside is reachable from the live tag tree — painted outside
 * marked content, or inside a run nothing in the tree claims.
 *
 * An image tagged inside a text element (a <Sect>, a <P>) IS in the
 * reading order, and is not counted here: imagesInTextElements counts it
 * (decided and built 2026-12-03).
 *
 * The subtraction remains only for inputs that predate the per-image
 * evidence (stored payloads, hand-built test results).
 */
/** How many Office places of one kind are named one by one (2026-12-03). */
export const MAX_OFFICE_PLACES = 25;

/**
 * "Where to fix it" for Word, PowerPoint and Excel (2026-12-03): one finding
 * per image, table or link that fails, saying where it is as the program
 * shows it — slide, sheet and cell, the heading it sits under, its name in
 * the Selection Pane — then one line counting the rest. Never moves a score.
 */
/** Each format's place codes, written out so every registered code appears
 *  in the scoring sources (findingCodes.test 2c). */
const OFFICE_PLACE_CODES = {
  docx: {
    alt_text: ["docx.alt_text.where_image", "docx.alt_text.where_more"],
    table_markup: ["docx.table_markup.where_table", "docx.table_markup.where_more"],
    link_quality: ["docx.link_quality.where_link", "docx.link_quality.where_more"],
  },
  pptx: {
    alt_text: ["pptx.alt_text.where_image", "pptx.alt_text.where_more"],
    table_markup: ["pptx.table_markup.where_table", "pptx.table_markup.where_more"],
    link_quality: ["pptx.link_quality.where_link", "pptx.link_quality.where_more"],
  },
  xlsx: {
    alt_text: ["xlsx.alt_text.where_image", "xlsx.alt_text.where_more"],
    table_markup: ["xlsx.table_markup.where_table", "xlsx.table_markup.where_more"],
    link_quality: ["xlsx.link_quality.where_link", "xlsx.link_quality.where_more"],
  },
} as const satisfies Record<
  OfficeFormat,
  Record<"alt_text" | "table_markup" | "link_quality", readonly [FindingCode, FindingCode]>
>;

export function officeWhereFindings(
  format: OfficeFormat,
  category: "alt_text" | "table_markup" | "link_quality",
  locs: OfficeLocation[],
): string[] {
  const [placeCode, moreCode] = OFFICE_PLACE_CODES[format][category];
  const out = locs.slice(0, MAX_OFFICE_PLACES).map(
    (loc) =>
      fd(placeCode, {
        office: loc,
      })`Where: ${officePlaceLine(loc)}. ${officeAction(loc, format)}.`,
  );
  const more = locs.length - MAX_OFFICE_PLACES;
  if (more > 0) {
    const noun =
      category === "alt_text" ? "image(s)" : category === "table_markup" ? "table(s)" : "link(s)";
    out.push(fd(moreCode, { count: more })`And ${more} more ${noun} like these.`);
  }
  return out;
}

type ImageRun = { page: number; mcids: number[]; formMcids?: number[]; box?: number[] };

/**
 * Does the tag tree reach this number of this run (2026-12-03)? A number the
 * run opened inside a form XObject is that XObject's; any other is the
 * page's own, and the tree reaches it only if the tree lists it as the
 * page's own content — a number it reaches only inside another stream
 * (an MCR with /Stm) is a different piece of content that happens to share
 * the number.
 */
function reaches(
  run: ImageRun,
  m: number,
  set: Set<number> | undefined,
  streamOnly: Set<number> | undefined,
): boolean {
  if (!set?.has(m)) return false;
  return run.formMcids?.includes(m) === true || !streamOnly?.has(m);
}
const pageSets = (m: Record<number, number[]> | undefined) =>
  new Map(Object.entries(m ?? {}).map(([page, mcids]) => [Number(page), new Set(mcids)]));

/** The content images untaggedContentImageCount counts, one entry per image
 *  (page, enclosing runs, and where on the page). Null when that count could
 *  only be estimated — no per-image evidence — or could not be measured. */
export function untaggedContentImageRuns(
  qpdf: {
    images?: Array<{ ref?: string }>;
    structTreeMcidsByPage?: Record<number, number[]>;
    streamOnlyMcidsByPage?: Record<number, number[]>;
  },
  pdfjs: {
    error?: string | null;
    nonArtifactImageCount?: number;
    nonArtifactImageRuns?: ImageRun[];
  },
): ImageRun[] | null {
  if (pdfjs.error || typeof pdfjs.nonArtifactImageCount !== "number") return null;
  if (!Array.isArray(pdfjs.nonArtifactImageRuns)) return null;
  const reachable = qpdf.structTreeMcidsByPage;
  if (!reachable) {
    // No tag tree to reach anything from: with no figure either, every content
    // image is outside the tags — the same number the count below estimates.
    const tagged = Array.isArray(qpdf.images) ? qpdf.images.filter((img) => img.ref).length : 0;
    return tagged === 0 ? pdfjs.nonArtifactImageRuns : null;
  }
  const byPage = pageSets(reachable);
  const streamOnly = pageSets(qpdf.streamOnlyMcidsByPage);
  return pdfjs.nonArtifactImageRuns.filter(
    (img) =>
      !img.mcids.some((m) => reaches(img, m, byPage.get(img.page), streamOnly.get(img.page))),
  );
}

/**
 * Content images that ARE in the tags, but only inside a text element — a
 * paragraph, heading, list item or table cell — with no Figure, Formula,
 * Link or Artifact around them and no text alternative on anything around
 * them (2026-12-03). A screen reader reaches them and has nothing to say. An
 * empty list when the evidence is missing (results from before it).
 */
export function imagesInTextElements(
  qpdf: {
    structTreeMcidsByPage?: Record<number, number[]>;
    plainContentMcidsByPage?: Record<number, number[]>;
    streamOnlyMcidsByPage?: Record<number, number[]>;
  },
  pdfjs: {
    error?: string | null;
    nonArtifactImageRuns?: ImageRun[];
  },
): ImageRun[] {
  const plain = qpdf.plainContentMcidsByPage;
  const reachable = qpdf.structTreeMcidsByPage;
  if (pdfjs.error || !plain || !reachable || !Array.isArray(pdfjs.nonArtifactImageRuns)) return [];
  const plainBy = pageSets(plain);
  const reachableBy = pageSets(reachable);
  const streamOnly = pageSets(qpdf.streamOnlyMcidsByPage);
  return pdfjs.nonArtifactImageRuns.filter((run) => {
    const p = plainBy.get(run.page);
    const r = reachableBy.get(run.page);
    const so = streamOnly.get(run.page);
    if (!p || !r) return false;
    // Plain content is the page's own (no /Stm reference ever enters it), so
    // only the run's page-level numbers can be in it.
    const own = (m: number) => !run.formMcids?.includes(m);
    // In a text element, and in nothing that covers it.
    return (
      run.mcids.some((m) => own(m) && p.has(m)) &&
      !run.mcids.some((m) => reaches(run, m, r, so) && !(own(m) && p.has(m)))
    );
  });
}

export function untaggedContentImageCount(
  qpdf: {
    images?: Array<{ ref?: string }>;
    structTreeMcidsByPage?: Record<number, number[]>;
  },
  pdfjs: {
    error?: string | null;
    nonArtifactImageCount?: number;
    nonArtifactImageRuns?: Array<{ page: number; mcids: number[] }>;
  },
): number | null {
  if (pdfjs.error) return null;
  if (typeof pdfjs.nonArtifactImageCount !== "number") return null;
  const runs = qpdf.structTreeMcidsByPage ? untaggedContentImageRuns(qpdf, pdfjs) : null;
  if (runs) return runs.length;
  const taggedFigures = Array.isArray(qpdf.images)
    ? qpdf.images.filter((img) => img.ref).length
    : 0;
  return Math.max(0, pdfjs.nonArtifactImageCount - taggedFigures);
}

export function getGrade(score: number): string {
  for (const t of GRADE_THRESHOLDS) {
    if (score >= t.min) return t.grade;
  }
  return "F";
}

export function getSeverity(score: number | null): string | null {
  if (score === null) return null;
  for (const t of SEVERITY_THRESHOLDS) {
    if (score >= t.min) return t.severity;
  }
  return "Critical";
}

export const clamp100 = (n: number): number => Math.max(0, Math.min(100, Math.round(n)));

// Attach the published WCAG 2.1 success-criteria mapping to each category so
// the methodology is auditable per-category and the UI can show it inline.
/** Re-exported so the four scorers import their post-passes from one place;
 *  the logic lives in @file-audit/shared beside the severity thresholds it
 *  overrides. */
export { applyAdvisorySeverity };

export function applyWcagCriteria(categories: CategoryResult[]): void {
  for (const category of categories) {
    const criteria = WCAG_CATEGORY_MAP[category.id];
    if (criteria) category.wcagCriteria = criteria.map((c) => ({ ...c }));
  }
}

export function aggregateScore(
  categories: CategoryResult[],
  isScanned: boolean,
  mode: WeightedProfile,
  conformance: ConformanceVerdict,
  noun: string = "PDF",
): {
  overallScore: number;
  grade: string;
  executiveSummary: string;
  profile: ScoreProfileResult;
} {
  const applicable = categories.filter((c) => c.score !== null);

  // A category that could not be assessed counts as PASSING, and stays in the
  // denominator. A document with no tables does not have a table-markup
  // problem — it has no tables.
  //
  // Dropping those categories and renormalizing (the behaviour through
  // v1.58.2) shrank the denominator, so a simple document's single fault
  // dominated its score. Reported from the field: a one-page notice and a
  // longer agenda with the IDENTICAL missing-title fault scored 71 and 79 —
  // the notice worse despite having strictly FEWER findings, purely because
  // only 3 of its 10 categories could be checked at all while the agenda had
  // 7. Both now score 79. The effect was the original renormalization bug,
  // which capping first the letter and then the score had only half-fixed:
  // the ordering of the LETTERS came right while the numbers still inverted.
  //
  // Two things this must NOT do, both found by test rather than by argument:
  //
  //   - `notAssessed` categories are still EXCLUDED from the denominator.
  //     Null means two different things, and the reports already distinguish
  //     them: "no tables were found" (not applicable — nothing to fail, count
  //     it as passing) versus "contrast could not be resolved in this version"
  //     (not assessed — we do not know, and scoring it as a pass would be an
  //     unverified claim on a page whose whole value is not making those).
  //
  //   - A SCANNED document scores 0, not a share of the checklist it dodged.
  //     Its categories come back null because there is no extractable content
  //     to check, which is the opposite of "nothing wrong": a screen reader
  //     gets nothing at all. Without this guard the scanned fixture scored 55.
  if (isScanned) {
    const grade = getGrade(0);
    const executiveSummary = generateSummary(0, grade, isScanned, categories, conformance, noun);
    return {
      overallScore: 0,
      grade,
      executiveSummary,
      profile: {
        mode,
        label: SCORING_PROFILES[mode].label,
        description: SCORING_PROFILES[mode].description,
        overallScore: 0,
        grade,
        executiveSummary,
        categoryScores: Object.fromEntries(categories.map((c) => [c.id, c.score])),
        categories,
      },
    };
  }

  const counted = categories.filter((c) => c.score !== null || c.notAssessed !== true);
  const fullWeight = counted.reduce((sum, c) => sum + c.weight, 0);
  const rawScore =
    fullWeight === 0
      ? 0
      : Math.round(counted.reduce((sum, c) => sum + (c.score ?? 100) * (c.weight / fullWeight), 0));

  // The SCORE is then capped by the worst unresolved finding, and the grade
  // derived from it exactly as it always was. Without the cap, four perfect
  // categories outvote one catastrophic one — two PDFs missing both title and
  // language (Critical) graded B, above a Word file with strictly the milder
  // defect. Capping the LETTER instead (v1.58.0) fixed that but severed the
  // number from the grade, so a report read "D" above "80/100"; capping the
  // score keeps GRADE_THRESHOLDS the one consistent scale. See
  // SEVERITY_GRADE_CAPS in packages/shared for the full case.
  //
  // `applicable` rather than `categories`: an unassessed category has no
  // severity to cap with.
  const overallScore = capScoreBySeverity(rawScore, applicable) ?? rawScore;

  const grade = getGrade(overallScore);
  const executiveSummary = generateSummary(
    overallScore,
    grade,
    isScanned,
    categories,
    conformance,
    noun,
  );

  return {
    overallScore,
    grade,
    executiveSummary,
    profile: {
      mode,
      label: SCORING_PROFILES[mode].label,
      description: SCORING_PROFILES[mode].description,
      overallScore,
      grade,
      executiveSummary,
      categoryScores: Object.fromEntries(
        categories.map((category) => [category.id, category.score]),
      ),
      categories,
    },
  };
}

// ---------------------------------------------------------------------------
// Link-text classification (WCAG 2.4.4) — ONE doctrine for all four formats.
// Moved here from pdf.ts so docx/pptx/xlsx apply the identical calibration
// decided in v1.25.0: a visible raw URL SATISFIES 2.4.4 (the destination is
// programmatically determinable) and is advisory-only; empty, vague, or
// too-short text is the actual violation.
// ---------------------------------------------------------------------------

const VAGUE_LINK_PHRASES = new Set([
  "click here",
  "click",
  "here",
  "read more",
  "more",
  "learn more",
  "see more",
  "this",
  "this link",
  "link",
  "link here",
  "go",
  "go here",
  "continue",
  "details",
  "see details",
  "more info",
  "more information",
  "info",
  "download",
  "view",
  "open",
  "visit",
  "click this link",
]);

/**
 * `"unnamed"` and `"vague"` were ONE class ("needsFix") until 2026-08-31, and
 * merging them is what let three Office formats deduct for something the
 * report could not tie to any criterion. They fail for different reasons and
 * only one of them is machine-confirmable:
 *
 *   unnamed — the link has NO text at all. A link is a user interface
 *             component, and WCAG 4.1.2 Name, Role, Value (Level A) requires
 *             every one of them to have a programmatically determinable name.
 *             There is no context escape hatch in 4.1.2: a name is present or
 *             it is not, which makes this the one link-text defect an
 *             automated check can assert. SCORED.
 *   vague   — the link has text, but weak text ("click here", "more", "»").
 *             WCAG 2.4.4 Link Purpose (Level A) is satisfied by the link text
 *             "together with its programmatically determined link context" —
 *             the sentence around it — which a text-only check cannot weigh.
 *             Judging the text ALONE is 2.4.9, Level AAA, outside the legal
 *             minimum. REPORTED, NEVER SCORED. This is the rule the PDF path
 *             adopted in the 2026-08-29 legal-only sweep; the Office scorers
 *             kept penalising it for two days longer, under a comment in this
 *             very file claiming they applied "the identical doctrine".
 *   rawUrl  — visible URL. The destination IS determinable, so 2.4.4 is met.
 *             Advisory only.
 */
export type LinkClass = "descriptive" | "rawUrl" | "unnamed" | "vague";

// ---------------------------------------------------------------------------
// Language-tag shape check (WCAG 3.1.1 / Matterhorn 11, v1.92.0).
//
// A /Lang whose value screen readers cannot parse ("english", "en_US", free
// text) defeats pronunciation switching exactly as if no language were set —
// but the document still HAS a declaration, so this is scored as partial
// credit with a targeted fix. Since v1.136.0 (the legal-only sweep) the gate
// also asserts it as 3.1.1: the language is not programmatically determined.
//
// SHAPE first: the primary subtag must be the 2–3 letters every real-world
// language code uses (ISO 639), followed by ordinary hyphenated subtags. This
// catches the actual field failures ("english", "en_US", "English (US)").
//
// Then the primary subtag must be a real language (2026-12-04 —
// languageSubtags.ts). Shape alone accepted "zz", "xx" and "und"
// ("undetermined"), which tell a screen reader nothing. A two-letter code is
// checked against the closed ISO 639-1 list; a three-letter code is refused
// only when it is one of the standard's "not a language" codes, so no
// legitimate exotic language is ever turned away.
// ---------------------------------------------------------------------------
export function isPlausibleLanguageTag(tag: string): boolean {
  const t = tag.trim();
  if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{1,8})*$/.test(t)) return false;
  return isRealLanguageSubtag(t.split("-")[0]!);
}

// ---------------------------------------------------------------------------
// The declared-language verdict (2026-10-05): PDF's two checks as one
// function, so every format that declares a document language judges it the
// same way. A value that is not a language code, or a well-formed code the
// text overwhelmingly contradicts (languagePlausibility.ts — four guards,
// deliberately hard to trigger), earns half the language credit and is a
// 3.1.1 failure. `declaredElsewhere` is Office's own guard: Word and
// PowerPoint also declare language per run, so a language the file itself
// declares somewhere is never called a mismatch — a screen reader switches
// to it there.
// ---------------------------------------------------------------------------
export type DeclaredLanguageVerdict =
  | { kind: "ok" }
  | { kind: "unusable" }
  | { kind: "mismatch"; mismatch: LanguageMismatch }
  | { kind: "script"; mismatch: ScriptMismatch };

/** What a Word or PowerPoint analysis knows about its text and languages. */
export interface LanguageEvidence {
  textSample?: string;
  declaredLanguages?: string[];
  dominantScript?: DominantScript | null;
  otherScriptLanguages?: string[];
}

export function judgeDeclaredLanguage(
  declared: string,
  evidence: LanguageEvidence,
): DeclaredLanguageVerdict {
  const { textSample, declaredLanguages: declaredElsewhere = [] } = evidence;
  const tag = declared.trim();
  if (!isPlausibleLanguageTag(tag)) return { kind: "unusable" };
  // Another alphabet altogether (2026-12-23) — scriptPlausibility.ts.
  const script = detectScriptMismatch(evidence.dominantScript, tag, [
    ...declaredElsewhere,
    ...(evidence.otherScriptLanguages ?? []),
  ]);
  if (script) return { kind: "script", mismatch: script };
  const mismatch = detectLanguageMismatch(textSample ?? "", tag);
  if (!mismatch || declaredElsewhere.includes(mismatch.detected)) return { kind: "ok" };
  return { kind: "mismatch", mismatch };
}

const languageName = (code: string): string => LANGUAGE_NAMES[code] ?? code;

/** The report findings for an Office declaration judged unusable or
 *  contradicted — worded once for Word and PowerPoint, after PDF's (which
 *  keeps its own Acrobat-specific steps). `howToFixMismatch` is the
 *  program's own route to marking the text with its real language; doing it
 *  declares that language on the text, which is exactly what clears the
 *  finding (the declared-elsewhere guard). */
export function officeLanguageFindings(
  verdict: Exclude<DeclaredLanguageVerdict, { kind: "ok" }>,
  declared: string,
  noun: "document" | "presentation",
  howToFixMismatch: string,
): string[] {
  // Finding codes are per format; the noun says which format is asking.
  const code =
    noun === "document"
      ? ({
          unusable: "docx.title_language.language_unusable",
          unusableFix: "docx.title_language.language_unusable_fix",
          mismatch: "docx.title_language.language_mismatch",
          evidence: "docx.title_language.language_mismatch_evidence",
          mismatchFix: "docx.title_language.language_mismatch_fix",
          script: "docx.title_language.language_other_alphabet",
          scriptEvidence: "docx.title_language.language_other_alphabet_evidence",
          mixed: "docx.title_language.language_mismatch_mixed_note",
        } as const)
      : ({
          unusable: "pptx.title_language.language_unusable",
          unusableFix: "pptx.title_language.language_unusable_fix",
          mismatch: "pptx.title_language.language_mismatch",
          evidence: "pptx.title_language.language_mismatch_evidence",
          mismatchFix: "pptx.title_language.language_mismatch_fix",
          script: "pptx.title_language.language_other_alphabet",
          scriptEvidence: "pptx.title_language.language_other_alphabet_evidence",
          mixed: "pptx.title_language.language_mismatch_mixed_note",
        } as const);
  if (verdict.kind === "unusable") {
    return [
      fd(
        code.unusable,
      )`Language declared as "${declared}" — this is not a usable language code, so screen readers may ignore it and fall back to their default pronunciation. Language codes are short standard identifiers such as "en-US" (US English) or "es" (Spanish), not language names.`,
      fd(
        code.unusableFix,
      )`How to fix: Word and PowerPoint only ever write standard codes, so a value like this comes from the program that generated the file. Set the language there to a standard code such as "en-US" and regenerate the ${noun}.`,
    ];
  }
  if (verdict.kind === "script") {
    const m = verdict.mismatch;
    const declaredName = latinLanguageName(m.declared);
    const { writtenIn, letters } = SCRIPTS[m.script];
    return [
      fd(
        code.script,
      )`The ${noun} declares its language as "${declared}" (${declaredName}), but its text is written in ${writtenIn}. A screen reader follows the declaration, so it would try to read this ${noun} with ${declaredName} pronunciation rules: the words come out wrong, or are skipped altogether.`,
      fd(
        code.scriptEvidence,
      )`What the check saw: ${m.letters.toLocaleString()} ${letters} letters and ${m.latinLetters.toLocaleString()} letters of the Latin alphabet, which ${declaredName} uses — and no language written that way is declared anywhere in the file.`,
      fd(code.mismatchFix)`How to fix: ${howToFixMismatch}`,
      fd(
        code.mixed,
      )`If part of this ${noun} really is in ${declaredName}, that is handled differently: mark just the other passages with their own language, and leave the ${noun} language as the one most of the text is written in.`,
    ];
  }
  const m = verdict.mismatch;
  const declaredName = languageName(m.declared);
  const detectedName = languageName(m.detected);
  return [
    fd(
      code.mismatch,
    )`The ${noun} declares its language as "${declared}" (${declaredName}), but the text reads as ${detectedName}. A screen reader follows the declaration, so it would pronounce this ${noun} with ${declaredName} pronunciation rules throughout — the words come out as ${declaredName} sounds, which is very hard to listen to and often unintelligible.`,
    fd(
      code.evidence,
    )`What the check saw: of ${m.wordCount.toLocaleString()} words sampled, ${m.detectedHits} are common ${detectedName} words and only ${m.declaredHits} are common ${declaredName} words — and ${detectedName} is not declared anywhere in the file.`,
    fd(code.mismatchFix)`How to fix: ${howToFixMismatch}`,
    fd(
      code.mixed,
    )`If part of this ${noun} really is in ${declaredName}, that is handled differently: mark just the other passages with their own language, and leave the ${noun} language as the one most of the text is written in.`,
  ];
}

/** The conformance-gate reason for the same verdict (3.1.1). */
export function officeLanguageGateReason(
  verdict: Exclude<DeclaredLanguageVerdict, { kind: "ok" }>,
  declared: string,
  noun: "document" | "presentation",
): string {
  if (verdict.kind === "unusable") {
    return `The declared language "${declared}" is not a usable language code, so the ${noun}'s language cannot be programmatically determined — screen readers fall back to their default pronunciation. Use a standard code such as "en-US".`;
  }
  if (verdict.kind === "script") return scriptMismatchGateReason(verdict.mismatch, declared, noun);
  const m = verdict.mismatch;
  const detectedName = languageName(m.detected);
  return `The ${noun} declares its language as "${declared}" but the text reads as ${detectedName} (${m.detectedHits} common ${detectedName} words vs ${m.declaredHits} in the declared language, of ${m.wordCount.toLocaleString()} sampled), and ${detectedName} is declared nowhere in the file. The programmatically determined language is not the language of the text, so screen readers pronounce the ${noun} with the wrong rules.`;
}

// ---------------------------------------------------------------------------
// A PDF table that DRAWS NOTHING (2026-10-06, user decision): no header cells,
// and no visible ruled line or cell fill anywhere in its area on the page — a
// table used only to line things up, which Word has never scored. Bare only
// with evidence: the table's cells must match at least one pdf.js region and
// every matched region must have drawn nothing. No matched region — no
// evidence — leaves the old rule standing (a data table). Shared by
// scoreTableMarkup and the conformance gate's rules 7 and 7c.
// ---------------------------------------------------------------------------
export function pdfTableDrawsNothing(
  t: Pick<TableAnalysis, "hasHeaders" | "contentIds">,
  regions: TableRegion[] | undefined,
): boolean {
  if (t.hasHeaders || !t.contentIds?.length || !regions?.length) return false;
  const ids = new Set(t.contentIds);
  const matched = regions.filter((r) => r.ids.some((id) => ids.has(id)));
  return matched.length > 0 && matched.every((r) => !r.drawn);
}

/** The data-table test every PDF table rule shares: at least 2×2, and not a
 *  header-less table that draws nothing. */
export function isPdfDataTable(t: TableAnalysis, regions: TableRegion[] | undefined): boolean {
  return (
    ((t.columnCounts ?? [])[0] ?? 2) >= 2 &&
    (t.rowCount ?? 0) >= 2 &&
    !pdfTableDrawsNothing(t, regions)
  );
}

export function classifyLinkText(text: string): LinkClass {
  const t = text.trim().toLowerCase();
  if (t.length === 0) return "unnamed"; // no accessible name at all — 4.1.2
  if (/^(https?:\/\/|www\.)/i.test(t)) return "rawUrl"; // visible URL — advisory
  if (VAGUE_LINK_PHRASES.has(t.replace(/[.!?:;\s]+$/g, ""))) return "vague";
  // 1–2 alphanumeric characters cannot describe a destination on their own —
  // but they ARE a name, so this is the 2.4.4-with-context case, not 4.1.2.
  if (t.replace(/[^a-z0-9]/gi, "").length <= 2) return "vague";
  return "descriptive";
}

// ---------------------------------------------------------------------------
// Heading outline rendering — shared by the PDF and DOCX heading cards.
// Renders a captured heading outline (level + text) as technical-signal
// lines. Caps keep a heading-heavy report readable; the "... and N more"
// line makes the truncation visible instead of silent.
// ---------------------------------------------------------------------------

export const MAX_HEADING_OUTLINE_LINES = 40;
const MAX_HEADING_TEXT_CHARS = 80;

export function truncateHeadingText(text: string): string {
  return text.length > MAX_HEADING_TEXT_CHARS
    ? `${text.slice(0, MAX_HEADING_TEXT_CHARS - 1)}…`
    : text;
}

export function headingOutlineLines(
  headings: Array<{ level: string | number; text: string }>,
): string[] {
  const lines = [`--- Heading Outline ---`];
  for (const h of headings.slice(0, MAX_HEADING_OUTLINE_LINES)) {
    const level = typeof h.level === "number" ? `H${h.level}` : h.level;
    lines.push(`  ${level} "${truncateHeadingText(h.text)}"`);
  }
  if (headings.length > MAX_HEADING_OUTLINE_LINES) {
    lines.push(`  ... and ${headings.length - MAX_HEADING_OUTLINE_LINES} more heading(s)`);
  }
  return lines;
}

/**
 * The finding that names pictures whose only "description" is a file name or
 * a placeholder word (WCAG failure F30; user decision 2026-10-06: they count
 * as missing). The images are already counted as missing alt text; this says
 * WHY a picture that seems described is not — "GA details.png" — and quotes
 * up to three. null when there are none.
 */
export function placeholderAltFinding(images: Array<{ placeholderAlt?: string }>): string | null {
  const named = images.map((i) => i.placeholderAlt).filter((t): t is string => !!t);
  if (named.length === 0) return null;
  // One line each, and long enough to show the line Word and PowerPoint add
  // to their own guesses ("… Description automatically generated").
  const quoted = [...new Set(named.map((t) => t.replace(/\s+/g, " ").trim()))]
    .slice(0, 3)
    .map((t) => `"${t.length > 90 ? `${t.slice(0, 89)}…` : t}"`)
    .join(", ");
  return `${named.length} of them carry only a file name, a placeholder, a page label or a program's automatic guess as their description (${quoted}) — that is not a description (WCAG failure F30), so they count as missing. Programs write these when nobody wrote a description: Google Slides and python-pptx use the image's file name, openpyxl writes "Picture", auto-taggers (including the one behind automated remediation) write labels such as "Table (page 30)", and Word and PowerPoint write a guess of their own that ends "Description automatically generated". Replace each with what the picture shows.`;
}
