/**
 * Descriptions, labels and titles that say nothing (2026-12-04, the accuracy
 * review). Each list was extended with EXACT matches only — the whole text,
 * and nothing else — and every pattern below is paired with real text that
 * uses the same words and must not be caught. The end-to-end forms are traps
 * synthetic-299 to synthetic-304.
 */
import { describe, it, expect } from "vitest";
import { isPlaceholderAltText, isPlaceholderFieldLabel } from "@file-audit/analyzer/placeholderAlt";
import { classifyTitleShape } from "@file-audit/analyzer/titleShape";

describe("isPlaceholderAltText — additions of 2026-12-04", () => {
  it.each([
    ".",
    "...",
    "-",
    "x",
    "X",
    "TODO",
    "todo:",
    "[alt]",
    "alt text",
    "Alt-text",
    "Alternative text",
    "Insert alt text here",
    "Add a description",
    "description",
    "Image description",
    "null",
    "undefined",
    "DSC00123",
    "IMG_1234",
    "PXL_20240501_101422",
    "Screenshot",
    "Screenshot 2024-05-01 at 10.14.22",
    "Screen Shot 2024-05-01 at 10.14.22 AM",
    "Screenshot (12)",
    "A picture containing text Description automatically generated",
    "A picture containing icon\n\nDescription automatically generated",
    "A bed in a room\n\nDescription automatically generated with low confidence",
    "Chart, bar chart Description automatically generated with medium confidence",
    "Calendar\n\nAI-generated content may be incorrect.",
  ])("%j is a placeholder", (text) => {
    expect(isPlaceholderAltText(text)).toBe(true);
  });

  it.each([
    // One real word is a description, however short (all four are in the
    // real test set, on the icons of a fact sheet).
    "Man",
    "Bank",
    "Money",
    "Users",
    // The same words, in a description.
    "Logo of the Allotment Society",
    "Chart of crates packed by orchard",
    "X marks the old well on the plan",
    "Screenshot of the booking page",
    "A to-do list pinned to the shed door",
    "Description of plot 12 on the notice board",
    "Alt Text Workshop poster",
    "Test bed 3 after the first frost",
    "None of the beds were dug",
    "IMG is the code printed on each seed tray",
    "Automatically generated summary of the minutes",
    // A symbol can be a figure's real replacement text.
    "✓",
    "→",
    "+",
    // Single nouns that name a kind of image were deliberately left alone:
    // "Logo" and "Chart" have been pinned as standing since 2026-10-06.
    "Logo",
    "Chart",
    "Map",
    "Icon",
    "Diagram",
  ])("%j is not", (text) => {
    expect(isPlaceholderAltText(text)).toBe(false);
  });
});

describe("isPlaceholderFieldLabel — a tooltip that labels nothing", () => {
  it.each([
    "Text1",
    "Text Field 12",
    "text",
    "field",
    "Check Box3",
    "Radio Button 2",
    "Button",
    "Dropdown1",
    "Signature1",
    "untitled",
    "undefined",
    "null",
    "x",
    "...",
    "TODO",
  ])("%j is a placeholder", (text) => {
    expect(isPlaceholderFieldLabel(text)).toBe(true);
  });

  it.each([
    "First name",
    "Text of your message",
    "Field or plot number",
    "Signature",
    "Date",
    "Button to send the form",
    "Check box: I agree to the rules",
    "Phone",
  ])("%j is a label", (text) => {
    expect(isPlaceholderFieldLabel(text)).toBe(false);
  });

  it("blank is not a placeholder here — a blank tooltip is simply no tooltip", () => {
    expect(isPlaceholderFieldLabel("   ")).toBe(false);
    expect(isPlaceholderFieldLabel(undefined)).toBe(false);
  });
});

describe("classifyTitleShape — placeholder titles added 2026-12-04", () => {
  it.each([
    "Title",
    "title",
    "Doc1",
    "doc",
    "Normal",
    "Template",
    "test",
    "asdf",
    "1",
    ".",
    "(2)",
    "Layout 1",
    "(anonymous)",
    "New Microsoft Word Document",
    "New Microsoft PowerPoint Presentation (2)",
    "document (1)",
    "Copy of Document",
    "Microsoft Word - Document1",
  ])("%j identifies nothing", (title) => {
    expect(classifyTitleShape(title)).toBe("tool-generated");
  });

  it.each([
    // One ordinary word can be a short title: a person's call, not a machine's.
    "Report",
    "Memo",
    "Draft",
    "Agenda",
    "Introduction",
    // The same words, in a title.
    "Title IX Annual Report",
    "Test Results for Well 4",
    "Template for Grant Applications",
    "Copy of Reentry Quarterly Newsletter",
    "Normal Operating Hours",
    "2024-2025 Budget",
    "2024-2025",
    "2024",
    "State of Illinois",
  ])("%j is left to a person", (title) => {
    expect(classifyTitleShape(title)).toBe("descriptive");
  });
});

/**
 * These tests read text the document's author wrote — alt text, a tooltip, a
 * title — which can be very long and written to be slow. The first versions
 * of the 2026-12-04 additions stripped trailing brackets with `[…]+$` and
 * tested a title with a quantified class on each side of its digits: both
 * quadratic (found by an automated review of the commits before release).
 * No placeholder is longer than 200 characters, so the new tests are applied
 * only to text that short, and the stripping is two index walks.
 */
describe("hostile length: every placeholder test is judged in linear time", () => {
  const N = 100_000;
  const FILLER = ["   ", "[]", "((", "..", "  .", "\"'", "] [", "- ", "1 "];
  const adversarial = FILLER.flatMap((f) => {
    const run = f.repeat(Math.ceil(N / f.length)).slice(0, N);
    return [
      `${run}x`,
      `x${run}`,
      `x${run}x`,
      `document${run}x`,
      `image${run}x`,
      `Screenshot${run}x`,
    ];
  });
  const timed = (fn: () => unknown): number => {
    const t0 = performance.now();
    fn();
    return performance.now() - t0;
  };

  it("has adversarial inputs of 100,000 characters and more", () => {
    expect(adversarial.length).toBe(54);
    expect(adversarial.every((s) => s.length > N)).toBe(true);
  });

  it("alt text: each in under 50 ms, and none but a bare x is a placeholder", () => {
    for (const s of adversarial) {
      let answer: boolean | undefined;
      const ms = timed(() => (answer = isPlaceholderAltText(s)));
      expect(ms, `${s.slice(0, 12)}… took ${ms.toFixed(1)} ms`).toBeLessThan(50);
      // ("x" followed by 100,000 spaces IS the placeholder "x": the text is
      // trimmed first, as it always was.)
      expect(answer).toBe(s.trim() === "x");
    }
  });

  it("form tooltips: each in under 50 ms, and none but a bare x is a placeholder", () => {
    for (const s of adversarial) {
      let answer: boolean | undefined;
      const ms = timed(() => (answer = isPlaceholderFieldLabel(s)));
      expect(ms, `${s.slice(0, 12)}… took ${ms.toFixed(1)} ms`).toBeLessThan(50);
      // ("x" followed by 100,000 spaces IS the placeholder "x": the text is
      // trimmed first, as it always was.)
      expect(answer).toBe(s.trim() === "x");
    }
  });

  it("titles: each in under 50 ms, none called a placeholder", () => {
    for (const s of adversarial) {
      let answer: string | undefined;
      const ms = timed(() => (answer = classifyTitleShape(s)));
      expect(ms, `${s.slice(0, 12)}… took ${ms.toFixed(1)} ms`).toBeLessThan(50);
      expect(answer).not.toBe("tool-generated");
    }
  });

  it("the cap is 200 characters: a wrapped placeholder up to it is still caught", () => {
    expect(isPlaceholderAltText(`${"[".repeat(98)}TODO${"]".repeat(98)}`)).toBe(true); // 200
    expect(isPlaceholderAltText(`${"[".repeat(99)}TODO${"]".repeat(99)}`)).toBe(false); // 202
    expect(isPlaceholderFieldLabel(`${"(".repeat(95)}undefined${")".repeat(96)}`)).toBe(true); // 200
    expect(classifyTitleShape(".".repeat(200))).toBe("tool-generated");
    expect(classifyTitleShape(".".repeat(201))).toBe("descriptive");
  });
});
