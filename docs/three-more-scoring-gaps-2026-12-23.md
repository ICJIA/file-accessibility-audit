# Three more scoring gaps: other alphabets, hidden pages, Excel colors set by a rule

**Prepared for:** v1.207.0, 2026-12-23. The second half of the list from the same day's
assessment ([the first half](three-scoring-gaps-2026-12-23.md) shipped in v1.204.0); the
owner approved these three.

| Document | Before | After |
| --- | --- | --- |
| PDF, Word or PowerPoint: Chinese or Russian text declared as English | 100/A | 89/B, naming 3.1.1 |
| PDF: one whole page of a readable report marked as decoration | 100/A | 79/C, naming the page |
| Excel: white headings on a dark fill that a conditional formatting rule supplies | 79/C | 100/A, "could not be checked" |

## Text in another alphabet (a false pass)

The language check counts common words of seven languages, all written in the Latin
alphabet, so it had nothing to say about any other. `ScriptCensus`
(`packages/analyzer/src/scriptPlausibility.ts`) counts the letters of the whole document.
It recognizes Cyrillic, Chinese, Japanese, Korean, Arabic and Devanagari, and names the
alphabet, not the language, where several languages share one.

It says nothing unless all of these hold:

- the declared language is one written only in the Latin alphabet (twelve are listed);
- there are at least 200 letters (100 for Chinese, Japanese and Korean), and three of them
  for every other letter, so a bilingual notice is left alone;
- the text looks real. A font with a broken letter map turns any text into rare characters
  at random; real text is full of common ones;
- no language written that way is declared anywhere in the file. Word keeps the language of
  East Asian text in `w:eastAsia` and of right-to-left text in `w:bidi`; Word's PDF export
  writes a passage's language inside the page, which neither the tags nor the document's
  properties show. For a PDF about to be accused, qpdf writes an unpacked copy and it is
  searched for every declared language (`readDeclaredLanguages`). If that fails, nothing
  is claimed.

**Not covered:** the reverse (English text declared as Russian), Greek, Hebrew, Thai and
other alphabets, and a short passage in another alphabet inside an English document.

## Whole pages marked as decoration (a false pass)

The older rule asks whether more than half of a **document** is marked as decoration.
`DecorationPages` (`packages/analyzer/src/pdfjsService.ts`) asks it page by page: at least
200 characters, at least 90% of the page's text. Text that is also decoration on another
page is not counted, because repeating is what headers and notices do. A page with a
described picture is left alone, because a chart's labels are rightly decoration when the
chart is described.

**Not covered:** a page with a readable title and one hidden paragraph under it, when the
hidden part is less than 90%. Several real pages are like that.

## Excel colors set by a rule (a false failure)

Which rules apply on screen depends on formulas, which this tool does not run. A cell whose
own colors fail is now left unchecked when a rule over it **could** make the text readable:
every text color and fill the rules can bring is tried, in every combination. Color scales
and data bars count as "could". A rule that cannot help is no excuse, and the cell still
fails. Icon sets change no color and are ignored.

**Not covered:** the other direction. A rule that makes readable text unreadable is not
reported, because the tool cannot know that it applies.

## Evidence

- 729 different Office files from past audits and the test set, before and after: **none
  changed**. Real notices in Chinese, Arabic and Hindi are among them, all three marked
  correctly in the places described above. Seven workbooks use conditional formatting.
- 689 tagged PDFs, before and after: **four changed**, all for whole pages marked as
  decoration. Every page named was rendered and looked at: body text or a data table each
  time. Two dropped by three points (59 to 56, 57 to 54, both already F) and two kept their
  scores (89/B and 69/D).
- No real PDF in the set is mostly in another alphabet. Twelve were made with Chrome, which
  writes tagged PDFs with real fonts: a notice in each of the six alphabets declared as
  English, and the same notice marked with its own language. The first six are named, the
  other six pass.
- The search for declared languages finds the Spanish and French marks inside two real
  agency PDFs.
- 100,000 cells under 999 rules, a workbook built to be slow, take about a second.
- Traps 365–375, and `threeMoreScoringGaps.test.ts` for the edges.
