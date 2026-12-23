import { ScriptCensus, type DominantScript } from "./scriptPlausibility.js";
import {
  visualHeadingCensus,
  untaggedVisualHeadings,
  type StructAttribution,
  type VisualTextItem,
} from "./visualHeadings.js";
import { classifyTitleShape } from "./titleShape.js";
import { isPlaceholderAltText } from "./placeholderAlt.js";

export interface PdfMetadata {
  creator: string | null;
  producer: string | null;
  creationDate: string | null;
  modDate: string | null;
  pdfVersion: string | null;
  isEncrypted: boolean;
  keywords: string | null;
  author: string | null;
  subject: string | null;
  pageCount: number;
}

export interface PdfjsResult {
  pageCount: number;
  hasText: boolean;
  textLength: number;
  /** First few thousand characters of extracted text, for the language
   *  plausibility check only (scoring/pdf.ts). Bounded so a 246-page report
   *  cannot balloon the result object. */
  textSample?: string;
  /** The alphabet most of the text is written in, when it is not the Latin one
   *  (scriptPlausibility.ts, 2026-12-23). Counted over the whole document. */
  dominantScript?: DominantScript | null;
  /** Every language the file declares for any of its text, read only when
   *  `dominantScript` contradicts the document's language (pdfWorker.ts).
   *  Null: could not be read. */
  declaredLanguages?: string[] | null;
  title: string | null;
  // The title is present but looks like a filename / tool-generated string
  // ("report_v3_final.pdf", "Microsoft Word - …"). Advisory signal: the
  // title is ALWAYS preserved in `title` — never nulled — so conformance
  // checks remain truthful about whether a title exists.
  titleLooksLikeFilename?: boolean;
  /** The title is a shape that cannot describe anything — a bare file name
   *  ("report_v3_final.pdf"), an authoring-tool default ("Untitled
   *  Document", "Microsoft Word - Cook.doc"), a placeholder, or a pure
   *  timestamp/hash. This is WCAG failure F25 and is SCORED; a title that is
   *  merely filename-SHAPED but carries real words sets only
   *  titleLooksLikeFilename and is an unscored advisory (2026-09-02). */
  titleIsToolGenerated?: boolean;
  /** Visual-heading census (2026-09-02): lines that look like section
   *  headings — uniformly larger or bold text followed by body text — see
   *  visualHeadings.ts. The EVIDENCE the zero-heading-tags 1.3.1 failure now
   *  requires; absent on stored reports from before it existed. */
  visualHeadingCandidateCount?: number;
  visualHeadingSamples?: string[];
  /** Lines that look like section headings but whose text is tagged as an
   *  ordinary paragraph (2026-10-06) — untaggedVisualHeadings in
   *  visualHeadings.ts, with every guard it applies. Scored only in a
   *  document that HAS heading tags (the zero-tags case is the census above).
   *  Samples are capped; the count is not. Absent on older stored reports. */
  untaggedVisualHeadingCount?: number;
  untaggedVisualHeadingSamples?: Array<{ text: string; page: number }>;
  /** Each <Table>'s area on each page it appears on, and whether the page
   *  visibly DRAWS anything there — a ruled line or a cell fill (2026-10-06).
   *  Matched to qpdf's tables by marked-content id (TableAnalysis.contentIds);
   *  a header-less table that draws nothing is a layout grid, as in Word
   *  (pdfTableDrawsNothing). Capped; absent on older stored reports. */
  tableRegions?: TableRegion[];
  /** The words of table header cells and captions, by marked-content id, so a
   *  finding can name the cell it means. Only where the page's text could be
   *  attributed; capped; never read by a score and never reported whole. */
  tableCellText?: Record<string, string>;
  author: string | null;
  subject: string | null;
  lang: string | null;
  hasOutlines: boolean;
  outlineCount: number;
  // One entry per LINK, not per annotation. A link claimed by a <Link>
  // structure element reads its text from that element's marked-content runs
  // (exact — the same id mapping the heading outline uses) and is `tagged:
  // true`; a wrapped link that spans several annotations is still one entry.
  // An annotation no element claims falls back to the text items whose origin
  // lies inside its /Rect (approximate — it can include neighbouring words)
  // and is `tagged: false`, which is its real defect. `tagged` and `page` are
  // absent on stored reports from before this census existed.
  links: Array<{
    url: string;
    text: string;
    tagged?: boolean;
    page?: number;
    /** The text above is only the URL standing in for ABSENT text (no tag
     *  text, no page text under the rectangle, on a page whose text
     *  attribution is reliable) — an image-only or invisible link. The
     *  scorer treats these as UNNAMED (WCAG 4.1.2, F89), never as the
     *  raw-URL advisory. Absent on stored reports from before 2026-09-01. */
    textIsUrlFallback?: boolean;
  }>;
  // Link-annotation tagging census across all pages: visible /Link
  // annotations (external AND internal), and how many of them no structure
  // element references. Absent (undefined) on pre-census stored reports, so
  // consumers can tell "analyzed, all tagged" (0) from "unknown".
  linkAnnotationCount?: number;
  untaggedLinkAnnotationCount?: number;
  // <Figure> elements whose descendants carry real text — Word exports text
  // boxes, sidebars, SmartArt and chart title bars this way. A Figure's /Alt
  // REPLACES its contents for a screen reader, so "add alt text" is the wrong
  // fix for these; the scorer tells the author to retag them instead. Only
  // figures WITH text are recorded (capped), with a short preview to find
  // them by. Absent on pre-census stored reports.
  textBearingFigures?: Array<{
    page: number;
    hasAlt: boolean;
    textLength: number;
    preview: string;
  }>;
  imageCount: number;
  // Painted images NOT enclosed by any /Artifact run — i.e. the content images
  // that actually participate in the reading order and require alt text. Lets
  // the scorer distinguish "every image is a decorative artifact" (no alt
  // needed) from "untagged content images" when the struct tree has 0 figures.
  nonArtifactImageCount?: number;
  // One entry per image counted in nonArtifactImageCount: the 1-indexed page
  // it is painted on and the MCIDs of every marked-content run enclosing the
  // paint, outermost first. The alt-text census matches these against
  // QpdfResult.structTreeMcidsByPage, so a figure that paints a picture
  // AND its drop shadow is one figure, not one figure plus an untagged image.
  // Absent on stored reports from before v1.166.1.
  nonArtifactImageRuns?: Array<{
    page: number;
    mcids: number[];
    /** Where the image sits on its page, as fractions of the page from its
     *  top-left corner: [left, top, right, bottom] (2026-12-03). For the
     *  report's "Where to fix it" only; never read by a score. Absent when the
     *  position could not be worked out, and on reports from before it. */
    box?: [number, number, number, number];
    /** The subset of `mcids` opened inside a form XObject, numbered in that
     *  XObject's stream rather than the page's (2026-12-03). */
    formMcids?: number[];
  }>;
  emptyPages: number[];
  /** Pages with almost no text (an entry of `emptyPages`) that paint a
   *  page-sized content image — the shape of a scanned page sitting inside an
   *  otherwise text-based document. Evidence for a finding only; never read
   *  by a score (2026-11-12). Absent on results that predate it. */
  imageOnlyPages?: number[];
  /** How many pages are a picture of a page: one content image of at least
   *  page size in pixels covers almost the whole page
   *  (PAGE_PICTURE_MIN_COVER) and the page carries almost no real text
   *  (PAGE_PICTURE_MAX_CHARS) — whether or not the image sits inside a
   *  described <Figure>, and whether or not a footer line was typed under it
   *  (2026-12-04). `pagePicturePages` lists the first 12. Absent on stored
   *  payloads. */
  pagePictureCount?: number;
  pagePicturePages?: number[];
  /** Did any page put anything on paper — text, an image of any kind, a
   *  filled or stroked path, a shading? False only when every page's drawing
   *  instructions paint nothing at all: blank pages (emptyDocument.ts,
   *  2026-12-04). Absent on stored payloads and when pdf.js failed. */
  paintedSomething?: boolean;
  // PDF/UA-1 identifier from the XMP metadata (pdfuaid:part). pdfjs parses the
  // XMP stream; `qpdf --json` (no stream-data flag) cannot expose it, so this
  // is the authoritative source for the PDF/UA conformance claim.
  hasPdfUaIdentifier?: boolean;
  pdfUaPart?: string | null;
  /** Images left out of the count as too small to be pictures (bullets,
   *  spacers) that are nevertheless painted inside tagged content: the page
   *  and the marked-content ids around each. Never counted or scored — it
   *  only lets the report say "a picture", not "a drawn shape", about a
   *  <Figure> that holds one (2026-12-04). Capped; absent on stored payloads. */
  smallImageRuns?: Array<{ page: number; mcids: number[] }>;
  // Count of /Artifact marked-content runs across page content streams
  // (headers, footers, page numbers, watermarks). Real artifacts live in the
  // content stream, not the structure tree, so this is the authoritative
  // artifact signal — qpdf's struct-tree /S=/Artifact count is almost always 0.
  artifactRunCount?: number;
  metadata: PdfMetadata;
  // Fonts that paint VISIBLE, NON-WHITESPACE text somewhere in the document:
  // BaseFont-style names (matching QpdfResult.fonts[].baseFonts) of every
  // font that shows at least one glyph outside text rendering mode 3
  // (invisible — the OCR-layer carve-out PDF/A and PDF/UA also make) whose
  // unicode is not pure whitespace. Word processors emit inter-run spaces in
  // the paragraph's default font; a space paints no glyph and extracts from
  // the encoding, not the font program, so a non-embedded font used only for
  // whitespace cannot garble anything — the scorer exempts it. An EMPTY array
  // means "analyzed, nothing paints visible text"; ABSENT (undefined) means
  // the signal is unavailable (pre-v1.79.0 stored reports, or a text run
  // whose font pdfjs could not resolve) and no exemption may be applied.
  visibleTextFontNames?: string[];
  // Per-page MCID sequence as encountered while walking each page's content
  // stream (i.e. visual draw order). Populated from pdfjs's operator list —
  // OPS.beginMarkedContentProps args include the MCID on the properties dict.
  // /Artifact-tagged marked-content runs are skipped since they do not
  // participate in the logical reading order. Key is the 1-indexed page
  // number. Compared against QpdfResult.structTreeMcidsByPage to measure
  // reading-order fidelity.
  contentStreamMcidsByPage: Record<number, number[]>;
  // Heading LEVEL + TEXT in document order, resolved from each page's struct
  // tree. qpdf's walk can only see levels ({level, tag}) — the text lives in
  // marked-content runs, which pdfjs can resolve because getStructTree()
  // content leaves and getTextContent({includeMarkedContent: true}) items
  // share the same "p{pageObjId}_mc{mcid}" id format. Optional: absent on
  // stored reports from before this field existed.
  // `textReliable: false` marks an entry from a page whose marked content
  // could not be attributed (see markedContentAttributionReliable) — the text
  // shown may be partial, so the scorer must not judge it. Absent means fine.
  headingOutline?: Array<{ level: string; text: string; textReliable?: boolean }>;
  // Heading tags whose text could not be resolved at all — no /Alt, no
  // /ActualText, no content leaves. They are deliberately absent from
  // headingOutline (blank outline rows help nobody) and counted here instead,
  // because "19 of this document's 96 headings contain no text" is a finding.
  // Absent (undefined) on stored reports predating the census, which the
  // scorer must read as "unknown", never as zero.
  headingsWithoutText?: number;
  // -------------------------------------------------------------------------
  // v1.94.0 text censuses (Matterhorn 10 and 01), computed from the SAME
  // getTextContent({includeMarkedContent: true}) item stream the heading
  // outline uses — deliberately NOT the operator list, because the text
  // layer never includes annotation appearance streams, so form-widget
  // label text can never pollute either census. Absent on stored reports
  // from before v1.94.0.
  // -------------------------------------------------------------------------
  /** Extracted characters in the Unicode Private Use Areas or U+FFFD —
   *  pdf.js's signature for glyphs whose fonts provide no usable mapping to
   *  real text (Matterhorn 10): the glyph paints, but a screen reader gets
   *  a symbol with no pronunciation. Artifact runs excluded. */
  unmappedTextCharCount?: number;
  /** Visible (non-whitespace, non-artifact) characters INSIDE a marked-
   *  content run that carries an MCID — i.e. text the structure tree can
   *  reference. */
  taggedVisibleChars?: number;
  /** The same characters by page and by the marked-content numbers around them
   *  ("4", or "4,7" for a run inside a run), so they can be looked up in the
   *  tag tree: a number on the page is no use if no tag refers to it
   *  (2026-12-23). Absent on stored payloads. */
  taggedCharsByMcid?: Record<number, Record<string, number>>;
  /** Visible non-artifact characters OUTSIDE every MCID-carrying run — text
   *  painted on the page that no structure element can reference
   *  (Matterhorn 01-005/006: real content neither tagged nor artifacted). */
  untaggedVisibleChars?: number;
  /** 1-indexed pages with untagged visible text, ascending, capped at 12 —
   *  so the finding can NAME pages to open instead of only counting. */
  untaggedTextPages?: number[];
  /** Visible characters painted INSIDE an /Artifact run — text the file
   *  tells assistive technology to skip. Headers, footers and page numbers
   *  belong there; a document's body does not (2026-12-04). Absent on
   *  stored payloads. */
  artifactVisibleChars?: number;
  /** 1-indexed pages where most of the visible text is inside /Artifact
   *  runs and it is more than a line or two (ARTIFACT_PAGE_MIN_CHARS),
   *  ascending, capped at 12 — the pages to open. */
  artifactTextPages?: number[];
  /** Whole pages of text marked as decoration (2026-12-23): how many, the
   *  first 12, and the characters on them. See decorationPages(). */
  decorationPages?: { count: number; pages: number[]; chars: number };
  error: string | null;
}

// A struct tree can be arbitrarily large; the scorer displays at most 40
// outline lines, so extraction stops well past that rather than carrying
// thousands of entries through the report payload.
const MAX_HEADING_OUTLINE_ENTRIES = 300;
// Same idea for the text-bearing figure census: the scorer lists ten.
const MAX_TEXT_BEARING_FIGURES = 200;
/** Cap on PdfjsResult.smallImageRuns. */
const MAX_SMALL_IMAGE_RUNS = 500;

/** Largest image pdf.js may decode, in pixels (width × height). Text and
 *  structure extraction never needs the pixels; the census only counts the
 *  paint operations. 40 MP covers any legitimate scanned page. */
const PDFJS_MAX_IMAGE_PIXELS = 40_000_000;

/** Smallest pixel dimension, on both sides, for an image to count as
 *  page-sized in `imageOnlyPages`. A scanned letter page at a poor 72 dpi is
 *  612 x 792; logos, icons and signatures are well under this. */
const PAGE_SIZED_IMAGE_MIN_PX = 600;
/** A page is "a picture of a page" when one such image covers at least this
 *  share of it … */
export const PAGE_PICTURE_MIN_COVER = 0.9;
/** … and the page has at most this many visible characters of real text: a
 *  page number, a running footer, a stamp. Measured on the real test set
 *  (2026-12-04): every page that meets both is either a scanned page or the
 *  full-page cover or back-cover art of a report. */
export const PAGE_PICTURE_MAX_CHARS = 100;

/** pdf.js reads every page twice: its text first, then what each page paints. */
export type PdfjsPass = 1 | 2;
export type PdfjsProgress = (pass: PdfjsPass, page: number, pages: number) => void;

export async function analyzeWithPdfjs(
  buffer: Buffer,
  opts: {
    signal?: AbortSignal;
    /** Called as each page is started, in each pass (2026-12-03): for the
     *  page's "page 140 of 200". Must not throw; a throw is ignored. */
    onPage?: PdfjsProgress;
  } = {},
): Promise<PdfjsResult> {
  const { signal } = opts;
  const pageStarted = (pass: PdfjsPass, page: number, pages: number): void => {
    try {
      opts.onPage?.(pass, page, pages);
    } catch {}
  };
  // The caller's timeout fires this. Checked at every page boundary of both
  // passes; a single enormous page is cut short by destroying the document
  // (the abort listener below), which rejects whatever pdf.js call is pending.
  const throwIfAborted = (): void => {
    if (signal?.aborted) throw new Error("pdfjs extraction aborted");
  };

  // Dynamic import since pdfjs-dist is ESM-heavy
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");

  const result: PdfjsResult = {
    pageCount: 0,
    hasText: false,
    textLength: 0,
    title: null,
    author: null,
    subject: null,
    lang: null,
    hasOutlines: false,
    outlineCount: 0,
    links: [],
    imageCount: 0,
    nonArtifactImageCount: 0,
    nonArtifactImageRuns: [],
    smallImageRuns: [],
    emptyPages: [],
    hasPdfUaIdentifier: false,
    pdfUaPart: null,
    artifactRunCount: 0,
    contentStreamMcidsByPage: {},
    headingOutline: [],
    linkAnnotationCount: 0,
    untaggedLinkAnnotationCount: 0,
    textBearingFigures: [],
    unmappedTextCharCount: 0,
    taggedVisibleChars: 0,
    untaggedVisibleChars: 0,
    untaggedTextPages: [],
    taggedCharsByMcid: {},
    artifactVisibleChars: 0,
    artifactTextPages: [],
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
      pageCount: 0,
    },
    error: null,
  };

  let doc: any = null;
  let loadingTask: any = null;
  const onAbort = (): void => {
    try {
      void Promise.resolve(loadingTask?.destroy()).catch(() => {});
    } catch {}
  };
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    throwIfAborted();
    const data = new Uint8Array(buffer);
    loadingTask = pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
      verbosity: 0, // Suppress harmless TrueType font warnings
      // Attacker bytes are parsed IN-PROCESS here (every other engine is a
      // secret-stripped child): never compile PostScript/font programs with
      // new Function, and bound image decoding so one giant image cannot
      // balloon the API's memory (2026-09-02).
      isEvalSupported: false,
      maxImageSize: PDFJS_MAX_IMAGE_PIXELS,
    });
    doc = await loadingTask.promise;
    throwIfAborted();

    result.pageCount = doc.numPages;

    // Metadata
    const metadata = await doc.getMetadata();
    const info = metadata?.info as any;
    if (info) {
      result.title = info.Title || null;
      result.author = info.Author || null;
      result.subject = info.Subject || null;
      result.lang = info.Language || null;
      result.metadata.creator = info.Creator || null;
      result.metadata.producer = info.Producer || null;
      result.metadata.creationDate = parsePdfDate(info.CreationDate) || null;
      result.metadata.modDate = parsePdfDate(info.ModDate) || null;
      result.metadata.pdfVersion = info.PDFFormatVersion || null;
      result.metadata.isEncrypted = !!info.IsEncrypted;
      result.metadata.keywords = info.Keywords || null;
      result.metadata.author = info.Author || null;
      result.metadata.subject = info.Subject || null;
    }
    result.metadata.pageCount = doc.numPages;

    // PDF/UA identifier — read pdfuaid:part from the parsed XMP metadata.
    // (qpdf --json cannot surface the compressed XMP stream, so pdfjs is the
    // authoritative source for the PDF/UA conformance claim.)
    try {
      const xmp = (metadata as any)?.metadata;
      if (xmp && typeof xmp.getAll === "function") {
        const all = xmp.getAll() || {};
        const part = all["pdfuaid:part"];
        if (part !== undefined && part !== null && `${part}`.trim() !== "") {
          result.hasPdfUaIdentifier = true;
          result.pdfUaPart = `${part}`.trim();
        }
      }
      // Fallback: XMP simple properties may be written in RDF ATTRIBUTE form
      // (<rdf:Description … pdfuaid:part="1"/>). pdfjs's MetadataParser only
      // iterates child elements of rdf:Description, so attribute-form
      // properties never reach getAll() — scan the raw packet for them.
      if (!result.hasPdfUaIdentifier && xmp && typeof xmp.getRaw === "function") {
        const raw = xmp.getRaw();
        if (typeof raw === "string" && raw.includes("pdfuaid")) {
          const m =
            raw.match(/pdfuaid:part\s*=\s*["']\s*(\d+)\s*["']/i) ??
            raw.match(/<pdfuaid:part[^>]*>\s*(\d+)\s*</i);
          if (m) {
            result.hasPdfUaIdentifier = true;
            result.pdfUaPart = m[1];
          }
        }
      }
    } catch {}

    // dc:title fallback (2026-09-01). Acrobat displays the XMP dc:title,
    // PDF/UA requires it, and PDF 2.0 deprecates the Info dictionary — yet
    // the title was read from Info.Title alone, so a PDF titled only in its
    // XMP was accused of having no title (a confirmed 2.4.2 failure worth up
    // to 21 points). The Info /Title stays authoritative when present.
    try {
      if (!result.title) {
        const xmp = (metadata as any)?.metadata;
        let t: unknown = xmp && typeof xmp.get === "function" ? xmp.get("dc:title") : undefined;
        if ((t == null || `${t}`.trim() === "") && xmp && typeof xmp.getAll === "function") {
          t = (xmp.getAll() || {})["dc:title"];
        }
        if ((t == null || `${t}`.trim() === "") && xmp && typeof xmp.getRaw === "function") {
          const raw = xmp.getRaw();
          if (typeof raw === "string" && raw.includes("dc:title")) {
            // Scope the rdf:li search to the dc:title ELEMENT — an unset
            // title is a self-closing <rdf:li/>, and a packet-wide greedy
            // match ran through it into dc:creator and captured tag soup as
            // the "title" (caught on three real corpus documents).
            const titleBlock = raw.match(/<dc:title>([\s\S]*?)<\/dc:title>/i)?.[1];
            const m =
              (titleBlock ? titleBlock.match(/<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/i) : null) ??
              raw.match(/dc:title\s*=\s*["']([^"']+)["']/i) ??
              raw.match(/<dc:title[^>]*\/?>([^<]+)<\/dc:title>/i);
            if (m && !m[1].includes("<")) t = m[1];
          }
        }
        if (typeof t === "string" && t.trim()) result.title = t.trim();
      }
    } catch {}

    // Classify (but never erase) titles that look like filenames. The old
    // behavior nulled any no-space title (/^[a-z0-9_-]+$/), which erased
    // legitimate titles like "Introduction" or "Budget2024" and produced a
    // false "no title in metadata" WCAG 2.4.2 conformance failure.
    if (result.title) {
      const shape = classifyTitleShape(result.title);
      if (shape !== "descriptive") result.titleLooksLikeFilename = true;
      if (shape === "tool-generated") result.titleIsToolGenerated = true;
    }

    // Outlines/bookmarks
    try {
      const outline = await doc.getOutline();
      if (outline && outline.length > 0) {
        result.hasOutlines = true;
        result.outlineCount = outline.length;
      }
    } catch {}

    // Extract text and links from all pages
    let totalText = "";
    // Visual-heading census input (2026-09-02): every painted text item with
    // its rendered size, position, and — when the loaded font's name says so
    // — boldness. Cheap (one entry per item already in hand).
    const visualItems: VisualTextItem[] = [];
    // The pdf.js font id ("g_d0_f1") of each visual item, by index, and the
    // ids used on each page — bold is resolved in the SECOND pass, once the
    // page's fonts exist (see resolveBoldFonts).
    const visualFontIds: Array<string | null> = [];
    const fontIdsByPage = new Map<number, Set<string>>();
    const boldByFontId = new Map<string, boolean>();
    const attribution: StructAttribution = {
      headingIds: new Set(),
      elementById: new Map(),
      unreliablePages: new Set(),
    };
    const tableCellText: Record<string, string> = {};
    const scripts = new ScriptCensus();
    const decoration = new DecorationPages();
    // Visible characters on each page, artifact text included (index = page - 1).
    const pageVisibleChars: number[] = [];
    const pendingTablePages = new Map<number, { tree: unknown; boxes: Map<string, number[]> }>();
    for (let i = 1; i <= doc.numPages; i++) {
      throwIfAborted();
      pageStarted(1, i, doc.numPages);
      const page = await doc.getPage(i);

      // Text content. includeMarkedContent interleaves begin/endMarkedContent
      // marker items (no `str`) into the stream for the heading-text pass
      // below — filter to real text items so pageText/emptyPages/textLength
      // keep their exact pre-existing semantics.
      const textContent = await page.getTextContent({ includeMarkedContent: true });
      const textItems = textContent.items.filter((item: any) => typeof item.str === "string");
      collectVisualItems(
        i,
        textItems,
        visualItems,
        visualFontIds,
        fontIdsByPage,
        markedContentIdsOf(textContent.items),
      );
      const pageText = textItems.map((item: any) => item.str || "").join(" ");
      totalText += pageText + " ";
      scripts.add(pageText);

      // Track empty pages (pages with negligible text content)
      if (pageText.trim().length < 10) {
        result.emptyPages.push(i);
      }

      // v1.94.0 text censuses (Matterhorn 10 + 01) over the same item stream.
      const census = censusTextItems(textContent.items);
      result.unmappedTextCharCount! += census.unmappedChars;
      result.taggedVisibleChars! += census.taggedVisibleChars;
      result.untaggedVisibleChars! += census.untaggedVisibleChars;
      if (census.taggedVisibleChars > 0) result.taggedCharsByMcid![i] = census.charsByMcid;
      if (census.untaggedVisibleChars > 0 && result.untaggedTextPages!.length < 12) {
        result.untaggedTextPages!.push(i);
      }
      result.artifactVisibleChars! += census.artifactVisibleChars;
      pageVisibleChars.push(
        census.taggedVisibleChars + census.untaggedVisibleChars + census.artifactVisibleChars,
      );
      if (
        census.artifactVisibleChars >= ARTIFACT_PAGE_MIN_CHARS &&
        census.artifactVisibleChars > census.taggedVisibleChars + census.untaggedVisibleChars &&
        result.artifactTextPages!.length < 12
      ) {
        result.artifactTextPages!.push(i);
      }

      // This page's struct tree, fetched once and shared by the link-text
      // pass, the heading outline, and the figure census. Never fatal: a page
      // with a broken or absent tree just contributes nothing to them.
      let tree: any = null;
      let textById: Map<string, string> | null = null;
      try {
        tree = await page.getStructTree();
        if (tree) textById = buildMarkedContentTextMap(textContent.items);
      } catch {}
      decoration.addPage(
        i,
        artifactTexts(textContent.items),
        census.taggedVisibleChars + census.untaggedVisibleChars,
        tree ? hasDescribedPicture(tree) : false,
      );

      // Whether this page's text could be attributed to its tags at all —
      // computed ONCE and honored by every census that reads textById: the
      // heading outline (v1.110.0), tagged-link text, and the figure-text
      // census (both v1.116.0). One page, one verdict; a census that judged
      // unattributable text would be reporting our limit as the document's.
      const pageTextReliable =
        !textById ||
        markedContentAttributionReliable({
          textItems: (textContent.items as any[]).filter(
            (it: any) => typeof it?.str === "string" && it.str,
          ).length,
          idsSeen: (textContent.items as any[]).filter(
            (it: any) =>
              typeof it?.type === "string" &&
              it.type.startsWith("beginMarkedContent") &&
              typeof it.id === "string" &&
              it.id,
          ).length,
          idsWithText: textById.size,
        });

      // Pages carrying <Table> elements, for the drawn-or-bare table check
      // (2026-10-06): the regions are finished in the operator-list pass
      // below, which knows what the page paints.
      if (tree && pageTextReliable && treeHasTable(tree)) {
        pendingTablePages.set(i, { tree, boxes: textBoxesById(textContent.items) });
        if (textById) collectTableCellText(tree, textById, tableCellText);
      }

      // Where each marked-content id sits in the tree, for the
      // untagged-visual-heading check (2026-10-06). A page whose text could
      // not be attributed says nothing about it.
      if (tree && textById) {
        try {
          collectStructAttribution(tree, textById, attribution);
        } catch {}
        if (!pageTextReliable) attribution.unreliablePages.add(i);
      }

      // Link annotations. A link's text is what its <Link> element contains —
      // exact marked-content runs, not "whatever text starts inside the
      // rectangle" (which bled "here . FOID statistics are available" into a
      // link on "here", and split a line-wrapped link into a fragment "PA").
      // Geometry is kept only for annotations no element claims; those are
      // reported as untagged, which is their actual defect.
      try {
        const annotations = await page.getAnnotations();
        const linkAnnots = annotations.filter(
          (a: any) => a?.subtype === "Link" && !isHiddenAnnotation(a),
        );
        const annotById = new Map<string, any>();
        for (const a of linkAnnots) {
          const id = normalizeAnnotationId(a.id);
          if (id) annotById.set(id, a);
        }
        const claimed = new Set<any>();
        const structLinks =
          tree && textById
            ? collectStructTreeLinks(tree, textById, { textReliable: pageTextReliable })
            : [];
        for (const sl of structLinks) {
          const annots = sl.annotationIds.map((id) => annotById.get(id)).filter(Boolean);
          for (const a of annots) claimed.add(a);
          const urls = [
            ...new Set(
              annots
                .map((a: any) => a.url)
                .filter((u: unknown): u is string => typeof u === "string" && u.length > 0),
            ),
          ];
          if (urls.length === 0) continue; // internal (GoTo) link, or no annotation at all
          const derived =
            sl.text ||
            annots
              .map((a: any) => findLinkText(a, textItems))
              .filter(Boolean)
              .join(" ");
          const text = derived || urls[0];
          // No tag text and no page text under the rectangle: an image-only
          // or invisible link. The URL stands in for display; the flag lets
          // the scorer treat it as UNNAMED (F89) rather than a raw-URL
          // advisory — but only on a page whose text attribution is
          // reliable, because on a page we could not read, absent text
          // proves nothing (the Canva empty-pairs shape).
          const textIsUrlFallback = !derived && pageTextReliable ? true : undefined;
          for (const url of urls)
            result.links.push({ url, text, tagged: true, page: i, textIsUrlFallback });
        }
        let untagged = 0;
        for (const annot of linkAnnots) {
          if (claimed.has(annot)) continue;
          untagged++;
          if (annot.url) {
            const found = findLinkText(annot, textItems);
            result.links.push({
              url: annot.url,
              text: found || annot.url,
              tagged: false,
              page: i,
              textIsUrlFallback: !found && pageTextReliable ? true : undefined,
            });
          }
        }
        result.linkAnnotationCount = (result.linkAnnotationCount ?? 0) + linkAnnots.length;
        result.untaggedLinkAnnotationCount = (result.untaggedLinkAnnotationCount ?? 0) + untagged;
      } catch {}

      // Heading text. The outline is capped, but the text-less COUNT is not
      // gated on that cap — the proportion the scorer works from has to stay
      // honest on a document with more headings than the outline can hold.
      //
      // A page whose text could not be attributed to its tags contributes its
      // headings MARKED, never counted: on such a page every heading looks
      // empty and every resolved one may be partial, and neither is a fact
      // about the document.
      try {
        if (tree && textById) {
          const reliable = pageTextReliable;
          const { entries, withoutText } = collectStructTreeHeadings(tree, textById);
          if (result.headingOutline!.length < MAX_HEADING_OUTLINE_ENTRIES) {
            result.headingOutline!.push(
              ...(reliable ? entries : entries.map((e) => ({ ...e, textReliable: false }))),
            );
          }
          if (reliable) {
            result.headingsWithoutText = (result.headingsWithoutText ?? 0) + withoutText;
          }
        }
      } catch {}

      // Figures that contain text (see PdfjsResult.textBearingFigures).
      try {
        if (tree && textById && result.textBearingFigures!.length < MAX_TEXT_BEARING_FIGURES) {
          result.textBearingFigures!.push(
            ...collectTextBearingFigures(tree, textById, i, pageTextReliable),
          );
        }
      } catch {}
      releasePage(page);
    }
    if (result.textBearingFigures!.length > MAX_TEXT_BEARING_FIGURES) {
      result.textBearingFigures!.length = MAX_TEXT_BEARING_FIGURES;
    }
    if (result.headingOutline!.length > MAX_HEADING_OUTLINE_ENTRIES) {
      result.headingOutline!.length = MAX_HEADING_OUTLINE_ENTRIES;
    }

    // Count meaningful images via operator list (fallback when QPDF can't detect them)
    // Filters out tiny/decorative images and counts each place an image is
    // drawn once. This is an approximate count — it includes decorative
    // graphics that may not need alt text.
    const OPS = pdfjsLib.OPS as Record<string, number>;
    const imageOps = new Set(
      [OPS.paintImageXObject, OPS.paintJpegXObject, OPS.paintImageXObjectRepeat].filter(
        (v) => v !== undefined,
      ),
    );
    const MIN_IMAGE_DIM = 50; // pixels — skip spacers, borders, tiny decorative elements
    const seenPerPage = new Set<string>();
    let imageCount = 0;
    // Subset of imageCount painted OUTSIDE any /Artifact run — the content images.
    let nonArtifactImageCount = 0;
    // …and, for each of those, the runs it is painted inside (see PdfjsResult).
    const nonArtifactImageRuns: NonNullable<PdfjsResult["nonArtifactImageRuns"]> = [];
    // Images skipped as too small to be pictures that are painted inside
    // tagged content (see PdfjsResult.smallImageRuns).
    const smallImageRuns: NonNullable<PdfjsResult["smallImageRuns"]> = [];
    // Count top-level /Artifact marked-content runs (a run nested inside
    // another artifact is not counted twice). This is the real artifact signal
    // — artifacts live in the content stream, not the structure tree.
    let artifactRunCount = 0;
    // Marked-content operators surface MCIDs in visual/draw order. We
    // capture them per page so the scorer can compare this content-stream
    // sequence against the struct-tree sequence from QPDF (reading-order
    // fidelity check). /Artifact-tagged runs are skipped because they do
    // not participate in logical reading order.
    const bdcOp = OPS.beginMarkedContentProps;
    const bmcOp = OPS.beginMarkedContent;
    const emcOp = OPS.endMarkedContent;
    // Font-usage tracking (see visibleTextFontNames on PdfjsResult). setFont
    // ops carry the loaded font's internal id; commonObjs resolves it to the
    // translated font whose `.name` is the /BaseFont-style name qpdf's census
    // records. Text state (current font, render mode) is saved/restored with
    // q/Q like any other graphics state.
    const setFontOp = OPS.setFont;
    const setTextRenderingModeOp = OPS.setTextRenderingMode;
    const saveOp = OPS.save;
    const restoreOp = OPS.restore;
    const showTextOps = new Set(
      [
        OPS.showText,
        OPS.showSpacedText,
        OPS.nextLineShowText,
        OPS.nextLineSetSpacingShowText,
      ].filter((v) => v !== undefined),
    );
    const visibleTextFonts = new Set<string>();
    const tableRegions: TableRegion[] = [];
    // A text run painted visible glyphs under a font pdfjs could not resolve:
    // the usage signal is incomplete, so it must not be used for exemptions.
    let fontResolutionFailed = false;
    const emptyPageSet = new Set(result.emptyPages);
    const imageOnlyPages: number[] = [];
    // Every operation that leaves a mark on the page (see paintedSomething).
    const markingOps = new Set(
      [
        OPS.stroke,
        OPS.closeStroke,
        OPS.fill,
        OPS.eoFill,
        OPS.fillStroke,
        OPS.eoFillStroke,
        OPS.closeFillStroke,
        OPS.closeEOFillStroke,
        OPS.shadingFill,
        OPS.showText,
        OPS.showSpacedText,
        OPS.nextLineShowText,
        OPS.nextLineSetSpacingShowText,
        OPS.paintImageXObject,
        OPS.paintJpegXObject,
        OPS.paintImageXObjectRepeat,
        OPS.paintImageMaskXObject,
        OPS.paintImageMaskXObjectGroup,
        OPS.paintImageMaskXObjectRepeat,
        OPS.paintInlineImageXObject,
        OPS.paintInlineImageXObjectGroup,
        OPS.paintSolidColorImageMask,
      ].filter((v) => v !== undefined),
    );
    let paintedSomething = false;
    let pagePictureCount = 0;
    const pagePicturePages: number[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      throwIfAborted();
      pageStarted(2, i, doc.numPages);
      const page = await doc.getPage(i);
      const ops = await page.getOperatorList();
      resolveBoldFonts(page, fontIdsByPage.get(i), boldByFontId);
      seenPerPage.clear();
      let paintsPageSizedContentImage = false;
      // The largest share of this page one page-sized content image covers.
      let pageImageCover = 0;
      const tablePage = pendingTablePages.get(i);
      if (tablePage && tableRegions.length < MAX_TABLE_REGIONS) {
        try {
          const painted = paintedPathBoxes(ops.fnArray, ops.argsArray, OPS);
          tableRegions.push(...tableRegionsForPage(tablePage.tree, tablePage.boxes, painted, i));
        } catch {}
      }
      const pageMcids: number[] = [];
      // Stack of "is this marked-content run inside an /Artifact?" flags.
      const artifactStack: boolean[] = [];
      // Parallel stack: each open run's MCID, or null when it carries none.
      const mcidStack: Array<number | null> = [];
      // Parallel: was the run opened inside a form XObject? Its MCID is then
      // numbered in that XObject's own stream, not the page's (2026-12-03).
      const mcidInForm: boolean[] = [];
      let formDepth = 0;
      let currentFontName: string | null = null;
      let renderMode = 0;
      const textStateStack: Array<{ font: string | null; mode: number }> = [];
      // The current transform, for where each image is painted (cm, q/Q and
      // form XObjects, as paintedPathBoxes tracks it).
      let ctm: Matrix = IDENTITY;
      const ctmStack: Matrix[] = [];
      let viewport: PageViewport | null = null;
      try {
        viewport = page.getViewport({ scale: 1 }) as PageViewport;
      } catch {}
      for (let j = 0; j < ops.fnArray.length; j++) {
        const fn = ops.fnArray[j];
        if (!paintedSomething && markingOps.has(fn)) paintedSomething = true;
        // Marked-content tracking. BMC and BDC push onto the stack, EMC pops.
        // pdfjs-dist normalizes the tag (args[0]) as either a plain string
        // ("P", "Artifact") or a {name: string} object depending on how the
        // PDF encoded it. The properties arg for BDC (args[1]) is either a
        // bare MCID number (common case — pdfjs flattens {MCID n} to n) or
        // a dict for non-MCID property sets, or null.
        if (fn === bmcOp) {
          const tag = ops.argsArray[j]?.[0];
          const isArtifact = isArtifactTag(tag);
          if (isArtifact && !artifactStack.some((f) => f)) artifactRunCount++;
          artifactStack.push(isArtifact);
          mcidStack.push(null);
          mcidInForm.push(formDepth > 0);
        } else if (fn === bdcOp) {
          const tag = ops.argsArray[j]?.[0];
          const props = ops.argsArray[j]?.[1];
          const isArtifact = isArtifactTag(tag);
          if (isArtifact && !artifactStack.some((f) => f)) artifactRunCount++;
          artifactStack.push(isArtifact);
          mcidStack.push(extractMcid(props));
          mcidInForm.push(formDepth > 0);
          if (!isArtifact) {
            // Check if *any enclosing* run is an artifact (exclude the
            // just-pushed frame — it's this run, which is non-artifact).
            const enclosingArtifact = artifactStack.slice(0, -1).some((f) => f);
            if (!enclosingArtifact) {
              const mcid = extractMcid(props);
              if (mcid !== null) pageMcids.push(mcid);
            }
          }
          continue;
        } else if (fn === emcOp) {
          artifactStack.pop();
          mcidStack.pop();
          mcidInForm.pop();
        }

        if (fn === setFontOp) {
          const loadedName = ops.argsArray[j]?.[0];
          currentFontName = null;
          if (typeof loadedName === "string") {
            try {
              const fontObj = page.commonObjs.has(loadedName)
                ? page.commonObjs.get(loadedName)
                : null;
              if (fontObj && typeof (fontObj as any).name === "string") {
                currentFontName = (fontObj as any).name;
              }
            } catch {}
          }
          continue;
        }
        if (fn === setTextRenderingModeOp) {
          const mode = ops.argsArray[j]?.[0];
          if (typeof mode === "number") renderMode = mode;
          continue;
        }
        if (fn === saveOp) {
          textStateStack.push({ font: currentFontName, mode: renderMode });
          ctmStack.push(ctm);
        } else if (fn === restoreOp) {
          const prev = textStateStack.pop();
          if (prev) {
            currentFontName = prev.font;
            renderMode = prev.mode;
          }
          ctm = ctmStack.pop() ?? ctm;
        } else if (fn === OPS.transform) {
          const m = asMatrix(ops.argsArray[j]);
          if (m) ctm = composeMatrix(ctm, m);
        } else if (fn === OPS.paintFormXObjectBegin) {
          ctmStack.push(ctm);
          formDepth++;
          const m = asMatrix(ops.argsArray[j]?.[0]);
          if (m) ctm = composeMatrix(ctm, m);
        } else if (fn === OPS.paintFormXObjectEnd) {
          ctm = ctmStack.pop() ?? ctm;
          formDepth = Math.max(0, formDepth - 1);
        } else if (showTextOps.has(fn)) {
          // Mode 3 is invisible text — the OCR-layer carve-out. Every other
          // mode paints (or clips with) real glyph shapes.
          if (renderMode !== 3 && paintsNonWhitespace(ops.argsArray[j])) {
            if (currentFontName) {
              visibleTextFonts.add(currentFontName);
            } else {
              fontResolutionFailed = true;
            }
          }
        }

        // Two more ways a picture is put on a page (2026-12-04), which the
        // count never looked at: an IMAGE MASK — a one-bit stencil painted in
        // the current colour, how line art and black-and-white scans are
        // often stored — and an INLINE image, whose pixels sit in the page's
        // own drawing instructions. pdf.js describes each by an object
        // holding its pixel size; one with no usable size is not guessed at.
        // (A run of many small stencils or inline images reaches us merged
        // into a "group" or "repeat" operation: glyph-like fragments, left
        // out as they always were.)
        const stencilOrInline =
          fn === OPS.paintImageMaskXObject || fn === OPS.paintInlineImageXObject;
        if (!imageOps.has(fn) && !stencilOrInline) continue;
        const paintArg = ops.argsArray[j]?.[0];
        let imgName: unknown = paintArg;
        let ownDims: { w: number; h: number } | null = null;
        if (stencilOrInline) {
          const described = paintArg as { data?: unknown; width?: unknown; height?: unknown };
          if (!described || typeof described !== "object") continue;
          ownDims = imagePixelSize([null, described.width, described.height]);
          if (!ownDims) continue;
          imgName = typeof described.data === "string" ? described.data : `inline_${j}`;
        }
        if (typeof imgName !== "string") continue;
        let pageSized = false;
        // The image's size in pixels. pdf.js writes it into the paint itself
        // ([objId, width, height]) — read there, the answer is the same on
        // every run. It used to be read only from the decoded image, which
        // exists or not depending on how far pdf.js's image decoding had got
        // (2026-12-03): real files were never decoded in time, so their
        // spacers and bullets counted as content images, while small test
        // files always were. The decoded image is still asked when the paint
        // does not say (a repeated image carries scales, not pixels).
        let dims =
          ownDims ?? (fn === OPS.paintImageXObject ? imagePixelSize(ops.argsArray[j]) : null);
        if (!dims) {
          try {
            const imgData = page.objs.has(imgName)
              ? page.objs.get(imgName)
              : page.commonObjs.has(imgName)
                ? page.commonObjs.get(imgName)
                : null;
            if (
              imgData &&
              typeof imgData === "object" &&
              "width" in imgData &&
              "height" in imgData
            ) {
              dims = imagePixelSize([imgName, (imgData as any).width, (imgData as any).height]);
            }
          } catch {
            // If we can't resolve the image, count it conservatively
          }
        }
        // Where it is painted: the report's place for it, and the size test.
        // A repeated image is painted at several places: no one box.
        const box =
          viewport && fn !== OPS.paintImageXObjectRepeat
            ? imageBoxOnPage(ctm, viewport)
            : undefined;
        // One picture per PLACE it is drawn (2026-12-04). This used to keep
        // one per stored image per page, so a photograph drawn once inside a
        // described figure and twice more outside the tags was one described
        // picture, and three figures sharing an image were one picture and
        // two "drawn shapes". The same image drawn again in the same place
        // and the same run (an overprint) is still one.
        const inArtifact = artifactStack.some((f) => f);
        const paintKey = `${imgName}|${inArtifact ? "a" : ""}|${mcidStack.filter((m) => m !== null).join(",")}|${box ? box.join(",") : ""}`;
        if (seenPerPage.has(paintKey)) continue;
        seenPerPage.add(paintKey);
        if (dims) {
          // Small in pixels is a spacer or a bullet — unless it is drawn large
          // (red/blue 2026-12-03): a 40-pixel icon shown two inches wide is a
          // picture a reader sees. An image a few pixels across can show only
          // a colour or a band, whatever its size, so it stays skipped.
          //
          // And it is a spacer only when it is small BOTH ways as drawn
          // (2026-12-04). "Under 50 pixels in either direction" also threw
          // out a 600-by-45 letterhead banner and a 48-pixel logo drawn an
          // inch wide.
          if (
            (dims.w < MIN_IMAGE_DIM || dims.h < MIN_IMAGE_DIM) &&
            !shownLarge(dims, box) &&
            !drawnAsPicture(dims, box, viewport)
          ) {
            if (!inArtifact && smallImageRuns.length < MAX_SMALL_IMAGE_RUNS) {
              const mcids = mcidStack.filter((m): m is number => m !== null);
              if (mcids.length > 0) smallImageRuns.push({ page: i, mcids });
            }
            continue; // skip tiny images
          }
          pageSized = dims.w >= PAGE_SIZED_IMAGE_MIN_PX && dims.h >= PAGE_SIZED_IMAGE_MIN_PX;
        }
        imageCount++;
        // An image is a content image only if no enclosing marked-content run is
        // an /Artifact. Artifacted images are decorative and need no alt text.
        if (!artifactStack.some((f) => f)) {
          if (pageSized) paintsPageSizedContentImage = true;
          if (pageSized && box)
            pageImageCover = Math.max(pageImageCover, (box[2] - box[0]) * (box[3] - box[1]));
          nonArtifactImageCount++;
          const formMcids = mcidStack.filter(
            (m, k): m is number => m !== null && mcidInForm[k] === true,
          );
          nonArtifactImageRuns.push({
            page: i,
            mcids: mcidStack.filter((m): m is number => m !== null),
            ...(formMcids.length > 0 ? { formMcids } : {}),
            ...(box ? { box } : {}),
          });
        }
      }
      if (pageMcids.length > 0) {
        result.contentStreamMcidsByPage[i] = pageMcids;
      }
      if (paintsPageSizedContentImage && emptyPageSet.has(i)) imageOnlyPages.push(i);
      if (
        pageImageCover >= PAGE_PICTURE_MIN_COVER &&
        (pageVisibleChars[i - 1] ?? 0) <= PAGE_PICTURE_MAX_CHARS
      ) {
        pagePictureCount++;
        if (pagePicturePages.length < 12) pagePicturePages.push(i);
      }
      // Everything this page contributes has been copied out by now (bold
      // fonts are resolved above, straight after getOperatorList).
      releasePage(page);
    }
    result.imageOnlyPages = imageOnlyPages;
    result.pagePictureCount = pagePictureCount;
    result.paintedSomething = paintedSomething;
    result.pagePicturePages = pagePicturePages;
    result.imageCount = imageCount;
    result.tableRegions = tableRegions;
    if (Object.keys(tableCellText).length > 0) result.tableCellText = tableCellText;
    result.nonArtifactImageCount = nonArtifactImageCount;
    result.nonArtifactImageRuns = nonArtifactImageRuns;
    result.smallImageRuns = smallImageRuns;
    result.artifactRunCount = artifactRunCount;
    // Left ABSENT (never an empty array) when any visible run's font could not
    // be resolved — an incomplete usage census must not drive exemptions.
    if (!fontResolutionFailed) {
      result.visibleTextFontNames = [...visibleTextFonts].sort();
    }

    visualItems.forEach((item, index) => {
      const fontId = visualFontIds[index];
      item.bold = fontId ? (boldByFontId.get(fontId) ?? false) : false;
    });
    const visual = visualHeadingCensus(visualItems);
    result.visualHeadingCandidateCount = visual.candidateCount;
    result.visualHeadingSamples = visual.samples;
    const untagged = untaggedVisualHeadings(visualItems, attribution);
    result.untaggedVisualHeadingCount = untagged.count;
    result.untaggedVisualHeadingSamples = untagged.samples.slice(0, MAX_UNTAGGED_HEADING_SAMPLES);

    result.textLength = totalText.trim().length;
    result.hasText = result.textLength > 50; // Minimum meaningful text
    result.textSample = totalText.trim().slice(0, 4000);
    result.dominantScript = scripts.dominant();
    const hiddenPages = decoration.result();
    if (hiddenPages) result.decorationPages = hiddenPages;
  } catch (err) {
    // An abort is the caller's own timeout, already reported as one.
    if (!signal?.aborted) console.error("pdfjs-dist error:", err);
    result.error = "pdfjs-dist parsing failed";
  } finally {
    signal?.removeEventListener("abort", onAbort);
    if (doc) {
      try {
        await doc.destroy();
      } catch {}
    }
  }

  return result;
}

/**
 * Let go of one page's decoded images and cached operator list once the page
 * has been read. Without this pdf.js keeps every page's `objs` and operator
 * list alive until `doc.destroy()`, so peak memory grew with the page count.
 *
 * Safe between pages: `PDFPageProxy.cleanup()` (pdfjs-dist 4.10) clears only
 * that page's own `objs` and intent states. Fonts and cross-page images live
 * in the document-wide `commonObjs`, which it does not touch, so a later
 * page's font-name and bold lookups still resolve. It is called at the end of
 * the iteration rather than in a `finally` because a page that throws ends the
 * whole extraction, and `doc.destroy()` in the caller's `finally` releases
 * everything then.
 */
function releasePage(page: any): void {
  try {
    page?.cleanup?.();
  } catch {}
}

// Title shape lives in titleShape.ts (shared by every format since
// 2026-10-05); re-exported here for existing callers.
export { classifyTitleShape, isFilenameLikeTitle } from "./titleShape.js";
export type { TitleShape } from "./titleShape.js";

/**
 * Font-name boldness for the visual-heading census. The loaded font's
 * PostScript name ("Arial-BoldMT", "Calibri,Bold") is the only bold signal a
 * PDF reliably carries. Unresolvable → not bold; size still counts.
 *
 * RESOLVED AFTER getOperatorList, NOT AFTER getTextContent (2026-11-12). This
 * used to look the font up in page.commonObjs straight after getTextContent,
 * on the belief that text extraction loads a page's fonts there. It does not:
 * pdf.js publishes font objects to the page only while building the operator
 * list. Every lookup missed, every line read as "not bold", and the census's
 * second kind of heading — bold at body size, the way Word sets headings in
 * most reports — had never once been detected. Only larger text was.
 *
 * It went unnoticed because a title that wrapped was being counted line by
 * line (see mergeWrappedLines in visualHeadings.ts): a research report with
 * bold 12-point section headings still "failed headings", on the evidence of
 * its own title. Fixing the wrap removed the accident and exposed this.
 */
function resolveBoldFonts(
  page: any,
  fontIds: Set<string> | undefined,
  boldByFontId: Map<string, boolean>,
): void {
  if (!fontIds) return;
  for (const fontId of fontIds) {
    if (boldByFontId.has(fontId)) continue;
    try {
      const fontObj = page.commonObjs?.has?.(fontId) ? page.commonObjs.get(fontId) : null;
      // Not loaded on this page: leave it unresolved — another page that uses
      // the same font may still resolve it.
      if (!fontObj) continue;
      const name = typeof fontObj.name === "string" ? fontObj.name : "";
      boldByFontId.set(
        fontId,
        fontObj.bold === true ||
          /bold|black|heavy|semibold|demibold|extrabold|ultrabold/i.test(name) ||
          /[,-]\s*(bd|bld)\b/i.test(name),
      );
    } catch {
      // Unresolvable → not bold (the default when the id is absent).
    }
  }
}

function collectVisualItems(
  pageNumber: number,
  textItems: any[],
  out: VisualTextItem[],
  fontIds: Array<string | null>,
  fontIdsByPage: Map<number, Set<string>>,
  mcids: Array<string | null> = [],
): void {
  textItems.forEach((item, index) => {
    const tr = item?.transform;
    if (!Array.isArray(tr) || tr.length < 6) return;
    const size = Math.hypot(tr[0], tr[1]) || (typeof item.height === "number" ? item.height : 0);
    if (!(size > 0)) return;
    const fontId = typeof item.fontName === "string" ? item.fontName : null;
    if (fontId) {
      const set = fontIdsByPage.get(pageNumber) ?? new Set<string>();
      set.add(fontId);
      fontIdsByPage.set(pageNumber, set);
    }
    fontIds.push(fontId);
    out.push({
      page: pageNumber,
      str: String(item.str ?? ""),
      size,
      // Filled in after the operator-list pass — see resolveBoldFonts.
      bold: false,
      x: Number(tr[4]),
      y: Number(tr[5]),
      width: typeof item.width === "number" ? item.width : NaN,
      mcid: mcids[index] ?? null,
    });
  });
}

function findLinkText(annot: any, textItems: any[]): string {
  if (!annot.rect || !textItems) return "";

  const [x1, y1, x2, y2] = annot.rect;
  const matchingTexts: string[] = [];

  for (const item of textItems) {
    if (!item.transform) continue;
    const tx = item.transform[4];
    const ty = item.transform[5];

    // Check if text item overlaps with link rect (with some tolerance)
    if (tx >= x1 - 5 && tx <= x2 + 5 && ty >= y1 - 5 && ty <= y2 + 5) {
      if (item.str?.trim()) {
        matchingTexts.push(item.str.trim());
      }
    }
  }

  return matchingTexts.join(" ");
}

// ---------------------------------------------------------------------------
// v1.94.0 text censuses (Matterhorn 10 + 01). Pure function over a
// getTextContent({ includeMarkedContent: true }) item stream, so it is
// unit-testable with synthetic items (the pdfjsHeadingOutline.test.ts
// pattern) and immune to annotation appearance streams by construction.
// ---------------------------------------------------------------------------

/** Character codes pdf.js uses when a glyph has no usable text mapping: the
 *  three Private Use Areas plus the replacement character. A reader hears
 *  nothing useful for these — the extraction-visible face of a missing
 *  ToUnicode/cmap (Matterhorn 10). */
export function isUnmappedChar(code: number): boolean {
  return (
    (code >= 0xe000 && code <= 0xf8ff) ||
    (code >= 0xf0000 && code <= 0xffffd) ||
    (code >= 0x100000 && code <= 0x10fffd) ||
    code === 0xfffd
  );
}

export interface TextCensus {
  /** Non-artifact extracted characters that are PUA/replacement — unmapped. */
  unmappedChars: number;
  /** Visible (non-whitespace) non-artifact chars inside an MCID-bearing run. */
  taggedVisibleChars: number;
  /** Visible non-artifact chars outside every MCID-bearing run. */
  untaggedVisibleChars: number;
  /** Visible chars inside an /Artifact run, whatever else encloses them. */
  artifactVisibleChars: number;
  /** taggedVisibleChars by the marked-content numbers around them. */
  charsByMcid: Record<string, number>;
}

/** A page is named as "mostly marked as decoration" only when its artifact
 *  text is more than a running header and a page number could be. */
export const ARTIFACT_PAGE_MIN_CHARS = 200;

/**
 * Census one page's text items. Marked-content marker items nest: a text
 * item is TAGGED when any enclosing frame carries an id (the same
 * "p…_mc…" ids the struct tree references), and ignored entirely when any
 * enclosing frame is an /Artifact (artifact text is deliberately outside
 * the reading order — headers, footers, page numbers). Exported for tests.
 */
export function censusTextItems(items: unknown[]): TextCensus {
  const census: TextCensus = {
    unmappedChars: 0,
    taggedVisibleChars: 0,
    untaggedVisibleChars: 0,
    artifactVisibleChars: 0,
    charsByMcid: {},
  };
  const stack: Array<{ id: string | null; artifact: boolean }> = [];
  for (const raw of items) {
    const item = raw as any;
    if (item?.type === "beginMarkedContent" || item?.type === "beginMarkedContentProps") {
      const tag = typeof item.tag === "string" ? item.tag : "";
      stack.push({
        id: typeof item.id === "string" && item.id.length > 0 ? item.id : null,
        artifact: tag === "Artifact" || tag === "/Artifact",
      });
      continue;
    }
    if (item?.type === "endMarkedContent") {
      stack.pop();
      continue;
    }
    if (typeof item?.str !== "string" || item.str.length === 0) continue;
    if (stack.some((f) => f.artifact)) {
      for (const ch of item.str) if (ch.trim() !== "") census.artifactVisibleChars++;
      continue;
    }
    const ids = stack.flatMap((f) => (f.id ? [f.id] : []));
    const tagged = ids.length > 0;
    let visible = 0;
    for (const ch of item.str) {
      const code = ch.codePointAt(0)!;
      if (isUnmappedChar(code)) census.unmappedChars++;
      if (ch.trim() === "") continue; // whitespace paints nothing
      visible++;
    }
    if (tagged) {
      census.taggedVisibleChars += visible;
      // pdf.js names a run "p{page object}_mc{number}".
      const key = ids.map((id) => /_mc(\d+)$/.exec(id)?.[1] ?? "?").join(",");
      if (visible > 0) census.charsByMcid[key] = (census.charsByMcid[key] ?? 0) + visible;
    } else census.untaggedVisibleChars += visible;
  }
  return census;
}

/** The strings painted inside /Artifact runs on one page. Exported for tests. */
export function artifactTexts(items: unknown[]): string[] {
  const out: string[] = [];
  const stack: boolean[] = [];
  let open = 0;
  for (const raw of items) {
    const item = raw as any;
    if (item?.type === "beginMarkedContent" || item?.type === "beginMarkedContentProps") {
      const artifact = item.tag === "Artifact" || item.tag === "/Artifact";
      stack.push(artifact);
      if (artifact) open++;
    } else if (item?.type === "endMarkedContent") {
      if (stack.pop()) open--;
    } else if (open > 0 && typeof item?.str === "string" && item.str.trim() !== "") {
      out.push(item.str);
    }
  }
  return out;
}

/** Whether the page has a picture or formula with a description: a chart's
 *  labels are rightly decoration when the chart itself is described. */
export function hasDescribedPicture(node: any, depth = 0): boolean {
  if (!node || depth > 200) return false;
  if (
    typeof node.alt === "string" &&
    node.alt.trim() !== "" &&
    !/^(Span|Link|Reference|Note)$/.test(node.role ?? "")
  ) {
    return true;
  }
  return (
    Array.isArray(node.children) &&
    node.children.some((c: any) => hasDescribedPicture(c, depth + 1))
  );
}

/** From this share of a page's text, the page as a whole is hidden. */
export const DECORATION_PAGE_MIN_SHARE = 0.9;

/**
 * Finds whole pages whose text is marked as decoration (2026-12-23).
 *
 * textMarkedAsArtifact() asks whether MOST of a document is hidden, so one page
 * of a table in an annual report, every word of it decoration, scored 100. A
 * page counts when at least ARTIFACT_PAGE_MIN_CHARS characters on it are
 * decoration, they are at least nine tenths of its text, and it has no
 * described picture. Text that is also decoration on another page is not
 * counted: that is a header, a footer or a notice, the proper use of the mark.
 */
export class DecorationPages {
  private onPages = new Map<string, number>();
  private candidates: Array<{ page: number; texts: string[]; readable: number }> = [];

  /** Digits aside, so "Page 3 of 9" is the same text as "Page 4 of 9". */
  private static key(text: string): string | null {
    const key = text.replace(/\s+/g, " ").trim().replace(/\d+/g, "#");
    return key.length >= 8 ? key.slice(0, 200) : null;
  }
  private static visible(text: string): number {
    return text.replace(/\s/g, "").length;
  }

  addPage(page: number, texts: string[], readable: number, describedPicture: boolean): void {
    const seen = new Set<string>();
    let chars = 0;
    for (const text of texts) {
      chars += DecorationPages.visible(text);
      const key = DecorationPages.key(text);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const n = this.onPages.get(key);
      if (n !== undefined || this.onPages.size < 50_000) this.onPages.set(key, (n ?? 0) + 1);
    }
    if (describedPicture || chars < ARTIFACT_PAGE_MIN_CHARS) return;
    if (chars / (chars + readable) >= DECORATION_PAGE_MIN_SHARE) {
      this.candidates.push({ page, texts, readable });
    }
  }

  result(): { count: number; pages: number[]; chars: number } | null {
    const pages: number[] = [];
    let total = 0;
    for (const c of this.candidates) {
      let chars = 0;
      for (const text of c.texts) {
        const key = DecorationPages.key(text);
        if (!key || (this.onPages.get(key) ?? 1) < 2) chars += DecorationPages.visible(text);
      }
      if (chars < ARTIFACT_PAGE_MIN_CHARS) continue;
      if (chars / (chars + c.readable) < DECORATION_PAGE_MIN_SHARE) continue;
      pages.push(c.page);
      total += chars;
    }
    return pages.length > 0
      ? { count: pages.length, pages: pages.slice(0, 12), chars: total }
      : null;
  }
}

// Build "p{pageObjId}_mc{mcid}" → text from a getTextContent({
// includeMarkedContent: true }) item stream. begin/endMarkedContent items
// nest; a text run belongs to the NEAREST enclosing run that has an id (BMC
// runs have none — their text still belongs to the enclosing MCID run for
// struct-tree purposes). Exported for tests.
/**
 * Could this page's text be attached to its tags at all?
 *
 * On some pages pdf.js emits every marked-content boundary as an immediately
 * closed empty pair and delivers the text separately, so no run can be matched
 * to a tag. controls/DVFR_Biennial_Report_2024 page 2 is the case that taught
 * us: 168 text items, 17 marked-content ids, text for exactly ONE of them.
 * Five ordinary <H1> tags looked empty, and a conformance-clean document went
 * from 100/A to 79/C on the strength of it.
 *
 * "We could not attribute this page" and "these headings are empty" are
 * different statements and only one of them is ours to make. A page that fails
 * this test is excluded from the heading census rather than counted against
 * the document. Deliberately narrow: it needs enough text for the ratio to
 * mean anything, and enough ids to average over. Exported for tests.
 */
export function markedContentAttributionReliable(page: {
  textItems: number;
  idsSeen: number;
  idsWithText: number;
}): boolean {
  const { textItems, idsSeen, idsWithText } = page;
  if (textItems <= MIN_TEXT_ITEMS_TO_JUDGE_ATTRIBUTION) return true;
  if (idsSeen <= MIN_IDS_TO_JUDGE_ATTRIBUTION) return true;
  return idsWithText / idsSeen >= MIN_ATTRIBUTED_ID_SHARE;
}

/** Below this much text on the page, the attribution ratio is noise. */
const MIN_TEXT_ITEMS_TO_JUDGE_ATTRIBUTION = 20;
/** And below this many marked-content ids there is nothing to average. */
const MIN_IDS_TO_JUDGE_ATTRIBUTION = 2;
/** Share of ids that must have received text for the page to be judged. */
const MIN_ATTRIBUTED_ID_SHARE = 0.5;

export function buildMarkedContentTextMap(items: unknown[]): Map<string, string> {
  const map = new Map<string, string>();
  const stack: Array<string | null> = [];
  for (const raw of items) {
    const item = raw as any;
    if (item?.type === "beginMarkedContent" || item?.type === "beginMarkedContentProps") {
      stack.push(typeof item.id === "string" && item.id ? item.id : null);
    } else if (item?.type === "endMarkedContent") {
      stack.pop();
    } else if (typeof item?.str === "string" && (item.str || item.hasEOL === true)) {
      // A line end (hasEOL) is a word boundary pdf.js reports instead of a
      // space glyph — on the last item of the line, or as a separate empty
      // item ({str: "", hasEOL: true}) when the break falls between chunks.
      // Without it a link wrapped across two lines reads
      // "RevocationEnforcement". Consumers collapse whitespace anyway.
      const piece = item.hasEOL === true ? `${item.str} ` : item.str;
      for (let i = stack.length - 1; i >= 0; i--) {
        const id = stack[i];
        if (id) {
          map.set(id, (map.get(id) ?? "") + piece);
          break;
        }
      }
    }
  }
  return map;
}

/** The innermost marked-content id each TEXT item (those with a `str`) was
 *  painted in, index-aligned with them — the same stack walk as
 *  buildMarkedContentTextMap, so the two always agree. null = untagged text
 *  or an artifact. Exported for tests. */
export function markedContentIdsOf(items: unknown[]): Array<string | null> {
  const out: Array<string | null> = [];
  const stack: Array<string | null> = [];
  for (const raw of items) {
    const item = raw as any;
    if (item?.type === "beginMarkedContent" || item?.type === "beginMarkedContentProps") {
      stack.push(typeof item.id === "string" && item.id ? item.id : null);
    } else if (item?.type === "endMarkedContent") {
      stack.pop();
    } else if (typeof item?.str === "string") {
      let id: string | null = null;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i]) {
          id = stack[i]!;
          break;
        }
      }
      out.push(id);
    }
  }
  return out;
}

/** Bound on the samples kept for the report; the count is never capped. */
const MAX_UNTAGGED_HEADING_SAMPLES = 50;

let structElementSeq = 0;

/** Record, for every content leaf of one page's serialized struct tree, whether
 *  it lies inside a heading element and which BLOCK element (nearest non-Span
 *  ancestor) holds it — with that element's role and its text on this page.
 *  pdf.js resolves roles through the RoleMap, so a custom tag mapped to P
 *  reads P. Exported for tests. */
export function collectStructAttribution(
  tree: unknown,
  textById: Map<string, string>,
  out: StructAttribution,
): void {
  const keys = new Map<object, { key: string; role: string; text: string }>();
  const elementInfo = (node: any): { key: string; role: string; text: string } => {
    let d = keys.get(node);
    if (!d) {
      d = {
        key: `el${++structElementSeq}`,
        role: String(node.role),
        text: structNodeText(node, textById),
      };
      keys.set(node, d);
    }
    return d;
  };
  const visit = (node: any, inHeading: boolean, block: any): void => {
    if (!node || typeof node !== "object") return;
    if (node.type === "content" && typeof node.id === "string") {
      if (inHeading) out.headingIds.add(node.id);
      if (block) out.elementById.set(node.id, elementInfo(block));
      return;
    }
    let heading = inHeading;
    let nearestBlock = block;
    if (typeof node.role === "string") {
      if (HEADING_ROLE.test(node.role)) heading = true;
      if (node.role !== "Span") nearestBlock = node;
    }
    if (Array.isArray(node.children))
      for (const c of node.children) visit(c, heading, nearestBlock);
  };
  visit(tree, false, null);
}

const MAX_TABLE_CELL_TEXTS = 20_000;
const MAX_TABLE_CELL_CHARS = 120;

/** The words of one page's header cells and captions, by marked-content id. */
function collectTableCellText(
  tree: unknown,
  textById: Map<string, string>,
  out: Record<string, string>,
): void {
  let held = Object.keys(out).length;
  const visit = (n: any, wanted: boolean, depth: number): void => {
    if (!n || typeof n !== "object" || depth > 200 || held >= MAX_TABLE_CELL_TEXTS) return;
    // A table inside a header cell or a caption holds data of its own, which
    // is never quoted: only a header cell or a caption turns the reading on.
    const take =
      n.role === "TH" || n.role === "Caption" || (wanted && n.role !== "Table" && n.role !== "TD");
    if (n.type === "content" && typeof n.id === "string" && take) {
      const text = textById.get(n.id);
      // The id is pdf.js's own form: never a name that could reach a prototype.
      if (text?.trim() && /^p\d+R\d*_mc\d+$/.test(n.id) && !Object.hasOwn(out, n.id)) {
        out[n.id] = text.slice(0, MAX_TABLE_CELL_CHARS);
        held += 1;
      }
    }
    if (Array.isArray(n.children)) for (const c of n.children) visit(c, take, depth + 1);
  };
  visit(tree, false, 0);
}

/** One table's area on one page, and whether anything is drawn in it. */
export interface TableRegion {
  /** The first marked-content ids of the table's cells on this page. */
  ids: string[];
  page: number;
  drawn: boolean;
  /** Header cells (<TH>) on this page, and every one without text or /Alt
   *  (2026-10-06): headers that label nothing. Reported, never scored. */
  emptyHeaders?: boolean;
}

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
/** p → m(n(p)): apply n first, then m. */
const composeMatrix = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const asMatrix = (v: unknown): Matrix | null =>
  Array.isArray(v) && v.length >= 6 && v.slice(0, 6).every((x) => Number.isFinite(x))
    ? (v.slice(0, 6) as Matrix)
    : null;
/** An image's pixel size from pdf.js's paint arguments, [objId, width,
 *  height]; null when they are not two positive numbers. Exported for tests. */
export function imagePixelSize(args: unknown): { w: number; h: number } | null {
  const a = args as unknown[] | undefined;
  const [w, h] = [a?.[1], a?.[2]];
  return typeof w === "number" && typeof h === "number" && w > 0 && h > 0 ? { w, h } : null;
}

/** An image under 50 pixels is still a picture when it is drawn over at
 *  least this share of the page and is at least SMALL_PICTURE_MIN_PX each
 *  way (2026-12-03). Exported for tests. */
export const SHOWN_LARGE_PAGE_SHARE = 0.05;
export const SMALL_PICTURE_MIN_PX = 8;
export function shownLarge(
  dims: { w: number; h: number },
  box: [number, number, number, number] | undefined,
): boolean {
  if (!box || dims.w < SMALL_PICTURE_MIN_PX || dims.h < SMALL_PICTURE_MIN_PX) return false;
  return (box[2] - box[0]) * (box[3] - box[1]) >= SHOWN_LARGE_PAGE_SHARE;
}

/** An image under 50 pixels one way is still a picture when it is drawn at
 *  least this long in EITHER direction, in points, and is at least
 *  SMALL_PICTURE_MIN_PX each way (2026-12-04): a banner, a logo, a signature
 *  strip. The same 50 as the pixel rule — at 72 dots to the inch the two
 *  agree — so an image is a spacer only when it is small both in what it
 *  holds and in how it is shown. Bullets and list icons are drawn smaller
 *  than this both ways; a hairline or a stretched pixel fails the pixel
 *  floor. Exported for tests. */
export const DRAWN_PICTURE_MIN_PT = 50;
export function drawnAsPicture(
  dims: { w: number; h: number },
  box: [number, number, number, number] | undefined,
  viewport: { width: number; height: number } | null,
): boolean {
  if (!box || !viewport) return false;
  if (dims.w < SMALL_PICTURE_MIN_PX || dims.h < SMALL_PICTURE_MIN_PX) return false;
  const drawnWidth = (box[2] - box[0]) * viewport.width;
  const drawnHeight = (box[3] - box[1]) * viewport.height;
  return Math.max(drawnWidth, drawnHeight) >= DRAWN_PICTURE_MIN_PT;
}

/** The part of pdf.js's PageViewport this file uses. */
export interface PageViewport {
  width: number;
  height: number;
  convertToViewportRectangle(rect: number[]): number[];
}

/**
 * Where an image painted under `ctm` sits on the page, as fractions of the
 * page from its top-left corner, as a reader sees it (the viewport applies
 * the page's rotation and crop): [left, top, right, bottom]. An image is the
 * unit square of its own space. Undefined when the numbers say nothing
 * usable — a degenerate transform, or an image wholly off the page.
 */
export function imageBoxOnPage(
  ctm: Matrix,
  viewport: PageViewport,
): [number, number, number, number] | undefined {
  const corners = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ].map(([x, y]) => [ctm[0] * x! + ctm[2] * y! + ctm[4], ctm[1] * x! + ctm[3] * y! + ctm[5]]);
  const xs = corners.map((c) => c[0]!);
  const ys = corners.map((c) => c[1]!);
  const { width, height } = viewport;
  if (!(width > 0 && height > 0)) return undefined;
  let r: number[];
  try {
    r = viewport.convertToViewportRectangle([
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ]);
  } catch {
    return undefined;
  }
  if (!Array.isArray(r) || r.length < 4 || !r.every(Number.isFinite)) return undefined;
  const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  const box: [number, number, number, number] = [
    clamp(Math.min(r[0]!, r[2]!) / width),
    clamp(Math.min(r[1]!, r[3]!) / height),
    clamp(Math.max(r[0]!, r[2]!) / width),
    clamp(Math.max(r[1]!, r[3]!) / height),
  ];
  return box[2] > box[0] && box[3] > box[1] ? box : undefined;
}

/** Near-white or transparent paints nothing on a white page. */
const paintsNothing = (rgb: number[] | null): boolean =>
  rgb === null || (rgb[0]! >= 245 && rgb[1]! >= 245 && rgb[2]! >= 245);
const asRgb = (args: unknown): number[] | null => {
  const a = args as unknown[] | undefined;
  if (typeof a?.[0] === "string") {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(a[0]);
    return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : [0, 0, 0];
  }
  const nums = (a ?? []).slice(0, 3).map(Number);
  return nums.length === 3 && nums.every(Number.isFinite) ? nums : [0, 0, 0];
};

/**
 * The page-space bounding boxes of every path the page VISIBLY paints — a
 * stroke or fill in a colour that shows on white (2026-10-06). Walks pdf.js's
 * operator list tracking the current transform (cm, q/Q, form XObjects) and
 * the fill/stroke colours; each constructPath carries its own user-space box
 * (minMax), mapped through the transform. Clipping paths (ended with endPath,
 * never painted) draw nothing. `ops` is pdf.js's OPS map, passed in so this
 * stays pure. Exported for tests.
 */
export function paintedPathBoxes(
  fnArray: ArrayLike<number>,
  argsArray: ArrayLike<unknown>,
  ops: Record<string, number>,
): number[][] {
  const STROKE = new Set(
    ["stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"]
      .map((k) => ops[k])
      .filter((v): v is number => v !== undefined),
  );
  const FILL = new Set(
    ["fill", "eoFill", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"]
      .map((k) => ops[k])
      .filter((v): v is number => v !== undefined),
  );
  let ctm: Matrix = IDENTITY;
  let fill: number[] | null = [0, 0, 0];
  let stroke: number[] | null = [0, 0, 0];
  const stack: Array<{ ctm: Matrix; fill: number[] | null; stroke: number[] | null }> = [];
  let pending: number[] | null = null;
  const out: number[][] = [];
  for (let j = 0; j < fnArray.length; j++) {
    const fn = fnArray[j];
    const args = argsArray[j] as unknown[] | undefined;
    if (fn === ops.save) {
      stack.push({ ctm, fill, stroke });
    } else if (fn === ops.restore) {
      const prev = stack.pop();
      if (prev) ({ ctm, fill, stroke } = prev);
    } else if (fn === ops.transform) {
      const m = asMatrix(args);
      if (m) ctm = composeMatrix(ctm, m);
    } else if (fn === ops.paintFormXObjectBegin) {
      stack.push({ ctm, fill, stroke });
      const m = asMatrix(args?.[0]);
      if (m) ctm = composeMatrix(ctm, m);
    } else if (fn === ops.paintFormXObjectEnd) {
      const prev = stack.pop();
      if (prev) ({ ctm, fill, stroke } = prev);
    } else if (fn === ops.setFillRGBColor) {
      fill = asRgb(args);
    } else if (fn === ops.setStrokeRGBColor) {
      stroke = asRgb(args);
    } else if (fn === ops.setFillTransparent) {
      fill = null;
    } else if (fn === ops.setStrokeTransparent) {
      stroke = null;
    } else if (fn === ops.constructPath) {
      const mm = args?.[2] as ArrayLike<number> | undefined;
      if (mm && mm.length >= 4 && [0, 1, 2, 3].every((k) => Number.isFinite(mm[k]))) {
        const corners = [
          [mm[0]!, mm[1]!],
          [mm[2]!, mm[3]!],
          [mm[0]!, mm[3]!],
          [mm[2]!, mm[1]!],
        ].map(([x, y]) => [ctm[0] * x! + ctm[2] * y! + ctm[4], ctm[1] * x! + ctm[3] * y! + ctm[5]]);
        pending = [
          Math.min(...corners.map((c) => c[0]!)),
          Math.min(...corners.map((c) => c[1]!)),
          Math.max(...corners.map((c) => c[0]!)),
          Math.max(...corners.map((c) => c[1]!)),
        ];
      } else {
        pending = null;
      }
    } else if ((STROKE.has(fn!) || FILL.has(fn!)) && pending) {
      const visible =
        (STROKE.has(fn!) && !paintsNothing(stroke)) || (FILL.has(fn!) && !paintsNothing(fill));
      if (visible) out.push(pending);
      pending = null;
    } else if (fn === ops.endPath) {
      pending = null;
    }
  }
  return out;
}

/** How far beyond a table's text a ruled line or fill may sit (cell padding
 *  and borders) and still belong to it. */
const TABLE_REGION_MARGIN_PT = 8;
/** A painted shape this many times larger than the table is a page or panel
 *  background, not the table's own drawing. */
const MAX_TABLE_SHAPE_AREA_RATIO = 4;
const MAX_REGION_IDS = 12;

/**
 * Each <Table> in one page's serialized struct tree: its area (the union of
 * its cells' text boxes on this page, `boxById` keyed by marked-content id)
 * and whether any visibly painted path (`painted`, page space) lies in that
 * area — excluding shapes far larger than the table, which are backgrounds.
 * A table with no attributable text yields no region: no evidence either way.
 * Exported for tests.
 */
export function tableRegionsForPage(
  tree: unknown,
  boxById: Map<string, number[]>,
  painted: number[][],
  page: number,
): TableRegion[] {
  const tables: any[] = [];
  const findTables = (n: any): void => {
    if (!n || typeof n !== "object") return;
    if (n.role === "Table") tables.push(n);
    if (Array.isArray(n.children)) for (const c of n.children) findTables(c);
  };
  findTables(tree);
  const regions: TableRegion[] = [];
  for (const table of tables) {
    const ids: string[] = [];
    const collect = (n: any): void => {
      if (!n || typeof n !== "object") return;
      if (n.type === "content" && typeof n.id === "string") ids.push(n.id);
      if (Array.isArray(n.children)) for (const c of n.children) collect(c);
    };
    collect(table);
    // Header cells with no attributable text and no /Alt label nothing.
    const headerCells: any[] = [];
    const findHeaders = (n: any): void => {
      if (!n || typeof n !== "object") return;
      if (n.role === "TH") {
        headerCells.push(n);
        return;
      }
      if (Array.isArray(n.children)) for (const c of n.children) findHeaders(c);
    };
    findHeaders(table);
    const cellHasLabel = (cell: any): boolean => {
      if (typeof cell.alt === "string" && cell.alt.trim()) return true;
      let found = false;
      const visit = (n: any): void => {
        if (found || !n || typeof n !== "object") return;
        if (n.type === "content" && typeof n.id === "string" && boxById.has(n.id)) {
          found = true;
          return;
        }
        if (Array.isArray(n.children)) for (const c of n.children) visit(c);
      };
      visit(cell);
      return found;
    };
    const emptyHeaders = headerCells.length > 0 && !headerCells.some(cellHasLabel);
    let box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const id of ids) {
      const b = boxById.get(id);
      if (!b) continue;
      box = [
        Math.min(box[0]!, b[0]!),
        Math.min(box[1]!, b[1]!),
        Math.max(box[2]!, b[2]!),
        Math.max(box[3]!, b[3]!),
      ];
    }
    if (!Number.isFinite(box[0])) continue;
    const ex = [
      box[0]! - TABLE_REGION_MARGIN_PT,
      box[1]! - TABLE_REGION_MARGIN_PT,
      box[2]! + TABLE_REGION_MARGIN_PT,
      box[3]! + TABLE_REGION_MARGIN_PT,
    ];
    const area = Math.max(1, (ex[2]! - ex[0]!) * (ex[3]! - ex[1]!));
    const drawn = painted.some(
      (q) =>
        q[0]! <= ex[2]! &&
        q[2]! >= ex[0]! &&
        q[1]! <= ex[3]! &&
        q[3]! >= ex[1]! &&
        (q[2]! - q[0]!) * (q[3]! - q[1]!) <= MAX_TABLE_SHAPE_AREA_RATIO * area,
    );
    regions.push({
      ids: ids.filter((id) => boxById.has(id)).slice(0, MAX_REGION_IDS),
      page,
      drawn,
      ...(emptyHeaders ? { emptyHeaders } : {}),
    });
  }
  return regions;
}

/** Text-item boxes by marked-content id, page space — a table region's area. */
function textBoxesById(items: unknown[]): Map<string, number[]> {
  const ids = markedContentIdsOf(items);
  const textItems = (items as any[]).filter((it) => typeof it?.str === "string");
  const out = new Map<string, number[]>();
  textItems.forEach((it, k) => {
    const id = ids[k];
    const tr = it?.transform;
    if (!id || !it.str.trim() || !Array.isArray(tr) || tr.length < 6) return;
    const x = Number(tr[4]);
    const y = Number(tr[5]);
    const w = Number.isFinite(it.width) ? Number(it.width) : 0;
    const h =
      Number.isFinite(it.height) && it.height > 0
        ? Number(it.height)
        : Math.hypot(tr[2], tr[3]) || 10;
    if (![x, y].every(Number.isFinite)) return;
    const b = out.get(id) ?? [Infinity, Infinity, -Infinity, -Infinity];
    out.set(id, [
      Math.min(b[0]!, x),
      Math.min(b[1]!, y),
      Math.max(b[2]!, x + w),
      Math.max(b[3]!, y + h),
    ]);
  });
  return out;
}

const MAX_TABLE_REGIONS = 400;

/** Whether a serialized struct tree holds any <Table> element. */
function treeHasTable(tree: unknown): boolean {
  let found = false;
  const visit = (n: any): void => {
    if (found || !n || typeof n !== "object") return;
    if (n.role === "Table") {
      found = true;
      return;
    }
    if (Array.isArray(n.children)) for (const c of n.children) visit(c);
  };
  visit(tree);
  return found;
}

// Serialized getStructTree() heading roles: H1–H6, or generic H (no level).
const HEADING_ROLE = /^H[1-6]?$/;

const normalizeWhitespace = (s: string): string => s.replace(/\s+/g, " ").trim();

// The concatenated text of a serialized struct node's content leaves,
// including leaves nested under Spans and other child elements, with
// whitespace collapsed. Exported for tests.
export function structNodeText(node: unknown, textById: Map<string, string>): string {
  const parts: string[] = [];
  const walk = (n: any): void => {
    if (!n || typeof n !== "object") return;
    if (n.type === "content" && typeof n.id === "string") {
      const t = textById.get(n.id);
      if (t) parts.push(t);
      return;
    }
    if (Array.isArray(n.children)) for (const c of n.children) walk(c);
  };
  walk(node);
  return normalizeWhitespace(parts.join(" "));
}

// Walk a serialized struct tree (page.getStructTree()) and resolve each
// heading node's text: the node's /Alt or /ActualText when the author
// provided one, else the concatenated text of its content leaves.
//
// Headings whose text cannot be resolved stay OUT of the outline — a list of
// blank lines helps nobody — but they are COUNTED (v1.110.0). A heading tag
// containing no text is a defect in its own right, and while this walker
// merely skipped them it was one the report could not see: a 246-page annual
// report carried 19 of them and scored only for its level skips. Exported for
// tests.
export function collectStructTreeHeadings(
  tree: unknown,
  textById: Map<string, string>,
): { entries: Array<{ level: string; text: string }>; withoutText: number } {
  const entries: Array<{ level: string; text: string }> = [];
  let withoutText = 0;
  const visit = (node: any): void => {
    if (!node || typeof node !== "object") return;
    if (typeof node.role === "string" && HEADING_ROLE.test(node.role)) {
      const alt = typeof node.alt === "string" ? normalizeWhitespace(node.alt) : "";
      const text = alt || structNodeText(node, textById);
      if (text) entries.push({ level: node.role, text });
      else withoutText++;
      return;
    }
    if (Array.isArray(node.children)) for (const c of node.children) visit(c);
  };
  visit(tree);
  return { entries, withoutText };
}

// pdf.js serializes an OBJR kid as {type:"object", id:"<ref>"} — or, when
// the OBJR is the element's only kid and the annotation carries a
// /StructParent, as {type:"annotation", id:"pdfjs_internal_id_<ref>"}.
// getAnnotations() reports the same ref as the annotation's `id`. Normalize
// both to the bare ref so they can be matched.
const ANNOTATION_ID_PREFIX = "pdfjs_internal_id_";
function normalizeAnnotationId(id: unknown): string | null {
  if (typeof id !== "string" || id.length === 0) return null;
  return id.startsWith(ANNOTATION_ID_PREFIX) ? id.slice(ANNOTATION_ID_PREFIX.length) : id;
}

// Annotation flag bits (ISO 32000-1 §12.5.3): Hidden (bit 2) and NoView
// (bit 6) annotations are never presented, so they are outside the tagging
// census — PDF/UA 7.18.1 exempts them too.
function isHiddenAnnotation(annot: any): boolean {
  const flags = annot?.annotationFlags;
  return typeof flags === "number" && (flags & (2 | 32)) !== 0;
}

// Every <Link> element in a serialized struct tree, with its resolved text
// and the (normalized) ids of the annotations it references. Text is the
// element's content runs; a content-less Link falls back to its /Alt (the
// accessible name an author gave an image link). Exported for tests.
export function collectStructTreeLinks(
  tree: unknown,
  textById: Map<string, string>,
  // v1.116.0: on a page whose attribution failed, struct-derived text can be
  // a fragment of somebody else's sentence — worse than no text, because a
  // non-empty fragment suppresses the geometry fallback that served links
  // before this census existed. The annotation claim and the author-given
  // /Alt both come from the structure tree itself and are unaffected.
  opts: { textReliable?: boolean } = {},
): Array<{ text: string; annotationIds: string[] }> {
  const textReliable = opts.textReliable !== false;
  const out: Array<{ text: string; annotationIds: string[] }> = [];
  const annotationIds = (node: any): string[] => {
    const ids: string[] = [];
    const walk = (n: any): void => {
      if (!n || typeof n !== "object" || !Array.isArray(n.children)) return;
      for (const c of n.children) {
        if (c?.type === "object" || c?.type === "annotation") {
          const id = normalizeAnnotationId(c.id);
          if (id) ids.push(id);
        } else if (c && typeof c === "object" && typeof c.role === "string") {
          walk(c);
        }
      }
    };
    walk(node);
    return ids;
  };
  const visit = (node: any): void => {
    if (!node || typeof node !== "object") return;
    if (node.role === "Link") {
      const alt = typeof node.alt === "string" ? normalizeWhitespace(node.alt) : "";
      out.push({
        text: (textReliable ? structNodeText(node, textById) : "") || alt,
        annotationIds: annotationIds(node),
      });
      return;
    }
    if (Array.isArray(node.children)) for (const c of node.children) visit(c);
  };
  visit(tree);
  return out;
}

const FIGURE_PREVIEW_CHARS = 80;

// Every <Figure> element on a page whose descendants carry text — a Word
// text box, sidebar, SmartArt, or chart title bar exported as a figure.
// Figures with no text (pictures, vector drawings) are not reported; they
// are ordinary alt-text candidates. `hasAlt` mirrors qpdf's definition
// (pdf.js puts /Alt or /ActualText in `alt`). Exported for tests.
export function collectTextBearingFigures(
  tree: unknown,
  textById: Map<string, string>,
  page: number,
  // v1.116.0: whether this page's marked-content attribution held (see
  // markedContentAttributionReliable). On a page where it did not, the map's
  // text can belong to anything — asserting "this figure contains text" on it
  // would be a false positive with retag-don't-describe advice attached, so
  // the census stays silent there. A miss beats a false accusation.
  textReliable = true,
): Array<{ page: number; hasAlt: boolean; textLength: number; preview: string }> {
  const out: Array<{ page: number; hasAlt: boolean; textLength: number; preview: string }> = [];
  if (!textReliable) return out;
  const visit = (node: any): void => {
    if (!node || typeof node !== "object") return;
    if (node.role === "Figure") {
      const text = structNodeText(node, textById);
      if (text) {
        out.push({
          page,
          hasAlt:
            typeof node.alt === "string" &&
            node.alt.trim().length > 0 &&
            !isPlaceholderAltText(node.alt),
          textLength: text.length,
          preview:
            text.length > FIGURE_PREVIEW_CHARS
              ? `${text.slice(0, FIGURE_PREVIEW_CHARS - 1)}…`
              : text,
        });
      }
      return;
    }
    if (Array.isArray(node.children)) for (const c of node.children) visit(c);
  };
  visit(tree);
  return out;
}

// Does a show-text op's args paint anything beyond whitespace? pdfjs glyph
// arrays mix Glyph objects with bare numbers (TJ kerning adjustments — never
// painted). A glyph whose unicode is pure whitespace paints no marks; a glyph
// with NO unicode mapping might paint anything, so it counts as visible (the
// conservative direction — an unmapped glyph in a non-embedded font is the
// worst garbling case, and must keep the font flagged).
function paintsNonWhitespace(args: unknown[]): boolean {
  const glyphs = Array.isArray(args) ? args.find((a) => Array.isArray(a)) : undefined;
  if (!Array.isArray(glyphs)) return false;
  for (const g of glyphs) {
    if (typeof g === "number") continue;
    if (typeof g === "string") {
      if (g.trim() !== "") return true;
      continue;
    }
    if (g && typeof g === "object") {
      const u = (g as any).unicode;
      if (typeof u === "string" && u.length > 0 && u.trim() === "") continue;
      return true;
    }
  }
  return false;
}

// pdfjs-dist passes the tag on a marked-content op either as a plain string
// ("P", "Artifact") or as a { name: string } object — normalize both forms
// when checking for artifact runs (which do not participate in reading order).
function isArtifactTag(tag: any): boolean {
  if (typeof tag === "string") {
    return tag === "Artifact" || tag === "/Artifact";
  }
  if (tag && typeof tag === "object" && "name" in tag) {
    return (tag as any).name === "Artifact";
  }
  return false;
}

// pdfjs-dist simplifies the BDC properties arg. When the only property is
// /MCID, the worker emits the MCID as a bare number. Otherwise it emits a
// dict (possibly including an MCID key). Handle both shapes plus the legacy
// "/MCID"-keyed form in case a different pdfjs build surfaces it.
function extractMcid(props: any): number | null {
  if (typeof props === "number" && Number.isInteger(props)) return props;
  if (props && typeof props === "object") {
    const mcid = (props as any).MCID ?? (props as any)["/MCID"];
    if (typeof mcid === "number" && Number.isInteger(mcid)) return mcid;
  }
  return null;
}

/** Parse PDF date strings like "D:20240115120000+05'30'" into ISO format */
function parsePdfDate(raw: string | undefined): string | null {
  if (!raw) return null;
  // Strip the "D:" prefix and quotes
  const cleaned = raw.replace(/^D:/, "").replace(/'/g, "");
  // Format: YYYYMMDDHHmmSS(+|-)HH'mm'
  const match = cleaned.match(/^(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/);
  if (!match) return raw; // Return raw string if we can't parse
  const [, y, m = "01", d = "01", h = "00", min = "00", s = "00"] = match;
  try {
    const date = new Date(`${y}-${m}-${d}T${h}:${min}:${s}Z`);
    return date.toISOString();
  } catch {
    return raw;
  }
}
