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

Three more Word, PowerPoint and Excel packages are refused: one whose main part is not the
usual one, one with an entry name that contains `..`, and a Word file that pulls in text
from another file stored inside it (`altChunk`), which the checker does not read.

## What is decided from the tag tree

Headings are counted only when the tag tree leads to them, like tables, lists and figures.
What a described figure contains is walked from the figure down (`/K`), because `/P` is
only an element's own claim about its parent.

A list of children kept as its own object (`/K 30 0 R`) is read like one written in place
(`inlineIndirectKids`). That form is legal; the encoding gate now carries it.

## Memory

qpdf may now use 1 GB of address space, not 2 (`ANALYSIS.QPDF_MAX_ADDRESS_SPACE_MB`). A
28 KB file had taken 1.7 GB. Of 86 real PDFs up to 8.8 MB, the most any needed was 20 MB,
and a file built to reach the 50 MB output limit needed 295 MB. Measured on macOS, which
cannot enforce the limit; the server can.

## Where it is tested

Traps 376–385, and `partlyReadFiles.test.ts` for the edges.

**Not covered:** a package that holds two entries with the same name. The checker reads the
last one. No Office program writes such a file.
