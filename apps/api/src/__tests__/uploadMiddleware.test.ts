import { describe, it, expect } from "vitest";
import { uploadFileFilter, acceptedFormatsMessage } from "../middleware/uploadMiddleware.js";

// ---------------------------------------------------------------------------
// Unit tests for the multer upload gate (first-pass mimetype/extension check).
// ---------------------------------------------------------------------------
// uploadFileFilter is the exported pure decision function that multer's
// fileFilter delegates to, so these tests drive it directly with fake file
// objects and a callback recorder — no HTTP / multer harness needed.
//
// Feature flags: the test env leaves DOCX_ENABLED / PPTX_ENABLED unset, so
// both are ON here. The off-flag rejection-message shapes are pinned via
// acceptedFormatsMessage (the exported list-joiner the filter assembles its
// label list into), which avoids env re-import gymnastics.
// ---------------------------------------------------------------------------

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Runs the filter on a fake file and returns the single callback invocation. */
function runFilter(file: { mimetype: string; originalname: string }) {
  const calls: Array<{ error: Error | null; accept?: boolean }> = [];
  uploadFileFilter(undefined, file, (error: Error | null, accept?: boolean) => {
    calls.push({ error, accept });
  });
  expect(calls).toHaveLength(1);
  return calls[0]!;
}

describe("uploadFileFilter: accepted types", () => {
  it("accepts application/pdf by mimetype (no extension needed)", () => {
    const r = runFilter({ mimetype: "application/pdf", originalname: "report" });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });

  it("accepts x.PDF by extension, case-insensitively, regardless of mimetype", () => {
    const r = runFilter({
      mimetype: "application/octet-stream",
      originalname: "x.PDF",
    });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });

  it("accepts the Word (.docx) MIME type", () => {
    const r = runFilter({ mimetype: DOCX_MIME, originalname: "report" });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });

  it("accepts a .docx extension regardless of mimetype", () => {
    const r = runFilter({
      mimetype: "application/octet-stream",
      originalname: "report.docx",
    });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });

  it("accepts the PowerPoint (.pptx) MIME type", () => {
    const r = runFilter({ mimetype: PPTX_MIME, originalname: "deck" });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });

  it("accepts a .pptx extension regardless of mimetype", () => {
    const r = runFilter({
      mimetype: "application/octet-stream",
      originalname: "deck.pptx",
    });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });

  it("accepts the Excel (.xlsx) MIME type", () => {
    const r = runFilter({ mimetype: XLSX_MIME, originalname: "book" });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });

  it("accepts a .xlsx extension regardless of mimetype", () => {
    const r = runFilter({
      mimetype: "application/octet-stream",
      originalname: "book.xlsx",
    });
    expect(r.error).toBeNull();
    expect(r.accept).toBe(true);
  });
});

describe("uploadFileFilter: rejection", () => {
  it("rejects evil.zip with the full accepted-format list (all flags on)", () => {
    const r = runFilter({ mimetype: "application/zip", originalname: "evil.zip" });
    expect(r.error).toBeInstanceOf(Error);
    expect(r.error?.message).toBe(
      "Only PDF, Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) files are accepted",
    );
    expect(r.accept).toBeUndefined();
  });

  // BUG-1 (Fix 5): a rejected file's Error previously had no `.status`, so
  // Express's global error handler (index.ts) fell through to its `err.status
  // || 500` default and returned a generic "Internal server error" — the
  // helpful accepted-formats message never reached the caller. The filter
  // must attach `.status = 400` so the handler's `status === 500 ? ... :
  // err.message` branch surfaces this message instead.
  it("attaches status 400 to the rejection error so the global handler returns 400 with the message (not a 500)", () => {
    const r = runFilter({ mimetype: "application/zip", originalname: "evil.zip" });
    expect((r.error as (Error & { status?: number }) | null)?.status).toBe(400);
  });
});

// The extension is the END of the name. `name.includes(".pdf")` in place of
// `name.endsWith(".pdf")` passed every test: nothing tried a name that merely
// CONTAINS an accepted extension. The content check in the route would still
// refuse such a file, but only after the whole upload had been received.
describe("uploadFileFilter: an accepted extension must be the LAST one", () => {
  const OCTET = "application/octet-stream";

  it.each([
    "x.pdf.exe",
    "report.pdf.zip",
    "report.pdf.",
    "report.pdf ",
    "report.pdf.html",
    ".pdf.bak",
    "x.pdfx",
    "my.pdf.files/archive.tar",
    "x.docx.exe",
    "notes.docx.zip",
    "x.docxm",
    "x.pptx.exe",
    "slides.pptx.js",
    "x.xlsx.exe",
    "book.xlsx.bat",
    "x.xlsxm",
    "X.PDF.EXE",
    "X.DOCX.SCR",
  ])("refuses %s", (originalname) => {
    const r = runFilter({ mimetype: OCTET, originalname });
    expect(r.error).toBeInstanceOf(Error);
    expect((r.error as Error & { status?: number }).status).toBe(400);
    expect(r.accept).toBeUndefined();
  });

  it.each(["x.exe.pdf", "archive.zip.docx", "a.b.c.pptx", "x.pdf.xlsx", "..pdf"])(
    "accepts %s, whose LAST extension is an accepted one",
    (originalname) => {
      const r = runFilter({ mimetype: OCTET, originalname });
      expect(r.error).toBeNull();
      expect(r.accept).toBe(true);
    },
  );

  it("an extension with no dot before it is not an extension", () => {
    for (const originalname of ["xpdf", "reportdocx", "pptx", "xlsx"]) {
      expect(runFilter({ mimetype: OCTET, originalname }).error, originalname).toBeInstanceOf(
        Error,
      );
    }
  });
});

// ---------------------------------------------------------------------------
// Recognized-but-unauditable formats get specific copy at the API boundary too
// ---------------------------------------------------------------------------
// The browser drop zone has said something useful about a .doc for a while,
// but the API said only "Only PDF, Word (.docx), … are accepted" — which is
// what the CLI, curl, and the fleet-audit integration actually see.

describe("uploadFileFilter: legacy Office and CSV rejection copy", () => {
  it("tells a .doc uploader how to convert, not just what is accepted", () => {
    const { error, accept } = runFilter({
      mimetype: "application/msword",
      originalname: "letter.doc",
    });
    expect(accept).toBeUndefined();
    expect(error!.message).toContain(".docx");
    expect(error!.message).toContain("Save As");
    expect(error!.message).not.toContain("Only PDF");
  });

  it("does the same for .xls, .ppt and .rtf", () => {
    for (const [name, modern] of [
      ["book.xls", ".xlsx"],
      ["deck.ppt", ".pptx"],
      ["memo.rtf", ".docx"],
    ] as const) {
      const { error } = runFilter({ mimetype: "application/octet-stream", originalname: name });
      expect(error!.message).toContain(modern);
    }
  });

  it("never tells a CSV uploader to convert to .xlsx", () => {
    const { error } = runFilter({ mimetype: "text/csv", originalname: "data.csv" });
    expect(error!.message).toContain("CSV");
    expect(error!.message).not.toMatch(/save as/i);
  });

  it("carries a 400 status like every other rejection from this filter", () => {
    const { error } = runFilter({ mimetype: "text/csv", originalname: "data.csv" });
    expect((error as { status?: number }).status).toBe(400);
  });

  it("still falls back to the accepted-formats list for an unrelated type", () => {
    const { error } = runFilter({ mimetype: "image/jpeg", originalname: "photo.jpg" });
    expect(error!.message).toContain("Only PDF");
  });

  it("does not hijack the modern formats it is meant to accept", () => {
    for (const [name, mime] of [
      ["report.pdf", "application/pdf"],
      ["memo.docx", DOCX_MIME],
      ["deck.pptx", PPTX_MIME],
      ["sheet.xlsx", XLSX_MIME],
    ] as const) {
      const { error, accept } = runFilter({ mimetype: mime, originalname: name });
      expect(error).toBeNull();
      expect(accept).toBe(true);
    }
  });
});

describe("acceptedFormatsMessage: one/two/many label joins", () => {
  it("one label (DOCX and PPTX both off)", () => {
    expect(acceptedFormatsMessage(["PDF"])).toBe("Only PDF files are accepted");
  });

  it('two labels join with "and" (PPTX off)', () => {
    expect(acceptedFormatsMessage(["PDF", "Word (.docx)"])).toBe(
      "Only PDF and Word (.docx) files are accepted",
    );
  });

  it("three labels join with an Oxford comma (XLSX off)", () => {
    expect(acceptedFormatsMessage(["PDF", "Word (.docx)", "PowerPoint (.pptx)"])).toBe(
      "Only PDF, Word (.docx), and PowerPoint (.pptx) files are accepted",
    );
  });

  it("four labels join with an Oxford comma (all flags on)", () => {
    expect(
      acceptedFormatsMessage(["PDF", "Word (.docx)", "PowerPoint (.pptx)", "Excel (.xlsx)"]),
    ).toBe("Only PDF, Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) files are accepted");
  });
});
