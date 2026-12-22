# Mixed PDF tables, typed lists, and colors set by a Word style

**Released:** v1.200.0, 2026-12-21. Three gaps found by the whole-app review of
the same day. The owner approved all three after seeing which control documents
would change grade.

| Gap | Before | After |
| --- | --- | --- |
| PDF: 1 table with headers, 9 without | 80, 89/B | 50, 79/C |
| PDF: 9 tables with headers, 1 without | 80, 89/B | 94, 89/B |
| Word: list typed with a bullet or number and a tab | not found, 100/A | 45, 79/C |
| Word, PowerPoint: list typed with ●, ■, –, ✓, ➢ and similar | not found, 100/A | 45, 79/C |
| Word: `#C8C8C8` text whose color is set by its style | not assessed, 100/A | 0, 69/D |

## PDF tables: each table counts

The 40 header-presence points were halved as soon as one table had headers, and
the association points were judged only on the tables that had them. The points
that depend on header cells are now multiplied by the share of data tables that
have them. It is the average Word and PowerPoint already used. All tables, or
none, score as before (100 and 45). The result is rounded down, so 199 of 200 is
99 and never 100.

## Typed lists

- **Tabs.** `textOf` reads `w:t` only, so `•<tab>Gloves` arrived as `•Gloves`.
  `textWithTabs` keeps the tab, and ignores tab stops in `w:pPr`.
- **Numbers.** The XML parser turned a text node of only `1.` into the number 1.
  `parseTagValue: false` keeps every text node as text, in all three formats. No
  control document's score moved for this alone.
- **More marks.** See `MANUAL_BULLET_RE`. Left out on purpose: `a.` and `(1)`,
  which open ordinary clauses, and `□`, which on a form is a box to tick.
- **Not lists.** A line in one of Word's own contents styles (`toc 1` to
  `toc 9`, `table of figures`). As before, a mark counts only with another list
  item near it.

## The color a Word style sets

The order is Word's: the text, its character style, its paragraph style, the
document defaults, each style through what it is based on. Never guessed at:
automatic color, hidden text, a style chain that loops, and text in a styled
table whose color would come from the default style, because the table style may
set another. The size and weight a character style sets now count toward the
large-text minimum too.

**What to expect.** Word 2007–2010's default Heading 2 is `#4F81BD` at 13 pt
bold: 4.03:1, where 4.5:1 is needed. Old documents that use it will now fail
1.4.3. That is a real failure, and one change to the style fixes it.

## Evidence

- Traps 326–334, with twins and a look-alike (326/327, 333/334, 330) that must score higher or pass.
- `scoringGaps20261221.test.ts`, and a new encoding in `pnpm office-encoding-invariance`:
  the same colors set by character styles must give the identical verdict.
- Ledger: one grade moved in 445 documents. *Juvenile Justice System and Risk
  Factor Data 2007 Annual Report* has headers on 2 of 26 tables: 62/D to 59/F.
  Two Word files gained a contrast score of 100 with no change of grade.
- The control set holds only seven real Word files, so it says little about how
  often the two Word changes will lower a grade in daily use.
