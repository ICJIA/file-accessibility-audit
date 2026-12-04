/**
 * A document with nothing in it is refused, not graded (2026-12-04, the
 * accuracy review). A PDF with no pages graded 55/F; three blank pages 69/D
 * beside "no automated failures"; an empty workbook 100/A. These pin what
 * counts as empty — and that small is not empty — and the refusal's shape.
 * The end-to-end forms are traps synthetic-290 to synthetic-296.
 */
import { describe, it, expect } from "vitest";
import {
  DOCUMENT_EMPTY_CODE,
  EmptyDocumentError,
  docxEmptiness,
  pdfEmptiness,
  pptxEmptiness,
  xlsxEmptiness,
} from "@file-audit/analyzer/emptyDocument";
import { classifyAuditFailure } from "../services/auditFailure.js";
import { API_ERROR_CODES } from "../services/apiError.js";

const qpdf = (over: object = {}) => ({ error: null, formFields: [], ...over }) as any;
const pdfjs = (over: object = {}) =>
  ({ error: null, pageCount: 2, textLength: 0, paintedSomething: false, ...over }) as any;

describe("pdfEmptiness", () => {
  it("a PDF with no pages is empty", () => {
    expect(pdfEmptiness(qpdf(), pdfjs({ pageCount: 0 }))).toMatch(/no pages/);
  });

  it("pages with nothing painted on them are blank, and the message counts them", () => {
    expect(pdfEmptiness(qpdf(), pdfjs({ pageCount: 1 }))).toMatch(/one page is blank/);
    expect(pdfEmptiness(qpdf(), pdfjs({ pageCount: 3000 }))).toMatch(/3,000 pages are blank/);
  });

  it("anything on a page is content: text, a drawing, or a form field", () => {
    expect(pdfEmptiness(qpdf(), pdfjs({ textLength: 4 }))).toBeNull();
    expect(pdfEmptiness(qpdf(), pdfjs({ paintedSomething: true }))).toBeNull();
    expect(pdfEmptiness(qpdf({ formFields: [{ hasTU: false }] }), pdfjs())).toBeNull();
  });

  it("is not claimed when it cannot be known", () => {
    expect(pdfEmptiness(qpdf(), pdfjs({ error: "pdfjs-dist parsing failed" }))).toBeNull();
    expect(pdfEmptiness(qpdf({ error: "qpdf failed" }), pdfjs())).toBeNull();
    // A stored payload from before the field existed.
    expect(pdfEmptiness(qpdf(), pdfjs({ paintedSomething: undefined }))).toBeNull();
  });
});

describe("Office emptiness", () => {
  it("Word: nothing in the body", () => {
    const empty = { textCharCount: 0, images: [], tables: [], links: [] } as any;
    expect(docxEmptiness(empty)).toMatch(/nothing in it/);
    expect(docxEmptiness({ ...empty, textCharCount: 1 })).toBeNull();
    expect(docxEmptiness({ ...empty, images: [{}] })).toBeNull();
    expect(docxEmptiness({ ...empty, tables: [{}] })).toBeNull();
  });

  it("PowerPoint: no slides", () => {
    expect(pptxEmptiness({ metadata: { slideCount: 0 } })).toMatch(/no slides/);
    expect(pptxEmptiness({ metadata: { slideCount: 1 } })).toBeNull();
  });

  it("Excel: no cell with anything in it, and no pictures", () => {
    const sheet = (cellCount: number) =>
      ({ name: "Sheet1", cellCount, hasDefinedTable: false, hasPivot: false }) as any;
    const book = (sheets: any[], over: object = {}) =>
      ({ sheets, images: [], tables: [], links: [], ...over }) as any;
    expect(xlsxEmptiness(book([sheet(0)]))).toMatch(/its one sheet has nothing in any cell/);
    expect(xlsxEmptiness(book([sheet(0), sheet(0)]))).toMatch(/none of its 2 sheets/);
    expect(xlsxEmptiness(book([sheet(0), sheet(1)]))).toBeNull();
    expect(xlsxEmptiness(book([sheet(0)], { images: [{}] }))).toBeNull();
    // A sheet that could not be read is not known to be empty.
    expect(xlsxEmptiness(book([sheet(0)], { unparsedSheets: ["Sheet2"] }))).toBeNull();
    // A payload without the cell count is never called empty.
    expect(xlsxEmptiness(book([{ name: "Sheet1", hasDefinedTable: false }]))).toBeNull();
  });
});

describe("the refusal", () => {
  it("carries the DOCUMENT_EMPTY code and the reason as its message", () => {
    const e = new EmptyDocumentError("This presentation has no slides.");
    expect(e.code).toBe(DOCUMENT_EMPTY_CODE);
    expect(e.code).toBe("DOCUMENT_EMPTY");
    expect(e.message).toBe("This presentation has no slides.");
  });

  it("is recorded as a file that could not be read, and has an API code of its own", () => {
    expect(classifyAuditFailure(new EmptyDocumentError("empty"))).toBe("unreadable");
    expect(API_ERROR_CODES).toContain("FILE_EMPTY");
  });
});
