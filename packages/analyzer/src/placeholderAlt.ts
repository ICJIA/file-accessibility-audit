/**
 * Alt text that is not a description (2026-10-06, user decision: "count it as
 * missing", in every format).
 *
 * WCAG lists it as a failure of 1.1.1: F30, "text alternatives that are not
 * alternatives (e.g., filenames or placeholder text)". Producers write it when
 * the author writes nothing:
 *   - Google Slides and python-pptx put the image's FILE NAME in the
 *     description (a real Google Slides export in the test set, every picture
 *     "GA details.png" and the like; python-pptx 1.0.2, verified);
 *   - openpyxl writes "Picture" on every image (its own source, 3.1.5);
 *   - real PDFs in the test set carry /Alt (image 1) … (image 4).
 *   - OpenDataLoader — the remediation pipeline's auto-tagger — labels
 *     figures it cannot describe "Table (page 30)" or "Illustration
 *     (page 1)" (user decision 2026-10-06, the same "count it as missing"):
 *     real remediated reports jumped a whole grade on alt text made only of
 *     these labels; two agency reports in the test set carry the same label
 *     written "Illustration on page 32".
 * A screen reader announces "GA details dot png" — nothing about the picture.
 *
 * EXACT matches only: the WHOLE description must be an image file name (or a
 * path to one), a single placeholder word optionally numbered, or an object
 * type and a page and nothing else ("Table (page 30)", "Illustration on page
 * 32"). A real description that merely mentions a picture ("Photo of the
 * board members", "Image related to 2008") is never caught — vague, maybe,
 * but a description.
 *
 * MORE OF THE SAME (2026-12-04, the accuracy review). Each addition is still
 * the WHOLE text and nothing else:
 *   - nothing but punctuation, or the single letter "x" ("." and "x" are what
 *     gets typed to make a "missing alt text" warning go away);
 *   - the words an author leaves for later: "TODO", "TBD", "alt text",
 *     "description", "null", "undefined" — alone, with or without brackets;
 *   - a camera's or phone's own file name with no extension ("DSC00123",
 *     "IMG_1234", "PXL_20240501_101422");
 *   - a screenshot's default name ("Screenshot 2024-05-01 at 10.14.22",
 *     "Screen Shot (12)");
 *   - Word's and PowerPoint's own machine-written guess, which always ends
 *     "Description automatically generated" (sometimes "… with low
 *     confidence"; newer versions end "AI-generated content may be
 *     incorrect."): the author was shown it and did not review it, and the
 *     text says so itself. The real test set has 54 of them, among them "A
 *     bed in a room" in a report on prisons and "A picture containing text,
 *     soup, dish" on a report about deaths in custody.
 * NOT added: single ordinary nouns — "logo", "chart", "map", "icon", or the
 * name of a thing. Short, perhaps too short, but an answer to "what is
 * this?". Neither "logo" nor "chart" occurs alone in the real test set (428
 * alt texts), so there was nothing to measure them against; what the test
 * set does have is "Man", "Bank", "Money" and "Users" on the icons of a fact
 * sheet, which are real one-word descriptions. Whether one word is enough is
 * a person's call, and "Logo" and "Chart" have been pinned as standing
 * descriptions since 2026-10-06 (placeholderAltText.test.ts).
 */
const IMAGE_EXTENSIONS = "png|jpe?g|jfif|gif|bmp|tiff?|emf|wmf|svg|webp|heic|heif";
const FILE_NAME_RE = new RegExp(`^[^<>"|?*\\r\\n]{0,240}\\.(?:${IMAGE_EXTENSIONS})$`, "i");
const PLACEHOLDER_WORD_RE =
  /^(?:picture|image|img|photo|photograph|graphic|figure|spacer|placeholder|untitled)(?:[\s_-]*\d+)?$/i;
/** An object type and a page, nothing else: "Table (page 30)",
 *  "Illustration on page 32". */
const PAGE_LABEL_RE =
  /^(?:table|image|figure|chart|graph|picture|diagram|illustration)\s*(?:\(\s*page\s+\d+\s*\)|on\s+page\s+\d+)$/i;
/** Nothing but the punctuation typed to fill a box, or the lone letter "x".
 *  (Not every symbol: "✓" or "→" as a figure's replacement text is real.) */
const NO_WORDS_RE = /^(?:[\s.\-_?*~,;:!'"…]+|x)$/i;
/** A note the author left for later, standing alone. Brackets, quotes and a
 *  closing colon or full stop around it are ignored ("[alt]", "TODO:"). */
const LEFT_FOR_LATER_RE =
  /^(?:todo|tbd|tba|fixme|alt|alt[\s_-]?text|alternative text|alt text (?:here|goes here)|(?:add|insert|enter) (?:alt(?:ernative)? text|(?:a )?description)(?: here)?|(?:image )?description|caption|null|undefined|none|n\/a|asdf|test)$/i;
/** A camera or phone's own name for the file, without its extension. */
const CAMERA_NAME_RE = /^(?:dsc[nf]?|img|pxl|mvimg|pict|gopr|dji)[ _-]?\d{4,}(?:[ _-][a-z0-9]+)*$/i;
/** A screenshot's default name: the word, then at most a date, a time and a
 *  counter. */
const SCREENSHOT_NAME_RE =
  /^screen[ _-]?shot(?:[ _-]+(?:\d{4}-\d{2}-\d{2}|\d{8}))?(?:[ _-]+(?:at[ _-]+)?\d{1,2}[.:\-_]\d{2}(?:[.:\-_]\d{2})?(?:[ _]?[ap]m)?)?(?:[ _-]*\(\d+\))?$/i;
/** Office's machine-written alt text, by the phrase it always ends with
 *  ("Description automatically generated", and since 2024 "AI-generated
 *  content may be incorrect."). */
const MACHINE_WRITTEN_RE =
  /\b(?:description automatically generated(?: with (?:very )?(?:low|medium|high) confidence)?|AI-generated content may be incorrect)\.?$/i;

/** No placeholder is longer than this. The 2026-12-04 tests are applied only
 *  to text this short: alt text is the document author's to write, can be
 *  thousands of characters long, and can be written to be slow to test. */
const PLACEHOLDER_MAX_CHARS = 200;
const WRAPPING_CHARS = new Set([..." \t\r\n [](){}<>\"'“”‘’"]);
const CLOSING_CHARS = new Set([...WRAPPING_CHARS, ":", ".", "!"]);
/** `t` without the brackets and quotes around it, or a closing colon, full
 *  stop or exclamation mark. Two index walks, not a regular expression: a
 *  quantified class anchored at the END of a long string is tried again from
 *  every position, which is quadratic. */
function withoutWrapping(t: string): string {
  let start = 0;
  let end = t.length;
  while (start < end && WRAPPING_CHARS.has(t[start]!)) start++;
  while (end > start && CLOSING_CHARS.has(t[end - 1]!)) end--;
  return t.slice(start, end);
}

export function isPlaceholderAltText(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  if (!t) return false;
  if (PLACEHOLDER_WORD_RE.test(t) || PAGE_LABEL_RE.test(t)) return true;
  if (t.length <= PLACEHOLDER_MAX_CHARS) {
    if (NO_WORDS_RE.test(t) || CAMERA_NAME_RE.test(t) || SCREENSHOT_NAME_RE.test(t)) return true;
    if (MACHINE_WRITTEN_RE.test(t)) return true;
    const bare = withoutWrapping(t);
    if (bare && LEFT_FOR_LATER_RE.test(bare)) return true;
  }
  // A file name, not a sentence that ends with one: no comma-separated
  // clauses, and no more words than a file name plausibly has.
  return FILE_NAME_RE.test(t) && !/,\s/.test(t) && t.split(/\s+/).length <= 8;
}

/** The text a "described" image actually carries, trimmed, when it is a
 *  placeholder — so a report can name it ("GA details.png") — else undefined. */
export function placeholderAltOf(text: string | null | undefined): string | undefined {
  return isPlaceholderAltText(text) ? (text ?? "").trim() : undefined;
}

/**
 * A form field's tooltip (/TU) that is not a label (2026-12-04): blank, a
 * note left for later, or the name the form tool gave the field ("Text1",
 * "Check Box 3", "undefined"). A screen reader announces the tooltip as the
 * field's name, so "Text1, edit" tells the person filling the form nothing.
 * The WHOLE tooltip, and nothing else: "Text of the complaint" is a label.
 */
const TOOL_FIELD_NAME_RE =
  /^(?:(?:text(?:[ _-]?(?:field|box))?|field|check[ _-]?box|radio[ _-]?button|button|combo[ _-]?box|drop[ _-]?down|list[ _-]?box|untitled)[ _-]?\d*|signature[ _-]?\d+)$/i;
export function isPlaceholderFieldLabel(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  if (!t || t.length > PLACEHOLDER_MAX_CHARS) return false;
  if (NO_WORDS_RE.test(t) || TOOL_FIELD_NAME_RE.test(t)) return true;
  const bare = withoutWrapping(t);
  return !!bare && LEFT_FOR_LATER_RE.test(bare);
}
