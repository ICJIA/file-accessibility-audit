# A grade from part of a file

**Prepared for:** the release after v1.209.6, 2027-01-01. Found by a whole-app review; the
owner approved the fixes.

Every case here made a file look **better** than it is. All were built by hand for the
review. None of the 495 documents in the score ledger has one, and none changed grade.

| Document | Before | After |
| --- | --- | --- |
| PDF that only one of the two readers can open | 100/A | refused: "Part of this PDF could not be read, so it was not graded." |
| Word header or note, Excel drawing or table, that is missing or cut short | 100/A | refused, naming the part or the sheet |
| The same part, named with other letter case or with escaped letters | 100/A | read, and graded 69/D |
| PDF with leftover heading tags that nothing in the tag tree points to | 100/A | 69/D, naming 1.3.1 |
| PDF with undescribed pictures that name a described one as their parent | 100/A | 69/D, naming 1.1.1 |
| PDF with a leftover main record (catalog) that has other settings | its settings were used | only the record the trailer names is read |
| Word text in two versions, the first for an extension Word does not know | first one judged | the one Word shows is judged |

## Why refuse instead of warn

A failed reader used to take its checks out of the average, and the checks that were left
decided the grade. The report said "incomplete", but the grade beside it was an A, and
`/api/audit-url` returns only the score and the grade. An empty document is already
refused for the same reason (v1.192.0). The API answers 422 `FILE_UNREADABLE` and says how
to fix the file.

Also refused: a package whose main part is not the usual one; one that stores two parts
under one name, one part under two names, or a part under a name with `..` in it; a Word or Excel file whose styles
cannot be read, because text colors come from them, or a workbook whose text cannot; they
are found by the file's own list of parts, whatever they are called; and a Word file that shows text from
another file (`altChunk`, `subDoc`), which the checker does not read.

Not refused: a broken part that nobody sees, such as a first-page header that is switched
off, the list of parts of a hidden sheet or slide, or a table that no sheet places.

## What is decided from the tag tree

Headings are counted only when the tag tree leads to them, like tables, lists and figures.
A picture is covered by a described one only when the tree has no other way to it. Neither
`/P` nor `/K` alone decides that: `/P` is an element's own claim about its parent, and a
figure's `/K` can name pictures that also stand elsewhere.

A list of children kept as its own object (`/K 30 0 R`) is read like one written in place
(`inlineIndirectKids`). That form is legal; the encoding gate now carries it.

## Memory

qpdf may now use 1 GB of address space, not 2 (`ANALYSIS.QPDF_MAX_ADDRESS_SPACE_MB`). A
28 KB file had taken 1.7 GB. Of 86 real PDFs up to 8.8 MB, the most any needed was 20 MB,
and a file built to reach the 50 MB output limit needed 295 MB. Measured on macOS, which
cannot enforce the limit; the server can.

## Where it is tested

Traps 376–385, and `partlyReadFiles.test.ts` for the edges.

## The red/blue review of these changes

Run before release, by hand-built files against the code before and after. It found five
regressions in the first version, all fixed: headers stored outside `word/` were refused; a
described figure could claim pictures that were not in it; tag lists kept as their own object
lost their headings; a few harmless leftovers caused a refusal; and a 2 KB file could hold
the checker until its time limit (a slow pattern, and one part read again for every spelling
of its name).

## One sheet or slide among several (v1.210.1)

From 2026-11-12 a workbook or deck was refused only when none of its sheets or slides could
be read. With one of several unread it was marked "incomplete" and graded on the rest, which
could still be 100/A. It is now refused too (owner's decision, 2027-01-01), and the message
names the sheets or numbers the slides. A slide that the deck lists and nothing names counts
as unread. A hidden sheet or slide that cannot be read does not refuse the file, and neither
does a leftover slide the deck no longer lists. No document in the test set has one.

## Not covered

- A heading tag with nothing in it counts as a heading, and a picture tag written inside
  another tag instead of as its own object is not seen.
- An invented extension that uses Microsoft's own address is taken for a real one.
