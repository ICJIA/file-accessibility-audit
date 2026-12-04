/**
 * Text marked as decoration (2026-12-04, the accuracy review).
 *
 * An /Artifact run tells a screen reader to skip what is inside it. The text
 * census left artifact text out of every count, so a document whose whole
 * body sat inside one read "all the text is tagged" and scored 100. These
 * pin the count, the line at which the rule applies, and the ceiling.
 * The end-to-end forms are traps synthetic-262 and synthetic-263.
 */
import { describe, it, expect } from "vitest";
import { censusTextItems } from "../services/pdfjsService.js";
import {
  ARTIFACT_TEXT_MAJORITY,
  ARTIFACT_TEXT_MIN_CHARS,
  textMarkedAsArtifact,
  unreachableTextCeiling,
} from "@file-audit/analyzer/scoring/common";

const begin = (tag: string, id?: string) => ({ type: "beginMarkedContentProps", tag, id });
const end = () => ({ type: "endMarkedContent" });
const str = (s: string) => ({ str: s });

describe("censusTextItems — text inside /Artifact runs", () => {
  it("counts visible artifact characters, and leaves them out of tagged and untagged", () => {
    const c = censusTextItems([
      begin("P", "p1_mc0"),
      str("Tagged"),
      end(),
      begin("Artifact"),
      str("Page 3 of 9"),
      end(),
      str("Loose"),
    ]);
    expect(c.taggedVisibleChars).toBe(6);
    expect(c.untaggedVisibleChars).toBe(5);
    expect(c.artifactVisibleChars).toBe(8); // "Page3of9" — spaces paint nothing
  });

  it("counts text in a tagged run nested inside an artifact as artifact", () => {
    const c = censusTextItems([
      begin("Artifact"),
      begin("Span", "p1_mc4"),
      str("hidden"),
      end(),
      end(),
    ]);
    expect(c.artifactVisibleChars).toBe(6);
    expect(c.taggedVisibleChars).toBe(0);
  });
});

describe("textMarkedAsArtifact — when most of the text is decoration", () => {
  const tagged = { hasStructTree: true };

  it("applies when more than half the visible text is artifact", () => {
    const hit = textMarkedAsArtifact(tagged, {
      artifactVisibleChars: 800,
      taggedVisibleChars: 200,
      untaggedVisibleChars: 0,
    });
    expect(hit).toEqual({ artifactChars: 800, totalChars: 1000, share: 0.8 });
  });

  it("does not apply to page furniture: the largest share in the real test set is 19%", () => {
    expect(
      textMarkedAsArtifact(tagged, {
        artifactVisibleChars: 71434,
        taggedVisibleChars: 309858,
        untaggedVisibleChars: 0,
      }),
    ).toBeNull();
  });

  it("does not apply at exactly half, nor to a handful of characters", () => {
    expect(ARTIFACT_TEXT_MAJORITY).toBe(0.5);
    expect(
      textMarkedAsArtifact(tagged, { artifactVisibleChars: 500, taggedVisibleChars: 500 }),
    ).toBeNull();
    expect(
      textMarkedAsArtifact(tagged, {
        artifactVisibleChars: ARTIFACT_TEXT_MIN_CHARS - 1,
        taggedVisibleChars: 0,
      }),
    ).toBeNull();
  });

  it("does not apply to an untagged document, or to a stored payload without the count", () => {
    expect(
      textMarkedAsArtifact({ hasStructTree: false }, { artifactVisibleChars: 5000 }),
    ).toBeNull();
    expect(textMarkedAsArtifact(tagged, { taggedVisibleChars: 10 })).toBeNull();
  });
});

describe("unreachableTextCeiling — the more text is out of reach, the lower the ceiling", () => {
  it("is 50 at a tenth, 40 at half, Critical past half, and 0 when none can be reached", () => {
    expect(unreachableTextCeiling(0.05)).toBe(50);
    expect(unreachableTextCeiling(0.1)).toBe(50);
    expect(unreachableTextCeiling(0.2)).toBe(48);
    expect(unreachableTextCeiling(0.3)).toBe(45);
    expect(unreachableTextCeiling(0.5)).toBe(40);
    expect(unreachableTextCeiling(0.51)).toBe(39);
    expect(unreachableTextCeiling(0.75)).toBe(20);
    expect(unreachableTextCeiling(0.9)).toBe(8);
    expect(unreachableTextCeiling(1)).toBe(0);
  });

  it("never rises as the share grows, and stays inside 0–50", () => {
    let last = 50;
    for (let s = 0; s <= 1.2; s += 0.01) {
      const c = unreachableTextCeiling(s);
      expect(c).toBeLessThanOrEqual(last);
      expect(c).toBeGreaterThanOrEqual(0);
      last = c;
    }
  });
});
