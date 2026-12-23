/**
 * Action Plan mapper — the heart of the Visual report view.
 *
 * Turns the stored `categories[]` of any report (including reports shared
 * years ago — they all carry id/label/severity/findings) into an ordered,
 * plain-language to-do list for non-technical document authors. Wording
 * lives here, in the web app, so old stored reports get the new UI with no
 * analyzer/API change (spec: 2026-08-06-report-visual-redesign-design.md).
 */
import { cellsToFix, type CellsToFix } from "./tableCells";
import { imagesToFix, type ImagesToFix } from "./imagePlaces";
import { tablesToFix, type TablesToFix } from "./tablePlaces";
import { officeToFix, type OfficeToFix } from "./officePlaces";
import { WCAG_CATEGORY_MAP } from "@file-audit/shared";
import { firstActionableFinding, partitionCardFindings } from "~/utils/findings";
import { estimateFixTime, type FixTimeEstimate } from "~/utils/fixTime";
import { FINDING, findingLines, type FindingLines } from "~/utils/findingMatch";
import { publicationStatus, type VerdictTone } from "~/utils/publicationStatus";

export type PlanSeverity = "Critical" | "Moderate" | "Minor";
export type PlanFileType = "pdf" | "docx" | "pptx" | "xlsx";

export interface FixRoute {
  /** "source" = fix the original document (Word/PowerPoint/Excel); "acrobat" = fix the PDF directly. */
  tool: "source" | "acrobat";
  label: string;
  steps: string[];
}

export interface PlanStep {
  rank: number;
  categoryId: string;
  title: string;
  why: string;
  severity: PlanSeverity;
  /** The first fix, when the others cannot be made without it (PDF tags). */
  othersNeedThis?: boolean;
  wcagRefs: { sc: string; name: string }[];
  routes: FixRoute[];
  /** The exact places to fix, when the report names them (utils/tableCells.ts).
   *  The routes' steps name them too, for every export. */
  where?: CellsToFix;
  /** The exact images to describe or mark as decoration, when the report
   *  places them (utils/imagePlaces.ts). In the Acrobat steps too. */
  whereImages?: ImagesToFix;
  /** Whole tables with no header cells or uneven rows (utils/tablePlaces.ts). */
  whereTables?: TablesToFix;
  /** Word, PowerPoint and Excel: the images, tables or links to fix, by
   *  slide, sheet and cell, heading, or name (utils/officePlaces.ts). */
  whereOffice?: OfficeToFix;
  /** Anchor of the category's evidence card inside the technical report. */
  detailAnchor: string;
  /** Honest hands-on time for this step, when one exists (utils/fixTime.ts).
   *  Absent whenever no defensible number can be derived from this report's
   *  own findings — an absent chip, never a made-up one. */
  estimate?: FixTimeEstimate;
}

interface PlanCopyEntry {
  title: string;
  why: string;
  /** Steps for fixing the ORIGINAL document, keyed by uploaded file type.
   *  For "pdf" these describe the source app the PDF usually came from. */
  source: Partial<Record<PlanFileType, string[]>>;
  /** Steps for a PDF whose stored Creator metadata says Adobe InDesign made
   *  it (annual reports usually do) — `source.pdf`'s Word menus don't exist
   *  there. Only consulted when the report's creator matches; required
   *  whenever `source.pdf` exists (pinned by the completeness test). */
  sourceInDesign?: string[];
  /** Dictionary default when the report carries no per-document Acrobat block. */
  acrobat?: string[];
  /** True when `acrobat` has no real PDF-only fix — the steps just explain
   *  that this one has to go back to the source document. The route still
   *  renders (so a reader isn't left silently short a fix), but under
   *  SOURCE_ONLY_LABEL instead of ACROBAT_LABEL so it reads as a straight
   *  answer instead of a dead-end redirect. */
  acrobatIsSourceOnly?: boolean;
  /** Lines PREPENDED to the Acrobat route even when the report carries its
   *  own per-document Acrobat block.
   *
   *  Normally the per-document block wins outright, because it describes what
   *  the analyzer actually saw. That rule breaks for a defect whose per-
   *  document advice is wrong: a document whose words were flattened into
   *  pictures gets the stock "Add alternate text — Acrobat detects all
   *  figures and walks through them", which is precisely what the step is
   *  telling the author NOT to do. Prepending rather than replacing keeps the
   *  block's still-valid parts (the real photo does need a description, the
   *  decorative one does need marking) while making sure the caveat is read
   *  first. */
  acrobatLead?: string[];
  /** True when `acrobat` is the whole answer and must REPLACE the report's
   *  per-document Acrobat block (2026-11-16). That block is written per
   *  category, not per defect: for a title that is set but not displayed it
   *  lists six steps — run the checker, type a title, pick a language — of
   *  which one applies. */
  acrobatReplacesReport?: boolean;
  /** Label for the Acrobat route when it is the first answer and not the
   *  fallback: "No source file? …" is the wrong question when the fix lives
   *  in the PDF. */
  acrobatLabel?: string;
}

const SOURCE_LABEL_PDF = "Easiest — fix the source document, then re-export";
const SOURCE_LABEL: Record<PlanFileType, string> = {
  pdf: SOURCE_LABEL_PDF,
  docx: "Fix it in Word",
  pptx: "Fix it in PowerPoint",
  xlsx: "Fix it in Excel",
};
/** Replaces SOURCE_LABEL.pdf when the report's Creator metadata says the PDF
 *  came from InDesign — the label names the app so the reader knows why these
 *  steps differ from a colleague's Word-centric card. */
const SOURCE_LABEL_INDESIGN = "Easiest — fix the InDesign file, then re-export";
/** A PDF whose Creator names PowerPoint or Excel (2026-11-16): the same
 *  swap InDesign has had, for the two Office programs whose steps the
 *  dictionary already carries for uploaded .pptx and .xlsx files. */
const SOURCE_APP_NAME = { powerpoint: "PowerPoint", excel: "Excel" } as const;
const SOURCE_APP_KEY = { powerpoint: "pptx", excel: "xlsx" } as const;
const sourceLabelFor = (app: keyof typeof SOURCE_APP_NAME) =>
  `Easiest — fix the ${SOURCE_APP_NAME[app]} file, then re-export`;
/** Where the dictionary has no steps for that program (bookmarks, real
 *  text), the Word steps still show — under a label that says whose they
 *  are, so nobody hunts PowerPoint for Word's menus. */
const sourceLabelWordSteps = (app: keyof typeof SOURCE_APP_NAME) =>
  `Fix the source file, then re-export — these steps are written for Word; this PDF came from ${SOURCE_APP_NAME[app]}, where the menus differ`;
/** Closes a PowerPoint or Excel source route: the upload-format steps end at
 *  the fix, and a PDF needs making again. Worded for either way of making
 *  one (Save As, or Acrobat's add-in). */
const RE_EXPORT_STEP =
  "Export the PDF again the same way you made it, with accessibility tags switched on";
const ACROBAT_LABEL = "No source file? Fix the PDF in Acrobat Pro";
/** Swapped in for ACROBAT_LABEL when a category has no PDF-only remedy — the
 *  dictionary's "acrobat" steps just explain that this one has to go back to
 *  the source document. Labeling that route "Fix the PDF in Acrobat" would
 *  redirect a reader who just told us they have no source file straight back
 *  to needing one. Set via the matching PLAN_COPY entry's
 *  `acrobatIsSourceOnly` flag. */
const SOURCE_ONLY_LABEL = "Only fixable in the source document";

/** Exported for the dictionary-completeness test. */
export const PLAN_COPY: Record<string, PlanCopyEntry> = {
  text_extractability: {
    title: "Make the text readable by screen readers",
    why: "Screen readers can only read real text — right now some or all of this document is a picture of text.",
    source: {
      pdf: [
        "Open the original Word (or Google Docs) file",
        'In Word: File → Save As → PDF → Options → check "Document structure tags for accessibility" (the hidden labels that tell a screen reader what\'s a heading, a list, a table), then save (on a Mac: File → Save As → File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered)',
      ],
      docx: [
        "Open the original document if you can find it — it has the real text, and a scan of it does not",
        "If only the scan exists, type its words into Word (or run text recognition on the scan and paste the result), check them against the picture, then delete the picture",
        "Give the section titles Heading styles (Home → Styles), so the new text can be navigated",
      ],
      pptx: [
        "Open the original presentation if you can find it — it has the real text, and a picture of a slide does not",
        "If only the pictures exist, give each slide a layout with a title (Home → Layout → Title and Content), type the picture's words into it, then delete the picture",
      ],
    },
    sourceInDesign: [
      "Open the original InDesign file and make sure the text is live, selectable text — not outlined letters or a placed image of a page",
      'File → Export → Adobe PDF (Print) → General tab → check "Create Tagged PDF" (the hidden labels that tell a screen reader what\'s a heading, a list, a table), then export',
    ],
    acrobat: [
      "All tools → Scan & OCR → Recognize Text → In this file (runs OCR, which turns a picture of text into real, readable text; classic UI: Tools → Scan & OCR)",
      "Then: All tools → Prepare for accessibility → Automatically tag PDF (classic UI: Tools → Accessibility → Autotag Document)",
    ],
  },
  title_language: {
    title: "Give the document a title and set its language",
    why: "Without these, screen readers announce the raw filename and guess the wrong language.",
    source: {
      pdf: [
        "In Word: File → Info → set Title (on a Mac: File → Properties → Summary → Title)",
        'Re-export the PDF (File → Save As → PDF; on a Mac: File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered)',
      ],
      docx: [
        "File → Info → set Title (on a Mac: File → Properties → Summary → Title)",
        "Select all the text (Ctrl+A; ⌘A on a Mac), then Review → Language → Set Proofing Language",
      ],
      pptx: [
        "File → Info → set Title (on a Mac: File → Properties → Summary → Title)",
        "Select the text (View → Outline View, then Ctrl+A; ⌘A on a Mac), then Review → Language → Set Proofing Language",
      ],
      // Excel has no document-language setting (no Set Proofing Language
      // command either), so the workbook route is the title alone; a PDF
      // made from Excel gets its language in Acrobat (route below).
      xlsx: ["File → Info → set Title (on a Mac: File → Properties → Summary → Title)"],
    },
    sourceInDesign: [
      "In InDesign: File → File Info → enter a descriptive Document Title",
      'When exporting (File → Export → Adobe PDF (Print)): on the Advanced tab, set the document\'s Language and set Display Title to "Document Title"',
    ],
    acrobat: [
      "Open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties)",
      "Description tab → enter a descriptive Title",
      "Advanced tab → Reading Options → set the Language dropdown",
      "Initial View tab → set Show: Document Title",
    ],
  },
  heading_structure: {
    title: "Use real heading styles so readers can navigate",
    why: "Screen-reader users jump between headings; text that is merely bold or large is invisible to that navigation.",
    source: {
      pdf: [
        "In Word, apply Heading 1 / Heading 2 / Heading 3 styles from the Styles gallery (don't just bold the text)",
        "Keep levels in order — don't skip from Heading 1 to Heading 3",
        "Re-export the PDF with structure tags",
      ],
      docx: [
        "Apply Heading 1 / Heading 2 / Heading 3 styles from the Styles gallery (don't just bold the text)",
        "Keep levels in order — don't skip from Heading 1 to Heading 3",
      ],
    },
    sourceInDesign: [
      "Map each heading paragraph style to a real heading tag: Paragraph Styles panel menu → Edit All Export Tags → Show: PDF → set the style to H1, H2, H3…",
      "Keep levels in order — don't skip from H1 to H3",
      'Re-export with "Create Tagged PDF" checked (File → Export → Adobe PDF (Print) → General tab)',
    ],
    acrobat: [
      "Open the Tags panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Accessibility tags; classic UI: View → Show/Hide → Navigation Panes → Tags)",
      "Change each heading's tag to the matching level (H1, H2, H3…) so the visual hierarchy is in the tags",
    ],
  },
  alt_text: {
    title: "Describe images with alt text",
    why: 'People who can\'t see an image rely on its description; without one they hear only "graphic".',
    source: {
      pdf: [
        "In Word: right-click each image → View Alt Text (some Word versions call it Edit Alt Text) → write a short description (or mark it decorative)",
        "Re-export the PDF",
      ],
      docx: [
        "Right-click each image → View Alt Text (some Word versions call it Edit Alt Text) → write a short description (or mark it decorative)",
      ],
      pptx: [
        "Right-click each picture → View Alt Text (some versions call it Edit Alt Text) → write a short description (or mark it decorative)",
      ],
      xlsx: [
        "Right-click each chart/image → View Alt Text (some versions call it Edit Alt Text) → write a short description (or mark it decorative)",
      ],
    },
    sourceInDesign: [
      "Select each image → Object → Object Export Options → Alt Text tab → set Alt Text Source to Custom and write a short description",
      'Re-export with "Create Tagged PDF" checked',
    ],
    acrobat: [
      "All tools → Prepare for accessibility → Add alternate text — Acrobat finds every figure and walks you through describing them (classic UI: Tools → Accessibility → Set Alternate Text)",
      "Or one image at a time: Fix reading order → right-click the figure → Edit Alternate Text",
    ],
  },
  color_contrast: {
    title: "Increase the contrast between text and background",
    why: "Low-contrast text is unreadable for low-vision readers.",
    source: {
      pdf: [
        "In the original document, darken the text color or lighten the background",
        "Check each color pair with the WebAIM Contrast Checker (webaim.org/resources/contrastchecker)",
        "Re-export the PDF",
      ],
      docx: [
        "Darken the text color or lighten the background",
        "Check pairs with the WebAIM Contrast Checker",
      ],
      pptx: [
        "Darken the text color or lighten the background on each slide",
        "Check pairs with the WebAIM Contrast Checker",
      ],
      xlsx: [
        "Darken cell text or lighten cell fills",
        "Check pairs with the WebAIM Contrast Checker",
      ],
    },
    sourceInDesign: [
      "In the InDesign file, darken the text color or lighten the background",
      "Check each color pair with the WebAIM Contrast Checker (webaim.org/resources/contrastchecker)",
      "Re-export the PDF",
    ],
    acrobat: [
      "Color is a design property — Acrobat can't restyle text reliably. This one has to be fixed in the original document and re-exported.",
    ],
    acrobatIsSourceOnly: true,
  },
  bookmarks: {
    title: "Add bookmarks so the document is navigable",
    why: "Bookmarks are the table of contents that keyboard and screen-reader users navigate long PDFs with.",
    source: {
      pdf: [
        'Use Heading styles in Word, then File → Save As → PDF → Options → check "Create bookmarks using: Headings"',
      ],
    },
    sourceInDesign: [
      'Add a table of contents (Layout → Table of Contents) with "Create PDF Bookmarks" checked — or add entries by hand in the Bookmarks panel (Window → Interactive → Bookmarks)',
      "When exporting (File → Export → Adobe PDF (Print) → General tab), check Include → Bookmarks",
    ],
    acrobat: [
      "Open the Bookmarks panel (the bookmark icon in the right-side panel; classic UI: View → Show/Hide → Navigation Panes → Bookmarks)",
      "Add a bookmark for each major section (with a tagged PDF, use the panel's Options menu → New Bookmarks From Structure)",
    ],
  },
  table_markup: {
    title: "Make tables real tables with a marked header row",
    why: "Screen readers speak tables cell by cell; without marked headers the numbers lose their meaning.",
    source: {
      pdf: [
        "In Word: build tables with Insert → Table (never tabs or spaces)",
        "Select the header row → Table Design → check Header Row, and Table Layout → Repeat Header Rows (in older Word these two tabs sit under Table Tools)",
        "Re-export the PDF",
      ],
      docx: [
        "Build tables with Insert → Table (never tabs or spaces)",
        "Select the header row → Table Design → check Header Row, and Table Layout → Repeat Header Rows (in older Word these two tabs sit under Table Tools)",
      ],
      pptx: ["Use Insert → Table on the slide", "Table Design → check Header Row"],
      xlsx: ['Select the data → Insert → Table → check "My table has headers"'],
    },
    sourceInDesign: [
      "Build tables with InDesign's table tool (Table → Insert Table), never tabs or spaces",
      "Click in the header row → Table → Convert Rows → To Header",
      "If the left-hand column holds row labels: select it → Table → Convert Rows → Convert to Header Columns (InDesign 21.5 and later)",
      'Re-export with "Create Tagged PDF" checked',
    ],
    acrobat: [
      "Open the Tags panel and confirm each table uses <Table>/<TR>/<TH>/<TD> (TH = header cell, TD = data cell)",
      "Use All tools → Prepare for accessibility → Fix reading order → select the table → Table Editor to mark the header cells as header cells (classic UI: Tools → Accessibility → Reading Order)",
    ],
  },
  link_quality: {
    title: "Give links text that says where they go",
    why: '"Click here" and raw URLs are meaningless when a screen reader lists the page\'s links out of context.',
    source: {
      pdf: [
        'In the original document, rewrite each link\'s visible text to describe the destination (e.g., "2024 crime statistics report")',
        "Re-export the PDF",
      ],
      docx: [
        'Rewrite each link\'s visible text to describe the destination (e.g., "2024 crime statistics report")',
      ],
      pptx: ["Rewrite each link's visible text to describe the destination"],
      xlsx: ["Rewrite each link's cell text to describe the destination"],
    },
    sourceInDesign: [
      'Rewrite each link\'s visible text in the InDesign file to describe the destination (e.g., "2024 crime statistics report")',
      "Re-export the PDF",
    ],
    acrobat: [
      "Link text lives in the document itself — Acrobat can't rewrite it for you. This one has to be fixed in the original document and re-exported.",
    ],
    acrobatIsSourceOnly: true,
  },
  form_accessibility: {
    title: "Label every form field",
    why: "Unlabeled fields leave screen-reader users guessing what to type in each box.",
    source: {
      pdf: [
        "If the form came from Word, put a clear text label next to every field, re-export, and re-create the fields",
      ],
      docx: ["Put a clear text label next to every form control"],
      pptx: ["Put a clear text label next to every interactive element"],
      xlsx: ["Put a clear label in the cell next to every input area"],
    },
    sourceInDesign: [
      "Select each form field → Window → Interactive → Buttons and Forms → fill in Description with the field's visible label (it becomes the tooltip screen readers announce)",
      "Export with File → Export → Adobe PDF (Interactive) so the fields stay fillable",
    ],
    acrobat: [
      "All tools → Prepare a form (classic UI: Tools → Prepare Form)",
      "Right-click each field → Properties → General → Tooltip: enter the field's visible label",
    ],
  },
  reading_order: {
    title: "Fix the order the document is read in",
    why: "Screen readers follow the tag order, not the visual layout — columns and floating boxes can read out of sequence.",
    source: {
      pdf: [
        "In Word, avoid floating text boxes; use a simple top-to-bottom flow or real columns (Layout → Columns)",
        "Re-export the PDF with structure tags",
      ],
      docx: [
        "Avoid floating text boxes; use a simple top-to-bottom flow or real columns (Layout → Columns)",
      ],
      pptx: [
        "On Windows: Review → Check Accessibility → under Warnings, Check reading order → point at the slide → ▾ → Verify object order; in the Reading Order pane that opens, drag objects into the order they should be read (top = read first)",
        "Or, on any slide (and on a Mac): Home → Arrange → Selection Pane — it lists objects in REVERSE reading order, so the object read first goes at the BOTTOM of the list",
      ],
    },
    sourceInDesign: [
      'Open the Articles panel (Window → Articles), drag the stories and images in — in reading order — and check "Use for Reading Order in Tagged PDF" in the panel menu',
      "Anchor images into the text flow (drag the small square on a frame's top edge into the text) so each one is read at the right point",
      'Re-export with "Create Tagged PDF" checked',
    ],
    acrobat: [
      "All tools → Prepare for accessibility → Fix reading order (classic UI: Tools → Accessibility → Reading Order)",
      "Drag the numbered regions into the order the page should be read",
    ],
  },
  list_structure: {
    title: "Use real bullet and numbered lists",
    why: 'Hand-typed dashes aren\'t lists to a screen reader — users lose the "item 3 of 7" context.',
    source: {
      pdf: [
        "In Word: select the items → Home → Bullets or Numbering (delete any hand-typed dashes/numbers first)",
        "Re-export the PDF",
      ],
      docx: [
        "Select the items → Home → Bullets or Numbering (delete any hand-typed dashes/numbers first)",
      ],
      pptx: ["Use the layout's content placeholder bullets instead of typing dashes"],
    },
    sourceInDesign: [
      "Format lists with real Bullets and Numbering (in the paragraph style or the Paragraph panel) — delete any hand-typed dashes or numbers first",
      'Re-export with "Create Tagged PDF" checked — InDesign tags real lists automatically',
    ],
    acrobat: [
      "In the Tags panel, ensure each list uses <L> with <LI> items, each containing an <LBody> (L = list, LI = list item, LBody = item text)",
    ],
  },
  slide_titles: {
    title: "Give every slide a unique title",
    why: "Slide titles are how screen-reader users know where they are in the deck.",
    source: {
      pptx: [
        "Use each slide's built-in Title placeholder (if a layout has none: View → Outline View and type the title there)",
        "If a heading was typed into an ordinary text box, select that box, then Review → Check Accessibility → on the Accessibility ribbon, Slide Title ▾ → Set as Slide Title",
        "View → Outline View to spot untitled slides quickly",
        "Make every title unique",
      ],
    },
  },
  sheet_names: {
    title: "Name every worksheet tab",
    why: '"Sheet1" tells a screen-reader user nothing about what the tab contains.',
    source: {
      xlsx: ["Double-click each sheet tab and type a short, descriptive name"],
    },
  },
};

/**
 * text_extractability is one category id covering four different problems:
 * a scanned picture-of-text, a security setting that locks assistive
 * technology out, real text with no (or an empty) tag structure, and —
 * mildest of all — non-embedded fonts on an otherwise clean text layer.
 * PLAN_COPY's single entry describes only the scanned case, which turned a
 * Minor font advisory into "some or all of this document is a picture of
 * text" (user report 2026-08-15, ARI fact sheet: 5,447 chars extracted,
 * fully tagged, 85/Minor for three unembedded fonts).
 *
 * Detection keys on finding strings the analyzer has emitted verbatim for
 * every stored report. Menu paths below reuse strings already verified in
 * docs/fix-step-accuracy-2026-08.md and the analyzer's own findings
 * (packages/analyzer/src/scoring/pdf.ts, supplementary.ts). Anything
 * unrecognized — old reports, other formats — keeps the PLAN_COPY default,
 * so a failed match can only ever reproduce today's behavior.
 */
const TEXT_EXTRACTABILITY_VARIANTS: Array<{
  matches: (findings: FindingLines) => boolean;
  entry: PlanCopyEntry;
}> = [
  {
    // AT access denied by security settings — nothing else matters until
    // this is lifted, and OCR/tagging advice would be actively wrong.
    matches: (f) => f.has(FINDING.planAccessDenied),
    entry: {
      title: "Allow screen readers in the document's security settings",
      why: "This PDF's security settings switch off assistive-technology access — screen readers in conforming viewers can't read any of it, no matter how good the content is.",
      source: {
        pdf: [
          "Re-export or re-save the PDF without security restrictions, or with security that permits accessibility (modern AES-256 encryption always does)",
        ],
      },
      sourceInDesign: [
        "Re-export from InDesign without security restrictions: in the Export Adobe PDF dialog's Security panel, clear the permissions settings, then export",
      ],
      acrobat: [
        "Open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties) → Security tab",
        'Either remove security or enable "Enable text access for screen reader devices for the visually impaired", then re-save',
      ],
    },
  },
  {
    // Real text, but no usable tag structure (missing or empty tree).
    // Checked before the fonts variant: a file can carry both problems, and
    // tagging is the more fundamental barrier.
    matches: (f) => f.has(FINDING.planNotTagged) || f.has(FINDING.planStructTreeEmpty),
    entry: {
      title: "Add the hidden accessibility tags to the PDF",
      why: "The text itself is real and readable — but the document has no working tag structure, the hidden layer that tells a screen reader the reading order, headings, and other elements.",
      source: {
        pdf: [
          "Open the original Word (or Google Docs) file",
          'In Word: File → Save As → PDF → Options → check "Document structure tags for accessibility" (the hidden labels that tell a screen reader what\'s a heading, a list, a table), then save (on a Mac: File → Save As → File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered)',
        ],
      },
      sourceInDesign: [
        "Open the original InDesign file",
        'File → Export → Adobe PDF (Print) → General tab → check "Create Tagged PDF" (the hidden labels that tell a screen reader what\'s a heading, a list, a table), then export',
      ],
      acrobat: [
        "All tools → Prepare for accessibility → Automatically tag PDF (classic UI: Tools → Accessibility → Autotag Document)",
        "Then open the Tags panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Accessibility tags) and confirm the body content appears beneath the tags",
      ],
    },
  },
  {
    // 2026-12-04: most of the text sits inside /Artifact runs — a tagged
    // document whose body is marked as decoration. OCR and "add tags" would
    // both be the wrong story; the marks have to come off the body text.
    // Before the untagged-text variant: a file with both needs this first.
    matches: (f) => f.has(FINDING.planTextMarkedAsArtifact),
    entry: {
      title: "Tag the body text that is marked as decoration",
      why: "Most of this document's text is marked as decoration (an \"artifact\"), the mark meant for page numbers and running headers. A screen reader skips everything marked that way, so it never reads the document's own words.",
      source: {
        pdf: [
          'Open the original file and export the PDF again with accessibility tags turned on (in Word: File → Save As → PDF → Options → check "Document structure tags for accessibility"; on a Mac: File → Save As → File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered) — a fresh export tags the body text and marks only real page furniture as decoration',
        ],
      },
      sourceInDesign: [
        'In InDesign, add the text frames to the Articles panel (or anchor them in the main story) so they are exported as content, then export again with "Create Tagged PDF" checked',
      ],
      acrobat: [
        "Open the Content panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Content) and find the Artifact containers that hold the body text on the pages named in the finding",
        "Select that text on the page, then in the Tags panel choose Create Tag from Selection and give it the right type (P for a paragraph, H1, H2 for headings)",
        "Leave page numbers and running headers and footers marked as decoration",
      ],
    },
  },
  {
    // 2026-12-23: the document is readable, but whole pages of it are marked
    // as decoration. The variant above takes a document that is mostly hidden.
    matches: (f) => f.has(FINDING.planPagesMarkedAsArtifact),
    entry: {
      title: "Tag the pages that are marked as decoration",
      why: 'The text of one or more whole pages is marked as decoration (an "artifact"), the mark meant for page numbers and running headers. A screen reader skips everything marked that way, so it goes past those pages without a word.',
      source: {
        pdf: [
          'Open the original file and export the PDF again with accessibility tags turned on (in Word: File → Save As → PDF → Options → check "Document structure tags for accessibility"; on a Mac: File → Save As → File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered)',
        ],
      },
      sourceInDesign: [
        'In InDesign, add the text frames of those pages to the Articles panel (or anchor them in the main story) so they are exported as content, then export again with "Create Tagged PDF" checked',
      ],
      acrobat: [
        "Open the Content panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Content) and find the Artifact containers on the pages named in the finding",
        "Select that text on the page, then in the Tags panel choose Create Tag from Selection and give it the right type (P for a paragraph, H1, H2 for headings)",
        "Leave page numbers and running headers and footers marked as decoration",
      ],
    },
  },
  {
    // 2026-12-23: the words carry their marks, but the tags are gone. Before
    // the untagged-text variant: making the tags again fixes both.
    matches: (f) => f.has(FINDING.planTextOutsideTree),
    entry: {
      title: "Give the text its missing tags back",
      why: "Part of this document's text has lost its accessibility tags, the hidden labels a screen reader follows. The words look normal on the page, but a screen reader never reaches them.",
      source: {
        pdf: [
          'Open the original file and export the PDF again with accessibility tags turned on (in Word: File → Save As → PDF → Options → check "Document structure tags for accessibility"; on a Mac: File → Save As → File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered)',
        ],
      },
      sourceInDesign: [
        'Open the original InDesign file and export again: File → Export → Adobe PDF (Print) → General tab → check "Create Tagged PDF"',
      ],
      acrobat: [
        "All tools → Prepare for accessibility → Automatically tag PDF (classic UI: Tools → Accessibility → Autotag Document)",
        "If Acrobat says the document already has tags, delete the top tag in the Accessibility tags panel, then run the command again",
        "Open the Accessibility tags panel (☰ Menu on Windows or View menu on Mac → Show/Hide → Side panels → Accessibility tags) and check that the text on the pages named in the finding is there, in the right order",
      ],
    },
  },
  {
    // v1.94.0 (RB-review F5): visible text painted OUTSIDE the tag
    // structure — a tagged document, so the "picture of text → OCR" default
    // is the wrong story. Keyed on the SCORED-branch sentences only; the
    // advisory tier ("often stray export residue", score untouched) never
    // brings this category into the plan by itself.
    matches: (f) =>
      f.has(FINDING.planUntaggedContentFix) || f.has(FINDING.planUntaggedContentReview),
    entry: {
      title: "Bring the untagged text into the tag structure",
      why: "The document is tagged, but part of its visible text is painted outside the tag structure — a screen reader following the tags never encounters those passages.",
      source: {
        pdf: [
          'Open the original file and re-export the PDF with accessibility tags enabled (in Word: File → Save As → PDF → Options → check "Document structure tags for accessibility"; on a Mac: File → Save As → File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered) — a clean re-export usually tags everything',
        ],
      },
      sourceInDesign: [
        'In InDesign, make sure the affected frames are in the Articles panel (or anchored in the main story), then re-export with "Create Tagged PDF" checked',
      ],
      acrobat: [
        "All tools → Prepare for accessibility → Automatically tag PDF picks up untagged content (classic UI: Tools → Accessibility → Autotag Document)",
        "Then open the Tags panel on the pages named in the finding and confirm the passages now appear beneath tags — or mark genuinely decorative runs as artifacts",
      ],
    },
  },
  {
    // v1.94.0 (RB-review F5): characters that extract as unreadable symbols
    // (missing character maps). The text LOOKS fine — OCR advice would be
    // wrong; the fix is fonts at the source. Keyed on the SCORED-branch
    // sentences only, same rule as above.
    matches: (f) => f.has(FINDING.planUnmappedTextEffect) || f.has(FINDING.planUnmappedTextVerify),
    entry: {
      title: "Fix the fonts so the text reads as real words",
      why: "The page looks fine, but some of its characters extract as unreadable symbols — the fonts don't carry a usable map from glyphs to text, so a screen reader gets nothing it can pronounce.",
      source: {
        pdf: [
          "Re-export the PDF from the original application using standard fonts (or with font embedding enabled) — modern exports write the character maps screen readers need",
        ],
      },
      sourceInDesign: [
        'Replace any decorative or converted font on the affected passages with a standard OpenType font, then re-export (File → Export → Adobe PDF (Print)) with "Create Tagged PDF" checked',
      ],
      acrobat: [
        "If the affected passages came from a scan, run All tools → Scan & OCR → Recognize Text over those pages",
        "Otherwise the fix is at the source: re-export with standard fonts — Acrobat cannot rebuild a missing character map in place",
      ],
    },
  },
  {
    // Non-embedded fonts on an otherwise clean text layer. "Document is
    // tagged (StructTreeRoot present)" is emitted only on the no-deduction
    // path, so if this category is flagged at all alongside it, fonts are
    // the reason.
    matches: (f) => f.has(FINDING.planTagged) && f.has(FINDING.planFontsNotEmbedded),
    entry: {
      title: "Embed the fonts so the text stays correct everywhere",
      why: "The text itself is readable by screen readers — this is a smaller finish item. Some fonts aren't embedded in the file, and on a computer without them the text can display, print, or be read back with wrong or garbled characters.",
      source: {
        pdf: [
          "In the source application (Word, InDesign), enable font embedding before exporting to PDF",
          'Re-export, then confirm in Acrobat: Document properties (☰ Menu on Windows, File menu on Mac) → Fonts tab — every font should say "(Embedded)" or "(Embedded Subset)"',
        ],
      },
      sourceInDesign: [
        "InDesign embeds fonts automatically when exporting to PDF — a font that ends up unembedded almost always has a license that forbids embedding; replace it with a font that allows embedding",
        'Re-export, then confirm in Acrobat: Document properties (☰ Menu on Windows, File menu on Mac) → Fonts tab — every font should say "(Embedded)" or "(Embedded Subset)"',
      ],
      acrobat: [
        "Check which fonts are affected: Document properties (☰ Menu on Windows, File menu on Mac) → Fonts tab shows embedding status",
        "If the font is installed on this computer: All tools → Use print production → Preflight (classic UI: Tools → Print Production → Preflight) → run the “Embed missing fonts” fixup; otherwise re-export from the source with font embedding on",
      ],
    },
  },
];

/**
 * alt_text's variants, FIRST MATCH WINS — so the order below is the decision.
 *
 * "Text turned into pictures" is checked first because it is the one an
 * author cannot otherwise work out. The report says a document has images;
 * the author knows they never inserted one; nothing in Word looks wrong. The
 * step has to answer "what images?" before it asks for anything, or it reads
 * as the tool being broken. It also outranks the text-box variant below on
 * severity: a text box at least keeps its words inside the file, where a
 * flattened line of type has no words left at all. When a document has both,
 * this copy still points at the real pictures so the alt-text instruction is
 * never lost.
 *
 * Both variants exist because "add a description" is the WRONG fix for their
 * defect, and the stock step would send the author to do exactly that.
 */

/**
 * alt_text has one findings-keyed variant: figures that are really text.
 * Word exports text boxes, sidebars, SmartArt and chart title bars as
 * <Figure> with the text nested inside, and a Figure's alt text REPLACES its
 * contents for a screen reader — so the stock "describe every image" step
 * would have the author hide the very text those boxes hold (FFY24 SCIP
 * Plan, 2026-08-20: 16 of 26 alt-less figures were text). Keyed on the
 * analyzer's "--- Figures That Contain Text ---" block (pdf.ts), which is
 * emitted only when such figures lack alt text. Anything else keeps the
 * default copy.
 */
const ALT_TEXT_VARIANTS: Array<{
  matches: (findings: FindingLines) => boolean;
  entry: PlanCopyEntry;
}> = [
  {
    matches: (f) => f.has(FINDING.planLetteringNotText),
    entry: {
      title: "Check whether some lettering here is artwork instead of text",
      why: 'This document contains "images" you may never have added knowingly. Graphics shaped like lines of writing usually mean words have been baked into artwork — most often a letterhead or a banner heading. On screen they look perfect, which is why it goes unnoticed, and no checker inside Word or InDesign can warn you, because the source file looks fine there. But a picture of a word is not a word: a screen reader has nothing to read out, nobody can search for it, and it can blur when zoomed. Check it in ten seconds — try to select those words in the PDF with your mouse. If they highlight, they are real text and the lettering is fine. Any pictures listed here still need a description either way.',
      source: {
        pdf: [
          "Find the words that would not highlight in the PDF — usually the letterhead or a banner heading",
          "If they are part of a logo or letterhead picture, those words were never text and cannot be recovered. Instead make sure the same wording also appears as ordinary text on the page — the organization's name in the body or the footer — and mark the graphic itself as decorative (right-click → View Alt Text → Mark as decorative)",
          "If instead they are words you typed that carry an effect — a shadow, outline, glow, reflection, or a color that fades — select that text → Font → Text Effects → remove the effect, or retype it as plain text in a solid color. That kind does come through as real text once the effect is gone",
          "While you are there, give any real photo or chart a short description: right-click → View Alt Text (some Word versions call it Edit Alt Text)",
          "Save as PDF again, then re-upload here — anything that was fixable should now be selectable",
        ],
      },
      sourceInDesign: [
        "Find the words that would not highlight in the PDF — usually a letterhead or banner heading",
        "If the lettering sits inside placed artwork (a logo, an EPS, or type that was converted to outlines), those words are shapes, not text. Make sure the same wording also appears as live text on the page, and mark the artwork as decorative via Object → Object Export Options → Alt Text",
        "If it is live type carrying an effect or transparency (Effects panel: drop shadow, glow, feather; or a gradient or partly transparent fill), remove that from the type — those force the exporter to flatten it",
        'Re-export with "Create Tagged PDF" checked',
      ],
      acrobat: [
        "Acrobat cannot turn artwork back into text — once the letters are shapes or pixels, the words are gone from the file. Anything repairable has to be repaired in the source document and exported again",
        'What you CAN do here: make sure the same wording exists as real text on the page, then select the graphic with All tools → Prepare for accessibility → Fix reading order and mark it "Background/Artifact" so a screen reader skips it rather than announcing an unexplained image',
      ],
      // The per-document block below this offers "add alternate text to every
      // figure". For the graphics that are really words that is the wrong
      // move, so the caveat has to be read first.
      acrobatLead: [
        "First — do not describe the graphics that are really words. A description stands in for the wording rather than restoring it, and leaves it unsearchable. Acrobat cannot turn artwork back into letters: anything repairable belongs in the source document. The steps below still apply to any real photo, logo, or chart in this document",
      ],
    },
  },
  {
    matches: (f) => f.has(FINDING.planFiguresContainText),
    entry: {
      title: "Describe the pictures — and turn the text boxes back into text",
      why: "People who can't see an image rely on its description. But some of this file's \"images\" are really boxes of text (Word exports text boxes, sidebars, and chart titles that way), and describing those would hide the text inside them — they need their tag changed, not a description.",
      source: {
        pdf: [
          "In Word: right-click each real picture or chart → View Alt Text (some Word versions call it Edit Alt Text) → write a short description (or mark it decorative)",
          "Move the text that sits in text boxes, shapes, or SmartArt into ordinary paragraphs, headings, and lists — Word exports those boxes as images, so the text inside is read as a picture",
          "Re-export the PDF",
        ],
      },
      sourceInDesign: [
        "Select each real image → Object → Object Export Options → Alt Text tab → set Alt Text Source to Custom and write a short description",
        "Keep body text in ordinary text frames — a text frame that is grouped with a graphic, or anchored as an image, exports as a figure and its text is read as a picture",
        'Re-export with "Create Tagged PDF" checked',
      ],
      acrobat: [
        "All tools → Prepare for accessibility → Add alternate text — describe the real pictures and charts (classic UI: Tools → Accessibility → Set Alternate Text)",
        'For a figure that is really a text box (the report lists them under "Figures That Contain Text"): open the Tags panel → right-click the <Figure> tag → Properties → Type → "Section", so the text inside is read directly instead of being hidden behind a description',
      ],
    },
  },
];

/**
 * link_quality has one findings-keyed variant: links with no <Link> tag.
 * A screen reader following the tags never meets them, and with the tab
 * order following the tags they can't be tabbed to either (FFY24 SCIP Plan,
 * 2026-08-20: six links inside a Word text box). The stock entry says
 * Acrobat can't help — true for link WORDING, false for tagging, which the
 * Tags panel's "Unmarked Links" finder handles — so this variant restores a
 * real Acrobat route and keeps the wording advice, since the two problems
 * usually travel together. Keyed on the analyzer's "--- Links Not Tagged ---"
 * block (pdf.ts).
 */
const LINK_QUALITY_VARIANTS: Array<{
  matches: (findings: FindingLines) => boolean;
  entry: PlanCopyEntry;
}> = [
  {
    matches: (f) => f.has(FINDING.planLinksNotTagged),
    entry: {
      title: "Tag the links so screen readers can find them",
      why: "Some links in this file have no tag, so a screen reader following the document's tags never meets them — and with the tab order following the tags, they can't be tabbed to either. Links whose text doesn't say where they go need rewording as well.",
      source: {
        pdf: [
          "In Word, move links out of text boxes, shapes, and SmartArt into the main text (or a table) — links inside those export without tags",
          'Rewrite each link\'s visible text to describe the destination (e.g., "2024 crime statistics report")',
          "Re-export the PDF",
        ],
      },
      sourceInDesign: [
        "Keep hyperlinks in the main story text — a link inside a grouped or anchored graphic frame can export without a tag",
        'Rewrite each link\'s visible text in the InDesign file to describe the destination (e.g., "2024 crime statistics report")',
        "Re-export the PDF",
      ],
      acrobat: [
        'Open the Tags panel → Options menu (⋮) → Find → choose "Unmarked Links" → Find → Tag Element; repeat until no unmarked links remain',
        "Link wording itself has to be fixed in the source document and re-exported — Acrobat can't rewrite it for you",
      ],
    },
  },
];

/**
 * table_markup has one findings-keyed variant: headers exist, but nothing
 * says which way they point.
 *
 * The stock step teaches "mark a header row", which is the right advice for
 * a table with NO headers and useless for a table that already has them. A
 * DoIT Accessibility example (2026-08-27) was the case: a clean two-way
 * table — labels across the top AND down the left — with all seven header
 * cells tagged and not one carrying a Scope. Its author believed the file
 * was fully compliant, and against WCAG they had a fair argument; against
 * PDF/UA they did not. An author reading "mark your header row" on a
 * document whose header row is already marked learns nothing.
 *
 * Keyed on the analyzer's "missing Scope attribute" line, which is emitted
 * only when Scope AND the explicit /Headers association are both absent.
 */
const TABLE_MARKUP_VARIANTS: Array<{
  matches: (findings: FindingLines) => boolean;
  entry: PlanCopyEntry;
}> = [
  {
    matches: (f) => f.has(FINDING.planScopeMissing),
    entry: {
      title: "Say which way your table headers point",
      // Post-split (v1.130.0/v1.136.0) this step fires ONLY for tables whose
      // headers run along more than one edge (or contain spans) with neither
      // /Scope nor /Headers — where the association genuinely cannot be
      // worked out from the table's shape, a confirmed WCAG 1.3.1 failure
      // the conformance verdict attributes. Simple single-axis tables never
      // reach this step: their missing Scope is an unscored PDF/UA item that
      // now appears under "Best practices" (2026-08-30), not "Above and
      // beyond" — that group carries only veraPDF's verdict. The old
      // "experts may disagree" hedge contradicted the earned REQUIRED chip
      // one inch above it.
      why: 'This table already has its header cells marked, which is the hard part — but its headers run along more than one edge (or its cells span), and nothing in the file says whether each header labels the column beneath it or the row beside it. A sighted reader gets that from the layout. Someone listening to the table cell by cell does not: they hear "20" and need the file to tell them it means Post-its in January. In a table shaped like this the relationship cannot be worked out any other way, so it is a WCAG 1.3.1 failure — not just a PDF/UA preference. (In plain one-header-row tables the shape already answers the question; those are never scored for this and appear under "Best practices" instead.)',
      source: {
        pdf: [
          "In Word, click the table, then Table Design → check Header Row — and First Column too if the left-hand cells are labels",
          "Word's built-in Save as PDF does not write the directions (Scope), so set them in Acrobat after exporting — or export with Acrobat's PDFMaker add-in for Word (Acrobat tab → Create PDF), which writes Scope on marked header cells, and check the result",
        ],
        docx: [
          "Click the table, then Table Design → check Header Row",
          "If the left-hand column holds labels rather than data, check First Column too",
        ],
      },
      sourceInDesign: [
        "Select the header row → Table → Convert Rows → To Header, so the row is exported as a real header row",
        "If the left-hand column holds row labels: select it → Table → Convert Rows → Convert to Header Columns (InDesign 21.5 and later)",
        'Re-export with "Create Tagged PDF" checked',
      ],
      acrobat: [
        "All tools → Prepare for accessibility → Fix reading order (classic UI: Tools → Accessibility → Reading Order) → select the table → Table Editor",
        'Right-click the cells along the TOP of the table → Table Cell Properties → set Scope to "Column" — they label everything beneath them',
        'Right-click the cells down the LEFT side, if those are labels → Table Cell Properties → set Scope to "Row" — they label everything across from them',
        "The empty corner cell where the two meet needs nothing; leave it as an ordinary cell",
      ],
      // The per-document block below is the generic table advice — it opens
      // with "how to add header cells", which this document already has. The
      // instruction that actually applies has to come first, and it has to
      // say WHICH value goes where, since that is the whole question.
      acrobatLead: [
        'Your header cells already exist — what is missing is their direction. In the Table Editor: the cells along the TOP get Scope "Column" (they label what is beneath them), the cells down the LEFT side get Scope "Row" (they label what is across from them), and the empty corner where the two meet needs nothing. The steps below cover the rest of the table tools.',
      ],
    },
  },
];

/**
 * title_language splits by what actually failed (2026-08-29, the copy audit):
 * a step titled "…and set its language" on a document whose language IS set
 * tells the reader to do something already done — the exact class of copy
 * error a compliance reviewer pokes. Matchers key on the analyzer's own
 * finding strings; anything unrecognized keeps the combined default.
 */
// Office strings joined 2026-10-05, when Word, PowerPoint and Excel began
// reporting tool-default and file-name titles (F25) the way PDF does; "is a
// filename…" is the scorer's own line in every format, PDF's included —
// "looks like a filename…" is only the verdict's wording, so PDF's F25 never
// matched here either.
// The wording of each (and its finding codes) is in utils/findingMatch.ts:
// planTitleProblem, planTitleNotDisplayed, planLanguageSet,
// planExcelNoLanguage, planLanguageProblem, planTitleSet.
const TITLE_PROBLEM = FINDING.planTitleProblem;
/** The title exists and the PDF is told not to show it — scoring/pdf.ts's
 *  line, in both wordings it has carried. */
const TITLE_NOT_DISPLAYED = FINDING.planTitleNotDisplayed;
/** The language half is demonstrably fine — the line each format writes when
 *  a language is declared. */
const LANGUAGE_SET = FINDING.planLanguageSet;
/** Excel stores no document language at all (scoreXlsxTitleLanguage). */
const EXCEL_NO_LANGUAGE = FINDING.planExcelNoLanguage;
/** The language half failed. PDF's three lines, plus Word's and
 *  PowerPoint's own "no language" lines (2026-10-05) — never matched until
 *  then, so an Office file with a fine title and no language was told to
 *  give itself a title. The unusable-code and mismatch lines are worded the
 *  same in every format. */
const LANG_PROBLEM = FINDING.planLanguageProblem;
/** The title half is demonstrably fine — the line each format writes for a
 *  title it found (a weak one is caught separately by TITLE_PROBLEM). */
const TITLE_SET = FINDING.planTitleSet;
const TITLE_LANGUAGE_VARIANTS: Array<{
  matches: (findings: FindingLines) => boolean;
  entry: PlanCopyEntry;
}> = [
  {
    // The title is SET and the PDF is told to show the file name instead
    // (2026-11-16). Nothing matched this, so the combined default fired on a
    // flyer whose title and language were both fine: "Give the document a
    // title and set its language", an "Easiest" route (set the title,
    // re-export) that changes nothing, and the one setting that fixes it
    // fourth of six in the fallback route. The fix lives in the PDF: only
    // InDesign's export is known to set it, so no other source route is
    // offered — a route that does not work is worse than none.
    matches: (f) => f.has(TITLE_NOT_DISPLAYED) && !f.has(TITLE_PROBLEM) && !f.has(LANG_PROBLEM),
    entry: {
      title: "Tell the PDF to show its title",
      why: "This document already has a title, but the PDF is set to show its file name instead — so the file name is what a screen reader announces when it opens. (The title and the language are both set; there is nothing to retype.)",
      source: {},
      sourceInDesign: [
        'When exporting (File → Export → Adobe PDF (Print)): on the Advanced tab, set Display Title to "Document Title"',
      ],
      acrobat: [
        "Open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties)",
        "Initial View tab → set Show: Document Title, then save the PDF",
        "If you export this PDF again later, check the setting again — the export may not carry it over",
      ],
      acrobatReplacesReport: true,
      acrobatLabel: "Change one setting in Acrobat Pro",
    },
  },
  {
    // Excel (2026-10-05): a workbook has a title to fix and no language to
    // set — the combined default would ask for a setting Excel lacks, and
    // the title-only step below would claim it "is already set".
    matches: (f) => f.has(TITLE_PROBLEM) && f.has(EXCEL_NO_LANGUAGE),
    entry: {
      title: "Give the workbook a title",
      why: "Without a title, screen readers announce the raw filename when the workbook opens. (Excel has no document-language setting, so there is nothing to set there.)",
      source: {
        xlsx: [
          "File → Info → Properties → set a descriptive Title (on a Mac: File → Properties → Summary → Title)",
        ],
      },
    },
  },
  {
    // Title missing/weak, language demonstrably fine → say only what's left.
    matches: (f) => f.has(TITLE_PROBLEM) && !f.has(LANG_PROBLEM) && f.has(LANGUAGE_SET),
    entry: {
      title: "Give the document a title",
      why: "Without a title, screen readers announce the raw filename when the document opens. (This document's language is already set — nothing to do there.)",
      source: {
        pdf: [
          "In Word: File → Info → set Title (on a Mac: File → Properties → Summary → Title)",
          'Re-export the PDF (File → Save As → PDF; on a Mac: File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered)',
        ],
        docx: ["File → Info → set Title (on a Mac: File → Properties → Summary → Title)"],
        pptx: ["File → Info → set Title (on a Mac: File → Properties → Summary → Title)"],
        xlsx: ["File → Info → set Title (on a Mac: File → Properties → Summary → Title)"],
      },
      sourceInDesign: [
        "In InDesign: File → File Info → enter a descriptive Document Title",
        'When exporting (File → Export → Adobe PDF (Print)): on the Advanced tab, set Display Title to "Document Title"',
      ],
      acrobat: [
        "Open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties)",
        "Description tab → enter a descriptive Title",
        "Initial View tab → set Show: Document Title",
      ],
    },
  },
  {
    // Language wrong/unusable/missing, title demonstrably fine.
    matches: (f) => f.has(LANG_PROBLEM) && !f.has(TITLE_PROBLEM) && f.has(TITLE_SET),
    entry: {
      title: "Fix the document's language declaration",
      why: "Screen readers follow the declared language to choose pronunciation rules — a missing, unusable, or wrong declaration makes the whole document read with the wrong voice. (This document's title is already set.)",
      source: {
        pdf: [
          "In Word: Review → Language → Set Proofing Language for the whole document",
          'Re-export the PDF (File → Save As → PDF; on a Mac: File Format: PDF, with "Best for electronic distribution and accessibility" if it is offered)',
        ],
        docx: [
          "Select all the text (Ctrl+A; ⌘A on a Mac)",
          "Review → Language → Set Proofing Language → choose the document's language",
        ],
        pptx: [
          "Select the text (View → Outline View, then Ctrl+A; ⌘A on a Mac)",
          "Review → Language → Set Proofing Language → choose the language",
        ],
        // Excel has no document-language setting, so there is nothing to
        // change in the workbook: an empty list means "no source route" and
        // the Acrobat route below carries the fix on its own.
        xlsx: [],
      },
      sourceInDesign: [
        "When exporting (File → Export → Adobe PDF (Print)): on the Advanced tab, set the document's Language",
      ],
      acrobat: [
        "Open Document properties (under the ☰ Menu on Windows, the File menu on Mac; classic UI: File → Properties)",
        "Advanced tab → Reading Options → set the Language dropdown",
      ],
    },
  },
];

/**
 * heading_structure has one findings-keyed variant: heading styles applied to
 * BLANK LINES, used as spacing. Added 2026-08-31, when that defect began to
 * score (W3C failure F43 for 1.3.1 Level A). The stock heading step says "use
 * real heading styles… text that is merely bold or large is invisible" — which
 * is the fix for the OPPOSITE defect. A document caught by this rule already
 * uses real heading styles; telling its author to start using them, after
 * docking their grade, is the kind of mismatch a reviewer screenshots.
 *
 * Deliberately does NOT fire when the document ALSO has fake headings: that is
 * the larger defect (up to 40 points against this one's 30) and its advice is
 * the one worth the reader's attention first. FIRST MATCH WINS, as with
 * alt_text's variants.
 */
const HEADING_STRUCTURE_VARIANTS: Array<{
  matches: (findings: FindingLines) => boolean;
  entry: PlanCopyEntry;
}> = [
  {
    matches: (f) => f.has(FINDING.planEmptyHeadings) && !f.has(FINDING.planLookalikeHeadings),
    entry: {
      title: "Clear the blank headings used as spacing",
      why: "A heading style on an empty line adds a section to the document's outline that has no content in it. Someone moving through the document by heading lands on silence, and the list of headings they navigate by has entries that lead nowhere.",
      source: {
        docx: [
          "Turn on Word's Navigation pane (View → Navigation pane) — the blank entries in that list are the ones to fix",
          "For each, either delete the empty line, or click it and set it back to Normal in the Styles gallery",
          "If the blank line was there to make space, set the spacing on the paragraph instead: Layout → Spacing → Before / After",
        ],
      },
    },
  },
];

const CELLS_LABEL = "In Adobe Acrobat — set the cells listed here";

const OPEN_TABLE_EDITOR_STEP =
  "In Acrobat: All tools → Prepare for accessibility → Fix reading order (classic UI: Tools → Accessibility → Reading Order) → select the table → Table Editor";
const CHECK_AGAIN_STEP = "Save the PDF and check it here again.";

const FINDINGS_VARIANTS: Record<
  string,
  Array<{ matches: (findings: FindingLines) => boolean; entry: PlanCopyEntry }>
> = {
  text_extractability: TEXT_EXTRACTABILITY_VARIANTS,
  title_language: TITLE_LANGUAGE_VARIANTS,
  alt_text: ALT_TEXT_VARIANTS,
  link_quality: LINK_QUALITY_VARIANTS,
  table_markup: TABLE_MARKUP_VARIANTS,
  heading_structure: HEADING_STRUCTURE_VARIANTS,
};

const QUOTED_TITLE_MAX = 120;

/** The title the report quotes, shortened when it is very long. */
function quotedTitle(findings: string[]): string | null {
  for (const f of findings) {
    if (typeof f !== "string") continue;
    const t = /^(?:Document|Presentation|Workbook) title: "(.*)"(?: \(|$)/s.exec(f)?.[1]?.trim();
    if (t) return t.length > QUOTED_TITLE_MAX ? `${t.slice(0, QUOTED_TITLE_MAX)}…` : t;
  }
  return null;
}

/**
 * A document that HAS a title, and a bad one ("Microsoft Word - Clinton.doc"),
 * was told to give itself a title (site review 2026-12-23). Its owner looks,
 * finds one there, and thinks the tool is wrong. Say which title is the
 * problem. The steps are the same; without a quoted title the copy is too.
 */
function nameTheBadTitle(entry: PlanCopyEntry, findings: string[], lines: FindingLines) {
  if (!lines.has(FINDING.planTitleToolGenerated)) return entry;
  const current = quotedTitle(findings);
  if (!current) return entry;
  const alsoLanguage = entry.title.endsWith("set its language");
  return {
    ...entry,
    title: `Replace the ${entry.title.includes("workbook") ? "workbook" : "document"}'s title${alsoLanguage ? " and set its language" : ""}`,
    why:
      `The title is \u201c${current}\u201d. That is a file name, or a name a program filled in, ` +
      "and it does not tell anyone what the document is about. Replace it with a few words that do." +
      (alsoLanguage
        ? " Set the language as well, so a screen reader uses the right pronunciation."
        : ""),
  };
}

/**
 * The copy entry for a step, picked by what the analyzer actually found.
 * text_extractability, alt_text and link_quality have findings-keyed
 * variants; every other id resolves straight from PLAN_COPY. A variant
 * that does not match keeps the default, so an unrecognized report can only
 * ever reproduce today's copy.
 */
function planCopyFor(
  id: string,
  findings: string[],
  findingDetails: unknown,
): PlanCopyEntry | undefined {
  const variants = FINDINGS_VARIANTS[id];
  if (variants) {
    // By finding code where the report carries codes, by wording where it
    // does not (utils/findingMatch.ts) — line by line.
    const lines = findingLines(findings, findingDetails);
    for (const variant of variants) {
      if (variant.matches(lines)) {
        return id === "title_language"
          ? nameTheBadTitle(variant.entry, findings, lines)
          : variant.entry;
      }
    }
    const fallback = PLAN_COPY[id];
    if (id === "title_language" && fallback) return nameTheBadTitle(fallback, findings, lines);
  }
  return PLAN_COPY[id];
}

/** The one definition of "this PDF says InDesign made it" — used by the
 *  plan's route swap AND the metadata card's tie-in line, exported so the
 *  two surfaces can never disagree. */
export function isInDesignCreator(creator?: string | null): boolean {
  return typeof creator === "string" && /indesign/i.test(creator);
}

/** The program a PDF's Creator metadata says made it, where the plan has
 *  steps for that program; null for everything else — Word, a scanner, a
 *  missing value — which keeps the Word-worded steps exactly as they were.
 *  Whole words only: "Excellence Suite" is not Excel. Acrobat's add-in
 *  stamps "Acrobat PDFMaker 11 for PowerPoint"; the programs' own exports
 *  stamp "Microsoft® PowerPoint® for Microsoft 365". */
export function pdfSourceApp(creator?: string | null): "indesign" | "powerpoint" | "excel" | null {
  if (typeof creator !== "string") return null;
  if (isInDesignCreator(creator)) return "indesign";
  if (/\bpowerpoint\b/i.test(creator)) return "powerpoint";
  if (/\bexcel\b/i.test(creator)) return "excel";
  return null;
}

const SEVERITY_ORDER: Record<PlanSeverity, number> = { Critical: 0, Moderate: 1, Minor: 2 };

function isPlanSeverity(s: unknown): s is PlanSeverity {
  return s === "Critical" || s === "Moderate" || s === "Minor";
}

function normalizeFileType(fileType?: string | null): PlanFileType {
  // Old stored reports may lack fileType entirely — they predate multi-format
  // support, so PDF is the correct assumption (matches ReportContent's
  // metadata-panel fallback).
  return fileType === "docx" || fileType === "pptx" || fileType === "xlsx" ? fileType : "pdf";
}

/**
 * The hero's publication verdict — text AND the tone that must colour it.
 *
 * The grade is a WEIGHTED AVERAGE; this verdict is a SEVERITY TALLY, and the
 * two genuinely disagree on real inputs: with the strict weights, a single
 * Critical in a 0.05-weight category (bookmarks at 39, everything else 100)
 * still averages 96.95 — an "A". Pairing them blindly produced
 * "Excellent — not ready to publish", rendered in grade-green, which teaches
 * a reader to distrust the headline.
 *
 * So when something blocks publication, the blocker leads and the flattering
 * adjective is dropped entirely; the grade letter still tells the truth in the
 * circle above. Moderate and clean states keep the familiar
 * "<adjective> — <clause>" shape.
 *
 * Since 2026-11-12 the verdict also consults the conformance gate: severity
 * measures extent, and a Minor category can still carry a confirmed WCAG 2.1
 * failure. The decision itself lives in utils/publicationStatus.ts so every
 * surface gives the same answer; pass the report's `conformance` whenever the
 * payload has one.
 */
export function publicationVerdict(
  categories: Array<{ severity?: string | null }> | null | undefined,
  conformance?: unknown,
): { text: string; tone: VerdictTone } {
  const s = publicationStatus(categories, conformance);
  return { text: s.verdictText, tone: s.tone };
}

export function buildActionPlan(
  categories: unknown,
  fileType?: string | null,
  /** The report's stored PDF Creator metadata (`pdfMetadata.creator`).
   *  InDesign stamps "Adobe InDesign <version>" on every direct export;
   *  when it matches, the source route swaps to InDesign steps. Any other
   *  value — Word, a scanner, null, old reports — leaves today's copy
   *  untouched, so a missed match can only reproduce the status quo. */
  creator?: string | null,
  /** The conformance verdict, when the payload carries one. A step then
   *  cites the criteria that actually FAILED in its category — the category
   *  map lists every criterion a category RELATES to, and rendering those as
   *  step chips claimed requirements the document was not failing (the "no
   *  headings" step wore a WCAG 2.4.6 chip, though Understanding 2.4.6 says
   *  in terms it does not require headings; found 2026-09-01). The map stays
   *  the fallback for stored payloads that predate the verdict. */
  conformance?: { status?: unknown; failures?: unknown } | null,
): PlanStep[] {
  if (!Array.isArray(categories)) return [];
  const ft = normalizeFileType(fileType);
  const fromInDesign = ft === "pdf" && isInDesignCreator(creator);
  const sourceApp = ft === "pdf" ? pdfSourceApp(creator) : null;
  const officeApp = sourceApp === "powerpoint" || sourceApp === "excel" ? sourceApp : null;

  // Failing criteria per category, deduplicated by SC, order preserved.
  const failingRefs = new Map<string, { sc: string; name: string }[]>();
  const rawFailures = Array.isArray(conformance?.failures) ? conformance.failures : [];
  for (const f of rawFailures) {
    if (!f || typeof f !== "object") continue;
    const { sc, name, category } = f as { sc?: unknown; name?: unknown; category?: unknown };
    if (typeof sc !== "string" || typeof name !== "string" || typeof category !== "string") {
      continue;
    }
    const list = failingRefs.get(category) ?? [];
    if (!list.some((r) => r.sc === sc)) list.push({ sc, name });
    failingRefs.set(category, list);
  }

  const issues = categories.filter(
    (
      c,
    ): c is {
      id: string;
      label: string;
      severity: PlanSeverity;
      findings?: unknown;
      findingDetails?: unknown;
    } => !!c && typeof c === "object" && isPlanSeverity((c as { severity?: unknown }).severity),
  );

  // Tags first when the PDF has none: headings, alt text and reading order are
  // all set ON tags, so those fixes cannot be made until this one is
  // (2026-12-21; by severity alone it stood fourth). Then by severity.
  // Array.prototype.sort is stable — equal severities keep analyzer order.
  const addsTheTags = (c: (typeof issues)[number]): boolean => {
    if (ft !== "pdf" || c.id !== "text_extractability") return false;
    const lines = findingLines(c.findings, c.findingDetails);
    return lines.has(FINDING.planNotTagged) || lines.has(FINDING.planStructTreeEmpty);
  };
  const ordered = [...issues].sort(
    (a, b) =>
      Number(addsTheTags(b)) - Number(addsTheTags(a)) ||
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );

  return ordered.map((c, i) => {
    const id = String(c.id ?? "");
    const label = String(c.label ?? id);
    const findings = Array.isArray(c.findings) ? (c.findings as string[]) : [];
    const entry = planCopyFor(id, findings, c.findingDetails);

    // Per-document Acrobat steps beat the dictionary default — they're
    // specific to what the analyzer actually saw in this file.
    const reportAcrobat = entry?.acrobatReplacesReport
      ? []
      : partitionCardFindings(findings).acrobat;
    const usesDictionaryAcrobat = !reportAcrobat.length;
    const acrobatBody = reportAcrobat.length ? reportAcrobat : (entry?.acrobat ?? []);
    // A variant's lead-in goes first even ahead of a per-document block — see
    // acrobatLead. Skipped when the dictionary default is already in use,
    // since that copy carries the caveat itself and would say it twice.
    const acrobatSteps =
      entry?.acrobatLead && !usesDictionaryAcrobat
        ? [...entry.acrobatLead, ...acrobatBody]
        : acrobatBody;
    // A per-document Acrobat block from the report itself is always a real,
    // actionable PDF fix — only the dictionary's generic default can be a
    // "you have to go back to the source" dead end, so acrobatIsSourceOnly
    // only swaps the label when we're actually using that default.
    const acrobatLabel =
      usesDictionaryAcrobat && entry?.acrobatIsSourceOnly
        ? SOURCE_ONLY_LABEL
        : (entry?.acrobatLabel ?? ACROBAT_LABEL);

    const routes: FixRoute[] = [];
    // The exact cells, when the report names them. Where the author has
    // already set some, those cells are the whole job, and the trip back to
    // Word is left out: its export writes no Scope, so it would undo them.
    const where = ft === "pdf" ? cellsToFix(c.findingDetails) : null;
    const whereImages = ft === "pdf" ? imagesToFix(c.findingDetails) : null;
    const whereTables = ft === "pdf" ? tablesToFix(c.findingDetails) : null;
    const whereOffice = ft === "pdf" ? null : officeToFix(c.findingDetails, ft);
    const placeSteps = [
      ...(where ? [...where.cells.map((x) => x.step), ...(where.more ? [where.more] : [])] : []),
      ...(whereTables
        ? [
            ...whereTables.tables.map((x) => x.step),
            ...(whereTables.more ? [whereTables.more] : []),
          ]
        : []),
      ...(whereImages
        ? [
            ...whereImages.images.map((x) => x.step),
            ...(whereImages.more ? [whereImages.more] : []),
          ]
        : []),
    ];
    if (where?.partlyDone) {
      routes.push({
        tool: "acrobat",
        label: CELLS_LABEL,
        steps: [OPEN_TABLE_EDITOR_STEP, ...placeSteps, CHECK_AGAIN_STEP],
      });
    } else if (ft === "pdf") {
      const inDesignSteps = fromInDesign ? entry?.sourceInDesign : undefined;
      // A PDF from PowerPoint or Excel: that program's own steps (the ones an
      // uploaded .pptx/.xlsx gets), then a re-export. A PDF's headings are a
      // deck's slide titles, which the dictionary files under their own id.
      const officeSteps = officeApp
        ? (entry?.source[SOURCE_APP_KEY[officeApp]] ??
          (id === "heading_structure" && officeApp === "powerpoint"
            ? PLAN_COPY.slide_titles?.source.pptx
            : undefined))
        : undefined;
      const sourceSteps =
        inDesignSteps ??
        (officeSteps
          ? // An empty list: the program has nothing to set (Excel stores no
            // language) — no source route, the Acrobat route stands alone.
            officeSteps.length
            ? [...officeSteps, RE_EXPORT_STEP]
            : []
          : (entry?.source.pdf ?? []));
      if (sourceSteps.length)
        routes.push({
          tool: "source",
          label: inDesignSteps
            ? SOURCE_LABEL_INDESIGN
            : officeApp
              ? officeSteps
                ? sourceLabelFor(officeApp)
                : sourceLabelWordSteps(officeApp)
              : SOURCE_LABEL.pdf,
          steps: sourceSteps,
        });
      if (acrobatSteps.length)
        routes.push({
          tool: "acrobat",
          label: acrobatLabel,
          steps: [...acrobatSteps, ...placeSteps],
        });
    } else {
      const sourceSteps = entry?.source[ft] ?? [];
      const officeSteps = whereOffice
        ? [...whereOffice.items.map((x) => x.step), ...(whereOffice.more ? [whereOffice.more] : [])]
        : [];
      if (sourceSteps.length)
        routes.push({
          tool: "source",
          label: SOURCE_LABEL[ft],
          steps: [...sourceSteps, ...officeSteps],
        });
    }
    // Never leave a step with no route at all (unknown id, or an OOXML
    // category the dictionary has no steps for): fall back to whatever the
    // report itself said, then to the category's own findings text.
    if (!routes.length) {
      const fallback = acrobatSteps.length
        ? acrobatSteps
        : [firstActionableFinding(findings) || label];
      routes.push({
        tool: ft === "pdf" ? "acrobat" : "source",
        label: ft === "pdf" ? ACROBAT_LABEL : SOURCE_LABEL[ft],
        steps: fallback,
      });
    }

    return {
      rank: i + 1,
      categoryId: id,
      title: entry?.title ?? `Fix: ${label}`,
      why: entry?.why ?? (firstActionableFinding(findings) || label),
      severity: c.severity,
      ...(i === 0 && issues.length > 1 && addsTheTags(c) ? { othersNeedThis: true } : {}),
      wcagRefs:
        failingRefs.get(id) ?? (WCAG_CATEGORY_MAP[id] ?? []).map(({ sc, name }) => ({ sc, name })),
      routes,
      ...(where ? { where } : {}),
      ...(whereImages ? { whereImages } : {}),
      ...(whereTables ? { whereTables } : {}),
      ...(whereOffice ? { whereOffice } : {}),
      detailAnchor: `#cat-${id}`,
      estimate: estimateFixTime(id, findings, ft, c.findingDetails) ?? undefined,
    };
  });
}
