/**
 * Boundary tests from the 8x8-fixture lesson (v1.125.0).
 *
 * The re-save invariance gate's first-ever run (2026-08-29) caught trap
 * fixtures whose 8x8 images sat under the analyzer's tiny-image skip,
 * making their census depend on whether pdf.js could resolve the image —
 * which varied with byte layout. The corpus now pins that end to end; these
 * tests pin the SAME boundaries at the unit level, so they survive corpus
 * refactors and say precisely where the lines are:
 *
 *   - MIN_IMAGE_DIM: a 49px-intrinsic image drawn small is skipped as
 *     decoration, a 50px one is counted. Since 2026-12-03 (red/blue, owner's
 *     decision) a small image drawn over at least 5% of the page counts too:
 *     a 40-pixel icon shown large is a picture a reader sees.
 *   - markedContentAttributionReliable: the exported thresholds that decide
 *     "we could not read this page" vs "these headings are empty"
 *     (20 text items to judge, >2 ids to average, half must carry text).
 */
import { describe, it, expect } from "vitest";
import {
  analyzeWithPdfjs,
  markedContentAttributionReliable,
  drawnAsPicture,
  DRAWN_PICTURE_MIN_PT,
} from "../services/pdfjsService.js";
import { buildPdf } from "./helpers/minimalPdf.js";

function imageDoc(px: number, painted = 300): Buffer {
  const bytes = px * px;
  const content = `q ${painted} 0 0 ${painted} 72 400 cm /Im1 Do Q\nBT /F1 11 Tf 72 720 Td (A paragraph of ordinary running text so the page is not empty at all.) Tj ET\n`;
  return buildPdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> /XObject << /Im1 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Type /XObject /Subtype /Image /Width ${px} /Height ${px} /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ${bytes} >>\nstream\n${"x".repeat(bytes)}\nendstream`,
  ]);
}

describe("drawnAsPicture — small in pixels one way, but drawn long (2026-12-04)", () => {
  const letter = { width: 612, height: 792 };
  // [left, top, right, bottom] as fractions of the page.
  const boxOf = (wPt: number, hPt: number): [number, number, number, number] => [
    0,
    0,
    wPt / letter.width,
    hPt / letter.height,
  ];

  it("counts a 600x45 banner drawn 468pt wide, and a 48px logo drawn an inch wide", () => {
    expect(drawnAsPicture({ w: 600, h: 45 }, boxOf(468, 35), letter)).toBe(true);
    expect(drawnAsPicture({ w: 48, h: 48 }, boxOf(72, 72), letter)).toBe(true);
  });

  it("draws the line at 50 points in either direction", () => {
    expect(DRAWN_PICTURE_MIN_PT).toBe(50);
    expect(drawnAsPicture({ w: 48, h: 48 }, boxOf(50, 50), letter)).toBe(true);
    expect(drawnAsPicture({ w: 48, h: 48 }, boxOf(49, 49), letter)).toBe(false);
    expect(drawnAsPicture({ w: 48, h: 48 }, boxOf(49, 51), letter)).toBe(true);
  });

  it("never counts a hairline or a stretched pixel, however large it is drawn", () => {
    expect(drawnAsPicture({ w: 600, h: 4 }, boxOf(468, 3), letter)).toBe(false);
    expect(drawnAsPicture({ w: 1, h: 1 }, boxOf(300, 200), letter)).toBe(false);
    expect(drawnAsPicture({ w: 7, h: 400 }, boxOf(10, 600), letter)).toBe(false);
  });

  it("says no when the place or the page size is unknown", () => {
    expect(drawnAsPicture({ w: 48, h: 48 }, undefined, letter)).toBe(false);
    expect(drawnAsPicture({ w: 48, h: 48 }, boxOf(72, 72), null)).toBe(false);
  });

  it("end to end: a 48px image drawn 72pt is counted; drawn 40pt it is not", async () => {
    expect((await analyzeWithPdfjs(imageDoc(48, 72))).imageCount).toBe(1);
    expect((await analyzeWithPdfjs(imageDoc(48, 40))).imageCount).toBe(0);
  });
});

describe("MIN_IMAGE_DIM boundary — small in pixels and drawn small is decoration", () => {
  it("skips a 49px image drawn small (40pt) as tiny decoration", async () => {
    const r = await analyzeWithPdfjs(imageDoc(49, 40));
    expect(r.imageCount).toBe(0);
  });

  it("counts the same 49px image drawn 300pt wide — a picture, not a spacer (2026-12-03)", async () => {
    const r = await analyzeWithPdfjs(imageDoc(49));
    expect(r.imageCount).toBe(1);
  });

  it("counts a 50px image — the first size that is content", async () => {
    const r = await analyzeWithPdfjs(imageDoc(50));
    expect(r.imageCount).toBe(1);
  });
});

describe("markedContentAttributionReliable — the exported thresholds", () => {
  it("trusts a page with too little text to judge (<= 20 items), whatever the ratio", () => {
    expect(markedContentAttributionReliable({ textItems: 20, idsSeen: 10, idsWithText: 0 })).toBe(
      true,
    );
  });

  it("trusts a page with too few ids to average (<= 2), whatever the ratio", () => {
    expect(markedContentAttributionReliable({ textItems: 100, idsSeen: 2, idsWithText: 0 })).toBe(
      true,
    );
  });

  it("declares the DVFR shape unreliable: many items, many ids, text for one", () => {
    expect(markedContentAttributionReliable({ textItems: 168, idsSeen: 17, idsWithText: 1 })).toBe(
      false,
    );
  });

  it("half the ids carrying text is exactly enough to be judged reliable", () => {
    expect(markedContentAttributionReliable({ textItems: 100, idsSeen: 10, idsWithText: 5 })).toBe(
      true,
    );
    expect(markedContentAttributionReliable({ textItems: 100, idsSeen: 10, idsWithText: 4 })).toBe(
      false,
    );
  });
});
