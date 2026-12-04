/**
 * Pictures of pages (2026-12-04, the accuracy review).
 *
 * A scan whose page images were wrapped in described <Figure> tags, with a
 * footer line typed under each, passed every automated check and graded
 * 100/A. A page almost wholly covered by one image with almost no real text
 * is a picture of a page; when most pages are, the document is scored as the
 * scan it is. These pin where "most" is. The end-to-end forms are traps
 * synthetic-274 and synthetic-275.
 */
import { describe, it, expect } from "vitest";
import { documentIsPicturesOfPages } from "@file-audit/analyzer/scoring/common";
import { PAGE_PICTURE_MAX_CHARS, PAGE_PICTURE_MIN_COVER } from "../services/pdfjsService.js";

describe("documentIsPicturesOfPages", () => {
  it("applies when more than half the pages are pictures of pages", () => {
    expect(
      documentIsPicturesOfPages({ pageCount: 5, pagePictureCount: 5, pagePicturePages: [1, 2] }),
    ).toEqual({ count: 5, total: 5, pages: [1, 2] });
    expect(documentIsPicturesOfPages({ pageCount: 5, pagePictureCount: 3 })).not.toBeNull();
    expect(documentIsPicturesOfPages({ pageCount: 1, pagePictureCount: 1 })).not.toBeNull();
  });

  it("does not apply to cover art: exactly half the pages is not most", () => {
    // The real four-page report with picture covers front and back.
    expect(documentIsPicturesOfPages({ pageCount: 4, pagePictureCount: 2 })).toBeNull();
    // A long report with a cover and a back cover.
    expect(documentIsPicturesOfPages({ pageCount: 38, pagePictureCount: 2 })).toBeNull();
    expect(documentIsPicturesOfPages({ pageCount: 12, pagePictureCount: 0 })).toBeNull();
  });

  it("says nothing when pdf.js failed or the payload predates the count", () => {
    expect(
      documentIsPicturesOfPages({ error: "failed", pageCount: 3, pagePictureCount: 3 }),
    ).toBeNull();
    expect(documentIsPicturesOfPages({ pageCount: 3 })).toBeNull();
    expect(documentIsPicturesOfPages({ pagePictureCount: 3 })).toBeNull();
    expect(documentIsPicturesOfPages({ pageCount: 0, pagePictureCount: 0 })).toBeNull();
  });

  it("the page test: nine tenths of the page, and no more than a footer's worth of text", () => {
    expect(PAGE_PICTURE_MIN_COVER).toBe(0.9);
    expect(PAGE_PICTURE_MAX_CHARS).toBe(100);
  });
});
