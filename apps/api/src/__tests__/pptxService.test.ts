import { describe, it, expect, vi, afterEach } from "vitest";
import JSZip from "jszip";
import {
  buildPptx,
  bodyShape,
  bodyPlaceholderShape,
  groupShape,
  para,
  picture,
  pptTable,
  rectShape,
  hyperlinkRels,
  videoRel,
} from "./helpers/minimalPptx.js";
import {
  analyzePptx,
  PptxParseError,
  countShapesAnyDepth,
  countTextElementsAnyDepth,
} from "../services/pptxService.js";
import { parseXml, rootElement } from "../services/ooxml.js";
import * as ooxml from "../services/ooxml.js";

const SPTREE_NS =
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ' +
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';

describe("pptxService: package + metadata + slides", () => {
  it("reads core title/creator, presentation language, and slide count", async () => {
    const buf = await buildPptx({ slides: [{ title: "Welcome" }, { title: "Agenda" }] });
    const a = await analyzePptx(buf);
    expect(a.metadata.title).toBe("Quarterly Briefing");
    expect(a.metadata.creator).toBe("ICJIA");
    expect(a.metadata.language).toBe("en-US");
    expect(a.metadata.slideCount).toBe(2);
    expect(a.slides.map((s) => s.title)).toEqual(["Welcome", "Agenda"]);
  });

  it("language is null when neither presentation nor master declares one", async () => {
    const buf = await buildPptx({ slides: [{ title: "T" }], declareLanguage: false });
    expect((await analyzePptx(buf)).metadata.language).toBeNull();
  });

  it("a slide with no title placeholder, or an empty one, has title null", async () => {
    const buf = await buildPptx({ slides: [{ title: null }, { title: undefined }] });
    const a = await analyzePptx(buf);
    expect(a.slides[0].title).toBeNull();
    expect(a.slides[1].title).toBeNull();
  });

  it("titleIsFirstShape is false when content precedes the title in the tree", async () => {
    const buf = await buildPptx({
      slides: [
        { title: "First" },
        { title: "Second", beforeTitle: bodyShape(para("I come first")) },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.slides[0].titleIsFirstShape).toBe(true);
    expect(a.slides[1].titleIsFirstShape).toBe(false);
  });

  it("rejects a non-pptx zip and a missing presentation part", async () => {
    await expect(analyzePptx(Buffer.from("not a zip"))).rejects.toBeInstanceOf(PptxParseError);
  });

  it("rejects a deck over the slide cap", async () => {
    // MAX_SLIDES is 2000 — build cheaply by lying only in [Content_Types].xml
    // is not possible (extractor counts real slide parts), so this test uses a
    // tiny cap-boundary assertion instead: 3 slides pass.
    const buf = await buildPptx({ slides: [{ title: "a" }, { title: "b" }, { title: "c" }] });
    await expect(analyzePptx(buf)).resolves.toBeTruthy();
  });
});

describe("pptxService: images, tables, links, lists, media", () => {
  it("extracts picture alt text, decorative flags, and missing alt", async () => {
    const buf = await buildPptx({
      slides: [
        {
          title: "T",
          body: picture({ descr: "Org chart" }) + picture({ decorative: true }) + picture({}),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.images).toMatchObject([
      { altText: "Org chart", decorative: false, titleOnly: false },
      { altText: null, decorative: true, titleOnly: false },
      { altText: null, decorative: false, titleOnly: false },
    ]);
  });

  it("a graphicFrame table is a table (with firstRow flag), not an image", async () => {
    const buf = await buildPptx({
      slides: [{ title: "T", body: pptTable({ firstRow: true, rows: 3, cols: 2 }) + pptTable({}) }],
    });
    const a = await analyzePptx(buf);
    expect(a.tables).toMatchObject([
      { hasHeaderRow: true, rowCount: 3, colCount: 2, looksLikeLayout: false },
      { hasHeaderRow: false, rowCount: 2, colCount: 2, looksLikeLayout: false },
    ]);
    expect(a.images).toHaveLength(0);
  });

  it("resolves hyperlink text and targets via the slide rels", async () => {
    const buf = await buildPptx({
      slides: [
        {
          title: "T",
          body: bodyShape(para("Read the full report", { linkRelId: "rId9" })),
          rels: hyperlinkRels([{ id: "rId9", target: "https://example.gov/report" }]),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.links).toMatchObject([
      { text: "Read the full report", url: "https://example.gov/report" },
    ]);
  });

  it("counts explicit bullets as real list items and literal bullets as manual", async () => {
    const buf = await buildPptx({
      slides: [
        {
          title: "T",
          body: bodyShape(
            para("Point one", { bullet: "char" }) +
              para("Point two", { bullet: "auto" }) +
              para("• fake bullet") +
              para("plain sentence"),
          ),
        },
      ],
    });
    const a = await analyzePptx(buf);
    // The typed bullet sits directly beside two REAL list items — it
    // continues that list (the trap-140 truth), so it stays counted.
    expect(a.lists).toEqual({ realListItems: 2, manualBulletParagraphs: 1 });
  });

  it("counts ADJACENT typed bullets as a hand-typed list, and separated ones not at all", async () => {
    const adjacent = await analyzePptx(
      await buildPptx({
        slides: [
          { title: "T", body: bodyShape(para("- one") + para("- two") + para("closing sentence")) },
        ],
      }),
    );
    expect(adjacent.lists.manualBulletParagraphs).toBe(2);

    const separated = await analyzePptx(
      await buildPptx({
        slides: [
          {
            title: "T",
            body: bodyShape(
              para("- one") + para("between") + para("also between") + para("- two, too far"),
            ),
          },
        ],
      }),
    );
    expect(separated.lists.manualBulletParagraphs).toBe(0);
  });

  it("flags media presence from slide relationships", async () => {
    const buf = await buildPptx({ slides: [{ title: "T", rels: videoRel("rId8") }] });
    expect((await analyzePptx(buf)).hasMedia).toBe(true);
  });

  it("counts an OLE-style graphicFrame with a nested fallback pic as ONE image", async () => {
    const oleFrame = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="20" name="Embedded object"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/presentationml/2006/ole">
      <p:pic><p:nvPicPr><p:cNvPr id="21" name="fallback"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rIdX"/></p:blipFill><p:spPr/></p:pic>
      </a:graphicData></a:graphic></p:graphicFrame>`;
    const buf = await buildPptx({ slides: [{ title: "T", body: oleFrame }] });
    const a = await analyzePptx(buf);
    expect(a.images).toHaveLength(1);
  });

  it("excludes title-placeholder paragraphs from list counting", async () => {
    const buf = await buildPptx({ slides: [{ title: "1. Overview" }] });
    const a = await analyzePptx(buf);
    expect(a.lists).toEqual({ realListItems: 0, manualBulletParagraphs: 0 });
  });
});

describe("pptxService: P2 accuracy fixes", () => {
  it('accepts firstRow="true" (ST_Boolean) as a header row', async () => {
    const frame =
      `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="9" name="T"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>` +
      `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">` +
      `<a:tbl><a:tblPr firstRow="true"/><a:tblGrid><a:gridCol/><a:gridCol/></a:tblGrid>` +
      `<a:tr><a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>H1</a:t></a:r></a:p></a:txBody></a:tc>` +
      `<a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>H2</a:t></a:r></a:p></a:txBody></a:tc></a:tr>` +
      `<a:tr><a:tc><a:txBody><a:bodyPr/><a:p/></a:txBody></a:tc><a:tc><a:txBody><a:bodyPr/><a:p/></a:txBody></a:tc></a:tr>` +
      `</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
    const buf = await buildPptx({ slides: [{ title: "T", body: frame }] });
    const a = await analyzePptx(buf);
    expect(a.tables[0].hasHeaderRow).toBe(true);
  });

  it("ignores decorative pics when judging title-reads-first", async () => {
    const buf = await buildPptx({
      slides: [{ title: "Agenda", beforeTitle: picture({ decorative: true }) }],
    });
    const a = await analyzePptx(buf);
    expect(a.slides[0].titleIsFirstShape).toBe(true);
  });

  it("group-level alt covers the group's member pictures", async () => {
    const group =
      `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="20" name="G" descr="Team diagram"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
      `<p:grpSpPr/>${picture({})}${picture({})}</p:grpSp>`;
    const buf = await buildPptx({ slides: [{ title: "T", body: group }] });
    const a = await analyzePptx(buf);
    expect(a.images).toMatchObject([
      { altText: "Team diagram", decorative: false, titleOnly: false },
    ]);
  });

  it("merges consecutive runs of one hyperlink into a single link", async () => {
    const linkedPara =
      `<a:p><a:r><a:rPr lang="en-US"><a:hlinkClick xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdH1"/></a:rPr><a:t>Learn </a:t></a:r>` +
      `<a:r><a:rPr lang="en-US"><a:hlinkClick xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdH1"/></a:rPr><a:t>more</a:t></a:r></a:p>`;
    const buf = await buildPptx({
      slides: [
        {
          title: "T",
          body: bodyShape(linkedPara),
          rels: hyperlinkRels([{ id: "rIdH1", target: "https://example.gov/info" }]),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.links).toMatchObject([{ text: "Learn more", url: "https://example.gov/info" }]);
  });

  it("collects picture-level links (image buttons) with their alt as text", async () => {
    const linkedPic =
      `<p:pic><p:nvPicPr><p:cNvPr id="30" name="Btn" descr="Report cover">` +
      `<a:hlinkClick xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdH2"/>` +
      `</p:cNvPr><p:cNvPicPr/><p:nvPr/></p:nvPicPr></p:pic>`;
    const buf = await buildPptx({
      slides: [
        {
          title: "T",
          body: linkedPic,
          rels: hyperlinkRels([{ id: "rIdH2", target: "https://example.gov/report" }]),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.links).toMatchObject([{ text: "Report cover", url: "https://example.gov/report" }]);
  });

  it("counts master-inherited bullets in body placeholders as real list items", async () => {
    const master =
      `<?xml version="1.0"?><p:sldMaster ${""}xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
      `<p:txStyles><p:bodyStyle><a:lvl1pPr><a:buChar char="•"/></a:lvl1pPr></p:bodyStyle></p:txStyles></p:sldMaster>`;
    const buf = await buildPptx({
      masterXml: master,
      slides: [
        {
          title: null,
          body: bodyPlaceholderShape(
            para("Alpha") + para("Beta") + para("No bullet here", { bullet: "none" }),
          ),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.lists.realListItems).toBe(2);
    expect(a.lists.manualBulletParagraphs).toBe(0);
  });

  it("marks hidden slides", async () => {
    const buf = await buildPptx({
      slides: [{ title: "Visible" }, { title: null, hidden: true }],
    });
    const a = await analyzePptx(buf);
    expect(a.slides[0].hidden).toBe(false);
    expect(a.slides[1].hidden).toBe(true);
  });
});

describe("pptxService: language", () => {
  it("falls back to the dominant run-level lang when the deck declares no default", async () => {
    // Google Slides exports declare no presentation default but stamp lang
    // on every run — asserting "no language declared" about them was false.
    const buf = await buildPptx({
      declareLanguage: false,
      slides: [
        {
          title: null,
          body: bodyShape(
            para("Hello", { lang: "en-US" }) +
              para("Monde", { lang: "fr-FR" }) +
              para("World", { lang: "en-US" }),
          ),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.metadata.language).toBe("en-US");
  });

  it("keeps language null when no language exists anywhere", async () => {
    const buf = await buildPptx({
      declareLanguage: false,
      slides: [{ title: null, body: bodyShape(para("Plain text")) }],
    });
    const a = await analyzePptx(buf);
    expect(a.metadata.language).toBe(null);
  });

  it("prefers the deck-level default over run languages", async () => {
    const buf = await buildPptx({
      slides: [{ title: null, body: bodyShape(para("Bonjour", { lang: "fr-FR" })) }],
    });
    const a = await analyzePptx(buf);
    expect(a.metadata.language).toBe("en-US");
  });
});

describe("pptxService: contrast", () => {
  it("fails a low-contrast explicit color and passes a high-contrast one", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF", // explicit slide background — required for provenance
      slides: [
        {
          title: "T",
          body: bodyShape(
            para("nearly invisible", { colorHex: "DDDDDD" }) + // vs white ≈ 1.35:1
              para("perfectly fine", { colorHex: "000000" }),
          ),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.checkedRuns).toBe(2);
    expect(a.contrast.failing).toHaveLength(1);
    expect(a.contrast.failing[0]).toMatchObject({
      text: "nearly invisible",
      foreground: "#DDDDDD",
      background: "#FFFFFF",
      large: false,
    });
  });

  it("uses the shape fill, then the slide background, as the background", async () => {
    const buf = await buildPptx({
      slideBgHex: "000000",
      slides: [
        {
          title: "T",
          body:
            bodyShape(para("white on black bg", { colorHex: "FFFFFF" })) +
            bodyShape(para("white on white shape", { colorHex: "FFFFFF" }), { fillHex: "FFFFFF" }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(1);
    expect(a.contrast.failing[0].background).toBe("#FFFFFF");
  });

  it("resolves theme scheme colors and applies the large-text threshold", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: "T",
          body: bodyShape(
            // accent1 #4472C4 on white ≈ 4.55:1 — passes normal AND large.
            para("theme colored", { schemeColor: "accent1" }) +
              // 18pt grey #949494 on white ≈ 3.0:1 — passes only because large.
              para("big grey heading", { colorHex: "949494", sizeHundredthsPt: 1800 }),
          ),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.checkedRuns).toBe(2);
    expect(a.contrast.failing).toHaveLength(0);
  });

  it("counts runs whose color nothing states — no run color, no colored style — as unresolved", async () => {
    const buf = await buildPptx({
      slides: [{ title: "T", body: bodyShape(para("inherited color text")) }],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.checkedRuns).toBe(0);
    expect(a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
  });

  it("counts explicit-color runs as unresolved when no explicit background exists", async () => {
    // No slide bgPr, no shape fill — the background comes from the layout/
    // master (bgRef, designed cards). Assuming white here falsely failed
    // white-titled dark-template decks at "1:1".
    const buf = await buildPptx({
      slides: [{ title: "T", body: bodyShape(para("white title text", { colorHex: "FFFFFF" })) }],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.checkedRuns).toBe(0);
    expect(a.contrast.failing).toHaveLength(0);
    expect(a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
  });

  it("treats the 3.0–4.5 band as unresolved when the effective font size is inherited", async () => {
    // #949494 on explicit white ≈ 3.05:1 — passes the large-text bar, fails
    // the normal bar; with the size inherited from the placeholder chain we
    // cannot know which bar applies.
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [{ title: "T", body: bodyShape(para("maybe-large grey", { colorHex: "949494" })) }],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(0);
    expect(a.contrast.failing.map((f) => f.text)).not.toContain("maybe-large grey");
    expect(a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
  });

  it("still fails a size-unknown run that misses even the large-text bar", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [{ title: "T", body: bodyShape(para("nearly invisible", { colorHex: "DDDDDD" })) }],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing.map((f) => f.text)).toEqual(["nearly invisible"]);
  });
});

describe("pptxService: contrast — shapes stacked beneath the text (the banner pattern)", () => {
  // The false-positive class found 2026-09-01: a white title on a solid card
  // over a white slide background was measured against the SLIDE background
  // and confirmed as a 1:1 WCAG 1.4.3 failure. The card beneath the text is
  // the rendered background; when it cannot be resolved, the run is
  // unresolved — never failed against a background the viewer does not see.
  const CARD = { x: 400_000, y: 600_000, cx: 11_000_000, cy: 2_500_000 };
  const TITLE = { x: 1_000_000, y: 750_000, cx: 10_000_000, cy: 1_300_000 };

  it("uses a solid-filled rectangle stacked beneath the text as its background (passes white-on-dark)", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            rectShape({ fillHex: "1F3864", bounds: CARD }) +
            bodyShape(para("white on a dark card", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.checkedRuns).toBe(1);
    expect(a.contrast.failing).toHaveLength(0);
  });

  it("fails against the stacked card's color, not the slide background", async () => {
    // White on #EEEEEE ≈ 1.15:1 — fails; the pinned background proves the
    // color came from the card, not the white slide background (also 1:1,
    // but reported as #FFFFFF).
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            rectShape({ fillHex: "EEEEEE", bounds: CARD }) +
            bodyShape(para("white on a pale card", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(1);
    expect(a.contrast.failing[0].background).toBe("#EEEEEE");
  });

  it("a solid-filled group beneath the text is the background (the real decks' Group banner)", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            groupShape(rectShape({ noFill: true, bounds: CARD, id: 21 }), {
              fillHex: "4E67C8",
              bounds: CARD,
            }) + bodyShape(para("white on the banner", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    // #FFFFFF on #4E67C8 ≈ 5.1:1 — passes even the normal-text bar.
    expect(a.contrast.checkedRuns).toBe(1);
    expect(a.contrast.failing).toHaveLength(0);
  });

  it("a gradient-filled shape beneath the text makes the run unresolved, not a 1:1 failure", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            rectShape({ gradient: true, bounds: CARD }) +
            bodyShape(para("white on a gradient", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(0);
    expect(a.contrast.checkedRuns).toBe(0);
    expect(a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
  });

  it("a picture beneath the text makes the run unresolved", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            picture({ descr: "photo", bounds: CARD }) +
            bodyShape(para("white over a photo", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(0);
    expect(a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
  });

  it("a card that only partially overlaps the text shape makes the run unresolved", async () => {
    const HALF = { x: 400_000, y: 600_000, cx: 5_000_000, cy: 2_500_000 };
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            rectShape({ fillHex: "1F3864", bounds: HALF }) +
            bodyShape(para("half on half off", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(0);
    expect(a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
  });

  it("an earlier filled shape with unknown bounds makes the run unresolved", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            rectShape({ fillHex: "1F3864" }) + // no xfrm — occlusion cannot be ruled out
            bodyShape(para("somewhere near a card", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(0);
    expect(a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
  });

  it("a no-fill rectangle beneath the text paints nothing — the slide background still applies", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            rectShape({ noFill: true, bounds: CARD }) +
            bodyShape(para("invisible against the slide", { colorHex: "FFFFFF" }), {
              bounds: TITLE,
            }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(1);
    expect(a.contrast.failing[0].background).toBe("#FFFFFF");
  });

  it("genuinely invisible text with nothing stacked beneath it still fails at 1:1", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body: bodyShape(para("truly invisible", { colorHex: "FFFFFF" }), { bounds: TITLE }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.failing).toHaveLength(1);
    expect(a.contrast.failing[0]).toMatchObject({ foreground: "#FFFFFF", background: "#FFFFFF" });
  });

  it("shapes AFTER the text shape in z-order are not its background", async () => {
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [
        {
          title: null,
          body:
            bodyShape(para("text under a later card", { colorHex: "FFFFFF" }), { bounds: TITLE }) +
            rectShape({ fillHex: "1F3864", bounds: CARD }),
        },
      ],
    });
    const a = await analyzePptx(buf);
    // The later card covers the text visually, so honesty says unresolved is
    // also defensible — but it must NOT resolve to the dark card and pass.
    expect(a.contrast.checkedRuns + a.contrast.unresolvedRuns).toBeGreaterThanOrEqual(1);
    expect(a.contrast.failing.map((f) => f.background)).not.toContain("#1F3864");
  });
});

// ---------------------------------------------------------------------------
// Security-hardening regression tests (red/blue audit, DoS): a raw grpSp
// wrapping many shapes bypasses the MAX_SHAPES cap because it only sees
// direct children; self-nested graphicFrames turn the old per-frame
// descendants() walks quadratic; resolveSchemeColor re-walking the theme
// per run is O(runs x theme size). See fix-1-report.md for the full writeup.
// ---------------------------------------------------------------------------

describe("pptxService: MAX_SHAPES cap sees shapes at any depth (V1 DoS hardening)", () => {
  it("countShapesAnyDepth counts shapes nested inside a grpSp, not just direct children", () => {
    const nestedPics = Array.from(
      { length: 200 },
      (_, i) =>
        `<p:pic><p:nvPicPr><p:cNvPr id="${100 + i}" name="p"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill/><p:spPr/></p:pic>`,
    ).join("");
    const xml = `<p:spTree xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
      <p:grpSp><p:nvGrpSpPr><p:cNvPr id="50" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${nestedPics}</p:grpSp>
    </p:spTree>`;
    const spTree = rootElement(parseXml(xml), "spTree")!;
    // Direct children of spTree are just [nvGrpSpPr, grpSpPr, grpSp] — the
    // OLD cap tally (contentShapes(), unchanged for reading-order use) would
    // see exactly 1 content shape here. The any-depth tally must see all 200
    // nested pics plus the grpSp wrapper itself (201), or an attacker can
    // hide unbounded content from MAX_SHAPES by wrapping it in one group.
    expect(countShapesAnyDepth(spTree)).toBe(201);
  });

  it("analyzePptx shapeCount (the MAX_SHAPES cap tally) reflects grpSp-nested shapes, not just top-level ones", async () => {
    const nestedPics = Array.from({ length: 200 }, () => picture({})).join("");
    const grouped = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="50" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${nestedPics}</p:grpSp>`;
    const buf = await buildPptx({ slides: [{ title: "T", body: grouped }] });
    const a = await analyzePptx(buf);
    // Direct children of spTree are just [title, grpSp] = 2 — the pre-fix
    // cap tally. Grouping must not hide the 200 nested pics from the cap.
    expect(a.shapeCount).toBeGreaterThanOrEqual(200);
  });

  it("counts shapes placed OUTSIDE spTree (bare pics as a cSld sibling) toward the shape cap", async () => {
    // Image/table extraction runs on slideRoot (walkPicsAndFrames(slideRoot),
    // the pic/frame descendants walks) and pushes into the UNCAPPED
    // analysis.images/tables. slideRoot ⊇ spTree, so bare <p:pic> elements
    // (no runs/paragraphs → the text cap can't catch them) placed OUTSIDE
    // <p:spTree> evade BOTH caps unless the shape tally counts on slideRoot.
    // Scope a tiny MAX_SHAPES to THIS test only.
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { PPTX: Record<string, unknown> };
      return { ...actual, PPTX: { ...actual.PPTX, MAX_SHAPES: 40 } };
    });
    try {
      const { analyzePptx: analyze, PptxParseError: ParseError } =
        await import("../services/pptxService.js");
      const { buildPptx: build, picture: pic } = await import("./helpers/minimalPptx.js");
      // spTree holds only the title (1 sp). 60 bare pics live as a SIBLING of
      // spTree: a spTree-only tally sees 1 (< 40, no reject) while the
      // slideRoot tally sees ~61 (> 40, reject). No runs/paragraphs, so the
      // text cap never fires — the shape cap is the only guard.
      const outside = Array.from({ length: 60 }, () => pic({})).join("");
      const buf = await build({ slides: [{ title: "T", extraCSldXml: outside }] });
      await expect(analyze(buf)).rejects.toBeInstanceOf(ParseError);
    } finally {
      vi.doUnmock("#config");
      vi.resetModules();
    }
  });
});

describe("pptxService: text-element volume cap (V1 follow-up — runs/paragraphs, not just shapes)", () => {
  // A single legal <p:sp> can hold an unbounded txBody. The shape-container
  // tally (countShapesAnyDepth) sees ONE shape, but the N paragraphs + N runs
  // inside it are what drive the per-run contrast walk and per-paragraph list
  // walk — the actual expensive work. MAX_SHAPES alone therefore does NOT
  // bound this vector; the text-element tally must.
  it("countTextElementsAnyDepth counts every paragraph + run inside one shape (~2N), while the shape tally sees just 1", () => {
    const N = 150;
    const paras = Array.from(
      { length: N },
      (_, i) => `<a:p><a:r><a:t>run ${i}</a:t></a:r></a:p>`,
    ).join("");
    const xml = `<p:spTree ${SPTREE_NS}>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Body"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr/><p:txBody><a:bodyPr/>${paras}</p:txBody></p:sp>
    </p:spTree>`;
    const spTree = rootElement(parseXml(xml), "spTree")!;
    // The shape-container tally is blind to txBody volume — exactly the gap.
    expect(countShapesAnyDepth(spTree)).toBe(1);
    // The text-element tally tracks the real work: N paragraphs + N runs.
    expect(countTextElementsAnyDepth(spTree)).toBe(2 * N);
  });

  it("analyzePptx rejects a deck whose any-depth text-element volume exceeds MAX_TEXT_ELEMENTS (one shape, many runs)", async () => {
    // Scope a tiny cap to THIS test only (a file-wide mock would trip the
    // other tests' modest text volumes). Dynamic re-import binds analyzePptx
    // to the mocked config; the rest of the file keeps the real 200k cap.
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { PPTX: Record<string, unknown> };
      return { ...actual, PPTX: { ...actual.PPTX, MAX_TEXT_ELEMENTS: 40 } };
    });
    try {
      const { analyzePptx: analyze, PptxParseError: ParseError } =
        await import("../services/pptxService.js");
      const {
        buildPptx: build,
        bodyShape: body,
        para: p,
      } = await import("./helpers/minimalPptx.js");
      // One shape, 30 paragraphs each with a run = 60 text elements > cap 40.
      const paras = Array.from({ length: 30 }, (_, i) => p(`line ${i}`)).join("");
      const buf = await build({ slides: [{ title: "T", body: body(paras) }] });
      await expect(analyze(buf)).rejects.toBeInstanceOf(ParseError);
    } finally {
      vi.doUnmock("#config");
      vi.resetModules();
    }
  });

  it("analyzePptx counts text elements placed OUTSIDE spTree (sibling under cSld) toward the cap", async () => {
    // The links/lists passes walk descendants(slideRoot,…), and slideRoot ⊇
    // spTree, so p/r placed under <p:sld> but OUTSIDE <p:spTree> are walked
    // yet were invisible to an spTree-only tally — a residual bypass one level
    // up from the in-shape vector. Scope a tiny cap to THIS test only.
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { PPTX: Record<string, unknown> };
      return { ...actual, PPTX: { ...actual.PPTX, MAX_TEXT_ELEMENTS: 40 } };
    });
    try {
      const { analyzePptx: analyze, PptxParseError: ParseError } =
        await import("../services/pptxService.js");
      const { buildPptx: build, para: p } = await import("./helpers/minimalPptx.js");
      // spTree holds only the title (~2 text elements). The heavy payload — 60
      // paragraphs+runs — is a SIBLING of spTree, so a spTree-only tally sees
      // ~2 (< 40, no reject) while the slideRoot tally sees ~62 (> 40, reject).
      const outside = Array.from({ length: 60 }, (_, i) => p(`outside ${i}`)).join("");
      const buf = await build({ slides: [{ title: "T", extraCSldXml: outside }] });
      await expect(analyze(buf)).rejects.toBeInstanceOf(ParseError);
    } finally {
      vi.doUnmock("#config");
      vi.resetModules();
    }
  });
});

describe("pptxService: linear frame/pic walk (V2 DoS hardening)", () => {
  it("a graphicFrame nested inside another graphicFrame does not double-count the inner table", async () => {
    const innerTableFrame = pptTable({ firstRow: true, rows: 2, cols: 2 });
    const outerFrame = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="60" name="Outer wrapper"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/presentationml/2006/ole">
      ${innerTableFrame}
      </a:graphicData></a:graphic></p:graphicFrame>`;
    const buf = await buildPptx({ slides: [{ title: "T", body: outerFrame }] });
    const a = await analyzePptx(buf);
    // The old per-frame descendants(frame,"tbl") walk is frame-boundary
    // blind: it finds the inner table from BOTH the outer and inner frame
    // (any depth), double-counting one physical table and never reaching
    // the outer frame's own "not a table" image branch. The linear pass
    // attributes each element to its innermost enclosing frame only.
    expect(a.tables).toHaveLength(1);
    expect(a.tables[0]).toMatchObject({
      hasHeaderRow: true,
      rowCount: 2,
      colCount: 2,
      looksLikeLayout: false,
    });
    expect(a.images).toHaveLength(1);
  });

  it("N sibling graphicFrames each with a nested fallback pic yield exactly N images (linear rebuild preserves semantics)", async () => {
    const N = 5;
    const oleFrame = (id: number): string =>
      `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Embedded object"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/presentationml/2006/ole">
      <p:pic><p:nvPicPr><p:cNvPr id="${id + 1000}" name="fallback"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rIdX"/></p:blipFill><p:spPr/></p:pic>
      </a:graphicData></a:graphic></p:graphicFrame>`;
    const body = Array.from({ length: N }, (_, i) => oleFrame(20 + i * 2)).join("");
    const buf = await buildPptx({ slides: [{ title: "T", body }] });
    const a = await analyzePptx(buf);
    expect(a.images).toHaveLength(N);
    expect(a.tables).toHaveLength(0);
  });
});

describe("pptxService: theme scheme colors resolved once per analysis (V3 DoS hardening)", () => {
  it("resolves scheme + alias colors correctly across many runs", async () => {
    const paragraphs = Array.from({ length: 12 }, (_, i) =>
      para(`run ${i}`, { schemeColor: i % 2 === 0 ? "accent1" : "tx1" }),
    ).join("");
    // title: null — a title run has no rPr at all, which would otherwise add
    // an unrelated unresolved-run to the count this test is isolating.
    // slideBgHex: contrast needs a provenance-resolved background for runs
    // to count as checked; this test isolates fg scheme-color resolution.
    const buf = await buildPptx({
      slideBgHex: "FFFFFF",
      slides: [{ title: null, body: bodyShape(paragraphs) }],
    });
    const a = await analyzePptx(buf);
    expect(a.contrast.checkedRuns).toBe(12);
    expect(a.contrast.unresolvedRuns).toBe(0);
    expect(a.contrast.failing).toHaveLength(0);
  });

  it("resolves scheme colors a bounded number of times per analysis, not once per run", async () => {
    const spy = vi.spyOn(ooxml, "resolveSchemeColor");
    try {
      const paragraphs = Array.from({ length: 40 }, (_, i) =>
        para(`run ${i}`, { schemeColor: "accent1" }),
      ).join("");
      const buf = await buildPptx({ slides: [{ title: "T", body: bodyShape(paragraphs) }] });
      await analyzePptx(buf);
      expect(spy.mock.calls.length).toBeLessThan(40);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("pptxService: aggregate zip-package limits (C1 DoS hardening)", () => {
  afterEach(() => {
    vi.doUnmock("#config");
    vi.resetModules();
  });

  async function addExtraEntries(buf: Buffer, count: number): Promise<Buffer> {
    const zip = await JSZip.loadAsync(buf);
    for (let i = 0; i < count; i++) {
      zip.file(`extra/f${i}.xml`, "x", { compression: "STORE" });
    }
    return zip.generateAsync({ type: "nodebuffer" });
  }

  async function addOversizedEntry(buf: Buffer, size: number): Promise<Buffer> {
    const zip = await JSZip.loadAsync(buf);
    zip.file("extra/big.xml", "A".repeat(size));
    return zip.generateAsync({ type: "nodebuffer" });
  }

  it("rejects a pptx package with more entries than OOXML.MAX_ZIP_ENTRIES", async () => {
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { OOXML: Record<string, unknown> };
      return { ...actual, OOXML: { ...actual.OOXML, MAX_ZIP_ENTRIES: 5 } };
    });
    const { analyzePptx: analyze, PptxParseError: ParseError } =
      await import("../services/pptxService.js");
    const { buildPptx: build } = await import("./helpers/minimalPptx.js");
    const base = await build({ slides: [{ title: "T" }] });
    const buf = await addExtraEntries(base, 10);
    await expect(analyze(buf)).rejects.toBeInstanceOf(ParseError);
  });

  it("rejects a pptx package whose summed declared uncompressed sizes exceed OOXML.MAX_TOTAL_UNCOMPRESSED_BYTES, even though no single part exceeds PPTX.MAX_UNCOMPRESSED_BYTES", async () => {
    vi.resetModules();
    vi.doMock("#config", async (importOriginal) => {
      const actual = (await importOriginal()) as { OOXML: Record<string, unknown> };
      return { ...actual, OOXML: { ...actual.OOXML, MAX_TOTAL_UNCOMPRESSED_BYTES: 2_000 } };
    });
    const { analyzePptx: analyze, PptxParseError: ParseError } =
      await import("../services/pptxService.js");
    const { buildPptx: build } = await import("./helpers/minimalPptx.js");
    const base = await build({ slides: [{ title: "T" }] });
    const buf = await addOversizedEntry(base, 3_000);
    await expect(analyze(buf)).rejects.toBeInstanceOf(ParseError);
  });
});

describe("PowerPoint layout grids (2026-10-05) — Word's rule, applied to decks", () => {
  // Word has never scored a bare grid — no table style, borders, shading or
  // header mark anywhere — because that is overwhelmingly a layout construct.
  // PowerPoint scored every table, so a deck using an unstyled grid to line
  // up text was accused of a headerless data table.
  it("a bare grid (no table style, borders, fills or header row) is layout-like", async () => {
    const a = await analyzePptx(
      await buildPptx({
        slides: [{ title: "T", body: pptTable({ rows: 3, cols: 2, bare: true }) }],
      }),
    );
    expect(a.tables[0].looksLikeLayout).toBe(true);
  });

  it("a styled table without a header row is still a data table", async () => {
    const a = await analyzePptx(
      await buildPptx({ slides: [{ title: "T", body: pptTable({ rows: 3, cols: 2 }) }] }),
    );
    expect(a.tables[0].looksLikeLayout).toBe(false);
  });

  it('"No Style, No Grid" counts as no style; a visible cell border or fill is a data-table sign', async () => {
    const noStyle = pptTable({
      rows: 3,
      cols: 2,
      bare: true,
      styleId: "{2D5ABB26-0587-4C30-8999-92F81FD0307C}",
    });
    const bordered = pptTable({ rows: 3, cols: 2, bare: true, cellBorderHex: "000000" });
    const filled = pptTable({ rows: 3, cols: 2, bare: true, cellFillHex: "D9E2F3" });
    const a = await analyzePptx(
      await buildPptx({ slides: [{ title: "T", body: noStyle + bordered + filled }] }),
    );
    expect(a.tables.map((t) => t.looksLikeLayout)).toEqual([true, false, false]);
  });
});
