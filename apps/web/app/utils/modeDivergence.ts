// Human-readable reason for why a category's score is blank in the Category
// Scores table. Used to populate the accessible tooltip + footnote.
//
// `notAssessed` distinguishes the two blank states: true = the tool did not
// or could not evaluate the category; false/undefined = the category is
// genuinely not applicable to this document.
//
// Each reason is written for ONE file type (2026-12-17). They used to carry
// every format's advice in one paragraph, so a Word report opened with
// Acrobat's Order panel and a PDF report explained Excel's color palette.
// A report with no file type is a PDF: the only format there was then.
type NaCategory = {
  id: string;
  notAssessed?: boolean;
  findings?: unknown;
};

const OFFICE: Record<string, { app: string; noun: string }> = {
  docx: { app: "Word", noun: "document" },
  pptx: { app: "PowerPoint", noun: "presentation" },
  xlsx: { app: "Excel", noun: "workbook" },
};

/** The reason for a category on a report of this file type. */
export function naReasonFor(cat: NaCategory, fileType?: string | null): string {
  const office = OFFICE[fileType ?? ""];
  if (cat.id === "form_accessibility" && office) {
    // The engine looks for form fields in Word and Excel files and says what
    // it found. PowerPoint files are not searched at all. "None were
    // detected" was shown for all of them, also for a file full of fields.
    const found =
      Array.isArray(cat.findings) &&
      cat.findings.some(
        (f) => typeof f === "string" && /control\(s\).* detected/.test(f) && !/^No /.test(f),
      );
    if (found)
      return `This ${office.noun} has form fields, and this tool does not check them. Run ${office.app}'s own Accessibility Checker, then try each field with the keyboard and a screen reader: every field should be reachable and announce what it is for.`;
    if (fileType === "pptx")
      return "This tool does not look for form fields in PowerPoint files. If this presentation has any, check that each one can be reached with the keyboard and has a label.";
    return `No form fields were found in this ${office.noun}, so there is nothing to check here.`;
  }
  if (cat.id === "reading_order" && office) {
    if (fileType === "docx")
      return "Word text is normally read from top to bottom, so it is usually in the right order. Text boxes, floating pictures and other objects placed around the text can be read out of turn: if this document has any, check them yourself in Word.";
    if (fileType === "pptx")
      return "Reading order was not checked for this presentation. In PowerPoint, open the Accessibility pane's Reading Order and confirm each slide is read in the order you would read it aloud.";
    return "Reading order was not checked for this workbook. Read each sheet from left to right and top to bottom, and confirm it makes sense in that order.";
  }
  if (cat.id === "color_contrast" && office)
    return `Color contrast could not be checked in this ${office.noun}: no text and background colors could be read together. Colors that come from a style, or are set to automatic, cannot always be worked out. Look for pale text yourself, or test two colors with WebAIM's Contrast Checker (webaim.org/resources/contrastchecker).`;
  return naReason(cat.id, cat.notAssessed);
}

/** The PDF wording, and the wording that is the same for every format. */
export function naReason(categoryId: string, notAssessed?: boolean): string {
  if (categoryId === "reading_order") {
    return "Reading order wasn't checked for this document, because its tags (the hidden labels a screen reader goes by) do not say enough about order. Check it yourself before publishing: Acrobat's Order panel, or the free PAC tool, shows whether the pages are read in the order you would read them.";
  }
  if (categoryId === "color_contrast") {
    return "Color contrast wasn't checked for this document: this tool does not check it in PDFs. Check it yourself before publishing, using Acrobat's Accessibility Checker or WebAIM's Contrast Checker (webaim.org/resources/contrastchecker).";
  }
  if (categoryId === "alt_text") {
    if (notAssessed) {
      return "Image descriptions were not assessed: pictures were found in the file, but none is labelled as a picture in its tags (the hidden labels a screen reader goes by), so the pictures that carry information could not be told from decoration (this applies to PDFs). Review the images manually in Acrobat or PAC — for Word, PowerPoint, or Excel, use the Alt Text pane (right-click an image → View/Edit Alt Text).";
    }
    return "No images were detected in the document, so alt-text coverage does not apply.";
  }
  if (categoryId === "bookmarks") {
    return "Bookmarks are a PDF-specific category, only scored for PDFs with 10 or more pages — shorter PDFs do not need a bookmark tree for navigation. Word, PowerPoint, and Excel files are not scored on bookmarks.";
  }
  if (categoryId === "heading_structure") {
    return "No headings were found, and the document does not appear to have visible section headings either (two or more lines set larger or bolder than the text beneath them), so heading structure does not apply. If the document does have section titles, mark them as headings (Heading 1, Heading 2, and so on) so screen-reader users can move between sections.";
  }
  if (categoryId === "table_markup") {
    return "No tables were detected in the document, so table-markup quality does not apply.";
  }
  if (categoryId === "link_quality") {
    return "No hyperlinks were detected in the document, so link quality does not apply.";
  }
  if (categoryId === "form_accessibility") {
    return "No form fields were detected in the document, so form accessibility does not apply.";
  }
  return notAssessed
    ? "This category was not assessed for the current document."
    : "This category does not apply to the current document.";
}
