# Hidden content, bold list items and large print

**Released:** v1.201.0, 2026-12-21. Two gaps found by the whole-app review of
the same day, both marking good documents down. The owner approved both.

| Document | Before | After |
| --- | --- | --- |
| Word, PowerPoint, Excel: a hidden picture with no description | 69/D | 100/A |
| Word: hidden pale text | 69/D | 100/A |
| Word, PowerPoint: a hidden table with no header row | 79/C | 100/A |
| Word: a real list with bold 14 pt items | 79/C | 100/A |
| Word: an 18 pt notice with bold 18 pt sentences | 79/C | 100/A |

## Hidden content is left out

It is taken out of the file's content once, before anything reads it, so every
check agrees. The report says that it was left out.

- **Word** (`dropHiddenContent`): text formatted as Hidden, on the text or
  through its styles; drawings switched off in the Selection Pane; old-style
  pictures with `visibility:hidden`; and the links, fields, paragraphs and
  tables that held nothing else.
- **PowerPoint and Excel** (`dropHiddenObjects`): any object switched off in the
  Selection Pane, and everything in a hidden group.
- **If everything in a Word document is hidden, nothing is left out.** It is
  checked as it is, the rule a deck of hidden slides already has. Hiding a whole
  document is not a way to pass.
- **A hidden slide title still counts as the slide's title.** That is unchanged:
  Microsoft advises giving a slide a title even when it is not visible.
- Not covered: PDF layers that are switched off.

## What is not a heading in Word

- **An item among items.** A paragraph in a list is not a heading when another
  item of the *same* list is directly above or below it. Numbering alone excuses
  nothing: "1. Eligibility", bold, over its own text is still a typed heading,
  and so are "1. Scope" and "1.1 Who may apply" one above the other.
- **Text no larger than the rest.** A line must be larger than the document's
  ordinary text, which is the size more than half of the text reaches without
  being bold. When there is no such size (a page of titles), the older rule of
  14 pt and bold stands alone.

**The cost.** In a document set in 14 pt or larger, titles that are bold but the
same size as the text are no longer reported. The same was already true of bold
12 pt titles in a 12 pt letter.

## Evidence

- Traps 335–344: five good documents, each beside a near-identical one that must
  still fail.
- `hiddenContentAndLookalikes.test.ts` for the edges.
- No score moved in the 454 documents already in the ledger.
