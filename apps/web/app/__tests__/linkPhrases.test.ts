import { describe, it, expect } from "vitest";
import { ANNOUNCEMENTS } from "../../../../audit.config";
import { linkPhrases } from "../utils/linkPhrases";

describe("linkPhrases", () => {
  it("links the first appearance only, and loses no text", () => {
    const text = "The sample report is new. Open the sample report.";
    const parts = linkPhrases(text, [{ phrase: "sample report", to: "/sample-report" }]);
    expect(parts.filter((p) => p.to)).toEqual([{ text: "sample report", to: "/sample-report" }]);
    expect(parts[0]).toEqual({ text: "The " });
    expect(parts.map((p) => p.text).join("")).toBe(text);
  });

  it("leaves a text without the phrase, or without links, as it is", () => {
    expect(linkPhrases("Nothing here", [{ phrase: "sample", to: "/x" }])).toEqual([
      { text: "Nothing here" },
    ]);
    expect(linkPhrases("Nothing here")).toEqual([{ text: "Nothing here" }]);
  });

  it("every phrase an announcement links is in its banner text and its full text", () => {
    for (const a of ANNOUNCEMENTS as ReadonlyArray<Record<string, any>>) {
      for (const { phrase, to } of a.textLinks ?? []) {
        expect(a.text, a.id).toContain(phrase);
        if (a.summary) expect(a.summary, a.id).toContain(phrase);
        expect(to, a.id).toMatch(/^\//);
      }
    }
  });
});
