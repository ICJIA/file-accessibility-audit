/**
 * Three places where the report told people the wrong thing about their own
 * document (site review 2026-12-23):
 *   - a bad title ("Microsoft Word - Clinton.doc") was called a missing one;
 *   - a required step said it could be skipped, though it also listed pictures
 *     that need a description;
 *   - the printed plan put one fix behind pages of things already done.
 */
import { describe, expect, it } from "vitest";
import { buildActionPlan } from "../utils/actionPlan";
import { buildPrintablePlan } from "../utils/printablePlan";
import type { EvaluatedPractice } from "../utils/bestPractices";

const WEAK =
  "The title is a filename or tool-generated string rather than a descriptive title — screen readers announce it as the document name, so partial credit only.";

function titleStep(findings: string[], fileType = "pdf") {
  return buildActionPlan(
    [{ id: "title_language", label: "Title & Language", severity: "Moderate", findings }],
    fileType,
  )[0]!;
}

describe("the title step says what is wrong with THIS title", () => {
  it("quotes a title a program filled in, and says to replace it", () => {
    const step = titleStep([
      'Document title: "Microsoft Word - Clinton.doc"',
      WEAK,
      "Language declared: en-US",
    ]);
    expect(step.title).toBe("Replace the document's title");
    expect(step.why).toContain("\u201cMicrosoft Word - Clinton.doc\u201d");
    expect(step.why).not.toMatch(/Without a title/);
  });

  it.each([
    ["docx", "Document"],
    ["pptx", "Presentation"],
    ["xlsx", "Workbook"],
  ])("does so for %s", (fileType, word) => {
    const step = titleStep([`${word} title: "Document1"`, WEAK], fileType);
    expect(step.title).toMatch(/^Replace the document's title/);
    expect(step.why).toContain("\u201cDocument1\u201d");
  });

  it("keeps the language half when the language is missing too", () => {
    const step = titleStep(['Document title: "Document1"', WEAK, "No language declaration found"]);
    expect(step.title).toBe("Replace the document's title and set its language");
  });

  it("still says to give it a title when there is none", () => {
    const step = titleStep(["No document title found in metadata", "Language declared: en-US"]);
    expect(step.title).toBe("Give the document a title");
  });

  it("shortens a very long title", () => {
    const step = titleStep([`Document title: "${"x".repeat(400)}"`, WEAK]);
    expect(step.why.length).toBeLessThan(420);
  });
});

describe("the lettering step", () => {
  const step = buildActionPlan(
    [
      {
        id: "alt_text",
        label: "Alt Text",
        severity: "Critical",
        findings: ["--- Some Lettering May Not Be Real Text ---"],
      },
    ],
    "pdf",
  )[0]!;

  it("does not say a required step can be skipped", () => {
    expect(step.why).not.toMatch(/skip this step/i);
    expect(step.why).toMatch(/pictures? .*still need/i);
  });

  it("is in American spelling", () => {
    expect(JSON.stringify(step)).not.toMatch(/organisation|colour/);
  });
});

describe("the printed plan starts with the work", () => {
  const practice = (label: string, status: EvaluatedPractice["status"]) =>
    ({
      practice: {
        id: label,
        label,
        description: "d",
        why: "w",
        formats: ["pdf"],
        links: [],
      },
      status,
      evidence: [],
    }) as unknown as EvaluatedPractice;

  const html = buildPrintablePlan({
    filename: "agenda.pdf",
    steps: buildActionPlan(
      [
        {
          id: "title_language",
          label: "Title & Language",
          severity: "Moderate",
          findings: ["No document title found in metadata", "Language declared: en-US"],
        },
      ],
      "pdf",
    ),
    bestPractices: [
      practice("Worth-doing row", "not-met"),
      practice("Finished row", "met"),
      practice("Irrelevant row", "not-applicable"),
      practice("Unjudged row", "not-checked"),
    ],
  });

  it("prints only the best practices there is something to do about", () => {
    expect(html).toContain("Worth-doing row");
    expect(html).not.toContain("Finished row");
    expect(html).not.toContain("Irrelevant row");
    expect(html).toContain("1 more is already done");
  });

  it("puts the note about menu versions after the steps", () => {
    const note = html.indexOf("contact IDS at ICJIA");
    expect(note).toBeGreaterThan(html.indexOf("Give the document a title"));
  });
});
