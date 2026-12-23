# Three scoring gaps: marked languages, colored words in Excel, missing PDF tags

**Prepared for:** v1.204.0, 2026-12-23. Found by an assessment of the whole tool the
same day; the owner approved fixing these three.

| Document | Before | After |
| --- | --- | --- |
| Word or PowerPoint: a Polish passage correctly marked as Polish | 89/B, "reads as Portuguese" | 100/A |
| Excel: unreadable words inside a cell of readable text | 100/A | 79/C, naming the cell |
| PDF: most of the tags deleted, or an empty tag list | 100/A | 69/D |

## Text marked with its own language (a false failure)

The language check counts common words and can recognize seven languages. Polish is not
one of them, and several short Polish words are spelled like Portuguese ones. Text a file
marks with another language is now left out of the count (`LanguageSampler` in
`packages/analyzer/src/ooxml.ts`): a screen reader changes voice there, so its words say
nothing about the document's own language.

Text marked with the **document's** language is still counted. Word puts that mark on
ordinary text, and it is what a wrong setting looks like.

**Not covered:** a language set by a style rather than on the text, and text in an
unmarked language the check does not know, which can still be called Portuguese.

## Words colored inside a cell (a false pass)

Excel stores the color of part of a cell's text with the text, not with the cell's style,
and only the style was read. Each color is now checked against the fill of the cell it is
in (`xlsxService.ts`). Where the fill cannot be read (a gradient, a pattern, a styled
table, a background picture) nothing is claimed.

## Text no tag leads to (a false pass)

Tagging a PDF has two halves: a numbered mark around the words, and a tag that names the
number. The count of tagged text looked at the marks alone. It now looks the numbers up in
the tag tree (`textOutsideTagTree` in `packages/analyzer/src/scoring/common.ts`).

It fails from 20% of the text and 200 characters. In 689 tagged PDFs from past agency
audits, the highest shares are 13% and 9%, so none of them is named by this rule.
Text under the line is not reported, so a document can still lose a page's worth of tags
in a long report without a word about it. If the tree cannot be followed to its end, or a
page cannot be told, nothing is claimed.

**An empty tag list** is the extreme case, and it is graded as an untagged document. Tags
left over in the file used to earn credit for headings and reading order although nothing
led to them, and re-saving the file, which throws them away, changed the grade
(`rootIsEmpty` in `packages/analyzer/src/qpdfService.ts`).

## Evidence

- **No grade moved** in the 474 documents already in the ledger.
- 729 different Office files from past audits and the test set, before and after: two
  changed. A real announcement in Polish went from 69/D to 79/C (its other problems
  remain). A real questionnaire with red words on pale green, 3.37:1, lost points for
  contrast; its grade stayed 79/C.
- 689 tagged PDFs, before and after: one changed, a report whose tag list is empty. It was
  already 55/F and is now 35/F.
- Traps 355–364, and `threeScoringGaps.test.ts` for the edges.
