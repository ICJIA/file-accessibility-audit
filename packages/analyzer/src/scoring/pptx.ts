/**
 * PPTX (PowerPoint) scoring — extracted verbatim from scorer.ts in the
 * v1.34.0 structural split. scorer.ts re-exports scorePptx from here so no
 * other file's imports need to change.
 */
import { PPTX } from "#config";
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
import type { PptxAnalysis } from "../pptxService.js";
import {
  getGrade,
  getSeverity,
  classifyLinkText,
  clamp100,
  aggregateScore,
  applyAdvisorySeverity,
  applyWcagCriteria,
  judgeDeclaredLanguage,
  officeLanguageFindings,
  type ScoringResult,
  placeholderAltFinding,
  fd,
  withFindingDetails,
  officeWhereFindings,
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
  emptyTextBox?: boolean;
}): OfficeLocation => ({
  kind: "image",
  ...(i.slide ? { slide: i.slide } : {}),
  ...(i.sheet ? { sheet: i.sheet } : {}),
  ...(i.cell ? { cell: i.cell } : {}),
  ...(i.name ? { name: i.name } : {}),
  ...(i.section ? { section: i.section } : {}),
  ...(i.location ? { part: i.location } : {}),
  ...(i.drawnShape ? { drawn: true } : {}),
  ...(i.emptyTextBox ? { textBox: true } : {}),
});

import { drawnShapeFinding } from "../ooxml.js";
import { evaluatePptxConformance } from "./conformance.js";
import { withholdUnreadCategories, UNREAD_BODY_WARNING } from "./docx.js";

// ===========================================================================
// PPTX (POWERPOINT) SCORING
// ===========================================================================
// Maps a PptxAnalysis onto the same CategoryResult model the PDF/DOCX
// pipelines use, then reuses the shared aggregateScore / generateSummary /
// applyWcagCriteria helpers and the PPTX conformance gate. The PDF and DOCX
// paths above are untouched.

const PPTX_HELP = {
  overview: {
    label: "Microsoft: Make your PowerPoint presentations accessible",
    url: "https://support.microsoft.com/en-us/office/make-your-powerpoint-presentations-accessible-to-people-with-disabilities-6f7772b2-2f33-4bd2-8ca7-dae3b2b3ef25",
  },
  altText: {
    label: "Microsoft: Add alt text to images",
    url: "https://support.microsoft.com/en-us/office/add-alternative-text-to-a-shape-picture-chart-smartart-graphic-or-other-object-44989b2a-903c-4d9a-b742-6a75b451c669",
  },
  slideTitles: {
    label: "Microsoft: Title a slide",
    url: "https://support.microsoft.com/en-us/office/title-a-slide-c5286802-495a-4b47-a8ae-212fb8a7dc74",
  },
  contrast: {
    label: "WebAIM: Contrast Checker",
    url: "https://webaim.org/resources/contrastchecker/",
  },
} as const;

function pptxCategory(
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

function scorePptxText(a: PptxAnalysis): CategoryResult {
  // EVIDENCE-BASED, as Excel's has been since v1.95.0 (2026-11-12) — see
  // scoreDocxText. A deck whose visible slides hold pictures and not one
  // word of text does not get "fully extractable, selectable text"; a deck
  // with any text, however image-heavy, is unchanged. (textCharCount is
  // absent on older payloads, which keep the old reading.)
  // PICTURES OF SLIDES (2026-12-22, owner decision) — see scoreDocxText.
  if (a.pictureSlides?.length) {
    const n = a.pictureSlides.length;
    const total = a.slides.filter((s) => !s.hidden && !s.unparsed).length;
    const shown = a.pictureSlides.slice(0, 12).join(", ");
    const more = n > 12 ? `, and ${n - 12} more` : "";
    return pptxCategory(
      "text_extractability",
      "Text Extractability",
      PPTX.SCORING_WEIGHTS.text_extractability,
      0,
      [
        fd("pptx.text_extractability.slides_are_images", {
          count: n,
          total,
        })`${n} of this presentation's ${total} slide(s) ${n === 1 ? "is a picture of a slide" : "are pictures of slides"} (slide${n === 1 ? "" : "s"} ${shown}${more}): one picture covers the slide, with no title and nothing typed on it. A screen reader cannot read the words in a picture, and they cannot be searched, selected or enlarged as text.`,
        fd("pptx.text_extractability.slides_are_images_alt_note")(
          "A description on the picture does not change this: a short description cannot stand in for a slide of words. If a picture really is a single photograph, map or chart with nothing to read in it, describe it, give the slide a title, and it is fine.",
        ),
        fd("pptx.text_extractability.slides_are_images_fix")(
          "How to fix: use the original presentation if you can find it — it has the real text. If only the pictures exist, give each slide a layout with a title (Home → Layout → Title and Content), type the words from the picture into the title and text boxes, and delete the picture.",
        ),
      ],
      "PowerPoint normally stores real text screen readers can always read. Here the words are inside pictures, so there is almost nothing for a screen reader to read.",
      [PPTX_HELP.overview],
    );
  }
  if (a.textCharCount === 0 && a.images.length > 0) {
    return pptxCategory(
      "text_extractability",
      "Text Extractability",
      PPTX.SCORING_WEIGHTS.text_extractability,
      null,
      [
        fd("pptx.text_extractability.no_text")(
          "No text was found on this presentation's visible slides, so the usual PowerPoint guarantee — extractable, selectable text — does not apply here.",
        ),
        fd("pptx.text_extractability.images_only_content", {
          count: a.images.length,
        })`${a.images.length} image(s) make up its content. If they are pictures of slides or of text, a screen reader gets nothing from them — type the text onto the slides, or give each image alt text that carries what it says.`,
        fd("pptx.text_extractability.not_assessed")(
          "Text extractability was not assessed for this presentation.",
        ),
      ],
      "PowerPoint normally stores real text screen readers can always read; this presentation's visible slides have no text at all, so that guarantee could not be confirmed.",
      [PPTX_HELP.overview],
      true,
    );
  }
  return pptxCategory(
    "text_extractability",
    "Text Extractability",
    PPTX.SCORING_WEIGHTS.text_extractability,
    100,
    [
      fd("pptx.text_extractability.text_extractable")(
        "PowerPoint slides contain fully extractable, selectable text — unlike a scanned image, the content is always available to assistive technology.",
      ),
    ],
    "PowerPoint normally stores real text, which screen readers can read. This check looks for the exceptions: a presentation with no text at all, or one made of pictures of slides. Neither was found here. The remaining categories assess how well the text is structured.",
    [PPTX_HELP.overview],
  );
}

function scorePptxTitleLanguage(a: PptxAnalysis): CategoryResult {
  let score = 0;
  const findings: string[] = [];
  if (a.metadata.title) {
    // F25 IN POWERPOINT TOO (2026-10-05) — see scoreDocxTitleLanguage. Most
    // often PowerPoint's own default, "PowerPoint Presentation", which every
    // deck made from a template carrying it inherits.
    const shape = classifyTitleShape(a.metadata.title);
    findings.push(
      fd("pptx.title_language.title_present")`Presentation title: "${a.metadata.title}"`,
    );
    if (shape === "tool-generated") {
      score += 25;
      findings.push(
        fd("pptx.title_language.title_tool_generated")(
          "The title is a filename or tool-generated string rather than a descriptive title — screen readers announce it as the presentation name, so partial credit only.",
        ),
      );
      findings.push(
        fd("pptx.title_language.title_tool_generated_fix")(
          'How to fix: In PowerPoint: File → Info → Properties → Title — replace it with a descriptive title (e.g., "2024 Program Results").',
        ),
      );
    } else {
      score += 50;
      if (shape === "filename-shaped") {
        findings.push(
          fd(
            "pptx.title_language.title_filename_shaped",
          )`Advisory — not scored: the title "${a.metadata.title}" reads like a filename or export string (underscores, hyphen chains, a timestamp or hash) but still names the presentation, so WCAG 2.4.2 is satisfied as far as a machine can tell — whether it describes the presentation well is a judgment for a person. Consider replacing it with a plain-language title (File → Info → Properties → Title).`,
        );
      }
    }
  } else if (a.parse?.coreState === "unparseable") {
    // The guard Word has had since 2026-09-01 (2026-10-05): a properties part
    // that cannot be parsed says nothing about the title, so this half is not
    // scored — "could not be read" is never "missing".
    score += 50;
    findings.push(
      fd("pptx.title_language.title_unreadable")(
        "The presentation's title could not be read — the file's core-properties part is unparseable, so this half is not scored.",
      ),
    );
  } else {
    findings.push(
      // "The file's title, not a slide's title" (2026-11-16): a reader saw this
      // scored finding and, further down, the unscored slide-title advisory,
      // and could not tell whether they were one issue or two. They are two.
      // The opening words are matched by the action plan and the fix-time
      // chip (apps/web utils/actionPlan.ts, fixTime.ts) — keep them.
      fd("pptx.title_language.title_missing")(
        "No presentation title is set in the file's properties. This is the title of the whole file — not a slide's title, which is reported separately under Slide Titles. In PowerPoint: File → Info → Properties → Title. Why it matters: when the file is open, screen readers such as NVDA and JAWS read its file name, but the Title is what a PDF or web page made from this deck uses as its title — the name a screen reader announces there — and the U.S. Access Board's testing baseline requires a Title in every document. It is a one-minute fix. On a Mac: File → Properties → Summary → Title.",
      ),
    );
  }
  if (a.metadata.language) {
    // PDF's two language checks (2026-10-05) — see scoreDocxTitleLanguage.
    // PowerPoint stamps a language on every run, so the declared-elsewhere
    // guard reads the runs themselves.
    const verdict = judgeDeclaredLanguage(a.metadata.language, a);
    if (verdict.kind === "ok") {
      score += 50;
      findings.push(
        fd(
          "pptx.title_language.language_declared",
        )`Presentation language: ${a.metadata.language}${a.languageFromText ? " (declared on the text itself — the presentation sets no default language)" : ""}`,
      );
    } else {
      score += 25;
      findings.push(
        ...officeLanguageFindings(
          verdict,
          a.metadata.language,
          "presentation",
          "In PowerPoint: select the text — in View → Outline View, click in the outline and press Ctrl+A (⌘A on a Mac) to select every slide's title and body text; text boxes and tables are selected on their own slides — then Review → Language → Set Proofing Language → choose the language the slides are written in → OK, and save.",
        ),
      );
    }
  } else {
    findings.push(
      fd("pptx.title_language.language_missing")(
        "No default presentation language is declared, and none is declared on most of the text. In PowerPoint: select the text — in View → Outline View, click in the outline and press Ctrl+A (⌘A on a Mac) to select every slide's title and body text; text boxes and tables are selected on their own slides — then Review → Language → Set Proofing Language → choose the language → OK, and save. It tells screen readers which pronunciation rules to use.",
      ),
    );
  }
  return pptxCategory(
    "title_language",
    "Title & Language",
    PPTX.SCORING_WEIGHTS.title_language,
    score,
    findings,
    "A meaningful presentation title and a declared language are announced by screen readers when the file opens. Both come from the PowerPoint file's properties.",
    [PPTX_HELP.overview],
  );
}

function scorePptxSlideTitles(a: PptxAnalysis): CategoryResult {
  if (a.slides.length === 0) {
    return pptxCategory(
      "slide_titles",
      "Slide Titles",
      PPTX.SCORING_WEIGHTS.slide_titles,
      null,
      [fd("pptx.slide_titles.no_slides")("No slides were found.")],
      "Every slide needs a title placeholder so screen-reader users can tell slides apart and jump directly to one — PowerPoint's equivalent of a heading. This presentation has no slides to assess.",
      [PPTX_HELP.slideTitles],
      false,
    );
  }

  // Hidden slides are not presented — they neither need titles nor belong in
  // the outline judgment.
  // A slide that could not be read is neither titled nor untitled.
  const visible = a.slides.filter((s) => !s.hidden && !s.unparsed);
  const hiddenCount = a.slides.filter((s) => s.hidden).length;
  const untitled = visible.filter((s) => !s.title);
  const titleGroups = new Map<string, number[]>();
  for (const s of visible) {
    if (!s.title) continue;
    const idx = titleGroups.get(s.title) ?? [];
    idx.push(s.index);
    titleGroups.set(s.title, idx);
  }
  const duplicateGroups = [...titleGroups.entries()].filter(([, idx]) => idx.length > 1);

  // NOT SCORED (2026-08-29, the legal-only sweep). This file's own
  // conformance gate has always ruled that a missing slide title is "not a
  // confirmed WCAG violation on its own" — a slide can carry its heading in
  // a body placeholder — and the score must now follow the same rule the
  // gate does. Reported loudly, counted never.
  //
  // A TYPED heading is the other case, and it IS scored (2026-08-31). Where a
  // slide has no title placeholder but does carry a short, explicitly large
  // or bold line in a floating text box, the heading EXISTS and is simply not
  // marked up — structure conveyed by presentation alone, which is WCAG 1.3.1
  // Level A, the same failure Word has scored since the start. The two
  // questions are different: "must a slide have a heading?" is 2.4.10, Level
  // AAA and outside the legal bar; "is the heading it visibly has marked up?"
  // is 1.3.1 and squarely inside it. PowerPoint had no answer to the second
  // at all until now — a real Level A failure the report never mentioned.
  const fakeHeadings = a.fakeHeadings ?? [];
  // ONE IS A TITLE (2026-10-05) — the rule PDF and Word apply
  // (VISUAL_HEADINGS_FOR_FAILURE): with no heading markup anywhere — here,
  // no visible slide with a title — one typed heading is the deck's title,
  // and two or more are sections. A typed heading BESIDE titled slides is
  // still that slide's unmarked heading, and still scored. The conformance
  // gate's typed-heading rule mirrors this expression exactly.
  const titledSlides = visible.filter((s) => s.title).length;
  const loneTitle =
    titledSlides === 0 &&
    fakeHeadings.length > 0 &&
    fakeHeadings.length < VISUAL_HEADINGS_FOR_FAILURE;
  let score = 100;
  if (fakeHeadings.length > 0 && !loneTitle) {
    // Word's exact formula (2026-10-05, user decision): with no titled slide
    // anywhere, the deck's sections exist only visually — the outline is
    // missing entirely, the defect Word scores 30 and PDF 0, both Critical.
    // Beside titled slides, each typed heading is one unmarked section: 15
    // points apiece, capped at 40, as in Word. This capped at 40 in both
    // cases until then, so two typed headings in an untitled deck read Minor.
    // A few titled slides do not rescue an unmarked outline (2026-11-12) —
    // OVERWHELMED_HEADINGS_* in packages/shared; PDF and Word agree.
    score =
      titledSlides === 0 || headingsOverwhelmed(titledSlides, fakeHeadings.length)
        ? OVERWHELMED_HEADINGS_SCORE
        : 100 - Math.min(40, fakeHeadings.length * 15);
  }
  const findings: string[] = [];

  if (loneTitle) {
    const f = fakeHeadings[0];
    findings.push(
      fd("pptx.slide_titles.lone_typed_heading", {
        pages: [f.slide],
      })`Advisory — not scored: slide ${f.slide} has its heading typed into a text box ("${f.text.slice(0, 80).replace(/"/g, "'")}") rather than the slide's title placeholder. No slide in this deck has a title, and a single title does not make sections, so it is not scored — but moving it into the title placeholder still gives screen-reader users the slide's title. In PowerPoint: Home → Layout → pick a layout with a Title, then move the text into the title placeholder.`,
    );
  } else if (fakeHeadings.length > 0) {
    const nums = fakeHeadings.map((f) => f.slide).join(", ");
    findings.push(
      fd("pptx.slide_titles.typed_headings", {
        count: fakeHeadings.length,
        pages: fakeHeadings.map((f) => f.slide),
      })`Slide${fakeHeadings.length > 1 ? "s" : ""} ${nums} ${
        fakeHeadings.length > 1 ? "have" : "has"
      } a heading typed into an ordinary text box instead of the slide's title placeholder — it looks like a heading and is not one, so assistive technology cannot announce it as the slide's title or navigate to it. In PowerPoint: Home → Layout → pick a layout with a Title, then move the text into the title placeholder (or View → Outline View and type it there). Quicker: select the text box, then Review → Check Accessibility → Slide Title ▾ → Set as Slide Title.`,
    );
    if (headingsOverwhelmed(titledSlides, fakeHeadings.length)) {
      findings.push(
        fd("pptx.slide_titles.headings_overwhelmed", {
          count: fakeHeadings.length,
          total: titledSlides + fakeHeadings.length,
        })(
          overwhelmedHeadingsFinding(titledSlides, fakeHeadings.length, {
            real: "titled slide(s)",
            lookalike: "heading(s) typed into ordinary text boxes",
          }),
        ),
      );
    }
    findings.push(
      fd(
        "pptx.slide_titles.typed_heading_list_heading",
      )`--- Text Boxes Styled Like Slide Titles ---`,
    );
    for (const f of fakeHeadings.slice(0, 10)) {
      findings.push(
        fd("pptx.slide_titles.typed_heading_list_item", {
          pages: [f.slide],
        })`  Slide ${f.slide}: "${f.text.slice(0, 80)}"`,
      );
    }
  }
  if (untitled.length > 0) {
    const nums = untitled.map((s) => s.index).join(", ");
    findings.push(
      fd("pptx.slide_titles.untitled_slides", {
        count: untitled.length,
        pages: untitled.map((s) => s.index),
      })`Advisory — not scored: slide${untitled.length > 1 ? "s" : ""} ${nums} ${
        untitled.length > 1 ? "have" : "has"
      } no slide title — your grade is not affected (no WCAG 2.1 A/AA criterion requires a heading to exist; that is 2.4.10 Section Headings, Level AAA), but titled slides give screen-reader users a navigable outline. This is the slide's own title, not the presentation's title in the file's properties, which is scored under Title & Language. In PowerPoint: use the Outline view (View → Outline View) or a layout with a title placeholder.`,
    );
  }

  // NOT SCORED (2026-08-29, the legal-only sweep): whether two identically
  // titled slides "describe their purpose" (2.4.6) is a judgment about the
  // slides' content that no automated check can make — a deck can honestly
  // have two "Q3 results" slides. Reported, never counted. So are MISSING
  // titles: `const score = 100` above. (This comment asserted the opposite
  // until 2026-08-31 — it described pre-v1.136 behaviour and contradicted the
  // code six lines above it.)
  if (duplicateGroups.length > 0) {
    for (const [title, idx] of duplicateGroups) {
      findings.push(
        fd("pptx.slide_titles.duplicate_title", {
          count: idx.length,
          pages: idx,
        })`Advisory — not scored: ${idx.length} slides share the title "${title}" — your grade is not affected, but a distinct, descriptive title on each slide lets screen-reader users tell them apart in the outline.`,
      );
    }
  }

  if (hiddenCount > 0) {
    findings.push(
      fd("pptx.slide_titles.hidden_slides_excluded_from_titles", {
        count: hiddenCount,
      })`${hiddenCount} hidden slide(s) were excluded from title judgment.`,
    );
    // The whole slide, not only its title (2026-11-12) — Excel's hidden-sheet
    // disclosure, for slides.
    findings.push(
      fd("pptx.slide_titles.hidden_slides_excluded", {
        count: hiddenCount,
      })`Note: ${hiddenCount} hidden slide(s) were excluded from this audit — hidden slides are not presented to any reader, so their images, tables, links, lists, and colors do not drive findings. If a hidden slide will be shown or shared, unhide it and check the presentation again.`,
    );
  }
  if ((a.hiddenObjectCount ?? 0) > 0) {
    findings.push(
      fd("pptx.slide_titles.hidden_objects_excluded", {
        count: a.hiddenObjectCount,
      })`Note: ${a.hiddenObjectCount} hidden object(s) on visible slides were left out of this audit — nobody is shown them and screen readers do not read them. To see them: Home → Arrange → Selection Pane, where a hidden object has a crossed-out or closed eye. If you show one again, check the presentation again.`,
    );
  }
  if (untitled.length === 0 && duplicateGroups.length === 0) {
    findings.push(
      fd("pptx.slide_titles.all_distinct", {
        count: visible.length,
      })`All ${visible.length} visible slide(s) have a distinct title.`,
    );
  }
  if (a.allSlidesHidden) {
    // Nothing but hidden slides (2026-11-12): they are the whole deck, so
    // they were checked — see pptxService.
    findings.push(
      fd("pptx.slide_titles.all_slides_hidden", {
        count: a.slides.length,
      })`All ${a.slides.length} slide(s) in this presentation are hidden. With no visible slide to judge, the hidden slides were checked as they are — unhide the slides that will be presented (right-click the slide → Unhide Slide) and check the presentation again.`,
    );
  }

  return pptxCategory(
    "slide_titles",
    "Slide Titles",
    PPTX.SCORING_WEIGHTS.slide_titles,
    clamp100(score),
    findings,
    "Each slide's title placeholder lets screen-reader users tell slides apart in the outline and jump directly to one — PowerPoint's equivalent of a heading.",
    [PPTX_HELP.slideTitles],
  );
}

function scorePptxAltText(a: PptxAnalysis): CategoryResult {
  if (a.images.length === 0) {
    return pptxCategory(
      "alt_text",
      "Alt Text on Images",
      PPTX.SCORING_WEIGHTS.alt_text,
      null,
      [fd("pptx.alt_text.no_images")("No images were found.")],
      "Every meaningful image, chart, or graphic needs alternative text describing it for screen-reader users. Decorative images should be marked decorative instead.",
      [PPTX_HELP.altText],
      false,
    );
  }
  const nonDecorative = a.images.filter((i) => !i.decorative);
  if (nonDecorative.length === 0) {
    // N/A, matching DOCX: nothing to assess — a vacuous 100 lifted the
    // weighted average as a reward for absence.
    return pptxCategory(
      "alt_text",
      "Alt Text on Images",
      PPTX.SCORING_WEIGHTS.alt_text,
      null,
      [
        fd("pptx.alt_text.all_decorative")(
          "All images are marked decorative, so none require alt text.",
        ),
      ],
      "Every meaningful image, chart, or graphic needs alternative text describing it for screen-reader users. Decorative images should be marked decorative instead.",
      [PPTX_HELP.altText],
      false,
    );
  }
  const missing = nonDecorative.filter((i) => !i.altText);
  // shareScore (packages/shared, 2026-10-05) — the one rule in every format.
  // This rounded and capped at 85, a convention PDF never adopted.
  const score = shareScore(nonDecorative.length - missing.length, nonDecorative.length);
  const findings = [
    fd("pptx.alt_text.images_with_alt", {
      count: nonDecorative.length - missing.length,
      total: nonDecorative.length,
    })`${nonDecorative.length - missing.length} of ${nonDecorative.length} meaningful image(s) have alt text.`,
  ];
  if (missing.length > 0) {
    findings.push(
      fd("pptx.alt_text.images_missing_alt", {
        count: missing.length,
        total: nonDecorative.length,
      })`${missing.length} image(s) are missing alt text. In PowerPoint: right-click each image → View Alt Text (some versions call it Edit Alt Text) and add a description.`,
    );
    findings.push(...officeWhereFindings("pptx", "alt_text", missing.map(imagePlace)));
    const placeholders = placeholderAltFinding(missing);
    if (placeholders) findings.push(fd("pptx.alt_text.placeholder_alt")(placeholders));
    // An empty text box is told apart from other drawn shapes (2026-12-08):
    // the usual fix is to type in it or delete it, not to describe it.
    const boxes = missing.filter((i) => i.emptyTextBox).length;
    if (boxes > 0) {
      findings.push(
        fd("pptx.alt_text.empty_text_boxes", {
          count: boxes,
        })`${boxes} of them ${boxes === 1 ? "is an empty text box" : "are empty text boxes"} — a box with a fill or an outline and nothing typed in it. People who see the slide see a box; a screen reader finds an object with no text and no description, and cannot tell its user what it is or whether something is missing. If it is left over, delete it: click its edge and press Delete (Home → Arrange → Selection Pane lists every object on the slide and shows the ones that are hard to click). If text belongs in it, type the text. If the box is only there to be looked at (a panel, a frame, a colored band), right-click its edge → View Alt Text → Mark as decorative. If it is a space for people to write in on a printed handout, describe it instead, for example "Space to write your answer".`,
      );
    }
    const drawnShapes = drawnShapeFinding(
      missing.filter((i) => !i.emptyTextBox),
      "PowerPoint",
    );
    if (drawnShapes) findings.push(fd("pptx.alt_text.drawn_shapes")(drawnShapes));
  }
  return pptxCategory(
    "alt_text",
    "Alt Text on Images",
    PPTX.SCORING_WEIGHTS.alt_text,
    clamp100(score),
    findings,
    "Screen readers announce an image's alt text in place of the image. Without it, the image's information is lost.",
    [PPTX_HELP.altText],
  );
}

function scorePptxReadingOrder(a: PptxAnalysis): CategoryResult {
  const visible = a.slides.filter((s) => !s.hidden && !s.unparsed);
  const titled = visible.filter((s) => s.title);
  // The only order signal this check has is "the title reads first" — with
  // no titled visible slides there is nothing to verify, and returning a
  // vacuous 100 partially refunded the slide_titles zero it accompanied.
  if (titled.length === 0) {
    return pptxCategory(
      "reading_order",
      "Reading Order",
      PPTX.SCORING_WEIGHTS.reading_order,
      null,
      [
        fd("pptx.reading_order.not_assessed_no_titled_slides")(
          "No titled slides to order-check — reading order was not assessed. Verify manually with the Tab key or the Selection Pane (which lists shapes in reverse reading order).",
        ),
      ],
      "Reading order determines the sequence assistive technology announces a slide's content. A slide's title should read first, orienting the listener before the body content.",
      [PPTX_HELP.overview],
      true,
    );
  }
  const titledOutOfOrder = titled.filter((s) => !s.titleIsFirstShape);
  const denseSlides = visible.filter((s) => s.shapeCount > 10);

  // NOT SCORED (2026-08-31). The legal-only sweep of 2026-08-29 un-scored the
  // sibling rule six functions above — a slide missing its title — because
  // this file's own conformance gate rules it "not a confirmed WCAG violation
  // on its own". That gate's doc comment says the SAME THING, in the same
  // sentence, about this heuristic: "most notably a slide missing its own
  // title (`slide_titles`) and the title-first reading-order heuristic
  // (`reading_order`) are NOT gate failures". The sweep missed this one, so
  // for two days the product deducted 15 points per slide for a defect it
  // simultaneously declined to call a WCAG failure — the exact over-scoring
  // the sweep existed to end, and what `legal-basis` caught the moment a trap
  // document finally exercised the rule (synthetic-134).
  //
  // A title read second is genuinely worth fixing: it is why the advisory
  // still names every slide. But 1.3.2 asks that a correct reading sequence
  // be programmatically DETERMINABLE, and it is — the shape tree states it
  // exactly. "Determinable but not ideal" is advice, not a violation.
  // Reported loudly, counted never.
  const score = 100;
  const findings: string[] = [];

  if (titledOutOfOrder.length > 0) {
    const nums = titledOutOfOrder.map((s) => s.index).join(", ");
    findings.push(
      fd("pptx.reading_order.title_not_first", {
        count: titledOutOfOrder.length,
        pages: titledOutOfOrder.map((s) => s.index),
      })`Advisory — not scored: slide${titledOutOfOrder.length > 1 ? "s" : ""} ${nums} ${
        titledOutOfOrder.length > 1 ? "have" : "has"
      } a title that is not the first shape in reading order. A listener hears the body text before the heading that was meant to orient them. In PowerPoint: open the Selection Pane (Home → Arrange → Selection Pane) — it lists shapes in reverse reading order, so drag the title to the BOTTOM of the list to make it read first. (On Windows, the Reading Order pane lists them top-down: Review → Check Accessibility → Check reading order → Verify object order.)`,
    );
  }

  if (denseSlides.length > 0) {
    const nums = denseSlides.map((s) => `${s.index} (${s.shapeCount} shapes)`).join(", ");
    findings.push(
      fd("pptx.reading_order.dense_slides", {
        count: denseSlides.length,
        pages: denseSlides.map((s) => s.index),
      })`Slide${denseSlides.length > 1 ? "s" : ""} ${nums} ${
        denseSlides.length > 1 ? "have" : "has"
      } more than 10 shapes. Dense slides are hard to verify automatically — check the reading order manually with the Tab key or the Selection Pane (which lists shapes in reverse reading order).`,
    );
  }

  if (findings.length === 0) {
    findings.push(
      fd("pptx.reading_order.titles_read_first")(
        "Every titled slide's title reads first in tab order.",
      ),
    );
  }

  return pptxCategory(
    "reading_order",
    "Reading Order",
    PPTX.SCORING_WEIGHTS.reading_order,
    clamp100(score),
    findings,
    "Reading order determines the sequence assistive technology announces a slide's content. A slide's title should read first, orienting the listener before the body content.",
    [PPTX_HELP.overview],
    false,
  );
}

function scorePptxTableMarkup(a: PptxAnalysis): CategoryResult {
  if (a.tables.length === 0) {
    return pptxCategory(
      "table_markup",
      "Table Markup",
      PPTX.SCORING_WEIGHTS.table_markup,
      null,
      [fd("pptx.table_markup.no_tables")("No tables were found.")],
      "Data tables need a marked header row so screen readers can associate each cell with its column header.",
      [PPTX_HELP.overview],
      false,
    );
  }
  // A bare grid — no table style (or "No Style, No Grid"), no visible cell
  // border or fill, no header row — is a layout construct, never a data table
  // (2026-10-05). Word has applied this rule since the 2026-08-29 legal-only
  // sweep; PowerPoint scored the same grid as an unheadered data table, so an
  // agenda lined up in a stripped table cost a deck 1.3.1 and a C ceiling it
  // never cost the Word file. Every table Insert → Table creates carries a
  // style, so this exempts only tables an author deliberately stripped.
  const isDataTable = (t: PptxAnalysis["tables"][number]) =>
    t.rowCount >= 2 && t.colCount >= 2 && t.looksLikeLayout !== true;
  const dataTablesNoHeader = a.tables.filter((t) => isDataTable(t) && !t.hasHeaderRow);
  const bareGrids = a.tables.filter(
    (t) => t.rowCount >= 2 && t.colCount >= 2 && t.looksLikeLayout === true,
  ).length;
  // Per-table average, mirroring scoreDocxTables: a data table with no header
  // row scores UNHEADERED_DATA_TABLE_SCORE — the one value every format uses
  // (2026-10-05). Moderate, not Minor: it is a confirmed Level A failure. Not
  // Critical either: the cell text is still readable, just unassociated with
  // its header. This said 30 (Critical) until the severity cap made that a D
  // ceiling the same table never reached as a PDF.
  //
  // Averaged over DATA tables only (2026-10-05), as PDF always has: a one-row
  // strip is not a table that passed, and counting it as 100 diluted an
  // unheadered table beside it from Moderate to Minor.
  const dataTables = a.tables.filter(isDataTable);
  const score = tableHeaderScore(
    dataTables.filter((t) => t.hasHeaderRow).length,
    dataTables.length,
  );
  const findings = [
    fd("pptx.table_markup.tables_found", {
      count: a.tables.length,
    })`${a.tables.length} table(s) found.`,
  ];
  if (dataTablesNoHeader.length > 0) {
    findings.push(
      fd("pptx.table_markup.no_header_row", {
        count: dataTablesNoHeader.length,
      })`${dataTablesNoHeader.length} data table(s) have no header row. In PowerPoint: click in the table → Table Design → Table Style Options → check "Header Row", and type the column headings in that top row.`,
    );
    findings.push(
      ...officeWhereFindings(
        "pptx",
        "table_markup",
        dataTablesNoHeader.map((t) => ({
          kind: "table" as const,
          ...(t.slide ? { slide: t.slide } : {}),
          rows: t.rowCount,
          columns: t.colCount,
        })),
      ),
    );
  }
  // Headers that label nothing (2026-10-06, user decision: reported, never
  // scored): a marked header row whose cells are all empty.
  const emptyHeaders = a.tables.filter((t) => isDataTable(t) && t.emptyHeaderRow === true).length;
  if (emptyHeaders > 0) {
    findings.push(
      fd("pptx.table_markup.empty_header_row", {
        count: emptyHeaders,
      })`Advisory — not scored: ${emptyHeaders} table(s) mark a header row whose cells are all empty — the structure is there, so this is not counted against your grade, but screen readers announce no header for those columns. Type a label into each header cell.`,
    );
  }
  if (bareGrids > 0) {
    findings.push(
      fd("pptx.table_markup.bare_grid_layout", {
        count: bareGrids,
      })`Advisory — not scored: ${bareGrids} bare grid(s) with no table style, borders, shading, or header row — usually a layout construct, so this is not counted against your grade — but if any of these is really a data table, its missing header row IS a WCAG 1.3.1 failure, so give them a look. If it IS a data table, give it a table style and check Table Design → Header Row.`,
    );
  }
  return pptxCategory(
    "table_markup",
    "Table Markup",
    PPTX.SCORING_WEIGHTS.table_markup,
    clamp100(score),
    findings,
    "A designated header row lets screen readers announce the relevant header as a user moves across a data table's cells.",
    [PPTX_HELP.overview],
  );
}

function scorePptxColorContrast(a: PptxAnalysis): CategoryResult {
  const { checkedRuns, unresolvedRuns, failing } = a.contrast;
  // The runs nobody checked (2026-11-16). A one-page flyer read "13 colored
  // text run(s) checked; all meet the WCAG contrast minimum" at 100 while 9
  // more runs sat on a see-through panel and were skipped — one of them a
  // 3.8:1 link. The count was always known and never said; Word has always
  // said it. "not scored" is what turns the label into "No scored issues".
  const unchecked =
    unresolvedRuns > 0
      ? [
          fd("pptx.color_contrast.runs_unchecked", {
            count: unresolvedRuns,
          })`Advisory — not scored: ${unresolvedRuns} more text run(s) could not be checked — text on a picture or gradient, on a see-through fill with more than one color beneath it, or in a tinted or see-through color, is not assessed, so the result above does not cover them. Check those by eye or with a contrast checker.`,
        ]
      : [];
  if (checkedRuns === 0) {
    return pptxCategory(
      "color_contrast",
      "Color Contrast",
      PPTX.SCORING_WEIGHTS.color_contrast,
      null,
      [
        fd("pptx.color_contrast.nothing_checkable")(
          "No text whose color and background are each one stated color was found — text on a picture or gradient, or in a tinted or see-through color, is not assessed.",
        ),
      ],
      "Text must contrast enough with its background (≥4.5:1 normal, ≥3:1 large). Each run's color and size are followed from the run through its slide's layout and master text styles, links are judged in the theme's link color, a lighter or darker shade of a color is computed, and a see-through fill is blended with the one color beneath it; text on a picture or gradient, or in a tinted or see-through color, is not assessed.",
      [PPTX_HELP.contrast],
      unresolvedRuns > 0,
    );
  }
  if (failing.length === 0) {
    return pptxCategory(
      "color_contrast",
      "Color Contrast",
      PPTX.SCORING_WEIGHTS.color_contrast,
      100,
      [
        fd("pptx.color_contrast.all_pass", {
          count: checkedRuns,
        })`${checkedRuns} colored text run(s) checked; all meet the WCAG contrast minimum.`,
        ...unchecked,
      ],
      "Text must contrast enough with its background (≥4.5:1 normal, ≥3:1 large). Each run's color and size are followed from the run through its slide's layout and master text styles, links are judged in the theme's link color, a lighter or darker shade of a color is computed, and a see-through fill is blended with the one color beneath it; text on a picture or gradient, or in a tinted or see-through color, is not assessed.",
      [PPTX_HELP.contrast],
    );
  }
  // Proportion of checked runs that pass, capped at 85 — mirroring
  // scoreDocxContrast. A flat per-run subtraction let a deck where EVERY
  // checked run fails still read as "Minor"; failing 100% of checked runs
  // must not score anywhere near that.
  const score = Math.min(85, Math.round(((checkedRuns - failing.length) / checkedRuns) * 100));
  const worst = failing.reduce((x, y) => (x.ratio < y.ratio ? x : y));
  const findings = [
    fd("pptx.color_contrast.below_minimum", {
      count: failing.length,
      total: checkedRuns,
    })`${checkedRuns} colored text run(s) checked; ${failing.length} below the WCAG minimum.`,
    fd(
      "pptx.color_contrast.lowest_ratio",
    )`Lowest contrast ${worst.ratio}:1 (${worst.foreground} on ${worst.background}). Needs ≥4.5:1 (≥3:1 for large text).`,
    ...unchecked,
  ];
  return pptxCategory(
    "color_contrast",
    "Color Contrast",
    PPTX.SCORING_WEIGHTS.color_contrast,
    clamp100(score),
    findings,
    "Text must contrast enough with its background (≥4.5:1 normal, ≥3:1 large). Each run's color and size are followed from the run through its slide's layout and master text styles, links are judged in the theme's link color, a lighter or darker shade of a color is computed, and a see-through fill is blended with the one color beneath it; text on a picture or gradient, or in a tinted or see-through color, is not assessed.",
    [PPTX_HELP.contrast],
  );
}

function scorePptxListStructure(a: PptxAnalysis): CategoryResult {
  const { realListItems, manualBulletParagraphs } = a.lists;
  if (realListItems === 0 && manualBulletParagraphs === 0) {
    return pptxCategory(
      "list_structure",
      "List Structure",
      PPTX.SCORING_WEIGHTS.list_structure,
      null,
      [fd("pptx.list_structure.no_lists")("No lists were found.")],
      "Real bulleted/numbered list formatting lets screen readers announce list structure and item counts. Manually-typed bullet characters do not.",
      [PPTX_HELP.overview],
      false,
    );
  }
  if (manualBulletParagraphs === 0) {
    return pptxCategory(
      "list_structure",
      "List Structure",
      PPTX.SCORING_WEIGHTS.list_structure,
      100,
      [
        fd("pptx.list_structure.all_real", {
          count: realListItems,
        })`${realListItems} real list item(s) found; all use PowerPoint's bullet/numbering formatting.`,
      ],
      "Real bulleted/numbered list formatting lets screen readers announce list structure and item counts. Manually-typed bullet characters do not.",
      [PPTX_HELP.overview],
    );
  }
  // Proportion of list paragraphs using real formatting, capped at 85 —
  // mirroring scoreDocxLists. A flat per-paragraph subtraction let a slide
  // with NO real list formatting (0 of N items real) still score 70+; a deck
  // that is 100% manually-typed bullets is not a "Minor" list problem.
  const total = realListItems + manualBulletParagraphs;
  // Floored at the Moderate band (TYPED_LIST_FLOOR, 2026-10-05), as in Word.
  const score = Math.max(TYPED_LIST_FLOOR, Math.min(85, Math.round((realListItems / total) * 100)));
  const findings = [
    fd("pptx.list_structure.list_items_census", {
      count: manualBulletParagraphs,
      total: total,
    })`${realListItems} real list item(s); ${manualBulletParagraphs} manually-typed bullet paragraph(s).`,
    fd("pptx.list_structure.typed_bullets", {
      count: manualBulletParagraphs,
      total: total,
    })`${manualBulletParagraphs} paragraph(s) use typed characters (e.g. "-" or "*") instead of PowerPoint's bullet/numbering formatting. In PowerPoint: select the text → Home → Bullets/Numbering.`,
  ];
  return pptxCategory(
    "list_structure",
    "List Structure",
    PPTX.SCORING_WEIGHTS.list_structure,
    clamp100(score),
    findings,
    "Screen readers announce 'list, N items' and each item's position only for real PowerPoint list formatting — not for hand-typed bullet characters.",
    [PPTX_HELP.overview],
  );
}

function scorePptxLinkQuality(a: PptxAnalysis): CategoryResult {
  if (a.links.length === 0) {
    return pptxCategory(
      "link_quality",
      "Link Quality",
      PPTX.SCORING_WEIGHTS.link_quality,
      null,
      [fd("pptx.link_quality.no_links")("No hyperlinks were found.")],
      "Link text should describe the destination. Empty or vague link text is unhelpful out of context.",
      [PPTX_HELP.overview],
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
    fd("pptx.link_quality.links_assessed", {
      count: unnamed.length,
      total: a.links.length,
    })`${a.links.length} link(s) found; ${unnamed.length} with no link text at all.`,
  ];
  if (unnamed.length > 0) {
    findings.push(
      fd("pptx.link_quality.links_unnamed", {
        count: unnamed.length,
        total: a.links.length,
      })`${unnamed.length} link(s) have no link text, so a screen reader announces the link with nothing to identify it. In PowerPoint: select the linked text → Insert → Link, and type a descriptive phrase in "Text to display".`,
    );
    findings.push(
      ...officeWhereFindings(
        "pptx",
        "link_quality",
        unnamed.map((l) => ({
          kind: "link" as const,
          ...(l.slide ? { slide: l.slide } : {}),
          ...(l.url ? { url: l.url } : {}),
        })),
      ),
    );
  }
  if (vague.length > 0) {
    findings.push(
      fd("pptx.link_quality.vague_text", {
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
      fd("pptx.link_quality.raw_urls", {
        count: rawUrls.length,
      })`Advisory — not scored against you: ${rawUrls.length} link(s) show the raw URL as their visible text. This satisfies WCAG 2.4.4, but a descriptive label reads better in a screen reader's list of links.`,
    );
  }
  return pptxCategory(
    "link_quality",
    "Link Quality",
    PPTX.SCORING_WEIGHTS.link_quality,
    clamp100(score),
    findings,
    "Screen-reader users often pull up a list of links out of context, so each link's text must describe where it goes rather than showing a raw URL.",
    [PPTX_HELP.overview],
  );
}

function scorePptxForms(): CategoryResult {
  return pptxCategory(
    "form_accessibility",
    "Form Accessibility",
    0,
    null,
    [
      fd("pptx.form_accessibility.not_assessed")(
        "Interactive form controls are uncommon in PowerPoint presentations and are not automatically assessed in this version.",
      ),
    ],
    "Interactive form fields need accessible labels. They are rare in PowerPoint presentations and are not assessed automatically here.",
    [PPTX_HELP.overview],
    true,
  );
}

function buildPptxCategories(a: PptxAnalysis): CategoryResult[] {
  const categories = [
    scorePptxText(a),
    scorePptxTitleLanguage(a),
    scorePptxSlideTitles(a),
    scorePptxAltText(a),
    scorePptxReadingOrder(a),
    scorePptxTableMarkup(a),
    scorePptxColorContrast(a),
    scorePptxListStructure(a),
    scorePptxLinkQuality(a),
    scorePptxForms(),
  ];
  applyWcagCriteria(categories);
  // A perfect category that still reported something says so (v1.149.0).
  applyAdvisorySeverity(categories);
  return categories;
}

/**
 * Score a PowerPoint (.pptx) presentation. Produces the same ScoringResult
 * shape as scoreDocument (PDF) / scoreDocx, minus the PDF-only pdfUa/
 * adobeParity signals, so it flows through the existing report UI unchanged.
 */
export function scorePptx(analysis: PptxAnalysis): ScoringResult {
  return withFindingDetails("pptx", () => scorePptxUncoded(analysis));
}

function scorePptxUncoded(analysis: PptxAnalysis): ScoringResult {
  const categories = buildPptxCategories(analysis);
  const warnings: string[] = [];
  const unparsed = analysis.unparsedSlides ?? [];
  if (unparsed.length > 0) {
    // A slide nobody read (2026-11-12) — see withholdUnreadCategories.
    warnings.push(UNREAD_BODY_WARNING);
    withholdUnreadCategories(
      categories,
      // Everything read from the slides. Title & Language comes from the
      // properties and presentation parts.
      new Set(categories.map((c) => c.id).filter((id) => id !== "title_language")),
      `slide${unparsed.length > 1 ? "s" : ""} ${unparsed.join(", ")}`,
      "pptx",
    );
  }
  const conformance = evaluatePptxConformance(analysis);
  const aggregate = aggregateScore(
    categories,
    false,
    "strict",
    conformance,
    "PowerPoint presentation",
  );
  return {
    overallScore: aggregate.overallScore,
    grade: aggregate.grade,
    isScanned: false,
    executiveSummary: aggregate.executiveSummary,
    categories,
    warnings,
    scoringMode: "strict",
    scoreProfiles: { strict: aggregate.profile, remediation: aggregate.profile },
    conformance,
    // pdfUa and adobeParity are intentionally omitted — PDF-only signals.
  };
}
