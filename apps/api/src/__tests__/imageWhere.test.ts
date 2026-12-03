/**
 * Where, exactly, is each image that needs a description (2026-12-03)?
 *
 * "Image 7: <Figure> tag — no /Alt attribute" sent an author with a long
 * report through every Figure tag. The report now names the page, the
 * picture's place among those on the page (top to bottom, then left to
 * right), and where it sits — and says nothing it cannot work out.
 *
 * Wording only: no score moves (the last test holds that).
 */
import { describe, it, expect } from "vitest";
import {
  imagePlaceWords,
  imagePositionWords,
  imageSizeWords,
  pageBox,
  type ImageLocation,
} from "@file-audit/shared";
import { scoreDocument } from "../services/scorer.js";
import { imageBoxOnPage, imagePixelSize } from "@file-audit/analyzer/pdfjsService";
import { taggedBaseline } from "./helpers/mockResults.js";

/** A two-page report: page 1 has a banner (described), a photo with no
 *  description and its drop shadow, and a logo outside the tags; page 2 a
 *  chart with no description and a drawn box with an empty /Alt. */
function report() {
  const { qpdf, pdfjs } = taggedBaseline();
  qpdf.images = [
    { ref: "20 0 R", hasAlt: false }, // chart, page 2 — stored first
    { ref: "10 0 R", hasAlt: true, altText: "Agency banner" },
    { ref: "11 0 R", hasAlt: false }, // photo, page 1
    { ref: "21 0 R", hasAlt: false, altEmpty: true }, // drawn box, page 2
  ];
  qpdf.figureContentByRef = {
    "10 0 R": [{ page: 1, mcid: 0 }],
    "11 0 R": [
      { page: 1, mcid: 1 },
      { page: 1, mcid: 2 },
    ],
    "20 0 R": [{ page: 2, mcid: 0 }],
    "21 0 R": [{ page: 2, mcid: 1 }],
  };
  pdfjs.imageCount = 5;
  pdfjs.nonArtifactImageCount = 5;
  pdfjs.nonArtifactImageRuns = [
    { page: 1, mcids: [0], box: [0, 0, 1, 0.1] }, // banner
    { page: 1, mcids: [1], box: [0.1, 0.4, 0.5, 0.6] }, // photo
    { page: 1, mcids: [2], box: [0.12, 0.42, 0.52, 0.62] }, // its shadow
    { page: 1, mcids: [9], box: [0.85, 0.9, 0.95, 0.97] }, // logo, untagged
    { page: 2, mcids: [0], box: [0.55, 0.2, 0.95, 0.45] }, // chart
  ];
  qpdf.structTreeMcidsByPage = { 1: [0, 1, 2], 2: [0, 1] };
  return { qpdf, pdfjs };
}

const altOf = (r: ReturnType<typeof scoreDocument>) => {
  const c = r.categories.find((x) => x.id === "alt_text");
  if (!c) throw new Error("alt_text missing");
  return c;
};
const placesOf = (r: ReturnType<typeof scoreDocument>) =>
  (altOf(r).findingDetails ?? []).filter((d) => d.code === "pdf.alt_text.where_image");

describe("the words for where an image is", () => {
  it("names the part of the page and the size", () => {
    expect(imagePlaceWords([0.05, 0.05, 0.35, 0.2])).toBe(
      "at the top left of the page, about a third of the page wide",
    );
    expect(imagePlaceWords([0, 0.4, 1, 0.6])).toBe(
      "in the middle of the page, the full width of the page",
    );
    expect(imagePositionWords([0.7, 0.4, 0.95, 0.6])).toBe(
      "halfway down the right side of the page",
    );
    expect(imagePlaceWords([0, 0, 1, 1])).toBe("covering the whole page");
    expect(imagePlaceWords([0.45, 0.9, 0.55, 0.95])).toBe("small, at the bottom of the page");
    expect(imageSizeWords([0, 0, 0.5, 0.2])).toBe("about half the page wide");
  });

  it("refuses a box that is not one", () => {
    expect(pageBox([0, 0, 1, 1])).toEqual([0, 0, 1, 1]);
    expect(pageBox([0.5, 0, 0.4, 1])).toBeNull();
    expect(pageBox([0, 0, 2, 1])).toBeNull();
    expect(pageBox("0,0,1,1")).toBeNull();
    expect(pageBox([0, 0, 1])).toBeNull();
  });
});

describe("imageBoxOnPage: where pdf.js painted the image, as a reader sees the page", () => {
  // A US Letter page, 612 × 792 points, upright: the viewport flips y.
  const viewport = {
    width: 612,
    height: 792,
    convertToViewportRectangle: ([x0, y0, x1, y1]: number[]) => [x0!, 792 - y0!, x1!, 792 - y1!],
  };
  it("maps the image's unit square through the transform, from the top-left corner", () => {
    // 306 × 198 points, its lower-left corner at (0, 594): the top-left quarter-height band.
    expect(imageBoxOnPage([306, 0, 0, 198, 0, 594], viewport)).toEqual([0, 0, 0.5, 0.25]);
  });
  it("handles a flipped image and clamps what runs off the page", () => {
    expect(imageBoxOnPage([612, 0, 0, -396, 0, 900], viewport)).toEqual([0, 0, 1, 0.364]);
  });
  it("gives nothing for a degenerate transform", () => {
    expect(imageBoxOnPage([0, 0, 0, 0, 10, 10], viewport)).toBeUndefined();
  });
});

describe("imagePixelSize: an image's size, read from the paint itself (2026-12-03)", () => {
  // The 50-pixel skip used to ask pdf.js's decoded image, which exists or not
  // depending on timing: real files were never decoded in time, so their
  // spacers counted as content images. pdf.js puts [objId, width, height] in
  // every paintImageXObject, which gives the same answer on every run.
  it("reads width and height from the paint arguments", () => {
    expect(imagePixelSize(["img_p0_1", 40, 600])).toEqual({ w: 40, h: 600 });
  });
  it("says nothing when they are not there", () => {
    expect(imagePixelSize(["img_p0_1"])).toBeNull();
    expect(imagePixelSize(["img_p0_1", 1, [0, 0]])).toBeNull();
    expect(imagePixelSize(undefined)).toBeNull();
    expect(imagePixelSize(["img", 0, 10])).toBeNull();
  });
});

describe("Where to fix it, for images (PDF)", () => {
  it("places every image that needs a description, in page order", () => {
    const { qpdf, pdfjs } = report();
    const places = placesOf(scoreDocument(qpdf, pdfjs));
    const locs = places.map((d) => d.image as ImageLocation);
    expect(locs.map((l) => [l.page, l.kind])).toEqual([
      [1, "picture"],
      [1, "untagged"],
      [2, "picture"],
      [2, "drawn"],
    ]);
  });

  it("counts a picture and its drop shadow once, and numbers pictures as a person sees them", () => {
    const { qpdf, pdfjs } = report();
    const [photo, logo, chart] = placesOf(scoreDocument(qpdf, pdfjs)).map((d) => d.image!);
    // Page 1: banner (top), photo (middle), logo (bottom) — three, not four.
    expect(photo).toMatchObject({ onPage: 2, ofOnPage: 3, listed: 3 });
    expect(photo!.box).toEqual([0.1, 0.4, 0.52, 0.62]);
    expect(logo).toMatchObject({ onPage: 3, ofOnPage: 3 });
    expect(logo!.listed).toBeUndefined();
    expect(chart).toMatchObject({ onPage: 1, ofOnPage: 1, listed: 1 });
  });

  it("writes the place into the finding's own words, for every export", () => {
    const { qpdf, pdfjs } = report();
    const texts = placesOf(scoreDocument(qpdf, pdfjs)).map((d) => d.text);
    expect(texts[0]).toBe(
      "Where: page 1, picture 2 of 3 on the page counting from the top, halfway down the left side of the page, about half the page wide. Image 3 in the findings: describe it, or mark it as decoration if it carries no meaning.",
    );
    expect(texts[1]).toMatch(/^Where: page 1, picture 3 of 3 .* A picture outside the tags/);
    expect(texts[2]).toMatch(/^Where: page 2, the only picture on the page, at the top right/);
    // A drawn shape paints no picture: its page, and nothing guessed.
    expect(texts[3]).toBe(
      "Where: page 2. Image 4 in the findings, a drawn shape rather than a picture: mark it as decoration, or describe it if it carries meaning.",
    );
  });

  it("gathers the drawn shapes on one page into one entry", () => {
    const { qpdf, pdfjs } = report();
    qpdf.images.push({ ref: "22 0 R", hasAlt: false }, { ref: "23 0 R", hasAlt: false });
    qpdf.figureContentByRef!["22 0 R"] = [{ page: 2, mcid: 2 }];
    qpdf.figureContentByRef!["23 0 R"] = [{ page: 2, mcid: 3 }];
    const places = placesOf(scoreDocument(qpdf, pdfjs));
    const shapes = places.filter((d) => d.image!.kind === "drawn");
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.image).toMatchObject({ page: 2, count: 3, listedAll: [4, 5, 6] });
    expect(shapes[0]!.text).toBe(
      "Where: page 2. 3 drawn shapes rather than pictures (Images 4, 5 and 6 in the findings): mark each as decoration, or describe it if it carries meaning.",
    );
  });

  it("leaves the order out when a picture on the page could not be placed", () => {
    const { qpdf, pdfjs } = report();
    delete pdfjs.nonArtifactImageRuns![3]!.box;
    const [photo] = placesOf(scoreDocument(qpdf, pdfjs)).map((d) => d.image!);
    expect(photo!.onPage).toBeUndefined();
    expect(photo!.box).toEqual([0.1, 0.4, 0.52, 0.62]);
  });

  it("places pictures in a document with no tags at all", () => {
    const { qpdf, pdfjs } = report();
    qpdf.images = [];
    delete qpdf.figureContentByRef;
    qpdf.structTreeMcidsByPage = {};
    const places = placesOf(scoreDocument(qpdf, pdfjs));
    expect(places.length).toBe(5);
    expect(places.every((d) => d.image!.kind === "untagged")).toBe(true);
  });

  it("names the first 25 one by one and counts the rest by page", () => {
    const { qpdf, pdfjs } = report();
    qpdf.images = [];
    delete qpdf.figureContentByRef;
    qpdf.structTreeMcidsByPage = { 1: [] };
    pdfjs.nonArtifactImageRuns = Array.from({ length: 30 }, (_, i) => ({
      page: 1 + Math.floor(i / 10),
      mcids: [],
      box: [0.1, i * 0.01, 0.2, i * 0.01 + 0.005] as [number, number, number, number],
    }));
    pdfjs.nonArtifactImageCount = 30;
    pdfjs.imageCount = 30;
    const details = altOf(scoreDocument(qpdf, pdfjs)).findingDetails ?? [];
    expect(details.filter((d) => d.code === "pdf.alt_text.where_image").length).toBe(25);
    const more = details.find((d) => d.code === "pdf.alt_text.where_more_images");
    expect(more?.count).toBe(5);
    expect(more?.text).toContain("page 3 (5)");
  });

  it("moves no score and no verdict", () => {
    const a = report();
    const withPlaces = scoreDocument(a.qpdf, a.pdfjs);
    const b = report();
    for (const run of b.pdfjs.nonArtifactImageRuns!) delete run.box;
    const without = scoreDocument(b.qpdf, b.pdfjs);
    expect(altOf(withPlaces).score).toBe(altOf(without).score);
    expect(withPlaces.overallScore).toBe(without.overallScore);
  });
});

describe("pictures tagged as part of the text (2026-12-03)", () => {
  /** One page: a paragraph of text, and a photograph painted inside a second
   *  paragraph — in the tags, with no Figure and no description. */
  function paragraphPhoto() {
    const { qpdf, pdfjs } = taggedBaseline();
    qpdf.images = [];
    qpdf.figureContentByRef = {};
    qpdf.structTreeMcidsByPage = { 1: [0, 1] };
    qpdf.plainContentMcidsByPage = { 1: [0, 1] };
    pdfjs.imageCount = 1;
    pdfjs.nonArtifactImageCount = 1;
    pdfjs.nonArtifactImageRuns = [{ page: 1, mcids: [1], box: [0.1, 0.1, 0.5, 0.4] }];
    return { qpdf, pdfjs };
  }

  it("scores a document whose only picture is in a paragraph, instead of calling it too noisy", () => {
    const { qpdf, pdfjs } = paragraphPhoto();
    const r = scoreDocument(qpdf, pdfjs);
    const c = altOf(r);
    expect(c.score).toBe(0);
    expect(c.findings.join("\n")).toMatch(/^1 image\(s\) are tagged inside a text element/m);
    expect(placesOf(r).map((d) => d.image!.kind)).toEqual(["intext"]);
    expect(r.conformance.failures.some((f) => f.sc === "1.1.1")).toBe(true);
  });

  it("does not count a picture whose content something else covers", () => {
    const { qpdf, pdfjs } = paragraphPhoto();
    qpdf.plainContentMcidsByPage = { 1: [0] }; // mcid 1 is under a Link, say
    expect(altOf(scoreDocument(qpdf, pdfjs)).score).toBeNull();
  });

  it("leaves a result from before the evidence as it was", () => {
    const { qpdf, pdfjs } = paragraphPhoto();
    delete qpdf.plainContentMcidsByPage;
    const c = altOf(scoreDocument(qpdf, pdfjs));
    expect(c.score).toBeNull();
    expect(c.notAssessed).toBe(true);
  });
});

describe("red/blue 2026-12-03: two ways a picture could be missed", () => {
  it("an image under 50 pixels drawn large is a picture; a one-colour pixel stays skipped", async () => {
    const { shownLarge, SHOWN_LARGE_PAGE_SHARE } =
      await import("@file-audit/analyzer/pdfjsService");
    expect(SHOWN_LARGE_PAGE_SHARE).toBe(0.05);
    // A 40×40 icon drawn over a third of the page's width and height.
    expect(shownLarge({ w: 40, h: 40 }, [0.1, 0.1, 0.43, 0.43])).toBe(true);
    // The same icon at bullet size.
    expect(shownLarge({ w: 40, h: 40 }, [0.1, 0.1, 0.12, 0.12])).toBe(false);
    // One pixel stretched over the whole page can only paint a colour.
    expect(shownLarge({ w: 1, h: 1 }, [0, 0, 1, 1])).toBe(false);
    expect(shownLarge({ w: 40, h: 2 }, [0, 0, 1, 0.5])).toBe(false);
    expect(shownLarge({ w: 40, h: 40 }, undefined)).toBe(false);
  });

  it("a page's number that the tree reaches only inside another stream does not hide a picture", async () => {
    const { untaggedContentImageRuns, imagesInTextElements } =
      await import("@file-audit/analyzer/scoring/common");
    // The tree lists 3 only through a form XObject's /Stm reference; the
    // picture is painted on the page itself with the page's own 3, which no
    // tag reaches.
    const qpdf = {
      images: [],
      structTreeMcidsByPage: { 1: [0, 3] },
      plainContentMcidsByPage: { 1: [0] },
      streamOnlyMcidsByPage: { 1: [3] },
    };
    const onPage = { page: 1, mcids: [3] };
    const pdfjs = { nonArtifactImageCount: 1, nonArtifactImageRuns: [onPage] };
    expect(untaggedContentImageRuns(qpdf, pdfjs)).toEqual([onPage]);
    // The same number opened INSIDE that form XObject is the tagged content.
    const inForm = { page: 1, mcids: [3], formMcids: [3] };
    expect(
      untaggedContentImageRuns(qpdf, { nonArtifactImageCount: 1, nonArtifactImageRuns: [inForm] }),
    ).toEqual([]);
    // A picture in a paragraph is still found when a stream shares a number it is beside.
    const inParagraph = { page: 1, mcids: [0] };
    expect(imagesInTextElements(qpdf, { nonArtifactImageRuns: [inParagraph] })).toEqual([
      inParagraph,
    ]);
  });
});
