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
