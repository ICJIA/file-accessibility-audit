/**
 * A document with nothing in it is refused, not graded (2026-12-04).
 *
 * WHY. A grade is a judgement about content. A PDF with no pages was graded
 * 55/F with four WCAG criteria "failed"; three blank pages graded 69/D
 * beside a verdict of "no automated failures"; an empty workbook graded
 * 100/A — "cleared every automated WCAG check" — because there was nothing in
 * it to fail. None of those is true of the file, and the last one reads as a
 * pass. There is no honest score for nothing, so there is no score: the file
 * is refused the way an unreadable file is refused, with a message that says
 * what is missing in the document's own terms.
 *
 * EMPTY MEANS EMPTY. Each test below asks whether there is anything at all:
 * one word, one cell, one picture or one drawn line is content, and the
 * document is analysed as it always was. Small is not empty.
 */
import type { QpdfResult } from "./qpdfService.js";
import type { PdfjsResult } from "./pdfjsService.js";
import type { DocxAnalysis } from "./docxService.js";
import type { PptxAnalysis } from "./pptxService.js";
import type { XlsxAnalysis } from "./xlsxService.js";

/** The `code` every empty-document refusal carries, across process
 *  boundaries (the PDF and Office workers pass `code` and `message` on). */
export const DOCUMENT_EMPTY_CODE = "DOCUMENT_EMPTY";

export class EmptyDocumentError extends Error {
  code = DOCUMENT_EMPTY_CODE;
  constructor(message: string) {
    super(message);
    this.name = "EmptyDocumentError";
  }
}

/** Why this PDF is empty, or null when it has anything in it (or when that
 *  cannot be told: an analyzer failed, or the payload predates the fields). */
export function pdfEmptiness(
  qpdf: Pick<QpdfResult, "error" | "formFields">,
  pdfjs: Pick<PdfjsResult, "error" | "pageCount" | "textLength" | "paintedSomething">,
): string | null {
  if (pdfjs.error) return null;
  if (pdfjs.pageCount === 0) return "This PDF has no pages, so there is nothing in it to check.";
  if (
    pdfjs.paintedSomething === false &&
    pdfjs.textLength === 0 &&
    !qpdf.error &&
    qpdf.formFields.length === 0
  ) {
    const n = pdfjs.pageCount;
    return n === 1
      ? "This PDF's one page is blank: there is no text, no picture and nothing drawn on it, so there is nothing to check."
      : `This PDF's ${n.toLocaleString()} pages are blank: there is no text, no picture and nothing drawn on any of them, so there is nothing to check.`;
  }
  return null;
}

export function docxEmptiness(
  a: Pick<DocxAnalysis, "textCharCount" | "images" | "tables" | "links">,
): string | null {
  return a.textCharCount === 0 &&
    a.images.length === 0 &&
    a.tables.length === 0 &&
    a.links.length === 0
    ? "This Word document has nothing in it: no text, no pictures and no tables, so there is nothing to check."
    : null;
}

export function pptxEmptiness(a: {
  metadata: Pick<PptxAnalysis["metadata"], "slideCount">;
}): string | null {
  return a.metadata.slideCount === 0
    ? "This presentation has no slides, so there is nothing in it to check."
    : null;
}

export function xlsxEmptiness(
  a: Pick<XlsxAnalysis, "sheets" | "images" | "tables" | "links" | "unparsedSheets">,
): string | null {
  // A sheet that could not be read is not known to be empty.
  if ((a.unparsedSheets ?? []).length > 0) return null;
  const anything =
    a.sheets.some((s) => (s.cellCount ?? 1) > 0 || s.hasDefinedTable || s.hasPivot === true) ||
    a.images.length > 0 ||
    a.tables.length > 0 ||
    a.links.length > 0;
  if (anything) return null;
  const n = a.sheets.length;
  return n === 1
    ? "This workbook is empty: its one sheet has nothing in any cell, and there are no pictures or charts, so there is nothing to check."
    : `This workbook is empty: none of its ${n} sheets has anything in a cell, and there are no pictures or charts, so there is nothing to check.`;
}
