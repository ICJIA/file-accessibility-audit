/**
 * DOCX (Word) scoring — extracted verbatim from scorer.ts in the v1.34.0
 * structural split. scorer.ts re-exports scoreDocx from here so no other
 * file's imports need to change.
 */
import { DOCX } from "#config";
import {
  OVERWHELMED_HEADINGS_SCORE,
  TYPED_LIST_FLOOR,
  tableHeaderScore,
  VISUAL_HEADINGS_FOR_FAILURE,
  headingsOverwhelmed,
  overwhelmedHeadingsFinding,
  shareScore,
} from "@file-audit/shared";
import { classifyTitleShape } from "../titleShape.js";
import type { CategoryResult, HelpLink } from "@file-audit/shared";
import type { DocxAnalysis } from "../docxService.js";
import {
  getGrade,
  getSeverity,
  classifyLinkText,
  clamp100,
  aggregateScore,
  applyAdvisorySeverity,
  applyWcagCriteria,
  headingOutlineLines,
  truncateHeadingText,
  judgeDeclaredLanguage,
  officeLanguageFindings,
  type ScoringResult,
  placeholderAltFinding,
  fd,
  fdEach,
  withFindingDetails,
  officeWhereFindings,
  docxLookalikeHeadings,
} from "./common.js";
import type { OfficeLocation } from "@file-audit/shared";
const imagePlace = (i: {
  name?: string;
  section?: string;
  location?: "header" | "footer" | "note";
  slide?: number;
  sheet?: string;
  cell?: string;
  drawnShape?: boolean;
}): OfficeLocation => ({
  kind: "image",
  ...(i.slide ? { slide: i.slide } : {}),
  ...(i.sheet ? { sheet: i.sheet } : {}),
  ...(i.cell ? { cell: i.cell } : {}),
  ...(i.name ? { name: i.name } : {}),
  ...(i.section ? { section: i.section } : {}),
  ...(i.location ? { part: i.location } : {}),
  ...(i.drawnShape ? { drawn: true } : {}),
});

import { drawnShapeFinding } from "../ooxml.js";
import { evaluateDocxConformance } from "./conformance.js";

// ===========================================================================
// DOCX (WORD) SCORING
// ===========================================================================
// Maps a DocxAnalysis onto the same CategoryResult model the PDF pipeline uses,
// then reuses the shared aggregateScore / generateSummary / applyWcagCriteria
// helpers and the DOCX conformance gate. The PDF path above is untouched.

const DOCX_HELP = {
  overview: {
    label: "Microsoft: Make your Word documents accessible",
    url: "https://support.microsoft.com/en-us/office/make-your-word-documents-accessible-to-people-with-disabilities-d9bf3683-87ac-47ea-b91a-78dcacb3c66d",
  },
  webaim: {
    label: "WebAIM: Microsoft Word Accessibility",
    url: "https://webaim.org/techniques/word/",
  },
  headings: {
    label: "Microsoft: Improve accessibility with heading styles",
    url: "https://support.microsoft.com/en-us/office/video-improve-accessibility-with-heading-styles-68f1eeff-6113-410f-8313-b5d382cc3be1",
  },
  altText: {
    label: "Microsoft: Add alt text to images",
    url: "https://support.microsoft.com/en-us/office/add-alternative-text-to-a-shape-picture-chart-smartart-graphic-or-other-object-44989b2a-903c-4d9a-b742-6a75b451c669",
  },
  tables: {
    label: "Microsoft: Create accessible tables in Word",
    url: "https://support.microsoft.com/en-us/office/video-create-accessible-tables-in-word-cb464015-59dc-46a0-ac01-6217c62210e5",
  },
  links: {
    label: "Microsoft: Create accessible links",
    url: "https://support.microsoft.com/en-us/office/create-accessible-links-in-word-28305cc8-3be2-417c-a313-dc22082d1ee0",
  },
  contrast: {
    label: "WebAIM: Contrast Checker",
    url: "https://webaim.org/resources/contrastchecker/",
  },
} as const;

function docxCategory(
  id: string,
  label: string,
  weight: number,
  score: number | null,
  findings: string[],
  explanation: string,
  helpLinks: HelpLink[],
  notAssessed = false,
): CategoryResult {
  return {
    id,
    label,
    weight,
    score,
    grade: score === null ? null : getGrade(score),
    severity: getSeverity(score),
    findings,
    explanation,
    helpLinks,
    notAssessed,
  };
}

/**
 * A BODY THAT COULD NOT BE READ IS NEVER GRADED AS CLEAN (2026-11-12) — the
 * rule scoring/pdf.ts scoreDocument has applied to a failed analyzer since
 * v1.22, for the three Office formats. When a main part is unparseable (a
 * Word document.xml, a slide, a worksheet) every signal read from it is a
 * DEFAULT, not an observation: "no images", "no tables", "no links". Those
 * defaults scored 100 or not-applicable, so a Word file whose body was never
 * read graded 100/A beside an "incomplete" verdict.
 *
 * Each affected category that found nothing wrong becomes NOT ASSESSED, with
 * the reason. A category that DID measure a failure in the content that was
 * read keeps it — that evidence is real — and says what it could not see.
 * `unread` names the part(s) in a sentence: "the document's body", "slide 2".
 */
export function withholdUnreadCategories(
  categories: CategoryResult[],
  affected: ReadonlySet<string>,
  unread: string,
  format?: "docx" | "pptx" | "xlsx",
): void {
  // Finding codes are per format; these two lines can land in any category,
  // so they carry the format's `general` codes. (No format — a caller from
  // before the codes existed — leaves the lines untagged.)
  const code = {
    docx: {
      partial: "docx.general.unread_content_partial",
      notAssessed: "docx.general.unread_content_not_assessed",
    },
    pptx: {
      partial: "pptx.general.unread_content_partial",
      notAssessed: "pptx.general.unread_content_not_assessed",
    },
    xlsx: {
      partial: "xlsx.general.unread_content_partial",
      notAssessed: "xlsx.general.unread_content_not_assessed",
    },
  } as const;
  const tag = (which: "partial" | "notAssessed", text: string): string =>
    format ? fd(code[format][which])(text) : text;
  for (let i = 0; i < categories.length; i++) {
    const c = categories[i];
    if (!affected.has(c.id)) continue;
    if (c.score !== null && c.score < 100) {
      c.findings.push(
        tag(
          "partial",
          `This result covers only the content that was read — ${unread} could not be read, so a manual review is required for the rest.`,
        ),
      );
      continue;
    }
    categories[i] = {
      ...c,
      score: null,
      grade: null,
      severity: null,
      notAssessed: true,
      findings: [
        tag(
          "notAssessed",
          `This check could not run — ${unread} could not be read, so its inputs are unavailable. The results below reflect only the checks that succeeded; a manual review is required for this category.`,
        ),
      ],
    };
  }
}

/** The warning scoreDocument (PDF) raises when an analyzer failed — the same
 *  words, so every format's report says it the same way. */
export const UNREAD_BODY_WARNING =
  "Some accessibility checks could not be completed. The results below reflect only the checks that succeeded.";

/** What was left out because no reader gets it — always said, never silent. */
function docxHiddenNote(a: DocxAnalysis): string[] {
  if (a.hiddenContent === "some")
    return [
      fd("docx.text_extractability.hidden_content_excluded")(
        "Note: hidden text or objects were left out of this audit — Word does not show or print them, and screen readers do not read them. If you turn any of it back on, run the check again.",
      ),
    ];
  if (a.hiddenContent === "all")
    return [
      fd("docx.text_extractability.all_content_hidden")(
        "Everything in this document is hidden. With nothing visible to judge, the hidden content was checked as it is.",
      ),
    ];
  return [];
}

function scoreDocxText(a: DocxAnalysis): CategoryResult {
  // EVIDENCE-BASED, as Excel's has been since v1.95.0 (2026-11-12). This was
  // an unconditional 100, so a .docx of ten page-scan pictures and not one
  // word claimed "fully extractable, selectable text". With no text anywhere
  // and at least one image, the claim is not made and the category is not
  // assessed — the alt-text category owns the pictures. A document with any
  // text, or with nothing in it at all, is unchanged. (textCharCount is
  // absent on older payloads, which keep the old reading.)
  // PICTURES OF PAGES (2026-12-22, owner decision) — PDF's rule, before the
  // no-text branch: one typed line beside a scan used to restore the claim.
  if (a.pagePictureCount) {
    const n = a.pagePictureCount;
    return docxCategory(
      "text_extractability",
      "Text Extractability",
      DOCX.SCORING_WEIGHTS.text_extractability,
      0,
      [
        fd("docx.text_extractability.pages_are_images", {
          count: n,
        })`This document is made of ${n} page-sized picture${n === 1 ? "" : "s"}, with almost no real text. This is what a scan placed in Word looks like. A screen reader cannot read the words in a picture, and they cannot be searched, selected or enlarged as text.`,
        fd("docx.text_extractability.pages_are_images_alt_note")(
          "A description on the picture does not change this: a short description cannot stand in for a page of words. If a picture really is a single photograph, map or chart with nothing to read in it, describe it and it is fine.",
        ),
        fd("docx.text_extractability.pages_are_images_fix")(
          "How to fix: use the original document if you can find it — it has the real text. If only the scan exists, type the words into Word, or save the document as a PDF and turn the pictures into text in Adobe Acrobat (All tools → Scan & OCR → Recognize Text → In this file), then copy the text back into Word. Check it against the picture, apply Heading styles, and delete the picture.",
        ),
        ...docxHiddenNote(a),
      ],
      "Word normally stores real text screen readers can always read. Here the words are inside pictures, so there is almost nothing for a screen reader to read.",
      [DOCX_HELP.overview, DOCX_HELP.webaim],
    );
  }
  if (a.textCharCount === 0 && a.images.length > 0) {
    return docxCategory(
      "text_extractability",
      "Text Extractability",
      DOCX.SCORING_WEIGHTS.text_extractability,
      null,
      [
        fd("docx.text_extractability.no_text")(
          "No text was found in this document, so the usual Word guarantee — extractable, selectable text — does not apply here.",
        ),
        fd("docx.text_extractability.images_only_content", {
          count: a.images.length,
        })`${a.images.length} image(s) make up its content. If they are scanned pages or pictures of text, a screen reader gets nothing from them — type the text into the document, or give each image alt text that carries what it says.`,
        fd("docx.text_extractability.not_assessed")(
          "Text extractability was not assessed for this document.",
        ),
        ...docxHiddenNote(a),
      ],
      "Word normally stores real text screen readers can always read; this document has no text at all, so that guarantee could not be confirmed.",
      [DOCX_HELP.overview, DOCX_HELP.webaim],
      true,
    );
  }
  const findings = [
    fd("docx.text_extractability.text_extractable")(
      "Word documents contain fully extractable, selectable text — unlike a scanned PDF, the content is always available to assistive technology.",
    ),
  ];
  if ((a.emptyParagraphRunCount ?? 0) > 0) {
    findings.push(
      fd("docx.text_extractability.empty_paragraph_runs", {
        count: a.emptyParagraphRunCount,
      })`Advisory — not scored: ${a.emptyParagraphRunCount} run(s) of three or more consecutive empty paragraphs — blank lines used for spacing, each announced by a screen reader. Use paragraph spacing (Layout → Spacing) instead.`,
    );
  }
  findings.push(...docxHiddenNote(a));
  return docxCategory(
    "text_extractability",
    "Text Extractability",
    DOCX.SCORING_WEIGHTS.text_extractability,
    100,
    findings,
    "Word normally stores real text, which screen readers can read. This check looks for the exceptions: a document with no text at all, or one made of pictures of pages. Neither was found here. The remaining categories assess how well the text is structured.",
    [DOCX_HELP.overview, DOCX_HELP.webaim],
  );
}

function scoreDocxTitleLanguage(a: DocxAnalysis): CategoryResult {
  // Mirrors the conformance gate's parse guards (2026-09-01): "the part said
  // nothing" and "the part could not be read" must not produce the same
  // deduction any more than the same confirmed claim. The gate withholds
  // 2.4.2 when core.xml is unparseable and 3.1.1 when either styles.xml or
  // core.xml is; a deduction the verdict cannot attribute may not move the
  // grade, so an unreadable part scores as unassessed-for-that-half — with a
  // not-scored note — never as a confirmed absence.
  const coreReadable = a.parse.coreState !== "unparseable";
  const langReadable = coreReadable && a.parse.stylesState !== "unparseable";
  let score = 0;
  const findings: string[] = [];
  if (a.metadata.title) {
    // F25 IN WORD TOO (2026-10-05): the same classifier and the same half
    // credit PDF applies — a bare file name or a tool default does not
    // identify the document, whichever program wrote it. A title that only
    // LOOKS like a file name but carries real words keeps full credit and is
    // reported as an advisory. conformance.ts rule 3a-ii mirrors this.
    const shape = classifyTitleShape(a.metadata.title);
    findings.push(fd("docx.title_language.title_present")`Document title: "${a.metadata.title}"`);
    if (shape === "tool-generated") {
      score += 25;
      findings.push(
        fd("docx.title_language.title_tool_generated")(
          "The title is a filename or tool-generated string rather than a descriptive title — screen readers announce it as the document name, so partial credit only.",
        ),
      );
      findings.push(
        fd("docx.title_language.title_tool_generated_fix")(
          'How to fix: In Word: File → Info → Properties → Title — replace it with a descriptive title (e.g., "2024 Annual Crime Report").',
        ),
      );
    } else {
      score += 50;
      if (shape === "filename-shaped") {
        findings.push(
          fd(
            "docx.title_language.title_filename_shaped",
          )`Advisory — not scored: the title "${a.metadata.title}" reads like a filename or export string (underscores, hyphen chains, a timestamp or hash) but still names the document, so WCAG 2.4.2 is satisfied as far as a machine can tell — whether it describes the document well is a judgment for a person. Consider replacing it with a plain-language title (File → Info → Properties → Title).`,
        );
      }
    }
  } else if (coreReadable) {
    findings.push(
      fd("docx.title_language.title_missing")(
        "No document title is set. In Word: File → Info → Properties → Title. Why it matters: when the file is open, screen readers such as NVDA and JAWS read its file name, but the Title is what a PDF or web page made from this file uses as its title — the name a screen reader announces there — and the U.S. Access Board's testing baseline requires a Title in every document. It is a one-minute fix. On a Mac: File → Properties → Summary → Title.",
      ),
    );
  } else {
    score += 50;
    findings.push(
      fd("docx.title_language.title_unreadable")(
        "The document's title could not be read — the file's core-properties part is unparseable, so this half is not scored.",
      ),
    );
  }
  if (a.metadata.language) {
    // PDF's two language checks (2026-10-05): a value that is not a language
    // code, or a code the text overwhelmingly contradicts, earns half credit
    // — never for a language the file itself declares on some run or style
    // (judgeDeclaredLanguage). conformance.ts rule 2b mirrors this.
    const verdict = judgeDeclaredLanguage(a.metadata.language, a);
    if (verdict.kind === "ok") {
      score += 50;
      findings.push(
        fd(
          "docx.title_language.language_declared",
        )`Document language: ${a.metadata.language}${a.languageFromText ? " (declared on the text itself — the document sets no default language)" : ""}`,
      );
    } else {
      score += 25;
      findings.push(
        ...officeLanguageFindings(
          verdict,
          a.metadata.language,
          "document",
          "In Word: select all the text (Ctrl+A; ⌘A on a Mac), then Review → Language → Set Proofing Language → choose the language the document is written in → OK, and save.",
        ),
      );
    }
  }
  if ((a.runLanguages?.length ?? 0) > 0) {
    findings.push(
      fd(
        "docx.title_language.passage_languages",
      )`Passages are declared in ${a.runLanguages!.join(", ")} alongside the document language. Screen readers switch pronunciation for each — whether every marking is a real foreign passage (rather than Word's autodetect guessing) is worth a manual glance (WCAG 3.1.2).`,
    );
  }
  if (!a.metadata.language) {
    if (langReadable) {
      findings.push(
        fd("docx.title_language.language_missing")(
          "No document language is declared — neither as the document's default nor on most of its text. In Word: select all the text (Ctrl+A; ⌘A on a Mac), then Review → Language → Set Proofing Language → choose the document's language → OK, and save. This tells screen readers which pronunciation rules to use.",
        ),
      );
    } else {
      score += 50;
      findings.push(
        fd("docx.title_language.language_unreadable")(
          "The document's language could not be read — a properties part is unparseable, so this half is not scored.",
        ),
      );
    }
  }
  return docxCategory(
    "title_language",
    "Title & Language",
    DOCX.SCORING_WEIGHTS.title_language,
    score,
    findings,
    "A meaningful document title and a declared language are announced by screen readers when the document opens. Both come from the Word document's properties.",
    [DOCX_HELP.overview],
  );
}

const MAX_FAKE_HEADING_LINES = 15;

function scoreDocxHeadings(a: DocxAnalysis): CategoryResult {
  const total = a.headings.length;
  // One look-alike line above the first real heading is a letterhead, not a
  // heading (owner decision 2026-12-04 — docxLookalikeHeadings).
  const { scored: scoredFakes, letterhead } = docxLookalikeHeadings(a);
  const fakes = scoredFakes.length;
  // ONE IS A TITLE (2026-10-05) — the rule PDF has applied since 2026-09-02
  // (VISUAL_HEADINGS_FOR_FAILURE): with no heading markup at all, a single
  // paragraph that looks like a heading is the document's title, and two or
  // more are sections. This subtracted 70 for ANY fake heading in a document
  // with no Heading styles, so a memo with one bold title line graded D here
  // and A as a PDF. A fake heading BESIDE real Heading styles is still that
  // section's unmarked heading, and still scored. conformance.ts rule 3b
  // mirrors this expression exactly — change them together.
  const loneTitle = total === 0 && fakes > 0 && fakes < VISUAL_HEADINGS_FOR_FAILURE;
  const loneTitleText = loneTitle
    ? truncateHeadingText(a.fakeHeadings[0].text).replace(/"/g, "'")
    : "";
  // `emptyHeadings === 0` is load-bearing (2026-08-31): without it a document
  // whose ONLY heading styles sit on blank lines returned score null — Not
  // Assessed — while conformance.ts asserted a 1.3.1 failure about those very
  // paragraphs. The report then read grade A, "No headings were found",
  // "Nothing — this document passed every automated check", and "1 criterion
  // failing" at once. Scorer and verdict must agree on whether this category
  // was assessed at all.
  if (total === 0 && (fakes === 0 || loneTitle) && (a.emptyHeadingCount ?? 0) === 0) {
    return docxCategory(
      "heading_structure",
      "Heading Structure",
      DOCX.SCORING_WEIGHTS.heading_structure,
      null,
      [
        loneTitle
          ? fd(
              "docx.heading_structure.no_headings_lone_title",
            )`No headings were found. One paragraph is formatted like a heading ("${loneTitleText}") — a single title does not make sections, so nothing is scored. If the document has more section titles, apply Heading 1–6 styles so screen-reader users can navigate.`
          : fd("docx.heading_structure.no_headings")(
              "No headings were found. Short documents may not need them; longer documents should use Heading styles so readers can navigate.",
            ),
      ],
      "Heading styles (Heading 1–6) create the navigable outline screen-reader users rely on. This document has none to assess.",
      [DOCX_HELP.headings],
      false,
    );
  }
  let score = 100;
  const findings: string[] = [];
  if (total > 0) {
    findings.push(
      fd("docx.heading_structure.headings_found", {
        count: total,
      })`${total} real heading(s) found.`,
    );
    // NOT SCORED (2026-08-29, the legal-only sweep): starting below Heading 1
    // and skipping levels are best practices (W3C's own guidance says skipped
    // levels are not a WCAG failure), so they may not move the grade. The
    // headings exist and are programmatic — 1.3.1 is satisfied.
    if (a.headings[0].level !== 1) {
      findings.push(
        fd(
          "docx.heading_structure.first_not_h1",
        )`Advisory — not scored: the first heading is Heading ${a.headings[0].level}, not Heading 1 — your grade is not affected, but starting the outline at Heading 1 gives it a single root.`,
      );
    }
    let skips = 0;
    for (let i = 1; i < total; i++) {
      if (a.headings[i].level - a.headings[i - 1].level > 1) skips++;
    }
    if (skips > 0) {
      findings.push(
        fd("docx.heading_structure.skipped_level", {
          count: skips,
        })`Advisory — not scored: ${skips} place(s) skip a heading level (e.g. Heading 1 → Heading 3) — not a WCAG 2.1 failure, so your grade is not affected, but screen-reader users may wonder what they missed at the skipped level.`,
      );
    }
  }
  // SCORED since 2026-08-31 (user decision, after the WCAG audit of the
  // best-practices catalog). A Heading style on a blank line is structural
  // markup applied for a presentational purpose — spacing — announcing a
  // section that does not exist — structure conveyed by presentation that
  // does not represent a real relationship, which is WCAG 1.3.1 (Level A)
  // itself. conformance.ts records that criterion: nothing here may move a
  // score without naming the criterion it broke (the legal-basis gate).
  // NOT cited as W3C failure F43, though it is the nearest analogue: F43 is
  // written for HTML and all of its examples are heading markup applied to
  // VISIBLE text for a visual effect. W3C publishes no failure technique for
  // an empty heading, which is why the PDF twin stays hedged as contested.
  //
  // WHY WORD AND NOT PDF: this count is exact. docxService reads a Heading
  // style with no text straight from the XML — no inference. The PDF twin
  // (heading-content) rests on pdf.js text attribution, which has
  // misattributed heading text before (v1.110.0), so it stays reported and
  // unscored. Mainstream tooling splits on the underlying question — WAVE
  // calls an empty heading a 1.3.1 error, axe-core calls it best practice —
  // so the exactness of the evidence is what decides which side of the line
  // this product can defend.
  //
  // CAPPED AT 30 POINTS, deliberately: the harm is real but it is noise, not
  // lost information. 70 is the floor of the Minor band (shared/scoring.ts),
  // so empty headings alone can never take this category past Minor.
  const emptyHeadings = a.emptyHeadingCount ?? 0;
  if (emptyHeadings > 0) {
    score -= Math.min(30, emptyHeadings * 10);
    findings.push(
      fd("docx.heading_structure.empty_headings", {
        count: emptyHeadings,
      })`${emptyHeadings} Heading-styled paragraph(s) contain no text — a heading style applied to a blank line, usually to make space. Someone navigating by heading lands on silence, and the outline shows a section that is not there. In Word: delete the blank line, or set it to Normal style and use paragraph spacing instead.`,
    );
  }
  if (letterhead) {
    findings.push(
      fd(
        "docx.heading_structure.letterhead_line_lookalike",
      )`Advisory — not scored: one paragraph above the first heading is formatted like a heading ("${truncateHeadingText(letterhead.text).replace(/"/g, "'")}") — a single line there is a letterhead or title line, such as an organisation's name, not a section heading, so it is not scored. If it IS the document's main heading, give it a Heading style so screen-reader users can jump to it.`,
    );
  }
  if (loneTitle) {
    findings.push(
      fd(
        "docx.heading_structure.lone_title_lookalike",
      )`Advisory — not scored: one paragraph is formatted like a heading ("${loneTitleText}") — with no Heading styles in this document, a single title does not make sections, so it is not scored. If the document has more section titles, apply Heading 1–6 styles so screen-reader users can navigate.`,
    );
  } else if (fakes > 0) {
    // A few Heading styles do not rescue an unmarked outline (2026-11-12) —
    // OVERWHELMED_HEADINGS_* in packages/shared; PDF and PowerPoint agree.
    const overwhelmed = headingsOverwhelmed(total, fakes);
    score -=
      total === 0 || overwhelmed ? 100 - OVERWHELMED_HEADINGS_SCORE : Math.min(40, fakes * 15);
    if (overwhelmed) {
      findings.push(
        fd("docx.heading_structure.headings_overwhelmed", { count: fakes, total: total + fakes })(
          overwhelmedHeadingsFinding(total, fakes, {
            real: "real heading(s)",
            lookalike: "paragraph(s) formatted to look like headings",
          }),
        ),
      );
    }
    findings.push(
      fd("docx.heading_structure.lookalike_headings", {
        count: fakes,
      })`${fakes} paragraph(s) are formatted to look like headings (bold/large text) but are not real Heading styles. Apply Heading 1–6 so assistive technology can navigate them.`,
    );
  }
  if (total > 0) {
    findings.push(
      ...fdEach(headingOutlineLines(a.headings), (line) =>
        line.startsWith("---")
          ? "docx.heading_structure.outline_heading"
          : line.startsWith("  ...")
            ? "docx.heading_structure.outline_more"
            : "docx.heading_structure.outline_item",
      ),
    );
  }
  if (fakes > 0 && !loneTitle) {
    findings.push(
      fd("docx.heading_structure.lookalike_list_heading")`--- Paragraphs Styled Like Headings ---`,
    );
    for (const fh of scoredFakes.slice(0, MAX_FAKE_HEADING_LINES)) {
      findings.push(
        fd("docx.heading_structure.lookalike_list_item")`  "${truncateHeadingText(fh.text)}"`,
      );
    }
    if (fakes > MAX_FAKE_HEADING_LINES) {
      findings.push(
        fd("docx.heading_structure.lookalike_list_more", {
          count: fakes - MAX_FAKE_HEADING_LINES,
        })`  ... and ${fakes - MAX_FAKE_HEADING_LINES} more paragraph(s)`,
      );
    }
  }
  return docxCategory(
    "heading_structure",
    "Heading Structure",
    DOCX.SCORING_WEIGHTS.heading_structure,
    clamp100(score),
    findings,
    "Real Heading styles (not just bold, larger text) give screen-reader users a navigable outline and convey document structure. Visually-styled 'fake' headings are invisible to assistive technology.",
    [DOCX_HELP.headings, DOCX_HELP.webaim],
  );
}

function scoreDocxAltText(a: DocxAnalysis): CategoryResult {
  const nonDecorative = a.images.filter((i) => !i.decorative);
  if (nonDecorative.length === 0) {
    return docxCategory(
      "alt_text",
      "Alt Text on Images",
      DOCX.SCORING_WEIGHTS.alt_text,
      null,
      [
        a.images.length > 0
          ? fd("docx.alt_text.all_decorative")(
              "All images are marked decorative, so none require alt text.",
            )
          : fd("docx.alt_text.no_images")("No images were found."),
      ],
      "Every meaningful image needs alternative text describing it for screen-reader users. Decorative images should be marked decorative instead.",
      [DOCX_HELP.altText],
      false,
    );
  }
  const withAlt = nonDecorative.filter((i) => i.altText && i.altText.trim().length > 0).length;
  // shareScore (packages/shared, 2026-10-05): floor, as PDF always did. This
  // rounded and capped any failure at 85, so 16 of 23 described read 70
  // (Minor) here and 69 (Moderate) as a PDF.
  const score = shareScore(withAlt, nonDecorative.length);
  const findings = [
    fd("docx.alt_text.images_with_alt", {
      count: withAlt,
      total: nonDecorative.length,
    })`${withAlt} of ${nonDecorative.length} meaningful image(s) have alt text.`,
  ];
  if (withAlt < nonDecorative.length) {
    findings.push(
      fd("docx.alt_text.images_missing_alt", {
        count: nonDecorative.length - withAlt,
        total: nonDecorative.length,
      })`${nonDecorative.length - withAlt} image(s) are missing alt text. In Word, right-click each image → View Alt Text (some Word versions call it Edit Alt Text) and add a description.`,
    );
    findings.push(
      ...officeWhereFindings(
        "docx",
        "alt_text",
        nonDecorative.filter((i) => !(i.altText && i.altText.trim().length > 0)).map(imagePlace),
      ),
    );
    const placeholders = placeholderAltFinding(nonDecorative);
    if (placeholders) findings.push(fd("docx.alt_text.placeholder_alt")(placeholders));
    const drawnShapes = drawnShapeFinding(
      nonDecorative.filter((i) => !(i.altText && i.altText.trim().length > 0)),
      "Word",
    );
    if (drawnShapes) findings.push(fd("docx.alt_text.drawn_shapes")(drawnShapes));
    const titleOnly = nonDecorative.filter((i) => i.titleOnly && !i.altText).length;
    if (titleOnly > 0) {
      findings.push(
        fd("docx.alt_text.title_only", {
          count: titleOnly,
        })`${titleOnly} of those have only the Title property filled — screen readers read the Description (alt text) field, not Title. Move the text into the Description box.`,
      );
    }
    // Header/footer images stay scored (user decision, 2026-10-05) — an
    // undescribed logo is still an undescribed image — but the report says
    // where they are and how to clear a purely decorative one. Word's tagged-
    // PDF export marks header and footer content as artifacts, which is why
    // the same logo is usually not flagged in the PDF.
    const inPageFurniture = nonDecorative.filter(
      (i) =>
        !(i.altText && i.altText.trim().length > 0) &&
        (i.location === "header" || i.location === "footer"),
    ).length;
    if (inPageFurniture > 0) {
      findings.push(
        fd("docx.alt_text.in_header_or_footer", {
          count: inPageFurniture,
        })`${inPageFurniture} of them ${inPageFurniture === 1 ? "is" : "are"} in a page header or footer — usually a letterhead logo or seal repeated on every page. If it adds nothing the text does not already say, mark it decorative (right-click → View Alt Text → Mark as decorative) and it stops counting here; if it carries information — a seal that certifies, or a logo that is the only place the agency is named — describe it instead. (When Word saves a tagged PDF, header and footer content is marked as page decoration that screen readers skip, so the PDF may not flag the same image.)`,
      );
    }
  }
  return docxCategory(
    "alt_text",
    "Alt Text on Images",
    DOCX.SCORING_WEIGHTS.alt_text,
    clamp100(score),
    findings,
    "Screen readers announce an image's alt text in place of the image. Without it, the image's information is lost.",
    [DOCX_HELP.altText, DOCX_HELP.webaim],
  );
}

/** Tables typed with tabs or spaces (2026-12-22): a prompt to look, no points. */
function docxTypedTableNote(a: DocxAnalysis): string[] {
  const typed = a.typedTables ?? [];
  if (typed.length === 0) return [];
  const { rows, columns, section } = typed[0]!;
  const where = section ? ` under the heading "${section}"` : "";
  return [
    fd("docx.table_markup.typed_with_tabs", {
      count: typed.length,
    })`Advisory — not scored: ${typed.length} place(s) where text is lined up in columns with tabs or spaces instead of a table. The first is ${rows} lines of ${columns} columns${where}. If it is data, a screen reader reads each line straight through with no column headings, which IS a WCAG 1.3.1 failure: in Word, select the lines → Insert → Table → Convert Text to Table, then check Table Design → Header Row. If it is a form or simple spacing, leave it.`,
  ];
}

function scoreDocxTables(a: DocxAnalysis): CategoryResult {
  if (a.tables.length === 0) {
    return docxCategory(
      "table_markup",
      "Table Markup",
      DOCX.SCORING_WEIGHTS.table_markup,
      null,
      [fd("docx.table_markup.no_tables")("No tables were found."), ...docxTypedTableNote(a)],
      "Data tables need a marked header row so screen readers can associate each cell with its column/row header.",
      [DOCX_HELP.tables],
      false,
    );
  }
  // Mirrors the conformance gate's rule 4 EXACTLY (2026-08-29, the
  // legal-only sweep): a bare grid with no table style, borders, shading,
  // or header marks anywhere (looksLikeLayout) is overwhelmingly a layout
  // construct — the gate has never asserted 1.3.1 on it, and the score
  // now follows the same rule the gate does.
  const dataTables = a.tables.filter(
    (t) => t.rowCount >= 2 && t.colCount >= 2 && t.looksLikeLayout !== true,
  );
  // One value in every format, averaged over DATA tables only (2026-10-05) —
  // see UNHEADERED_DATA_TABLE_SCORE. The PDF rubric has always scored only
  // its data tables; averaging over every table here counted a layout grid
  // as a passing 100, so one beside an unheadered data table diluted that
  // table from Moderate (45) to Minor (73).
  const score = tableHeaderScore(
    dataTables.filter((t) => t.hasHeaderRow).length,
    dataTables.length,
  );
  const noHeader = a.tables.filter(
    (t) => !t.hasHeaderRow && t.rowCount >= 2 && t.colCount >= 2 && t.looksLikeLayout !== true,
  ).length;
  const layoutish = a.tables.filter(
    (t) => !t.hasHeaderRow && t.rowCount >= 2 && t.colCount >= 2 && t.looksLikeLayout === true,
  ).length;
  const findings = [
    fd("docx.table_markup.tables_found", {
      count: a.tables.length,
    })`${a.tables.length} table(s) found.`,
  ];
  if (noHeader > 0) {
    findings.push(
      fd("docx.table_markup.no_header_row", {
        count: noHeader,
      })`${noHeader} data table(s) have no header row. In Word: click in the table → Table Design → check Header Row.`,
    );
    findings.push(
      ...officeWhereFindings(
        "docx",
        "table_markup",
        a.tables
          .map((t, i) => ({ t, i }))
          .filter(
            ({ t }) =>
              !t.hasHeaderRow && t.rowCount >= 2 && t.colCount >= 2 && t.looksLikeLayout !== true,
          )
          .map(({ t, i }) => ({
            kind: "table" as const,
            n: i + 1,
            of: a.tables.length,
            rows: t.rowCount,
            columns: t.colCount,
            ...(t.section ? { section: t.section } : {}),
          })),
      ),
    );
  }
  const titleOnly = a.tables.filter(
    (t) => t.headerRowIsTitle === true && t.looksLikeLayout !== true,
  ).length;
  if (titleOnly > 0) {
    findings.push(
      fd("docx.table_markup.header_row_is_title", {
        count: titleOnly,
      })`In ${titleOnly} of these table(s) the row marked as the header row is a title — one cell laid across the whole table — and the row of column headings under it is not marked. A screen reader is given the title as the heading of every column, and the real headings are read as ordinary data (WCAG 1.3.1).`,
    );
    findings.push(
      fd("docx.table_markup.header_row_is_title_fix")(
        "How to fix: in Word, select the title row and the row of column headings together → Table Layout → Repeat Header Rows, so both are header rows. Or take the title out of the table: delete the title row and give the table a caption instead (References → Insert Caption), which leaves the column headings as the first row.",
      ),
    );
  }
  if (layoutish > 0) {
    findings.push(
      fd("docx.table_markup.bare_grid_layout", {
        count: layoutish,
      })`Advisory — not scored: ${layoutish} bare grid(s) — nothing drawn (no visible border or shading from the table, its cells, or its style) and no header marks anywhere — usually a layout construct, so this is not counted against your grade — but if any of these is really a data table, its missing header row IS a WCAG 1.3.1 failure, so give them a look. If it IS a data table, give it a table style and check Table Design → Header Row.`,
    );
  }
  // Headers that label nothing (2026-10-06, user decision: reported, never
  // scored): a marked header row whose cells are all empty.
  const emptyHeaders = a.tables.filter(
    (t) =>
      t.emptyHeaderRow === true && t.rowCount >= 2 && t.colCount >= 2 && t.looksLikeLayout !== true,
  ).length;
  if (emptyHeaders > 0) {
    findings.push(
      fd("docx.table_markup.empty_header_row", {
        count: emptyHeaders,
      })`Advisory — not scored: ${emptyHeaders} table(s) mark a header row whose cells are all empty — the structure is there, so this is not counted against your grade, but screen readers announce no header for those columns. Type a label into each header cell.`,
    );
  }
  // Nested tables: reported, never scored (2026-08-29 — same rule as the
  // PDF path since v1.131.0: properly built nesting is still determinable).
  if (a.tables.some((t) => t.hasNestedTable)) {
    findings.push(
      fd("docx.table_markup.nested_tables")(
        "Advisory — not scored: nested tables were found — your grade is not affected, but they are hard for screen readers to navigate. Flatten them where possible.",
      ),
    );
  }
  const mergedTotal = a.tables.reduce((sum, t) => sum + (t.mergedCellCount ?? 0), 0);
  if (mergedTotal > 0) {
    findings.push(
      fd("docx.table_markup.merged_cells", {
        count: mergedTotal,
      })`Note — not scored: ${mergedTotal} merged cell(s) across the table(s). Merged and split cells can confuse screen-reader navigation (Microsoft's own checker flags them); whether they harm depends on placement — review manually.`,
    );
  }
  if ((a.emptyTableRowCount ?? 0) > 0) {
    findings.push(
      fd("docx.table_markup.empty_rows", {
        count: a.emptyTableRowCount,
      })`Note — not scored: ${a.emptyTableRowCount} entirely empty table row(s) — blank rows used for spacing are announced as empty rows a screen reader has to sit through. Use cell padding or table spacing instead.`,
    );
  }
  findings.push(...docxTypedTableNote(a));
  return docxCategory(
    "table_markup",
    "Table Markup",
    DOCX.SCORING_WEIGHTS.table_markup,
    clamp100(score),
    findings,
    "A designated header row lets screen readers announce the relevant header as a user moves across a data table's cells.",
    [DOCX_HELP.tables],
  );
}

function scoreDocxLinks(a: DocxAnalysis): CategoryResult {
  if (a.links.length === 0) {
    return docxCategory(
      "link_quality",
      "Link Quality",
      DOCX.SCORING_WEIGHTS.link_quality,
      null,
      [fd("docx.link_quality.no_links")("No hyperlinks were found.")],
      "Link text should describe the destination. Vague phrases like 'click here' are unhelpful out of context.",
      [DOCX_HELP.links],
      false,
    );
  }
  // THE PDF PATH'S DOCTRINE, APPLIED AT LAST (2026-08-31). The 2026-08-29
  // legal-only sweep stopped the PDF scorer penalising weak link TEXT — 2.4.4
  // is satisfied by the text together with its context, which no text-only
  // check can weigh — but the three Office scorers were not swept, under a
  // comment in scoring/common.ts claiming they applied "the identical
  // doctrine". They did not: a Word document with two "click here" links
  // scored link_quality 0, Critical, capping the whole file at D, with the
  // verdict naming NO criterion at all — against a public promise that every
  // finding names the WCAG rule behind it. Neither corpus gate could see it:
  // legal-basis needs a control document with weak link text (none had one)
  // and best-practice-basis needs a failing criterion (there was none).
  //
  // Only an UNNAMED link is scored now: no text at all is a link with no
  // accessible name, which WCAG 4.1.2 (Level A) forbids outright, with no
  // context to weigh. Vague text is reported and never counted.
  const unnamed = a.links.filter((l) => classifyLinkText(l.text) === "unnamed");
  const vague = a.links.filter((l) => classifyLinkText(l.text) === "vague");
  const rawUrls = a.links.filter((l) => classifyLinkText(l.text) === "rawUrl");
  const score = shareScore(a.links.length - unnamed.length, a.links.length);
  const findings = [
    fd("docx.link_quality.links_assessed", {
      count: unnamed.length,
      total: a.links.length,
    })`${a.links.length} link(s) found; ${unnamed.length} with no link text at all.`,
  ];
  if (unnamed.length > 0) {
    findings.push(
      fd("docx.link_quality.links_unnamed", {
        count: unnamed.length,
        total: a.links.length,
      })`${unnamed.length} link(s) have no link text, so a screen reader announces the link with nothing to identify it. In Word: select the link → Insert → Link, and type a descriptive phrase in "Text to display".`,
    );
    findings.push(
      ...officeWhereFindings(
        "docx",
        "link_quality",
        unnamed.map((l) => ({
          kind: "link" as const,
          ...(l.url ? { url: l.url } : {}),
          ...(l.section ? { section: l.section } : {}),
          ...(l.location ? { part: l.location } : {}),
        })),
      ),
    );
  }
  if (vague.length > 0) {
    findings.push(
      fd("docx.link_quality.vague_text", {
        count: vague.length,
      })`Advisory — not scored against you: ${vague.length} link(s) use non-descriptive text (${vague
        .slice(0, 5)
        .map((l) => `"${l.text.trim()}"`)
        .join(
          ", ",
        )}). WCAG 2.4.4 lets the surrounding sentence supply a link's purpose, which an automated check cannot weigh, so this never affects your grade — but a descriptive phrase reads better in a screen reader's list of links.`,
    );
  }
  if (rawUrls.length > 0) {
    findings.push(
      fd("docx.link_quality.raw_urls", {
        count: rawUrls.length,
      })`Advisory — not scored against you: ${rawUrls.length} link(s) show the raw URL as their visible text. This satisfies WCAG 2.4.4 (the destination is determinable), but a descriptive label reads better in a screen reader's list of links.`,
    );
  }
  return docxCategory(
    "link_quality",
    "Link Quality",
    DOCX.SCORING_WEIGHTS.link_quality,
    clamp100(score),
    findings,
    "Screen-reader users often navigate by pulling up a list of links out of context, so each link's text must describe where it goes.",
    [DOCX_HELP.links],
  );
}

function scoreDocxContrast(a: DocxAnalysis): CategoryResult {
  const { checkedRuns, unresolvedRuns, failing } = a.contrast;
  if (checkedRuns === 0) {
    return docxCategory(
      "color_contrast",
      "Color Contrast",
      DOCX.SCORING_WEIGHTS.color_contrast,
      null,
      [
        unresolvedRuns > 0
          ? fd("docx.color_contrast.colors_unresolved", {
              count: unresolvedRuns,
            })`${unresolvedRuns} text run(s) take a color that cannot be read from the file — Word's automatic color, or one a table style may set — so contrast could not be evaluated automatically — review manually. (Colors set on the text, by the theme, or by a text style ARE checked.)`
          : fd("docx.color_contrast.nothing_checkable")(
              "No text with a resolvable color (explicit or theme-based) was found to evaluate.",
            ),
      ],
      "Text must contrast enough with its background (≥4.5:1 normal, ≥3:1 large). Word stores the color of text on the text itself, in the theme, or in a style, and each is checked.",
      [DOCX_HELP.contrast],
      unresolvedRuns > 0,
    );
  }
  let score = Math.round(((checkedRuns - failing.length) / checkedRuns) * 100);
  const findings = [
    fd("docx.color_contrast.runs_checked", {
      count: failing.length,
      total: checkedRuns,
    })`${checkedRuns} colored text run(s) checked; ${failing.length} below the WCAG minimum.`,
  ];
  if (unresolvedRuns > 0) {
    findings.push(
      fd("docx.color_contrast.some_colors_unresolved", {
        count: unresolvedRuns,
      })`${unresolvedRuns} additional run(s) take a color that cannot be read from the file (Word's automatic color, or one a table style may set) — review those manually.`,
    );
  }
  if (failing.length > 0) {
    score = Math.min(score, 85);
    const worst = failing.reduce((x, y) => (x.ratio < y.ratio ? x : y));
    findings.push(
      fd(
        "docx.color_contrast.lowest_ratio",
      )`Lowest contrast ${worst.ratio}:1 (${worst.foreground} on ${worst.background}). Needs ≥4.5:1 (≥3:1 for large text).`,
    );
    const styled = failing.filter((f) => f.fromStyle).length;
    if (styled > 0) {
      findings.push(
        fd("docx.color_contrast.color_from_style", {
          count: styled,
          total: failing.length,
        })`Fix: ${styled} of the ${failing.length} low-contrast run(s) take their color from a style, so changing the style fixes every place it is used. In Word: click in the text → Home → Styles, where its style is highlighted → right-click the style → Modify → choose a darker font color.`,
      );
    }
  }
  return docxCategory(
    "color_contrast",
    "Color Contrast",
    DOCX.SCORING_WEIGHTS.color_contrast,
    clamp100(score),
    findings,
    "Low-contrast text is hard to read for low-vision users. Word stores its text colors, so contrast is machine-checkable for .docx (unlike PDF).",
    [DOCX_HELP.contrast],
  );
}

function scoreDocxLists(a: DocxAnalysis): CategoryResult {
  const { realListItems, manualBulletParagraphs } = a.lists;
  const total = realListItems + manualBulletParagraphs;
  if (total === 0) {
    return docxCategory(
      "list_structure",
      "List Structure",
      DOCX.SCORING_WEIGHTS.list_structure,
      null,
      [fd("docx.list_structure.no_lists")("No lists were found.")],
      "Real list formatting (the Bullets/Numbering buttons) lets screen readers announce list structure and item counts. Manually-typed bullets do not.",
      [DOCX_HELP.overview],
      false,
    );
  }
  let score = Math.round((realListItems / total) * 100);
  const findings = [
    fd("docx.list_structure.list_items_census", {
      count: manualBulletParagraphs,
      total: total,
    })`${realListItems} real list item(s); ${manualBulletParagraphs} manually-typed bullet/number paragraph(s).`,
  ];
  if (manualBulletParagraphs > 0) {
    // Capped at 85 so any typed bullet is a finding; floored at the Moderate
    // band (TYPED_LIST_FLOOR, 2026-10-05) so a list typed entirely by hand —
    // every word present and in order — is never Critical.
    score = Math.max(TYPED_LIST_FLOOR, Math.min(score, 85));
    findings.push(
      fd("docx.list_structure.typed_bullets", {
        count: manualBulletParagraphs,
        total: total,
      })`${manualBulletParagraphs} paragraph(s) use typed bullets or numbers instead of Word's list formatting. Use the Bullets/Numbering buttons so the list is announced as a list.`,
    );
  }
  return docxCategory(
    "list_structure",
    "List Structure",
    DOCX.SCORING_WEIGHTS.list_structure,
    clamp100(score),
    findings,
    "Screen readers announce 'list, N items' and each item's position only for real Word lists — not for hand-typed bullet characters.",
    [DOCX_HELP.overview],
  );
}

function scoreDocxReadingOrder(a: DocxAnalysis): CategoryResult {
  const floating = a.floatingObjectCount ?? 0;
  const findings =
    floating > 0
      ? [
          fd("docx.reading_order.floating_objects", {
            count: floating,
          })`${floating} floating (anchored) object(s) were found — their reading position is set by anchoring, not the text flow, so verify each is announced where a reader expects it (v1.95.0 census). Inline objects follow the flow and are fine.`,
          fd("docx.reading_order.floating_objects_check_by_hand")(
            "Word's linear flow preserves the order of ordinary paragraphs; the floating objects above are the part to check by hand.",
          ),
        ]
      : [
          fd("docx.reading_order.no_floating_objects")(
            "No floating (anchored) objects were found in the document body — body content follows Word's linear flow, which preserves reading order. Headers/footers and text-box internals are still worth a manual glance.",
          ),
        ];
  return docxCategory(
    "reading_order",
    "Reading Order",
    0,
    null,
    findings,
    "Reading order determines the sequence assistive technology reads content. Word's linear flow usually preserves it; floating/anchored objects are counted and disclosed for manual review.",
    [DOCX_HELP.overview],
    true,
  );
}

function scoreDocxForms(a: DocxAnalysis): CategoryResult {
  // v1.95.0: evidence-based instead of an unconditional "uncommon" claim —
  // content controls and legacy fields are DETECTED and disclosed; their
  // label/accessibility semantics still are not machine-assessed.
  const controls = (a.contentControlCount ?? 0) + (a.legacyFieldCount ?? 0);
  const findings =
    controls > 0
      ? [
          fd("docx.form_accessibility.controls_detected", {
            count: controls,
          })`${a.contentControlCount ?? 0} content control(s) and ${a.legacyFieldCount ?? 0} legacy form field(s) were detected. Whether each is labeled and reachable is not automatically assessed — verify with Word's own Accessibility Checker and a screen reader.`,
        ]
      : [
          fd("docx.form_accessibility.no_controls")(
            "No form controls were detected in the document body (interactive content controls and legacy form fields are both checked). Interactive form semantics are not automatically assessed in this version.",
          ),
        ];
  return docxCategory(
    "form_accessibility",
    "Form Accessibility",
    0,
    null,
    findings,
    "Interactive form fields need accessible labels. Word forms (content controls or legacy fields) are detected and disclosed here; their accessibility is not scored automatically.",
    [DOCX_HELP.overview],
    true,
  );
}

function buildDocxCategories(a: DocxAnalysis): CategoryResult[] {
  const categories = [
    scoreDocxText(a),
    scoreDocxTitleLanguage(a),
    scoreDocxHeadings(a),
    scoreDocxAltText(a),
    scoreDocxTables(a),
    scoreDocxContrast(a),
    scoreDocxLists(a),
    scoreDocxLinks(a),
    scoreDocxReadingOrder(a),
    scoreDocxForms(a),
  ];
  applyWcagCriteria(categories);
  // A perfect category that still reported something says so (v1.149.0).
  applyAdvisorySeverity(categories);
  return categories;
}

/**
 * Score a Word (.docx) document. Produces the same ScoringResult shape as
 * scoreDocument (PDF), minus the PDF-only pdfUa/adobeParity signals, so it
 * flows through the existing report UI unchanged.
 */
export function scoreDocx(analysis: DocxAnalysis): ScoringResult {
  return withFindingDetails("docx", () => scoreDocxUncoded(analysis));
}

function scoreDocxUncoded(analysis: DocxAnalysis): ScoringResult {
  const categories = buildDocxCategories(analysis);
  const warnings: string[] = [];
  // analysis.parse is absent on hand-built and older payloads — read as ok.
  if (analysis.parse && !analysis.parse.documentOk) {
    warnings.push(UNREAD_BODY_WARNING);
    withholdUnreadCategories(
      categories,
      // Everything read from document.xml. Title & Language comes from the
      // properties and styles parts, which have their own parse guards.
      new Set(categories.map((c) => c.id).filter((id) => id !== "title_language")),
      "the document's body (word/document.xml)",
      "docx",
    );
  }
  const conformance = evaluateDocxConformance(analysis);
  const aggregate = aggregateScore(categories, false, "strict", conformance, "Word document");
  return {
    overallScore: aggregate.overallScore,
    grade: aggregate.grade,
    isScanned: false,
    executiveSummary: aggregate.executiveSummary,
    categories,
    warnings,
    scoringMode: "strict",
    scoreProfiles: {
      strict: aggregate.profile,
      remediation: aggregate.profile,
    },
    conformance,
    // pdfUa and adobeParity are intentionally omitted — PDF-only signals.
  };
}
