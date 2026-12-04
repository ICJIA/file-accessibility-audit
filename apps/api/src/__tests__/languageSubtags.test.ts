/**
 * A declared language must be a language (2026-12-04, the accuracy review).
 * Two or three letters used to be enough, so "zz", "xx" and "und" earned
 * full credit. The end-to-end forms are traps synthetic-305 to synthetic-308.
 */
import { describe, it, expect } from "vitest";
import { isRealLanguageSubtag } from "@file-audit/analyzer/languageSubtags";
import { isPlausibleLanguageTag } from "@file-audit/analyzer/scoring/common";

describe("isRealLanguageSubtag", () => {
  it("accepts ISO 639-1 codes, in any case", () => {
    for (const code of ["en", "EN", "es", "fr", "pl", "ja", "ru", "zh", "ar", "uk", "tl", "yo"])
      expect(isRealLanguageSubtag(code), code).toBe(true);
  });

  it("accepts the six replaced codes software still writes", () => {
    for (const code of ["iw", "in", "ji", "jw", "mo", "sh"])
      expect(isRealLanguageSubtag(code), code).toBe(true);
  });

  it("rejects two letters that are no language", () => {
    for (const code of ["zz", "xx", "qq", "aq", "uu", "xy"])
      expect(isRealLanguageSubtag(code), code).toBe(false);
  });

  it("accepts three-letter codes, without a list of all 7,900", () => {
    for (const code of ["eng", "fra", "spa", "deu", "pol", "haw", "chr", "yue"])
      expect(isRealLanguageSubtag(code), code).toBe(true);
  });

  it("rejects the standard's own not-a-language codes and the private-use range", () => {
    for (const code of ["und", "zxx", "mis", "mul", "qaa", "qab", "qtz", "QAA"])
      expect(isRealLanguageSubtag(code), code).toBe(false);
    // Just outside the private-use range.
    expect(isRealLanguageSubtag("que")).toBe(true); // Quechua
    expect(isRealLanguageSubtag("qua")).toBe(true); // Quapaw
  });

  it("rejects anything that is not two or three letters", () => {
    for (const code of ["", "e", "engl", "e1", "x"]) expect(isRealLanguageSubtag(code)).toBe(false);
  });

  it("carries exactly the 184 ISO 639-1 codes plus the six replaced ones", () => {
    let n = 0;
    for (let a = 97; a < 123; a++)
      for (let b = 97; b < 123; b++) if (isRealLanguageSubtag(String.fromCharCode(a, b))) n++;
    expect(n).toBe(190);
  });
});

describe("isPlausibleLanguageTag — shape, then a real language", () => {
  it("accepts real tags with regions and scripts", () => {
    for (const tag of ["en", "en-US", "EN", "es-419", "zh-Hant-TW", "eng", "eng-US", " fr-CA "])
      expect(isPlausibleLanguageTag(tag), tag).toBe(true);
  });

  it("rejects what is not a tag, as before", () => {
    for (const tag of ["english", "en_US", "English (US)", "x-klingon", ""])
      expect(isPlausibleLanguageTag(tag), tag).toBe(false);
  });

  it("rejects well-shaped tags whose language does not exist", () => {
    for (const tag of ["zz", "zz-ZZ", "xx", "xx-XX", "und", "und-US", "mul", "zxx", "qaa-Latn"])
      expect(isPlausibleLanguageTag(tag), tag).toBe(false);
  });
});
