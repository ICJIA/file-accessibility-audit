/**
 * PDF scoring — extracted verbatim from scorer.ts in the v1.34.0 structural
 * split (this is the "PDF remainder" left after the DOCX/PPTX/XLSX sections
 * were split into their own sibling modules). scorer.ts re-exports
 * scoreDocument from here so no other file's imports need to change.
 */
import { quotable } from "../tableCells.js";
import { SCORING_WEIGHTS, ANALYSIS, WCAG, SCORING_PROFILES } from "#config";
import {
  OVERWHELMED_HEADINGS_SCORE,
  VISUAL_HEADINGS_FOR_FAILURE,
  headingsOverwhelmed,
  overwhelmedHeadingsFinding,
  shareScore,
  pageBox,
  imagePlaceWords,
} from "@file-audit/shared";
import type { CategoryResult, ImageLocation, WeightedProfile } from "@file-audit/shared";
import type { QpdfResult, TableAnalysis } from "../qpdfService.js";
import type { PdfjsResult } from "../pdfjsService.js";
import { detectLanguageMismatch, LANGUAGE_NAMES } from "../languagePlausibility.js";
import { detectScriptMismatch, latinLanguageName, SCRIPTS } from "../scriptPlausibility.js";
import {
  getGrade,
  getSeverity,
  aggregateScore,
  applyAdvisorySeverity,
  applyWcagCriteria,
  classifyLinkText,
  structTreeIsContentFree,
  untaggedContentImageCount,
  untaggedContentImageRuns,
  imagesInTextElements,
  headingOutlineLines,
  truncateHeadingText,
  isPdfDataTable,
  pdfTableDrawsNothing,
  splitNonEmbeddedFonts,
  isPlausibleLanguageTag,
  type ScoringResult,
  type PdfUaSignals,
  fd,
  fdEach,
  withFindingDetails,
  textMarkedAsArtifact,
  pagesMarkedAsArtifact,
  hiddenPageNames,
  unreachableTextCeiling,
  textOutsideTagTree,
  documentIsPicturesOfPages,
  hasHeaderStructure,
  drawingsOnlyDocument,
} from "./common.js";
import { evaluateConformance } from "./conformance.js";
import { buildAdobeParityReport } from "./adobeParity.js";
import { computeReadingOrderFidelity } from "./readingOrderFidelity.js";
import { appendSupplementaryFindings } from "./supplementary.js";

// W3C "Understanding" URL for the ACTIVE WCAG version (2.2 by default,
// 2.1 via WCAG_VERSION) — help links must match the version the conformance
// gate audits against, not a hardcoded 2.1.
function wcagUnderstandingUrl(slug: string): string {
  return `${WCAG.UNDERSTANDING_BASE[WCAG.VERSION]}${slug}.html`;
}

export function scoreDocument(qpdf: QpdfResult, pdfjs: PdfjsResult): ScoringResult {
  return withFindingDetails("pdf", () => scoreDocumentUncoded(qpdf, pdfjs));
}

function scoreDocumentUncoded(qpdf: QpdfResult, pdfjs: PdfjsResult): ScoringResult {
  const warnings: string[] = [];

  if (qpdf.error || pdfjs.error) {
    warnings.push(
      "Some accessibility checks could not be completed. The results below reflect only the checks that succeeded.",
    );
  }

  // "Scanned" is a factual classification used in the executive summary and
  // report framing — it must require truly zero extractable text AND page
  // images. The 50-char `hasText` heuristic alone misclassified short
  // born-digital documents (one-page notices, cover sheets) as scans.
  //
  // Or most of its pages are pictures of pages (2026-12-04): a scan whose
  // page images were wrapped in described figures, or given a typed footer,
  // is still a scan. See documentIsPicturesOfPages.
  const isScanned =
    (!pdfjs.error &&
      pdfjs.textLength === 0 &&
      (pdfjs.imageCount > 0 || qpdf.imageObjectCount > 0) &&
      !qpdf.hasStructTree) ||
    documentIsPicturesOfPages(pdfjs) !== null;

  const strictCategories = buildCategories(qpdf, pdfjs, "strict");

  // When ONE analyzer failed, the fields it owns are DEFAULTS, not
  // observations — the old behavior graded the tool's own failure (hasText
  // false → 25/Critical, title null → 50) while the gate honestly returned
  // "incomplete" with no failures: a 69/D with nothing attributed. The
  // categories built on the failed analyzer's fields become NOT ASSESSED;
  // the ones whose inputs survived stay scored, which is exactly what the
  // summary already promises ("the partial score reflects only the checks
  // that ran"). Both analyzers failing never reaches scoring at all.
  if (qpdf.error || pdfjs.error) {
    const affected = new Set<string>([
      // text_extractability reads both (pdfjs text, qpdf struct tree).
      "text_extractability",
      ...(pdfjs.error ? ["title_language"] : []),
      ...(qpdf.error
        ? [
            "heading_structure",
            "table_markup",
            "reading_order",
            "bookmarks",
            "alt_text",
            "form_accessibility",
          ]
        : []),
    ]);
    const failedSide = qpdf.error ? "structure" : "text-layer";
    for (let i = 0; i < strictCategories.length; i++) {
      const c = strictCategories[i];
      if (!affected.has(c.id)) continue;
      strictCategories[i] = {
        ...c,
        score: null,
        grade: null,
        severity: null,
        notAssessed: true,
        findings: [
          fd(
            "pdf.general.analyzer_failed_not_assessed",
          )`This check could not run — the ${failedSide} analyzer failed on this file, so its inputs are unavailable. The results below reflect only the checks that succeeded; a manual review is required for this category.`,
        ],
      };
    }
  }

  const conformance = evaluateConformance(qpdf, pdfjs, strictCategories);
  const strictAggregate = aggregateScore(strictCategories, isScanned, "strict", conformance);

  // As of v1.21.0 only the Strict (WCAG + IITAA §E205.4) profile is
  // surfaced to users. The previous Practical / PDF-UA flavored profile
  // was retired — PDF/UA conformance is now surfaced more authoritatively
  // by the optional veraPDF check on the remediation result page.
  //
  // We still emit `scoreProfiles.remediation` as a structural alias of
  // `scoreProfiles.strict` so historical consumers (shared-report JSON
  // payloads, downstream tooling) keep round-tripping cleanly. The alias
  // will be dropped in a future release once consumers have migrated.
  const adobeParity = buildAdobeParityReport(qpdf, pdfjs);
  const pdfUa = computePdfUaSignals(qpdf, pdfjs);

  return {
    overallScore: strictAggregate.overallScore,
    grade: strictAggregate.grade,
    isScanned,
    executiveSummary: strictAggregate.executiveSummary,
    categories: strictCategories,
    warnings,
    scoringMode: "strict",
    scoreProfiles: {
      strict: strictAggregate.profile,
      remediation: strictAggregate.profile,
    },
    adobeParity,
    conformance,
    pdfUa,
    matterhornCensusGeneration: 2,
  };
}

// Summarize the machine-checkable PDF/UA-1 signals for the report panel.
// PDF/UA identifier + artifacts come from pdfjs (XMP + content stream), which
// `qpdf --json` cannot expose; structure/MarkInfo/fonts come from qpdf.
function computePdfUaSignals(qpdf: QpdfResult, pdfjs: PdfjsResult): PdfUaSignals {
  const fontCount = qpdf.fonts.length;
  const embeddedFontCount = qpdf.fonts.filter((f) => f.embedded).length;
  return {
    hasIdentifier: (pdfjs.hasPdfUaIdentifier ?? false) || qpdf.hasPdfUaIdentifier,
    part: pdfjs.pdfUaPart ?? qpdf.pdfUaPart,
    isTagged: qpdf.hasStructTree,
    isMarkedContent: qpdf.isMarkedContent,
    artifactRunCount: qpdf.artifactCount + (pdfjs.artifactRunCount ?? 0),
    structTreeDepth: qpdf.structTreeDepth,
    fontCount,
    embeddedFontCount,
    allFontsEmbedded: embeddedFontCount === fontCount,
    hasLanguage: qpdf.hasLang || !!pdfjs.lang,
    hasTitle: !!(pdfjs.title && pdfjs.title.trim().length > 0),
  };
}

function buildCategories(
  qpdf: QpdfResult,
  pdfjs: PdfjsResult,
  mode: WeightedProfile,
): CategoryResult[] {
  const categories: CategoryResult[] = [];

  categories.push(scoreTextExtractability(qpdf, pdfjs));
  categories.push(scoreTitleLanguage(qpdf, pdfjs));
  categories.push(scoreHeadingStructure(qpdf, pdfjs));
  categories.push(scoreAltText(qpdf, pdfjs));
  categories.push(scoreBookmarks(qpdf, pdfjs));
  categories.push(scoreTableMarkup(qpdf, pdfjs));
  categories.push(scoreColorContrast());
  categories.push(scoreLinkQuality(qpdf, pdfjs));
  categories.push(scoreReadingOrder(qpdf, pdfjs));
  categories.push(scoreFormAccessibility(qpdf, pdfjs));

  applyProfileWeights(categories, mode);
  applyWcagCriteria(categories);
  appendSupplementaryFindings(qpdf, pdfjs, categories);
  // A perfect category that still reported something says so (v1.149.0).
  // MUST BE LAST. Shipped one line too early in v1.149.0 and therefore ran
  // BEFORE appendSupplementaryFindings, so a reading order carrying two
  // "Advisory — not scored" lines from that pass still read "No issues found"
  // — the very thing this call exists to prevent. Anything that appends a
  // finding has to happen above this line.
  applyAdvisorySeverity(categories);

  return categories;
}

function applyProfileWeights(categories: CategoryResult[], mode: WeightedProfile): void {
  const weights = SCORING_PROFILES[mode].weights;
  for (const category of categories) {
    const profileWeight = weights[category.id as keyof typeof weights];
    if (typeof profileWeight === "number") category.weight = profileWeight;
  }
}

const TEXT_EXTRACTABILITY_EXPLANATION =
  "Text extractability checks whether the PDF contains real, selectable text (not just images of text) and whether it has a tag structure. Tags are a hidden layer that tells assistive technology — like screen readers — what each piece of content is and in what order to read it. Without extractable text, a screen reader has nothing to work with. Non-embedded fonts can also cause screen readers to extract garbled or incorrect text.";

const TEXT_EXTRACTABILITY_HELP = [
  {
    label: "Adobe: Add Tags to a PDF",
    url: "https://helpx.adobe.com/acrobat/using/creating-accessible-pdfs.html",
  },
  {
    label: "Adobe: OCR a Scanned Document",
    url: "https://helpx.adobe.com/acrobat/using/edit-scanned-pdfs.html",
  },
  {
    label: "WebAIM: PDF Accessibility",
    url: "https://webaim.org/techniques/acrobat/",
  },
];

function scoreTextExtractability(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  let score: number;
  const findings: string[] = [];
  // A file with no text and no tags at all is the plain scan, reported in
  // its own words further down; this is for the scan that was dressed up.
  const picturesOfPages =
    pdfjs.textLength === 0 && !qpdf.hasStructTree ? null : documentIsPicturesOfPages(pdfjs);
  const drawingsOnly = drawingsOnlyDocument(qpdf, pdfjs);

  if (qpdf.accessibilityAllowed === false) {
    // The security handler denies assistive-technology access outright —
    // nothing else about the text layer matters until that is lifted.
    score = 0;
    findings.push(
      fd("pdf.text_extractability.accessibility_denied")(
        "The document's security settings deny assistive-technology access — the accessibility permission flag is off (PDF/UA 7.16 / Matterhorn 26-002).",
      ),
    );
    findings.push(
      fd("pdf.text_extractability.accessibility_denied_effect")(
        "Screen readers in conforming viewers cannot read ANY content of this document, regardless of tagging or text quality.",
      ),
    );
    findings.push(
      fd("pdf.text_extractability.accessibility_denied_fix")(
        "How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Security tab and either remove security or enable 'Enable text access for screen reader devices for the visually impaired', then re-save. Modern AES-256 encryption always permits accessibility.",
      ),
    );
  } else if (picturesOfPages) {
    // Pictures of pages (2026-12-04) — before every branch that reads the
    // tags or the little text there is: a figure tag, alt text and a typed
    // footer do not turn a picture of a page into a page.
    const { count, total, pages } = picturesOfPages;
    const shown = pages.join(", ");
    const more = count > pages.length ? `, and ${count - pages.length} more` : "";
    return {
      id: "text_extractability",
      label: "Text Extractability",
      weight: SCORING_WEIGHTS.text_extractability,
      score: 0,
      grade: getGrade(0),
      severity: getSeverity(0),
      findings: [
        fd("pdf.text_extractability.pages_are_images", {
          count,
          total,
          pages,
        })`${count} of this document's ${total} page(s) ${count === 1 ? "is a picture of a page" : "are pictures of pages"} (page${count === 1 ? "" : "s"} ${shown}${more}): one image covers the whole page and there is almost no real text on it. This is what a scanned document looks like. A screen reader cannot read the words in a picture, and they cannot be searched, selected or enlarged as text.`,
        fd("pdf.text_extractability.pages_are_images_alt_note")(
          "A description on the picture does not change this: a short description cannot stand in for a page of words, and the report cannot tell from the outside whether a long one does. If one of these pages really is a single photograph, map or chart with nothing to read in it, describe it and it is fine — but that is rarely true of most of a document's pages.",
        ),
        fd("pdf.text_extractability.pages_are_images_fix")(
          "How to fix: (1) Turn the pictures into real text. In Adobe Acrobat: All tools → Scan & OCR → Recognize Text → In this file. Better, if the original Word or InDesign file exists, export the PDF again from it instead of scanning a printout. (2) Then add tags: All tools → Prepare for accessibility → Automatically tag PDF, and check the result in the Tags panel.",
        ),
      ],
      explanation: TEXT_EXTRACTABILITY_EXPLANATION,
      helpLinks: TEXT_EXTRACTABILITY_HELP,
    };
  } else if (pdfjs.hasText && qpdf.hasStructTree && structTreeIsContentFree(qpdf, pdfjs)) {
    // The root object exists but the tree references nothing — the same
    // barrier as an untagged file, so the same score. Reporting this as
    // "Document is tagged" credited a document whose entire body text sits
    // outside the structure tree.
    score = 50;
    findings.push(fd("pdf.text_extractability.text_present")("PDF contains extractable text"));
    findings.push(
      fd("pdf.text_extractability.struct_tree_empty")(
        "A tag structure (StructTreeRoot) is present but EMPTY — it references no paragraphs, headings, figures, tables, lists, or marked content.",
      ),
    );
    if (pdfjs.textLength)
      findings.push(
        fd("pdf.text_extractability.all_text_outside_tree", {
          count: pdfjs.textLength,
        })`All ${pdfjs.textLength.toLocaleString()} characters of text sit outside the structure tree, so a screen reader following the tags receives nothing — the same result as an untagged document.`,
      );
    findings.push(
      fd("pdf.text_extractability.struct_tree_empty_fix")(
        "How to fix: In Adobe Acrobat, open All tools → Prepare for accessibility → Automatically tag PDF (classic UI: Tools → Accessibility → Autotag Document), then open the Tags panel and confirm the body content now appears beneath the tags.",
      ),
    );
  } else if (pdfjs.hasText && qpdf.hasStructTree) {
    score = 100;
    findings.push(fd("pdf.text_extractability.text_present")("PDF contains extractable text"));
    findings.push(
      fd("pdf.text_extractability.tagged")("Document is tagged (StructTreeRoot present)"),
    );
    if (pdfjs.textLength)
      findings.push(
        fd("pdf.text_extractability.characters_extracted", {
          count: pdfjs.textLength,
        })`Extracted ${pdfjs.textLength.toLocaleString()} characters of text content`,
      );
  } else if (pdfjs.hasText && !qpdf.hasStructTree) {
    score = 50;
    findings.push(fd("pdf.text_extractability.text_present")("PDF contains extractable text"));
    findings.push(
      fd("pdf.text_extractability.not_tagged")("Document is NOT tagged — no StructTreeRoot found"),
    );
    findings.push(
      fd("pdf.text_extractability.not_tagged_fix")(
        "How to fix: In Adobe Acrobat, open All tools → Prepare for accessibility → Automatically tag PDF (classic UI: Tools → Accessibility → Autotag Document). Tags create a hidden structure that tells screen readers the reading order, headings, and other elements.",
      ),
    );
  } else if (!pdfjs.hasText && qpdf.hasStructTree) {
    // The hasText threshold (~50 chars) is a scoring heuristic; the wording
    // must stay factual for documents that DO have a little real text.
    score = 25;
    if (pdfjs.textLength > 0) {
      // NOT ASSESSED (2026-09-01): the old 25/Critical here capped the whole
      // grade at D while conceding, in its own words, that the low score
      // "reflects limited assessable content rather than a confirmed
      // barrier" — and the gate attributes nothing above textLength 0. A
      // deduction the verdict cannot attribute may not move the grade.
      return {
        id: "text_extractability",
        label: "Text Extractability",
        weight: SCORING_WEIGHTS.text_extractability,
        score: null,
        grade: null,
        severity: null,
        notAssessed: true,
        findings: [
          fd("pdf.text_extractability.too_little_text_not_scored", {
            count: pdfjs.textLength,
          })`Only ${pdfjs.textLength} characters of extractable text were found — too little to assess the text layer with confidence, so this category is not scored.`,
          fd("pdf.text_extractability.tagged_too_little_text")(
            "Document is tagged (StructTreeRoot present). If this is genuinely a very short document, there is simply not enough text here for an automated verdict either way — read it aloud with a screen reader to confirm.",
          ),
        ],
        explanation: TEXT_EXTRACTABILITY_EXPLANATION,
        helpLinks: TEXT_EXTRACTABILITY_HELP,
      };
    } else if (drawingsOnly === "described") {
      // Nothing to read, and nothing wrong with that: what is on the pages
      // is drawn, and every figure that tags it has a description. There is
      // no text layer to judge, so the category is not scored (2026-12-04).
      return {
        id: "text_extractability",
        label: "Text Extractability",
        weight: SCORING_WEIGHTS.text_extractability,
        score: null,
        grade: null,
        severity: null,
        notAssessed: true,
        findings: [
          fd("pdf.text_extractability.no_text_described_drawings")(
            "No text was found, and no stored pictures: what is on the pages is drawn (lines, shapes and fills), and every figure in the tags has a description. There is no text layer to assess, so this category is not scored. Check that each description says what its drawing shows.",
          ),
        ],
        explanation: TEXT_EXTRACTABILITY_EXPLANATION,
        helpLinks: TEXT_EXTRACTABILITY_HELP,
      };
    } else if (drawingsOnly === "undescribed") {
      findings.push(
        fd("pdf.text_extractability.no_text_drawings_only")(
          "No text was found, and no stored pictures: what is on the pages is drawn — lines, shapes and fills — and nothing in the tags describes it. A screen reader has nothing to read. If the drawing carries meaning (a chart, a diagram, lettering drawn as shapes), it has no text alternative (WCAG 1.1.1).",
        ),
      );
      findings.push(
        fd("pdf.text_extractability.no_text_drawings_only_fix")(
          "How to fix: if the drawing is a chart or diagram, tag it as a Figure and describe it — in Adobe Acrobat: All tools → Prepare for accessibility → Fix reading order, draw a box around it, click Figure, then right-click it → Edit Alternate Text. If the page is lettering that was turned into shapes, export the PDF again from the original file with the text kept as text.",
        ),
      );
    } else {
      findings.push(
        fd("pdf.text_extractability.no_text_but_tagged")(
          "No extractable text found, but document has tag structure",
        ),
      );
      findings.push(
        fd("pdf.text_extractability.possibly_tagged_scan")(
          "This may be a partially tagged scanned document. The images need OCR (Optical Character Recognition) to convert them to real text.",
        ),
      );
      findings.push(
        fd("pdf.text_extractability.ocr_fix")(
          "How to fix: In Adobe Acrobat, open All tools → Scan & OCR → Recognize Text → In this file (classic UI: Tools → Scan & OCR → Recognize Text → In This File).",
        ),
      );
    }
  } else {
    score = 0;
    if (pdfjs.textLength > 0) {
      findings.push(
        fd("pdf.text_extractability.little_text", {
          count: pdfjs.textLength,
        })`Only ${pdfjs.textLength} characters of extractable text were found`,
      );
      findings.push(fd("pdf.text_extractability.no_tag_structure")("No tag structure found"));
      findings.push(
        fd("pdf.text_extractability.little_text_untagged_fix")(
          "How to fix: In Adobe Acrobat, open All tools → Prepare for accessibility → Automatically tag PDF, so the little text present is exposed to screen readers in order.",
        ),
      );
    } else if (pdfjs.imageCount > 0 || qpdf.imageObjectCount > 0) {
      findings.push(fd("pdf.text_extractability.no_text")("No extractable text found"));
      findings.push(fd("pdf.text_extractability.no_tag_structure")("No tag structure found"));
      findings.push(
        fd("pdf.text_extractability.scanned_image")(
          "This PDF appears to be a scanned image — it is essentially a photograph of text. Screen readers cannot read it at all.",
        ),
      );
      findings.push(
        fd("pdf.text_extractability.scanned_image_fix")(
          "How to fix: (1) Run OCR in Adobe Acrobat: All tools → Scan & OCR → Recognize Text. (2) Then add tags: All tools → Prepare for accessibility → Automatically tag PDF.",
        ),
      );
    } else {
      findings.push(
        fd("pdf.text_extractability.no_content")("No text content was found in this document"),
      );
      findings.push(fd("pdf.text_extractability.no_tag_structure")("No tag structure found"));
      findings.push(
        fd("pdf.text_extractability.no_text_no_images")(
          "The document contains neither extractable text nor page images — there is no content for a screen reader to read.",
        ),
      );
    }
  }

  // The producer's own Suspects flag — the file declares its tags unreliable
  // (typically OCR/auto-tag output). Advisory only; the tree is still scored.
  if (qpdf.suspectsFlag) {
    findings.push(
      fd("pdf.text_extractability.suspects_flag")(
        "Advisory: the document's MarkInfo carries Suspects = true — the producing tool itself marked the tagging as suspect (common after OCR or automatic tagging). Treat the tag structure with extra scrutiny in manual review.",
      ),
    );
  }

  // Font embedding check — non-embedded fonts can cause garbled text for
  // screen readers. Only fonts that actually PAINT visible text are flagged:
  // word processors emit inter-run whitespace in the paragraph default font,
  // and OCR layers paint in invisible mode 3 — a font that never shows a
  // glyph cannot garble anything, and Adobe Preflight passes such files
  // (it evaluates fonts "used for rendering"). See splitNonEmbeddedFonts.
  if (qpdf.fonts.length > 0) {
    const embedded = qpdf.fonts.filter((f) => f.embedded).length;
    const { flagged, exempt } = splitNonEmbeddedFonts(qpdf.fonts, pdfjs.visibleTextFontNames);
    const exemptEntries = new Set(exempt);

    findings.push(fd("pdf.text_extractability.fonts_heading")("--- Font Embedding ---"));
    findings.push(
      fd("pdf.text_extractability.fonts_census", {
        count: embedded,
        total: qpdf.fonts.length,
      })`  ${qpdf.fonts.length} font(s) found: ${embedded} embedded, ${flagged.length + exempt.length} not embedded`,
    );
    for (const font of qpdf.fonts.slice(0, 25)) {
      findings.push(
        fd("pdf.text_extractability.fonts_item")`  ${font.name} — ${
          font.embedded
            ? "embedded"
            : exemptEntries.has(font)
              ? "NOT embedded (never displays visible text — no impact)"
              : "NOT embedded"
        }`,
      );
    }
    if (qpdf.fonts.length > 25) {
      findings.push(
        fd("pdf.text_extractability.fonts_more", {
          count: qpdf.fonts.length - 25,
        })`  ... and ${qpdf.fonts.length - 25} more font(s)`,
      );
    }

    if (flagged.length > 0) {
      // NOT SCORED (2026-08-29 audit): no WCAG 2.2 success criterion requires
      // font embedding. A substituted font still renders and still extracts —
      // the loss is visual fidelity, not screen-reader access. PDF/UA 7.21.4.1
      // requires embedding outright, so this is reported as PDF/UA readiness
      // and the grade, which measures the law, is left alone.
      const fontNames = flagged
        .slice(0, 5)
        .map((f) => f.name)
        .join(", ");
      findings.push(
        fd("pdf.text_extractability.fonts_not_embedded", {
          count: flagged.length,
        })`PDF/UA only — not scored: ${flagged.length} non-embedded font(s) may cause garbled text on systems without ${flagged.length === 1 ? "this font" : "these fonts"}: ${fontNames}${flagged.length > 5 ? ` (+${flagged.length - 5} more)` : ""}. No WCAG success criterion requires font embedding — a substituted font still renders and still reads aloud — so this does not affect your grade. PDF/UA (ISO 14289, clause 7.21) does require it.`,
      );
      findings.push(
        fd("pdf.text_extractability.fonts_not_embedded_fix")(
          "How to fix (optional): In the source application (Word, InDesign), enable font embedding before exporting to PDF. In Acrobat: Document properties (☰ Menu on Windows, File menu on Mac) → Fonts tab shows embedding status.",
        ),
      );
    } else if (exempt.length > 0) {
      const exemptNames = exempt
        .slice(0, 5)
        .map((f) => f.name)
        .join(", ");
      // Wording contract: must NOT contain the phrase "non-embedded font" —
      // apps/web's actionPlan.ts uses /non-embedded font/i to select the
      // "Embed the fonts" fix step, and exempt fonts must never trigger it.
      findings.push(
        fd("pdf.text_extractability.fonts_visible_embedded", {
          count: exempt.length,
        })`All fonts used to display text are embedded. ${exempt.length} font ${exempt.length === 1 ? "entry" : "entries"} (${exemptNames}) ${exempt.length === 1 ? "is" : "are"} not embedded but never ${exempt.length === 1 ? "displays" : "display"} visible text — typically leftover whitespace runs from the source word processor — so ${exempt.length === 1 ? "it" : "they"} cannot affect how the document renders or reads.`,
      );
    } else {
      findings.push(
        fd("pdf.text_extractability.fonts_all_embedded")(
          "All fonts are embedded — text will render correctly regardless of the user's installed fonts",
        ),
      );
    }
  }

  // Unmapped glyphs (v1.94.0 — Matterhorn 10). pdf.js lands glyphs whose
  // fonts provide no usable text mapping in the Private Use Areas (or
  // U+FFFD): the page LOOKS fine while a screen reader gets symbols with no
  // pronunciation — the failure font embedding is only a proxy for. Tiny
  // counts are almost always symbol-font list bullets (Wingdings), so they
  // stay advisory; caps engage only when real prose is affected.
  const unmappedChars = pdfjs.unmappedTextCharCount;
  if (typeof unmappedChars === "number" && unmappedChars > 0) {
    const share = unmappedChars / Math.max(1, pdfjs.textLength);
    const sharePct = Math.round(share * 100);
    findings.push(
      fd(
        "pdf.text_extractability.unmapped_chars_heading",
      )`--- Character Mapping (Matterhorn 10) ---`,
    );
    findings.push(
      fd("pdf.text_extractability.unmapped_chars", {
        count: unmappedChars,
      })`  ${unmappedChars.toLocaleString()} extracted character(s) cannot be mapped to readable text (${sharePct}% of the text layer) — the glyphs paint on screen, but they extract as private-use symbols a screen reader cannot pronounce.`,
    );
    if (unmappedChars >= 100 && share >= 0.05) {
      score = Math.min(score, 50);
      findings.push(
        fd("pdf.text_extractability.unmapped_chars_significant")(
          "  A meaningful share of this document's text cannot be read aloud or searched, whatever the tagging says. Fix at the source: re-export the PDF from the original application with standard fonts (or embedding enabled), or run OCR over the affected pages — Acrobat: All tools → Scan & OCR → Recognize Text.",
        ),
      );
    } else if (unmappedChars >= 20) {
      // NOT SCORED (2026-08-29, the legal-only sweep): below the failure
      // band this is usually symbol-font bullets and dingbats — a judgment a
      // person has to make, not a confirmed 1.1.1 failure.
      findings.push(
        fd("pdf.text_extractability.unmapped_chars_moderate")(
          "Advisory — not scored: a count this size is often symbol-font bullets or dingbats, which read as decoration — your grade is not affected. Verify the affected passages read correctly with a screen reader; if they are real words, re-export from the source application.",
        ),
      );
    } else {
      findings.push(
        fd("pdf.text_extractability.unmapped_chars_small")(
          "  Advisory — not scored: a count this small is usually symbol-font bullets or dingbats, which read as decoration. No action needed unless real words are affected.",
        ),
      );
    }
  }

  // Text outside tagged content (v1.94.0 — Matterhorn 01-005/006). The
  // content-free-tree check catches the all-or-nothing case; this census
  // measures PARTIAL tagging — visible, non-artifact text painted outside
  // every MCID-carrying run, which no structure element can reference.
  // Computed from the text layer (never annotation appearance streams).
  const untaggedChars = pdfjs.untaggedVisibleChars;
  const taggedChars = pdfjs.taggedVisibleChars ?? 0;
  if (
    qpdf.hasStructTree &&
    !structTreeIsContentFree(qpdf, pdfjs) &&
    typeof untaggedChars === "number" &&
    untaggedChars > 0
  ) {
    const totalVisible = untaggedChars + taggedChars;
    const untaggedShare = untaggedChars / Math.max(1, totalVisible);
    const untaggedPct = Math.round(untaggedShare * 100);
    const pages = pdfjs.untaggedTextPages ?? [];
    const pageList =
      pages.length > 0
        ? ` (page${pages.length === 1 ? "" : "s"} ${pages.join(", ")}${pages.length >= 12 ? ", …" : ""})`
        : "";
    findings.push(
      fd(
        "pdf.text_extractability.untagged_content_heading",
      )`--- Content Outside the Tag Structure (Matterhorn 01) ---`,
    );
    findings.push(
      fd("pdf.text_extractability.untagged_content", {
        count: untaggedChars,
        total: totalVisible,
        pages,
      })`  ${untaggedChars.toLocaleString()} visible character(s) — ${untaggedPct}% of the page text — are painted outside the tagged content${pageList}. They are neither in the reading order nor marked as decorative artifacts, so a screen reader following the tags never encounters them.`,
    );
    if (untaggedShare >= 0.1 && untaggedChars >= 200) {
      // The ceiling falls as the share rises (2026-12-04): 50 at a tenth, 40
      // at half, 0 when none of the text is in the tags. It was a flat 50.
      score = Math.min(score, unreachableTextCeiling(untaggedShare));
      findings.push(
        fd("pdf.text_extractability.untagged_content_major_fix")(
          "  How to fix: In Adobe Acrobat, open All tools → Prepare for accessibility → Automatically tag PDF to bring the untagged content into the structure, then verify the affected pages in the Tags panel — or mark genuinely decorative runs as artifacts.",
        ),
      );
    } else if (untaggedShare >= 0.02 && untaggedChars >= 50) {
      score = Math.min(score, 85);
      findings.push(
        fd("pdf.text_extractability.untagged_content_review")(
          "  Review the named pages in Acrobat's Tags panel: tag real content, or mark decorative text (watermarks, crop marks) as artifacts.",
        ),
      );
    } else {
      findings.push(
        fd("pdf.text_extractability.untagged_content_small")(
          "  Advisory — not scored: an amount this small is often stray export residue. Verify the named pages when convenient.",
        ),
      );
    }
  }

  // Text whose tags are gone (2026-12-23): marked on the page, but no tag
  // refers to it. See textOutsideTagTree.
  const lost = structTreeIsContentFree(qpdf, pdfjs) ? null : textOutsideTagTree(qpdf, pdfjs);
  if (lost && qpdf.accessibilityAllowed !== false) {
    const pct = Math.round((lost.lostChars / lost.totalChars) * 100);
    score = Math.min(score, unreachableTextCeiling(lost.share));
    findings.push(
      fd("pdf.text_extractability.text_outside_tree_heading")`--- Text No Tag Leads To ---`,
    );
    findings.push(
      fd("pdf.text_extractability.text_outside_tree", {
        count: lost.lostChars,
        total: lost.totalChars,
        pages: lost.pages,
      })`No tag leads to ${lost.lostChars.toLocaleString()} of this document's ${lost.totalChars.toLocaleString()} visible characters, ${pct}% of its text (page${lost.pages.length === 1 ? "" : "s"} ${lost.pages.join(", ")}${lost.pages.length >= 12 ? ", …" : ""}). The words are marked on the page as tagged, but the tags themselves are missing from the document's tag list. A screen reader follows that list, so it never reads this text (WCAG 1.3.1).`,
    );
    findings.push(
      fd("pdf.text_extractability.text_outside_tree_fix")(
        "How to fix: export the PDF again from the original file with accessibility tags turned on; that writes a complete set of tags. Without the original, let Adobe Acrobat make them again: All tools → Prepare for accessibility → Automatically tag PDF. If Acrobat says the document already has tags, delete the top tag in the Accessibility tags panel first. Then check the pages named above in that panel.",
      ),
    );
  }

  // The body marked as decoration (2026-12-04). Text inside an /Artifact run
  // was left out of every census above — correctly, for a page number — so a
  // document whose whole body sat inside one read "100% of the text is
  // tagged" and scored 100. When MOST of the text is artifact it is content
  // hidden from assistive technology, and it is scored the way unreachable
  // text is scored: by how much of the document a screen reader never gets.
  const hidden = textMarkedAsArtifact(qpdf, pdfjs);
  if (hidden && qpdf.accessibilityAllowed !== false) {
    const pct = Math.round(hidden.share * 100);
    const pages = pdfjs.artifactTextPages ?? [];
    const pageList =
      pages.length > 0
        ? ` (page${pages.length === 1 ? "" : "s"} ${pages.join(", ")}${pages.length >= 12 ? ", …" : ""})`
        : "";
    score = Math.min(score, unreachableTextCeiling(hidden.share));
    findings.push(
      fd(
        "pdf.text_extractability.text_marked_as_artifact_heading",
      )`--- Text Marked as Decoration ---`,
    );
    findings.push(
      fd("pdf.text_extractability.text_marked_as_artifact", {
        count: hidden.artifactChars,
        total: hidden.totalChars,
        pages,
      })`${hidden.artifactChars.toLocaleString()} of this document's ${hidden.totalChars.toLocaleString()} visible characters — ${pct}% of its text — are marked as decoration (an "artifact")${pageList}. A screen reader skips everything marked as decoration, so it never reads this text: the page looks complete, and most of it is hidden from the people the tags are for (WCAG 1.3.1). The mark is meant for page numbers and running headers and footers, not for the document's own words.`,
    );
    findings.push(
      fd("pdf.text_extractability.text_marked_as_artifact_fix")(
        "How to fix: In Adobe Acrobat, open the Content panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Content), find the Artifact containers that hold the body text, and tag that text instead: select it on the page, then in the Tags panel choose Create Tag from Selection (a paragraph is P, a heading is H1, H2 and so on). If the document was tagged by an automatic tool, tagging it again from the source file is usually quicker: re-export from Word or InDesign with tags turned on.",
      ),
    );
  }

  // Whole pages marked as decoration, in a document whose other pages are
  // readable (2026-12-23). The rule above asks about MOST of the text, so a
  // page-long table hidden in an annual report scored 100. The score follows
  // the share of the document, as for text outside the tags.
  const hiddenPages = pagesMarkedAsArtifact(qpdf, pdfjs);
  if (hiddenPages && qpdf.accessibilityAllowed !== false) {
    score = Math.min(
      score,
      hiddenPages.share >= 0.1 ? unreachableTextCeiling(hiddenPages.share) : 85,
    );
    findings.push(
      fd(
        "pdf.text_extractability.pages_marked_as_artifact_heading",
      )`--- Whole Pages Marked as Decoration ---`,
    );
    findings.push(
      fd("pdf.text_extractability.pages_marked_as_artifact", {
        count: hiddenPages.count,
        total: pdfjs.pageCount,
        pages: hiddenPages.pages,
      })`The text on ${hiddenPageNames(hiddenPages)} is marked as decoration (an "artifact"): ${hiddenPages.chars.toLocaleString()} characters. A screen reader skips everything marked as decoration, so it passes over ${hiddenPages.count === 1 ? "this page" : "these pages"} and gives no sign that anything was there (WCAG 1.3.1). The mark is meant for page numbers and running headers and footers.`,
    );
    findings.push(
      fd("pdf.text_extractability.pages_marked_as_artifact_fix")(
        "How to fix: In Adobe Acrobat, open the Content panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Content), find the Artifact containers on the pages named above, and tag that text instead: select it on the page, then in the Tags panel choose Create Tag from Selection (a paragraph is P, a heading is H1, H2 and so on). With the original file, exporting it again with tags turned on is usually quicker.",
      ),
    );
  }

  return {
    id: "text_extractability",
    label: "Text Extractability",
    weight: SCORING_WEIGHTS.text_extractability,
    score,
    grade: getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation: TEXT_EXTRACTABILITY_EXPLANATION,
    helpLinks: [...TEXT_EXTRACTABILITY_HELP],
  };
}

function scoreTitleLanguage(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  let score = 0;
  const findings: string[] = [];

  // Title check (50 points; 25 when the title looks like a filename — a
  // 2.4.2 failure in WCAG's own catalogue (F25: the title does not identify
  // the document), attributed by the conformance gate since the legal-only
  // sweep)
  if (pdfjs.title && pdfjs.title.trim().length > 0) {
    // SCORED only for the shapes that cannot describe anything — a bare file
    // name, an authoring-tool default, a placeholder, a pure stamp/hash
    // (pdfjsService.classifyTitleShape, F25's own examples). A title that is
    // merely filename-SHAPED but carries real words identifies the document;
    // it gets the unscored advisory further down instead (2026-09-02).
    if (pdfjs.titleIsToolGenerated) {
      score += 25;
      findings.push(fd("pdf.title_language.title_present")`Document title: "${pdfjs.title}"`);
      findings.push(
        fd("pdf.title_language.title_tool_generated")(
          "The title is a filename or tool-generated string rather than a descriptive title — screen readers announce it as the document name, so partial credit only.",
        ),
      );
      findings.push(
        fd("pdf.title_language.title_tool_generated_fix")(
          'How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Description tab → replace it with a descriptive Title (e.g., "2024 Annual Crime Report").',
        ),
      );
    } else if (!qpdf.error && qpdf.displayDocTitle !== true) {
      // (!qpdf.error: with the structure analyzer down the flag state is a
      // DEFAULT, not an observation — the analyzer-failure rule applies.)
      // SCORED under 2.4.2 (2026-09-01, reversing the 2026-08-29 stance).
      // With the flag off — or no ViewerPreferences at all — every viewer
      // shows the FILENAME in its title bar, and screen readers announce it:
      // the same experience this scorer counts as a 2.4.2 failure when no
      // title exists. W3C's PDF18, the sufficient technique for 2.4.2 in
      // PDF, sets the flag; PAC and veraPDF's WCAG profile check it the
      // same way. Half the title credit: the title exists (searchable,
      // shown in properties), the reader just never hears it. Mirrored by
      // the conformance gate — change them together.
      score += 25;
      findings.push(fd("pdf.title_language.title_present")`Document title: "${pdfjs.title}"`);
      findings.push(
        fd("pdf.title_language.display_doc_title_off")(
          "The title is set, but the DisplayDocTitle viewer preference is off, so viewers and screen readers announce the FILENAME instead — the same experience as no title. W3C's own PDF technique for 2.4.2 (PDF18) sets this flag.",
        ),
      );
      findings.push(
        fd("pdf.title_language.display_doc_title_off_fix")(
          "How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Initial View tab → set Show: Document Title, then save.",
        ),
      );
    } else {
      score += 50;
      findings.push(
        fd(
          "pdf.title_language.title_present_displayed",
        )`Document title: "${pdfjs.title}" (shown by viewers — DisplayDocTitle is set)`,
      );
    }
    if (pdfjs.titleLooksLikeFilename && !pdfjs.titleIsToolGenerated) {
      findings.push(
        fd(
          "pdf.title_language.title_filename_shaped",
        )`Advisory — not scored: the title "${pdfjs.title}" reads like a filename or export string (underscores, hyphen chains, a timestamp or hash) but still names the document, so WCAG 2.4.2 is satisfied as far as a machine can tell — whether it describes the document well is a judgment for a person. Consider replacing it with a plain-language title (Document properties → Description → Title).`,
      );
    }
  } else {
    findings.push(fd("pdf.title_language.title_missing")("No document title found in metadata"));
    findings.push(
      fd("pdf.title_language.title_missing_fix")(
        "How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Description tab → enter a descriptive Title.",
      ),
    );
    findings.push(
      fd("pdf.title_language.title_missing_why")(
        'The title is what screen readers announce when a user first opens the document. Without it, they hear the filename instead (e.g., "report_v3_final.pdf").',
      ),
    );
  }

  // Language check (50 points; 25 when a declaration exists but its value
  // is not a usable language code — v1.92.0, Matterhorn 11 / WCAG technique
  // PDF16. "english" or "en_US" defeats screen-reader pronunciation
  // switching just like no tag, but a declaration IS present, so partial
  // credit with a targeted fix. The gate asserts 3.1.1 for it since v1.136.0.
  // Word and PowerPoint judge their declarations the same way since
  // 2026-10-05 — judgeDeclaredLanguage in common.ts.)
  const hasLang = qpdf.hasLang || !!pdfjs.lang;
  const langValue = (qpdf.lang || pdfjs.lang || "").trim();
  // A well-formed tag that CONTRADICTS the text is scored like a malformed
  // one (partial credit): the declaration exists, and it defeats screen-reader
  // pronunciation exactly as thoroughly. Deliberately hard to trigger — see
  // languagePlausibility.ts for the four guards.
  const mismatch =
    hasLang && isPlausibleLanguageTag(langValue)
      ? detectLanguageMismatch(pdfjs.textSample ?? "", langValue)
      : null;
  // Another alphabet altogether (2026-12-23) — scriptPlausibility.ts.
  const otherAlphabet =
    hasLang && isPlausibleLanguageTag(langValue)
      ? detectScriptMismatch(pdfjs.dominantScript, langValue, pdfjs.declaredLanguages)
      : null;
  if (otherAlphabet) {
    score += 25;
    const declaredName = latinLanguageName(otherAlphabet.declared);
    const { writtenIn, letters } = SCRIPTS[otherAlphabet.script];
    findings.push(
      fd(
        "pdf.title_language.language_other_alphabet",
      )`The document declares its language as "${langValue}" (${declaredName}), but its text is written in ${writtenIn}. A screen reader follows the declaration, so it would try to read this document with ${declaredName} pronunciation rules: the words come out wrong, or are skipped altogether.`,
    );
    findings.push(
      fd(
        "pdf.title_language.language_other_alphabet_evidence",
      )`What the check saw: ${otherAlphabet.letters.toLocaleString()} ${letters} letters and ${otherAlphabet.latinLetters.toLocaleString()} letters of the Latin alphabet, which ${declaredName} uses — and no language written that way is declared anywhere in the file.`,
    );
    findings.push(
      fd("pdf.title_language.language_other_alphabet_fix")(
        "How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Advanced tab → Reading Options → set Language to the language the document is actually written in. If that language is not in the list, type its standard code (Russian is ru, Chinese is zh, Arabic is ar), then save. In Word, set the proofing language for the whole document (Review → Language → Set Proofing Language) before exporting.",
      ),
    );
    findings.push(
      fd(
        "pdf.title_language.language_other_alphabet_mixed_note",
      )`If part of this document really is in ${declaredName}, that is handled differently: mark just those passages with their own language, and leave the document language as the one most of the text is written in.`,
    );
  } else if (mismatch) {
    score += 25;
    const declaredName = LANGUAGE_NAMES[mismatch.declared] ?? mismatch.declared;
    const detectedName = LANGUAGE_NAMES[mismatch.detected] ?? mismatch.detected;
    findings.push(
      fd(
        "pdf.title_language.language_mismatch",
      )`The document declares its language as "${langValue}" (${declaredName}), but the text reads as ${detectedName}. A screen reader follows the declaration, so it would pronounce this document with ${declaredName} pronunciation rules throughout — the words come out as ${declaredName} sounds, which is very hard to listen to and often unintelligible.`,
    );
    findings.push(
      fd(
        "pdf.title_language.language_mismatch_evidence",
      )`What the check saw: of ${mismatch.wordCount.toLocaleString()} words sampled, ${mismatch.detectedHits} are common ${detectedName} words and only ${mismatch.declaredHits} are common ${declaredName} words.`,
    );
    findings.push(
      fd(
        "pdf.title_language.language_mismatch_fix",
      )`How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Advanced tab → Reading Options → set Language to the language the document is actually written in, then save. In Word, set the proofing language for the whole document (Review → Language → Set Proofing Language) before exporting — a single passage marked in another language can otherwise be exported as the language of the entire file.`,
    );
    findings.push(
      fd(
        "pdf.title_language.language_mismatch_mixed_note",
      )`If part of this document really is in ${declaredName}, that is handled differently: mark just those passages with their own language, and leave the document language as the one most of the text is written in.`,
    );
  } else if (hasLang && isPlausibleLanguageTag(langValue)) {
    score += 50;
    findings.push(
      fd("pdf.title_language.language_declared")`Language declared: ${qpdf.lang || pdfjs.lang}`,
    );
  } else if (hasLang) {
    score += 25;
    findings.push(
      fd(
        "pdf.title_language.language_unusable",
      )`Language declared as "${langValue}" — this is not a usable language code, so screen readers may ignore it and fall back to their default pronunciation. Language codes are short standard identifiers such as "en-US" (US English) or "es" (Spanish), not language names.`,
    );
    findings.push(
      fd("pdf.title_language.language_unusable_fix")(
        'How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Advanced tab → Reading Options → pick the language from the dropdown (or type a standard code such as "en-US"), then save.',
      ),
    );
  } else {
    findings.push(fd("pdf.title_language.language_missing")("No language declaration found"));
    findings.push(
      fd("pdf.title_language.language_missing_fix")(
        "How to fix: In Adobe Acrobat, open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Advanced tab → Reading Options → set the Language dropdown.",
      ),
    );
    findings.push(
      fd("pdf.title_language.language_missing_why")(
        "The language tag tells screen readers which pronunciation rules to use. Without it, a French document might be read with English pronunciation.",
      ),
    );
  }

  if (pdfjs.author) findings.push(fd("pdf.title_language.author")`Author: ${pdfjs.author}`);

  return {
    id: "title_language",
    label: "Document Title & Language",
    weight: SCORING_WEIGHTS.title_language,
    score,
    grade: getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation:
      "This category checks two metadata fields: the document title and the language declaration. The title appears in the browser tab and is the first thing a screen reader announces. The language tag tells assistive technology how to pronounce the text correctly.",
    helpLinks: [
      {
        label: "Adobe: Set Document Title",
        url: "https://helpx.adobe.com/acrobat/using/creating-accessible-pdfs.html",
      },
      {
        label: "WCAG 3.1.1: Language of Page",
        url: wcagUnderstandingUrl("language-of-page"),
      },
      {
        label: "WebAIM: Document Properties",
        url: "https://webaim.org/techniques/acrobat/other",
      },
    ],
  };
}

function getHeadingLikeParagraphMappings(qpdf: QpdfResult): string[] {
  return qpdf.roleMapEntries.filter((entry) => {
    const [source, target] = entry.split(" → ");
    return /head/i.test(source || "") && target === "P";
  });
}

// ---------------------------------------------------------------------------
// Heading CONTENT quality (v1.110.0).
//
// A heading tag can sit at a perfectly legal level and still be useless: it
// can hold no text, hold half a sentence, or hold an entire paragraph. A
// 246-page annual report scored 60 for six level skips while 62 of its 96
// heading tags were one of those three things — 19 empty, 29 cut mid-word
// ("Population d", "property crime a", "la"), 14 whole paragraphs. The outline
// printed the evidence and nothing scored it.
//
// Conservative by design, because ANY sub-100 category becomes a severity and
// a severity caps the whole grade. It needs enough headings to judge, enough
// of them affected to be a pattern, and it must not mistake ordinary English
// for a fragment.
// ---------------------------------------------------------------------------

/** Longer than this is a paragraph wearing a heading's tag, not a heading. */
const HEADING_PARAGRAPH_CHARS = 120;
/** Below this many inspected headings, one bad entry would swing the share. */
const HEADING_MIN_INSPECTED = 6;
/** And a pattern needs more than one or two stragglers. */
const HEADING_MIN_UNUSABLE = 3;
/** Share of unusable headings that costs the same as a broken hierarchy. */
const HEADING_UNUSABLE_SHARE = 0.2;
/** Share at which the outline is effectively unusable for navigation. */
const HEADING_MOSTLY_UNUSABLE_SHARE = 0.5;

/** Short words that legitimately end a heading — "What we do", "How to apply".
 *  Without this list the truncation rule flags perfectly good English. */
const ORDINARY_SHORT_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "do",
  "for",
  "go",
  "he",
  "her",
  "him",
  "his",
  "how",
  "i",
  "if",
  "in",
  "is",
  "it",
  "its",
  "me",
  "my",
  "no",
  "not",
  "of",
  "off",
  "on",
  "or",
  "our",
  "out",
  "she",
  "so",
  "the",
  "to",
  "up",
  "us",
  "was",
  "we",
  "who",
  "why",
  "you",
]);

/** Ends mid-word: a trailing one-to-three-letter lowercase scrap that is not a
 *  word, with no closing punctuation to suggest the heading meant to stop. */
function endsMidWord(text: string): boolean {
  if (/[.!?:;)\]"'’”]$/.test(text)) return false;
  const last = text.split(/\s+/).pop() ?? "";
  if (last.length === 0 || last.length > 3) return false;
  if (!/^[a-z]+$/.test(last)) return false;
  return !ORDINARY_SHORT_WORDS.has(last);
}

/** Starts mid-sentence: a lowercase opening that is not a lowercase-initial
 *  name ("iPhone", "eFiling", "e-Filing"). */
function startsMidSentence(text: string): boolean {
  if (!/^[a-z]/.test(text)) return false;
  const first = text.split(/\s+/)[0] ?? "";
  if (/^[a-z][A-Z]/.test(first)) return false;
  if (/^[a-z]-[A-Z]/.test(first)) return false;
  return true;
}

export interface HeadingContentCensus {
  inspected: number;
  empty: number;
  fragments: number;
  paragraphs: number;
  unusable: number;
  /** A few offenders, verbatim, so the author can check the claim. */
  samples: string[];
}

/** Census of heading tags that do not read as headings. Exported for tests. */
export function censusHeadingContent(
  outline: Array<{ level: string; text: string; textReliable?: boolean }> | undefined,
  withoutText: number | undefined,
): HeadingContentCensus | null {
  // Entries from a page whose text could not be attributed are not evidence
  // either way — judging them would mean calling a heading a fragment because
  // WE could not read it.
  const entries = (outline ?? []).filter((e) => e.textReliable !== false);
  const empty = withoutText ?? 0;
  const inspected = entries.length + empty;
  // No outline at all is "we could not look", never "the headings are bad".
  if (entries.length === 0) return null;
  const fragmentTexts: string[] = [];
  let paragraphs = 0;
  for (const e of entries) {
    const text = e.text.trim();
    if (text.length > HEADING_PARAGRAPH_CHARS) paragraphs++;
    else if (endsMidWord(text) || startsMidSentence(text)) fragmentTexts.push(text);
  }
  return {
    inspected,
    empty,
    fragments: fragmentTexts.length,
    paragraphs,
    unusable: empty + fragmentTexts.length + paragraphs,
    // Embedded double quotes are replaced: the finding wraps each sample in
    // double quotes, and a sample carrying its own would nest them unbalanced
    // — which is also what would let document text bleed past the icon
    // classifier's quoted-span stripping (apps/web findings.ts).
    samples: fragmentTexts.slice(0, 3).map((t) => t.replace(/"/g, "'")),
  };
}

/** The score this census justifies (100 = nothing to say), plus its findings. */
function headingContentVerdict(census: HeadingContentCensus | null): {
  score: number;
  findings: string[];
} {
  if (!census || census.unusable === 0) return { score: 100, findings: [] };
  const { inspected, empty, fragments, paragraphs, unusable, samples } = census;
  const findings: string[] = [
    fd("pdf.heading_structure.content_heading")("--- Do the Headings Read Like Headings? ---"),
  ];
  if (empty > 0) {
    findings.push(
      fd("pdf.heading_structure.content_empty", {
        count: empty,
      })`  ${empty} heading tag(s) carry no text at all — a screen-reader user who jumps to one lands on silence.`,
    );
  }
  if (fragments > 0) {
    findings.push(
      fd("pdf.heading_structure.content_fragments", {
        count: fragments,
      })`  ${fragments} heading tag(s) hold a fragment rather than a heading — the tag caught part of a sentence, often cut off mid-word${samples.length ? `: ${samples.map((t) => `"${t}"`).join(", ")}` : ""}.`,
    );
  }
  if (paragraphs > 0) {
    findings.push(
      fd("pdf.heading_structure.content_paragraphs", {
        count: paragraphs,
      })`  ${paragraphs} heading tag(s) hold an entire paragraph. A heading is a signpost; a paragraph read out as one tells a listener nothing about where they are.`,
    );
  }
  const usable = inspected - unusable;
  const pct = Math.round((100 * usable) / inspected);
  findings.push(
    fd("pdf.heading_structure.content_usable_share", {
      count: usable,
      total: inspected,
    })`  ${usable} of ${inspected} heading tag(s) (${pct}%) read as real headings. Navigating this document by heading — which is how most screen-reader users move through a long report — mostly lands on blanks and half-sentences.`,
  );
  findings.push(
    fd("pdf.heading_structure.content_autotag_note")(
      "  This is the signature of automatic tagging applied after the fact (Acrobat's Autotag, or combining files that were tagged separately): the tags were placed by shape on the page rather than by meaning. Re-exporting from the source document with its real heading styles fixes it wholesale; repairing it in Acrobat means retagging each one by hand in the Tags panel.",
    ),
  );

  if (inspected < HEADING_MIN_INSPECTED || unusable < HEADING_MIN_UNUSABLE) {
    // Reported, not scored: too few to call it a pattern.
    return { score: 100, findings };
  }
  const share = unusable / inspected;
  if (share >= HEADING_MOSTLY_UNUSABLE_SHARE) return { score: 40, findings };
  if (share >= HEADING_UNUSABLE_SHARE) return { score: 60, findings };
  return { score: 100, findings };
}

// Heading-like lines TAGGED AS ORDINARY TEXT beside real heading tags
// (2026-10-06, user decision). The PDF form of Word's "paragraph formatted to
// look like a heading", scored exactly as Word scores it beside real Heading
// styles — 15 points each, at most 40 (WCAG 1.3.1): screen-reader users cannot
// find or jump to those sections. The evidence and its guards live in
// visualHeadings.ts (untaggedVisualHeadings); it never counts fewer than two
// pages' worth, so one cover page or letterhead cannot trip it. The
// conformance gate's rule 6c mirrors this expression — change them together.
const MAX_UNTAGGED_HEADING_LINES = 15;
function untaggedHeadingDeduction(
  pdfjs: PdfjsResult,
  taggedCount: number,
): { deduction: number; findings: string[] } {
  const n = pdfjs.untaggedVisualHeadingCount ?? 0;
  if (n <= 0) return { deduction: 0, findings: [] };
  // A few heading tags do not rescue an unmarked outline (2026-11-12) — see
  // OVERWHELMED_HEADINGS_* in packages/shared. Word and PowerPoint apply the
  // same test to Heading styles and titled slides.
  const overwhelmed = headingsOverwhelmed(taggedCount, n);
  const findings = [
    fd("pdf.heading_structure.lookalike_headings", {
      count: n,
    })`${n} line(s) are formatted to look like headings (larger or bold text standing over a section) but are tagged as ordinary paragraphs, not headings — screen-reader users cannot find or jump to those sections. Retag each one as a heading at its level in the outline (in Acrobat's Tags panel, change its <P> tag to H2, H3 …), or apply Heading 1–6 styles in the source document and export the PDF again.`,
    fd("pdf.heading_structure.lookalike_list_heading")("--- Lines Styled Like Headings ---"),
    ...(pdfjs.untaggedVisualHeadingSamples ?? []).slice(0, MAX_UNTAGGED_HEADING_LINES).map(
      (l) =>
        fd("pdf.heading_structure.lookalike_list_item", {
          pages: [l.page],
        })`  "${truncateHeadingText(l.text)}" (page ${l.page})`,
    ),
  ];
  if (n > MAX_UNTAGGED_HEADING_LINES) {
    findings.push(
      fd("pdf.heading_structure.lookalike_list_more", {
        count: n - MAX_UNTAGGED_HEADING_LINES,
      })`  ... and ${n - MAX_UNTAGGED_HEADING_LINES} more line(s)`,
    );
  }
  if (overwhelmed) {
    findings.splice(
      1,
      0,
      fd("pdf.heading_structure.headings_overwhelmed", { count: n, total: taggedCount + n })(
        overwhelmedHeadingsFinding(taggedCount, n, {
          real: "heading tag(s)",
          lookalike: "line(s) that look like headings but are tagged as paragraphs",
        }),
      ),
    );
    return { deduction: 100 - OVERWHELMED_HEADINGS_SCORE, findings };
  }
  return { deduction: Math.min(40, n * 15), findings };
}

// VISUAL_HEADINGS_FOR_FAILURE (packages/shared): visual heading candidates
// needed before "no heading tags" is a failure — two lines over body text is
// sections; one is a title. Shared since 2026-10-05, when Word and PowerPoint
// adopted the same rule.

function scoreHeadingStructure(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  const findings: string[] = [];
  const headingExplanation =
    "Headings (H1–H6) create a navigable outline of the document. Screen reader users rely on headings to skim and jump between sections — similar to how sighted users scan bold section titles. Headings must follow a logical hierarchy: H1 for the main title, H2 for major sections, H3 for subsections, and so on. Skipping levels (e.g., H1 → H3) confuses assistive technology.";
  const headingLinks: CategoryResult["helpLinks"] = [
    {
      label: "Adobe: Add Headings to a PDF",
      url: "https://helpx.adobe.com/acrobat/using/editing-document-structure-content-tags.html",
    },
    {
      label: "WCAG 1.3.1: Info and Relationships",
      url: wcagUnderstandingUrl("info-and-relationships"),
    },
    {
      label: "WebAIM: Headings in PDFs",
      url: "https://webaim.org/techniques/acrobat/reviewing#repairs",
    },
  ];

  if (qpdf.headings.length === 0) {
    const roleMappedParagraphs = getHeadingLikeParagraphMappings(qpdf);

    // EVIDENCE, NOT LENGTH (2026-09-02). WCAG 1.3.1 fails a document with no
    // heading tags only if it VISUALLY has section headings that the tags
    // do not convey. Until 2026-09-02 that was inferred — ≥4 pages, ≥20
    // paragraphs, or any bookmark — and asserted as a confirmed Level A
    // failure with the words "its sections exist only visually", never
    // having looked; a one-page funding chart with one bookmark and two-page
    // fact sheets in the control corpus were accused that way. The pdfjs
    // visual-heading census (visualHeadings.ts) now looks: lines that are
    // uniformly larger or bold and sit over body text. Two or more of them
    // is sections; one is a title; none is a document with no visual
    // structure to convey. The conformance gate's rule 6b mirrors this
    // expression exactly — change them together.
    const visualCount = pdfjs.visualHeadingCandidateCount ?? 0;
    const visualSamples = (pdfjs.visualHeadingSamples ?? []).map((t) => t.replace(/"/g, "'"));
    if (visualCount < VISUAL_HEADINGS_FOR_FAILURE) {
      // The mapped tags are still worth naming: they are the strongest hint
      // the author MEANT headings.
      const findings = [
        visualCount === 0
          ? fd("pdf.heading_structure.no_headings")(
              "No headings were found, and no lines that look like visual section headings (larger or bold text over body text) were detected either, so this document is treated as heading-less by design. If it does have section titles, tag them H1–H6 so screen-reader users can navigate.",
            )
          : fd(
              "pdf.heading_structure.no_headings_lone_title",
            )`No headings were found. One line looks like a visual heading ("${visualSamples[0] ?? ""}") — a single title does not make sections, so nothing is scored. If the document has more section titles, tag them H1–H6 so screen-reader users can navigate.`,
      ];
      if (roleMappedParagraphs.length > 0) {
        findings.push(
          fd("pdf.heading_structure.rolemap_headings_to_paragraphs_short_doc", {
            count: roleMappedParagraphs.length,
          })`Advisory — not scored: heading-like custom tags are mapped to paragraphs in the RoleMap (${roleMappedParagraphs.slice(0, 4).join(", ")}${roleMappedParagraphs.length > 4 ? ` (+${roleMappedParagraphs.length - 4} more)` : ""}). In a document this short your grade is not affected, but mapping them to H1–H6 instead would restore the outline for screen-reader users.`,
        );
      }
      return {
        id: "heading_structure",
        label: "Heading Structure",
        weight: SCORING_WEIGHTS.heading_structure,
        score: null,
        grade: null,
        severity: null,
        findings,
        explanation: headingExplanation,
        helpLinks: headingLinks,
      };
    }

    const findings = [
      fd("pdf.heading_structure.no_heading_tags")(
        "No heading tags found in the document structure",
      ),
      fd("pdf.heading_structure.visual_headings_untagged", {
        count: visualCount,
      })`${visualCount} line(s) look like section headings — larger or bold text over body text (e.g., ${visualSamples
        .slice(0, 3)
        .map((t) => `"${t}"`)
        .join(
          ", ",
        )}) — but none is tagged as a heading, so the structure a sighted reader sees is not programmatically determinable (WCAG 1.3.1).`,
    ];

    if (roleMappedParagraphs.length > 0) {
      findings.push(
        fd("pdf.heading_structure.rolemap_headings_to_paragraphs", {
          count: roleMappedParagraphs.length,
        })`Custom heading-like tags are present, but the RoleMap maps them to paragraphs: ${roleMappedParagraphs.slice(0, 4).join(", ")}${roleMappedParagraphs.length > 4 ? ` (+${roleMappedParagraphs.length - 4} more)` : ""}`,
      );
    }

    if (qpdf.outlineCount > 0 || qpdf.paragraphCount > 0) {
      findings.push(
        fd(
          "pdf.heading_structure.bookmarks_not_headings",
        )`Bookmarks and paragraph-level structure do not replace true H1–H6 semantics (${qpdf.outlineCount} bookmark(s), ${qpdf.paragraphCount} paragraph-level tag(s))`,
      );
    }

    findings.push(
      fd("pdf.heading_structure.no_heading_tags_fix")(
        "How to fix: In Adobe Acrobat, open the Tags panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Accessibility tags; classic UI: View → Show/Hide → Navigation Panes → Tags). Select text that serves as a heading, right-click the corresponding tag, and change its type to H1, H2, etc.",
      ),
    );
    return {
      id: "heading_structure",
      label: "Heading Structure",
      weight: SCORING_WEIGHTS.heading_structure,
      score: 0,
      grade: "F",
      severity: "Critical",
      findings,
      explanation: headingExplanation,
      helpLinks: headingLinks,
    };
  }

  // Show the heading outline as a compact flow
  findings.push(fd("pdf.heading_structure.tree_heading")`--- Heading Tree ---`);
  findings.push(
    fd("pdf.heading_structure.tree_levels", {
      count: qpdf.headings.length,
    })`  ${qpdf.headings.map((h) => h.level).join(" → ")}`,
  );

  // The tree above shows LEVELS (from qpdf); this shows each heading's TEXT
  // (from pdfjs's struct-tree walk) so a remediator can see which section is
  // which. Absent when pdfjs could not resolve any heading text.
  if (pdfjs.headingOutline?.length) {
    findings.push(
      ...fdEach(headingOutlineLines(pdfjs.headingOutline), (line) =>
        line.startsWith("---")
          ? "pdf.heading_structure.outline_heading"
          : line.startsWith("  ...")
            ? "pdf.heading_structure.outline_more"
            : "pdf.heading_structure.outline_item",
      ),
    );
  }

  // Do those headings read like headings? Levels are only half the outline.
  const contentVerdict = headingContentVerdict(
    censusHeadingContent(pdfjs.headingOutline, pdfjs.headingsWithoutText),
  );
  findings.push(...contentVerdict.findings);

  const hasNumberedHeadings = qpdf.headings.some((h) => /^H[1-6]$/.test(h.level));

  if (!hasNumberedHeadings) {
    // NOT SCORED (2026-08-29, the legal-only sweep): headings exist and are
    // programmatically identifiable — the outline's LEVELS are what generic
    // <H> withholds. ISO 32000 itself permits <H> in strongly structured
    // documents; requiring numbered levels is PDF/UA 7.4 / Matterhorn 14,
    // not a WCAG 2.1 criterion.
    findings.push(
      fd("pdf.heading_structure.generic_h_only")(
        "PDF/UA only — not scored: only generic <H> tags were found (not H1–H6). The headings are identifiable to assistive technology, but they carry no level, so the outline has no depth. WCAG 2.1 does not require numbered levels — your grade is not affected — and PDF/UA requires them only for documents that are not strongly structured (ISO 14289-1, 7.4.2/7.4.4).",
      ),
    );
    findings.push(
      fd("pdf.heading_structure.generic_h_only_fix")(
        "How to fix (optional): In the Tags panel, change each /H tag to a specific level (H1, H2, etc.) that matches the document outline.",
      ),
    );
    const untaggedGeneric = untaggedHeadingDeduction(pdfjs, qpdf.headings.length);
    findings.unshift(...untaggedGeneric.findings.slice(0, 1));
    findings.push(...untaggedGeneric.findings.slice(1));
    const genericScore = 100 - untaggedGeneric.deduction;
    return {
      id: "heading_structure",
      label: "Heading Structure",
      weight: SCORING_WEIGHTS.heading_structure,
      score: genericScore,
      grade: getGrade(genericScore),
      severity: getSeverity(genericScore),
      findings,
      explanation: headingExplanation,
      helpLinks: headingLinks,
    };
  }

  // Check hierarchy
  const levels = qpdf.headings
    .filter((h) => /^H[1-6]$/.test(h.level))
    .map((h) => parseInt(h.level.replace("H", "")));

  const h1Count = levels.filter((l) => l === 1).length;
  let hierarchyBroken = false;

  for (let i = 1; i < levels.length; i++) {
    if (levels[i] > levels[i - 1] + 1) {
      hierarchyBroken = true;
      findings.push(
        fd(
          "pdf.heading_structure.level_skip",
        )`  Heading hierarchy skip: H${levels[i - 1]} → H${levels[i]} (skipped H${levels[i - 1] + 1})`,
      );
    }
  }

  // Multiple H1s are ADVISORY, never scored. No WCAG criterion, PDF/UA-1
  // clause, or Matterhorn condition requires a single H1 (PDF/UA explicitly
  // permits repeated H1s in strongly structured documents), and Acrobat/PAC
  // do not flag it. Because any sub-100 category score becomes a severity
  // and a severity caps the GRADE (SEVERITY_GRADE_CAPS), scoring this
  // HTML-era convention 75 was denying a conformance-clean document its A:
  // controls/DVFR_Biennial_2024 (5×H1, no other finding) graded B for it.
  // Hierarchy SKIPS keep their penalty — that one has a standards basis
  // (Matterhorn 14 — Headings; W3C technique G141 is ADVISORY for 1.3.1 —
  // it is sufficient only for 2.4.10 Section Headings, Level AAA
  // 2026-08-31; 13 is GRAPHICS (see apps/web/app/data/matterhorn.ts), so
  // every heading finding here pointed a reader at the wrong checkpoint.
  if (h1Count > 1) {
    findings.push(
      fd("pdf.heading_structure.multiple_h1", {
        count: h1Count,
      })`Found ${h1Count} H1 headings. No WCAG criterion requires a single H1, so this does not affect the score — but many style guides recommend one top-level heading (the document title), with sections demoted to H2 and below, so the outline has a single root.`,
    );
  }

  // Mixed conventions (v1.92.0 — Matterhorn 14-007): generic <H> headings
  // alongside numbered <H1>–<H6>. PDF/UA-1 requires a document to pick ONE
  // convention; a generic <H> conveys no level, so the outline a screen
  // reader announces has holes exactly where those headings sit. Scored at
  // the same tier as a hierarchy skip — the outline is partially unlevelled,
  // not absent. (An ALL-generic document is the harsher 40 above.)
  const genericHCount = qpdf.headings.filter((h) => h.level === "H").length;
  const mixedConventions = genericHCount > 0;
  if (mixedConventions) {
    findings.push(
      fd("pdf.heading_structure.mixed_conventions", {
        count: genericHCount,
      })`PDF/UA only — not scored: ${genericHCount} generic <H> heading(s) appear alongside the numbered <H1>–<H6> headings. PDF/UA prohibits mixing the two conventions in one document (Matterhorn 14-007); WCAG 2.1 does not — your grade is not affected — but screen-reader users lose their depth in an otherwise numbered outline where those headings sit.`,
    );
    findings.push(
      fd("pdf.heading_structure.mixed_conventions_fix")(
        "How to fix (optional): In the Tags panel, change each generic <H> tag to the specific level (H1–H6) that matches its place in the outline.",
      ),
    );
  }

  // NOT SCORED (2026-08-29, the legal-only sweep). Hierarchy SKIPS and mixed
  // conventions were scored via Matterhorn 14 (Headings) and WCAG
  // technique G141 — a PDF/UA condition and a *technique*, not a criterion.
  // W3C's own guidance says skipped levels are not a WCAG failure. The
  // headings exist, are identifiable, and carry levels: 1.3.1 is satisfied.
  // Reported, never counted.
  if (hierarchyBroken) {
    findings.unshift(
      fd("pdf.heading_structure.level_order_gaps", {
        total: levels.length,
      })`PDF/UA only — not scored: found ${levels.length} heading tags, but the level order has gaps — skipping levels (H1 → H3) is a PDF/UA / best-practice concern (Matterhorn 14 (Headings)), not a WCAG 2.1 failure, so your grade is not affected. Screen-reader users may still wonder what they missed at the skipped level.`,
    );
    findings.push(
      fd("pdf.heading_structure.level_order_gaps_fix")(
        "How to fix (optional): renumber the heading tags so levels never skip — e.g., don't jump from H1 to H3 without an H2 in between.",
      ),
    );
  }

  if (contentVerdict.score < 100) {
    // The levels are sound; what they contain may not be — but the content
    // judgment is a heuristic (and pdf.js has misattributed heading text
    // before: v1.110.0), so it advises, never scores.
    findings.unshift(
      fd("pdf.heading_structure.content_may_not_read_as_headings", {
        total: levels.length,
      })`Advisory — not scored: found ${levels.length} heading tags in a sound level order, but some of them may not read as headings — review the outline above by hand. Heuristic judgment only; your grade is not affected.`,
    );
  }

  findings.push(
    fd("pdf.heading_structure.headings_found", {
      count: levels.length,
    })`Found ${levels.length} heading tags with logical hierarchy`,
  );
  const untagged = untaggedHeadingDeduction(pdfjs, qpdf.headings.length);
  findings.unshift(...untagged.findings.slice(0, 1));
  findings.push(...untagged.findings.slice(1));
  const score = 100 - untagged.deduction;
  return {
    id: "heading_structure",
    label: "Heading Structure",
    weight: SCORING_WEIGHTS.heading_structure,
    score,
    grade: getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation: headingExplanation,
    helpLinks: headingLinks,
  };
}

/**
 * Heuristic check for alt text that is likely machine-generated, encoded,
 * not human-readable, or self-defeating (declaring the image decorative).
 * Returns a reason string if suspicious, or null if the text looks plausible.
 */
function detectSuspiciousAltText(text: string): string | null {
  if (!text || text.trim().length === 0) return null;
  const t = text.trim();

  // Alt text that says the image is decorative is a category error: a
  // genuinely decorative image belongs outside the reading order as an
  // /Artifact, not inside it with a description a screen reader will
  // announce ("Decorative border, graphic" ×3 — observed in controls/).
  // Anchored at the start so alt that DEPICTS decoration ("Photo of
  // decorative ironwork…") is untouched.
  if (
    /^decorat(ive|ion|ed)?\b/i.test(t) ||
    /^(border|spacer|divider|separator|flourish|ornament)s?$/i.test(t)
  ) {
    return "describes the image as decorative — a genuinely decorative image should be marked as an /Artifact (removed from the reading order) instead of carrying alt text";
  }

  // Hex-encoded / binary-looking: long run of hex chars (possibly with "b:" prefix)
  const hexCleaned = t.replace(/^b:/, "");
  if (hexCleaned.length > 20 && /^[0-9a-fA-F]+$/.test(hexCleaned)) {
    return "appears to be hex-encoded data, not a human-readable description";
  }

  // Very long string with no spaces — likely encoded or a hash
  if (t.length > 30 && !t.includes(" ")) {
    return "very long string with no spaces — may be encoded or auto-generated";
  }

  // Mostly non-ASCII or control characters
  const nonAscii = t.replace(/[\x20-\x7E]/g, "").length;
  if (t.length > 5 && nonAscii / t.length > 0.5) {
    return "contains mostly non-printable or non-ASCII characters";
  }

  // Common filename patterns used as alt text
  if (
    /^(IMG_?\d|DSC_?\d|image\d|photo\d|picture\d|screenshot|untitled)/i.test(t) &&
    /\.(jpe?g|png|gif|bmp|tiff?|webp|svg|pdf)$/i.test(t)
  ) {
    return "appears to be a filename rather than a description";
  }

  // Single word that is just "image", "photo", "picture", "graphic", "icon", "figure"
  if (/^(image|photo|picture|graphic|icon|figure|img|pic|logo)$/i.test(t)) {
    return "generic placeholder — does not describe the image content";
  }

  return null;
}

/** The retagging advisory for <Figure>s that are really text. Shared by the
 *  scored branch and the nothing-to-describe branch (2026-09-02). */
function textFigureAdvisory(pdfjs: PdfjsResult): string[] {
  const out: string[] = [];
  const textFigures = (pdfjs.textBearingFigures ?? []).filter((f) => !f.hasAlt);
  if (textFigures.length > 0) {
    out.push(fd("pdf.alt_text.text_figures_heading")`--- Figures That Contain Text ---`);
    out.push(
      fd("pdf.alt_text.text_figures", {
        count: textFigures.length,
      })`${textFigures.length} part(s) of the document are labelled as pictures (a "Figure" tag — the hidden label a screen reader goes by) but hold ordinary text, with no description: typically Word text boxes, sidebars, SmartArt, or chart title bars:`,
    );
    for (const f of textFigures.slice(0, 10)) {
      out.push(
        fd("pdf.alt_text.text_figures_item", { pages: [f.page] })`  Page ${f.page}: "${f.preview}"`,
      );
    }
    if (textFigures.length > 10) {
      out.push(
        fd("pdf.alt_text.text_figures_more", {
          count: textFigures.length - 10,
        })`  ... and ${textFigures.length - 10} more`,
      );
    }
    out.push(
      fd("pdf.alt_text.text_figures_retag_advice")(
        'Do not add descriptions to these. A picture\'s description replaces what it holds, so a screen reader would read the description and skip the text inside. Instead change the label so the text is read as text: in Acrobat, Tags panel → right-click the Figure tag → Properties → Type → "Section" (or "Paragraph" for a single block of text). In Word, keep body text out of text boxes and shapes — use ordinary paragraphs, headings and lists. Real pictures and charts still need a description.',
      ),
    );
  }
  return out;
}

/** Drop `count` alt-less figures from the census. The text-bearing census
 *  carries pages and previews, not object refs, so the exclusion is by count:
 *  every text-bearing figure without alt is also an alt-less figure here. */
function excludeTextBearing<T extends { hasAlt: boolean }>(figures: T[], count: number): T[] {
  if (count <= 0) return figures;
  let left = count;
  return figures.filter((f) => {
    if (!f.hasAlt && left > 0) {
      left--;
      return false;
    }
    return true;
  });
}

/** How many images are placed one by one; the rest are counted per page. */
const MAX_PLACED_IMAGES = 25;

type Box = [number, number, number, number];
const unionBox = (a: Box, b: Box): Box => [
  Math.min(a[0], b[0]),
  Math.min(a[1], b[1]),
  Math.max(a[2], b[2]),
  Math.max(a[3], b[3]),
];

/**
 * Where, exactly, is each image that needs a description (2026-12-03)? The
 * list above says "Image 7: no /Alt attribute", and an author with a
 * forty-page report had to open every <Figure> tag to find Image 7. The page
 * comes from the tag tree; where on the page from pdf.js, which saw each
 * picture painted. Pictures on a page are numbered the way a person sees
 * them: top to bottom, then left to right, a picture and its drop shadow
 * counted once. Nothing here affects a score, and nothing is guessed: a
 * number that cannot be worked out is left out.
 */
function imageWhereFindings(
  qpdf: QpdfResult,
  pdfjs: PdfjsResult,
  figures: QpdfResult["images"],
): string[] {
  const runs =
    !pdfjs.error && Array.isArray(pdfjs.nonArtifactImageRuns) ? pdfjs.nonArtifactImageRuns : [];
  const content = qpdf.figureContentByRef ?? {};
  // Which figure each painted picture belongs to: the figure whose own
  // marked content encloses the paint.
  const owner = new Map<string, string>();
  for (const f of figures) {
    if (!f.ref) continue;
    for (const c of content[f.ref] ?? []) owner.set(`${c.page}:${c.mcid}`, f.ref);
  }
  const untagged = new Set(untaggedContentImageRuns(qpdf, pdfjs) ?? []);
  const inText = new Set(imagesInTextElements(qpdf, pdfjs));
  // The pictures a person sees on each page: one per figure, one per picture
  // that is in no figure.
  interface Unit {
    page: number;
    box: Box | null;
    ref?: string;
    untagged: boolean;
    inText: boolean;
  }
  const units = new Map<string, Unit>();
  runs.forEach((run, i) => {
    const ref = run.mcids.map((m) => owner.get(`${run.page}:${m}`)).find(Boolean);
    const key = ref ? `${run.page}:${ref}` : `run:${i}`;
    const box = run.box ? (run.box as Box) : null;
    const known = units.get(key);
    if (known) {
      known.box = known.box && box ? unionBox(known.box, box) : null;
    } else {
      units.set(key, {
        page: run.page,
        box,
        ...(ref ? { ref } : {}),
        untagged: untagged.has(run),
        inText: inText.has(run),
      });
    }
  });
  const byPage = new Map<number, Unit[]>();
  for (const u of units.values())
    (byPage.get(u.page) ?? byPage.set(u.page, []).get(u.page)!).push(u);
  const order = new Map<Unit, { k: number; n: number }>();
  for (const list of byPage.values()) {
    if (list.some((u) => !u.box)) continue;
    const sorted = [...list].sort((a, b) => a.box![1] - b.box![1] || a.box![0] - b.box![0]);
    sorted.forEach((u, k) => order.set(u, { k: k + 1, n: sorted.length }));
  }
  const unitOf = (page: number, ref: string): Unit | undefined => units.get(`${page}:${ref}`);

  const targets: Array<{ loc: ImageLocation; sortKey: [number, number] }> = [];
  // A drawn shape paints no picture, so all that is known is its page: the
  // shapes on one page are one entry, not a row of identical "Page 1"s.
  const drawnByPage = new Map<number, number[]>();
  figures.forEach((f, fi) => {
    if (f.hasAlt || !f.ref) return;
    const page = content[f.ref]?.[0]?.page;
    if (page === undefined) return;
    const u = unitOf(page, f.ref);
    if (!u && holdsSmallImage(pdfjs, content[f.ref])) {
      // A figure around an image too small to be counted on its own (a
      // bullet-sized icon): a picture all the same, with no place to give
      // beyond its page (2026-12-04).
      targets.push({
        loc: { page, listed: fi + 1, kind: "picture" },
        sortKey: [page, Number.MAX_SAFE_INTEGER],
      });
      return;
    }
    if (!u) {
      const list = drawnByPage.get(page) ?? drawnByPage.set(page, []).get(page)!;
      list.push(fi + 1);
      return;
    }
    const o = order.get(u);
    targets.push({
      loc: {
        page,
        listed: fi + 1,
        kind: "picture",
        ...(o ? { onPage: o.k, ofOnPage: o.n } : {}),
        ...(u.box ? { box: u.box } : {}),
      },
      sortKey: [page, o?.k ?? Number.MAX_SAFE_INTEGER],
    });
  });
  for (const [page, listed] of drawnByPage) {
    targets.push({
      loc: {
        page,
        kind: "drawn",
        ...(listed.length === 1 ? { listed: listed[0] } : { listedAll: listed.slice(0, 50) }),
        ...(listed.length > 1 ? { count: listed.length } : {}),
      },
      sortKey: [page, Number.MAX_SAFE_INTEGER],
    });
  }
  for (const u of units.values()) {
    if (!u.untagged && !u.inText) continue;
    const o = order.get(u);
    targets.push({
      loc: {
        page: u.page,
        kind: u.untagged ? "untagged" : "intext",
        ...(o ? { onPage: o.k, ofOnPage: o.n } : {}),
        ...(u.box ? { box: u.box } : {}),
      },
      sortKey: [u.page, o?.k ?? Number.MAX_SAFE_INTEGER],
    });
  }
  targets.sort((a, b) => a.sortKey[0] - b.sortKey[0] || a.sortKey[1] - b.sortKey[1]);

  const out: string[] = [];
  const rest = new Map<number, number>();
  for (const { loc } of targets) {
    if (out.length >= MAX_PLACED_IMAGES) {
      rest.set(loc.page!, (rest.get(loc.page!) ?? 0) + 1);
      continue;
    }
    const which =
      loc.onPage === undefined
        ? ""
        : loc.ofOnPage === 1
          ? ", the only picture on the page"
          : `, picture ${loc.onPage} of ${loc.ofOnPage} on the page counting from the top`;
    const box = loc.box ? pageBox(loc.box) : null;
    const where = box ? `, ${imagePlaceWords(box)}` : "";
    const names = (all: number[]) =>
      all.length === 1
        ? `Image ${all[0]}`
        : `Images ${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
    const what =
      loc.kind === "untagged"
        ? "A picture outside the tags: a screen reader never reaches it. Tag it as a Figure and describe it, or mark it as a background artifact if it is only decoration."
        : loc.kind === "intext"
          ? "A picture tagged as part of the text, not as a Figure: a screen reader reaches it and has no description to read. Retag it as a Figure and describe it, or mark it as a background artifact if it is only decoration."
          : loc.kind === "drawn"
            ? loc.count
              ? `${loc.count} drawn shapes rather than pictures (${
                  loc.count > (loc.listedAll?.length ?? 0)
                    ? `Images ${(loc.listedAll ?? []).join(", ")} and more`
                    : names(loc.listedAll ?? [])
                } in the findings): mark each as decoration, or describe it if it carries meaning.`
              : `${names([loc.listed!])} in the findings, a drawn shape rather than a picture: mark it as decoration, or describe it if it carries meaning.`
            : `${names([loc.listed!])} in the findings: describe it, or mark it as decoration if it carries no meaning.`;
    out.push(
      fd("pdf.alt_text.where_image", {
        pages: [loc.page!],
        image: loc,
      })`Where: page ${loc.page}${which}${where}. ${what}`,
    );
  }
  if (rest.size > 0) {
    const more = [...rest.values()].reduce((a, b) => a + b, 0);
    const places = [...rest].slice(0, 40).map(([p, n]) => `page ${p} (${n})`);
    out.push(
      fd("pdf.alt_text.where_more_images", {
        count: more,
      })`And ${more} more image(s) that need a description or to be marked as decoration: ${places.join("; ")}${rest.size > 40 ? "; and more pages" : ""}.`,
    );
  }
  return out;
}

/** Does this figure's own content hold an image that was left out of the
 *  picture count only for being small (PdfjsResult.smallImageRuns)? Then the
 *  figure holds a picture, and must not be described as a drawn shape. */
function holdsSmallImage(
  pdfjs: PdfjsResult,
  content: ReadonlyArray<{ page: number; mcid: number }> | undefined,
): boolean {
  const small = pdfjs.smallImageRuns;
  if (!Array.isArray(small) || !content) return false;
  return content.some((c) =>
    small.some((run) => run.page === c.page && run.mcids.includes(c.mcid)),
  );
}

function scoreAltText(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  const altLinks: CategoryResult["helpLinks"] = [
    {
      label: "Adobe: Add Alt Text to Images",
      url: "https://helpx.adobe.com/acrobat/using/editing-document-structure-content-tags.html#add_alternate_text_to_links_and_figures",
    },
    {
      label: "WCAG 1.1.1: Non-text Content",
      url: wcagUnderstandingUrl("non-text-content"),
    },
    {
      label: "WebAIM: Alt Text in PDFs",
      url: "https://webaim.org/techniques/acrobat/reviewing#repairs",
    },
  ];
  const altExplanation =
    "Alternative text (alt text) is a short text description attached to each image in the document. Screen readers read this description aloud so that blind and low-vision users can understand visual content. Every informative image needs alt text. Decorative images (borders, spacers) should be marked as artifacts instead.";

  const allFigures = qpdf.images.filter((img) => img.ref);
  // <Figure>s that are really text (Word text boxes, sidebars, SmartArt) are
  // NOT missing alt text: a screen reader reads the text inside when no /Alt
  // exists, and adding alt would hide it. They are reported as a retagging
  // advisory further down and excluded from coverage and from the 1.1.1
  // count — the conformance gate subtracts the same number (2026-09-02).
  const textBearingNoAlt = (pdfjs.textBearingFigures ?? []).filter((f) => !f.hasAlt).length;
  const figures = excludeTextBearing(allFigures, textBearingNoAlt);
  const untaggedImageSignals = Math.max(pdfjs.imageCount, qpdf.imageObjectCount);

  // Formulas (v1.92.0 — Matterhorn 17) join this category's coverage: like
  // figures, they are non-text content whose machine-verifiable requirement
  // is a text alternative (/Alt or /ActualText), and a separate category
  // would double-weight documents carrying both. The figures-only early
  // returns below are all gated on formulaCount === 0 so a formula-bearing
  // document always reaches the scored path.
  const formulaCount = qpdf.formulaCount ?? 0;
  const formulasMissingAlt = qpdf.formulasMissingAlt ?? 0;
  const formulasWithAlt = formulaCount - formulasMissingAlt;

  // With no tagged figures but images on the page, distinguish decorative
  // artifacts (no alt needed) from untagged content. pdfjs walks the content
  // stream and knows which images sit inside an /Artifact run; when every
  // painted image is artifacted — and qpdf sees no image objects beyond those —
  // there is no content image to describe, so the alarming "untagged images"
  // advisory below would be a false positive (e.g. a report whose only images
  // are an artifacted cover graphic and closing logos).
  const paintedImages = pdfjs.imageCount;
  const paintedContentImages = pdfjs.nonArtifactImageCount ?? paintedImages;
  const allImagesArtifacted =
    !pdfjs.error &&
    paintedImages > 0 &&
    paintedContentImages === 0 &&
    qpdf.imageObjectCount <= paintedImages;

  // HIDDEN, NOT DECORATIVE (user decision 2026-11-18: "the grade should not
  // reward this, stricter and explanatory is better than rewarding"). In a
  // document whose tag structure holds no content at all, every image being
  // an artifact is not a judgement that each is decorative — it is what
  // marking EVERYTHING as an artifact looks like (a failed or careless
  // auto-tag; one "remediated" control did exactly this and outscored its
  // untagged original, 60/D vs 50/F, because the category dropped out of
  // the average). Score it as undescribed images, and say why.
  if (
    figures.length === 0 &&
    formulaCount === 0 &&
    allImagesArtifacted &&
    structTreeIsContentFree(qpdf, pdfjs)
  ) {
    return {
      id: "alt_text",
      label: "Alt Text on Images",
      weight: SCORING_WEIGHTS.alt_text,
      score: 0,
      grade: getGrade(0),
      severity: "Critical",
      findings: [
        fd("pdf.alt_text.all_artifacted_empty_tree", {
          count: paintedImages,
        })`${paintedImages} image(s) detected, and every one is marked as an artifact (decorative) — in a document whose tags contain no content at all.`,
        fd("pdf.alt_text.all_artifacted_empty_tree_why")(
          "That pattern is what marking everything as decoration looks like, not a decision that each picture is decorative, so the images are counted as having no description. A screen reader user is told nothing about any of them.",
        ),
        fd("pdf.alt_text.all_artifacted_empty_tree_fix")(
          "How to fix: re-tag the document (All tools → Prepare for accessibility → Automatically tag PDF; classic UI: Tools → Accessibility → Autotag Document), then give every meaningful picture a description (All tools → Prepare for accessibility → Add alternate text) and mark only truly decorative ones as artifacts.",
        ),
      ],
      explanation: altExplanation,
      helpLinks: altLinks,
    };
  }

  if (figures.length === 0 && formulaCount === 0 && allImagesArtifacted) {
    return {
      id: "alt_text",
      label: "Alt Text on Images",
      weight: SCORING_WEIGHTS.alt_text,
      score: null,
      grade: null,
      severity: null,
      notAssessed: true,
      findings: [
        fd("pdf.alt_text.all_artifacted", {
          count: paintedImages,
        })`${paintedImages} image(s) detected — all are marked as artifacts (decorative) and excluded from the reading order, so no alt text is required.`,
        fd("pdf.alt_text.all_artifacted_verify")(
          "Please verify: a person should confirm that none of these pictures carries information. If one does, it must be labelled as a picture (a Figure tag) with a description instead of being hidden — check in Acrobat's Tags panel.",
        ),
      ],
      explanation: altExplanation,
      helpLinks: altLinks,
    };
  }

  // Content images with no <Figure> tag at all — measured from pdfjs's
  // artifact-aware walk, so correctly-artifacted decorative graphics are
  // already excluded. null when pdfjs could not measure it.
  const untaggedContentImages = untaggedContentImageCount(qpdf, pdfjs);
  // Pictures in the tags, but only inside a paragraph or a cell: reached by a
  // screen reader, with nothing to say (2026-12-03).
  const inTextImages = imagesInTextElements(qpdf, pdfjs).length;
  const inTextFindings = (): string[] =>
    inTextImages > 0
      ? [
          fd("pdf.alt_text.images_in_text_elements", {
            count: inTextImages,
          })`${inTextImages} image(s) are tagged inside a text element — a paragraph, heading, list or table cell — instead of as a picture (a Figure tag), so a screen reader reaches them and has no description to read. They are counted against this category's coverage.`,
          fd("pdf.alt_text.images_in_text_elements_fix")(
            "How to fix: In Adobe Acrobat, open All tools → Prepare for accessibility → Fix reading order, select each such image, then either click Figure and add alternate text, or click Background/Artifact if it is only decoration. In Word, an image placed in line with text exports this way when it has no alt text: give it alt text, or mark it decorative, and export again.",
          ),
        ]
      : [];

  // No tagged figures, but there ARE content images painted outside every
  // /Artifact run. This is the WORST alt-text case — nothing is described and
  // nothing is even in the reading order — and it used to return N/A, which
  // dropped the category out of the weighted average and let this document
  // out-score one with a single missing /Alt.
  if (
    figures.length === 0 &&
    formulaCount === 0 &&
    untaggedContentImages !== null &&
    untaggedContentImages > 0
  ) {
    return {
      id: "alt_text",
      label: "Alt Text on Images",
      weight: SCORING_WEIGHTS.alt_text,
      score: 0,
      grade: getGrade(0),
      severity: getSeverity(0),
      findings: [
        fd("pdf.alt_text.no_figures_untagged_images", {
          count: untaggedContentImages,
        })`${untaggedContentImages} picture(s) appear on the page, but none is in the document's tags — the hidden labels a screen reader follows — so a screen reader never reaches them, and none has a description.`,
        fd("pdf.alt_text.no_figures_untagged_images_why")(
          "Pictures already marked as decoration are not counted here, so each one is either a picture that needs a description or decoration that still needs to be marked as decoration.",
        ),
        fd("pdf.alt_text.no_figures_untagged_images_fix")(
          "How to fix: In Adobe Acrobat, open All tools → Prepare for accessibility → Fix reading order. Select each image, then either click Figure and add alternate text (right-click → Edit Alternate Text), or click Background/Artifact if it is purely decorative.",
        ),
        ...inTextFindings(),
        ...imageWhereFindings(qpdf, pdfjs, figures),
        fd("pdf.alt_text.census_heading")`--- Image Census ---`,
        fd("pdf.alt_text.census_tagged_figures")`  Pictures in the tags: 0`,
        fd("pdf.alt_text.census_untagged_content_images", {
          count: untaggedContentImages,
        })`  Pictures on the page not marked as decoration: ${untaggedContentImages}`,
        fd("pdf.alt_text.census_paint_operations", {
          count: pdfjs.imageCount,
        })`  Times a picture is drawn on a page: ${pdfjs.imageCount}`,
        fd("pdf.alt_text.census_image_objects", {
          count: qpdf.imageObjectCount,
        })`  Pictures stored in the file: ${qpdf.imageObjectCount}`,
      ],
      explanation: altExplanation,
      helpLinks: altLinks,
    };
  }

  // Raw image signals with no artifact-coverage evidence are still too noisy
  // to score automatically (pdfjs failed, or reported no artifact data).
  if (
    figures.length === 0 &&
    formulaCount === 0 &&
    inTextImages === 0 &&
    untaggedImageSignals > 0
  ) {
    const advisoryFindings: string[] = [
      fd("pdf.alt_text.image_signals_no_figures", {
        count: untaggedImageSignals,
      })`${untaggedImageSignals} picture(s) found in the file, but none is labelled as a picture in its tags`,
      fd("pdf.alt_text.scoring_skipped_noisy_signals")(
        "Automated alt-text scoring was skipped because raw image detection includes decorative graphics, repeated assets, and other non-content imagery that may not require alt text.",
      ),
      fd("pdf.alt_text.manual_review_recommended")(
        "Manual review recommended: open the PDF in Adobe Acrobat or PAC and verify which visual elements are meaningful content images versus decorative artifacts.",
      ),
      fd("pdf.alt_text.review_guidance_heading")`--- Image Review Guidance ---`,
      fd("pdf.alt_text.review_tagged_figures")`  Tagged figures found: 0`,
      fd("pdf.alt_text.review_raw_signals", {
        count: untaggedImageSignals,
      })`  Raw image signals detected: ${untaggedImageSignals}`,
      fd(
        "pdf.alt_text.review_tag_content_images",
      )`  A picture that carries information should be tagged as a Figure, with a description`,
      fd(
        "pdf.alt_text.review_artifact_decorative",
      )`  A picture that is only decoration should be marked as decoration (an "artifact"), so a screen reader skips it`,
    ];
    if (qpdf.imageObjectCount > 0) {
      advisoryFindings.push(
        fd("pdf.alt_text.review_image_objects", {
          count: qpdf.imageObjectCount,
        })`  Pictures stored in the file: ${qpdf.imageObjectCount}`,
      );
    }
    if (pdfjs.imageCount > 0) {
      advisoryFindings.push(
        fd("pdf.alt_text.review_paint_operations", {
          count: pdfjs.imageCount,
        })`  Times a picture is drawn on a page: ${pdfjs.imageCount}`,
      );
    }
    return {
      id: "alt_text",
      label: "Alt Text on Images",
      weight: SCORING_WEIGHTS.alt_text,
      score: null,
      grade: null,
      severity: null,
      notAssessed: true,
      findings: advisoryFindings,
      explanation: altExplanation,
      helpLinks: altLinks,
    };
  }

  if (figures.length === 0 && formulaCount === 0 && inTextImages === 0) {
    const noImageFindings =
      textBearingNoAlt > 0
        ? [
            fd("pdf.alt_text.only_text_figures", {
              count: textBearingNoAlt,
            })`No pictures to describe — the only ${textBearingNoAlt === 1 ? "part labelled as a picture is" : `${textBearingNoAlt} parts labelled as pictures are`} text (a Word text box, sidebar, SmartArt or chart title bar exported as a figure), which a screen reader reads as text — this category does not affect the score`,
            ...textFigureAdvisory(pdfjs),
          ]
        : [
            fd("pdf.alt_text.no_images")(
              "No images detected in this document — this category does not affect the score",
            ),
            fd("pdf.alt_text.no_images_verify")(
              "If this document does contain pictures, they may not be labelled as pictures in its tags. Check in Adobe Acrobat's Tags panel.",
            ),
          ];
    return {
      id: "alt_text",
      label: "Alt Text on Images",
      weight: SCORING_WEIGHTS.alt_text,
      score: null,
      grade: null,
      severity: null,
      findings: noImageFindings,
      explanation: altExplanation,
      helpLinks: altLinks,
    };
  }

  const figuresWithAlt = figures.filter((f) => f.hasAlt).length;
  // Formulas share the coverage figure with figures — see the census note
  // above. Content images absent from the tag tree count AGAINST coverage
  // rather than being ignored: a partially tagged document can paint many
  // more images than it tags, and those are worse off than a figure with no
  // /Alt. Scoring tagged figures alone let a document claim "all images
  // described" while half of them were never in the reading order.
  const withAlt = figuresWithAlt + formulasWithAlt;
  const untaggedInDenominator = untaggedContentImages ?? 0;
  const describableTotal = figures.length + untaggedInDenominator + inTextImages + formulaCount;
  // shareScore (packages/shared): the one rule every format uses since 2026-10-05.
  const score = shareScore(withAlt, describableTotal);
  const findings: string[] = [];

  if (figures.length > 0 && figuresWithAlt === figures.length) {
    findings.push(
      fd("pdf.alt_text.all_images_have_alt", {
        count: figures.length,
        total: figures.length,
      })`All ${figures.length} tagged image(s) have alternative text`,
    );
    findings.push(fd("pdf.alt_text.alt_details_heading")`--- Image Alt Text Details ---`);
    for (let fi = 0; fi < figures.length && fi < 20; fi++) {
      const fig = figures[fi];
      const label = figures.length > 1 ? `Image ${fi + 1}` : "Image";
      findings.push(
        fd("pdf.alt_text.alt_details_item")`  ${label}: "${fig.altText || "(empty alt)"}"`,
      );
    }
    if (figures.length > 20) {
      findings.push(
        fd("pdf.alt_text.alt_details_more", {
          count: figures.length - 20,
        })`  ... and ${figures.length - 20} more image(s)`,
      );
    }
    // Text-bearing figures are excluded from the census above (they are not
    // missing alt); the retagging advisory still has to reach the author.
    findings.push(...textFigureAdvisory(pdfjs));
  } else if (figures.length > 0) {
    findings.push(
      fd("pdf.alt_text.images_with_alt", {
        count: figuresWithAlt,
        total: figures.length,
      })`${figuresWithAlt} of ${figures.length} image(s) have alternative text`,
    );
    findings.push(fd("pdf.alt_text.missing_list_heading")`--- Images Missing Alt Text ---`);
    let missingCount = 0;
    // Does this figure paint a picture, or only draw? Known only when both
    // analyzers reported per-figure evidence; otherwise it is not guessed.
    const figureContent = qpdf.figureContentByRef;
    const imageRuns = pdfjs.nonArtifactImageRuns;
    const figureKind = (ref: string | undefined): "picture" | "drawn" | null => {
      if (!ref || !figureContent || !Array.isArray(imageRuns) || pdfjs.error) return null;
      const content = figureContent[ref];
      if (!content || content.length === 0) return null;
      return content.some((c) =>
        imageRuns.some((run) => run.page === c.page && run.mcids.includes(c.mcid)),
      ) || holdsSmallImage(pdfjs, content)
        ? "picture"
        : "drawn";
    };
    for (let fi = 0; fi < figures.length && missingCount < 15; fi++) {
      if (!figures[fi].hasAlt) {
        missingCount++;
        // Quoted on one line (a program's own guess carries line breaks).
        const rawPlaceholder = figures[fi].placeholderAlt?.replace(/\s+/g, " ").trim();
        const placeholder =
          rawPlaceholder && rawPlaceholder.length > 120
            ? `${rawPlaceholder.slice(0, 119)}…`
            : rawPlaceholder;
        const kind = figureKind(figures[fi].ref);
        // "no /Alt attribute" was written for every one of these, including
        // the figure whose /Alt is present and blank — what PowerPoint
        // exports for a shape nobody described (2026-11-12).
        const what = figures[fi].altEmpty ? "an empty description" : "no description";
        findings.push(
          placeholder
            ? fd(
                "pdf.alt_text.missing_list_item_placeholder",
              )`  Image ${fi + 1}: its description is only "${placeholder}" — a file name, a placeholder, a page label or a program's automatic guess, not a description (WCAG failure F30)`
            : fd(
                "pdf.alt_text.missing_list_item",
              )`  Image ${fi + 1}: ${what}${kind === "drawn" ? " (a drawn shape, not a picture)" : kind === "picture" ? " (a picture)" : ""}`,
        );
      }
    }
    const drawnMissing = figures.filter((f) => !f.hasAlt && figureKind(f.ref) === "drawn").length;
    const totalMissing = figures.filter((f) => !f.hasAlt).length;
    if (totalMissing > 15) {
      findings.push(
        fd("pdf.alt_text.missing_list_more", {
          count: totalMissing - 15,
        })`  ... and ${totalMissing - 15} more image(s) without alt text`,
      );
    }
    if (figuresWithAlt > 0) {
      findings.push(fd("pdf.alt_text.with_alt_list_heading")`--- Images With Alt Text ---`);
      let shownCount = 0;
      for (let fi = 0; fi < figures.length && shownCount < 10; fi++) {
        if (figures[fi].hasAlt) {
          shownCount++;
          findings.push(
            fd("pdf.alt_text.with_alt_list_item")`  Image ${fi + 1}: "${figures[fi].altText}"`,
          );
        }
      }
      if (figuresWithAlt > 10) {
        findings.push(
          fd("pdf.alt_text.with_alt_list_more", {
            count: figuresWithAlt - 10,
          })`  ... and ${figuresWithAlt - 10} more image(s) with alt text`,
        );
      }
    }
    findings.push(
      fd("pdf.alt_text.images_missing_alt_fix")(
        'How to fix: In Adobe Acrobat, open the Tags panel → find each picture\'s Figure tag → right-click → Properties → type a description in the "Alternate Text" field.',
      ),
    );
    if (drawnMissing > 0) {
      // A different fix from a picture's, and the author cannot tell which
      // is which from "8 images have no alt text": a one-page PowerPoint
      // flyer listed its QR code and logo beside six background boxes.
      findings.push(
        fd("pdf.alt_text.drawn_shapes", {
          count: drawnMissing,
        })`${drawnMissing} of the image(s) above ${drawnMissing === 1 ? "is a drawn shape" : "are drawn shapes"} — a box, band, line or icon drawn on the page, not a picture. If a shape is only decoration, do not describe it: mark it decorative so a screen reader skips it. In the program that made the file (Word or PowerPoint: right-click the shape → View Alt Text → Mark as decorative), then export the PDF again; or in Acrobat, use Fix reading order to select it and choose Background/Artifact. A shape that carries meaning (an arrow in a diagram) needs a description like any picture.`,
      );
    }
    findings.push(
      fd("pdf.alt_text.good_alt_tip")(
        'Tip: Good alt text is concise and describes the purpose of the image, not just its appearance. For example, "Bar chart showing 2024 crime rates by county" rather than "chart".',
      ),
    );

    // Figures that are really text. Word exports text boxes, sidebars,
    // SmartArt and chart title bars as <Figure> with the text nested inside;
    // a Figure's /Alt REPLACES its contents for a screen reader, so "describe
    // it" would hide the very text the box holds. Those need retagging, and
    // the author must be told so before they follow the step above.
    findings.push(...textFigureAdvisory(pdfjs));
  }

  // Text that was turned into pictures on the way out of Word (v1.105.0).
  // Deliberately its own section rather than a note under "missing alt text":
  // the remedy is the opposite one. Alt text on a rasterized word is not a
  // fix — it re-types the word into a description and leaves it unsearchable,
  // unselectable, and unable to reflow. The fix belongs in the source
  // document, and the author cannot see the problem from there, so the
  // finding has to say both things out loud.
  //
  // Never asserts a WCAG failure and never moves the score: the heuristic
  // recognises the SHAPE of a rasterized text line, which is evidence, not
  // proof. It gives the reader a one-step way to confirm it themselves.
  // Softened when every image is already described (v1.107.0). A document
  // that gave its banner real alt text has done the accessible thing — the
  // DoIT XFA example alt-texted "Office Supply" and still got a scary block
  // under a category scoring 100/A. The wording is still worth having (a
  // description does not make the words searchable or resizable), but as a
  // short note rather than a five-paragraph correction aimed at someone who
  // did it wrong.
  const textLineLikeImages = qpdf.textLineLikeImageCount ?? 0;
  const everyImageDescribed = figures.length > 0 && figuresWithAlt === figures.length;
  if (textLineLikeImages > 0 && everyImageDescribed) {
    findings.push(
      fd("pdf.alt_text.text_like_images_heading")`--- Some Lettering May Not Be Real Text ---`,
    );
    findings.push(
      fd("pdf.alt_text.text_like_images_described", {
        count: textLineLikeImages,
      })`${textLineLikeImages} image(s) here are shaped like lines of writing rather than like photographs — often a banner or letterhead whose words are part of the artwork. You have described them, which is the right thing to do, so this is a note rather than a problem: a description makes the meaning available to a screen reader, but the words themselves still cannot be searched for, selected, or resized. If that wording matters to readers, consider also having it on the page as ordinary text. Advisory — this does not affect the score.`,
    );
  } else if (textLineLikeImages > 0) {
    findings.push(
      fd("pdf.alt_text.text_like_images_heading")`--- Some Lettering May Not Be Real Text ---`,
    );
    findings.push(
      fd("pdf.alt_text.text_like_images", {
        count: textLineLikeImages,
      })`${textLineLikeImages} image(s) in this document are shaped like lines of writing — wide, short, and about as tall as a line of type — rather than like photographs or logos. Graphics that shape usually mean words have been baked into artwork instead of typed as text. Letterheads and banner headings are where this happens most. On screen those words look perfect, which is exactly why it goes unnoticed.`,
    );
    findings.push(
      fd("pdf.alt_text.text_like_images_why")(
        "Why it matters: a picture of a word is not a word. A screen reader has nothing to read out — it sees artwork, not letters. Find-on-this-page cannot search it. It will not rearrange itself when someone zooms in, and it can turn blurry when magnified. None of that is solved by describing the graphic.",
      ),
    );
    findings.push(
      fd("pdf.alt_text.text_like_images_self_check")(
        "How to check this yourself, in about ten seconds: open this PDF and try to select those words with your mouse, as though you were about to copy them. If they highlight, they are real text and you can ignore this note. If nothing highlights, they are artwork.",
      ),
    );
    findings.push(
      fd("pdf.alt_text.text_like_images_causes")(
        "Documents end up this way for two different reasons, and the reasons need different fixes. (1) The lettering belongs to a logo or letterhead that was pasted in as a graphic — those words were never text and cannot be turned back into text. Make sure the same wording also appears as ordinary text somewhere on the page (the organisation's name in the body or the footer, for example), and mark the graphic itself as decorative so it is not announced as an unexplained image. (2) The lettering is text somebody typed that carries a visual effect — a drop shadow, an outline, a glow, a reflection, or a colour that fades across the letters — and the PDF export flattened it on the way out. That one IS repairable at the source: select the text, remove the effect (in Word: Font → Text Effects) or retype it as plain text in a solid colour, then export again.",
      ),
    );
    findings.push(
      fd("pdf.alt_text.text_like_images_not_alt")(
        'Either way, do not simply add a description. A description stands in for the words rather than bringing them back, so the wording still cannot be searched, selected, or resized. Worth knowing: no accessibility checker inside Word or InDesign can warn you about this, because the source file looks perfectly fine there — the words only stop being words when the PDF is produced, which makes the PDF the first place it can be caught. Decorative artwork is marked with the "Background/Artifact" option in Acrobat\'s reading-order tool.',
      ),
    );
  }

  // Formulas (v1.92.0 — Matterhorn 17). Counted in the coverage figure above;
  // listed here so a formula-bearing document sees exactly what is measured.
  if (formulaCount > 0) {
    findings.push(
      fd("pdf.alt_text.formulas_heading")`--- Mathematical Formulas (Matterhorn 17) ---`,
    );
    if (formulasMissingAlt === 0) {
      findings.push(
        fd("pdf.alt_text.formulas_all_have_alt", {
          count: formulaCount,
          total: formulaCount,
        })`  All ${formulaCount} formula(s) have a version in words a screen reader can read.`,
      );
    } else {
      findings.push(
        fd("pdf.alt_text.formulas_missing_alt", {
          count: formulasMissingAlt,
          total: formulaCount,
        })`  ${formulasMissingAlt} of ${formulaCount} formula(s) have no version in words — a formula's symbols rarely extract as speakable text, so a screen reader gets nothing usable from the expression itself. Counted against this category's coverage above.`,
      );
      findings.push(
        fd("pdf.alt_text.formulas_missing_alt_fix")(
          '  How to fix: In Adobe Acrobat, open the Tags panel → find each Formula tag → right-click → Properties → enter the spoken form in the Alternate Text field (e.g., "x equals negative b, plus or minus the square root of b squared minus 4 a c, all over 2 a").',
        ),
      );
    }
  }

  // A formula-bearing document whose raw image signals could not be
  // artifact-classified still deserves the manual-review pointer the
  // signals-only branch above would have shown.
  if (
    figures.length === 0 &&
    formulaCount > 0 &&
    untaggedContentImages === null &&
    untaggedImageSignals > 0
  ) {
    findings.push(
      fd("pdf.alt_text.image_signals_unclassified", {
        count: untaggedImageSignals,
      })`${untaggedImageSignals} picture(s) were also found that could not be sorted into content or decoration — check them in Acrobat's Tags panel; they are not counted in this category's coverage.`,
    );
  }

  if (untaggedInDenominator > 0) {
    findings.push(
      fd("pdf.alt_text.untagged_content_images", {
        count: untaggedInDenominator,
      })`${untaggedInDenominator} further picture(s) appear in the document but are not in its tags at all, so a screen reader never reaches them — worse than a picture with no description. They count against this category's coverage above.`,
    );
    findings.push(
      fd("pdf.alt_text.untagged_content_images_fix")(
        "How to fix: In Adobe Acrobat, open All tools → Prepare for accessibility → Fix reading order, select each such picture, then either click Figure and add a description (Alternate Text), or click Background/Artifact if it is only decoration.",
      ),
    );
  }
  findings.push(...inTextFindings());
  findings.push(...imageWhereFindings(qpdf, pdfjs, figures));

  // Check for suspicious / non-human-readable alt text (no score penalty)
  const suspicious: Array<{ index: number; alt: string; reason: string }> = [];
  for (let fi = 0; fi < figures.length; fi++) {
    const fig = figures[fi];
    if (fig.hasAlt && fig.altText) {
      const reason = detectSuspiciousAltText(fig.altText);
      if (reason) suspicious.push({ index: fi + 1, alt: fig.altText, reason });
    }
  }
  if (suspicious.length > 0) {
    findings.push(fd("pdf.alt_text.suspicious_alt_heading")`--- ⚠ Alt Text Quality Warning ---`);
    findings.push(
      fd("pdf.alt_text.suspicious_alt", {
        count: suspicious.length,
      })`  ${suspicious.length} image(s) have alt text that needs review (no score penalty):`,
    );
    for (const s of suspicious.slice(0, 15)) {
      const preview = s.alt.length > 60 ? s.alt.slice(0, 60) + "…" : s.alt;
      findings.push(
        fd("pdf.alt_text.suspicious_alt_item")`  Image ${s.index}: "${preview}" — ${s.reason}`,
      );
    }
    if (suspicious.length > 15) {
      findings.push(
        fd("pdf.alt_text.suspicious_alt_more", {
          count: suspicious.length - 15,
        })`  ... and ${suspicious.length - 15} more suspicious alt text value(s)`,
      );
    }
    findings.push(
      fd(
        "pdf.alt_text.suspicious_alt_review",
      )`  Review these images and replace auto-generated or encoded alt text with meaningful descriptions.`,
    );
  }

  return {
    id: "alt_text",
    label: "Alt Text on Images",
    weight: SCORING_WEIGHTS.alt_text,
    score,
    grade: getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation: altExplanation,
    helpLinks: altLinks,
  };
}

function scoreColorContrast(): CategoryResult {
  const contrastLinks: CategoryResult["helpLinks"] = [
    {
      label: "WCAG 1.4.3: Contrast (Minimum)",
      url: wcagUnderstandingUrl("contrast-minimum"),
    },
    {
      label: "Adobe: Check for accessibility (classic: Full Check)",
      url: "https://helpx.adobe.com/acrobat/using/create-verify-pdf-accessibility.html",
    },
  ];

  return {
    id: "color_contrast",
    label: "Color Contrast",
    weight: SCORING_WEIGHTS.color_contrast,
    score: null,
    grade: null,
    severity: null,
    notAssessed: true,
    findings: [
      fd("pdf.color_contrast.not_computed")(
        "This analyzer does not yet compute rendered text/background contrast inside PDF page content.",
      ),
      fd("pdf.color_contrast.not_applicable_until_implemented")(
        "Color contrast remains N/A in both Strict and Practical modes until PDF contrast analysis is implemented.",
      ),
      fd("pdf.color_contrast.shown_for_schema")(
        "The category is shown so the external practical scoring schema is explicit, but it does not affect the score today.",
      ),
    ],
    explanation:
      "Color contrast checks whether text stands out strongly enough from its background for low-vision users. Unlike web pages, PDFs often require rendered page analysis to determine foreground/background pairs accurately. This analyzer does not yet perform that rendered contrast audit.",
    helpLinks: contrastLinks,
  };
}

function scoreBookmarks(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  const bookmarkLinks: CategoryResult["helpLinks"] = [
    {
      label: "Adobe: Create Bookmarks",
      url: "https://helpx.adobe.com/acrobat/using/page-thumbnails-bookmarks-pdfs.html#create_a_bookmark",
    },
    {
      label: "Adobe: Auto-generate Bookmarks from Headings",
      url: "https://helpx.adobe.com/acrobat/using/page-thumbnails-bookmarks-pdfs.html",
    },
    {
      label: "WebAIM: PDF Navigation",
      url: "https://webaim.org/techniques/acrobat/other#bookmarks",
    },
  ];
  const bookmarkExplanation =
    "Bookmarks (also called outlines) create a clickable table of contents in the PDF sidebar. They let all users — including those using screen readers — jump directly to any section. For documents longer than a few pages, bookmarks are essential for navigation. In Adobe Acrobat, bookmarks can be generated automatically from heading tags.";

  if (pdfjs.pageCount < ANALYSIS.BOOKMARKS_PAGE_THRESHOLD) {
    return {
      id: "bookmarks",
      label: "Bookmarks / Navigation",
      weight: SCORING_WEIGHTS.bookmarks,
      score: null,
      grade: null,
      severity: null,
      findings: [
        fd("pdf.bookmarks.not_required_short_document", {
          count: pdfjs.pageCount,
        })`Document has ${pdfjs.pageCount} page(s) — bookmarks are not required for documents under ${ANALYSIS.BOOKMARKS_PAGE_THRESHOLD} pages`,
        fd("pdf.bookmarks.does_not_affect_score")("This category does not affect the score"),
      ],
      explanation: bookmarkExplanation,
      helpLinks: bookmarkLinks,
    };
  }

  const hasOutlines = qpdf.hasOutlines || pdfjs.hasOutlines;
  const outlineCount = Math.max(qpdf.outlineCount, pdfjs.outlineCount);

  if (hasOutlines && outlineCount > 0) {
    const findings = [
      fd("pdf.bookmarks.bookmarks_found", {
        count: outlineCount,
      })`${outlineCount} bookmark(s) found`,
    ];
    if (qpdf.outlineTitles?.length > 0) {
      findings.push(fd("pdf.bookmarks.outline_heading")("--- Bookmark Outline ---"));
      for (const title of qpdf.outlineTitles) {
        findings.push(fd("pdf.bookmarks.outline_item")`  ${title}`);
      }
    }
    return {
      id: "bookmarks",
      label: "Bookmarks / Navigation",
      weight: SCORING_WEIGHTS.bookmarks,
      score: 100,
      grade: "A",
      severity: "No issues found",
      findings,
      explanation: bookmarkExplanation,
      helpLinks: bookmarkLinks,
    };
  }

  if (hasOutlines && outlineCount === 0) {
    // NOT SCORED (2026-09-01): this was the one scored branch left inside a
    // category whose own copy says "counted never" — an entry-less /Outlines
    // dictionary (routine producer output) cost 60 points with no gate rule
    // attributing anything to bookmarks. Same legal footing as no outline at
    // all; reported loudly, counted never.
    return {
      id: "bookmarks",
      label: "Bookmarks / Navigation",
      weight: SCORING_WEIGHTS.bookmarks,
      score: 100,
      grade: "A",
      severity: "No issues found",
      findings: [
        fd(
          "pdf.bookmarks.outline_empty",
        )`Advisory — not scored: this document has ${pdfjs.pageCount} pages and an outline dictionary with no entries — readers see an empty Bookmarks panel and effectively no bookmarks. No WCAG 2.1 criterion requires bookmarks in a single document (2.4.5 Multiple Ways applies to sets of pages), so your grade is not affected — but Adobe Acrobat's own checker flags long documents without them.`,
        fd("pdf.bookmarks.outline_empty_fix")(
          "How to fix (optional): In Adobe Acrobat, go to the Bookmarks panel (the bookmark icon in the right-side panel; classic UI: View → Show/Hide → Navigation Panes → Bookmarks). You can create bookmarks manually or auto-generate them from headings (Options menu → New Bookmarks From Structure).",
        ),
      ],
      explanation: bookmarkExplanation,
      helpLinks: bookmarkLinks,
    };
  }

  return {
    id: "bookmarks",
    label: "Bookmarks / Navigation",
    weight: SCORING_WEIGHTS.bookmarks,
    // NOT SCORED (2026-08-29, the legal-only sweep — the user's ruling made
    // explicit): no WCAG 2.1 criterion requires bookmarks inside a single
    // document, so their absence may not move the grade. Reported loudly,
    // counted never.
    score: 100,
    grade: "A",
    severity: "No issues found",
    findings: [
      fd(
        "pdf.bookmarks.no_bookmarks",
      )`Advisory — not scored: this document has ${pdfjs.pageCount} pages and no bookmarks. No WCAG 2.1 criterion requires bookmarks in a single document (2.4.5 Multiple Ways applies to sets of pages), so your grade is not affected — but Adobe Acrobat's own checker flags long documents without them, and they remain the fastest way for every reader, screen-reader users included, to move around a long PDF.`,
      fd("pdf.bookmarks.no_bookmarks_fix")(
        "How to fix (optional): In Adobe Acrobat, go to the Bookmarks panel. Create bookmarks for each major section, or auto-generate them from heading tags (Options → New Bookmarks From Structure).",
      ),
    ],
    explanation: bookmarkExplanation,
    helpLinks: bookmarkLinks,
  };
}

/**
 * Where is a table with no header cells, or with rows of uneven width
 * (2026-12-03)? The list said "Table 3: 0 <TH> found" and "rows span [2, 3, 3,
 * …, 1]": the author had to count the document's tables to find Table 3, and
 * then count its rows. This names the page, the table's place among all the
 * document's tables in reading order, its size, and for uneven rows which
 * rows differ from the rest and on which page. No cell's words are quoted.
 */
function tableWhereFinding(
  t: TableAnalysis,
  i: number,
  totalTables: number,
  problem: "no-headers" | "uneven",
): string {
  const page = t.firstPage !== undefined ? `page ${t.firstPage}` : "page not recorded in the file";
  const which = totalTables > 1 ? `table ${i + 1} of ${totalTables}` : "the table";
  const columns = t.columnCounts.length > 0 ? Math.max(...t.columnCounts.slice(0, 5000)) : 0;
  const size =
    t.rowCount > 0 && columns > 0
      ? `, ${t.rowCount} row${t.rowCount === 1 ? "" : "s"} × ${columns} column${columns === 1 ? "" : "s"}`
      : "";
  const meta = {
    table: i + 1,
    tables: totalTables,
    problem,
    ...(t.firstPage !== undefined ? { page: t.firstPage } : {}),
    ...(t.rowCount > 0 ? { rows: t.rowCount } : {}),
    ...(columns > 0 ? { columns } : {}),
  };
  if (problem === "no-headers") {
    return fd("pdf.table_markup.where_table", {
      ...(t.firstPage !== undefined ? { pages: [t.firstPage] } : {}),
      table: meta,
    })`Where: ${page}, ${which}${size}. None of its cells is marked as a header: mark the cells of its first row as header cells (TH), or of its first column if its labels run down the side.`;
  }
  const odd = t.unevenRows ?? [];
  const rows = odd
    .map((r) => `row ${r.row} spans ${r.columns}${r.page !== undefined ? ` (page ${r.page})` : ""}`)
    .join("; ");
  const more = (t.unevenRowCount ?? odd.length) - odd.length;
  const pages = [...new Set(odd.map((r) => r.page).filter((p): p is number => p !== undefined))];
  return fd("pdf.table_markup.where_table", {
    ...(pages.length > 0 ? { pages: pages.slice(0, 50) } : {}),
    table: {
      ...meta,
      ...(t.usualColumns !== undefined ? { usualColumns: t.usualColumns } : {}),
      unevenRows: odd.map((r) => ({ ...r })),
      ...(more > 0 ? { unevenRowCount: t.unevenRowCount } : {}),
    },
  })`Where: ${page}, ${which}${size}. Most rows span ${t.usualColumns ?? "the same number of"} columns; ${rows || "some rows do not"}${more > 0 ? `; and ${more} more row(s)` : ""}. Add the missing cells, or correct the span of a cell that should cover more than one column or row.`;
}

/** How many tables of one kind are placed one by one (red/blue 2026-12-03:
 *  uncapped, a PDF of thousands of failing tables would push the report past
 *  its size limit). The rest are counted by page. */
const MAX_PLACED_TABLES = 25;

function tableWhereFindings(
  list: Array<{ t: TableAnalysis; i: number }>,
  totalTables: number,
  problem: "no-headers" | "uneven",
): string[] {
  const out = list
    .slice(0, MAX_PLACED_TABLES)
    .map(({ t, i }) => tableWhereFinding(t, i, totalTables, problem));
  const rest = new Map<string, number>();
  for (const { t } of list.slice(MAX_PLACED_TABLES)) {
    const key = t.firstPage !== undefined ? `page ${t.firstPage}` : "page not recorded";
    rest.set(key, (rest.get(key) ?? 0) + 1);
  }
  if (rest.size > 0) {
    const more = list.length - MAX_PLACED_TABLES;
    const places = [...rest].slice(0, 40).map(([k, n]) => `${k} (${n})`);
    out.push(
      fd("pdf.table_markup.where_more_tables", {
        count: more,
      })`And ${more} more table(s) ${problem === "no-headers" ? "with no header cells" : "with rows of uneven width"}: ${places.join("; ")}${rest.size > 40 ? "; and more pages" : ""}.`,
    );
  }
  return out;
}

/** How many cells are named one by one; the rest are counted per page. */
const MAX_LISTED_CELLS = 25;
const MAX_CELL_QUOTE = 60;
const MAX_CAPTION_QUOTE = 80;

/**
 * One line for each header cell that has no Scope: which table, page, row and
 * column, its words, and the value its position settles (tableCells.ts). In
 * the order a reader meets them.
 */
function unscopedCellFindings(
  tables: Array<{ t: TableAnalysis; i: number }>,
  totalTables: number,
  words: Record<string, string> | undefined,
): string[] {
  const textOf = (ids: string[] | undefined, max: number): string =>
    quotable(
      (ids ?? []).map((id) => (words && Object.hasOwn(words, id) ? words[id] : "")).join(" "),
      max,
    );
  const out: string[] = [];
  const rest = new Map<string, number>();
  // Header cells counted as missing Scope but not placed: outside any row, or
  // past a limit. Said, so that the numbers always add up.
  const unplaced = tables.reduce(
    (n, { t }) => n + Math.max(0, t.scopeMissingCount - (t.unscopedCells?.length ?? 0)),
    0,
  );
  for (const { t, i } of tables) {
    const caption = textOf(t.captionIds, MAX_CAPTION_QUOTE);
    const table =
      (totalTables > 1 ? `table ${i + 1} of ${totalTables}` : "the table") +
      (caption ? ` (\u201c${caption}\u201d)` : "");
    for (const cell of t.unscopedCells ?? []) {
      const page = cell.page !== undefined ? `page ${cell.page}` : "page not recorded in the file";
      if (out.length >= MAX_LISTED_CELLS) {
        const key = `${totalTables > 1 ? `table ${i + 1}, ` : ""}${page}`;
        rest.set(key, (rest.get(key) ?? 0) + 1);
        continue;
      }
      const row =
        cell.rowOnPage !== undefined
          ? `row ${cell.rowOnPage} on that page (row ${cell.row} of the table)`
          : `row ${cell.row}`;
      const text = textOf(cell.ids, MAX_CELL_QUOTE);
      out.push(
        fd("pdf.table_markup.scope_missing_cell", {
          ...(cell.page !== undefined ? { pages: [cell.page] } : {}),
          cell: {
            table: i + 1,
            tables: totalTables,
            row: cell.row,
            column: cell.column,
            rows: t.rowCount,
            columns: Math.max(...t.columnCounts.slice(0, 5000), cell.column),
            ...(caption ? { caption } : {}),
            ...(cell.page !== undefined ? { page: cell.page } : {}),
            ...(cell.rowOnPage !== undefined ? { rowOnPage: cell.rowOnPage } : {}),
            ...(text ? { text } : {}),
            ...(cell.scope ? { scope: cell.scope } : {}),
          },
        })`Where: ${page}, ${table}, ${row}, column ${cell.column}${text ? `: \u201c${text}\u201d` : " (no text could be read)"}. ${
          cell.scope
            ? `Set its Scope to ${cell.scope}.`
            : "Set its Scope to Column if it labels what is beneath it, Row if it labels what is across from it, or Both."
        }`,
      );
    }
  }
  if (rest.size > 0) {
    const more = [...rest.values()].reduce((a, b) => a + b, 0);
    const places = [...rest].slice(0, 40).map(([k, n]) => `${k} (${n})`);
    out.push(
      fd("pdf.table_markup.scope_missing_more_cells", {
        count: more,
      })`And ${more} more header cell(s) without Scope: ${places.join("; ")}${rest.size > 40 ? "; and more pages" : ""}.`,
    );
  }
  if (unplaced > 0) {
    out.push(
      fd("pdf.table_markup.scope_missing_unplaced_cells", {
        count: unplaced,
      })`And ${unplaced} header cell(s) without Scope whose place in the table could not be read from the file. In Acrobat's Table Editor, look for header cells with no Scope.`,
    );
  }
  return out;
}

function scoreTableMarkup(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  const tableLinks: CategoryResult["helpLinks"] = [
    {
      label: "Adobe: Make Tables Accessible",
      url: "https://helpx.adobe.com/acrobat/using/editing-document-structure-content-tags.html",
    },
    {
      label: "WCAG 1.3.1: Info and Relationships",
      url: wcagUnderstandingUrl("info-and-relationships"),
    },
    {
      label: "WebAIM: Table Accessibility in PDFs",
      url: "https://webaim.org/techniques/acrobat/reviewing#repairs",
    },
    {
      label: "PAC 2024: Table Structure",
      url: "https://pac.pdf-accessibility.org/",
    },
  ];
  const tableExplanation =
    "Table markup tells screen readers how to navigate data tables. What is scored is what WCAG 1.3.1 requires: header cells (TH tags), row structure (TR tags), a regular grid, and — for tables whose headers run along more than one edge or contain spanned cells — a Scope or Headers association, without which the header-to-data relationship cannot be determined. Missing Scope on a plain one-header-row table, nested tables, and captions are reported as best practices and never counted in the score.";

  if (qpdf.tables.length === 0) {
    return {
      id: "table_markup",
      label: "Table Markup",
      weight: SCORING_WEIGHTS.table_markup,
      score: null,
      grade: null,
      severity: null,
      findings: [
        fd("pdf.table_markup.no_tables")(
          "No tables detected in this document — this category does not affect the score",
        ),
      ],
      explanation: tableExplanation,
      helpLinks: tableLinks,
    };
  }

  // A construct whose first row spans a single column is a layout scaffold,
  // not a data table. The conformance gate already skips these for the 1.3.1
  // no-headers failure ((t.columnCounts[0] ?? 2) >= 2 — the SAME expression,
  // so score and gate can never disagree), and the DOCX/XLSX scorers skip
  // them explicitly. Docking the score for missing <TH> on them contradicted
  // all three: controls/2022_DVFR_Annual_Report carried 26 single-column
  // tables and scored 75 for header markup on constructs this tool itself
  // classifies as layout. One-column tables still appear in the overview,
  // marked, so nothing is silently hidden.
  // Single-ROW constructs join single-column ones as layout scaffolds
  // (2026-08-29): both conformance gates have always excluded sub-2×2 tables
  // from failure assertions ("overwhelmingly layout constructs"), and the
  // score now follows the same rule the gates do — a one-row [TD TD TD]
  // strip is page furniture, not a data table owed a header.
  // A header-less table that DRAWS NOTHING joins them (2026-10-06, user
  // decision): no ruled line and no cell fill anywhere in its area — the PDF
  // form of the bare grid Word has never scored. isPdfDataTable is the one
  // predicate this scorer and the gate's rules 7 and 7c share.
  const isDataTable = (t: TableAnalysis): boolean => isPdfDataTable(t, pdfjs.tableRegions);
  const isBareGrid = (t: TableAnalysis): boolean =>
    (t.columnCounts[0] ?? 2) >= 2 && t.rowCount >= 2 && pdfTableDrawsNothing(t, pdfjs.tableRegions);
  const scored = qpdf.tables.map((t, i) => ({ t, i })).filter(({ t }) => isDataTable(t));
  const dataTables = scored.map(({ t }) => t);
  const bareGridCount = qpdf.tables.filter(isBareGrid).length;
  const layoutCount = qpdf.tables.length - dataTables.length - bareGridCount;

  const totalTables = qpdf.tables.length;
  const findings: string[] = [];

  // Per-table structural summary — ALL tables, layout ones marked.
  findings.push(fd("pdf.table_markup.overview_heading")`--- Table Structure Overview ---`);
  for (let ti = 0; ti < totalTables; ti++) {
    const t = qpdf.tables[ti];
    const label = totalTables > 1 ? `Table ${ti + 1}` : "Table";
    const cols = t.columnCounts.length > 0 ? `${t.columnCounts[0]} cols` : "no col data";
    const parts: string[] = [
      `${t.rowCount} rows × ${cols}`,
      `${t.headerCount} <TH>, ${t.dataCellCount} <TD>`,
    ];
    if (t.hasScope) parts.push("scope: present");
    else if (t.headerCount > 0 && t.simpleHeaderLayout)
      parts.push(`scope: absent (not required — single-axis headers)`);
    else if (t.headerCount > 0) parts.push(`scope: missing on ${t.scopeMissingCount} header(s)`);
    if (t.hasCaption) parts.push("caption: yes");
    if (t.hasNestedTable) parts.push("NESTED TABLE");
    if (t.hasConsistentColumns === false) {
      const unique = [...new Set(t.columnCounts)];
      parts.push(`inconsistent cols: [${unique.join(", ")}]`);
    }
    if (t.hasHeaderAssociation) parts.push("/Headers assoc: yes");
    if (isBareGrid(t)) parts.push("no header cells and nothing drawn — layout, not scored");
    else if (!isDataTable(t)) parts.push("single-column — layout, not scored");
    findings.push(fd("pdf.table_markup.overview_item")`  ${label}: ${parts.join(" | ")}`);
  }

  const bareGridAdvisory =
    bareGridCount > 0
      ? fd("pdf.table_markup.bare_grid_layout", {
          count: bareGridCount,
        })`Advisory — not scored: ${bareGridCount} table(s) have no header cells and nothing drawn — no ruled line and no cell fill anywhere in their area — usually a grid used only to line things up, so header cells are not demanded and your grade is not affected. If any of these really presents data, its missing header row IS a WCAG 1.3.1 failure: tag its header cells <TH>.`
      : null;

  if (dataTables.length === 0) {
    if (layoutCount > 0) {
      findings.push(
        fd("pdf.table_markup.only_layout_tables", {
          count: layoutCount,
        })`${layoutCount} single-column table(s) detected — treated as layout structures rather than data tables, so header markup is not required and this category does not affect the score.`,
      );
    }
    if (bareGridAdvisory) findings.push(bareGridAdvisory);
    findings.push(
      fd("pdf.table_markup.layout_tables_review")(
        "If any of these actually presents data relationships, restructure it as a real table with <TH> header cells; if it only positions content, consider whether it needs to be a <Table> at all.",
      ),
    );
    return {
      id: "table_markup",
      label: "Table Markup",
      weight: SCORING_WEIGHTS.table_markup,
      score: null,
      grade: null,
      severity: null,
      findings,
      explanation: tableExplanation,
      helpLinks: tableLinks,
    };
  }

  if (layoutCount > 0) {
    findings.push(
      fd("pdf.table_markup.layout_tables_excluded", {
        count: layoutCount,
        total: totalTables,
      })`${layoutCount} single-column table(s) are treated as layout structures and excluded from the checks below; the ${dataTables.length} multi-column data table(s) are scored.`,
    );
  }
  if (bareGridAdvisory) findings.push(bareGridAdvisory);
  // Headers that label nothing (2026-10-06, user decision: reported, never
  // scored): header cells (<TH>) with no text and no /Alt on the page.
  const emptyHeaderTables = dataTables.filter((t) => {
    if (!t.hasHeaders || !t.contentIds?.length) return false;
    const ids = new Set(t.contentIds);
    return (pdfjs.tableRegions ?? []).some(
      (r) => r.emptyHeaders === true && r.ids.some((id) => ids.has(id)),
    );
  }).length;
  if (emptyHeaderTables > 0) {
    findings.push(
      fd("pdf.table_markup.empty_header_cells", {
        count: emptyHeaderTables,
      })`Advisory — not scored: ${emptyHeaderTables} table(s) have header cells (<TH>) with no text — the header structure is there, so this is not counted against your grade, but screen readers announce nothing for them. Give each header cell its label.`,
    );
  }

  const n = dataTables.length;
  let score = 0;

  // The points that depend on header cells: presence, association, and the
  // relationship credit in 7. Shared out below when only some tables have them.
  let headerPoints = 0;

  // 1. Header presence (40 points) — most critical for screen reader navigation
  // "Has header cells" means header cells where a header is (2026-12-04 —
  // hasHeaderStructure): a table whose only <TH> is a lone cell at the end,
  // or a totals row, is a table without headers, and is listed as one below
  // with its own line saying where its header cells are.
  const withHeaders = dataTables.filter(hasHeaderStructure).length;
  const misplaced = scored.filter(({ t }) => t.hasHeaders && t.headersMisplaced === true);
  const misplacedItem = (t: TableAnalysis, i: number): string =>
    fd("pdf.table_markup.headers_misplaced_item", {
      count: t.headerCount,
    })`  Table ${i + 1}: ${t.headerCount} <TH> cell(s), but none in the first row and none at the start of a row of data — ${t.dataCellCount} <TD> cells have no header`;
  if (withHeaders === n) {
    headerPoints += 40;
    const totalTH = dataTables.reduce((sum, t) => sum + t.headerCount, 0);
    findings.push(
      fd("pdf.table_markup.all_have_headers", {
        count: n,
        total: n,
      })`All ${n} table(s) have header cells (TH) — ${totalTH} header cell(s) total`,
    );
  } else if (withHeaders > 0) {
    headerPoints += 40;
    findings.push(
      fd("pdf.table_markup.some_missing_headers", {
        count: n - withHeaders,
        total: n,
      })`${withHeaders} of ${n} table(s) have header cells — ${n - withHeaders} table(s) are missing <TH> tags`,
    );
    for (const { t, i } of scored) {
      if (t.hasHeaders && t.headersMisplaced === true) {
        findings.push(misplacedItem(t, i));
      } else if (!t.hasHeaders) {
        findings.push(
          fd(
            "pdf.table_markup.missing_headers_item",
          )`  Table ${i + 1}: 0 <TH> found — all ${t.dataCellCount} cells are <TD>`,
        );
      }
    }
    findings.push(
      ...tableWhereFindings(
        scored.filter(({ t }) => !hasHeaderStructure(t)),
        qpdf.tables.length,
        "no-headers",
      ),
    );
    findings.push(
      fd("pdf.table_markup.some_missing_headers_fix")(
        "Fix: In Adobe Acrobat, open the Tags panel → expand each <Table> → find header rows → change <TD> to <TH>",
      ),
    );
  } else {
    findings.push(
      fd("pdf.table_markup.no_headers", {
        count: n,
        total: n,
      })`${n} table(s) found but none have header cells — screen readers cannot identify column or row headers`,
    );
    for (const { t, i } of scored) {
      findings.push(
        t.hasHeaders
          ? misplacedItem(t, i)
          : fd(
              "pdf.table_markup.no_headers_item",
            )`  Table ${i + 1}: ${t.dataCellCount} <TD> cells, 0 <TH> cells`,
      );
    }
    findings.push(...tableWhereFindings(scored, qpdf.tables.length, "no-headers"));
    findings.push(
      fd("pdf.table_markup.no_headers_fix")(
        "Fix: In Adobe Acrobat, open the Tags panel → expand each <Table> → find the header row → change the cell tags from <TD> to <TH>",
      ),
    );
  }

  if (misplaced.length > 0) {
    findings.push(
      fd("pdf.table_markup.headers_misplaced", {
        count: misplaced.length,
        total: n,
      })`${misplaced.length} of these table(s) ${misplaced.length === 1 ? "has" : "have"} cells tagged as headers (<TH>), but not where a header is: none in the first row, and none at the start of a row of data. A header cell in the middle or at the end of a table — a single cell, or a totals row — labels no column and no row, so a screen reader still cannot say which heading a data cell belongs to (WCAG 1.3.1). ${misplaced.length === 1 ? "It is" : "They are"} counted here as ${misplaced.length === 1 ? "a table" : "tables"} without header cells.`,
    );
    findings.push(
      fd("pdf.table_markup.headers_misplaced_fix")(
        "Fix: In Adobe Acrobat, open the Tags panel → expand the <Table> → in the row that holds the column headings (usually the first <TR>) change each cell from <TD> to <TH>; if the table has labels down its left side, change the first cell of each row to <TH> as well. Then change the cells that are not headings — a total, or an ordinary value — back from <TH> to <TD>.",
      ),
    );
  }

  // 2. Row structure (20 points) — second most important structural requirement
  const withRows = dataTables.filter((t) => t.hasRowStructure).length;
  if (withRows === n) {
    score += 20;
    const totalRows = dataTables.reduce((sum, t) => sum + t.rowCount, 0);
    findings.push(
      fd("pdf.table_markup.all_have_rows", {
        count: n,
        total: n,
      })`All ${n} table(s) have proper row structure — ${totalRows} <TR> row(s) total`,
    );
  } else if (withRows > 0) {
    score += 10;
    for (const { t, i } of scored) {
      if (!t.hasRowStructure) {
        findings.push(
          fd(
            "pdf.table_markup.missing_rows_item",
          )`  Table ${i + 1}: missing <TR> row structure — cells are directly under <Table>`,
        );
      }
    }
  } else {
    findings.push(
      fd("pdf.table_markup.no_row_structure")(
        "No tables have <TR> row structure — cells are not grouped into rows, which breaks screen reader table navigation",
      ),
    );
    findings.push(
      fd("pdf.table_markup.no_row_structure_fix")(
        "Fix: In Adobe Acrobat, restructure each table so cells are wrapped in <TR> (Table Row) tags",
      ),
    );
  }

  // 3. Header association (10 points): /Scope, OR the explicit /Headers
  //    attribute — the two spec-legal ways to associate data cells with
  //    headers. A table using /Headers (the more robust method for complex
  //    tables) has COMPLETE association; missing Scope there is redundant
  //    and advisory only, matching how the conformance gate (and PAC)
  //    already treat Scope-or-Headers as equivalent.
  // A Scope that says the opposite of where the header is (2026-12-04 —
  // TableAnalysis.scopeWrongDirection) is not an association: it tells a
  // screen reader the wrong thing, and an explicit Scope overrides what the
  // table's shape would otherwise make plain.
  const associated = (t: TableAnalysis): boolean =>
    t.scopeWrongDirection !== true && (t.hasScope || t.hasHeaderAssociation);
  // THE WCAG / PDF/UA LINE (2026-08-29, drawn where the standards draw it).
  //
  // WCAG 1.3.1 asks that the header-to-data relationship be *programmatically
  // determinable*. In a plain grid whose headers sit on ONE axis with nothing
  // spanned, a marked <TH> row already makes it determinable — /Scope adds
  // nothing a screen reader needs, and its absence is a PDF/UA readiness item,
  // not a legal failure. When headers run along BOTH axes, or cells span, the
  // association genuinely is NOT determinable without /Scope or /Headers, and
  // that IS a 1.3.1 failure.
  //
  // So a simple table counts as associated for SCORING, and its missing Scope
  // is reported as an unscored PDF/UA item. This is what lets an agency say
  // truthfully "this file meets WCAG and IITAA" while the report still asks
  // for Scope — the grade now reflects only the law, and the PDF/UA work is
  // shown beside it rather than folded into the number.
  const scoredAsAssociated = (t: TableAnalysis): boolean =>
    associated(t) || (t.simpleHeaderLayout && t.scopeWrongDirection !== true);
  const withAssociation = dataTables.filter(
    (t) => hasHeaderStructure(t) && scoredAsAssociated(t),
  ).length;
  const tablesWithHeaders = dataTables.filter(hasHeaderStructure);
  const wrongDirection = scored.filter(
    ({ t }) => hasHeaderStructure(t) && t.scopeWrongDirection === true,
  );
  // Simple tables that would have been penalised under the old rule — reported,
  // never scored.
  const pdfUaOnlyScope = tablesWithHeaders.filter(
    (t) => !associated(t) && t.simpleHeaderLayout && t.scopeMissingCount > 0,
  );
  if (tablesWithHeaders.length === 0) {
    findings.push(
      fd("pdf.table_markup.scope_not_applicable")(
        "Scope attributes: N/A (no header cells to check)",
      ),
    );
  } else if (withAssociation === tablesWithHeaders.length) {
    headerPoints += 10;
    const scopeOnly = tablesWithHeaders.every((t) => t.hasScope);
    findings.push(
      scopeOnly
        ? fd("pdf.table_markup.all_scope_present")(
            "All <TH> cells have Scope attributes (/Column, /Row, or /Both)",
          )
        : fd("pdf.table_markup.all_associated")(
            "All tables associate data cells with headers (via /Scope or the explicit /Headers attribute)",
          ),
    );
    if (pdfUaOnlyScope.length > 0) {
      const cells = pdfUaOnlyScope.reduce((n, t) => n + t.scopeMissingCount, 0);
      findings.push(
        fd("pdf.table_markup.scope_missing_simple_tables", {
          count: cells,
        })`PDF/UA only — not scored: ${cells} header cell(s) across ${pdfUaOnlyScope.length} table(s) have no /Scope. Each of those tables has its headers along a single edge with nothing spanned, so the header-to-data relationship is already determinable and WCAG 1.3.1 is satisfied — your grade is not affected. PDF/UA (ISO 14289) asks for /Scope regardless, so setting it is worth doing if you are aiming at PDF/UA conformance as well as the law.`,
      );
      findings.push(
        fd("pdf.table_markup.scope_missing_simple_tables_fix")(
          'How to fix (optional): In Adobe Acrobat, All tools → Prepare for accessibility → Fix reading order → select the table → Table Editor → right-click the header cells → Table Cell Properties → set Scope ("Column" for headers along the top, "Row" for headers down the side). From Word, Acrobat\'s PDFMaker add-in (Acrobat tab → Create PDF) writes Scope on marked header cells; Word\'s built-in Save as PDF does not.',
        ),
      );
    }
    const headersOnly = tablesWithHeaders.filter((t) => !t.hasScope && t.hasHeaderAssociation);
    if (headersOnly.length > 0) {
      findings.push(
        fd("pdf.table_markup.headers_attribute_without_scope", {
          count: headersOnly.length,
        })`Advisory — not scored: ${headersOnly.length} table(s) rely on /Headers associations without /Scope on the <TH> cells. That is complete and spec-correct; adding Scope as well is belt-and-braces for viewers with partial /Headers support.`,
      );
    }
  } else {
    const totalMissing = dataTables.reduce(
      (sum, t) => (scoredAsAssociated(t) ? sum : sum + t.scopeMissingCount),
      0,
    );
    if (withAssociation > 0) headerPoints += 5;
    for (const { t, i } of wrongDirection) {
      findings.push(
        fd("pdf.table_markup.scope_wrong_direction", {
          count: t.headerCount,
        })`Table ${i + 1}: its ${t.headerCount} header cells all sit along one edge of the table, and every one is marked with the Scope of the other edge — headings across the top marked Scope "Row", or labels down the side marked Scope "Column". A screen reader follows the Scope it is given, so it announces each heading for the wrong cells and no column (or row) has a heading at all (WCAG 1.3.1).`,
      );
    }
    if (wrongDirection.length > 0) {
      findings.push(
        fd("pdf.table_markup.scope_wrong_direction_fix")(
          'Fix: In Adobe Acrobat, All tools → Prepare for accessibility → Fix reading order → select the table → Table Editor → select the header cells → right-click → Table Cell Properties → set Scope to "Column" for headings across the top of the table, or "Row" for labels down its left side.',
        ),
      );
    }
    if (totalMissing > 0)
      findings.push(
        fd("pdf.table_markup.scope_missing_complex_tables", {
          count: totalMissing,
        })`${totalMissing} <TH> cell(s) missing Scope attribute (with no /Headers association either) — and these tables need it: their headers run along more than one edge or contain spanned cells, so which header belongs to which cell cannot be worked out from the table's shape alone. That makes the relationship not programmatically determinable, which is a WCAG 1.3.1 failure, not only a PDF/UA one.`,
      );
    findings.push(
      ...unscopedCellFindings(
        scored.filter(({ t }) => !scoredAsAssociated(t)),
        totalTables,
        pdfjs.tableCellText,
      ),
    );
    for (const { t, i } of scored) {
      if (t.headerCount > 0 && t.scopeMissingCount > 0 && !scoredAsAssociated(t)) {
        findings.push(
          fd("pdf.table_markup.scope_missing_item", {
            count: t.scopeMissingCount,
            total: t.headerCount,
          })`  Table ${i + 1}: ${t.scopeMissingCount} of ${t.headerCount} <TH> missing /Scope`,
        );
      }
    }
    findings.push(
      fd("pdf.table_markup.scope_which_value_fix")(
        'Fix: which value to set is decided by where the header sits, not by preference. A header at the TOP of a column, labelling everything beneath it, is Scope = "Column". A header at the START of a row, labelling everything across it, is Scope = "Row". A table can need both kinds: in a grid with labels along the top AND down the left side, the top row is Column and the left-hand cells are Row. For the corner cell where the two meet — the one that labels its row and its column at once — the standard provides a third value, Scope = "Both"; an empty corner can simply stay a data cell.',
      ),
    );
    findings.push(
      fd("pdf.table_markup.scope_how_to_set")(
        'How to set it in Adobe Acrobat: All tools → Prepare for accessibility → Fix reading order (classic UI: Tools → Accessibility → Reading Order) → select the table → Table Editor → right-click the header cell(s) → Table Cell Properties → set Scope. Re-exporting from Word will not add it on its own: Word\'s built-in Save as PDF writes header cells with no Scope at all. Mark the headers in Word (Table Design → "Header Row", plus "First Column" if the left-hand cells are labels too), then either set Scope in Acrobat as above, or export with Acrobat\'s PDFMaker add-in for Word (Acrobat tab → Create PDF), which writes Scope on marked header cells — and check the result.',
      ),
    );
    // The standards distinction (user request, 2026-08-27). Authors are told
    // by one expert that a file is "100% compliant" and by this report that
    // something is missing, and both can be true — they are measuring
    // against different rulebooks. Saying so is more useful than letting the
    // reader assume one of the two is simply wrong.
    findings.push(
      fd("pdf.table_markup.scope_which_rule")(
        'Which rule does this break? Both, for these tables. PDF/UA — the PDF-specific standard — treats any header cell without Scope as a defect. WCAG asks only that the header-to-data relationship be determinable by software — but in a table with headers on more than one edge, or with spanned cells, it genuinely is not determinable without Scope or Headers. That is why these particular tables are scored: this is a WCAG 1.3.1 failure and not merely a PDF/UA readiness item. (Where a table\'s headers sit along a single edge with nothing spanned, this report says so and does NOT affect your grade — see any "PDF/UA only" note above.)',
      ),
    );
  }

  // 4. Nested tables (10 points, awarded UNCONDITIONALLY since the
  //    2026-08-29 audit). No WCAG 2.2 success criterion prohibits a nested
  //    table: one that is properly tagged has determinable relationships and
  //    satisfies 1.3.1. Nesting is harder to NAVIGATE, which is real and worth
  //    saying — but "harder to navigate" is not "not programmatically
  //    determinable", and the grade measures the law. Reported, not scored.
  score += 10;
  const withNesting = dataTables.filter((t) => t.hasNestedTable).length;
  if (withNesting === 0) {
    findings.push(fd("pdf.table_markup.no_nested_tables")("No nested tables detected"));
  } else {
    for (const { t, i } of scored) {
      if (t.hasNestedTable) {
        findings.push(
          fd(
            "pdf.table_markup.nested_item",
          )`  Table ${i + 1}: contains nested <Table> — extremely difficult for screen readers to navigate`,
        );
      }
    }
    findings.push(
      fd("pdf.table_markup.nested_tables")(
        "PDF/UA only — not scored: a nested table is not a WCAG failure — properly tagged, its relationships are still determinable — so this does not affect your grade. It is, however, genuinely hard to navigate by keyboard and by screen reader.",
      ),
    );
    findings.push(
      fd("pdf.table_markup.nested_tables_fix")(
        "How to fix (optional): Restructure nested tables into a single flat table, or split into separate independent tables",
      ),
    );
  }

  // 5. Caption (5 points) — a best-practice enhancement, NOT a WCAG 2.1/2.2
  // requirement (no success criterion mandates a table caption). Its absence
  // must not cap an otherwise-conformant table below 100, so the points are
  // awarded unconditionally; a missing caption is surfaced as an optional
  // recommendation only.
  score += 5;
  const withCaption = dataTables.filter((t) => t.hasCaption).length;
  if (withCaption === n) {
    findings.push(
      fd("pdf.table_markup.all_have_captions", {
        count: n,
        total: n,
      })`All ${n} table(s) have <Caption> elements`,
    );
  } else if (withCaption > 0) {
    findings.push(
      fd("pdf.table_markup.some_captions", {
        count: withCaption,
        total: n,
      })`${withCaption} of ${n} table(s) have a <Caption>; ${n - withCaption} do not. A caption is optional (not required by WCAG 2.1/2.2), but it helps screen readers announce a table's purpose.`,
    );
  } else {
    findings.push(
      fd("pdf.table_markup.no_captions")(
        "No tables have a <Caption> element. A caption is optional (not required by WCAG 2.1/2.2), but adding one as the first child of each <Table> helps screen readers announce the table's purpose.",
      ),
    );
  }

  // 6. Consistent columns (10 points)
  const withConsistent = dataTables.filter((t) => t.hasConsistentColumns === true).length;
  const checkable = dataTables.filter((t) => t.hasConsistentColumns !== null).length;
  if (checkable === 0) {
    findings.push(
      fd("pdf.table_markup.columns_not_checkable")(
        "Column consistency: could not be checked (no row structure)",
      ),
    );
  } else if (withConsistent === checkable) {
    score += 10;
    findings.push(
      fd("pdf.table_markup.columns_consistent")(
        "All tables have consistent column counts across rows",
      ),
    );
  } else {
    for (const { t, i } of scored) {
      if (t.hasConsistentColumns === false) {
        const unique = [...new Set(t.columnCounts)];
        findings.push(
          fd(
            "pdf.table_markup.columns_inconsistent_item",
          )`  Table ${i + 1}: inconsistent column counts — rows span [${t.columnCounts.join(", ")}] grid columns (expected uniform ${unique[0]}; ColSpan/RowSpan are already accounted for)`,
        );
      }
    }
    findings.push(
      ...tableWhereFindings(
        scored.filter(({ t }) => t.hasConsistentColumns === false),
        qpdf.tables.length,
        "uneven",
      ),
    );
    findings.push(
      fd("pdf.table_markup.columns_inconsistent_fix")(
        "Fix: Ensure every row covers the same number of grid columns — add the missing cells, or set correct /ColSpan//RowSpan attributes on spanning cells.",
      ),
    );
  }

  // 7. Header association (5 points) — header cells must be programmatically
  // associated with their data cells. WCAG 2.1/2.2 SC 1.3.1 Info and
  // Relationships (Level A — unchanged between the two versions) accepts
  // either technique:
  // /Scope is the recommended approach for simple tables, while the explicit
  // /Headers attribute is intended for complex tables. Crediting only /Headers
  // would wrongly dock a fully-conformant scope-based simple table 5 points.
  const withExplicitHeaders = dataTables.filter((t) => t.hasHeaderAssociation).length;
  // A third technique counts here too, and it is the one the standards leave
  // implicit: a plain single-axis grid associates its headers BY SHAPE. There
  // is only one direction a marked header row can refer to, so the
  // relationship is programmatically determinable without /Scope or /Headers —
  // which is precisely what SC 1.3.1 asks for. (PDF/UA still wants /Scope; that
  // is reported above as an unscored PDF/UA item.)
  // Scope and shape associate headers only where there is header structure,
  // and only when the Scope does not point the wrong way (2026-12-04).
  const withAssoc = dataTables.filter(
    (t) =>
      t.scopeWrongDirection !== true &&
      (t.hasHeaderAssociation || (hasHeaderStructure(t) && (t.hasScope || t.simpleHeaderLayout))),
  ).length;
  if (withAssoc > 0) {
    headerPoints += 5;
    if (withExplicitHeaders > 0) {
      findings.push(
        fd("pdf.table_markup.association_headers_attribute", {
          count: withExplicitHeaders,
        })`${withExplicitHeaders} table(s) use explicit header-cell associations (/Headers attribute)`,
      );
    } else if (dataTables.some((t) => hasHeaderStructure(t) && t.hasScope)) {
      findings.push(
        withAssoc === dataTables.length
          ? fd("pdf.table_markup.association_scope")(
              "Header cells are programmatically associated with data cells via /Scope",
            )
          : // Said of every table, beside a finding that one has a header
            // without Scope, this read as a contradiction (2026-12-01).
            fd("pdf.table_markup.association_scope", {
              count: withAssoc,
              total: dataTables.length,
            })`${withAssoc} of ${dataTables.length} table(s) associate every header cell with its data cells via /Scope`,
      );
    } else {
      findings.push(
        fd("pdf.table_markup.association_by_shape")(
          "Header cells are programmatically associated with data cells by the table's shape: the headers run along a single edge with nothing spanned, so there is only one relationship they can express.",
        ),
      );
    }
  }

  // EACH TABLE COUNTS (2026-12-21, owner decision). One table with headers
  // among ten used to earn half the header points and all of the association
  // points: 80, Minor, the same as nine good tables and one bad. The header
  // points are now worth the share of data tables that have header cells —
  // Word's and PowerPoint's average over tables, reached through this rubric.
  // All or none is unchanged (100 and UNHEADERED_DATA_TABLE_SCORE).
  score +=
    withHeaders > 0 && withHeaders < n
      ? Math.floor((headerPoints * withHeaders) / n)
      : headerPoints;

  if (withHeaders === 0 && withRows === n) {
    findings.push(
      fd("pdf.table_markup.rows_without_headers_note")(
        "The table has usable row structure, but row structure alone does not create programmatic header relationships.",
      ),
    );
  }

  return {
    id: "table_markup",
    label: "Table Markup",
    weight: SCORING_WEIGHTS.table_markup,
    score,
    grade: getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation: tableExplanation,
    helpLinks: tableLinks,
  };
}

// WCAG 2.4.4 (Link Purpose) — visible link text that does not describe the
// destination. Covers raw URLs *and* the canonical vague phrases ("click
// here", "read more", …). 2.4.4 is judged "in context", so the surrounding
// sentence can sometimes rescue a weak link — these are flagged for review,
// not asserted as definite failures.
// Classify visible link text for WCAG 2.4.4 (Link Purpose).
//   - "rawUrl"      — the visible text is the URL itself. The destination is
//                     determinable, so 2.4.4 is met (and PAC does not flag it).
//                     Surfaced as a best-practice advisory, NOT penalized.
//   - "unnamed"     — NO link text at all. A link with no accessible name
//                     fails WCAG 4.1.2 (Level A) outright — no context can
//                     supply a name that is absent. Penalized (2026-08-31).
//   - "vague"       — a vague phrase ("click here") or 1–2 chars. The text
//                     exists but is weak; 2.4.4 lets the surrounding sentence
//                     supply the purpose, so this is reported, never scored.
//   - "descriptive" — self-describing text.
// The classifier itself lives in scoring/common.ts (imported at the top of
// this file) so docx/pptx/xlsx apply the identical doctrine.

// "(page N)" after a link's text, when the analysis recorded the page.
function linkPageSuffix(link: { page?: number }): string {
  return typeof link.page === "number" ? ` (page ${link.page})` : "";
}

function scoreLinkQuality(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  const linkLinks: CategoryResult["helpLinks"] = [
    {
      label: "Adobe: Create and Edit Links",
      url: "https://helpx.adobe.com/acrobat/using/accessibility-features-pdfs.html",
    },
    {
      label: "WCAG 2.4.4: Link Purpose (In Context)",
      url: wcagUnderstandingUrl("link-purpose-in-context"),
    },
    {
      label: "WebAIM: Links and Hypertext",
      url: "https://webaim.org/techniques/hypertext/",
    },
  ];
  const linkExplanation =
    'Screen reader users often navigate by tabbing through links or pulling up a list of all links on the page. If a link says "https://www.example.com/reports/2024/q3/data.pdf", that\'s not useful. A descriptive label like "Q3 2024 Data Report" tells the user where the link goes without needing to see the URL.';

  if (pdfjs.links.length === 0) {
    return {
      id: "link_quality",
      label: "Link & URL Quality",
      weight: SCORING_WEIGHTS.link_quality,
      score: null,
      grade: null,
      severity: null,
      findings: [
        fd("pdf.link_quality.no_links")(
          "No links found in this document — this category does not affect the score",
        ),
      ],
      explanation: linkExplanation,
      helpLinks: linkLinks,
    };
  }

  const total = pdfjs.links.length;

  // An untagged link — an annotation no <Link> element claims — is a defect
  // in its own right: a screen reader following the tags never meets it.
  // Its text is only geometry (whatever sat under the rectangle), so it is
  // NOT judged on wording; it fails for the tagging reason alone. Meaningful
  // only in a tagged document (an untagged document's links are all
  // "untagged" and already carry the document-level 1.3.1 failure), and only
  // when the analysis recorded the flag (stored reports from before the
  // census classify every link on its text, exactly as they always did).
  const taggingKnown = qpdf.hasStructTree && pdfjs.links.some((l) => typeof l.tagged === "boolean");
  const untagged = taggingKnown ? pdfjs.links.filter((l) => l.tagged === false) : [];
  const assessable = taggingKnown ? pdfjs.links.filter((l) => l.tagged !== false) : pdfjs.links;

  // Links whose "text" is only the URL standing in for text this tool could
  // not attribute. NOT judged on wording in either direction (2026-09-01):
  // filing them under the raw-URL advisory claimed "this satisfies WCAG
  // 2.4.4" about text the reader never sees, and scoring them as unnamed
  // 4.1.2 failures accused real documents falsely — probed on a real fact
  // sheet, the flagged links were ROTATED credit lines whose text exists
  // visually but defeats axis-aligned attribution. A genuinely image-only
  // link with no alt IS F89, but this tool cannot tell that apart from
  // rotated text, so these are reported for hand review, never scored.
  const unattributed = assessable.filter((l) => l.textIsUrlFallback === true);
  const attributable = assessable.filter((l) => l.textIsUrlFallback !== true);

  const classified = attributable.map((link) => ({
    link,
    cls: classifyLinkText(link.text),
  }));
  const unnamed = classified.filter((c) => c.cls === "unnamed");
  const vague = classified.filter((c) => c.cls === "vague");
  const rawUrls = classified.filter((c) => c.cls === "rawUrl");
  const descriptive = classified.filter((c) => c.cls === "descriptive");

  // Two mechanical failures are penalized, and only two.
  //
  // UNTAGGED (2026-08-29, the legal-only sweep) — 1.3.1-certain: the
  // annotation exists and no <Link> element claims it.
  //
  // UNNAMED (2026-08-31) — a link with NO text at all has no accessible name,
  // which WCAG 4.1.2 Name, Role, Value (Level A) forbids for every user
  // interface component, links named explicitly among them. Unlike weak text,
  // there is no context to weigh: a name is present or it is not. Added when
  // splitting this doctrine's old single "needsFix" class showed that the
  // three Office scorers had been penalising the WHOLE class — vague text
  // included — while naming no criterion for any of it.
  //
  // VAGUE link TEXT ("click here") is still NOT scored: WCAG 2.4.4 (Level A)
  // explicitly allows the link's purpose to come from its programmatically
  // determined context — the sentence around it — which no automated
  // text-only check can weigh. Judging the text alone is 2.4.9 Link Purpose
  // (Link Only), a AAA criterion. A visible raw URL likewise satisfies 2.4.4
  // and stays advisory.
  const failing = untagged.length + unnamed.length;
  const score = shareScore(total - failing, total);
  const findings: string[] = [];

  if (failing === 0 && rawUrls.length === 0 && vague.length === 0 && unattributed.length === 0) {
    findings.push(
      fd("pdf.link_quality.all_descriptive", {
        count: total,
        total,
      })`All ${total} link(s) use descriptive text`,
    );
    findings.push(fd("pdf.link_quality.details_heading")`--- Link Details ---`);
    for (const { link } of classified.slice(0, 20)) {
      findings.push(
        fd(
          "pdf.link_quality.details_item",
        )`  "${link.text.trim()}"${linkPageSuffix(link)} → ${link.url}`,
      );
    }
    if (total > 20) {
      findings.push(
        fd("pdf.link_quality.details_more", {
          count: total - 20,
        })`  ... and ${total - 20} more link(s)`,
      );
    }
  } else {
    if (unnamed.length > 0) {
      findings.push(
        fd("pdf.link_quality.links_unnamed", {
          count: unnamed.length,
          total,
        })`${unnamed.length} of ${total} link(s) have no link text at all, so a screen reader announces the link with nothing to identify it. A link is a user interface component, and WCAG 4.1.2 Name, Role, Value (Level A) requires every one of them to carry a name that software can read — there is no surrounding sentence that can supply a name which is absent.`,
      );
      findings.push(fd("pdf.link_quality.unnamed_list_heading")`--- Links With No Link Text ---`);
      for (const { link } of unnamed.slice(0, 15)) {
        findings.push(
          fd(
            "pdf.link_quality.unnamed_list_item",
          )`  (no text)${linkPageSuffix(link)} → ${link.url}`,
        );
      }
      if (unnamed.length > 15) {
        findings.push(
          fd("pdf.link_quality.unnamed_list_more", {
            count: unnamed.length - 15,
          })`  ... and ${unnamed.length - 15} more`,
        );
      }
    }
    if (vague.length > 0) {
      findings.push(
        fd("pdf.link_quality.vague_text", {
          count: vague.length,
          total,
        })`Advisory — not scored: ${vague.length} of ${total} link(s) use non-descriptive text — a vague phrase such as "click here" / "read more", or too short to mean anything on its own. WCAG 2.4.4 (Level A) allows a link's purpose to come from the sentence around it, which no automated check can weigh — judging the text alone is a AAA rule (2.4.9) — so your grade is not affected. Descriptive link text is still kinder to screen-reader users, who often pull up links as a bare list.`,
      );
      findings.push(
        fd("pdf.link_quality.vague_list_heading")`--- Links With Non-Descriptive Text ---`,
      );
      for (const { link } of vague.slice(0, 15)) {
        const t = link.text.trim();
        const why =
          t.replace(/[^a-z0-9]/gi, "").length <= 2
            ? "too short to describe a destination"
            : "vague phrase";
        findings.push(
          fd(
            "pdf.link_quality.vague_list_item",
          )`  "${t}"${linkPageSuffix(link)} — ${why} → ${link.url}`,
        );
      }
      if (vague.length > 15) {
        findings.push(
          fd("pdf.link_quality.vague_list_more", {
            count: vague.length - 15,
          })`  ... and ${vague.length - 15} more`,
        );
      }
    }
    if (untagged.length > 0) {
      const census = pdfjs.untaggedLinkAnnotationCount ?? untagged.length;
      const internalNote =
        census > untagged.length
          ? ` (${census} untagged link annotation(s) in all, counting links to other pages of this document.)`
          : "";
      findings.push(
        fd("pdf.link_quality.links_untagged", {
          count: untagged.length,
          total,
        })`${untagged.length} of ${total} link(s) are not tagged — the link exists on the page, but no <Link> tag wraps it in the structure tree, so a screen reader following the tags never encounters it, and with the tab order set to follow the structure it cannot be tabbed to either.${internalNote}`,
      );
      findings.push(fd("pdf.link_quality.untagged_list_heading")`--- Links Not Tagged ---`);
      for (const link of untagged.slice(0, 10)) {
        findings.push(
          fd(
            "pdf.link_quality.untagged_list_item",
          )`  "${link.text.trim()}"${linkPageSuffix(link)} → ${link.url}`,
        );
      }
      if (untagged.length > 10) {
        findings.push(
          fd("pdf.link_quality.untagged_list_more", {
            count: untagged.length - 10,
          })`  ... and ${untagged.length - 10} more`,
        );
      }
      findings.push(
        fd("pdf.link_quality.untagged_text_caveat")(
          "The text shown for an untagged link is read from the page around it and may include neighbouring words.",
        ),
      );
      findings.push(
        fd("pdf.link_quality.links_untagged_fix")(
          'How to fix (optional): In Word, links inside text boxes, shapes, and SmartArt are exported without tags — move that content into the main text flow (or a table) and re-export. In Acrobat: open the Tags panel → Options menu (⋮) → Find → choose "Unmarked Links" → Find → Tag Element, which wraps the link in a <Link> tag; repeat until no unmarked links remain, then confirm each link\'s text sits inside its <Link> tag.',
        ),
      );
    }
    if (rawUrls.length > 0) {
      findings.push(
        fd(
          "pdf.link_quality.raw_urls_heading",
        )`--- Raw URL Link Text (advisory — not penalized) ---`,
      );
      findings.push(
        fd("pdf.link_quality.raw_urls", {
          count: rawUrls.length,
          total,
        })`${rawUrls.length} link(s) use the raw URL as their visible text. This satisfies WCAG 2.4.4 (the destination is determinable) and is not scored against you, but a descriptive label reads better in a screen reader's list of links.`,
      );
      for (const { link } of rawUrls.slice(0, 10)) {
        findings.push(
          fd(
            "pdf.link_quality.raw_urls_item",
          )`  "${link.text.trim()}"${linkPageSuffix(link)} → ${link.url}`,
        );
      }
      if (rawUrls.length > 10) {
        findings.push(
          fd("pdf.link_quality.raw_urls_more", {
            count: rawUrls.length - 10,
          })`  ... and ${rawUrls.length - 10} more`,
        );
      }
    }
    if (unattributed.length > 0) {
      findings.push(
        fd("pdf.link_quality.text_unattributable", {
          count: unattributed.length,
          total,
        })`Advisory — not scored: ${unattributed.length} link(s) expose no text this tool could attribute — often rotated text, or an image-only link. If one of these is genuinely an image with no alternative text, that is a WCAG 4.1.2 / 1.1.1 failure (F89); rotated text reads fine and merely defeats automated attribution. This tool cannot tell the two apart, so your grade is not affected — verify these by hand.`,
      );
      findings.push(
        fd("pdf.link_quality.unattributable_list_heading")`--- Links With No Attributable Text ---`,
      );
      for (const link of unattributed.slice(0, 10)) {
        findings.push(
          fd(
            "pdf.link_quality.unattributable_list_item",
          )`  (no attributable text)${linkPageSuffix(link)} → ${link.url}`,
        );
      }
      if (unattributed.length > 10) {
        findings.push(
          fd("pdf.link_quality.unattributable_list_more", {
            count: unattributed.length - 10,
          })`  ... and ${unattributed.length - 10} more`,
        );
      }
    }
    // The attributable links still get their summary when the ONLY thing
    // that kept the clean line above from firing is a link whose text could
    // not be attributed (2026-09-02): a reader — and the best-practices row —
    // should hear that every link this tool could read is descriptive.
    if (
      unattributed.length > 0 &&
      failing === 0 &&
      vague.length === 0 &&
      rawUrls.length === 0 &&
      descriptive.length > 0 &&
      descriptive.length === attributable.length
    ) {
      findings.push(
        fd("pdf.link_quality.attributable_all_descriptive", {
          count: descriptive.length,
          total: attributable.length,
        })`${descriptive.length} of ${attributable.length} attributable link(s) use descriptive text`,
      );
    }
    if (descriptive.length > 0) {
      findings.push(
        fd("pdf.link_quality.descriptive_list_heading")`--- Links With Descriptive Text ---`,
      );
      for (const { link } of descriptive.slice(0, 10)) {
        findings.push(
          fd(
            "pdf.link_quality.descriptive_list_item",
          )`  "${link.text.trim()}"${linkPageSuffix(link)} → ${link.url}`,
        );
      }
      if (descriptive.length > 10) {
        findings.push(
          fd("pdf.link_quality.descriptive_list_more", {
            count: descriptive.length - 10,
          })`  ... and ${descriptive.length - 10} more descriptive link(s)`,
        );
      }
    }
    if (vague.length > 0) {
      findings.push(
        fd("pdf.link_quality.vague_text_context_note")(
          "Note: WCAG 2.4.4 is judged in context — a vague phrase can be acceptable when the surrounding sentence makes the destination clear. Review the flagged links in place; where possible, give them self-describing text.",
        ),
      );
      findings.push(
        fd("pdf.link_quality.vague_text_fix")(
          "How to fix: In the original document (Word, InDesign, etc.), change the visible link text to something descriptive before re-exporting to PDF. In Adobe Acrobat, you can edit the text via the Edit tool (All tools → Edit a PDF; classic UI: Tools → Edit PDF).",
        ),
      );
    }
  }

  return {
    id: "link_quality",
    label: "Link & URL Quality",
    weight: SCORING_WEIGHTS.link_quality,
    score,
    grade: getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation: linkExplanation,
    helpLinks: linkLinks,
  };
}

function scoreFormAccessibility(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  const formLinks: CategoryResult["helpLinks"] = [
    {
      label: "Adobe: Create Accessible Forms",
      url: "https://helpx.adobe.com/acrobat/using/creating-accessible-pdfs.html",
    },
    {
      // "WCAG 1.3.1: Labels for Form Fields" until 2026-08-31 — not the name
      // of any success criterion. 1.3.1 is "Info and Relationships"; the
      // criterion whose subject IS form labels is 3.3.2, which this category
      // already maps to (shared/scoring.ts form_accessibility). The invented
      // name shipped inside every downloadable report.
      label: "WCAG 3.3.2: Labels or Instructions",
      url: wcagUnderstandingUrl("labels-or-instructions"),
    },
    {
      label: "WebAIM: Accessible PDF Forms",
      url: "https://webaim.org/techniques/acrobat/forms",
    },
  ];
  const formExplanation =
    'Form fields (text boxes, checkboxes, dropdowns) need a "tooltip" label (called TU in the PDF spec) so screen readers can announce what each field is for. Without a tooltip, a screen reader user encounters a text box with no indication of what to type — they hear "text field" instead of "First Name".';

  if (!qpdf.hasAcroForm || qpdf.formFields.length === 0) {
    return {
      id: "form_accessibility",
      label: "Form Accessibility",
      weight: SCORING_WEIGHTS.form_accessibility,
      score: null,
      grade: null,
      severity: null,
      findings: [
        fd("pdf.form_accessibility.no_fields")(
          "No form fields found in this document — this category does not affect the score",
        ),
      ],
      explanation: formExplanation,
      helpLinks: formLinks,
    };
  }

  const withLabels = qpdf.formFields.filter((f) => f.hasTU).length;
  let score = Math.floor((withLabels / qpdf.formFields.length) * 100);
  const findings: string[] = [];

  findings.push(
    fd("pdf.form_accessibility.fields_detected", {
      count: qpdf.formFields.length,
    })`${qpdf.formFields.length} form field(s) detected`,
  );

  // Untagged widgets (v1.94.0 — Matterhorn 28, the untagged-link mechanics
  // applied to form fields): a visible widget no structure element references
  // via OBJR is invisible to a screen reader following the tags, whatever its
  // /TU says. Only meaningful in a tagged document with real content, and
  // only when the census exists (fresh analyses; stored pre-census reports
  // keep their TU-only score).
  const untaggedWidgets = qpdf.untaggedWidgetAnnotationCount;
  const widgetCensusKnown =
    typeof untaggedWidgets === "number" &&
    qpdf.hasStructTree &&
    !structTreeIsContentFree(qpdf, pdfjs);
  if (widgetCensusKnown && untaggedWidgets! > 0) {
    const totalWidgets = Math.max(qpdf.widgetAnnotationCount ?? untaggedWidgets!, untaggedWidgets!);
    // Proportional, exactly like the untagged-LINKS treatment of the same
    // defect (RB-review near-miss): one untagged widget among 26 dents the
    // score; an all-untagged form drives it to 0.
    score = Math.min(score, Math.floor(((totalWidgets - untaggedWidgets!) / totalWidgets) * 100));
    findings.push(
      fd("pdf.form_accessibility.widgets_untagged", {
        count: untaggedWidgets,
        total: totalWidgets,
      })`${untaggedWidgets} of ${totalWidgets} visible form-field widget(s) are not referenced from the tag structure — no structure element points at them (no OBJR), so a screen reader following the tags never reaches those fields, whatever their tooltips say.`,
    );
    findings.push(
      fd("pdf.form_accessibility.widgets_untagged_fix")(
        'How to fix: In Adobe Acrobat, open the Tags panel → Options menu (⋮) → Find → choose "Unmarked Annotations" → Find → Tag Element, so each field is wrapped in a <Form> tag at its reading position; then re-check the tab order.',
      ),
    );
  }

  if (qpdf.hasXfa && !qpdf.needsRendering) {
    findings.push(
      fd("pdf.form_accessibility.static_xfa")(
        "Advisory — not scored: this is a static XFA form. The conventional PDF content audited here is exactly what viewers display, but the embedded XFA template layer itself was not separately audited.",
      ),
    );
  }

  if (withLabels === qpdf.formFields.length) {
    findings.push(
      fd("pdf.form_accessibility.all_labeled", {
        count: withLabels,
        total: qpdf.formFields.length,
      })`All fields have accessible tooltip labels (TU)`,
    );
    findings.push(fd("pdf.form_accessibility.details_heading")`--- Form Field Details ---`);
    for (const field of qpdf.formFields.slice(0, 20)) {
      findings.push(
        fd(
          "pdf.form_accessibility.labeled_item",
        )`  ${field.name ? `"${field.name}"` : "(unnamed)"} — has /TU label ✓`,
      );
    }
    if (qpdf.formFields.length > 20) {
      findings.push(
        fd("pdf.form_accessibility.details_more", {
          count: qpdf.formFields.length - 20,
        })`  ... and ${qpdf.formFields.length - 20} more field(s)`,
      );
    }
  } else {
    findings.push(
      fd("pdf.form_accessibility.fields_unlabeled", {
        count: qpdf.formFields.length - withLabels,
        total: qpdf.formFields.length,
      })`${withLabels} of ${qpdf.formFields.length} field(s) have accessible labels`,
    );
    findings.push(
      fd("pdf.form_accessibility.unlabeled_list_heading")`--- Unlabeled Form Fields ---`,
    );
    const unlabeled = qpdf.formFields.filter((f) => !f.hasTU);
    for (const field of unlabeled.slice(0, 20)) {
      findings.push(
        field.placeholderLabel
          ? // A tooltip that is present and labels nothing (2026-12-04).
            fd(
              "pdf.form_accessibility.placeholder_label_item",
            )`  ${field.name ? `"${field.name}"` : "(unnamed)"} — its tooltip is "${field.placeholderLabel.replace(/"/g, "'")}", which is not a label: a screen reader announces it as the field's name`
          : fd(
              "pdf.form_accessibility.unlabeled_item",
            )`  ${field.name ? `"${field.name}"` : "(unnamed)"} — missing /TU tooltip label`,
      );
    }
    if (unlabeled.length > 20) {
      findings.push(
        fd("pdf.form_accessibility.unlabeled_list_more", {
          count: unlabeled.length - 20,
        })`  ... and ${unlabeled.length - 20} more unlabeled field(s)`,
      );
    }
    if (withLabels > 0) {
      findings.push(fd("pdf.form_accessibility.labeled_list_heading")`--- Labeled Form Fields ---`);
      const labeled = qpdf.formFields.filter((f) => f.hasTU);
      for (const field of labeled.slice(0, 10)) {
        findings.push(
          fd(
            "pdf.form_accessibility.labeled_item",
          )`  ${field.name ? `"${field.name}"` : "(unnamed)"} — has /TU label ✓`,
        );
      }
      if (labeled.length > 10) {
        findings.push(
          fd("pdf.form_accessibility.labeled_list_more", {
            count: labeled.length - 10,
          })`  ... and ${labeled.length - 10} more labeled field(s)`,
        );
      }
    }
    findings.push(
      fd("pdf.form_accessibility.fields_unlabeled_fix")(
        "How to fix: In Adobe Acrobat, open All tools → Prepare a form (classic UI: Tools → Prepare Form), then right-click each field → Properties → General tab → enter a descriptive Tooltip. The tooltip becomes the accessible label that screen readers announce.",
      ),
    );
  }

  return {
    id: "form_accessibility",
    label: "Form Accessibility",
    weight: SCORING_WEIGHTS.form_accessibility,
    score,
    grade: getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation: formExplanation,
    helpLinks: formLinks,
  };
}

function scoreReadingOrder(qpdf: QpdfResult, pdfjs: PdfjsResult): CategoryResult {
  const readingLinks: CategoryResult["helpLinks"] = [
    {
      label: "Adobe: Fix Reading Order",
      url: "https://helpx.adobe.com/acrobat/using/create-verify-pdf-accessibility.html",
    },
    {
      label: "WCAG 1.3.2: Meaningful Sequence",
      url: wcagUnderstandingUrl("meaningful-sequence"),
    },
    {
      label: "WebAIM: Reading Order",
      url: "https://webaim.org/techniques/acrobat/reviewing#order",
    },
  ];
  const readingExplanation =
    "Reading order determines the sequence in which a screen reader announces content. In a visual layout, humans naturally read left-to-right, top-to-bottom. But PDFs store content in drawing order, which may not match the visual order — for example, a sidebar might be read before the main content. The tag structure tree overrides the drawing order, ensuring assistive technology reads content in the correct logical sequence.";

  if (!qpdf.hasStructTree) {
    return {
      id: "reading_order",
      label: "Reading Order",
      weight: SCORING_WEIGHTS.reading_order,
      score: 0,
      grade: "F",
      severity: "Critical",
      findings: [
        fd("pdf.reading_order.no_struct_tree")(
          "No structure tree present — reading order cannot be determined",
        ),
        fd("pdf.reading_order.no_struct_tree_effect")(
          "Without a tag structure, screen readers fall back to the raw drawing order, which may not match the visual layout at all.",
        ),
        fd("pdf.reading_order.no_struct_tree_fix")(
          "How to fix: First add tags (All tools → Prepare for accessibility → Automatically tag PDF), then use Fix reading order (classic UI: Tools → Accessibility → Reading Order) to verify and correct the sequence.",
        ),
      ],
      explanation: readingExplanation,
      helpLinks: readingLinks,
    };
  }

  // A tag structure with no content in it orders nothing: score it exactly
  // like no tags at all (user decision 2026-11-18 — it used to fall through
  // to "not assessed", leaving the category out of the average, so a
  // content-free tree scored HIGHER than an untagged file).
  if (structTreeIsContentFree(qpdf, pdfjs)) {
    return {
      id: "reading_order",
      label: "Reading Order",
      weight: SCORING_WEIGHTS.reading_order,
      score: 0,
      grade: "F",
      severity: "Critical",
      findings: [
        fd("pdf.reading_order.struct_tree_empty")(
          "The document has a tag structure, but it contains no content — every word sits outside the tags — so it gives no reading order at all.",
        ),
        fd("pdf.reading_order.struct_tree_empty_effect")(
          "Screen readers fall back to the raw drawing order, exactly as in an untagged file, which may not match the visual layout.",
        ),
        fd("pdf.reading_order.struct_tree_empty_fix")(
          "How to fix: re-tag the document (All tools → Prepare for accessibility → Automatically tag PDF), check in the Tags panel that the body text appears under the tags, then use Fix reading order to verify the sequence.",
        ),
      ],
      explanation: readingExplanation,
      helpLinks: readingLinks,
    };
  }

  const findings: string[] = [];
  findings.push(
    fd("pdf.reading_order.tree_depth", {
      count: qpdf.structTreeDepth,
    })`Structure tree depth: ${qpdf.structTreeDepth} level(s)`,
  );
  findings.push(
    fd("pdf.reading_order.content_items", {
      count: qpdf.contentOrder.length,
    })`Content items (MCIDs): ${qpdf.contentOrder.length}`,
  );
  findings.push(
    fd(
      "pdf.reading_order.structure_census",
    )`Pages: ${qpdf.totalPageCount} | Paragraphs: ${qpdf.paragraphCount} | Headings: ${qpdf.headings.length}`,
  );

  // Check tree depth (flat = bad)
  if (qpdf.structTreeDepth <= 1) {
    // NOT SCORED (2026-08-29, the legal-only sweep): a flat tree still IS a
    // programmatic reading sequence — every item in order under one parent —
    // so 1.3.2 is satisfiable and nothing here is a confirmed WCAG failure.
    // Depth is a quality signal, reported, never counted.
    findings.push(
      fd("pdf.reading_order.flat_tree")(
        "Advisory — not scored: the structure tree is flat (no meaningful nesting) — the document has tags in a single sequence rather than a nested hierarchy of sections. That sequence still gives assistive technology a reading order, so your grade is not affected, but nesting makes long documents far easier to navigate.",
      ),
    );
    findings.push(
      fd("pdf.reading_order.flat_tree_fix")(
        "How to fix (optional): Use Acrobat's Fix reading order tool (All tools → Prepare for accessibility → Fix reading order; classic UI: Tools → Accessibility → Reading Order) to reorganize the tag structure into proper sections, headings, and content blocks.",
      ),
    );
    return {
      id: "reading_order",
      label: "Reading Order",
      weight: SCORING_WEIGHTS.reading_order,
      score: 100,
      grade: "A",
      severity: "No issues found",
      findings,
      explanation: readingExplanation,
      helpLinks: readingLinks,
    };
  }

  // Strict: compare struct-tree MCID order (logical) against content-stream
  // MCID order (visual) per page. When both sequences are available and
  // non-trivial, emit a real score. Fall back to null only when extraction
  // failed or the sequences are too short to compare meaningfully.
  const rigorous = computeReadingOrderFidelity(qpdf, pdfjs);

  // Rigorous verdict when we have enough data.
  if (rigorous.score !== null) {
    findings.push(
      fd("pdf.reading_order.fidelity", {
        count: rigorous.pagesAnalyzed,
        total: qpdf.totalPageCount,
      })`Reading-order fidelity: ${rigorous.similarityPct}% (${rigorous.pagesAnalyzed} of ${qpdf.totalPageCount} page(s) compared)`,
    );
    findings.push(
      fd(
        "pdf.reading_order.fidelity_method",
      )`Compared the structure-tree MCID sequence (logical tag order) against the content-stream MCID sequence (DRAW order — the order content is painted, which is not necessarily the visual reading order) on every page that had both. Higher = the two orders agree; a divergence means they disagree, not that the tags are wrong. Image (Figure) runs are excluded from the comparison — exporters paint images by z-order (typically last), which says nothing about reading order.`,
    );
    if (rigorous.pagesWithDrift > 0) {
      // Name the pages: a count alone gives an author nothing to open.
      const shown = rigorous.driftPages
        .slice(0, 12)
        .map((d) => `page ${d.page} (${d.similarityPct}%)`);
      const more = rigorous.driftPages.length - shown.length;
      findings.push(
        fd("pdf.reading_order.pages_with_drift", {
          count: rigorous.pagesWithDrift,
          pages: rigorous.driftPages.map((d) => d.page),
        })`${rigorous.pagesWithDrift} page(s) had noticeable drift (< 80% match): ${shown.join(", ")}${more > 0 ? `, and ${more} more` : ""}. Open these in Adobe Acrobat's Reading Order or Order panels to review the tag sequence.`,
      );
    }
    // FORMS ARE NOT SCORED ON THIS METRIC (v1.107.0). Draw order and reading
    // order are structurally unrelated in a form: field captions and widgets
    // are painted in a later pass, so a CORRECTLY tagged form — one whose
    // tags sit in logical reading position rather than paint position —
    // scores worst. The DoIT XFA example is the case that proved it: its
    // whole deduction came from four /Caption elements reading "Order Date:",
    // "City:", "State:", "ZIP:", tagged exactly where a reader meets them and
    // painted last. Its author was right to dispute the grade.
    //
    // The old behaviour also contradicted itself — the card said "divergence
    // is not automatically wrong" and then deducted 35 points for it. Where
    // the measurement cannot support a verdict, report it and say so rather
    // than scoring it. Per the scoring model an unassessed category counts as
    // passing, so a well-built form is no longer punished for being a form.
    const formFieldCount = qpdf.hasAcroForm ? qpdf.formFields.length : 0;
    if (formFieldCount > 0) {
      findings.push(
        fd("pdf.reading_order.form_not_scored", {
          count: formFieldCount,
        })`Not scored for this document: it is a form (${formFieldCount} field(s)). In a form the two orders are expected to disagree — field captions and widgets are painted in a later pass, so a correctly tagged form, whose tags sit in logical reading position rather than paint position, would score worst. Measuring it here would punish the right answer.`,
      );
      findings.push(
        fd("pdf.reading_order.form_manual_check")(
          "How to check reading order in a form: tab through it with the keyboard and confirm focus moves in the order a person would fill it in, then read it with a screen reader. Acrobat's Order panel shows the tagged sequence.",
        ),
      );
      return {
        id: "reading_order",
        label: "Reading Order",
        weight: SCORING_WEIGHTS.reading_order,
        score: null,
        grade: null,
        severity: null,
        notAssessed: true,
        findings,
        explanation: readingExplanation,
        helpLinks: readingLinks,
      };
    }
    if (rigorous.score < 100) {
      // NOT SCORED (2026-08-29, the legal-only sweep — completing the
      // v1.107.0 form doctrine for every document): the comparison proves
      // the tag order and the DRAW order disagree, not which side is wrong.
      // Professional remediation re-orders tags away from a bad draw order
      // on purpose, and the card's own copy has always admitted "divergence
      // is not automatically wrong" — so the measurement cannot support a
      // deduction. Reported for manual review, never counted.
      findings.push(
        fd(
          "pdf.reading_order.order_divergence",
        )`Advisory — not scored: the tagged order agreed with the content stream's draw order on ${rigorous.similarityPct}% of comparable content. Divergence is not automatically wrong — remediated documents re-order tags away from a bad draw order on purpose — so this cannot be scored automatically and your grade is not affected. Verify with a screen reader or Acrobat's Order panel which side reflects the true reading sequence.`,
      );
    }
    return {
      id: "reading_order",
      label: "Reading Order",
      weight: SCORING_WEIGHTS.reading_order,
      score: 100,
      grade: "A",
      severity: "No issues found",
      findings,
      explanation: readingExplanation,
      helpLinks: readingLinks,
    };
  }

  findings.push(
    fd("pdf.reading_order.not_verifiable")(
      "Automated reading-order verification could not be performed: the structure tree and content-stream MCID sequences did not overlap sufficiently for a meaningful comparison.",
    ),
  );
  findings.push(
    fd("pdf.reading_order.manual_review_recommended")(
      "Manual review recommended: verify the tag order in Adobe Acrobat's Reading Order / Order panels or in PAC before publishing.",
    ),
  );

  return {
    id: "reading_order",
    label: "Reading Order",
    weight: SCORING_WEIGHTS.reading_order,
    score: null,
    grade: null,
    severity: null,
    notAssessed: true,
    findings,
    explanation: readingExplanation,
    helpLinks: readingLinks,
  };
}

// The rigorous reading-order fidelity check lives in
// scoring/readingOrderFidelity.ts so the conformance gate can consume the
// same evidence (1.3.2 may only be asserted from an actual order comparison,
// never from heuristic category scores).
