# Pictures of pages, and tables typed with tabs

**Prepared for:** v1.202.0, 2026-12-22. Two gaps found by a review the same day,
both false passes. The owner approved both after an impact check.

| Document | Before | After |
| --- | --- | --- |
| Word: scanned pages under one typed line | 100/A, "always available to assistive technology" | 69/D |
| PowerPoint: most slides are pictures of slides | 100/A | 69/D |
| Word: a table typed with tabs or spaces | 100/A, nothing said | 100/A, with a note |

## Pictures of pages (scored)

PDF has had this rule since v1.192.0. Word and PowerPoint made an exception only
for a file with no text at all, so one typed line undid it. The detectors are in
`packages/analyzer/src/pagePictures.ts`. When one fires, Text Extractability is 0
and WCAG 1.1.1 is named as a likely failure. A description on the picture changes
nothing, as in PDF.

**Word.** Page-sized pictures are more than half of the pictures in the body, with
100 characters of text or fewer for each (PDF's number; spaces are not counted).

- Page-sized means at least 70% as wide **and** 70% as tall as the paper. PDF asks
  for 90% of the page, which a scan inside Word's margins never reaches: a page
  shrunk to fit 1.25-inch margins, Word's old default, is 71% each way.
- Each picture is measured against the page of its own section. A picture turned
  on its side is measured as the reader sees it.

**PowerPoint.** More than half of the slides shown are one picture that covers 80%
of the slide, is not marked decorative, and has no title and nothing typed on it.

- The impact check used PDF's 100 characters here too. The first version built that
  way accused trap 243, a short line on a panel over a photograph, which is ordinary
  slide design. So any typed words now rule a slide out; footers, dates and slide
  numbers do not count as typed words.

**Not covered:** a slide whose picture is its *background*, a scan cut into strips, a
legal-size scan shrunk onto letter paper, and a scan inside a longer document that
has real text. Those still pass, and only a person checking by hand finds them.

## Tables typed with tabs or spaces (Word, never scored)

Three or more lines in a row with the same three or more columns
(`packages/analyzer/src/typedTables.ts`). The report asks the reader to look.

It is not scored because the shape is not proof. In the impact check, every real
match that was not a typed list was a form lined up with tabs. Left out: typed and
real lists, headings, contents lists, leader dots, lines to write on, lines of labels
ending in a colon, and two-column blocks (lists and memo headers).

## Evidence

- **No grade moved** in the 466 documents already in the ledger.
- 324 different Word files and 13 decks from past agency audits (5 of the Word files
  do not open): none is called pictures of pages, and one form gets the note.
- Traps 347–354: three defects, each beside documents that look like it and must pass.
- `pagePicturesAndTypedTables.test.ts` for the edges.
