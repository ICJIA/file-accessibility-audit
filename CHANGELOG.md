# Changelog

All notable changes to this project will be documented in this file.

This project follows [Semantic Versioning](https://semver.org/). Tags and releases are published on [GitHub](https://github.com/ICJIA/file-accessibility-audit/releases).

## [1.210.1] - 2027-01-01

### Changed

- **One unreadable sheet or slide means no grade.** **A workbook or presentation with one unreadable sheet or slide among several is refused.** It was marked "incomplete" and graded on the rest, which could still be 100/A. It now gets 422 `FILE_UNREADABLE`, and the message names the sheets or numbers the slides. A damaged sheet or slide that is hidden does not refuse the file, and neither does a leftover slide the presentation no longer lists. A presentation in which no slide could be checked is refused. Details: `docs/partly-read-files-2027-01-01.md`.

### Notes

- Tests 6,815 across 386 files (API 3,841 · Web 2,770 · CLI 204).

## [1.210.0] - 2027-01-01

### Changed

- **No grade from part of a file.** **Files that can only be read in part.** A PDF that only one of the two readers can open, and a Word, PowerPoint or Excel file with a header, note, drawing, table, styles, settings, theme or list of parts that is missing or cut short, could get 100/A on what was left. Such a file is now refused (422 `FILE_UNREADABLE`) with the reason and how to repair it. Parts are found whatever the letter case or escaping of their name. **PDFs.** Headings count only when the tag tree leads to them; the language and title settings come only from the catalog the trailer names; a picture is covered by a described one only when it stands nowhere else; and a list of tags kept as its own object is read like one written in place. **Word.** Of a passage kept in two versions, the one Word shows is judged. **Memory.** qpdf may use 1 GB of address space, not 2. Ten new traps (376–385). No existing document changed grade: all 495 in the score ledger were graded again. Details: `docs/partly-read-files-2027-01-01.md`.

### Notes

- Tests 6,807 across 386 files (API 3,833 · Web 2,770 · CLI 204).

## [1.209.6] - 2027-01-01

### Fixed

- **Printed reports are readable, and three security fixes.** **Printed and downloaded reports.** The HTML download is now always made in the light theme. Before, it kept the theme of the reader's screen, dark by default, and printed pale grey or white on white. Printing from the browser keeps the grade block's color, lets long sections continue on the next page, and leaves out buttons and other controls that do nothing on paper: one three-fix Word report went from 17 pages to 12. **Security.** Requests for an audit job with a malformed address are now rate limited, a flood of refused requests can no longer fill the error log, and third-party packages were updated to clear 25 published advisories. **Keyboard and contrast.** Keyboard focus is kept when a chosen file is removed and when a check starts; the words for a file that could not be analyzed are dark enough to read in the light theme; phones show the server status in words; Windows high contrast mode shows which view is chosen. **Wording.** The verdict counts likely failures apart from confirmed ones, and the Word and PowerPoint text check says what it looks for. No score changes: 495 documents were graded again and none moved.

### Notes

- Tests 6,772 across 384 files (API 3,799 · Web 2,769 · CLI 204).

## [1.209.5] - 2026-12-28

### Changed

- **The report opens more clearly.** **The report.** The file's name, pages and fingerprint now stand on a line of their own at the top. Below it, the grade is a square block, and beside it are only the verdict, the counts and the button to the fixes. Downloading and sharing the report moved to one row directly below; before, that box stood between the verdict and the counts, which stretched the grade to more than twice its width and pushed the counts off the first screen. The section on what to check by hand has fewer boxes inside boxes. All the information is still there, on the live report, the shared report and the downloaded one. No score changes. Also updated: node-forge, a library only the local development server uses, to a version without a low-severity advisory (GHSA-4f24-j528-49r3).

### Notes

- Tests 6,761 across 382 files (API 3,796 · Web 2,761 · CLI 204).

## [1.209.4] - 2026-12-27

### Fixed

- **Decorative icons are skipped by screen readers.** **Every page and the report.** 25 small icons that stand beside words saying the same thing, such as the arrow on the Back button of the data retention page, were not marked as decorative, so some screen readers could announce an unnamed graphic. They are now marked, and a test fails if an icon is added with neither a name nor that mark. Nothing looks different, and no score changes.

### Notes

- Tests 6,761 across 382 files (API 3,796 · Web 2,761 · CLI 204).

## [1.209.3] - 2026-12-26

### Changed

- **Security audit cards have names, and the bug list has a plain background.** **Security page.** Each of the audit cards is now named by its version, so a screen reader's list of them can be told apart; before, none had a name. **Can I trust this?** The list of bugs found and fixed sat on a red-to-green fade, against which no checker can measure contrast. Its background is now one plain colour, with the red and green kept as its left and right edges. Both were found by an accessibility scan of this site. No score changes.

### Notes

- Tests 6,760 across 381 files (API 3,796 · Web 2,760 · CLI 204).

## [1.209.2] - 2026-12-24

### Fixed

- **The upload box no longer covers What's New.** **Home page.** After a wrong file was dropped, the upload box covered the top of the What's New box, by 34 to 50 pixels; with several files chosen, by about 300. The box was always as tall as its column, so anything shown above it pushed it down. It now takes the height that is left, and the page grows when there is none. What's New also sits 20 pixels lower. Measured in a browser at four widths. No score changes.

### Notes

- Tests 6,758 across 381 files (API 3,796 · Web 2,758 · CLI 204).

## [1.209.1] - 2026-12-24

### Changed

- **Copy a link beside the grade, and HTML is the preferred report.** **The box beside the grade.** "Copy link to this report" is now in the "Download your report" box, in both views; it used to sit below the severity counts and was missed. It still saves the report only when it is pressed, and it now shows the link it copied. HTML is named as the preferred format, comes first and is the filled button; every format still works. The grade letter is centred in its block, a little above the middle. **Isolation setup.** `scripts/setup-isolation.sh` no longer stops when another site's package repository on the same server cannot be refreshed (a changed label, an expired key); it says so and goes on. No score changes.

### Notes

- Tests 6,758 across 381 files (API 3,796 · Web 2,758 · CLI 204).

## [1.209.0] - 2026-12-23

### Security

- **The programs that open documents are isolated from the rest of the server.** Every program that opens a document, or a web page, can now run in a closed-off view of the server. **What it sees:** the one document, its own program files, and a private temporary folder in memory that is gone when the check ends. The database, saved reports, backups, settings and other websites on the same server do not exist in there. **Network:** none, except for the browser of the web-page audit. It uses bubblewrap, on Linux. **It needs one command on the server, once:** `sudo bash scripts/setup-isolation.sh`; until then documents are checked as before, and every deploy says so. If it is set up and stops working, `/status` reads `degraded`. No score changes: the whole score ledger was run on Ubuntu with isolation on, and a file takes about 0.05 to 0.07 seconds longer on the test machine. `ISOLATION=off` switches it off in an emergency.

### Fixed

- **A PDF is never graded when qpdf gives no answer.** If qpdf reported success without any output, most checks read "not assessed" and the file could still get a high score from the rest. That is now an error. It was seen only while testing isolation on Ubuntu 26.04, not on the live server, which runs 24.04.

### Notes

- Tests 6,756 across 381 files (API 3,796 · Web 2,756 · CLI 204).

## [1.208.0] - 2026-12-23

### Changed

- **The switched-off repair code is removed, and Chrome is checked every week.** The tool scores files and does nothing else to them. **The PDF repair is gone:** it was switched off in v1.203.0, and this release deletes its routes, background worker, queue, page, diagrams and tests, and the OpenDataLoader library it used. `/api/remediate` now answers 404 because there is no such route. No score changes. Records of repairs made earlier are still deleted on the published schedule: job records after 30 days, event records after 7 years. In `audit.config.ts`, `REMEDIATION` is replaced by `VERAPDF` and `RETENTION`; the server variable `REMEDIATION_VERAPDF_PATH` keeps its name, so no server setting changes. **A weekly Chrome check** (`pnpm chrome-pin`, Mondays on GitHub) fails, and so sends an email, when a newer stable Chrome has been out for more than 14 days; the web-page audit opens live pages in that browser, and `pnpm audit` does not cover it. The data-retention policy is v1.41.

### Notes

- Tests 6,739 across 379 files (API 3,780 · Web 2,755 · CLI 204).

## [1.207.0] - 2026-12-23

### Fixed

- **Other alphabets, hidden pages, and Excel colors set by a rule.** Three scoring checks are more accurate. **Another alphabet:** a PDF, Word or PowerPoint file whose text is in Chinese, Russian or another non-Latin alphabet while it declares English (or another language written in the Latin alphabet) now fails 3.1.1; it used to score 100. Text the file marks with its own language is never accused, wherever Word, PowerPoint or a PDF records it. **Hidden pages:** a PDF page whose text is all marked as decoration, so a screen reader skips it, now fails 1.3.1 even when the rest of the document is readable, and the report names the pages. **Excel:** text whose color or fill a conditional formatting rule could change is no longer called unreadable; it is reported as not checked. A rule that cannot help is no excuse. Compared on 1,418 documents from past audits and the test set, four PDFs changed, all for hidden pages: two scores fell by three points, two did not move, and no letter grade changed. Eleven new traps (365 to 375). Write-up: docs/three-more-scoring-gaps-2026-12-23.md.

### Notes

- Tests 7,038 across 406 files (API 3,931 · Web 2,903 · CLI 204).

## [1.206.0] - 2026-12-23

### Added

- **Match a report to its file, and download a whole batch.** **Match a report to its file.** A new page, `/match-report`, takes a document and its downloaded Text, HTML, Markdown or JSON report and says "Same file" or "Different file" from the fingerprint in the report. Both are read in the browser; nothing is sent. **All reports of a batch** download as one ZIP file, in HTML or Text, with the summary. **A fixed file saved under a new name** can be compared: the new report offers the one made just before it. **Fix steps** for Word, PowerPoint and Excel now give the Mac way beside the Windows one. **Data policy v1.39** opens with a short summary. The About and Security pages and the two feedback forms no longer tell search engines that they are copies of the home page. No score moves.

### Notes

- Tests 7,002 across 405 files (API 3,899 · Web 2,899 · CLI 204).

## [1.205.0] - 2026-12-23

### Added

- **Every report shows the fingerprint of the file it is about.** **File fingerprint.** A report now names the exact file it is about: the first 16 characters of the file's SHA-256 under the file name, and the whole value under "About this document", in all four exports and on shared reports. People are asked for a file together with its downloaded report, and until now nothing showed whether the two still belonged together after an edit. The API result carries it as `contentHash`, the JSON export as `file.sha256`. **Comparison.** Before and after now says when both reports are for the same file, and no longer says "nothing changed" if one file has two different results. The note beside the download says to check the file again after changing it. Data policy v1.38. No score moves.

### Notes

- Tests 6,959 across 404 files (API 3,899 · Web 2,856 · CLI 204).

## [1.204.0] - 2026-12-23

### Changed

- **The report download sits beside the grade, and three scoring gaps are closed.** **Download beside the grade.** "Download your report" is right under the verdict, in both views and on shared reports. It offers Text and HTML, with the other formats one link away, because people may be asked for the report together with the file they want published. **Three scoring gaps** (`docs/three-scoring-gaps-2026-12-23.md`). Word and PowerPoint: text marked with a language other than the document's is left out of the language check, so a correctly marked Polish passage no longer "reads as Portuguese". Excel: words colored inside a cell are checked against that cell's fill. PDF: text that no tag leads to is no longer counted as tagged (from 20% of the text and 200 characters, WCAG 1.3.1), and a PDF with an empty tag list is scored like an untagged one. No score moved in the 474 documents already in the ledger; ten trap documents (355-364) were added.

### Notes

- Tests 6,948 across 402 files (API 3,896 · Web 2,848 · CLI 204).

## [1.203.0] - 2026-12-23

### Changed

- **The tool only scores files: automatic repair is switched off, and the fixes are clearer.** **Repair is off.** The automatic PDF repair is no longer offered or described; its routes answer 404. The switch is one line, `REMEDIATION.ENABLED` in `audit.config.ts`, and the server variable `REMEDIATION_ENABLED` is no longer read. The PDF/UA check on every PDF report is unchanged. **Clearer fixes.** A title that is really a file name is quoted, and the step says to replace it; it used to say "Give the document a title". The step about lettering that is artwork no longer says it can be skipped. The printed plan starts with the fixes, prints only the best practices there is something to do about, and counts the rest. **A finished check is not lost.** The result of an audit job can be asked for again for one minute after it was first sent; it used to be deleted as it was sent, and a dropped connection showed "Job not found" after a successful check. Data policy v1.37. No score moves.

### Notes

- Tests 6,924 across 400 files (API 3,878 · Web 2,842 · CLI 204).

## [1.202.1] - 2026-12-23

### Security

- **Web-page audits need the service token and run a current Chrome.** `POST /api/audit-url-page`, which opens a web page in headless Chrome and is used by the fleet audit, now answers 403 `FORBIDDEN` without the service token, before it reads the address. It was open to anyone, for pages on the approved list. The Chrome it runs is pinned in one file, `.puppeteerrc.cjs`, to the stable release 159.0.8154.112; the version before it was two months old and lacked later security fixes. Puppeteer goes from 25.16 to 26.1, and `rebuild.sh` downloads the pinned Chrome when the server does not have it. Nothing changes for people who upload documents, and no score moves. The browser smoke test loads Puppeteer with `import()`.

### Notes

- Tests 6,910 across 398 files (API 3,878 · Web 2,828 · CLI 204).

## [1.202.0] - 2026-12-22

### Changed

- **Scans in Word and decks saved as pictures are scored as pictures of words.** Two kinds of file that passed are now found, and their grades go down. Word: a document made of page-sized pictures, with 100 characters of text or fewer for each, scores 0 for Text Extractability and names WCAG 1.1.1; one typed line beside a scan was enough for the report to say that the content is always available to assistive technology, 100/A. PowerPoint: the same when more than half of the slides are one picture covering the slide, with no title and nothing typed on it. PDF has had this rule since v1.192.0. A full-page picture in a document with real text, and a full-slide photograph with a title or any typed words, are not affected. Word: three or more lines lined up in three or more columns with tabs or spaces are pointed out and never scored, because the file does not say whether they are a table or a form. No score moved in the 466 documents already in the ledger. Traps 347-354, `docs/pictures-of-pages-and-typed-tables-fix.md`.

### Notes

- Tests 6,900 across 395 files (API 3,868 · Web 2,828 · CLI 204).

## [1.201.1] - 2026-12-22

### Fixed

- **One bad table no longer rounds up to 100, and the home page headings line up.** Word, PowerPoint and Excel: the table score is an average over data tables, and from 110 tables up a single table without a header row was rounded up to 100, so the report named the failure and still graded the document 100/A. The table score is now at most 99 while any data table fails, which makes such a document 89/B. PDF already rounded down. Every average below 99.5 is unchanged, and no score moved in the 464 documents already in the ledger. Traps 345-346. Home page: the bold headings under the large words in "What This Tool Does" now start on one line across each row, also when one large word wraps and the one beside it does not.

### Notes

- Tests 6,879 across 394 files (API 3,853 · Web 2,822 · CLI 204).

## [1.201.0] - 2026-12-21

### Fixed

- **Hidden content is left out, and bold list items and large print are not headings.** Two gaps that marked good documents down are closed; no score moved in the 454 documents already in the ledger. Word, PowerPoint and Excel: hidden content (text formatted as Hidden, objects switched off in the Selection Pane) is left out of every check, and the report says so. It is shown to nobody and read by no screen reader, yet a hidden picture was graded D. A hidden slide title still counts as the title, and a Word document hidden from end to end is checked as it is. Word: an item with another item of the same list directly above or below it is not a heading typed by hand, and a line must be larger than the document's ordinary text to look like one, so bold sentences in a large-print notice are not headings. Numbered titles over their own text, and lines larger than the text, are still found. Traps 335-344, `docs/hidden-content-and-lookalike-headings-fix.md`.

### Notes

- Tests 6,856 across 394 files (API 3,830 · Web 2,822 · CLI 204).

## [1.200.0] - 2026-12-21

### Changed

- **Three scoring gaps closed: every PDF table counts, typed lists are found, a style's color is checked.** Three kinds of defect that passed are now found; some grades will go down. PDF: the points for table headers are shared out by how many data tables have them, so one table with headers among ten scores 50 (it scored 80, like nine among ten, which now scores 94). Word and PowerPoint: a list typed with the Tab key, or with a large dot, a square, a dash, a tick, an arrow and similar marks, is a typed list; a table of contents is not. Word: a text color set by a character style, a paragraph style or the document defaults is checked like one set on the text, and the report says that changing the style fixes every place it is used. Also fixed: Office text that looks like a number is read as it was written; a text of only "1." lost its full stop. One grade moved among 445 control documents (62/D to 59/F). Nine traps added (326-334). Details: docs/mixed-tables-typed-lists-and-style-color-fix.md.

### Notes

- Tests 6,838 across 393 files (API 3,810 · Web 2,824 · CLI 204).

## [1.199.4] - 2026-12-21

### Fixed

- **Fixes from a whole-app review: fair places in line, readable printouts, honest deploys.** A review of the whole app by attack, by use and by reading. Fixed for readers: a report printed from the dark theme is readable and names every fix; adding tags is the first fix for a PDF that has none; a file left out of a selection is named before anything starts, and one file over 25 MB no longer turns away the rest; a line that says something is right no longer carries a cross; an empty file is called empty; a missing shared report shows a way back; Start over returns to the Simple view and to the upload box. Fixed for the service: one address can hold at most 7 of the 16 unfinished audit jobs; documents fetched by URL count in the memory budget; a rollback also asks whether the previous version can audit; the nginx check repeats its FIXED message until it is accepted; the retention sweep repeats a database checkpoint that was held up; the CI test summary counts tests again; deploy logs are deleted after 30 days (policy v1.36). No score moves.

### Notes

- Tests 6,825 across 392 files (API 3,797 · Web 2,824 · CLI 204).

## [1.199.3] - 2026-12-19

### Changed

- **Two home page tiles reworded: Battle-tested and WCAG AA 2.1.** On the home page, the tile that links to the trust page now reads Battle-tested (it read In use), and the tile for the standard now reads WCAG AA 2.1 (it read 2.1 AA). The text under each is unchanged.

### Notes

- Tests 6,794 across 389 files (API 3,775 · Web 2,815 · CLI 204).

## [1.199.2] - 2026-12-19

### Changed

- **The home page says the tool is in use, and links to the trust page.** On the home page, the second tile of What This Tool Does was about the optional automatic PDF repair. It now says the checker is in use: run thousands of times by ICJIA and other agencies, on documents made in Word, PowerPoint, Excel, Acrobat, InDesign and Canva, each of which builds a file its own way. It links to the trust page. The repair itself is unchanged.

### Notes

- Tests 6,794 across 389 files (API 3,775 · Web 2,815 · CLI 204).

## [1.199.1] - 2026-12-19

### Changed

- **Why so many versions: the trust page explains its own history.** The evolution section of the trust page now says why the checker has so many commits and versions: no two documents are built alike. A prominent box gives the reason, and four tiles name the kinds of difference a checker meets one document at a time (each program writes a file its own way; what matters is often out of sight; the file nobody expected; the tools and the rules move too). The timeline gains an entry for v1.196 to v1.199.

### Notes

- Tests 6,794 across 389 files (API 3,775 · Web 2,815 · CLI 204).

## [1.199.0] - 2026-12-18

### Changed

- **A security record you can find your way around, and a plainer home page.** The /security page lists the 42 security reviews and fixes first and every other release behind one fold; the rule that sorts them is written in utils/securityLog.ts, and the second list is described only as every other release. § 10 of the data policy shows the newest entry and links to /security instead of carrying all 324 (82,000 of the page's 101,000 words); policy v1.35. The home page tiles drop tool names and ISO numbers, the PDF repair tile reads "A start" instead of "Auto-tag", and the headline standard is WCAG 2.1 AA. A report's PDF/UA line gives rules first ("8 rules not met, in 217 places"). The trust page says "best evidence". No entry in the security record was removed or reworded, and no score moves.

### Notes

- Tests 6,784 across 388 files (API 3,765 · Web 2,815 · CLI 204).

## [1.198.1] - 2026-12-17

### Changed

- **The contrast note moves below the fixes.** In the Simple view, the note saying whether the grade includes color contrast stood between the verdict and the fixes, and on a phone it pushed the fixes further down. It is now beside the score's explanation, under "Where the points went". The words are unchanged, and the Technical view is unchanged. No score moves.

### Notes

- Tests 6,781 across 388 files (API 3,765 · Web 2,812 · CLI 204).

## [1.198.0] - 2026-12-17

### Changed

- **Reports that say what was checked, in plainer words.** A report with nothing blocking reads "Passed the automated checks" (or "Only minor issues found") and that a person still needs to check the document; it used to say "Excellent — ready to publish" on the same page that says a person must look first. The remediation result, printed plan, banner and exports use the same words; the JSON export's `publication.readyToPublish` field is unchanged. The views are called Simple and Technical, and "Export Results" is "Download". A plan with a required Minor fix says "Minor" means smaller, not optional. The Simple view counts in fixes only; the count of failing criteria and categories is in the technical report. Word and Excel reports no longer say "No form fields were detected" when the file has them, and the reason a check was not made now fits the file type. The printable steps and the personal checklist list the WCAG 2.2 criteria that apply, outside the grade. The weights of the scoring profile retired in v1.21 are removed, and `pnpm verify-controls` checks nine rules that hold today. No score moves.

### Notes

- Tests 6,780 across 388 files (API 3,765 · Web 2,811 · CLI 204).

## [1.197.0] - 2026-12-17

### Changed

- **The tour runs on your own report, and a link to copy at the top.** "Take a tour of this report" now walks through the report on the page. Real reports used to link to the sample's tour in a new tab, which showed people somebody else's results. A stop whose section the report does not have is left out, and the card docks at the bottom of the window where there is no room under its section (a real report's top part is taller than the sample's). "Copy link to this report", near the top, saves the report and copies its link in one press; nothing is saved until then, and the sentence beside the button says so. Focus no longer gets lost when the browser refuses the clipboard. Technical Details has a new section, "What This Service Does Not Trust", which also says the service is not a zero trust architecture. Data policy v1.34. No score moves.

### Notes

- Tests 6,766 across 388 files (API 3,765 · Web 2,797 · CLI 204).

## [1.196.1] - 2026-12-17

### Changed

- **Tour cards that stand out, and a count of started tours.** The cards of the sample report's guided tour are gold, the color of the frame they belong to, with dark text and a dark Next button, in both themes. In the page's own surface color they blended into the dimmed page and had to be looked for at every stop. Starting the tour, from its button or from a link, now sends one event to ICJIA's self-hosted Plausible, `Guided tour started`, with the plain page address: no steps, no finish (data policy v1.33, §§ 7, 8a, 9). "Sample report" in the What's New text is a link, in the banner and in the archive (`textLinks` in `audit.config.ts`). No score moves.

### Notes

- Tests 6,758 across 387 files (API 3,765 · Web 2,789 · CLI 204).

## [1.196.0] - 2026-12-17

### Added

- **A guided tour of the sample report.** "Show me around" on `/sample-report` walks through the report in six stops: the answer, what the grade counts, the fixes in order, where to find each one, where the points went, and what a person still has to check. It never starts by itself. Real reports (Visual view) carry a quiet link to it that opens the sample in a new tab with the tour running (`/sample-report?tour=start`); the link is left out of exports and print. The card sits beside the framed section on a wide screen and at the bottom of the window under 1024 px. It is operable by keyboard, returns focus when it ends, holds still under reduced motion and follows the light/dark switch. Built on Nuxt UI's own `useTour`: no new dependency. `pnpm e2e` takes the whole tour by keyboard at two widths with axe at every stop. No score moves. Announcement added.

### Security

- **`semver` updated to 6.3.2 and 7.8.6** (GHSA-rfgr-cjwv-66j6, moderate: a crafted version range can stall its parser). Only build and install tooling uses it. Two lines in `pnpm-workspace.yaml`; nothing else in the lockfile moved.

### Notes

- Tests 6,754 across 386 files (API 3,765 · Web 2,785 · CLI 204).

## [1.195.0] - 2026-12-08

### Changed

- **PowerPoint: the empty text box with a fill.** PowerPoint follows Excel (owner decision, 2026-12-08). A shape carrying PowerPoint's `txBox` mark with nothing typed in it was never counted, while the identical box without the mark was counted as a drawn shape: two slides that look alike graded A and D (measured with a trap built for it). An empty text box that draws a fill or an outline, on the shape or from its theme style, now counts as an object with no description; one that draws nothing is still left out. The report names it (`pptx.alt_text.empty_text_boxes`) and gives the fixes: delete it, type in it, mark it decorative, or describe a space meant for writing; the place line gives the slide and the Selection Pane name. `drawsSomething` moves to `ooxml.ts`, shared by both formats. Traps 324–325 (invented data), 325 in all; ledger 445 rows, no existing row moved (the nine real control decks hold 130 text boxes, 8 of them empty, none with a fill or an outline). Announcement added.

### Notes

- Tests 6,745 across 385 files (API 3,763 · Web 2,778 · CLI 204).

## [1.194.0] - 2026-12-07

### Changed

- **Excel: hidden rows and columns, and the empty text box.** Two Excel scoring rules, both decided by the tool's owner on 2026-12-07 after the budget-form review. (1) Contrast leaves out a cell in a hidden row or a hidden column (the hidden mark, a column of width 0, a row of height 0): it is shown to nobody, as a hidden sheet's cells never were judged (`cellsNotShown`). Hiding the unused part of a form now clears a contrast finding, and the advice for white-on-white text says 'hide their rows or columns, or delete them'. Contrast only; a hidden cell is still content everywhere else. (2) An empty text box that carries Excel's `txBox` mark was never counted, so two forms that look alike could grade F and D. One that draws a fill or an outline, on the shape or from its theme style, is now counted like the rectangle it looks like (`drawsSomething`); one that draws nothing is still left out. PowerPoint is not changed. Traps 321–323 (invented data), 323 in all; ledger 443 rows, no existing row moved. Announcement added.

### Notes

- Tests 6,739 across 384 files (API 3,757 · Web 2,778 · CLI 204).

## [1.193.0] - 2026-12-07

### Changed

- **An Excel form: the box to type in, and the text nobody can see.** Two changes to what an Excel report says, from a real budget form that graded F (correctly). (1) A drawn shape with no text that carries Excel's name for a text box (`TextBox 1`) is reported as an empty text box left for people to type in: use a cell instead, and do not mark it decorative (`xlsx.alt_text.empty_text_boxes`; the place line says the same). It was described as 'a rectangle, line, arrow or other shape' with the advice to mark it decorative. (2) Text below the contrast minimum is placed: one line a sheet with the first eight cell addresses, how many such cells there are, and the two colours (`xlsx.color_contrast.where_text`, `where_more`; `OfficeLocation` gains kind `text`). It was reported as a count of cell styles. No count and no score moves. Traps 317–320 (invented data), 320 in all; ledger 440 rows. Data-retention policy v1.32. Announcement added.

### Notes

- Tests 6,728 across 383 files (API 3,746 · Web 2,778 · CLI 204).

## [1.192.2] - 2026-12-07

### Fixed

- **Every visit starts empty.** A report from an earlier visit could be shown again when a closed tab was reopened. The page keeps the current report (or a finished batch) in the tab's `sessionStorage` so a reload does not lose it, and a browser gives that store back to a tab it reopens or duplicates. The page now records the time it is left (`pagehide`) and, on each page load, removes the stored report, batch, earlier report and running-check reference when the tab has been away from the site for more than one minute, or when no leaving time was recorded (`BROWSER_SESSION.AWAY_LIMIT_MS` in `audit.config.ts`, `utils/visitFreshness.ts`, `plugins/visitFreshness.client.ts`). A reload or a short trip to the Status page keeps the report. Data-retention policy v1.31 corrects § 8, which said the browser empties the store when the tab closes, and lists the one new number the tab keeps. Announcement added.

### Security

- `minimatch` 11.0.8 → 11.0.10 by override (GHSA-3924-r96c-gp9w, low; build-time only, through nitropack).

### Notes

- Tests 6,712 across 382 files (API 3,733 · Web 2,775 · CLI 204).

## [1.192.1] - 2026-12-04

### Changed

- **Two saved reports a document, a current sample, and pages checked against the code.** **Saved reports.** A document checked by its address is stored again by every new version of the engine, each copy kept about 395 days. Measured on production: 18,611 reports for 9,563 documents, 770 MB of report text; one document had 19. A document's reports are now kept only from the two newest engine versions that checked it (the owner's decision); the retention sweep deletes the rest, 300 a sweep. About 4,030 reports (270 MB) go. A link to a deleted report answers "report not found". Reports saved by hand from the site are never deleted early. `/api/bulk-from-inventory` now reuses a report the running version already stored, and page audits record the version they were stored with.

**The sample report** showed its document at 77/C, computed by the engine before v1.192.0. It is regenerated: 69/D, because the document's two image descriptions are ones Office wrote by itself.

**Checked against the code.** An independent review compared every factual statement on the trust page, the technical page and the README with the code after v1.192.0 and found 34 that were stale or wrong; all are corrected. Among them: wording that an audit happens "in memory only"; scoring descriptions that predated the new rules; test and finding-code counts; and a statement in v1.192.0's own notes that a single visitor never has two documents in the line. The page sends two files of a batch at a time, so since v1.192.0 a batch is checked one file after another where two used to run side by side.

**Measured, and not built:** a rule for Word headings made with bold alone. The test set has six real Word documents; the one with bold lines above body text has four, and none is a heading.

### Notes

- Tests 6,705 across 381 files (API 3,735 · Web 2,766 · CLI 204).

## [1.192.0] - 2026-12-04

### Security

- **A full review from seven sides, and what it found.** On 2026-12-04 the site was unreachable for 6 h 45 min (nginx failed to restart after a nightly security upgrade; the fault was a host name in another site's configuration on the shared server). That was followed the same day by seven independent reviews of the whole service, each asked to find what is wrong. This release is what they found, fixed.

**Grading.** A PDF could be graded A although a screen reader could read almost none of it: with all its text marked as decoration; with its tags cut loose by a later save; as a scan with each page labelled as a figure. Pictures stored as stencils or written inline, pictures reused outside the tags, and banners under 50 pixels tall were not counted. One header cell anywhere satisfied a table. Word headings made with a named style were not seen. Descriptions Office writes by itself, placeholders such as "x", form labels such as "Text1", titles such as "Title" and language codes such as "zz" were accepted. A document with nothing in it was graded; it is now refused (new API code `FILE_EMPTY`). Three findings that were reported and not true are fixed (a figure inside a described figure, a Word text box counted as a second picture, tracked deletions read as live content). The deduction for untagged text now grows with how much of it there is. WCAG 2.2-only notes are listed on their own and no longer counted as WCAG 2.1 criteria. A single letterhead line above the first heading of a Word document is not an unmarked heading. In the test set of real documents 22 changed score and 12 changed grade; every one was checked against the document itself. 57 new trap documents (316 in all).

**Security.** One address could hold both analysis slots and the waiting line with a 41 KB PDF, and could push the API past its memory limit with 28 uploads. The analysis line now knows the caller (one running and six waiting each; the next slot goes to whoever has used least), and uploads held in memory are counted in bytes (250 MB in all, 75 MB a caller). The same sealed result saved again returns the same link. Page audits have an allowance of their own (30 an hour). Repair limits count an IPv6 caller by its /56.

**Privacy.** veraPDF and the repair converter wrote pieces of the PDF they were reading to the server's shared temporary directory, and a run that was stopped left them there. Each run now has a private folder that is deleted afterwards. A repaired file's name leaves its event when the job's row is deleted; a purged row leaves the database's main file promptly; API responses are not cacheable; the repair token no longer stays in the address bar or reaches a new tab or the analytics script. Data-retention policy v1.30 corrects the places where it said more than was true.

**Operations.** Only the API migrates the database, and a deploy takes its snapshot before the pull. One deploy at a time. A new version that answers but cannot audit is rolled back. `rebuild.sh` saves PM2's process list after every healthy deploy and says so, and names the cause when nothing answers at the public address (a stopped nginx, a refused certificate and a failed name lookup are told apart). The backup streams the database instead of holding it in memory; a restore refuses while the database is in use. The service checks a small document of its own every 15 minutes and reports `self_test` when that fails. The weekly production check also covers the website's own upload route, a saved report, `/status` and the certificate.

**The website.** Light-theme colours in the fix instructions that were as faint as 1.39:1 are now 6.88:1 or better; a report no longer scrolls sideways at 320 px; scrolling regions can be reached from the keyboard; a mistyped report link answers 404; there is an error page in the site's own layout; an exported report has a heading and working links; the "Shared on" date is right in every time zone.

**The tests.** Category weights are pinned. Seven security behaviours that no test covered are covered. 36 tests that could not fail are replaced. The API suite passes in any order. Two accuracy gates no longer pass when documents cannot be read. The score ledger cannot be re-blessed without a written reason. The command-line tool's output no longer omits the list-structure category.

### Notes

- Tests 6,693 across 380 files (API 3,723 · Web 2,766 · CLI 204).

## [1.191.1] - 2026-12-04

### Fixed

- **Three links corrected.** Three links on the site and in reports no longer went where they said. The "PAC" link on PDF reports and the sample report pointed at pdfua.foundation, a domain that has changed hands and now redirects to unrelated sites; it points at pac.pdf-accessibility.org, where the tool is published. The ADA Title II link (home page, footer, score card, methodology and technical pages) answered "page not found" at ada.gov; it points at the department's page for the 2024 rule. The "Title a slide" help link in PowerPoint reports carried a mistyped address. Found by checking all 177 outbound addresses the site and its reports use.

### Notes

- Tests 6,032 across 345 files (API 3,243 · Web 2,613 · CLI 176).

## [1.191.0] - 2026-12-03

### Changed

- **Where each item is in Word, PowerPoint and Excel.** Office reports place each image without a description, data table without a header row and link without text the way the program shows it: PowerPoint by slide and Selection Pane name, Excel by sheet and cell (a table by name and range), Word by the heading an item sits under, or the header/footer, and the picture's name (codes <format>.<category>.where_image/where_table/where_link and where_more; 25 of a kind). Shown under "Where to find each …", in the program's steps, the printout and the HTML export. The analyzers record the place as they read (Word: a heading map in document order; PowerPoint: each slide's entries stamped with its number; Excel: each drawing anchor's top-left cell). No score moved. The sample report regenerated on this engine. An accessibility pass over every new report part in both themes and both views fixed five issues: a long findings list could not take keyboard focus; the Not Included in Scoring rows had a cell too many; the Matterhorn panel's evidence labels were 1.8:1 in light mode; the checklist and printable plan had no main landmark; the progress overlay's title was a styled paragraph. Data policy v1.29.

### Notes

- Tests 6,029 across 345 files (API 3,240 · Web 2,613 · CLI 176).

## [1.190.1] - 2026-12-03

### Changed

- **Two ways a picture could be missed.** The two score-changing items from the v1.190.0 red/blue review, fixed at the owner's request. An image under 50 pixels now counts as a picture when it is drawn over at least 5% of the page and is at least 8 pixels each way (pdfjsService shownLarge); a one-colour pixel stretched into a band stays skipped. A marked-content number reached only inside a form XObject (/Stm) no longer makes a picture painted on the page with the same number look tagged: pdf.js runs carry formMcids, qpdf reports streamOnlyMcidsByPage, and both image censuses (untagged, in a text element) match page numbers with page numbers. Traps 258 (a 40-pixel icon drawn a third of the page wide, outside the tags) and 259 (its twin marked as decoration); no score moved in the ledger. What's New entry for the day's fixes and tweaks.

### Notes

- Tests 6,018 across 343 files (API 3,232 · Web 2,610 · CLI 176).

## [1.190.0] - 2026-12-03

### Changed

- **Where each table is.** PDF reports place each table with no header cells, or with rows of uneven width: its page, its number among the document's tables in reading order (the numbering the cell places use), its size, and for uneven rows each row that differs from what most rows span, with its page (code pdf.table_markup.where_table; at most 25 of each kind, the rest counted by page with pdf.table_markup.where_more_tables). Shown under "Where to find each table", in the Acrobat steps, the printout and the HTML export; no cell's words or caption are quoted and no score moves. Red/blue review of everything since v1.188.2: nothing High or Medium; five Low/Info fixes (table places capped; the checklist ignores malformed stored entries; a stored list of image numbers is cut before it is read; a non-object message from the PDF process is ignored; tests isolate the activity-log folder). README, Technical Details and data policy v1.28 brought current: a saved report now says where a finding is, as numbers only; the analysis job in memory holds the page being read.

### Notes

- Tests 6,015 across 343 files (API 3,229 · Web 2,610 · CLI 176).

## [1.189.0] - 2026-12-03

### Changed

- **Where each image is.** PDF reports place each image that needs a description: page, its number among the pictures on that page counting from the top, and where on the page it sits, with a small drawing of the page under "Where to find each image" and the same places in the Acrobat steps, the printout and the HTML export (codes pdf.alt_text.where_image / where_more_images; no document text quoted). Pictures tagged as part of a text element (a paragraph, heading, list item or table cell) with no Figure and no text alternative now count against image coverage and name WCAG 1.1.1; a number that a covering element also uses on the page, or that belongs to another content stream, is never counted. Ledger: COVID Death in Custody alt text 64 -> 55, Clinton/Cook/Douglas 84/81/81 -> 78/75/75, no overall grade moved; traps 256 and 257 (twin pair). An image's pixel size is read from pdf.js's paint arguments, so the 50-pixel skip gives the same answer on every run. A long PDF shows which page is being read in the progress overlay (job field `pages`). The image-description findings are written in plain words. A "Checklist for a person" card opens a printable page of the checks only a person can make, with tick boxes, notes lines and a sign-off block. Every API test file gets a database of its own instead of writing into the developer's data/audit.db. Trust-page counts of a thousand or more get their comma.

### Notes

- Tests 6,004 across 341 files (API 3,223 · Web 2,605 · CLI 176).

## [1.188.2] - 2026-12-03

### Changed

- **See all the traps.** On the "Can I trust this?" page, the dashed "…and 246 more" card at the end of the sample trap grid now ends with a "See all 255 trap documents" link that opens the full trap inventory, the same list the stat link at the top opens. The number is filled from the live trap count. Test added in trustPage.test.ts.

### Notes

- Tests 5,957 across 336 files (API 3,196 · Web 2,585 · CLI 176).

## [1.188.1] - 2026-12-02

### Changed

- **Now first.** On a re-check, the current grade and score now come first (left), and the per-check table lists Now before Earlier. The homepage See all 255 link now opens the list of trap documents on /trust instead of the top of the page. Dependencies: the 22 advisories published on 2026-12-02 are cleared (tar 8.0.4, ws 8.23.1, fast-xml-parser 5.12.1, terser 5.51.4, node-forge 1.4.4); all 135 Office controls score identically.

### Notes

- Tests 5,957 across 336 files (API 3,196 · Web 2,585 · CLI 176).

## [1.188.0] - 2026-12-01

### Added

- **Exactly which table cell.** **The report names the exact header cell that has no Scope.** A box above the fix steps gives the page, table, row and column, the cell's words, the Scope its position settles, and a small map of the table; in a table over several pages, the row on that page too. The steps, the printed plan and every export name the same cell. Tables are numbered in reading order (the file's storage order could name the wrong one), the line saying that every header was associated is no longer printed beside a failure, and a partly scoped table is no longer sent back to Word, whose export writes no Scope. At most 25 cells are listed one by one and the rest are counted by page; cells that cannot be placed are counted too. Six trap documents of invented data (250-255, 255 in all); no score moved on any of the 369 documents already in the ledger. Data-retention policy v1.27. A batch timing test no longer needs exactly 3,000 ms.

### Notes

- Tests 5,956 across 336 files (API 3,196 · Web 2,584 · CLI 176).

## [1.187.2] - 2026-12-01

### Changed

- **Documents checked.** The count is called "documents checked" everywhere it is shown: the home page, the status page, the trust page and brief, the What's New banner, the data-retention policy and the README, with the sentence that the same document checked again counts again. The status page's row for different file names in 30 days, which had that name, is now "Different files checked". The status page no longer scrolls sideways on a phone (320 pixels and up). A test that stops a hostile PDF allows a slow CI runner 60 seconds.

### Notes

- Tests 5,926 across 334 files (API 3,178 · Web 2,572 · CLI 176).

## [1.187.1] - 2026-12-01

### Fixed

- **The policy and documents describe the new table.** The data-retention policy (§§ 7, 7a, 8, 8a), the status page's backup card, the README, AGENTS.md and the backup guide now describe the all-time totals added by v1.187.0; § 8a said the database has exactly four tables, and it has five. § 7a also names the saved reports and repair records that backups hold. A test holds § 8a to the real database.

### Notes

- Tests 5,925 across 334 files (API 3,178 · Web 2,571 · CLI 176).

## [1.187.0] - 2026-12-01

### Added

- **One live count of checks on every page.** The home page, the status page and the trust page show the same live count of checks, with the time it was read, and say so when it cannot be read; the figure recorded at a release is never shown. Deleted usage-log rows are added to permanent totals by a trigger in the database (migration 19), and `restore-db.sh` carries forward what was recorded since a snapshot. A check the database cannot record at once waits and is retried. `/status` reports `check_count` and `audit_log` when the count could be wrong. `distinct_documents.total` is now `last_365d`. Data-retention policy v1.26. Large request bodies that stall give up their place, report and bulk limits count IPv6 by its /56, and the service token is withheld from the deploy's install and build.

### Notes

- Tests 5,920 across 333 files (API 3,178 · Web 2,566 · CLI 176).

## [1.186.1] - 2026-12-01

### Added

- **A button that checks for the latest update.** A button on the About page asks the server for its version. If it is newer, the page reloads onto it, asking first when an audit or a report is open. Otherwise the button says you have the latest update. Dependency: cross-spawn 7.1.2 (GHSA-ghv9-86vm-4v8m, Windows only). The CI time limit is 45 minutes.

### Notes

- Tests 5,870 across 330 files (API 3,143 · Web 2,551 · CLI 176).

## [1.186.0] - 2026-11-30

### Added

- **An optional email address on the feedback forms.** Report an issue and Request a feature have an optional email address, only for a visitor who wants a response. It becomes the message's Reply-To; it is never a recipient, is not stored or logged by the service, and is not saved with the draft in the browser. Data-retention policy v1.25. The screen scale in the technical details is rounded.

### Notes

- Tests 5,856 across 330 files (API 3,143 · Web 2,537 · CLI 176).

## [1.185.2] - 2026-11-30

### Security

- **Large requests are bounded while they arrive.** Completes v1.185.1, before its first deploy. JSON larger than 64 KB is read only on the two routes that carry a whole report or inventory, after those routes' own limiter, and only 4 may be arriving from one caller and 20 in all. A tab or a wide letter in a feedback message no longer moves where its lines wrap. A rollback's install and build no longer receive the mail settings.

### Notes

- Tests 5,798 across 330 files (API 3,091 · Web 2,531 · CLI 176).

## [1.185.1] - 2026-11-30

### Security

- **The feedback email, attacked on purpose and hardened.** A red team attacked the feedback email before its first deploy, and what it found is fixed: the sending limits survive a restart and count calls as well as messages, an IPv6 customer counts as one, visitor text is wrapped and quoted line by line under a notice that an unidentified visitor wrote it, and every request is answered. Around it: the web app's internal API proxy serves only its own page rendering, JSON bodies are limited to 64 KB except where a whole report or inventory is carried, and a flood of refused requests writes one log line a minute.

### Notes

- Tests 5,785 across 329 files (API 3,078 · Web 2,531 · CLI 176).

## [1.185.0] - 2026-11-30

### Added

- **An About menu, Report an issue and Request a feature.** The header has an About menu: About this tool, Report an issue, Request a feature, a notice when a newer version is live, and Status (moved from the top row). The two forms email fixed recipients through Resend; they ask for no name and no email address, show what will be sent, and the server stores nothing. They are off unless `RESEND_API_KEY`, `REPORT_FROM` and `REPORT_TO` are set. `/api/health` gains `version`; new route `/api/feedback`. Data-retention policy v1.24. Also: the version probes and the web app no longer receive the API's secrets.

### Notes

- Tests 5,735 across 328 files (API 3,031 · Web 2,528 · CLI 176).

## [1.184.3] - 2026-11-30

### Changed

- **veraPDF updated to 1.30.4 on the server.** The server's veraPDF is 1.30.4 (from 1.30.1), and What's New says so. docs/runbook.md has the update and undo steps, which install the new version beside the old one, and the result of comparing both versions on 110 PDFs: 108 identical for PDF/UA and 109 for the WCAG machine checks. The one changed verdict is a correct new finding (a missing parent entry, 7.1 test 12). Grades do not move. No application code changed.

### Notes

- Tests 5,650 across 326 files (API 2,980 · Web 2,494 · CLI 176).

## [1.184.2] - 2026-11-30

### Fixed

- **A late backup or a low disk no longer undoes a healthy update.** `/healthz` answers 503 only when audits cannot run: the API is unreachable, or the database or qpdf is down. It used to answer 503 for any `degraded` verdict, so a late backup, low disk, missing veraPDF or Chromium, or an unset service token failed the deploy script's health gate and rolled back a healthy release. An unusable answer still counts as down, and `/status` still reports every degradation. The README has a First-Time Install section for a new Linux server; its commands were run on a blank Ubuntu 24.04 machine (the firewall and HTTPS step was not).

### Notes

- Tests 5,650 across 326 files (API 2,980 · Web 2,494 · CLI 176).

## [1.184.1] - 2026-11-30

### Fixed

- **The publication report page works under the site's security policy.** The /publist page serves a ready-made report whose scripts are inline; the site's content-security policy did not run them, so the page showed no rows. The report's own scripts now receive the request's nonce (only those the generator marks, never a script arriving in the data), its one inline click handler is replaced by the row listener, and its "View Full Analysis" links — in the HTML report and the CSV — use ?prefill=, the parameter the site reads, instead of ?url=, which it never read. Also: one test from v1.184.0 that depended on a file outside the repository now builds its own.

### Notes

- Tests 5,634 across 326 files (API 2,979 · Web 2,479 · CLI 176).

## [1.184.0] - 2026-11-30

### Security

- **Data-retention review and red/blue review: every stated limit now holds, and four ways to exhaust the server are closed.** Two reviews, 2026-11-30. The data-retention policy was checked statement by statement against the code: four limits the software did not strictly keep now hold (a repaired PDF is deleted at 30 minutes, not up to 35; an uncollected report leaves memory on a timer; pre-deploy snapshots and set-aside database copies are deleted at 5 days; deleted rows are overwritten in the database file), less is stored (repair error text is cut to 300 characters with server paths removed; file names are cleaned inside the writer; stored addresses drop sign-in details), the page-audit browser's profile folder moved into the service's own swept folder, and the policy now lists the host's whole-disk backups (daily, kept 7 days), the PM2 process log, the other database copies and the browser's local storage. The red/blue review found four High and six Medium problems, all fixed: request bodies were buffered before any rate limit; a few-kilobyte file could produce a 70–145 MB report; qpdf had no memory limit and could write a gigabyte to disk; slow or stalled uploads could hold every upload place; an audited page could reach the loopback API through a Worker; veraPDF's JVM could outlive its timeout; anonymous callers could grow the database or relabel a fleet report. Also: pnpm is pinned to 12 with its settings moved to pnpm-workspace.yaml, and the README was corrected against the code. Scoring is unchanged; all accuracy gates pass.

### Notes

- Tests 5,628 across 326 files (API 2,979 · Web 2,477 · CLI 172).

## [1.183.4] - 2026-11-26

### Changed

- **Larger text in the home page tiles.** The nine 'What This Tool Does' tiles on the home page use larger text: body text from 14px to the site's base size, tile headings one step larger. Visitors had said the small text was hard to read. Wording unchanged.

### Notes

- Tests 5,540 across 314 files (API 2,906 · Web 2,462 · CLI 172).

## [1.183.3] - 2026-11-26

### Fixed

- **The information pages' titled boxes are real headings.** A third axe DevTools Pro pass, on the Technical Details and Data Retention pages, found boxes whose titles looked like headings but were not marked as headings. Those, and every other box built the same way on the home page and the WCAG 2.2 page, now have heading markup, so a screen reader can step through them. Nothing looks different.

### Notes

- Tests 5,540 across 314 files (API 2,906 · Web 2,462 · CLI 172).

## [1.183.2] - 2026-11-26

### Fixed

- **Export buttons say what they show; the last two unmarked headings.** A second axe DevTools Pro pass on the deployed v1.183.1 found what the first round left. The five export buttons shown after an upload (and on shared reports) had spoken names that replaced their visible labels, so a voice-control user saying "click Text" could miss them (WCAG 2.5.3 Label in Name); each name now starts with the visible label. The not-scored categories under "Where the points went" and the Printer-friendly action steps card are now real headings; the whole card stays clickable. Scans now include the home page after a real upload, in both views and both themes, with 0 violations.

### Notes

- Tests 5,540 across 314 files (API 2,906 · Web 2,462 · CLI 172).

## [1.183.1] - 2026-11-26

### Fixed

- **Reports read better with a screen reader, and light mode is readable everywhere.** axe DevTools Pro flagged 7 serious issues on the sample report. Every report type (PDF, Word, PowerPoint, Excel) was then scanned in both views and both themes: verdicts, the WCAG verdict box, fix-plan steps and manual-review items are now real headings; label-and-value pairs use list markup; seven scrollable tables are labelled regions; and the Detailed view's scores, grade words, severity pills and banners use the light palette in light mode (they measured as low as 1.03:1). Every report and page now scans with 0 axe violations (WCAG 2.1 AA plus best-practice and experimental rules) in Visual and Detailed views, dark and light.

### Notes

- Tests 5,540 across 314 files (API 2,906 · Web 2,462 · CLI 172).

## [1.183.0] - 2026-11-25

### Security

- **PDF analysis runs in a process of its own, so a hostile PDF cannot freeze the service.** A PDF is now analysed in a separate, short-lived process that is killed when its time or its memory runs out, as Word, PowerPoint and Excel files already were. Until now one of the two PDF tools (pdf.js) ran inside the API itself. A red-team review on 2026-11-25 showed that a crafted PDF could keep that tool busy without ever pausing, and while it ran nothing else in the API did: no other request was answered, the health check included, and the 120-second timeout could not fire because it runs on the same thread as the work it times. Measured: a 1.2 MB PDF whose page tree repeats one page 200,000 times held 100% CPU for over seven minutes at 1.1 GB; a 385 KB PDF with a single 50 MB content stream reached 1.5 GB against the API's 768 MB limit. The same file now runs in a child process (`packages/analyzer/src/pdfRunner.ts`, `pdfWorker.ts`): the API holds the clock and sends SIGKILL to the child's whole process group at the deadline, each pass keeping its own limit (qpdf 30 s, pdf.js 120 s). A watchdog thread inside the child stops it if it passes 900 MB of memory, if the API that started it has gone away, or at an absolute deadline. qpdf's JSON output is parsed in the child too, so a PDF with hundreds of thousands of objects no longer costs the API hundreds of megabytes. No score changed: the six PDF accuracy gates pass on all 367 reference documents, and the child's result is identical to the in-process pipeline's. A PDF audit costs about half a second more. Also fixed: a URL fetch (approved hosts and the service token) never finished when the remote server answered "101 Switching Protocols"; it now fails at once. Also bounded: the Word, PowerPoint and Excel analysis process, which had a time limit but no memory limit (a crafted 45 KB `.docx` reached 1.0 to 1.6 GB), now has the same heap and resident-memory ceilings (`ANALYSIS.OOXML_WORKER_*`). The data-retention policy is v1.22: §§ 2 and 5 said pdf.js runs in the main API process.

### Notes

- Tests 5,539 across 313 files (API 2,903 · Web 2,461 · CLI 172).

## [1.182.0] - 2026-11-25

### Removed

- **The link option is removed: the site checks uploaded files only.** The home page's "check a document by link" field is removed, and `POST /api/analyze-url` is back to what it was before v1.180.0: an anonymous caller is refused any host that is not on the approved list of ICJIA and Illinois government sites. The field existed from v1.176.0 and was opened to any public website in v1.180.0; a red-team review that day found ten issues, all of which were fixed, and the owner then withdrew the feature altogether — a box that accepts any address is an invitation to mischief, and uploading does the same job. Removed with it: the any-host rate budget, the fetch gate and its four ceilings, the `URL_FETCH.ANY_HOST_*` and `RATE_LIMITS.urlAnyHost` settings, and the `onResolved` hook. Kept, because they also protect the approved-list and service-token paths: the private-address refusal no longer repeats a name or address and is indistinguishable from a missing name; local-only names are refused before any lookup; a remote host's status text is not relayed; IPv6 literals are classified properly and two translated ranges are private; the text for AI assistants marks wording quoted from a file as data. `?prefill=<url>`, which ICJIA's own tools use to open a document here, still works, and only for an approved host: for any other address the page sends nothing to the server and says to upload the file. The approved list stays in `audit.config.ts` (`URL_FETCH.APPROVED_HOSTS`).

### Notes

- Tests 5,526 across 313 files (API 2,894 · Web 2,461 · CLI 172).

## [1.181.3] - 2026-11-25

### Changed

- **One press to copy a shareable link; PDF/UA checkpoints as a row in the report.** Sharing a report is one press instead of two: the button is now "Copy shareable link", and pressing it saves the report, copies the link to the clipboard and shows it, with a line saying the link was copied. If the browser refuses the copy (some do once a network request has intervened), the link is still shown and the line says to press Copy. Nothing about when a report is stored changed: it is still saved only when the button is pressed, and the text under the button now says so. In the Visual report, the Matterhorn regrouping of a PDF's findings is a fourth row of "More in this report", titled "PDF/UA checkpoints (what PAC tests)"; it was a separate card below the rows with a toggle of its own. PDF reports only. The panel's introductory text is 14px instead of 12px.

### Notes

- Tests 5,571 across 313 files (API 2,915 · Web 2,484 · CLI 172).

## [1.181.2] - 2026-11-25

### Security

- **The link-check address limit reads addresses as numbers, not text.** A correction to the address-based ceiling added in v1.181.1, found by an automated review of that commit before any of these versions was deployed. The ceiling grouped an address into its network block by reading its text, and an IPv6 address has many spellings: one /64 could land in several buckets, and an address that only wraps an IPv4 one (IPv4-mapped `::ffff:a.b.c.d`, or 6to4 `2002:AABB:CCDD::/48`) was counted apart from the IPv4 address it reaches. Addresses are now parsed into numbers before grouping (`services/ipAddress.ts` `addressBlock`), both wrapped forms are counted as the IPv4 address inside them, and anything that is not an address shares one bucket instead of opening a fresh allowance. The parsing helpers moved out of `safeFetch.ts` into `ipAddress.ts`. None of v1.180.0, v1.181.0 or v1.181.1 was deployed.

### Notes

- Tests 5,566 across 313 files (API 2,915 · Web 2,479 · CLI 172).

## [1.181.1] - 2026-11-25

### Security

- **The link-check limit follows the server, not only the name.** One more fix completing the red-team review of check-by-link, found by an automated review of v1.181.0 before it was deployed. The hourly ceiling for fetches toward any one website was keyed on the name, and the caller chooses the name: any number of names pointed at one server each had a budget of their own, and the grouping of a name into a website is an approximation that did not group subdomains of some short two-letter domains at all. Every hop is now also counted, after its name is resolved, against the address block it connects to (an IPv4 /24 or IPv6 /64): 60 an hour across everyone (`URL_FETCH.ANY_HOST_MAX_PER_ADDRESS_PER_HOUR`, `chargeAnyHostAddress`, through a new `onResolved` hook in `safeFetch`). The name-based ceiling stays as well. Neither v1.180.0 nor v1.181.0 was deployed, so no version with this gap reached the public site. Also: the og:image carries the globe brand mark.

### Notes

- Tests 5,564 across 313 files (API 2,913 · Web 2,479 · CLI 172).

## [1.181.0] - 2026-11-25

### Added

- **A Security page; the red-team review completed with two follow-up fixes.** A new page, `/security`, lists every security review of the tool: the newest open, each earlier one a folded row with its version, date and scope. It draws the same entries with the same card as § 10 of the data policy, so the two cannot differ, and is linked from the footer and from the trust page. Two fixes complete the v1.180.0 red-team review; both were found by an automated review of the commit that carried the first six, and both were real gaps in those fixes. (A) The hourly ceiling for fetches to any one website counted only the address the caller typed, so a caller could name their own host and have it redirect to the site they meant to aim at; the ceiling is now charged on every redirect hop, per website (a host's last two labels, or three under a shared suffix such as `co.uk`). (B) A name that resolved to a private address was still answered with a different status (400) from a name that does not exist (502), so the pair of replies still told a caller which internal names the server's resolver knows, even though the message itself had been made generic; the two are now answered identically, and names that can only be local (`localhost`, `*.local`, `*.internal`, any single-label name) are refused before any lookup. v1.180.0 was never deployed, so no version with those two gaps reached the public site. Also: the fix line under each finding in the security log is larger (14px, not 12px).

### Notes

- Tests 5,560 across 313 files (API 2,909 · Web 2,479 · CLI 172).

## [1.180.0] - 2026-11-25

### Changed

- **Check a document on any public website by link; red-team review of the change, six findings fixed.** The home page's "check a document by link" field, and `POST /api/analyze-url` behind it, now accept a document on any public website. Until now an anonymous request was refused unless the host was on the approved list of ICJIA and Illinois government sites. The other three URL endpoints (`/api/audit-url`, `/api/audit-url-page`, `/api/bulk-from-inventory`) are unchanged and still require an approved host. Because the server now fetches an address a stranger chose, a link check to a host off the approved list is bounded: 20 an hour per IP (`RATE_LIMITS.urlAnyHost`); one at a time per IP; 4 in flight across everyone; 300 an hour across everyone; 30 an hour toward any one website; and a 30-second overall deadline instead of 60 (`URL_FETCH.ANY_HOST_*`, `services/urlAnyHostGate.ts`). The change was then attacked by an independent red-team pass, which found no Critical or High issue and six lower ones; all six are fixed in this release and each has a test (`redTeam20261125.test.ts` and the web suites) — see README § Security for each finding beside its fix. Also: a `?prefill=` link starts by itself only for an approved host, and otherwise fills the field and waits for the button; the text for AI assistants now says that wording quoted from the file is data, not instructions; under an open fix step the note about app versions is one folded line, "Fix steps last audited: November 2026"; the approved list moved to `audit.config.ts` (`URL_FETCH.APPROVED_HOSTS`); README § Security shows the newest review open and folds the earlier ones, and `pnpm release` keeps it that way.

### Notes

- Tests 5,546 across 312 files (API 2,902 · Web 2,472 · CLI 172).

## [1.179.0] - 2026-11-25

### Added

- **Live numbers on the home page; Data policy in the top navigation; a globe for the brand mark.** The home page's "What This Tool Does" section gains three tiles, in the same type and colour as the six already there: how many check-ups the tool has run (and how many in the last 30 days), how many self-checks the software runs before every release, and how many trap documents it judges correctly. The check-up count is live: the visitor's browser reads it from this site's own public `/status?format=json` after the page loads; the server render, and a visitor whose request fails, show the count recorded at the last release. The other two are the counts from the release's own test run (`scripts/brief-stats.json`) and change only when the code does. The top navigation gains a "Data policy" link to the data-retention page, and FAQs moves to the end, after Status, because it is the one link that leaves the site. The brand mark beside the site name is now a globe (outline, in the theme's primary blue) instead of a square. `rebuild.sh`'s post-deploy smoke checks now print the version the live site reports and compare it with the checkout (`✓ app version -> vX.Y.Z`); a mismatch is a failed smoke check.

### Notes

- Tests 5,516 across 310 files (API 2,880 · Web 2,464 · CLI 172).

## [1.178.3] - 2026-11-25

### Changed

- **Severity colours read red, yellow, green; a Start over button above the report; theme colours correct on server-rendered reports.** Minor is no longer blue. The severities now read as a traffic light: Critical red, Moderate gold, Minor a paler yellow, nothing to fix green — on the category bars, the fix-list numerals, the severity counts and the scoring rubric (dark theme `#fef08a`; light theme `#6b6000`, 6.37:1 on white). A "Start over — check another file" button now sits above every report on the results page, in both views; it replaces the small Reset button that sat among the hero's controls. Fixed, found while checking the new colour in a real browser: on a server-rendered report (the sample report, every shared report) a visitor whose saved theme was not the site default kept the OTHER theme's severity and grade colours for as long as the page stayed open, because they are inline styles and Vue does not repair an inline style that differs at hydration. On production that meant a visitor in light mode saw the dark palette on white — Moderate at 1.9:1. The same cause left the theme switch showing the wrong icon and label for those visitors. The first render now repeats what the server drew and the visitor's theme is applied on mount; verified with the default and the saved theme set opposite ways, no hydration warning. No scoring changed.

### Notes

- Tests 5,510 across 309 files (API 2,878 · Web 2,460 · CLI 172).

## [1.178.2] - 2026-11-25

### Fixed

- **The text for AI assistants lists every issue; passing categories are drawn in green.** The "For Use with AI Assistants" text counted only Critical and Moderate categories. A Minor category that lost points without a confirmed WCAG 2.1 failure was left out of the text, and when that was the only kind of issue the panel was hidden altogether. The panel also promised "Passing categories", which the text never listed. The text now carries a Minor count in its header; the failing categories sorted Critical, Moderate, Minor; a separate section for categories that lost points with no confirmed failure (labelled as recommended, never as failures); the scored categories that lost no points; and what the tool could not check, category by category and criterion by criterion, with an instruction not to report any of it as passing or as failing. Two requests were added at the end: say what you were actually able to inspect in the file (an assistant that can read only text and page images cannot see tags, reading order or alt text), and explain how to check each unchecked item by hand. The priority request now covers every severity instead of "the Critical items". A finding whose quoted alt text carries blank lines stays on one line. Also: in "Where the points went", a category with nothing to fix draws its bar and status in green instead of grey, which read as "not scored"; grey is kept for the categories that really are not scored. No scoring changed.

### Notes

- Tests 5,506 across 308 files (API 2,878 · Web 2,456 · CLI 172).

## [1.178.1] - 2026-11-25

### Fixed

- **Report dates agree between server and browser; follow-ups to the new look.** A server-rendered report (the sample report, every shared report) wrote the document's Created and Last Modified times, and a shared report's "Shared on" date, in the server's time zone, and the browser then re-wrote them in the reader's — Vue reported the difference as a hydration mismatch on every such page, and a report shared in the evening, US time, briefly showed the next day's date. The first render on both sides now uses UTC and says so ("June 22, 2023 at 11:32 AM UTC"); once the page has mounted the date is shown in the reader's own time zone, as before. Verified with the server's clock set to UTC and the browser in America/Chicago: no mismatch warning, and the date settles on local time. Also in this release, already on the site since the v1.178.0 follow-up commits: a real gutter between the verdict strip and the "What it cannot check" block; the note under an open fix step is 14px instead of 11px, and the WCAG chip beside it 12px instead of 10px; the og:image draws the grade block as the report does (white letter on the brand blue). CI: `actions/setup-node` 7.0.0 → 7.1.0 and `pnpm/action-setup` 6.0.10 → 6.1.1, in every place both workflows use them, each pinned to the commit its release tag resolves to. README: new screenshots of the home page, the trust page and the report's check-by-hand section, and the three status-page screenshots retaken after the redesign with their descriptions rewritten.

### Notes

- Tests 5,502 across 308 files (API 2,878 · Web 2,452 · CLI 172).

## [1.178.0] - 2026-11-25

### Changed

- **A new look, and a report that leads with the answer.** The whole site has a new visual design ("Plakat": one heavy grotesque typeface, square corners, a single blue field), and the Visual report has been rearranged so a first-time reader meets things in the order they need them. The report now opens with the verdict as the largest text on the page and one plain sentence counted in fixes ("4 fixes needed to meet WCAG 2.1 A/AA."). The fix list follows in the wide column with every step closed, beside "Where the points went" — the category bars, problems first, each linked to its fix. One amber section then holds the checks only a person can do, and the reference material (document details, source-document advice, best practices, veraPDF's verdict) is folded behind one-line rows. No scoring changed: the same file gets the same grade. Also: the top navigation collapses behind a Menu button below 768px and gains a Technical link; text links are underlined in both themes (in light mode the link colour and body text measured 1.1:1 against each other, so colour alone did not mark a link); a finished report no longer shows the home page's explanatory sections beneath it; Reset, the site title and "Analyze More Files" return to the top of the home page; the automatic-repair panel says what it is and what its button does; several light-mode contrast failures on the report were fixed (two action-plan headings at about 2.2:1, the WCAG reference chip at 2.63:1, the manual-check captions, the repair panel's label); the og:image was redrawn. The grade display is now a block in the brand colour, so the grade's colour is carried by the verdict line and the category bars rather than by the letter.

### Notes

- Tests 5,498 across 307 files (API 2,878 · Web 2,448 · CLI 172).

## [1.177.0] - 2026-11-24

### Changed

- **the report acts on finding codes, not on wording; weekly live-site check.** The open items from the 2026-11-24 review. (1) THE REPORT DECIDES BY CODE. Fix-time estimates, action-plan steps and best-practice rows used to recognise a finding by running regular expressions over its English wording, so rewording a finding in the engine could silently change a plan step. They now decide by the finding's structured code (`apps/web/app/utils/findingMatch.ts`, 127 rules covering 169 codes) and use the wording test only for a report that carries no codes, which is how reports saved before v1.176.0 render unchanged. Proven on every control document: 367 analysed files, 355 plan steps and 5,838 best-practice verdicts, zero differences before and after, and zero between the code path and the wording path. `findingCodeParity.test.ts` (81 tests) keeps it that way and checks every rule-to-code pair against the engine's own source text. No score, grade or report wording changed. (2) A not-applicable Heading Structure now says why (no headings and no visible section headings were found) in place of a generic sentence, in the report and every export. (3) `.github/workflows/prod-sentinels.yml` runs the three live-site sentinel uploads every Monday and on demand, so a server that drifts between deploys is noticed. (4) `pnpm exec a11y-audit` works from the repository's top folder (the CLI is a root dev dependency). (5) Three dependency overrides for packages no longer installed at all (js-yaml, lodash, ip-address) are removed. (6) The trust page's timeline is brought up to v1.176. (7) `docs/database-backups.md` records the owner's decision that both backup layers stay in one DigitalOcean account, with a daily backup taken by hand. Considered and not changed: the 'checks a subset' box stays directly under the grade and 'About this document' stays above the action plan; both placements are deliberate.

### Notes

- Tests 5,493 across 306 files (API 2,878 · Web 2,443 · CLI 172).

## [1.176.2] - 2026-11-24

### Fixed

- **the web-server log is described as it really is; repaired files pass straight through the web server.** The web server's live configuration was read line by line (`sudo nginx -T`, 2026-11-24) and compared with the published data-retention policy and the repository's reference copy. Three things followed. (1) POLICY CORRECTION, v1.21: the policy said nginx logs every request's IP address, path and browser for about 52 days. This site has `access_log off`; what is recorded is the nginx error log (only when nginx itself reports a problem) and the server-wide access log for requests to the http:// or www. address that are only redirected. Sections 7, 8a and 14 now say exactly that, and the retention wording follows the real logrotate rule (52 rotations, rotated only on a day with new lines). (2) FIXED: nginx buffers proxied responses by default, so it took the whole repaired PDF from the API at once; the API counted the transfer complete and deleted the file while the browser was still receiving it, and nginx could write a temporary copy of its own. The download now sends `X-Accel-Buffering: no`, so the transfer ends when the person's does and nginx writes no copy. (3) The owner changed the live nginx configuration the same day: `proxy_request_buffering off` on /api/ (uploads no longer pass through an nginx temporary file), each security header sent once, and a 90 s read timeout on the web app. `ops/nginx/audit.icjia.app.conf.example` is now a copy of that live file rather than a reconstruction, and its test pins the logging and buffering lines the policy depends on.

### Notes

- Tests 5,391 across 304 files (API 2,878 · Web 2,341 · CLI 172).

## [1.176.1] - 2026-11-24

### Security

- **The repair worker's error output has a size limit.** v1.176.0 began sending the automatic-repair worker's error output to the application error log, so that a worker that fails while starting leaves a trace. That output went to the log through a raw file descriptor, which does not pass through the log's per-day size limit. The worker now limits itself: `apps/api/src/jobs/stderrCap.ts`, imported first by the worker, stops its error output after 64 KB per job with one notice line. Found by the security review of the v1.176.0 commit and fixed before v1.176.0 was deployed. `rebuild.sh` also now re-registers the PM2 processes when the shutdown timeout in `ecosystem.config.cjs` differs from what PM2 holds (shipped in the v1.176.0 commit; recorded here).

### Notes

- Tests 5,388 across 304 files (API 2,875 · Web 2,341 · CLI 172).

## [1.176.0] - 2026-11-24

### Added

- **Whole-app review: larger batches, check by link, before-and-after, sample report; restarts and downloads made safe.** A fresh review of the whole application and the changes that came out of it. New for visitors: batches of up to 25 files with a summary table and a CSV download; a 'check a document by link' field on the home page; a before-and-after comparison when a fixed file is checked again; and a sample report at /sample-report. The What's New banner is now two sentences at most (enforced by a test). Fixed: the API now shuts down gracefully instead of dropping audits in flight; temp copies of PDFs live in a dedicated owner-only folder that is purged at start and swept by age; a HEAD request or an interrupted transfer no longer uses up the one-time download of a repaired PDF; repairing one file of a batch can no longer carry another file's title; password-protected PDFs are reported as such on every path; URL audits return the same errors as uploads. The site's own accessibility: a skip link, announcements and focus handling on the repair page, a named modal close button, print rules that hide site chrome, a global reduced-motion rule, landmarks and contrast on /status, and a heading-order fix on /technical-details. For integrators: every error body carries a stable `code`, `GET /api/openapi.json` describes the API and is test-pinned to the mounted routes, responses carry `X-Request-Id`, and every finding now has a stable machine-readable code (`findingDetails`) beside its unchanged text, with `schemaVersion` and `engineVersion` on results. The command-line tool accepts folders and globs, writes JSON, NDJSON, CSV, JUnit and SARIF, gates on score, severity, conformance or a baseline, and uses distinct exit codes. Tooling: `pnpm release`, `pnpm e2e` (a real-browser upload plus axe on every page, also in CI), a version-sync test, automatic rollback in `rebuild.sh`, a runbook, an nginx template, and a backups document that states both layers. No document's score changed: the score ledger (369 rows) and all eight accuracy gates are unchanged.

### Notes

- Tests 5,380 across 303 files (API 2,867 · Web 2,341 · CLI 172).

## [1.175.6] - 2026-11-18

### Changed

- **Larger text on /data-retention and /technical-details.** Several readers said these pages were very small and hard to read. Both pages now set their small text larger: 12 → 14 px, 14 → 16 px (most body text), 16 → 18 px. Tailwind sizes text through theme variables, so a `.reading-page` wrapper on each page redefines them for that page only; the audit page and reports are unchanged. Fixed pixel sizes that would have escaped the wrapper (11 px table labels and key-fact captions, 10 px § 10 badges, one 9 px diagram label) now use the scaled size. Long inline code names wrap instead of pushing the page wider than a phone screen. Checked at 375 px and 1280 px. Pinned in `readingPageFontSize.test.ts`.

### Notes

- No scoring or security change. Tests 4,837 across 275 files (API 2,655 · Web 2,085 · CLI 97).

## [1.175.5] - 2026-11-18

### Changed

- **/technical-details opens expanded.** The page exists to be read, but its content sat inside a closed "Technical Details" section, so a visitor saw only a one-line heading. `TechnicalExplainer` takes an `open` prop; the standalone page passes it, and the audit page's copy below the tool stays closed. A reader can still close it. Pinned in `technicalDetailsSync.test.ts`.

### Notes

- No scoring or security change. Tests 4,833 across 274 files (API 2,655 · Web 2,081 · CLI 97).

## [1.175.4] - 2026-11-18

Landing-page banner only.

### Changed

- **The banner now sums up today's review instead of announcing web-page checks.** The previous entry said "Web-page checks work again", which meant nothing to a visitor: the web-page check (`POST /api/audit-url-page`) is a service for automated tools such as the fleet audit, reached through the API, and the site has no button for it. The new entry lists today's visitor-facing changes (fix steps re-checked, stricter scoring, "Likely, please verify", repair asks for title and language, security review fixed) and says in one sentence that the API's web-page check had stopped working for about a week and is fixed. It links to the full list of updates. The web-page fixes stay recorded in v1.175.1–v1.175.3 here, in README § Security and in § 10.

### Notes

- No code, scoring or security change. Tests 4,832 across 274 files.

## [1.175.3] - 2026-11-18

Web pages that load their content after they open are audited complete again. **Deploy this** (it includes v1.175.2).

### Fixed (finding with its fix)

- **Single-page sites were audited nearly empty (since v1.174.0).** Finding: v1.174.0 sent every request to another host through the server's own pinned download path, and allowed only GET and HEAD that way, on the belief that a page audit never needs to POST elsewhere. ICJIA's single-page sites load their content with GraphQL POSTs to another host (`agency.icjia-api.cloud`, `researchhub.icjia-api.cloud`), each preceded by a browser CORS check (OPTIONS). Both were blocked, so icjia.illinois.gov rendered about 520 characters instead of about 6,500 and lost its `<h1>`: the live check gave 98/A with a false "page has no level-one heading". Siteimprove, which sees the full page, did not report it. Static sites such as r3.illinois.gov were unaffected. Fix: a page's POST and the OPTIONS check before it now go through the same pinned path as everything else — every address checked, the connection pinned to it, request body at most 256 KB, only the content-type, accept, origin and CORS request headers forwarded (never cookies or authorisation), never redirected, and never for a POST that would navigate the page. The real API server's CORS answer still decides what the page may read. Every other method is still refused. Now: icjia.illinois.gov 100/A with its `<h1>`; icjia.illinois.gov/about 100/A; r3.illinois.gov unchanged at 100/A.
- **After deploying,** re-run any page audit made today with `force: true`; the stored 98/A for icjia.illinois.gov is replaced by the newest one.

### Notes

- New `safeFetchDataRequests.test.ts` (real sockets) and handler tests; they fail on v1.175.2. Tests 4,832 across 274 files (API 2,655 · Web 2,080 · CLI 97).

## [1.175.2] - 2026-11-18

Completes v1.175.1. v1.175.1 was never deployed. Superseded by v1.175.3 for deployment.

### Security (finding with its fix)

- **P2 / fixed — the scanner's exemption could be imitated (found by an automated review of the v1.175.1 commit, before deployment).** Finding: v1.175.1 let the popup guard leave open "one tab with no opener" while axe ran. A checked page can open a no-opener tab with a scripted click on a `target="_blank" rel="noopener"` link; inside that window, its tab would have been left open with request filtering but without the in-page hardening, so it could have opened a WebSocket, which the request filter does not see. Fix: the exemption is now by identity. For the axe call only, `browser.newPage` is wrapped and the exact page it returns is recorded; every new page is guarded, then closed unless it IS that page and still at `about:blank`. Every other new page now also gets the in-page hardening (no WebSocket, service workers, …) as well as the request filter before it is closed.
- New unit test: a blank, no-opener tab the site opens first, inside the window, is closed while axe's own page stays open. It fails on v1.175.1.

### Notes

- Tests 4,822 across 273 files. Real audit of icjia.illinois.gov completes locally (98/A).

## [1.175.1] - 2026-11-18

Page audits work again. Superseded by v1.175.2 before deployment.

### Fixed (finding with its fix)

- **Every fresh web-page audit failed (since v1.168.0).** Finding: the popup guard added in v1.168.0 closes any new browser tab that is not the audited page. axe-core finishes every scan in a blank tab it opens itself, so the guard closed that tab too and the audit failed with "Target closed" (the API answered 502 "Page audit failed"). Only page reports saved before v1.168.0 were ever served. Found on the live server today by forcing a fresh audit of icjia.illinois.gov; earlier I had wrongly put the same local failure down to this Mac's Chromium. Fix: during the axe call only, one tab with no opener (a tab our code opened, not one the page opened) is guarded but left open. A tab the audited page opens is still always closed. If a page ever claimed that allowance first, axe's tab would be closed and the audit would fail, so the result is a failed audit, never an unguarded tab.
- **Why the tests missed it.** The page-audit wiring test replaced axe with a fake. The new `pageAuditAxeOwnPage.test.ts` runs a real Chromium and the real axe scanner (no network), and fails on v1.175.0.
- Two outdated notes now name their fix: the code comment and the v1.168.0 README entry still listed second-hostname DNS re-resolution as open; v1.174.0 fixed it.

### Notes

- Tests 4,822 across 273 files (API 2,645 · Web 2,080 · CLI 97). No scoring change; every gate green.

## [1.175.0] - 2026-11-18

Decisions 2, 3, 4 and 9 from the 2026-11-18 review.

### Changed — scoring

- **Hiding content is not rewarded (decision 2: "stricter and explanatory is better than rewarding").** A PDF whose tag structure holds no content and marks every image as an artifact now scores alt text 0 and reading order 0, each with an explanation, instead of dropping both out of the average. The ILHEALS "remediated" copy goes from 60/D to 45/F, below its 50/F untagged original. One other real file, whose whole tag structure is one empty element, goes from 45/F to 35/F. The verdict names 1.3.2 (confirmed) and 1.1.1 (likely).
- **Excel (decision 3).** Sheet Names is reported, not graded (weight 0; it only ever scored a constant 100). Table Markup is not assessed when a workbook has no defined table, instead of a free 100. Excel: 6 scored categories. No Excel grade moved in the test set.

### Changed — reports

- **"Likely — please verify" (decision 4).** Failures judged from how text looks (heading look-alikes in PDF, Word and PowerPoint, and hidden images in an empty tag structure) are labelled as likely in the verdict list, the exports and the two-standards strip, and the summary counts them apart from confirmed failures. They still count in the score.
- **Office missing title (decision 9).** Still caps at C. The finding now says why a title matters: NVDA and JAWS read an Office file's name, not its Title, while it is open, but the Title becomes the title of a PDF or web page made from it, and the Access Board's ICT baseline requires it. One-minute fix, Windows and Mac paths given.
- The Excel note under the grade says which checks are reported but not graded.

### Notes

- Tests 4,817 across 272 files (API 2,640 · Web 2,080 · CLI 97). Ledger re-blessed (3 documents, all intended and checked by hand); every gate green.

## [1.174.1] - 2026-11-18

Completes v1.174.0. **v1.174.0 was never deployed; deploy this instead.**

### Security (finding with its fix)

- **Unbounded page-audit downloads — fixed.** Finding (automated review of the v1.174.0 commit): files a checked page loads from other hosts were now downloaded into the API's memory with a per-file cap but no limit on how many or how many at once. Fix: a per-audit budget — 6 at a time, 300 in all, 32 MB reserved before each download starts — so the whole server is bounded at 64 MB for page audits. Two live state sites still render completely.

### Notes

- Tests 4,807 (API 2,632 · Web 2,078 · CLI 97). No score changed.

## [1.174.0] - 2026-11-18

Decisions 5, 6, 8 and 11 from the 2026-11-18 review, and the last security finding closed.

### Security (each finding with its fix)

- **Page audit, second hostname — fixed.** A file a checked page loads from a second hostname was address-checked by the server, then looked up again by the browser, so a rebinding name could reach an internal address. **Fix:** the browser connects only to the page's own host; every other file is fetched by the server (`safeFetch`: every address checked, connection pinned, redirects re-validated, 10 MB cap, GET/HEAD only) and handed to the browser.
- **IPv6 pin unreadable — fixed.** A page whose host resolved to IPv6 first failed to load. **Fix:** IPv6 addresses are bracketed in the browser's resolver rule.
- **§ 10 severity legend** no longer describes P0 as "the system is broken right now"; each level now says how it is handled, and the v1.173.5/v1.173.6 entries pair every finding with its fix.

### Changed — remediation (decision 5)

- **Title and language step.** The repair form asks for the document title and language, prefilled from the PDF; qpdf writes them with "show the title" (DisplayDocTitle) into the repaired PDF. Title/language is the most common failure (56 of 80 failing files in the test set) and auto-tagging never set it. Checked with the real analyzer on a control: title/language goes to 100.
- **Per-category guard.** A repair is thrown away if any category scores lower, a scored category can no longer be checked, or a WCAG criterion fails that the original passed — not only when the total drops.
- **No more "F → A".** The landing tile now says "Auto-tag" and what the step can and cannot do.

### Changed — reports

- **B is "Almost there", not "Good"** (decision 6): every B has at least one WCAG failure, and its header already said "fix recommended before publishing". The HTML export's label now comes from the shared grade table.
- **A note under the letter grade says what this format's grade covers** (decision 8): contrast is not in a PDF's grade and is in Word, PowerPoint and Excel grades; Excel's language half is not checked. Visual and Detailed views both.
- **Status page re-audit summary counts only changed files** (decision 11): a document is re-checked only when its content fingerprint changed between audits.

### Policy

- Data retention policy v1.19 (§ 3 metadata step and guard, § 8a working files, § 9 guard, § 14 entry). The file-writer gate added in v1.173.4 caught the new step's working files on its first real use.

### Notes

- Tests 4,803 across 269 files (API 2,628 · Web 2,078 · CLI 97). No score changed; gates re-run.
- `pnpm audit --prod`: unchanged (3 high, one unpatched build-time advisory, not shipped).

## [1.173.6] - 2026-11-18

Completes v1.173.5's ZIP fix. **v1.173.5 was never deployed; deploy this instead.**

### Security

- **The ZIP entry pre-check could be bypassed (High).** An automated review of v1.173.5 found the byte walk differed from JSZip in three places — it looked for the end record only in the last 64 KB, expected the zip64 locator at a fixed spot, and measured the prepended-data shift from the wrong record — and let the file through whenever it gave up. A 20,000-entry package with 70 KB of junk appended passed. The walk now follows JSZip 3.10.1 step for step and refuses any package it cannot read (JSZip rejects every one of those anyway).

### Notes

- New differential test: eight archive shapes, each run through the walk and JSZip; counts must agree, and every refusal must be a file JSZip rejects. Four tests fail on v1.173.5.
- Tests 4,766 (API 2,606 · Web 2,063 · CLI 97). No score changed; gates re-run. `pnpm audit --prod`: unchanged.

## [1.173.5] - 2026-11-18

Security release from the 2026-11-18 adversarial review, plus three copy corrections. Full technical write-up: README § Security, v1.173.5.

### Security

- **A ZIP with a huge number of entries could restart the API (High).** The entry cap ran only after JSZip had built an object per entry, in the API's main process. The count is now read from the raw bytes first (`countZipEntriesFromBytes`, mirroring JSZip's own central-directory walk, zip64 included) and the upload refused before JSZip runs. The reviewer's 290,000-entry file: 676 MB → 122 MB peak, refused in milliseconds.
- **100 uncollected uploads locked everyone out for 10 minutes (Medium).** A full progress-job store now evicts its oldest finished, uncollected jobs; running jobs are never evicted.
- **Chromium got the API's secrets (Low).** The page audit now launches it with the same stripped environment as every other child process.
- **Ports (Low).** URL fetches accept only 80 and 443, and fetch errors no longer quote the raw connection message (which told an open port from a closed one).
- **`/status` could be made to read "unknown" (Low).** One shared result for at most 5 seconds; concurrent requests share one probe.
- **Reserved addresses (Info).** `isPrivateIP` parses IPv6 properly and covers CGNAT, documentation ranges, every IPv4-mapped spelling, IPv4-compatible, NAT64, 6to4, Teredo and site-local.
- **Page audit, second hostname — fixed in v1.174.0.** A page's file on a second hostname was address-checked by the server and then looked up again by the browser, so a rebinding name could reach an internal address (needed control of a page on an allowed site, or the privileged token). Fix: the browser now connects only to the page's own host; every other file is fetched by the server and handed to the browser.

### Fixed — copy

- README: "WCAG 2.2 AA (superset of 2.1 AA)" → WCAG 2.1 AA, the version the laws name and the only one the grade measures.
- README: best practices "40 — 19 for PDF, 21 for Office" → 43: 21 for PDF, 22 across Word, PowerPoint and Excel (the catalog's own count).
- Trust brief: veraPDF runs on every **PDF** report, not "every single report" — Word, PowerPoint and Excel files are judged by our checker alone.

### Notes

- Tests 4,756 across 265 files (API 2,596 · Web 2,063 · CLI 97); 49 new, and each fix's tests fail on v1.173.4.
- No score changed; all accuracy gates re-run.
- `pnpm audit --prod` (2026-11-18): 3 high, the same unpatched `picomatch` advisory, accepted.

## [1.173.4] - 2026-11-18

Today's review, second half: the data-retention policy checked against the code, and every "reviewed on" date brought current.

### Fixed — the data-retention policy (v1.17 → v1.18)

- **§ 8a said saved reports record headings as levels only.** They quote heading text (an outline of up to 40 headings, 80 characters each), which § 8 already listed. § 8 and § 8a now also name the other short strings a saved report can quote: slide titles, worksheet and table names, and up to five short lines styled to look like headings.
- **§ 8a's list of files the server writes** predated three: the daily activity file and the error log (v1.88.0, both already in § 7 with their retention) and the secret key that seals shared reports (v1.168.0). None holds document content.
- **§ 3 did not describe the remediation queue** (v1.168.0). When both slots are busy an upload waits on disk for its turn, at most 10 minutes, then the sweep fails the job and deletes and verifies the file — still inside the 30-minute limit.
- **Dates:** "Last updated" 2026-11-18; § 8a "re-verified 2026-11-18 against tool v1.173.4"; the § 7a verdict re-dated after checking migrations 14–18 add no identity column; § 14 gains the v1.18 entry saying exactly which sections were checked.

### Changed

- The PowerPoint "no slide title" advisory said "View → Outline"; it is "Outline View" (missed in v1.173.3).
- **What's New:** today's entry now covers both reviews, the fix steps and the policy, and links to the policy's change log.

### Notes

- Nothing new is collected or kept, and no retention period changes. Every period in § 7 and every limit in §§ 2 and 9 was checked against `audit.config.ts`.
- No score changed (gates re-run). Tests 4,707 across 261 files (API 2,552 · Web 2,058 · CLI 97); five of the new file's seven tests fail on policy v1.17.
- `pnpm audit --prod` (2026-11-18): 3 high, the same unpatched `picomatch` advisory.

## [1.173.3] - 2026-11-18

The fix steps, re-checked. The last check of the menu paths in the fix steps was in August, and it covered Word and Acrobat only. Every Microsoft and Adobe menu path was checked again on 2026-11-18 against the vendors' own help pages.

### What changed at Microsoft and Adobe since August

- **Very little.** Microsoft 365 (now Version 2611 on Windows, 16.115 on Mac) and Acrobat (now 26.003.22110) shipped bug fixes only; Adobe's accessibility help pages are unchanged since February. **InDesign 2027 (v22.0)** shipped in November, and InDesign 21.5 (July) added header *columns* for tables.
- Office LTSC 2021 support ended on 2026-10-13, so Office 2024 is the only supported version that still says "Edit Alt Text".

### Fixed — wrong steps

- **Excel was told to use Review → Language → Set Proofing Language.** Excel has no such command and stores no language. The workbook steps now ask for the title only, and a PDF made from Excel whose only problem is its language gets the Acrobat route alone (an empty source list now means "no source route").
- **Unhiding a slide said "right-click the slide → Hide Slide".** It is Unhide Slide.
- **The PowerPoint Selection Pane advice made the title read last.** The pane lists shapes in reverse reading order, so "reorder so the title reads first" sent people to drag it to the top. Every surface now says to drag the title to the bottom, and names the Windows Reading Order pane (top-down) as the other route.
- **PowerPoint tables: "mark the top row's cells as headers"** pointed at a control that does not exist; the Header Row checkbox is the whole fix.
- **Acrobat's "File → Organize Pages → Split"** (too-large error) is wrong in both interfaces: now All tools → Organize pages → Split, and Save as Other names the ☰ Menu on Windows.
- **The remediation result page named "Accessibility → Accessibility Checker"**, which is neither interface's path.
- **"PowerPoint uses its presentation-wide default language setting"** described no real menu; it now gives Outline View + Set Proofing Language.

### Changed — stale or contradictory steps

- Classic-only Acrobat paths gained the current path: `File → Properties` (seven PDF/UA hints, the DisplayDocTitle finding, the password message) and `Print Production → Preflight` (six hints). The PDF/UA tab-order hint named a "Make accessible workflow" that Adobe's pages do not document; it now gives the checker's Tab order → Fix and the Page Properties route.
- **Fonts no longer contradict each other.** One card said fonts "cannot be embedded after the fact in Acrobat"; five others offered Preflight's "Embed missing fonts". Both now say: Preflight can embed a font that is installed on your computer; otherwise re-export with embedding on. The non-existent "→ Fix →" step is gone.
- Table Scope: the remediation page and the "Table editor shortcut" line now reach the Table Editor through the Reading Order tool, as Adobe documents. Page Thumbnails panel path names the ☰ Menu on Windows.
- PowerPoint: "View → Outline" → "View → Outline View"; slide-title steps add the Accessibility ribbon's **Set as Slide Title**. Excel alt text adds "(or mark it decorative)". Links: "Edit Hyperlink" in Word, "Edit Link" in PowerPoint and Excel.
- InDesign table steps add **Convert to Header Columns** (21.5+) for row labels.
- **The version note on every fix card** now names Word, PowerPoint and Excel (Windows Version 2611; Mac 16.115), Acrobat 26 and InDesign 2026–2027; says Office paths are written for Windows and gives the two Mac differences; and the support line asks for current Microsoft 365, not just "Word and Acrobat".

### Notes

- Analyzer finding sentences are frozen into stored reports at audit time, so reports saved before this release keep the old wording until the file is audited again. The version note is drawn live, so it updates everywhere.
- **No score changed.** All eight accuracy gates re-run (analyzer text changed): no score moved; ledger 369, traps 249 unchanged.
- Tests 4,700 across 260 files (API 2,552 · Web 2,051 · CLI 97). The new `fixStepAccuracy2026_11.test.ts` fails on v1.173.2's strings.
- `pnpm audit --prod` (2026-11-18): 3 high, the same unpatched `picomatch` advisory accepted in v1.173.2.
- Full record: `docs/fix-step-accuracy-2026-11.md`.

## [1.173.2] - 2026-11-17

The icons beside each finding. A user checking a 79/C report asked whether a report line had been marked as a second failure; it had not, but the question led to a real defect in the downloadable HTML report.

### Fixed — the HTML export's finding marks

- **The HTML export no longer puts a green tick on a failure.** It chose each line's mark by guessing from words in the line: "found", "present", "all " or "declared" gave a green ✓, and "no ", "missing" or "not found" gave a red ✗. The analyzer's own failure sentences tripped it. "All N characters of text sit outside the structure tree" (a critical failure) and "Only N characters of extractable text were found" got green ticks, as did "Language declared as "xx" — this is not a usable language code" and "MarkInfo present but /Marked is not true". The one failure that held a Word-made report at C ("7 line(s) are formatted to look like headings … but are tagged as ordinary paragraphs") got a grey dot. The export now uses the live report's rule, from one shared function (`findingMark` in `utils/findings.ts`): fix steps get ▸, measurements and not-scored notes get •, technical signals get a plain ·, and every other line gets its category's mark. The live card's category mark (`categoryMark`) moved into the same file so the two cannot drift apart.

### Fixed — the live report

- **"Found 26 heading tags with logical hierarchy" no longer wears a ✗.** The heading card marks its lines from the category score, so a card held at 60 by untagged look-alike headings also put a ✗ beside the count of the headings that *are* tagged, which reads as a second failure. That count (PDF) and Word's "N real heading(s) found." are now neutral measurement lines. Their wording is unchanged: the best-practices rows match it word for word.

### Notes

- **No score, grade or finding changed.** Only marks beside lines. No analyzer code changed, so the accuracy gates were not re-run for this release; ledger 369 and traps 249 are unchanged.
- Tests 4,693 across 259 files (API 2,552 · Web 2,044 · CLI 97). The new export test fails on v1.173.1's code.
- `pnpm audit --prod`: **3 high**, all one advisory, GHSA-fc5q-39xc-vjpf (`picomatch` ≤ 4.0.7, ReDoS through repeated extglobs). GitHub widened its range on 2026-11-17 and **no fixed version exists**. `picomatch` comes in through Nuxt's build tools (`vite`, `vue-tsc`, `unstorage`'s `anymatch`) and matches patterns the project's own config writes. It is not in the built server (`apps/web/.output` contains no copy) and the API does not depend on it. Accepted until a fix is published. `pnpm audit` (full): the same 3.

## [1.173.1] - 2026-11-16

Dependency release for the build and test tools. `pnpm audit --prod` has read 0 since v1.172.2; the full audit, which also covers tools that never ship, read 31. It now reads 0 as well.

### Security — development tooling only

None of these packages is in the built server. They run on a developer's machine and in CI.

- **vitest 3.2.6 → 4.1.12** (with `@vitest/coverage-v8` and `@vitest/mocker`), in all three apps. Closes the two critical `tinypool` advisories (prototype-pollution gadgets in the worker pool), the `vitest` and `@vitest/mocker` advisories, and the `glob` / `minimatch` pair that came in through the old coverage reporter's `test-exclude`, which vitest 4 no longer uses. No backport exists for vitest 3. All 4,687 tests pass on it; the one change needed was a type annotation in a single test (`download.test.ts`), because vitest 4 types a bare `vi.fn()` more loosely. Coverage reporting still runs.
- **happy-dom 20.8.9 → 21.0.4** (three advisories, two high: SSRF through iframes and stylesheet links in the test DOM).
- **sharp 0.35.3 → 0.35.5** (two high, in its bundled `librsvg` and `libheif`). Used to render the social card.
- **@vue/test-utils 2.4.6 → 2.6.0**, which moves to `js-beautify` 2 and so drops the last `glob` 10 and `minimatch` 9.
- **Overrides raised:** `dompurify` to `^3.4.17` (five advisories, one critical, under `mermaid`), `vite@7` to `^7.3.7` (five), and a new `katex` `^0.18.2` (one, under `mermaid`).

### Notes

- `pnpm audit`: **0** (was 31: 3 critical, 7 high, 15 moderate, 6 low). `pnpm audit --prod`: **0**, unchanged.
- The audit engine's own dependencies did not move (`pdfjs-dist` 4.10.38, `fast-xml-parser` 5.12.0, `jszip` 3.10.1), so no score can have moved; every gate ran anyway. Ledger 369, traps 249, tests 4,687 unchanged.
- No application or scoring code changed. `mermaid` stays at 11.17.2: the diagram generator was re-run to confirm it still works, and its output was discarded.

## [1.173.0] - 2026-11-16

PowerPoint's shaded colours are computed. This is the second half of the question deferred on 2026-10-06 (the see-through half shipped in v1.172.0), decided the same day.

### Changed — scoring (PowerPoint)

- **"Lighter / darker NN%" is computed (user decision).** PowerPoint writes "Accent 1, Darker 25%" as the accent colour with `lumMod 75000`, and "Lighter 40%" as `lumMod 60000` + `lumOff 40000`. Both change the colour's lightness in HSL and leave hue and saturation alone, so the result can be worked out. Since v1.166.0 any colour carrying a modifier was unknown; text on a darker band, or text in a lighter shade, was never judged. `colourOf` in `pptxService.ts` now applies `lumMod` and `lumOff` in the order written, wherever a colour is read: text, shape fills, slide backgrounds, highlights and theme fills. A shaded fill that is also see-through is shaded first and then blended.
- **Checked against PowerPoint's own palette.** For the Office theme's Accent 1 (#4472C4) the five shades PowerPoint offers are #2F5597, #1F3864, #8FAADC, #B4C7E7 and #DAE3F3. The computed values land within one step per channel of all five; a test pins each.
- **One step either side.** A computed channel rarely lands on a whole number and programs round differently: "Darker 50%" is #1F3864 in PowerPoint where the arithmetic gives 32.0, not 31, for the first channel. Every computed colour therefore carries the darkest and lightest it may be drawn as, and a run is counted only when pass or fail holds across that range. The range now lives in one per-analysis store shared with see-through blends (`AsyncLocalStorage`, so two analyses running at once cannot read each other's).

### What stays unknown, by design

- `tint`, `shade`, `satMod`, `hueMod` and every other modifier, alone or beside `lumMod`. They are different arithmetic and are not guessed at.
- A see-through TEXT colour.
- A modifier written after the opacity, which is not a form PowerPoint writes.

### One real document moved, and why

- **A staff-survey deck in the test set: contrast 100 → 85, grade unchanged.** Slide 13 is filled "Accent 5, Darker 50%" (dark navy, #1F4E79) and carries two lines of red text, 28 and 24 point, directly on it: 2.17:1, under the 3:1 that large text needs. Rendered and confirmed by eye: red on navy. This is a real failure that was invisible while shades were unknown. The deck's only failures are those two lines. White titles on a "Darker 25%" band, the shape that deck has six of and that v1.166.0 stopped failing by declining to guess, are checked and pass in trap 219, which copies it.
- No other real document changed score.

### Notes

- **Traps 249 (was 246): 135 PDF + 114 Office.** 247: red text on a slide shaded 50% darker must fail, against a navy within one step of PowerPoint's. 248: white text on the same shade must be checked and pass, and may never score below 247. 249: a tinted colour must stay unchecked. Trap 219 (white titles on a darker band) keeps its file and its 100, with a new truth: the titles are now checked, not skipped. Sabotage-tested: 247 and 248 fail on the previous code; 249 fails when tint is treated as lumMod.
- Two tests that pinned "a shaded colour is unknown" (the v1.166.0 rule) now assert the computed colour. What they guarded against, reading the shading off, is unchanged.
- Report wording follows: the contrast explanation says a lighter or darker shade is computed, and no longer lists shaded fills among what is not assessed.
- **README brought current** in this release: the social card is first, the version and test badges were 21 releases stale (1.152.0, 3,541 tests), the per-file test tables were missing 37 files and had 11 stale counts, and the ledger row count was stale.
- Ledger 369 (was 366), re-blessed in this commit. Tests 4,687 across 259 files (API 2,552 · Web 2,038 · CLI 97).
- `pnpm audit --prod`: **0**, unchanged from v1.172.2.

## [1.172.2] - 2026-11-16

Dependency release. Closes the one advisory `pnpm audit --prod` still reported.

### Security

- **GHSA-mjrq-cffv-q4qc (moderate), `@nuxt/schema` below 4.6.4.** The Nuxt development server can serve files from a parent directory that holds a stray lockfile or workspace file. Production runs the built server and was never exposed; the risk was on a developer's own machine. Nuxt itself was already 4.6.4 (v1.168.2), but the lockfile still held `@nuxt/schema` 4.5.2 and `@nuxt/kit` 4.5.2 / 4.6.2 for the modules that depend on them (`@nuxt/ui`, `@nuxt/fonts`, `@nuxt/icon`, `@nuxtjs/color-mode`, devtools). Their declared ranges already admitted the fix; the lock had never been refreshed.
- **Fixed at the family, not the flagged package:** `pnpm.overrides` now pins `@nuxt/kit` and `@nuxt/schema` to `^4.6.4`, so every module resolves the same pair Nuxt uses. The lockfile lost the three stale copies and two packages only they used (`errx`, `verkit`); nothing else changed version.

### Notes

- `pnpm audit --prod`: **0** (was 1). `pnpm audit` including development tooling reports 31 (was 32), all in test and build tools (`tinypool`, `happy-dom`, `sharp`, `vite`, `dompurify`); none ships in the built server, and they are not part of this release.
- No application or scoring code changed. Ledger 366, traps 246 and tests 4,670 are unchanged; every gate ran.
- Verified by typecheck, lint, build, the full suite and a local run of the built server.

## [1.172.1] - 2026-11-16

A PDF report with the right finding and the wrong fix. The flyer's PDF, exported from PowerPoint, failed one thing: its title is set, but the PDF is told to show the file name. The to-do list built from that finding was wrong three ways.

### Fixed — the report's to-do list (no score moves)

- **A title that is set but not displayed has its own step.** No step covered it, so the combined default fired: "Give the document a title and set its language", on a file with both. Its "Easiest" route said to set the title in the source and re-export, which changes nothing, and the one setting that fixes it was fourth of six in the fallback route. The step is now "Tell the PDF to show its title": one route, in Acrobat, naming the Initial View setting, with a reminder to check it after any later export. An InDesign file keeps its export setting as the source route. No other source route is offered, because only InDesign's export is known to set the flag.
- **A PDF from PowerPoint or Excel gets that program's steps.** Every PDF that did not come from InDesign was sent to Word's menus ("In Word: File → Info → set Title"). The PDF's Creator already says where it came from ("Acrobat PDFMaker 11 for PowerPoint", "Microsoft® Excel® for Microsoft 365"). When it names PowerPoint or Excel, the source route now uses the steps an uploaded `.pptx` or `.xlsx` gets, ends with exporting the PDF again, and is labelled for that program; a PDF's headings map to slide titles. Where the dictionary has no steps for the program (bookmarks, real text), the Word steps still show under a label that says they are Word's. Word, unknown and missing creators keep today's steps exactly.
- The document-details card names the same program the steps do.

### Notes

- **Two trap documents now check the to-do list end to end.** The trap battery could only see the analyzer's findings, so a right finding with wrong fix steps passed every gate. Traps 245 (title set, not displayed, from PowerPoint) and 246 (an undescribed picture, from PowerPoint) build the plan the page builds and assert it. Both fail on the previous code. Traps 246: 135 PDF + 111 Office.
- **Still true, and unchanged:** contrast inside a PDF is not measured, so the flyer's faint link appears only in the PowerPoint report. The report says contrast was not assessed.
- No analyzer or scoring code changed. Ledger 366 (two new rows). Tests 4,670 across 258 files (API 2,535 · Web 2,038 · CLI 97).
- `pnpm audit --prod`: **1** (was 2). No dependency changed in this release: the registry no longer reports the `deepmerge` advisory (GHSA-gcqx-w48m-w2h4) that was accepted in v1.168.2. What remains is the development-server advisory in `@nuxt/schema` (GHSA-mjrq-cffv-q4qc), not reachable in production and still to be closed in a dependency release.

## [1.172.0] - 2026-11-16

The two decisions left open by v1.171.0, both taken the same day: Word gets PowerPoint's bold-start rule, and PowerPoint text on a see-through fill is measured instead of skipped. With them the flyer that started this reports its third real failure, a link at 3.77:1.

### Fixed — scoring

- **Word: a sentence that starts in bold was a heading typed by hand.** `isFakeHeading` accepted a short paragraph when ANY run in it was bold at 14 point or more. "Deadline: applications close on March 3." with only its first word in bold was a look-alike heading, a scored WCAG 1.3.1 finding. Every run that carries text must now be bold and large, the rule PowerPoint took in v1.171.0; a run of spaces between two runs is ignored.
- **PowerPoint: text on a see-through fill is measured (user decision).** A fill at 20% opacity over a white slide draws one colour: each channel is fill·α + beneath·(1−α). Any colour carrying a modifier was unknown until now, so text on a tinted panel was never judged. A shape's own solid fill whose ONLY modifier is `alpha` is now blended with what lies beneath it, when that is one stated colour: the slide's background, or a solid shape that fully contains the panel (the same test `stackedBackground` applies to text). The blended panel then paints beneath later shapes like any solid one, so a panel on a panel blends twice.
- **PowerPoint: a link drawn in one of two colours is judged when both agree.** A link carrying PowerPoint 2019's "use the text colour" mark is drawn in its text's colour by current PowerPoint and in the theme's link colour by earlier versions. It was unknown unless the two colours were equal. It is now judged in both and counted when both pass or both fail; where they disagree it is still unknown. The flyer's link needed this as well as the blend: `#0070C0` (3.77:1) and the theme's `#467886` (3.58:1) both fail on its panel.

### What stays unknown, by design

- A see-through fill over a picture, a gradient, a partial cover or a background that is not stated. What shows through is not one colour.
- Any other modifier, alone or beside `alpha`: `lumMod`, `lumOff`, `tint`, `shade`. PowerPoint's shaded colours ("lighter/darker NN%") are a separate decision and are not computed.
- A see-through TEXT colour, a theme style's fill, and a placeholder's inherited fill.
- A blend that rounds either way across the bar. 50% black over white is #7F7F7F in one program and #808080 in another; the darkest and lightest a blend can round to travel with it, and a verdict that differs between them is not given.

### Notes

- **Measured against every control document: no real file's score or grade moved,** from either change. The real flyer stays 69/D and now lists 1.4.3 beside 1.1.1 and 2.4.2: 18 runs checked, 2 failing, 4 still unchecked (was 13, 0 and 9).
- **Checked against a renderer.** Quick Look draws the flyer's panel as #D0E3EA where the arithmetic gives #D0DFE6; it draws the plain cream panel beside it (#FFF2CC in the file) as #FFF4D5, the same few-point shift, so the difference is the renderer's colour handling and not the blend. The verdict is the same on either. LibreOffice is no longer installed here, so that is the only render.
- **Traps 244 (was 239): 133 PDF + 111 Office.** 239 is the same file with a new truth: its line on a see-through panel must now be measured and fail at 3.77:1 on #D0DFE6. 240: a Word memo whose sentences start in bold must not be accused (89/B on the previous code). 241: text on a gradient must still be reported as unchecked. 242: dark text on the see-through panel must be checked and pass, and may never score below 239. 243: a see-through panel on a picture must stay unchecked. 244: a link whose two possible colours both fail must be judged. Sabotage-tested: 239, 240, 242 and 244 fail on v1.171.0; 243 fails when the blend is taken against the slide instead of what lies between.
- Ledger 364 (was 359), re-blessed in this commit: 239 moves 100/A → 79/C by design; five new rows.
- Tests 4,645 across 257 files (API 2,535 · Web 2,013 · CLI 97).
- `pnpm audit --prod`: **2**, unchanged from v1.171.0 (the development-server advisory in `@nuxt/schema`, and the `deepmerge` acceptance). Still to be closed in a dependency release.

## [1.171.0] - 2026-11-16

Found by checking one PowerPoint report by hand: the recruitment flyer from v1.170.0, this time as the `.pptx` it was made in. It scored 69/D with two failures (no title in the file's properties; the QR code, the logo and six background shapes undescribed), and both are right. Three things beside them were not.

### Fixed — scoring (PowerPoint)

- **A sentence that starts in bold was a heading.** A floating text box counted as a typed heading when ANY run in it was bold at 14 point or more, or 18 point or larger. A bullet whose first few words are bold qualified, and so did a sentence with one figure set large. Two of those on a deck with no titled slide are "sections that exist only visually": `slide_titles` 30 (Critical) and a WCAG 1.3.1 Level A failure, for bold type at the start of two sentences. Every run that carries text must now qualify (`typedHeading` in `pptxService.ts`); a run of spaces between two runs is ignored. A heading is styled as a whole.
- **The heading named was the first that qualified, not the largest.** One typed heading is reported per slide, and it was the first in stacking order. On the flyer that was a bullet ("Understand what data you need to most effectively use Illinois FRO laws"), with the 28-point heading a few shapes later. The largest qualifying text box is now the heading; at the same size, the first.

### Changed — report wording (no score moves)

- **Contrast says how much it could not check (PowerPoint and Excel).** The flyer read "13 colored text run(s) checked; all meet the WCAG contrast minimum" at 100 and "No issues found". Nine more runs sat on a panel filled at 20% opacity and were skipped, as designed: see-through fills are not blended. One of them is a 16-point link in `#0070C0` at about 3.8:1, under the 4.5:1 minimum. The count of unchecked runs was always known and never reported. Both formats now add "Advisory — not scored: N more … could not be checked", on a pass and on a failure, and a 100 that carries the line reads "No scored issues". Word has always reported its unresolved runs. PDF contrast is not assessed at all and already says so.
- **The file's title and a slide's title are told apart (PowerPoint).** The scored finding (WCAG 2.4.2) is about the Title in the file's properties. The unscored advisory further down is about a slide's title placeholder. Both said only "title", and a reader could not tell whether one issue was being reported twice. The scored finding now says it is the title of the whole file, not a slide's; the advisory says "no slide title" and that it is not the presentation's title. The best-practice row "Every slide has a title" reads the new wording as well as the two older ones.

### Notes

- **Measured against every control document: no score and no letter grade moved.** The ledger's only movement is the label on `color_contrast` in 12 presentations and 2 workbooks, from "No issues found" to "No scored issues" at an unchanged 100. The flyer itself stays 69/D. Ledger 359 (was 356), re-blessed in this commit.
- **Traps 239 (was 236): 133 PDF + 106 Office.** 237: a flyer whose 28-point heading sits after a bullet with a bold start, and whose two "title" findings must be told apart. 238: two untitled slides whose sentences start in bold, which must not be accused of anything. 239: a line of text on a see-through panel that must be counted as unchecked. Sabotage-tested: all three fail on the previous code (238 scored 69/D there).
- **Word shares one half of the heading rule and is unchanged.** Word's fake-heading check also accepts a paragraph on the strength of one bold run. Trialled against the control set, the stricter rule moves no Word document, so nothing was changed without a decision. It is recorded as open.
- **Not detected, and said so:** the flyer's reading order puts its heading eighth and its first bullet after the other two. Only "does the title placeholder read first" is checked, the report says reading order was not assessed, and that is still true.
- Tests 4,625 across 255 files (API 2,515 · Web 2,013 · CLI 97).
- `pnpm audit --prod`: **2** (was 1). New since v1.170.1: GHSA-mjrq-cffv-q4qc, moderate, in `@nuxt/schema` below 4.6.4 — the Nuxt DEVELOPMENT server can serve files from a parent directory. Production runs the built server, not the development server. Not fixed in this release; it belongs in a dependency release. The `deepmerge` acceptance from v1.168.2 is unchanged.

## [1.170.1] - 2026-11-12

### Added

- **A What's New entry for the dependency release (v1.168.2).** That release closed 35 of 36 advisories and shipped without an announcement because none was a reachable way to harm the service. The October dependency release had one, so this adds it for consistency: what was updated, the one advisory that was observable on the live site and did no harm, that every test document was regraded with no change, and the one advisory left open. It sits below today's three scoring entries, so the banner still shows the heading fixes. Links to the security review log.

### Notes

- Copy only. No application or scoring code changed; ledger 356, traps 236 and tests 4,610 are unchanged.
- `pnpm audit --prod`: 1, unchanged.

## [1.170.0] - 2026-11-12

Found by checking one D grade by hand: a one-page recruitment flyer exported from PowerPoint, 67/D with three failures. Two were right. The third led to two bugs, one hiding the other.

### Fixed — scoring

- **A heading that wraps was counted once per line.** The visual-heading census decides "one heading-like line is a title, two or more are sections" and counted LINES. The flyer's title ran to three lines and a bold call-out sentence to two, so a document with a title and no sections was told it had five unmarked section headings and failed 1.3.1 at 0/Critical. Consecutive candidate lines of the same size and weight, one under the other, are now one candidate; a joined block longer than a heading (80 characters) is a sentence set bold, and is dropped. The flyer now reports its two real failures (title, image descriptions) and scores 69/D; the letter does not change because image descriptions alone cap it.
- **Bold headings had never been detected.** The census has always named two kinds of look-alike heading: text larger than the body, and text bold at body size, which is how Word sets section headings in most reports. Bold was looked up in `page.commonObjs` straight after `getTextContent`, on the belief that text extraction loads a page's fonts there. It does not; pdf.js publishes fonts while building the operator list. Every lookup missed and every line read as not bold. Bold is now resolved after the operator-list pass (`resolveBoldFonts`).
- **The first bug was hiding the second.** Five research reports with bold 12-point section headings and no heading tags still failed headings, but on the evidence of their own wrapped title. Fixing the wrap alone removed that accident and would have passed them; with bold repaired they fail for the right reason, and their scores do not move.
- **A heading sits directly over its paragraph.** Bold detection, once working, also found author names on a title page, a board roster's bulleted names, a chart's group labels and a table's column label. Measured against the control set, what separates them is position, so a bold body-size line counts only when the next line beneath it, in its own column and within a few line-heights, is prose, or another heading-shaped line that leads to prose. In a tagged document every counted line must pass this, larger text included: a title page's subtitle had passed every other guard and, joined by one real unmarked heading, took a clean 26-page report from A to B. A line opening with a bullet is a list item.

### Changed — report wording (no score moves)

- **Missing image descriptions in a PDF are no longer one undifferentiated list.** Each line says whether the figure is a picture or a drawn shape, and whether its `/Alt` is absent or present and empty (what PowerPoint exports for a shape nobody described; the report used to say "no /Alt attribute" for both). When drawn shapes are among them, a separate line gives their fix: mark the shape decorative in the source program and export again, or make it an artifact in Acrobat. The flyer listed a QR code and a logo beside six background boxes with one remedy for all eight.

### Measured before release

Every moved real document was listed line by line, and the doubtful pages rendered.

- **Heading score 100 → 60 in seven reports**, each for section headings tagged as ordinary paragraphs that were never detected: the SFS process evaluation (37 lines, 79/C → 77/C), the COVID arrests report (3, 69/D → 63/D), the DJJ recidivism report (4, 69/D → 64/D), and, with no change in overall score because another category already caps them, the budget impasse article (13), COVID deaths in custody (7), the drone surveillance report (3) and Women in Policing (30, original and remediated copies). **No letter grade changes.**
- **Unchanged after the guards:** the federal funding chart (its group labels are table rows, not sections) and the community-based corrections report (100/A).
- **Ledger 356**: the ten rows above, four traps, and the flyer, added to the control set with the external author's name removed from its properties and metadata.

### Notes

- **Traps: 236** (133 PDF + 103 Office; was 232). Three of the four fail on the previous code; the fourth guards against a false accusation the previous code could not make.
  - **233** (FOUND A REAL BUG): a flyer whose title wraps over three lines, with a two-line bold call-out. Headings must be unscored, the title quoted as one line, 100/A.
  - **234** (FOUND A REAL BUG): three section titles bold at body size, no heading tags. Must be 0/Critical, 69/D.
  - **235**: the same bold titles tagged `<P>` beside a real `<H1>`. Must be 60, 79/C.
  - **236**: bold author names, a bulleted roster name and bold labels over figures, in a correctly headed report. Must stay 100/A.
- **Tests:** 4,610 (API 2,501 · Web 2,012 · CLI 97) across 254 files. New: wrapped-heading and directly-over-body cases in `visualHeadings` (11), `pdfFigureKinds` (5).
- `pnpm audit --prod`: 1, unchanged.

## [1.169.0] - 2026-11-12

### Changed — scoring

- **A few real headings no longer rescue an unmarked outline.** Beside at least one real heading, each line that only looks like a heading (larger or bold text over body text, not marked as a heading) cost 15 points, capped at 40, so the headings category could not fall below 60 (Moderate) however many there were. With no real heading at all, two such lines are Critical. That left a cliff facing the wrong way: two agency annual reports in the control set carry exactly three heading tags (the cover's title, tagline and web address) and 75 and 66 real section headings tagged as plain paragraphs, and they scored 60 for headings, better than a two-page memo with no heading tags.
- **The rule (user decision):** when look-alike headings number at least 10 and outnumber the real ones 10 to 1, the category scores 30 (Critical). Below that the capped deduction stands. `OVERWHELMED_HEADINGS_MIN`, `_RATIO` and `_SCORE` in `packages/shared`.
- **The same rule in PDF, Word and PowerPoint** (heading tags, Heading styles, titled slides). 30 is what Word and PowerPoint already give a document whose sections exist only visually.
- **Why 30 and not the share of headings marked.** Scoring 3 of 78 as 3 was built first and would have taken both reports from D to F. The user chose Critical without the letter change.
- The conformance verdict is unchanged: it already named 1.3.1 for any look-alike heading.

### Measured before release

- Every control PDF with both real and look-alike headings was counted first. The two annual reports are at 25 to 1 and 22 to 1; the next-closest document is 3 to 1. Their unmarked lines were read: "Mission", "Committees & Task Forces", "Major Funding Initiatives" and so on, all real section headings.
- **Ledger 351.** Moved: SFY 24 annual report 66/D → 62/D and SFY 25 annual report 67/D → 62/D (headings 60 → 30 in both). No Word, PowerPoint or other PDF control file moved.

### Notes

- **Traps: 232** (129 PDF + 103 Office; was 228).
  - **229** (PDF): one `<H1>` on the cover, twelve section titles tagged `<P>`. Must score 30, Critical, say how lopsided the outline is, name 1.3.1, and grade 69/D.
  - **230** (PDF): the same report with two real headings and eleven unmarked. Eleven to two is not ten to one, so it must keep the capped 60 and grade 79/C. This is the guard on the rule.
  - **231** (Word): one Heading 1, twelve bold section titles. Must score 30.
  - **232** (PowerPoint): one titled slide, twelve headings typed into text boxes. Must score 30.
- **Tests:** 4,594 (API 2,485 · Web 2,012 · CLI 97) across 253 files. New: `headingOverwhelmParity` (17), the same cases in all three formats, including that some real headings never score better than none.
- `pnpm audit --prod`: 1, unchanged (`deepmerge`, accepted in v1.168.2).
- Still open from the 2026-11-12 review, by decision: the score's clustering stays as it is; PDF colour contrast stays "not assessed".

## [1.168.2] - 2026-11-12

### Security

The dependency release v1.168.0 recorded as open: `pnpm audit --prod` **36 → 1**. All but one of the 36 were published after the last clean scan on 2026-10-26. None was a reachable way to stop or read from the live service; one was observable on it.

- **`nuxt` 4.6.2 → 4.6.4**, with `@nuxt/nitro-server`, `@nuxt/vite-builder` and `nitropack` 2.13.6.
  - GHSA-9v7c-q64q-vv33 (moderate): dot segments in a request path skipped route rules. **Observable on the live site**, with no consequence: a request for `/a/../publist` came back without `/publist`'s `noindex` header. The security headers use `/**` and were present on every form tried; the CSP is built per request. On 4.6.4 every dot-segment form carries the header.
  - GHSA-3xf4-9g3c-4h4w, GHSA-x287-wcfc-q46c, GHSA-648h-gw55-m2g7 (moderate): the development server only. Not part of the production build.
  - `h3` stayed on 1.15.11.
- **`qs` 6.16.0 → 6.17.1** (GHSA-6pq8-jhm2-2vcw, moderate): `qs.stringify` with the comma array format. Express only parses with `qs`; nothing here calls `stringify`. Override floor raised to `^6.16.1`.
- **`seroval` 1.6.8 → 1.8.1** (GHSA-f86p-h4j2-7qgj, GHSA-9wx9-5pv9-3349, moderate): build tooling under `@nuxt/vite-builder`.
- **`node-forge` 1.4.0 → 1.4.3**: closes all 21 advisories on it, including the one accepted in v1.166.2 with no fix then published. Its only path is still the development server's certificate helper.
- **`glob` 13 → 14.0.6 and `minimatch` 10 → 11.0.8** (GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249, moderate): used by the build's file tracer, on paths and patterns this repository supplies. Version-scoped overrides; the production output is the same 330 files before and after, including all 168 traced server dependencies.
- **`fast-xml-parser` 5.10.1 → 5.12.0** (GHSA-474x-hrwr-fgx4, low): quadratic time scanning unterminated stop-node tags. The analyzer sets no `stopNodes`, so it was not reachable. This is the XML engine behind every Word, PowerPoint and Excel check, so the upgrade was verified against documents, not assumed: the ledger (347 rows), both trap batteries (228), and both encoding gates are unchanged.

### Notes

- **`pnpm audit --prod`: 1** (was 36). `deepmerge` 4.3.1 (GHSA-gcqx-w48m-w2h4, low) has **no patched version published**. It reaches the tree only through the build's module resolver, and the production server bundle does not contain it (checked). Accepted until upstream publishes a fix. Its advisory is dated 2026-09-18, yet the 2026-10-26 scan did not report it; I do not know why.
- **Updated by editing the manifests and running `pnpm install`,** not `pnpm --filter web update nuxt`. The update command re-resolved 185 packages and left the Tiptap extensions at 3.33.1 beside a 3.31.3 core; the install changed 79, all build tooling under Nuxt.
- A local run of the production build served every page with the security headers and a fresh CSP nonce per request, proxied a PDF and a PowerPoint upload through `/api/**`, and returned sealed results.
- No application code changed. **Tests:** 4,577 (API 2,468 · Web 2,012 · CLI 97), unchanged.
- Pre-existing and unchanged: unmet-peer warnings for `vite` 7 against 8 and for `@tiptap/pm`.

## [1.168.1] - 2026-11-12

### Fixed

- **PM2's memory cap was measuring the wrong process.** Both apps were registered as `pnpm start`, so the process PM2 spawned, and the only one whose memory it compares with `max_memory_restart`, was the `pnpm` wrapper; the server was two processes further down (`pnpm` → `sh -c` → `node`). Measured on production: PM2 reported about 42 MB for each app while the API was using 241 MB and the web app 130 MB. The cap could never fire. `ecosystem.config.cjs` now starts `node` with the same command line each app's own `start` script uses, so PM2's pid is the listening pid.
- **The caps.** The API's is 768 MB (it idles near 240 MB, and a restart mid-audit loses the audit); the web app's stays 512 MB. Until now neither had ever been enforced.
- **`rebuild.sh` re-registers the two apps when it has to.** PM2 keeps the executable it resolved when a process was first registered and takes only new arguments on `pm2 restart`, so a changed `script` reached a running app as the old program with the new arguments. Rehearsed against a real PM2 7.1.2: `pnpm .output/server/index.mjs` crash-looped and the web app stopped listening. The deploy now compares PM2's stored command with the file; when they differ it runs `pm2 delete file-audit-api file-audit-web`, `pm2 start ecosystem.config.cjs` and `pm2 save` (by name, so other applications on the same PM2 are untouched), and otherwise restarts as before.

### Notes

- No application code changed, so no score can move. Ledger 347 and traps 228 unchanged.
- **Tests:** 4,577 (API 2,468 · Web 2,012 · CLI 97) across 252 files. New: `ecosystemConfig` (5) fails if either app's PM2 command drifts from its `start` script, if a package-manager wrapper returns, or if the caps change.
- Rehearsed locally with PM2 7.1.2 in an isolated home: from the old command the new block re-registered both apps (PM2 pid = listening pid, caps 768 MB and 512 MB); run again, it took the ordinary restart. Not exercised on the server before release.
- No What's New entry: nothing a visitor sees changes.

## [1.168.0] - 2026-11-12

A review of the whole application, the fixes for what it found, and a second independent pass over those fixes.

### Fixed — what the report says

- **A report could say "passes" while its own verdict listed a WCAG 2.1 failure.** The banner, hero, score card, action plan, printable plan and every export decided from category severity alone. A Word file with 19 of 20 images described is Minor, so it read "Optional fixes — this document passes Illinois accessibility" and "ready to publish" beside a confirmed 1.1.1 failure. One helper (`utils/publicationStatus.ts`) now decides for every surface: a confirmed failure reads "Not ready to publish — N WCAG 2.1 requirement(s) not met", and an incomplete verdict is never shown as a pass.
- **The JSON export re-derived pass/fail from `score < 90`.** Status now comes from severity and the verdict, with a `publication` block and steps in action-plan order. `schemaVersion` 2.1 → 2.2.
- **Text and Markdown exports** now carry the verdict, the action plan and the automation-limits disclosure. Markdown escapes document-derived strings.

### Fixed — Word, PowerPoint and Excel scoring

No longer missed:

- A data table nested inside a layout table in Word (was 100/A; the same table at top level is 45, 79/C).
- An embedded OLE object in Word, which was not counted as an image.
- A file with no text at all, only images: Word and PowerPoint text extractability was a fixed 100 with "fully extractable, selectable text". It is now not assessed, as Excel already was.
- A main body that cannot be read (rejected or cut-short XML, or every slide or sheet unreadable) is refused with "could not be read" rather than graded 100/A. Partly unreadable decks and workbooks keep their measured failures and withhold the rest.

No longer wrongly failed:

- Word text on a highlight or style-set background was compared with white (white on a black highlight read 1:1, Critical).
- A PowerPoint text box or group linked at the shape level was an unnamed link (69/D); its own text is now its name.
- Hidden PowerPoint slides fed alt text, tables, links and contrast. They are excluded and disclosed, as hidden Excel sheets are. A deck with every slide hidden is still checked.
- Word header and footer parts were chosen by file name, so an unused first-page or even-page header tripled a missing-logo count. They are chosen by section reference.

One rule for shapes and groups in all three formats (user decision, 2026-11-12): a picture, a picture-filled shape, **and a plain drawn shape with no text** (a rectangle, circle, arrow or line) each need a description or the decorative mark; a group's description covers its members. Word already counted plain shapes; PowerPoint and Excel did not, so the same arrow failed in one program and passed in the other two. The finding names both fixes: describe it, or right-click → View Alt Text → Mark as decorative. Two real decks lose alt-text points for undescribed accent circles, lines and a flowchart circle (`sample-2.pptx` 92 → 61, the domestic-violence deck 61 → 59; both stay 79/C). Traps 151, 219 and 222 carried incidental banners and backdrops; those are now marked decorative in the generators, as a careful author would, and their truths are unchanged.

Explicit-colour text inside an Excel table with a named style is now not assessed rather than judged against white.

### Fixed — PDF

- **Scanned pages inside a text PDF are named.** A page with no text that paints a page-sized content image is listed under Text Extractability with the OCR route. Unscored there; untagged page images are already counted under Alt Text.
- **The analysis wait line is bounded** and **the pdf.js timeout stops the work**; see the security log.

### Fixed — service

- **Share links are sealed**, **remediation jobs are queued**, **killed jobs are deleted and their processes ended**, **IPv6 limits key on the /64**, **URL fetches have a total deadline**, **`/api/audit-url`'s cache is keyed on engine version**, and **one bad bulk entry no longer aborts a batch**. Detail in README § Security.
- Migrations 16 (`remediation_jobs.started_at`), 17 (`shared_reports.engine_version`) and 18 (`remediation_jobs.worker_pid`).
- New tunables: `ANALYSIS.MAX_QUEUED_ANALYSES`, `ANALYSIS.BUSY_RETRY_AFTER_S`, `ANALYZE_JOB.MAX_UNFINISHED_JOBS`, `ANALYZE_JOB.BUSY_RETRY_TOTAL_MS`, `RATE_LIMITS.analyzeJobStatus`, `URL_FETCH.TOTAL_TIMEOUT_MS`, `REMEDIATION.MAX_CONCURRENT_JOBS`, `MAX_QUEUED_JOBS`, `MAX_QUEUE_WAIT_MS`, `MAX_ACTIVE_JOBS_PER_CALLER`.
- New activity event `audit-url-cached`.

### Fixed — web app

- Resetting during a batch or a single audit no longer lets the old run write into the new one.
- One failed status poll no longer discards a healthy audit; transient errors retry with backoff, and every error shows a message and a next step.
- The remediated PDF's one-time download is stated before the click, saved in-page, and the results stay visible afterwards.
- The AI-analysis panel appears for a minor issue that is a confirmed WCAG failure.
- A share link is bound to the report it was made for; the email subject names the right file type.
- The app's own accessibility: batch progress and completion are announced and focus moves to the results; batch states have text; upload and share errors are alerts; the share field is labelled.

### Fixed — CLI, gates, deploy

- `rebuild.sh`: database snapshot before restart, a health check that fails the deploy, accurate failure messages, and the previous web build put back after a failed or interrupted build.
- `backup-db.mjs`: write, verify, then rename; rotation counts verified snapshots only.
- Both encoding-invariance gates passed when every encoding threw the same error. A throw now fails them and each baseline is pinned.
- The score ledger pinned 14 macOS `._*` sidecar files (357 → 343 rows, then 347 with the four new traps); dotfiles are skipped and a run comparing fewer than 200 files fails.
- `publist`: the cache is keyed on engine version, `--concurrency` is clamped to the engine limit, and unresolved failures exit non-zero.
- `apps/cli` is typechecked by `pnpm typecheck`; `runAudit` has tests.

### Notes

- **Decided 2026-11-12:** a confirmed WCAG failure reads "Not ready to publish" in the critical tone even on an A or B document.
- **Not changed, by decision pending:** the score's clustering on 100/89/79/69, PDF colour contrast (still not assessed), and the PDF heading cliff (no heading tags plus two visual headings is 0; one tag plus many untagged is at least 60).
- **`pnpm audit --prod`: 36** (was 1). No dependency changed in this release; the advisories are new and untriaged. A dependency release follows.
- **Tests:** 4,572 (API 2,463 · Web 2,012 · CLI 97) across 251 files.
- **Traps: 228** (127 PDF + 101 Office; was 224). New: **225** (Word), **226** (PowerPoint) and **227** (Excel) each hold one undescribed drawn arrow and must fail alt text with a 1.1.1 failure that says "drawn shape" and names both fixes; **228** is 226 with the arrow marked decorative and must score 100.
- **Ledger 347.** Moved: the two decks above, and two PDF rows that changed label only (`text_extractability` "No issues found" → "No scored issues", the new scanned-page finding on a report cover and an infographic page, both rendered and confirmed).
- Not exercised: the web interface in a real browser; `rebuild.sh` on the server.

## [1.167.0] - 2026-11-04

### Fixed

- **Answers served from a stored report no longer use up the trusted-tool (privileged) hourly budget.** `/api/audit-url` and `/api/audit-url-page` answer a repeat request from the stored report (content-hash / URL-hash dedup) without running an analysis, but each answer still cost one hit of the 5,000/hour `analyze` budget. On 2026-11-04 a fleet-audit run whose local cache had expired re-asked for every document and page: about 5,000 requests in ten minutes, almost all answered from the store, while the server ran 87 actual analyses. The privileged bucket ran out (`[rate-limit] 429 limiter=analyze tier=privileged auth=valid`), and the run sat in 15-minute `Retry-After` waits for most of an hour. Nothing on `/status` could show why: `documents_audited` counts analyses, and store-served answers appear nowhere.
  - Route handlers now call `markServedFromStore(req, res)` on the dedup branch. `analyzeLimiter` refunds the hit when the response finishes, through express-rate-limit's `skipSuccessfulRequests` + `requestWasSuccessful` (`isRefundablePrivilegedHit`: store flag set, status < 400, valid token).
  - **Privileged only.** For an anonymous caller a `/audit-url` store hit still costs a full outbound download and hash, so the strict tier keeps counting it. `globalLimiter` (1,000/min privileged) still counts every request, so the refund cannot become an unbounded flood.
  - `tieredLimiter` takes an optional `refund(req, res)` predicate; only `analyzeLimiter` uses it.

### Added

- **`/status` publishes `privileged_window`**: `used` (requests counted in the current privileged hourly window), `limit`, `resets_at`, and `cache_hits_since_restart` (privileged requests answered from the store since the API process started, not counted). It is read from the limiter's in-memory store (`analyzeLimiter.getKey("privileged")`). The bucket key is the constant `"privileged"`, never an IP, and nothing new is written to disk. It is `null` when the limiter cannot be read. A deliberate addition to the `statusPrivacy.test.ts` top-level allow-list.
- The status page's **Trusted-tool (privileged) audits** section opens with one line: *"This hour: N of 5,000 requests used, resets at 10:13 AM CST. M requests answered from a stored report since the last restart, which do not count toward the limit."*

### Notes

- No limit, window or tier changed. No new route, parameter, dependency or stored field.
- **Tests:** 4,138 (API 2,155 · Web 1,933 · CLI 50). New: refund behaviour on a limiter whose response really emits `finish` (privileged store hits free, anonymous store hits counted, predicate conditions), `privilegedWindowStatus` (open window, no window, expired window), the dedup branch of both routes flagging the response (RED with the route change reverted), `privileged_window` in the payload (injected, absent, throwing), and the status-page line.
- Companion client change in the separate `icjia-fleet-audit` repo: the pipeline stops auditing roster-excluded sites, shows rate-limit waits in the main transcript, and caps total waiting per site.

## [1.166.2] - 2026-10-26

### Security

The dependency release v1.166.1 called for: `pnpm audit --prod` **28 → 1**. One advisory was reachable on the live site.

- **A compressed request body could end the API process** (`body-parser` < 1.20.9, GHSA-27r3-jxmh-p828, high). The API parses JSON and `text/plain` bodies with body-parser's defaults, which accept gzip. A gzip body followed by trailing bytes was answered normally; the late bytes then reached the decoder body-parser had finished with, which threw "incorrect header check" outside Express. One anonymous request, parsed before any route or rate limit, ended the process (PM2 restarts it). Reproduced against the API's own parsers before the fix. `body-parser` 1.20.6 → 1.20.9 via the override floor, and `index.ts` now mounts the parsers from `middleware/bodyParsers.ts` (options unchanged), so the new test drives the production instances.
- **`multer` 2.4.0 → 2.5.0** (GHSA-q7qp-rjg7-q26m, high). The crash needs an asynchronous `fileFilter`, and both of the API's are synchronous, so it was not reachable here. 2.5.0 also accepts a field of exactly `limits.fieldSize` bytes; the `FIELD_ARRAY_INDEX_LIMIT` hardening from v1.156.4 is untouched.
- **`puppeteer` 25.9.0 → 25.16.0**, which moves `chromium-bidi` 17 → 157 and its `zod` 3.25.76 → 4.6.7 (GHSA-mrhx-c7xc-m3w5, high). The page auditor ran a real audit on the new browser (Chrome 156): `/trust`, 100/A. **The deploy's `pnpm install` downloads Chrome 156 (~180 MB).**
- **`nuxt` 4.5.2 → 4.6.2**, with `@nuxt/nitro-server` 4.6.2, `@nuxt/cli` 4.0.1 and `undici` 8.12.3:
  - GHSA-vjh5-4x84-xrqp, moderate: route rules were skipped for case-variant paths. Here only `/publist`'s `noindex` header could be skipped (the security headers use `/**`, and the CSP is built per request). `/Publist` now carries it.
  - GHSA-xfq5-w38q-pc2x, moderate: server islands. Not used here.
  - GHSA-jjm6-p2m9-9w4x, low: `NuxtLink` with `pages` disabled. Not applicable.
  - `undici` GHSA-xjj6 (high), -4qv8 and -f72v (moderate).

  `h3` stays on 1.15.11, with no 2.x release candidate (the trap from August). Typecheck, build and tests are clean. A local run of the production build served every page with the security headers and CSP nonce, proxied an upload through `/api/**`, and rendered the landing and trust pages.
- **Development and build tooling**, never shipped in the production bundle: `@nuxt/devtools` 3.4.4 drops `simple-git` and `@simple-git/argv-parser` (both criticals and two highs); also `launch-editor` 2.14.2, `vite` 8.3.5, `serialize-javascript` 7.1.4 and `markdown-it` 14.3.3.

### Notes

- **`pnpm audit --prod`: 1** (was 28). `node-forge` 1.4.0 (GHSA-86w9-cpqp-85rv, high) has **no patched version published**. It reaches the tree only through `nitropack`'s development server (`listhen`'s self-signed HTTPS certificates), and the production server bundle (`.output/server`) contains neither `listhen` nor `node-forge` (checked). Accepted until upstream publishes a fix.
- **The analyzer's dependencies did not move** (`pdfjs-dist` 4.10.38, `fast-xml-parser` 5.10.1, `jszip` 3.10.1), so no score can change: ledger 357 unchanged, all gates green.
- **Tests:** 4,127 (API 2,146 · Web 1,931 · CLI 50) across 229 files. New: `compressedBodyTrailingBytes` (2), RED on body-parser 1.20.6 (an uncaught "incorrect header check" after a normal 200) and GREEN on 1.20.9.
- Pre-existing and unchanged: unmet-peer warnings for `@tiptap/pm` (3.20.1 against 3.31.3) and for `vite` 7 against 8.

## [1.166.1] - 2026-10-26

### Fixed

Both found by checking two D grades by hand: the training calendar's D was right, and the course catalog's was not.

- **A figure that paints more than one image counted the extras as untagged.** The alt-text census estimated untagged images as images painted minus `<Figure>` tags, and called the difference "not tagged as `<Figure>` at all — missing from the reading order entirely". A real course catalog exported from Word for Microsoft 365 drew its logo as two images inside the one run its described figure owns: the picture, and its soft drop shadow (a flat-black image with a logo-shaped mask). The shadow became a phantom untagged image.
  - Alt-text coverage fell from 1 of 2 (50, Moderate) to 1 of 3 (33, Critical), and the grade from 79/C to 69/D.
  - A fully repaired copy (decorative divider marked as an artifact, title added) still graded 79/C, and its report said both "All 1 tagged image(s) have alternative text" and "1 further content image(s) … not tagged".
  - An image inside a `<Formula>` was counted a second time the same way.

  Each image is now judged by the run it is painted in: it is untagged exactly when none of the marked-content runs enclosing it is reachable from the live tag tree. The catalog grades 79/C for its two real problems, an undescribed decorative divider and a missing title, and the repaired copy 100/A. The conformance gate's 1.1.1 claim shares the census and is corrected with it. Trap 223.
- **Untagged images hidden behind the figure count.** The same subtraction clamped at zero, so a document with more figure tags than images hid images no tag reached (figures drawn as vector art paint no image). An agency report in the test set graded 100/A while its front and back covers were full-page images on pages with no tags: its title, both organisations' logos, and their contact details. Such images are now counted. Trap 224.

### Notes

- **Images tagged inside a text element** (a `<Sect>`, a `<P>`) are in the reading order and are left alone, as the finding's wording requires. Before, they were counted only when images outnumbered figure tags. Whether to judge them is an **open user decision**. Examples in the test set: a back cover's state seal and social-media icons, a "DataNet" logo inside a section, and chart tiles 12×7 pixels wide.
- **Corpus movement**, every row traced to the image that moved it, and the doubtful pages rendered:
  - Phantoms gone: Budget impasse article, alt 60 → 68 (26 images inside 23 figures).
  - Images tagged inside text elements, no longer counted: Lewd Sexual Display 2024 (original and remediated), alt 11 → 16.
  - Images no tag reaches, now counted:
    - DVFR Biennial Report 2024: 100/A → 79/C (alt 100 → 60; the front and back covers);
    - Clinton, Cook and Douglas county profiles: alt 100 → 84 / 81 / 81, grade unchanged (the cover's county map and sidebar art, in a run the tag tree never claims);
    - SEED brief (fixed): alt 26 → 20, grade unchanged (23 images on pages with no tags).
  - Two new controls, the two files behind this fix: the November 2026 training calendar, 69/D (its only image, the agency logo carrying the agency's full name, is undescribed: correct); the Q4 2026 course offerings, 79/C.
- **Tests:** 4,125 (API 2,144 · Web 1,931 · CLI 50) across 228 files. New: `figureImageCensus` (7, full pipeline on hand-built PDFs). Five were RED on the released code for the predicted reasons. The orphan-run guard was proven by breaking reachability (it alone fails). The text-element case was RED against a first, figure-only cut, withdrawn as broader than the rule the user approved.
- **Traps:** 224. New: 223 and 224 (PDF), both FOUND A REAL BUG. The released v1.166.0 analyzer fails both with their stated symptoms: 223 at 79/C (alt 50), 224 at 100/A.
- **Ledger:** 357 rows. All gates green.
- **`pnpm audit --prod`: 28** (was 6), from advisories published since v1.166.0 against dependencies already deployed; this release changes no dependency.
  - In the runtime path: `multer` and `body-parser` (high, the API's request handling), `zod` (high, under `puppeteer`), `undici` (high) and `nuxt` / `@nuxt/nitro-server` (moderate) on the web server.
  - The rest are development and build tooling (`@nuxt/devtools`' `simple-git`, both criticals; `launch-editor`, `vite`, `node-forge`, `serialize-javascript`) and `markdown-it` under `@nuxt/ui`'s editor.
  - A dependency release follows.
- **Follow-up:** pdf.js's 50-pixel tiny-image skip reads an image's size only once pdf.js has decoded it, which in large or compressed files it often has not. Both real files here counted every image whatever its size. pdf.js passes each image's width and height in the operator's own arguments, which would make the skip deterministic; that changes image counts across the corpus on its own, so it is left for its own review.
- Write-up: `docs/figure-image-census.md`.

## [1.166.0] - 2026-10-06

### Changed

Two more user decisions, each extending a rule from v1.165.0:

- **PowerPoint text colour, size and weight are followed through the text styles** ("follow it", with the backgrounds' strict rules). Most text in a deck sets no colour of its own. PowerPoint takes it from the shape's own list style, then the layout's and the master's matching placeholder, then the master's title, body or "other" text style. A text box takes the master's other style or the presentation's defaults; an inserted shape takes its theme style's font colour. The check read only a colour set on the run itself. Across the 10 real decks in the test set it checked **64 of 900** text runs; it now checks **424**.
  - Colours are read strictly, as backgrounds are: one stated colour, under the slide's colour map. A colour shaded lighter or darker, tinted or made see-through stays unknown, never guessed, and so does text on a picture, gradient or shaded fill.
  - Where PowerPoint's own precedence is not certain, two sources that disagree leave the property unknown:
    - a paragraph's own run defaults;
    - the master's other style against the presentation's defaults, for a text box;
    - a theme-style font colour on a placeholder;
    - on a slide that re-maps its theme colours, the layout's and master's graphics, which keep only the colours both readings give alike.
  - Size follows the same chain, scaled by the slide's shrink-to-fit (`normAutofit fontScale`, in either legal spelling), so the large-text bar applies to the size actually drawn. Weight follows it too.
  - **Link text is judged in the theme's link colour**, as PowerPoint draws it and as LibreOffice's renderings of two real decks confirm. When a link carries PowerPoint 2019's "use the text colour" mark, the colour is known only if the two agree.
  - **A highlighted run is judged against its highlight.**
  - **A shape marked to show the slide's background** (`useBgFill`, the full-slide backdrop PowerPoint's Designer lays under content) paints that background, not its theme style's accent. Five real decks carry 67 such shapes, and LibreOffice draws them in the slide's white. One that also states a fill of its own is unknown when the two differ (LibreOffice draws the explicit fill).
- **A page label counts as missing alt text** ("count it as missing", WCAG F30, extending v1.165.0's rule). A page label is an object type and a page and nothing else:
  - "Table (page 30)" and "Illustration (page 1)", which OpenDataLoader, the remediation pipeline's tagger, writes on figures it cannot describe;
  - "Illustration on page 32", the same label as two agency reports in the test set carry it.

  Exact matches only; "Illustration of the courthouse on page 3" stands.

### Fixed

- **A shaded band read as its plain colour.** A shape beneath text whose fill was shaded lighter or darker, or made see-through, was read as the unshaded colour, and so were such run colours. A real survey-results deck's six white titles, on a band shaded 25% darker than the theme's blue, failed at 2.96:1; the drawn band gives about 4.85:1. A shaded colour is now unknown, the backgrounds' existing rule, and that deck's contrast goes 50 → 100. Trap 219.
- **Link text judged in the colour its run states.** PowerPoint draws links in the theme's link colour. A link set to white on a navy slide passed at 11.6:1, while what is drawn, blue on navy, is 1.97:1. Trap 220.
- **Highlighted text judged against the slide.** Black text on a yellow highlight, on a navy slide, failed at 1.81:1; it is 19.6:1. Trap 221.
- Also fixed, with no file in the test set affected, each pinned by a unit test:
  - On a dark slide in a light deck (a slide colour-map override), the master's background was read under the master's own colours, so white text could be accused at 1:1.
  - A fill a placeholder inherits from its layout was ignored beneath later shapes, so a text box laid on a filled title band was judged against the slide.
  - Text inside a `useBgFill` shape was judged against its theme style's accent.

### Notes

- **Corpus movement**, every line verified, with LibreOffice renderings where the reading was in doubt:
  - Contrast newly assessed and passing: Communication with Federal Employees (11 runs; its template swaps theme colour names, rendered black on white), PWDOA Communication Strategies (109), PWDOA Part 3 (38) and Understanding Dynamics (60), each null → 100. DEI: 50 → 100, its six false failures gone.
  - Page labels:
    - WomenInPolicing 2021, remediated (two copies): 89/B → 69/D (alt 100 → 0, four "Table (page N)");
    - FY22 Annual Report, remediated (two copies): 69/D → 65/D (alt 100 → 0, thirteen);
    - Lewd Sexual Display 2024, remediated: 79/C → 69/D (alt 66 → 11, three "Table (page 1)" and two "Illustration (page 1)");
    - CIEG: 89/B → 79/C (alt 81 → 65, six "Illustration on page N");
    - COVID Death in Custody: alt 70 → 64 (one), grade unchanged.
- **Tests:** 4,118 (API 2,137 · Web 1,931 · CLI 50) across 227 files. New: `pptxInheritedText` (28), `placeholderAltText` +9 (its new page-label cases RED first; the near misses that must stand, green both ways). Of `pptxInheritedText`'s 28, 23 were RED first. Of the five that passed before the code existed, four were proven by breaking their guard, and one pins that a run's own colour still wins. One test was tightened when removing its guard still passed it (black on that accent also clears the large-text bar; its run is now 11 pt).
- **Traps:** 222. New: 217 (PDF, both page-label forms) and 218–222 (PowerPoint); 219–221 carry FOUND A REAL BUG chips. The released v1.165.0 analyzer fails all six, each with its stated symptom (217 at 100/A, 219 at a false 79/C, 221 at a false 69/D); removing the `useBgFill` guard alone fails 222, and the first, narrower page-label rule fails 217 too.
- **Gate:** `office-encoding-invariance` is now 89 encodings, adding text colour from the master's body style, text colour from the text box's own style, and shrink-to-fit in thousandths and as a percentage. The released analyzer diverges on both colour variants; breaking the percentage reading diverges its variant.
- **Ledger:** 353 rows. All gates green. `pnpm audit --prod`: 6, the same six.
- **Follow-up for the user:** Word and Excel compute their tints and shades; PowerPoint's approved strict rule leaves its shades and see-through colours unknown. 59 runs in the test set's decks are unassessed for their text colour, and many more sit on shaded backgrounds.
- Write-up: `docs/powerpoint-text-colour-inheritance.md`.

## [1.165.0] - 2026-10-06

### Changed

Plan step 3: traps shaped like the programs that write Office files. The gate's report was built with each producer that runs here, compared with what the checker read, and its XML read: LibreOffice 26.2 (all 81 gate encodings re-saved), python-docx 1.2.0, python-pptx 1.0.2, openpyxl 3.1.5, docx.js 9.8.1, and two real Google Slides exports in the test set. Two findings were user decisions:

- **Alt text that is only a file name or placeholder word counts as missing, in every format** ("count it as missing"; WCAG failure F30). Producers write these when the author writes nothing:
  - Google Slides and python-pptx: the image's file name;
  - openpyxl: "Picture" on every image (its own source);
  - real PDFs: "image 1"–"image 4".

  Exact matches only (`isPlaceholderAltText`): the whole description must be an image file name or one placeholder word, optionally numbered. Each scorer names what the picture carries. A corpus scan found 19 hits and left 13 near misses ("Image related to 2008") alone.
- **A PowerPoint slide's background is followed to its layout and master** ("follow it"). It was read only from the slide, so explicitly coloured text on the default backgrounds of PowerPoint, Google Slides and python-pptx templates was never assessed.
  - Theme references (`bgRef`) resolve through the theme's fill styles under the master's colour map.
  - Colours are read strictly: modifiers, gradients and pictures stay unknown.
  - What the layout and master paint lies beneath slide content unless `showMasterSp="0"` hides it.
  - Placeholders inherit their position and fill.
  - A shape's own theme-style fill (`p:style/a:fillRef`) resolves too. Without that, white text in an accent shape would have been judged against the white slide behind it.

### Fixed

- **Bullets a slide's layout switched off were never read.** PowerPoint resolves a paragraph's bullet through its shape, the slide's layout, then the master; the parser read the master alone.
  - python-pptx's default template counted a subtitle and a slide number as list items: five for three.
  - A real agency deck's four hand-typed "•" bullets passed as a real list, under a layout that switches bullets off. It goes **100/A → 89/B** (list 75, Minor, 1.3.1).

  Footer, date, slide-number and header placeholders now take no bullets.

### Notes

- **Corpus movement**, every line verified:
  - `sample-1.pptx` (Google Slides): 79/C → 69/D, nine file-name descriptions. Its contrast 100 → 85 comes from two titles typed in the band's own blue, invisible beside the visible ones.
  - ILHEALS newsletter and remediated copy: 89/B → 69/D ("image 1"–"image 4").
  - Elder Abuse (remediated): alt text 100 → 0.
  - CIEG: alt text 83 → 81, from one descriptive file name.
  - Communication deck: 100/A → 89/B.
  - DEI deck: contrast 48 → 50.
  - `sample-2`: contrast newly assessed, 100.
- **Tests:** 4,081 (API 2,100 · Web 1,931 · CLI 50) across 226 files. New: `pptxBulletInheritance` (8), `placeholderAltText` (28), `pptxInheritedBackground` (16), `qpdfParser` +3, RED first except two guards that fail when the fill reading is reverted.
- **Traps:** 216. The 11 new ones are 206–216; 206 carries a FOUND A REAL BUG chip. The stashed analyzer fails 206–213 and 210. 214–216 pin producer shapes that are already read correctly:
  - docx.js declares no language anywhere;
  - LibreOffice drops PowerPoint's Header Row mark;
  - python-docx has no header-row or alt-text API.
- **Gate:** `office-encoding-invariance` is now 85 encodings, adding the background from the master, as the master's colour, and from a layout, plus bullets from a layout.
- **Ledger:** 347 rows. All gates green. `pnpm audit --prod`: 6, the same six.
- **Follow-ups:** OpenDataLoader, the remediation tagger, writes "image N" (now caught) and "Table (page N)" (outside the approved rule); PowerPoint text-colour inheritance is not resolved.
- **Waiting** on the user's Google Docs, Sheets and Slides and Apple Pages and Keynote files. Write-up: `docs/producer-shaped-traps-plan-step-3.md`.

## [1.164.1] - 2026-10-06

### Fixed

- **Trust page:** the paragraph that closes the list of bugs found and fixed ("And the battery is not just spelling tests…") now spans the card's full width, like the list above it. It was capped at 70 characters by the card's paragraph rule. The fix is one inline style in the brief template, carried by build-brief into both the standalone brief and the in-app `/trust` body.

### Security

- **`shell-quote` raised to 1.12.0** through the existing `pnpm.overrides` entry (`^1.9.0` → `^1.11.0`). This closes a critical advisory that appeared in `pnpm audit --prod` after v1.164.0 shipped: GHSA-pqg4-j6r4-53mv, command injection through a line terminator in `quote()`.
  - Its only path is `@nuxt/devtools → launch-editor`, the development "open in editor" helper. `shell-quote` appears nowhere in the built `apps/web/.output`, so the live service never carried it.
  - The lockfile change is that one package (1.10.0 → 1.12.0), and `launch-editor`'s `^1.8.4` range admits it.

### Notes

- **Tests:** 4,026, unchanged.
- **`pnpm audit --prod`:** 6, the same six as v1.164.0 (it read 7 before the override).

## [1.164.0] - 2026-10-06

### Added

- **`pnpm office-encoding-invariance`: the Office twin of the PDF encoding gate, now in CI.** It builds one Word document, one deck and one workbook, re-emits each in every legal encoding of the same meaning (81 in all), and requires an identical verdict within each family. The verdict is the score, the grade, every category, and a fingerprint of what the parser read: headings, slide titles in order, alt text, link text, table headers and contrast pairs.
  - **Word:** language placement, five heading encodings, list numbering on the style, three header-row marks, borders from a style or on cells, VML and AlternateContent images, field-code links, theme colours, and every spelling of bold on and off.
  - **PowerPoint:** `ctrTitle`, four language placements, scheme colours, grouped and AlternateContent pictures, `true`/`false` switches, and attribute order.
  - **Excel:** inline and rich-text strings, theme and indexed colours, `headerRowCount`, cells without `r=`, and no `<dimension>`.
  - **All three:** pretty-printed, a byte order mark, UTF-16, numeric character references, renamed prefixes, Strict, absolute targets, stored entries, and no directory entries.

  Step 2 of the plan approved on 2026-10-06.

### Fixed

The gate's first run found seven defects, each now pinned by a trap. No document in the corpus changed score.

- **Numeric character references were never decoded** (all three formats). Real PowerPoint writes line breaks in alt text as `&#xA;`, so descriptions carried the literal code, and a description of only line breaks counted as a description. The parser now decodes exactly what XML 1.0 defines, in one pass. A forbidden reference is left as written, and a DOCTYPE is still rejected before parsing.
- **A file whose parts are UTF-16 was refused** as "not a supported document". OPC allows UTF-8 or UTF-16. Parts are now decoded by their byte order mark.
- **Word read "bold switched off" as bold.** python-docx writes `run.bold = False` as `<w:b w:val="0"/>`, so short 14-pt plain lines became typed headings (a 1.3.1 deduction). `w:val="off"` also passed as large text. Bold is now read by value everywhere.
- **Excel read `<b val="0"/>` as bold,** so 14-pt grey text passed contrast as large text: a failure missed.
- **PowerPoint and DrawingML understood only "1"/"0", not "true"/"false".** A slide hidden with `show="false"` was judged, `b="true"` was not bold, and a picture marked decorative with `val="true"` read as undescribed, in all three formats.
- **PowerPoint slide order depended on attribute order and target form.** `<p:sldId r:id=… id=…/>` lost the slide once prefixes were stripped, and `/ppt/slides/…` targets resolved to `ppt/ppt/…`. Either way the report fell back to file names and named the wrong slide.
- **Excel rows and cells without `r=` lost their position,** so link text went unread and links unassessed. Positions are now computed as the standard defines.

### Notes

- **Tests:** 4,026 (API 2,045 · Web 1,931 · CLI 50) across 223 files. `officeEncodings.test.ts` (21) was written first; 20 failed for the predicted reasons, and the 21st is a passing baseline guard.
- **Traps:** 205. Seven are new (199–205), each with a FOUND A REAL BUG chip, and the stashed analyzer fails all seven. Reverting each of the 13 individual fixes alone is caught every time (table in the write-up).
- **Verified producer behaviour:**
  - python-docx 1.2.0 writes `<w:b w:val="0"/>`.
  - python-pptx 1.0.2 writes `b="0"`/`"1"`.
  - openpyxl 3.1.5 writes absolute worksheet targets and inline strings, and does not write `<b val="0"/>`.
- **Score ledger:** re-blessed at 336 rows; only the seven new trap rows, and every existing row unchanged. All gates green. Write-up: `docs/office-encoding-invariance-gate.md`.

## [1.163.0] - 2026-10-06

### Fixed

Table traps, round 2: the three questions round 1 left open. Each direction was a user decision.

- **A PDF table with no header cells that draws nothing is a layout grid, as in Word** ("detect drawn lines"). Word has never scored a bare grid; the same grid saved as a PDF became a `<Table>` with no `<TH>` and was accused of a missing header row. PDF now reads what the page draws.
  - The analyzer matches each table to its area on the page by marked-content id (`contentIds`, in pdf.js's own `p12R_mc3` form).
  - It walks the operator list for visibly painted lines and fills, tracking transforms and colours.
  - A header-less table with nothing drawn in its area is excluded from scoring, with an advisory.

  A ruled table is still accused. With no evidence either way, the old rule stands. The scorer and gate rules 7 and 7c share one predicate (`isPdfDataTable`). On the corpus, 38 header-less tables draw lines, including the real budget tables, which are still accused. No real document moved.
- **Headers that label nothing are reported** (report, don't score). Each case has a marked header structure, so WCAG 1.3.1 is met on paper and the score is unchanged:
  - a marked header row whose cells are all empty, in Word and PowerPoint;
  - `<TH>` cells with no text and no `/Alt`, in PDF;
  - Excel tables still headed with Excel's own default names ("Column1", "Column2").

### Notes

- **Tests:** 4,005 (API 2,024 · Web 1,931 · CLI 50) across 222 files. New: `pdfTableDrawn.test.ts` (16) and `tableHeaderLabels.test.ts` (10), RED first.
- **Traps:** 198. Six are new:
  - 193: a header-less PDF table drawing nothing → 100/A
  - 194: the same table, ruled → 45, 79/C
  - 195–198: empty `<TH>` cells, an empty Word header row, an empty PowerPoint header row, and Excel's "ColumnN" names → each 100/A, with the advisory

  The stashed analyzer fails 193 and 195–198. PDF traps 08, 27 and 76, whose defects live in data tables, now draw ruled lines as real exporters do, and 27's check is strengthened. Blinding the drawn-line detector fails 27, 76 and 194.
- **Score ledger:** re-blessed at 329 rows; only new trap rows. All gates green. `pnpm audit --prod`: 6, the same six. Write-up: `docs/table-traps-round-2-pdf-drawn-tables-and-empty-headers.md`.

## [1.162.0] - 2026-10-06

### Fixed

The first round of table traps, written before any fix: the user asked for more after noticing that tables cause the most problems, and 7 of the first 15 checker bugs on the trust page were table bugs.

- **Word decides layout vs data by what a table draws, not by which elements it carries.** Since the 2026-08-29 legal-only sweep, a table with nothing drawn and no header marks has been a layout construct: never scored, with an advisory. The implementation counted elements instead.
  - **A grid whose borders were all explicitly switched off** (`w:val="nil"` or `"none"`, as Google Docs, LibreOffice and pasted web content write an invisible table) was accused of a missing header row: 45, a C ceiling. This is the border twin of v1.157.0's "no shading" bug.
  - **A table style that draws nothing** made a grid a data table: Google Docs' "a", or Word's own Normal Table. A style now draws only if its table, cell or conditional-format properties carry a visible border or shading, through `basedOn`. An undefined style is still treated as drawn, except Normal Table.
  - **A data table drawn with borders on its cells** instead of the table was never checked at all, so its missing header row (a real WCAG 1.3.1 failure) went unreported. The table's own cell borders now count.

  The bare-grid advisory now says "nothing drawn" rather than "no table style".

### Notes

- **Tests:** 3,979 (API 1,998 · Web 1,931 · CLI 50) across 220 files. `docxService.test.ts` gains 8.
- **Traps:** 192. Seven are new, every one run before any fix:
  - 186: an invisible-bordered Word grid → 100/A, FOUND A REAL BUG
  - 187: a grid whose style draws nothing → 100/A
  - 188: a cell-bordered data table with no header row → 45, 79/C
  - 189: 188's twin with Header Row ticked → 100/A
  - 190: a Table Grid-styled data table with no header row → 45, 79/C (the guard for the style rule)
  - 191: a PDF table grouped in THead/TBody/TFoot → 100/A
  - 192: a PDF schedule with headers down the first column → 100/A

  186–188 failed on the old code. Removing what 190, 191 and 192 guard fails each one: a styled table slips through, a grouped table drops out of scoring, a row-header table is docked to 89/B.
- **Score ledger:** re-blessed at 323 rows. Only the new trap rows; no real document moved. No real Word file in the test set carries a table style, which is itself the finding.
- **Open, for the user** (write-up §4):
  - PDF layout grids, which Word exempts but the same grid saved as a PDF is accused;
  - header cells that are empty;
  - Excel tables still headed "Column1, Column2…".
- **`pnpm audit --prod`: 6**, the same six as v1.161.1. Write-up: `docs/table-traps-round-1-word-tables-drawn-not-marked.md`.

## [1.161.1] - 2026-10-06

### Security

- **6 of the 12 advisories disclosed in v1.161.0 are closed.** None was reachable in production (see the v1.161.0 entry); they are updated anyway, so the scan reads clean instead of needing an explanation for each:
  - **`proxy-addr` 2.0.7 → 2.0.8** (GHSA-jqcg-44mw-7w3h, critical). Express's client-IP parser in the API. The flaw is in subnet trust matching; the API trusts a hop count, which never reaches that code.
  - **`vue` 3.5.29 / 3.5.41 → 3.5.43**, bringing `@vue/server-renderer` 3.5.43 (GHSA-g2v6-rqmx-r4w6, high). The web tier's server renderer. The flaw needs attribute names from untrusted input; the web app binds none. Both Vue copies are now one.
  - **`source-map-js` 1.2.1 → 1.2.2** (GHSA-68fv-2mgg-jv7q, high). Ships in the web server bundle as a dependency of Vue's template compiler; the flaw is in parsing indexed source maps, which no server code does.
  - **`seroval` 1.6.2 → 1.6.8** (GHSA-jp82-f5mq-hwhp, high) and **`postcss-selector-parser` 7.1.5 → 7.1.6** (GHSA-rj75-hqrm-r3gf, moderate). Build tooling, absent from the production bundle.

  Each is held by a new `pnpm.overrides` floor (`proxy-addr`, `vue`, `seroval`, `source-map-js`, `postcss-selector-parser@7`); no framework version moved.
- **Six remain:**
  - **`simple-git` ×4** (2 critical, 2 high), reached only through `@nuxt/devtools`, which runs during local development and is absent from the production bundle. The fixed versions are a new major (4.x) that exports only a named `simpleGit`. `@nuxt/devtools` 3.4.1 loads it as `import Git from 'simple-git'`, so overriding it would break the local dev server, and the only newer devtools is a 4.0 beta. It clears when devtools moves.
  - **`braces`** and **`node-forge`**: still no fixed version published.

### Notes

- **Verified:** lint, typecheck, all 3,971 tests, the production build, and the score ledger (no score moved).
- **The built server ships the patched packages:** `@vue/server-renderer` 3.5.43 and `source-map-js` 1.2.2.
- **Server smoke test:** the home, trust, technical-details, data-retention and announcements pages each render 200 with their full content.
- **`pnpm audit --prod` for this release: 6** (2 critical, 4 high), all as above.

## [1.161.0] - 2026-10-06

### Fixed

The three items v1.160.0 left open. Two directions were user decisions.

- **PDF section titles tagged as plain paragraphs are now scored, as Word's always were** (user decision). In a PDF that has heading tags, a line that looks like a section heading but is tagged as an ordinary paragraph costs 15 points, at most 40, and names WCAG 1.3.1. That is Word's exact formula for a paragraph formatted to look like a heading. PDF's visual-heading check used to run only on documents with no heading tags at all, so two agency annual reports (3 heading tags, about 70 section titles tagged as paragraphs) read "Heading Structure 100 — No issues found". The new `untaggedVisualHeadings` was measured against the corpus first. Its guards remove every false shape found there, and each is proven by a test that fails without it:
  - cover pages and letterheads (lines must appear on two or more pages);
  - pull quotes (the line must be most of its paragraph);
  - captions and source lines;
  - lines ending mid-sentence;
  - anything tagged other than as a paragraph.
- **The language marked on the text counts in Word, and must cover most of it in PowerPoint** (user decision: one rule). Word read only its document default, so a file fixed exactly as this report advised (select all → Set Proofing Language, which marks every run) was still accused of declaring no language. PowerPoint credited any run's language, so one stray marked word stood in for a whole deck. Now, in both, with no document-wide default the language declared on more than half of the text is the document's language. The majority is counted by language, so en-US and en-GB together are English. Word follows run, character-style and paragraph-style languages through `basedOn`, and the finding says when the language comes from the text. The "no language" advice now says to select the text first, in the scorers, gate rules and action plan.
- **PowerPoint gets its own best-practice row for bare layout grids** (`pptx-layout-grids`), the twin of Word's. Since v1.160.0 PowerPoint reports such grids, and until now nothing in the catalog read that line for a deck. The catalog is now 43 practices (PDF 21 · Word 9 · PowerPoint 5 · Excel 8). The README's "41 practices … PowerPoint 3" had been stale since PowerPoint's descriptive-link row was added.

### Notes

- **Tests:** 3,971 (API 1,990 · Web 1,931 · CLI 50) across 220 files, written test-first.
  - `visualHeadings.test.ts`: 8 → 35. Every guard has a test that fails without it.
  - `headingTitleParity.test.ts` (+6): Word and PDF cost the same.
  - `languageParity.test.ts` (+8).
  - `bestPracticesOffice.test.ts` (+7).
- **Traps:** 185. Seven are new:
  - 179: untagged section titles → heading score 60, 79/C, FOUND A REAL BUG
  - 180: its twin with the titles tagged H2 → 100/A
  - 181 / 182 / 183: a cover page, a pull quote and captions → all 100/A
  - 184: a Word file whose language is set only on its text → 100/A, FOUND A REAL BUG
  - 185: a deck whose only language mark is one French word → 79/C

  The analyzer changes stashed fail 179, 184 and 185 with the old symptoms. Removing each guard fails its held trap.
- **Score ledger:** re-blessed in this commit at 316 rows. Four real PDFs lost a heading score they had never earned; all stay D for other failures:
  - FINAL REPORT: 69 → 64
  - Juvenile Justice 2007: 68 → 62
  - SFY24: 69 → 66
  - SFY25: 69 → 67

  Plus seven new trap rows. No Office row moved. `best-practice-basis`: three new heading pairings reviewed and recorded (each is about tagged headings, not missing tags).
- **`pnpm audit --prod`: 12** (3 critical, 8 high, 1 moderate). Ten were published since v1.160.0; none is reachable in production.
  - `simple-git` ×4 (Nuxt devtools), `seroval` and `postcss-selector-parser` are dev or build tooling and do not ship.
  - `source-map-js` ships in the web server bundle (a dependency of Vue's template compiler), but its flaw is in parsing indexed source maps, which no server code does.
  - `proxy-addr`'s flaw is in subnet trust matching. The API trusts a hop count (`trust proxy` = 1), which Express evaluates without that code.
  - `@vue/server-renderer`'s flaw needs attribute names from untrusted input. The web app binds none.
  - `braces` and `node-forge` have no fix published.

  The dependency pass follows as v1.161.1. Write-up: `docs/untagged-visual-headings-and-text-language-fix.md`.

## [1.160.0] - 2026-10-05

### Fixed

The smaller cross-format differences left from v1.157.0's sweep, and three more found while closing them. Two directions were user decisions.

- **One ratio rule for alt text and link names, in every format.** PDF floored the share of items that pass; Word, PowerPoint and Excel rounded it, then capped any failing category at 85 (a v1.36.0 convention PDF never adopted). At band edges the letter differed: 16 of 23 images described was 69 (C ceiling) as a PDF and 70 (B ceiling) as a Word file. All four now use `shareScore` (`packages/shared`): floor, no cap.
- **A damaged properties part is "could not be read", not "no title", in PowerPoint and Excel.** Word has kept the two apart since 2026-09-01. PowerPoint and Excel read the same part with no guard, so a corrupt `docProps/core.xml` produced a confirmed WCAG 2.4.2 failure about a title the checker never saw. Both now record the part's state, leave the title half unscored, and skip the 2.4.2 rule.
- **A PowerPoint table stripped bare is a layout grid, as in Word.** A table with no style (or "No Style, No Grid"), no visible cell border or fill and no header row is no longer scored or gated as an unheadered data table. It was costing 1.3.1 and a C ceiling that the Word file never paid. Insert → Table always writes a style, so this exempts only tables an author deliberately stripped. Word's bare-grid advisory is reported instead.
- **Light text on Excel's plain grid is now checked.** A cell with no fill shows the white grid, just as unshaded Word text sits on the white page, and Word has always checked that. Excel left every no-fill cell unresolved, so light-grey text typed onto the grid was never caught. Non-solid patterns, gradients and sheets with a background picture stay unresolved. Because Excel writes an explicit colour on its default font, most workbooks' contrast is now checked and passing where it used to be "not assessed".
- **Word and PowerPoint now check a declared language the way PDF does.** Two checks:
  - A declaration that is not a language code (`english`, `en_US`).
  - A code the text overwhelmingly contradicts (`languagePlausibility.ts`).

  Either earns half the language credit and names 3.1.1. Both used to get full credit. Office adds one guard, because Office also declares language per run: a language the file declares anywhere is never called a mismatch. Word's autodetect, or Set Proofing Language on a selection, marks the passage, and a screen reader switches to it there. The text sample stays inside the OOXML worker, so no document text is stored.
- **Word's document language is read from where Word declares it.** It used to be the first `w:lang` anywhere in `styles.xml`, so a "French Quote" character style could become an English document's language. It is now read from `docDefaults`, then the default paragraph style, then the core properties.
- **The action plan routes Office language problems to the language step.** Word's and PowerPoint's own "no language" lines were never matched, and the language-only step accepted only a `Document title:` line, so an Office file with a fine title and a language problem (and, from this release, a PowerPoint deck with a mismatched language) was told to "give the document a title and set its language". It now gets "Fix the document's language declaration".
- **Header and footer images stay scored, and are now explained** (user decision). When an undescribed image sits in a page header or footer, usually a letterhead logo, the alt-text finding says so and gives the route for a decorative one: Mark as decorative, which stops it counting. It also explains why the PDF may not flag it: Word's PDF export marks header content as artifacts.

### Not changed

- **Proportional scoring stays** (user decision): one undescribed image of one loses all the visual information, one of ten loses a tenth.
- **PDF still cannot see a visual heading beside real heading tags.** Its visual-heading census runs only when a document has no heading tags. This is a documented automation limit.
- **Office contrast keeps its round-and-cap rule.** PDF does not score contrast, so no difference between formats remains there.

### Notes

- **Tests:** 3,923 (API 1,949 · Web 1,924 · CLI 50) across 220 files, written test-first. Every new behaviour was RED for the predicted reason first. New files:
  - `ratioParity.test.ts` (13).
  - `coreGuardParity.test.ts` (6, end to end).
  - `languageParity.test.ts` (19, PDF/Word/PowerPoint, the Office guard both ways, and Word's language source).
- **Traps:** 178. Nine are new:
  - 170: a PowerPoint bare layout grid → 100/A, FOUND A REAL BUG
  - 171 / 172: Excel light grey vs near-black on the plain grid → 69/D vs 100/A
  - 173 / 174: Word Spanish declared English vs marked Spanish → 89/B vs 100/A
  - 175: a PowerPoint damaged properties part → 100/A, FOUND A REAL BUG
  - 176 / 177: a Word header logo without alt text vs marked decorative → 79/C (with advice) vs 100/A
  - 178: a Word report with 16 of 23 images described → alt text 69, 79/C, FOUND A REAL BUG

  Four new twin orderings. With the analyzer changes stashed, all seven caught and bug traps fail with the old behaviour's exact symptoms; the two held twins pass both ways.
- **Score ledger:** re-blessed in this commit at 309 rows. Three real controls changed a category without changing their overall score or grade (all three are capped at 79/C by another category):
  - `DVFRWebsite Changes.xlsx`: contrast null → 100
  - the Dynamics of Domestic Violence deck: alt text 62 → 61
  - `sample-2.pptx`: alt text 85 → 92

  Plus nine new trap rows; no PDF moved.
- `pnpm audit --prod`: 2 (`braces`, `node-forge`, no fix published). Write-up: `docs/cross-format-parity-smaller-inconsistencies-fix.md`.

## [1.159.0] - 2026-10-05

### Fixed

The remaining three differences from v1.157.0's cross-format check, where the same defect graded differently by file format. The direction of each was a user decision.

- **A list typed by hand no longer drops a Word or PowerPoint file to D.** Both scored lists as the share of real list items, so a list typed entirely by hand scored 0 (Critical). That was the harshest outcome in any format for a failure that loses only the list structure: every word is there and reads in order. It now floors at the Moderate band, `TYPED_LIST_FLOOR`. That is deliberately the same value as an unmarked table (45), so a C at most. Partly typed lists that already scored above the floor are unchanged. PDF still does not score typed bullets; it could only infer them from extracted text, where Word's evidence is exact. That is a documented automation limit, not a severity difference.
- **A PowerPoint deck whose section headings are all typed into text boxes now costs what the same headings cost in Word or a PDF.** With no titled slide anywhere and two or more typed headings, the sections exist only visually and the outline is missing entirely:

  | Format | Score | Severity |
  |---|---|---|
  | Word | 30 | Critical |
  | PDF | 0 | Critical |
  | PowerPoint (before) | 70 for two headings, 60 for four or more | Minor or Moderate |

  PowerPoint now uses Word's exact formula: 70 points off with no titled slide, or 15 per typed heading (max 40) beside titled slides.
- **Word, PowerPoint and Excel titles get the check PDF titles always had.** A title that is a file name or a program's default does not identify the document: W3C failure F25, WCAG 2.4.2. PDF has scored that since the legal-only sweep; the Office formats never checked titles at all.
  - **No format knew PowerPoint's own default, "PowerPoint Presentation".** Every deck made from a template that carries it inherits it, including the agency template in the control corpus.
  - **One check for every format.** The classifier moves to `titleShape.ts` (re-exported from `pdfjsService.ts`). Word, PowerPoint and Excel titles now get PDF's treatment: half the title credit and 2.4.2 named in the verdict, or an unscored advisory for a file-name-shaped title that still names the document.
  - **The default joined the tool-default list** in every format.
- **The action plan's title step now recognizes Word, PowerPoint and Excel.** It matched only PDF's strings, and missed PDF's own F25 line ("is a filename…", not "looks like a filename…"). Every Office title problem, and every PDF F25, therefore fell to "Give the document a title and set its language", including on files whose language was set. Excel gets its own step ("Give the workbook a title"), because a workbook has no language to set.

### Notes

- **Tests:** 3,865 (API 1,897 · Web 1,918 · CLI 50) across 217 files, written test-first. 30 API tests were RED for the predicted reasons before the change, then 5 web.
  - `titleParity.test.ts` (new, 32 tests) gives the same title string to all four formats and requires one verdict.
  - `headingTitleParity.test.ts` now also pins the Critical band at two or more heading-like lines.
- **Traps:** 169. Four are new:
  - 166: a Word memo whose only list is typed → 45, 79/C
  - 167: a deck titled "PowerPoint Presentation" → 89/B, FOUND A REAL BUG
  - 168: a memo titled with its own file name → 89/B
  - 169: a workbook whose file-name-shaped title still names it → 100/A

  Traps 145 (two typed headings, 89/B → 69/D) and 152 (a typed list, 69/D → 79/C) assert the new rules. Restoring the old analyzer fails all six with the old behavior's exact symptoms.
- **Score ledger:** re-blessed in this commit at 300 rows. Two real controls changed a category without changing their grade:
  - the ICJIA template deck's title: 100 → 75
  - the Freshservice guide's typed list: 0 → 45

  Both stay D for their other failures. Plus the two trap moves and four new rows; no PDF moved.
- `pnpm audit --prod`: 2 (`braces`, `node-forge`, no fix published). Write-up: `docs/cross-format-parity-lists-headings-titles-fix.md`.

## [1.158.0] - 2026-10-05

### Fixed

- **A Word memo with one bold title line is no longer graded down for missing headings.** A document with no heading markup fails WCAG 1.3.1 only if it *visually* has section headings the markup does not convey. PDF has followed an evidence rule since 2026-09-02, adopted after a one-page chart graded 69/D on page count alone: **one** line that looks like a heading is the document's title, and **two or more** are sections. Word and PowerPoint never adopted it:

  | Format | One title line, no heading markup |
  |---|---|
  | PDF | not scored (A) |
  | Word | 70 points off, Critical (caps at D) |
  | PowerPoint (lone typed title, no titled slide) | 15 points off, Minor (caps at B) |

  The threshold, `VISUAL_HEADINGS_FOR_FAILURE`, now lives in `packages/shared` and is read by all three scorers and their conformance-gate rules. A Word document with no Heading styles and one heading-looking paragraph is no longer scored on headings; the finding still names the line. A deck with no titled slide and one typed heading gets an advisory. Two or more such lines, or a fake heading beside real headings, are scored and gated exactly as before.
- **"Can I trust this?" drops "alone"** after its three live 30-day figures (check-ups, re-checks, saved changes), as asked. The counts are live, so the framing has to read right at any size; a build guard now refuses the phrase.
- **The Markdown and Word twin of the brief named only six of its eight checker bugs.** It now names all nine, including this release's. The HTML page and the in-app `/trust` page already listed every one.

### Notes

- **Tests:** 3,813 (API 1,850 · Web 1,913 · CLI 50) across 216 files, written test-first.
  - Seven new Word and PowerPoint scorer tests: three RED before the change, four guards.
  - `headingTitleParity.test.ts` (new, 10 tests) pins the threshold in all three formats. With the old Word and PowerPoint rules restored, exactly their lone-title assertions fail.
  - One existing PowerPoint fixture, a one-slide deck with one typed heading and no title, was precisely the lone-title case. Its typed heading now sits beside a titled slide, so it still proves that a typed heading is scored.
- **Traps:** 165. Three are new:
  - 163: a Word memo with one bold title line → 100/A, FOUND A REAL BUG
  - 164: two bold section lines → still caught, 69/D
  - 165: a one-slide deck with a typed title → 100/A

  Sabotage: the old rules fail 163 and 165 with exactly the reported symptoms ("a lone title line was scored 30", "a lone typed title cost 15 points").
- **Score ledger:** re-blessed in this commit at 296 rows. One real control moved: `ICJIA_Freshservice_Quick_Guide.docx` went 59/F → 69/D. Its only heading-like line is its own title, "Freshservice Quick Guide". That line is still named in the report, just no longer scored, and the guide stays a D for its other failures. Plus three new trap rows.
- **Still open:** at two or more heading-like lines, PowerPoint's typed-heading deduction stops at Minor/Moderate while Word and PDF go to Critical. That is its own decision. Write-up: `docs/one-title-line-heading-parity-fix.md`.

## [1.157.1] - 2026-10-05

### Security

- **24 of the 26 advisories disclosed in v1.157.0 are closed.** None was reachable in production — see the v1.157.0 entry — and they are updated anyway, so the scan reads clean instead of needing an explanation for each:
  - **`devalue` 5.9.1 → 5.9.4.** This is the one that ships in the production web server: Nuxt's renderer serializes each page's data with it. Clears six advisories, including GHSA-j22f-vq7h-c4qm and GHSA-mcm9-63f2-9j32.
  - **`undici` 8.10.0 → 8.11.2.** A dependency of `nuxt`, absent from the built server bundle. Clears eleven advisories, including GHSA-rfgv-xxqx-mfg5, GHSA-w293-vg96-wgc3 and GHSA-vp8m-p9jh-q5pm.
  - **`brace-expansion` 2.1.4 → 2.1.7 and 5.0.9 → 5.0.12.** Glob matching in nitropack's build-time tooling. Clears six advisories: GHSA-qhr7-859c-m2p7, GHSA-6j4f-fj2g-mc7p and GHSA-q2hr-2g5m-vwhr, each on both lines.
  - **`multer` 2.3.0 → 2.4.0.** The API's upload parser. Clears GHSA-3pph-fpjx-jg34, which affects `diskStorage` only; both parsers here use `memoryStorage()`. 2.4.0 also drops multer's own `concat-stream` and `typedarray` dependencies. The v1.156.4 field-name limits and the upload-route tests that pin them still hold on 2.4.0.

  `devalue` and `undici` are held by new version-scoped `pnpm.overrides` floors (`devalue@5`, `undici@8`). The existing `brace-expansion@2` and `@5` floors were raised; `multer`'s own range moved.
- **Two remain, and no fixed version exists for either:**
  - **`braces` ≤ 3.0.3** (GHSA-vfj7-8cjw-p6xm): nitropack's build-time file globbing.
  - **`node-forge` ≤ 1.4.0** (GHSA-86w9-cpqp-85rv): the Nuxt dev server's self-signed HTTPS.

  Neither ships in the production server bundle. `pnpm audit --prod`: **2 vulnerabilities** (was 26), both of these.

### Notes

- The lockfile moved exactly those five packages, plus multer's two dropped dependencies. **`fast-xml-parser` did not move** (5.10.1), so no OOXML control re-verification was owed. The built server now carries `devalue` 5.9.4, and still no `undici`.
- Every gate was re-run on the new tree:
  - lint, typecheck and build clean; tests 3,796 (API 1,833 · Web 1,913 · CLI 50) across 215 files
  - `synthetic-controls` and `synthetic-office-controls`: **ALL TRUTHS HELD** (162 traps)
  - `score-ledger`: **NO SCORE MOVED** (293 rows)
  - `resave-invariance`, `encoding-invariance`, `legal-basis` and `best-practice-basis` all green
- No application code changed.

## [1.157.0] - 2026-10-05

### Fixed

- **A Word table with its Header Row box ticked is no longer reported as having no header row.** A real agency meeting agenda graded 69/D, with every category at 100 except one: a bordered roll-call table reported as "1 data table(s) have no header row". Its header row was marked with **Table Design → Header Row**, which is how Microsoft tells authors to mark one. Microsoft's support article on accessible Word documents gives exactly that step, and its Accessibility Checker accepts "the header box selected". Word 365 tags that row `<TH>` when it saves a PDF, and this tool has always honored the identical checkbox in PowerPoint and Excel. The Word parser, though, accepted only **Table Layout → Repeat Header Rows**. The report's own advice told Word authors to tick Header Row, so an author who followed it was still flagged. The checkbox now counts, whether it is stored as `w:tblLook` firstRow or as the legacy hex bit Word 2007 wrote. It never makes a bare grid a data table, because Word ticks it on every table by default. The agenda re-grades **69/D → 100/A**. A census of every Word table in the corpus showed it is the only control whose result changes.
- **The same table defect now costs the same in every format.** A data table whose header row is unmarked fails WCAG 1.3.1 the same way (W3C failure F91) whatever program made the file. Until now:

  | Format | Old score | Old ceiling |
  |---|---|---|
  | Word, PowerPoint | 30 per table, Critical | 69/D |
  | PDF | 45, Moderate | 79/C |
  | Excel | 100 − 30 per table: 70, Minor | 89/B |

  The Office values were written in July, five weeks before the severity cap made a category's band a grade ceiling, and were never re-checked. All four formats now score such a table exactly 45 (`UNHEADERED_DATA_TABLE_SCORE`, the PDF rubric's own result), so an otherwise-clean file caps at 79/C everywhere. Moderate is the right band: it is a confirmed Level A failure, but every cell's text is still there and reads in order. The scores are now averaged over data tables only, as PDF always has been. A layout grid beside the table no longer dilutes it to Minor, and Excel no longer subtracts 30 per table (two headerless tables used to score 40, four scored 0). A Word or PowerPoint file whose worst finding was such a table moves from D to C; an Excel workbook with one moves from B to C.
- **A borderless grid pasted from the web is no longer mistaken for a data table.** Pasted content carries `<w:shd w:val="clear" w:color="auto" w:fill="auto"/>` on every cell and run, which is the explicit mark for *no* shading. The layout heuristic counted any `w:shd` as shading, a sign of a styled data table, so such a grid could be scored and accused of 1.3.1. Only a real fill (hex or theme) or a pattern counts now.
- **The PDF advice no longer promises that Word writes `/Scope`.** Five places told authors that ticking Header Row in Word and re-exporting would make "Word write the scopes for you":
  - two findings in the PDF table checks
  - the best-practices row
  - the PDF/UA fix hint
  - the action plan's two-way-table step

  Four Windows Microsoft 365 "Save as PDF" exports in the corpus carry `<TH>` cells with no `/Scope` and no `/Headers` at all, while the three Acrobat PDFMaker exports carry `/Scope`. For a two-way table, the only kind where missing Scope is scored, the advice sent authors in a loop. The advice now says Word's built-in Save as PDF leaves Scope off, that Acrobat's PDFMaker add-in for Word writes it, and that it can be set in Acrobat after exporting.
- **Word fix-it steps now lead with Table Design → Header Row:** the finding, the conformance verdict, the WCAG remediation map, and the bare-grid advisory. The map keeps one note that Word 2016 and earlier also need Repeat Header Rows before a saved PDF marks the row. The scoring explainer gains one sentence on Office tables.

### Notes

- **Tests:** 3,796 (API 1,833 · Web 1,913 · CLI 50) across 215 files. Written test-first:
  - `tableHeaderParity.test.ts` (new, 27 tests) failed twelve ways, each for the predicted reason, before the scorer changes. It pins the 45, the Moderate band, the 79/C ceiling, no pile-up, no dilution, the mixed-table band and the 1.3.1 attribution in all four formats.
  - `docxService.test.ts` gained 8. Four were RED before the parser change; four are guards that held throughout.
- **Traps:** 162 (113 PDF + 49 Office). Six are new:
  - 157: the agenda as authored, Header Row ticked → 100/A
  - 158: box unticked, no repeat → 45, 79/C, 1.3.1 named
  - 159: Repeat Header Rows only → 100/A
  - 160/161: the first PowerPoint table pair
  - 162: the pasted borderless grid → layout, never accused

  Traps 08, 76, 105 and 136 now assert the same parity truth.
- **Sabotage:** restoring the old value fails 105, 136 and 160 ("severity Critical, not Moderate"). Restoring the old Word parser fails 157 ("Header Row ticked, yet the table scored 45") and 162 ("a pasted layout grid was scored 45 as a data table").
- **Score ledger:** re-blessed in this commit at 293 rows. Exactly the intended rows moved: 105 69/D → 79/C, 136 89/B → 79/C, and seven new rows (the agenda and six traps). Every other row is unchanged, real controls included.
- **Gates:** `legal-basis`, `best-practice-basis`, both batteries, `resave-invariance` and `encoding-invariance` all pass.
- Write-up: `docs/table-header-parity-and-word-header-row-fix.md`, which also lists four more cross-format mismatches found alongside this one and left for their own releases. The worst: a single bold title line with no heading styles grades D in Word, B in PowerPoint and A in PDF.
- **This release's dependency scan is not clean, and none of it comes from this change.** `pnpm audit --prod` reports 26 advisories — 12 high, 10 moderate, 4 low — published 2026-09-03 → 2026-10-01; none was reported by v1.156.4's scan of 2026-09-11. None is reachable in production:
  - **Build and dev tooling only (19):** `undici` via `nuxt` (11), `brace-expansion` (6) and `braces` (1) in nitropack's build tooling, `node-forge` (1) in the dev server.
  - **`devalue` (6):** ships in the web server, but only `stringify`/`uneval` are imported, for the server's own JSON-derived render state.
  - **`multer` (1):** affects `diskStorage` only, and both upload parsers use `memoryStorage()`.

  `braces` and `node-forge` have no patched version yet. Details per advisory are in the README's Security log.

## [1.156.5] - 2026-09-16

### Fixed

- **The upload box works without a mouse.** The accessibility check of September 16, 2026 found that the box every visit starts with answered only a mouse: Tab went from the introduction's last link straight to the Technical Details section below it, no key opened the file picker, and a screen reader met three lines of text with no role and no name. That is WCAG 2.1.1 Keyboard and 4.1.2 Name, Role, Value, both Level A, and it meant someone using a keyboard or a switch device could not choose a file to audit at all. The box was a `<div>` listening for clicks, with the file input hidden beside it. It is now a native `<button>`, so the browser supplies what was missing: Tab reaches it, Enter and Space each open the file picker, and its name is read from the words it shows — "Drop PDF, Word, PowerPoint, or Excel files here or click to browse for files to audit — up to 5 files, max 25 MB each", then the timing note. "for files to audit" is the only addition and it is visually hidden, so a screen reader hears what the box is for while the visible label still opens the name and speech input can say what it sees. The file input stays `display:none`: one tab stop, not two.
- **Its focus ring is the one the rest of the app uses, and it is measured in both themes.** A 2px outline in `--link`, drawn 2px outside the dashed border, so the page surface is what it sits on, on both sides: 7.79:1 in dark and 6.41:1 in light, against the 3:1 that WCAG 2.4.7 and 1.4.11 ask for. A mouse click draws no ring.

### Notes

- **Checked in a browser, before and after, on a local build.** Chromium driven by Playwright, against this repository's production build and a local API; no request reached audit.icjia.app. On v1.156.4 the Tab order never reached the box, `focus()` could not land on it, and the accessibility tree read it as `generic` with no name. On this release it is the fifteenth Tab stop from page load, straight after the introduction's WCAG 2.2 link and before the Technical Details section, reached once, with no invisible stop on either side. Enter, Space and a mouse click each opened the file picker, which still takes several files and the same four formats; the tree reads `button`, named from its contents; and the ring's colour and ratios were read from screenshot pixels, not from the stylesheet. Unfocused, hovered and dragged over at desktop width, and unfocused at phone width, the box is pixel-identical to v1.156.4 in both themes, and after a mouse click it is byte-identical to the old hover state. A generated one-page PDF dropped on it ran through the local job pipeline to its report, as it did on v1.156.4. axe-core 4.11.4 reports no WCAG 2.1 A/AA violations on the homepage in either theme at either width.
- Tests 3,761 (API 1,798 · Web 1,913 · CLI 50) across 214 files. Ten new guards in `accessibility.test.ts`, whose two DropZone tests had checked only that the box accepted PDFs and *looked* clickable: it is a native button that no role, tabindex or disabled state undoes; only buttons in the component listen for clicks; it is the only tab stop; pressing it opens the picker exactly once; its name opens with the visible label and says what it is for and what it accepts; drag-over styling and a real drop still work; the ring classes are present; and `--link` clears 3:1 against `--surface-body` in each theme, read from `main.css`, beside a control proving that check can fail. **Verified by sabotage:** restoring the `<div>` fails seven of the ten (the three stylesheet measurements do not depend on the component, and hold), and each of nine narrower breakages — `tabindex="-1"`, a focusable hidden input, the hidden words removed, the icon exposed, the picker unwired, the drop unwired, the ring colour removed, a faint `--link` in dark, a faint `--link` in light — fails its own guard, and the control fails in either theme once the border colour is made strong enough to pass. Two existing tests that located the box as a `<div>` and the timing note as a `<p>` now locate the new elements.
- Lint, format, typecheck and build clean. No analyzer, scoring or API source changed — only the version fields of those packages — so the corpus gates were not re-run.
- The check's eight other findings are not addressed in this release.

## [1.156.4] - 2026-09-11

### Security

- **One crafted upload could stop the service; it now gets a 400.** `multer`, which parses every upload to `/api/analyze`, `/api/analyze-job` and `/api/remediate`, is updated from 2.2.0 to 2.3.0. Before, two text field names — one with the largest possible array index, then an append onto the same name — raised an error inside the parser's own event handler, out of Express's reach, and ended the process ([GHSA-wc9g-mqfw-jrwm](https://github.com/advisories/GHSA-wc9g-mqfw-jrwm)). It took one anonymous request, and the advisory lists no workaround. This was reproduced against this API's real parsers before the upgrade: all three upload routes threw `RangeError: Invalid array length` and never answered. The new version catches the error.
- **A field name with a huge array index can no longer freeze the process.** A name such as `items[4294967294]` makes the parser build a maximum-length sparse array, and a second field on the same base walks all 4.29 billion slots synchronously ([GHSA-535w-7cp7-47q4](https://github.com/advisories/GHSA-535w-7cp7-47q4)). multer 2.3.0 closes this only for applications that opt in: its new `limits.fieldArrayIndexLimit` defaults to unlimited, so the upgrade alone would have left it open. Every upload parser here now sets it to 0. No form on this site sends a text field at all — the web app and the CLI send one file part and nothing else — so no field name needs an index. `/api/remediate` builds its own parser, and it imports the same exported number rather than keeping a copy that could drift.
- **`svgo` 4.0.2 → 4.1.0.** Two gaps in its `removeScripts` sanitizer ([GHSA-w27v-7q3p-w38r](https://github.com/advisories/GHSA-w27v-7q3p-w38r), [GHSA-4vpr-x523-8j87](https://github.com/advisories/GHSA-4vpr-x523-8j87)). It runs only at build time, minifying this project's own stylesheets, so nothing a visitor sends ever reached it; it is updated so the scan is clean rather than explained. `postcss-svgo` already permitted 4.1.0 — only the lockfile was stale — and a `pnpm.overrides` floor now keeps the tree from holding the vulnerable version.
- `pnpm audit --prod`: **no known vulnerabilities found** (was 6 — 4 high, 1 moderate, 1 low).

### Fixed

- **A refused upload is a 400, not a server error.** Every multer rejection other than file size — a refused field name, a second file, an unexpected part — reached the error handler with no status and was answered as a 500 "Internal server error", logged as a full error object that includes the field name the caller wrote. They are now 400s carrying multer's own short message, logged as the single status-and-path line that other client errors already use. File size keeps its 413 and its guidance.

### Notes

- Tests 3,751 (API 1,798 · Web 1,903 · CLI 50) across 214 files. A new file drives the real multer middleware of all three upload routes over a real socket: an over-limit index is refused, the crash pair is answered with a 400, and the single file part every client sends is still accepted. Verified in both directions — against multer 2.2.0 before the upgrade, where the crash reproduced on every route, and by sabotage after it: removing the limit from `/api/remediate` alone fails exactly that route's test, restoring multer's unlimited default fails all three, and removing the 400 mapping fails eight.
- The lockfile moved `multer`, `svgo`, and svgo's own `css-select`, `css-what` and `sax`, which nothing else here uses. **`fast-xml-parser` did not move** (5.10.1), so no OOXML control re-verification was owed. All four corpus gates were re-run anyway: `synthetic-controls` and `synthetic-office-controls` **ALL TRUTHS HELD** (113 + 43 = 156 traps), `score-ledger` **NO SCORE MOVED** (286 rows), `resave-invariance` **BYTE LAYOUT NEVER CHANGED A GRADE**.
- Built CSS checked rather than assumed: svgo 4.0.2 and 4.1.0 produce identical stylesheets from the same source. One stylesheet's hash still moves between builds, and it is not this release — it differs only in the order of two generated `@font-face` fallback rules with different family names, which the fonts module emits in varying order; the v1.156.3 source built both ways.

## [1.156.3] - 2026-09-11

### Fixed

- **An idle server's processor load reads 0.00 instead of "could not be read".** Whenever the server had been quiet for a while, the Server load card on `/status` said the processor load "could not be read on this server" — directly above the note, added in v1.156.1, promising that 0.00 is the ordinary resting reading. The cause was the third of v1.156.0's honesty rules: a load average of exactly zero across all three windows was treated as a machine that cannot measure itself rather than an idle one. Zeros are what Node reports on Windows, which keeps no load average, and the rule's own comment called it a guard rather than a live code path. It was live. The production server's load average decays to exactly 0.00 0.00 0.00 about an hour after its last audit and stays there between audits. It also flickered: watched on production's public payload, the card published 0.00 per core at 13:33:37 UTC and "could not be read" thirty seconds later — when the five-minute average, which the card does not even show, rounded from 0.01 to 0.00 — while the core count and memory went on reading normally.

  The platform now decides, never the value: the load average is reported as unmeasured only on Windows, and everywhere else a zero is published as the reading it is. The card needed no change — it already rendered a zero correctly, and was being handed `null` instead. This supersedes the third honesty rule in the v1.156.0 entry, which is left as written.

### Notes

- Tests 3,740 (API 1,787 · Web 1,903 · CLI 50). The test that pinned the zero rule now pins the opposite, and three guards are new: a platform without a load average stays unmeasured, Windows is the only such platform, and the card renders an idle 0.00 with a green dot and never "could not be read". Each was verified by breaking the code it guards and watching it fail; loosening the card's null check to a falsy one reproduces the reported screenshot word for word.
- All four corpus gates re-run: `synthetic-controls` and `synthetic-office-controls` **ALL TRUTHS HELD** (113 + 43 = 156 traps), `score-ledger` **NO SCORE MOVED** (286 rows), `resave-invariance` **BYTE LAYOUT NEVER CHANGED A GRADE**. No scoring rule was touched.
- The README's `/status` payload note now says a measured zero is published as `0`, and that `null` means only a platform with no load average.
- **This release's dependency scan is not clean, and none of it comes from this change.** `pnpm audit --prod` reports six advisories — four in `multer`, which parses every upload, and two in `svgo`, a build-time CSS minifier — all published on 2026-09-08 about four hours after v1.156.2 recorded a clean scan, so that record was accurate when written. Two of the `multer` advisories are reachable by an unauthenticated upload request; all six are closed in v1.156.4, released alongside this version.

## [1.156.2] - 2026-09-08

### Security

- **Three moderate advisories cleared; the production dependency scan is clean again.** `pnpm audit --prod` reports **no known vulnerabilities**, down from three. Two were `qs` 6.15.3, reached through Express's query parsing — an array-limit bypass via bracket-key comma parsing ([GHSA-x5fp-wj9c-mxmx](https://github.com/advisories/GHSA-x5fp-wj9c-mxmx)) and a denial of service via an attacker-controlled `isBuffer` ([GHSA-4mjr-xmp4-gh2g](https://github.com/advisories/GHSA-4mjr-xmp4-gh2g)); the existing `qs` override moved from `^6.15.2` to `^6.16.0`, which is the floor that actually forces the fix — the older caret already permitted 6.16.0, and the lockfile had simply never been refreshed. The third was `@tiptap/core` 3.20.1, where `mergeAttributes()` can turn an own `__proto__` key into an inherited executable DOM attribute ([GHSA-cp6q-959q-f8rh](https://github.com/advisories/GHSA-cp6q-959q-f8rh)); it arrives through Nuxt UI, and no page in this application mounts a Tiptap editor.

### Changed

- **`@nuxt/ui` 4.11.0 → 4.11.1 rather than a `@tiptap/core` override.** Overriding the one vulnerable package moved `@tiptap/core` to 3.31.3 and left its 37 siblings at 3.20.1, every one of them declaring a peer on `^3.30.4` — a half-updated family that pnpm reported and that no test would have caught. `@nuxt/ui` 4.11.1 declares the whole Tiptap set at `^3.31.3`, so the family moves together and the tree stays consistent. The declared range (`^4.8.1`) already permitted it; only the lockfile was stale.

### Notes

- No application code changed. Tests 3,737 (API 1,785 · Web 1,902 · CLI 50) all pass, and all four corpus gates were re-run rather than assumed: `synthetic-controls` and `synthetic-office-controls` **ALL TRUTHS HELD** (113 + 43 = 156 traps), `score-ledger` **NO SCORE MOVED** (286 rows), `resave-invariance` **BYTE LAYOUT NEVER CHANGED A GRADE**.
- **`fast-xml-parser` did not move** (5.10.1 before and after), so no OOXML control re-verification was required — the one dependency here whose behaviour changes scores silently rather than throwing.
- The landing page was rendered and screenshotted on the new Nuxt UI to confirm the header, announcement banner, hero and dropzone are intact.

## [1.156.1] - 2026-09-08

### Fixed

- **The Server load card no longer calls the processor figure a snapshot.** The note under the card described every figure as "a snapshot of the machine at the moment this page was built" — true of the memory and disk readings, and false of the processor one: `os.loadavg()` is a roughly one-minute exponentially damped average of the run queue, so work that finished two minutes ago is genuinely absent from it. A visitor meeting **0.00 per core** therefore had no way to tell a resting server from a stuck meter, which is the exact doubt the card exists to settle. It now says the processor figure covers the last minute rather than the instant, that a burst which ended a few minutes ago leaves no trace in it, and that 0.00 is the ordinary resting reading of a server between audits. The below-1.00 explanation and the sentence that none of these numbers can mark the service degraded are unchanged, and no payload key, threshold, dot colour or scoring behaviour moved.

### Notes

- Tests 3,737 (API 1,785 · Web 1,902 · CLI 50) — one new guard, which asserts the card says "last minute" and no longer says "snapshot of the machine", and which was verified by restoring the old sentence and watching it fail. Traps 156, ledger 286, both unchanged: no scoring rule was touched.
- The expanded `/status` screenshot in the README was recaptured from production so the image and its alt text describe the same page.

## [1.156.0] - 2026-09-08

### Added

- **`/status` says how hard the server is working — and that a busy server is not a broken one.** The page could already predict a storage failure (`disk` has warned since v1.50.0), but nothing on it answered the question a visitor whose audit is crawling actually has: is the machine struggling? A new **Server load** card, and a `load` block in the payload, publish the 1/5/15-minute load averages, the per-core figure that is the only one worth reading (below 1.00, everything waiting to run fits the processors this server has), and machine-wide memory use. The card repeats the disk line so processor, memory and disk read together; disk keeps its home in the backup card, where a full disk is what explains a stopped backup, and nothing moved in the payload.

  **It reports, it never scores.** `load` is deliberately absent from the `degraded` list, from the 503 rule, and from the header's health summary, and a test holds a machine at eight times its core count to `status: "ok"`. The reason is measured rather than theoretical: one ordinary 246-page audit saturates the two-core production server for about forty seconds, so alerting on load would page an operator during normal successful use — and an alert that cries wolf gets muted, at which point it stops catching the dead nightly backup it exists for. The card says *working hard*, never *failing*.

  Three honesty rules, each with its own test: memory is measured as genuinely available rather than merely free, so a healthy machine with a warm cache is not accused of running out; every figure is separately optional, so a machine that can measure processor but not memory publishes the half it knows and `null` for the half it does not, never a zero that would read as measured; and a processor reading of exactly nothing across all three windows is treated as a machine that cannot measure itself rather than an idle one. The block publishes numbers only — no processor model and no machine uptime, which on a public page would say what hardware runs the service and how long it has gone without a security update. The privacy guard asserts that key set and that every counter is a bare number; it was verified by sabotage, not by trust.

### Security

- **A published way to report a vulnerability.** `SECURITY.md` and an RFC 9116 `/.well-known/security.txt` route reports through GitHub's private advisories rather than any personal mailbox, and state scope plainly: no load testing against the live site, a wrong accessibility verdict is an ordinary bug rather than a vulnerability, and guessing or enumerating shared-report links is in scope while the contents behind a link someone already holds are not. A test fails thirty days before the security.txt expiry date, so the renewal rides an ordinary release instead of being discovered by a reporter.
- **Continuous integration runs with a read-only token, on actions pinned by commit.** Nothing in the workflow writes to the repository, so a compromised third-party action or a dependency install step cannot push, tag, or edit releases with its credentials. Third-party actions are pinned to full commit hashes instead of moving version tags, which whoever controls an action's repository can re-point at any time; all three pins were verified against their release tags. A monthly Dependabot job keeps those pins current for GitHub Actions only — npm stays under the project's own dependency playbook, where a parser change means re-verifying the document control corpora.
- No new attack surface in the status change: the block adds numbers to a document that was already public, and discloses no hardware detail, no path, and nothing about any person. `pnpm audit --prod`: 0 advisories.

Tests 3,736 across 213 files · traps 156 (113 PDF + 43 Office) · ledger 286 rows · catalog 41 practices · all corpus gates green.

## [1.155.1] - 2026-09-02

Three follow-ups from reading a real 43/F brief's report after v1.155.0 shipped. None moves a score.

### Fixed

- **An empty best-practices section no longer reads as a clean bill.** An untagged, untitled six-page brief rendered "0 worth doing · 1 met" — technically true, since every unmet thing about it was a scored WCAG failure already in the action plan and nothing else could be judged, but it read like there was nothing left. The section now says what the extra-credit filter hid: "6 more practices are waiting on the required fixes above, and 7 could not be judged from this report — re-check after the fixes are made." The rows stay hidden (the 2026-08-31 rule); only the count is new, it appears only when something is blocked, the printable plan carries the same sentence, and a document with nothing met and nothing worth doing now shows the section for that line alone rather than vanishing.
- **Links the tool could read still earn their credit when one link could not be read.** A link whose text could not be attributed (rotated text, or an image-only link) used to silence the whole link-text summary, so a document with one genuinely descriptive link and one unreadable one showed neither the "descriptive link text" nor the "not a raw URL" row. The analyzer now says "N of N attributable link(s) use descriptive text"; both rows read MET for the links that could be judged and say how many could not, and the advisory about the unreadable ones stays under "Also noted" — a row that merely quotes an advisory to annotate its own evidence no longer counts as covering it.
- **Unattributable links reach the manual-review list.** The same links were excluded from the 4.1.2 count (the tool cannot tell rotated text from an image-only link with no alternative — F89) but were disclosed only in the link category's own findings, under a divider saying everything WCAG requires was above. The verdict now lists 4.1.2 as not assessed with the count and the caveat, so the manual-review card and the printable plan carry it.

## [1.155.0] - 2026-09-02

A second fresh-eyes audit, one day after the first: five parallel reviewers (WCAG applicability, documentation, best practices, veraPDF, security), plus every real document in the control corpus run through the analyzer and read against what the rules asserted — and then every finding closed, in the order proposed. Two rules in the confirmed-failure tier were accusing documents of failures nobody had observed; three live documentation surfaces said the opposite of what the gate does; two veraPDF surfaces misreported; the page-audit SSRF guard let Chromium re-resolve a host it had just validated.

### Changed

- **"No heading tags" is scored on evidence, never on length.** A PDF with no `<H1>`–`<H6>` tags used to be a confirmed WCAG 1.3.1 failure — "its sections exist only visually" — whenever it had four or more pages, twenty or more paragraphs, or a single bookmark, without the checker ever seeing a visual heading; a one-page funding chart with one bookmark and two-page fact sheets in the reference corpus were accused that way. A new visual-heading census (`visualHeadings.ts`) now looks at the painted text: a line uniformly larger than the body size, or uniformly bold at it, short, contiguous (a row of cells with wide gaps is a table, not a heading), and sitting over a body-size line on the same page. Two or more such lines is sections and the report names them; one is a title; none is a document with no visual structure to convey, which is not scored on headings at all. The one-page memo with two bold subheads over body text IS scored now — length was never the test. Three real documents and three traps moved; the twelve-page traps that asserted the old proxy now paint real visual section titles, and three new traps pin the converse (plain prose with no visual headings, a descriptive title with an export timestamp, a one-page chart with one bookmark). Every threshold is published on /technical-details.
- **A file-name title is WCAG failure F25 only when it cannot describe the document.** F25's own examples are authoring-tool defaults, placeholders, and "filenames that are not descriptive in their own right". The old heuristic condemned "Lewd Sexual Display in Prison 2024 Annual Report 1-26-25-250127T16462808" (an export timestamp) and "Full_Report_Statewide_Violence_Prevention_Plan_2025-2029_2025_Update" (underscores) as confirmed Level A failures — titles that plainly identify their documents. Three shapes now: a bare file name, tool default, placeholder or pure timestamp/hash is scored and asserted as F25; a title that merely looks like a file name but carries at least two real words earns full credit and an unscored advisory (whether it describes the document *well* is a person's judgment — a new "Descriptive document title" best-practice row carries it); everything else is descriptive. Eight remediated corpus files regained the title credit they had been docked.
- **A text box exported as a `<Figure>` is not "missing alt text".** A screen reader reads the text inside a figure that has no `/Alt` — adding alt would hide it — so the report already told authors to retag rather than describe. It nonetheless counted those figures in the coverage score and the 1.1.1 failure. They are excluded from both now (the retagging advisory stays, and appears even when every other image is described); five real reports gained between two and ten alt-text points.
- **Word: the fake-heading rule looks only where a heading could be.** A bold 14-pt line inside a data-shaped table (two or more rows and columns — a header cell) or a text box (a callout) is no longer a confirmed 1.3.1/F2 failure; a title in a one-row banner table still is, and "Title"/"Subtitle"-styled paragraphs are structural. **Large text is resolved through the style**: a 16-pt bold Heading 1 whose size lives in the style and whose run only carries a grey colour is held to 3:1, not 4.5:1. **A linked picture takes its name from its alt text** — a linked logo with a description is no longer a 4.1.2 "link with no name"; a linked picture without one still is.
- **2.4.6 Headings and Labels is disclosed, never claimed.** It was listed as a criterion the score evaluates for heading structure, slide titles and sheet names, while no gate could ever assert it (Understanding 2.4.6: it "does not require headings or labels"; whether they describe their content is a human judgment). Removed from those maps and added to every verdict's not-assessed list. Link quality now names the 1.3.1 it asserts for untagged links; sheet names carry no criterion; the Office-only categories have reference blocks; and a test holds the web and shared category maps identical. The card sentence "This score is tied to the following criteria" now says what is true: the criteria the category checks against, of which only a confirmed failure in the verdict moves the score.
- **Best practices.** "Document title shown in viewers" no longer renders as extra credit on a report where the flag earned title points (it has been scored since 2026-09-01; only the flag-off case was diverted). Two rows added: "Descriptive document title" (the F25 advisory above) and "Outline starts at H1" for PDF (PDF/UA 7.4.2 — the step-by-step level check reads H2 → H3 → H2 as sound). "Also noted in this report" now works per line, not per category, so an advisory no row reads can no longer vanish behind a category some other row happens to cover. One defect, one chip: a mixed heading convention and a workbook with no defined table each read WORTH DOING once. The complex-table association row defers to the score (association *is* the scored 1.3.1 condition). Labels no longer assert reviews that never happened; rows whose basis is Microsoft's own guidance link to it; the raw-URL rows hedge 2.4.4 the same way in every field.
- **Not-assessed disclosures corrected.** 3.3.8 Accessible Authentication is no longer listed on form PDFs (a form is not a login); sound-only annotations are disclosed under 1.2.1, video under 1.2.2; the encryption-denies-assistive-technology failure states on the page why it is asserted under 1.1.1 (to assistive technology the whole document is non-text content with no alternative — no criterion names the flag).

### Fixed

- **A clean category was told veraPDF had confirmed its finding.** The co-sign card on the detailed view branched on whether the category had a severity — and a perfect 100 carries the string "No issues found", so every clean card with a mapped veraPDF rule read "Independently confirmed — it failed the same point". It now branches on whether the category actually lost points; the guard test's fixture used a severity the analyzer never emits, and was corrected to the real one.
- **A veraPDF error was recorded as a conformance failure on the remediation page.** A timed-out or unparseable run arrives as `available:true, passed:false, error:…`; the job recorded `verapdf_failed`, stored `verapdf_passed = 0`, and the results page showed an amber "0 rule failures". Three states now: `verapdf_error` with a NULL verdict, a badge that says "could not be checked", and an AI-summary line that says the same instead of "FAILED".
- **Three surfaces said the opposite of what the gate does.** /technical-details called DisplayDocTitle "reported, never scored" (scored since v1.153); llms-full.txt said an unusable language value is "never asserted as a 3.1.1 failure" (it is, twice); the README called a two-axis table without `/Scope` "never a confirmed WCAG failure" (rule 7c asserts 1.3.1 for exactly that shape). All three corrected, with guard tests; the 2.2 form-criteria wording on /wcag-2-2 and in the v1.145 log entry corrected; "compliance benchmark for publication" (×4) replaced by "the verdict is the compliance answer"; Section 508 removed from the standards lists and the rebrand templates; /technical-details gained a "Thresholds and heuristics" list and a "How fix times are estimated" block so every number a report turns on is reproducible.
- **veraPDF routing and disclosure.** Only the ToUnicode rule corroborates text extraction — embedding and glyph rules were removed from scoring in v1.131 and had no business co-signing a step about untagged text. The Matterhorn projection routes the PDF/UA-1 clause 7.2 table and list rules to Tables and Lists (they sat in "Other PDF/UA rules" while those rows read clean), sends the RoleMap rules to Role Mapping, and leaves clause 6 unmapped rather than filing MarkInfo under Metadata. The parser counts a summary with no failure figure as zero, never one, and reports a compliant-but-errored run as an error. When veraPDF's WCAG-profile pass flagged contrast, the manual-review row for 1.4.3 says so with the count, and the strip's clean line says "by this checker".

### Security

- **Page-audit SSRF: resolve once, connect there.** `resolvePublicIp` judges every address a name resolves to (a name publishing [public, 127.0.0.1] passed on the first record); each page audit launches its own Chromium with the validated document host pinned into the browser's resolver (`--host-resolver-rules`), so the browser connects to the address the check approved — the same resolve-then-dial guarantee the PDF path has had; the per-page resolver cache that widened the rebinding window is gone and every request is re-checked. `/api/bulk-from-inventory`, an unauthenticated request that fans out into up to 100 fetches and analyses, has its own limiter (3 per hour per IP) and no longer claims authentication it does not have. pdf.js runs with `isEvalSupported: false` and a bounded `maxImageSize` (it is the one parser that runs in-process). Audit temp files are written owner-only like the remediation outputs; attacker-influenced strings are stripped of control characters before they reach the error log; the `x-powered-by` fingerprint is gone; stored page reports have their `helpUrl`s neutralised at rest as help links already were. `pnpm audit --prod`: 0 advisories. No new attack surface.

Tests 3,700 across 212 files · traps 156 (113 PDF + 43 Office) · ledger 286 rows · catalog 41 practices · all corpus gates green.

## [1.154.0] - 2026-09-01

### Added

- **Every fix now says how long it takes — because "accessibility takes forever" is the myth that keeps documents broken.** Built the same afternoon a one-page flyer scored an F and turned out, verified fix by fix, to be about ten minutes of work in Word. Each action-plan step carries a hands-on time chip derived from this document's own counts — nine typed bullets ≈ 3 minutes, four low-contrast runs ≈ 4 — and the plan header totals them ("typically under 15 minutes") only when every step has a summable bound, because a partial sum presented as the total would overclaim. Three honesty rules govern the numbers: counts drive them (no parseable count, no chip — which also keeps years-old stored reports safe by construction); the format matters (PDF estimates are limited to mechanical Acrobat fixes, because a number on structural tag surgery would be the estimate that discredits the rest); and judgment is never timed (alt text gets an apply-only figure whose caveat rides beside it — writing the text is the real work). Totals round up: a five-minute sum says "under 10", never "under 5". The printable plan carries the same chips and total, so the sheet next to the keyboard answers "can I do this now?" before anyone opens a menu.

## [1.153.0] - 2026-09-01

A fresh-eyes audit of the whole product — every WCAG 2.1 finding, every best practice, every veraPDF surface, read against primary sources and against real documents — and then every finding closed. Most of the fixes below shipped to production during the audit itself under the previous version label; this release names them, adds the one scoring change that came out of the audit's decision items, and corrects the documentation to match.

### Fixed

- **A white slide title on a dark banner was read as white-on-white.** The PowerPoint contrast check resolved a text run's background as the shape's own fill, or else the slide's background — ignoring anything stacked between. A title on a solid banner shape over a white slide was measured against the white and confirmed as a Level AA failure at 1:1, in three of the seven real decks in the reference corpus. The check now walks the shapes beneath the text in z-order: a solid shape fully containing the run is its background; a gradient, picture, or partial overlap makes the run unresolved rather than a guess. One real deck moved 89/B to 100/A; seventeen impossible same-colour findings disappeared.
- **The manual-review card asserted things nobody had checked.** Because bookmarks and reading order stopped being scored, those categories always sit at 100 — and the card treated 100 as "verified", printing "the document has bookmarks for navigation" on documents with none (the best-practices row a few inches above said so). The card now speaks only where the checks found nothing at all and no advisory is open, and its wording is format-aware.
- **veraPDF explanations are routed by rule id, never by keywords.** The figure-alt rule's description mentions a table in ISO's numbering, so its fix advice talked about table tags; the annotation rule's advice talked about form tooltips. Every rule in both 1.30.1 profiles is now mapped by id, with a deliberately conservative fallback for rules that ship later.
- **Fix steps cite the criteria that actually failed.** Plan-step chips, the printable plan and the JSON export used to print the category's whole criteria list — so a "no headings" step showed 2.4.6, a criterion whose own Understanding document says it does not require headings. They now cite the conformance verdict's attribution, and the verdict strip counts distinct criteria instead of raw failures. The bookmarks card cites nothing, because no WCAG criterion requires bookmarks.
- **Seven ways a score could move without naming a law, closed.** A tagged PDF with one to forty-nine characters of text, a short document whose only heading hid behind a role map, an outline dictionary with no entries, a hand-typed PowerPoint list, a single-column spreadsheet table, an unreadable Word metadata part, a half-failed analysis — each could deduct points with no failing criterion attributed. Each is now either not assessed, an advisory, or carries its criterion. The legal-basis gate now also checks the converse — a criterion the verdict names must correspond to a deduction — and its first run found eleven real documents where the link census and the criterion disagreed.
- **A real advisory could vanish between two labels.** A PDF with a single-column layout table beside genuine data tables matched the wrong sentence in the best-practices catalog, marking three table practices "not applicable" and dropping them from the report entirely. The match is now anchored to the only wording that means what it says. Office documents also gained the descriptive-link practice PDF already had, so a page of "click here" links is no longer answered with "link text is not a raw URL — met".
- **Titles that live only in the document's XMP metadata are read.** PDF 2.0 deprecates the older Info dictionary, and some tools write the title only in XMP — those documents were told they had no title at all, a confirmed 2.4.2 failure that was not true. The Info dictionary still wins when both exist, and an empty XMP title element is never mistaken for the markup that follows it.
- **Link text the tool cannot see is no longer judged.** Rotated text and image-only links defeat the geometry that pairs a link with its words; those links were falling back to their URL and being graded on it. They are now flagged for hand-checking, plainly labelled, and never scored.
- **One typed "1." does not make a list.** A lone paragraph starting with an enumerator was scored as a broken list — a Critical that capped the grade at D. A typed enumerator now counts only when there is list evidence nearby: another typed item, or a real list, within two non-empty paragraphs.
- **The Matterhorn checklist claimed veraPDF checks three things it cannot.** Checkpoints 05 (Sound), 24 (Non-Interactive Forms) and 29 (Actions) were labelled "checked by veraPDF as part of every PDF audit" — but veraPDF's PDF/UA-1 profile contains no rules for them, so that promise could never fire, and a report rendered them as machine-clean. All three are now honestly "human review", on the landing page and in every report.
- **The numbers in the README matched an older product.** A documentation audit read every public claim against the shipped behavior: a worked example whose arithmetic used two scores the scorer cannot produce, a note naming the wrong upload limit, a sample response showing two profiles diverging when one has been an alias of the other since v1.21, the wrong Matterhorn number for mixed heading conventions, one page still missing the ADA rule's 2028 tier, fifty-one stale per-file test counts and thirty-one test files that had never been listed at all. All corrected, and the environment-variable direction for choosing the displayed WCAG version now reads the way the code does.
- **Yesterday's absolute sentences got their boundaries.** The strip that says only WCAG 2.1 is counted no longer renders over stored reports graded before that was true; the AI export no longer says "no remediation is needed" when a Level A criterion is failing on a document whose grade merely survived it.

### Added

- **A title nobody hears is half a title.** A PDF can set a title and still tell every viewer to announce the filename instead — that is what an unset DisplayDocTitle viewer preference does, and W3C's own technique for 2.4.2 in PDF (PDF18) is setting it. A set title with the preference off now earns 25 of the title's 50 points instead of riding along free, the finding names the flag, the consequence and the Acrobat fix, and the old best-practice row moved to "Counted in your score". Calibration before shipping: 43 of the 47 titled real documents in the reference corpus already set the flag.
- **Links with no text at all are scored.** A link that reaches a screen reader with no name to announce is a 4.1.2 Name, Role, Value failure (Level A) — now counted, and reachable only when the tool genuinely attributed the link's text (see the hand-checking advisory above for when it cannot).
- **The adversarial corpus grew to 153 traps** (110 PDF, 43 Office): the stacked-banner contrast pair, the hand-typed PowerPoint bullet pair, a hard check on the title-display trap, and the clean-with-best-practice-debt control rebuilt around two debts now that the third is scored. The pinned score ledger covers 283 rows, and the accuracy-gate table in the README now tells the truth about which of the ten gates run in CI.

### Changed

- **Two real documents' stored grades moved with the DisplayDocTitle change**, exactly as re-blessed in the ledger: a 2009 annual report 43 to 39 (its set-but-hidden title is now Critical), and a 2023 report's title category 100 to 75 beneath its existing grade cap. Every other movement in this release is a label, not a number.

## [1.152.0] - 2026-08-31

### Fixed

- **The AI summary named a criterion that was not failing.** Found on a real Word bio: the file has no document title but declares its language correctly, so it fails WCAG 2.4.2 and nothing else. The summary listed **both** 2.4.2 and 3.1.1 Language of Page under the failing category, and printed the evidence line "Document language: en-US" beneath a heading reading "these are what fails WCAG 2.1 here". The language is fine. Anyone pasting that into an assistant was being told to fix correct markup. The cause was the summary listing every criterion a category *can* fail rather than the ones the conformance verdict actually attributed to it — the checker already knew the difference. Reports saved before per-criterion attribution existed fall back to the old list, labelled as "criteria this category covers", never as failures.
- **The findings list no longer claims to be a list of failures.** A category's findings mix the defect with census lines the checker always emits, and it cannot tell them apart from the text alone. It now says so, and points at the criteria block as the authoritative list.

### Added

- **The AI summary now carries the optional work too, fenced off from the legal part.** Two new sections below the failing categories: best practices that are *not met*, and — for PDFs — veraPDF's independent PDF/UA verdict. Both state plainly that nothing in them is scored or required by the ADA Title II rule or the IITAA. Only not-met rows appear: a practice the document already satisfies is noise in a remediation request, and the filter has a second benefit — the era gate that ages out a stale "met" on an old saved report cannot affect a not-met row, so the summary stays honest on reports of any age without needing to know when they were made.
- **veraPDF's section prints only when veraPDF actually ran.** The verdict is attached even when the checker was unavailable, so that a report can disclose the gap rather than hide it; saying nothing there is right, and implying a pass would not be.
- **A document that passes WCAG outright no longer reports that there is nothing to do.** That branch ended at "no remediation is needed" while the report on screen listed real optional work — the exact case the `synthetic-125` control document was built to represent. It now says no *WCAG 2.1* remediation is needed, and lists the optional items.
- **A sixth instruction to the assistant, making the separation structural.** The fifth already stated the principle — WCAG is the law, PDF/UA is industry best practice. The sixth tells the assistant to keep the optional sections out of its prioritised list entirely, because a model given only the principle still tends to merge the two over a long answer.

## [1.151.1] - 2026-08-31

### Fixed

- **The modals were half dark, half light.** Reported from a real screenshot minutes after the release above: the trap-inventory and how-it-is-tested overlays on the trust page opened as a near-black sheet full of white cards. The cards inside follow the theme, because they are drawn from the app's own surface colours; the overlay and its sticky header were the only two hardcoded colours in that entire palette, and nothing in the previous release could reach them. Both now follow the theme. The standalone brief document keeps its dark values deliberately — it is a self-contained file with no theme to follow.
- **The Scoring Rubric explains grades in colours that failed the grade.** The A through F letters and the Pass/Minor/Moderate/Critical pills were drawn with colours written directly onto the element, which beat every stylesheet, so the light-mode palette that already existed could never apply. In light mode the A measured 2.18 to 1 and the C 1.84, against a requirement of 4.5. They now name the theme's own colour and let the browser pick, which is what the rest of the app does; 4.80 to 6.70 in light, unchanged in dark.
- **Two severity pills were fractionally short in dark mode as well** — 4.45 and 4.48 against 4.5, pre-dating all of this work and measured against the pill's own tinted background rather than the page behind it. Now 6.24 and 5.89.
- **A stale claim in two more places.** The landing-page banner was corrected in the release above; the same withdrawn wording also sat in the trust page's own timeline, describing a label that lasted one afternoon. Corrected, and the timeline now records this release.

### Changed

- **Why a page-level contrast sweep did not catch any of this: a closed modal is not in the page.** The previous release checked six pages with three tools and found nothing, because every one of these defects lives behind a click. They were found by opening the modals and measuring inside them, compositing each colour over the surface it actually sits on rather than the page background — the same mistake, in the measuring rather than the styling, that hid three failing pills on the status page earlier.

## [1.151.0] - 2026-08-31

### Fixed

- **Light mode was broken, and nothing here had ever measured it.** The app ships dark and the theme toggle is easy to miss, so every accessibility gate, every Lighthouse run and every claim in the README had only ever described one of the two themes. A contrast sweep with the default flipped to light found **136 failures** — 135 of them on the data-retention page, and one on the landing page at **1.18:1** against a 4.5 requirement. On a tool that grades other people's documents for contrast, this is the least comfortable place to have an unmeasured claim, which is the reason for stating the number plainly rather than quietly correcting it.
- **The cause was one decision made twice, not 136 separate mistakes.** The colour legend used for code and structure (sky for SQL and structure, emerald for tools and success, amber for deletes and guards, purple for types and events) is written with Tailwind shades built for a dark background; on a light one they measure 1.19 to 1.86. That is 243 uses across about twenty files. The surfaces beneath them were the other half: every dark panel in the app is a *tint* rather than a solid colour, so in light mode each one blends into the near-white page and turns muddy — a 40 percent emerald panel lands on a grey-green that even the darkest usable green cannot sit on legibly. Both halves are now corrected in one place, as a light-mode override of each shade and each tint, so the legend stays intact and no individual component needs to know which theme it is in.
- **Four links on the landing page were told apart from the text around them by colour alone** — WCAG 1.4.1, Level A. They are underlined now, like every other in-text link in the app. This one predates the work above: the older link colour failed the same criterion at 1.99:1, so darkening the colour for readability would have deepened a failure that was already there. Underlining fixes both at once.
- **The trust page skipped a heading level**, jumping from a section heading straight to the tool-comparison sub-headings. Lighthouse scored the page 98 for it; axe-core said nothing, because it classes heading order as a best practice rather than a WCAG failure — a distinction this project applies to other people's documents and had not applied to its own page. Now h2 to h3, and the page scores 100.

### Changed

- **Both themes are now measured on every page, with three tools.** All six pages score 100 on Lighthouse accessibility, zero axe-core violations at AA, and zero contrast failures, in dark mode and light. The README records the date, the tools and the numbers, and says which claim had gone unverified — along with how to re-run it in light mode, since that is the step whose absence caused this.

## [1.150.0] - 2026-08-31

### Added

- **PowerPoint now catches a heading typed into a text box.** Word has always caught this: text made big and bold to look like a heading, without being one, is a WCAG 1.3.1 (Level A) failure, because the structure is visible but not readable by software. PowerPoint had no equivalent check at all — a slide whose heading was a floating 32-point text box was a genuine Level A failure that no report mentioned in any form. It is now found, scored, and named. This is the opposite direction from the corrections made earlier today: those stopped the tool claiming more than it could support, and this one stops it claiming *less*, which is the more damaging mistake of the two — it tells an agency a document is fine when it is not.
- **The check is deliberately narrow, and the boundary is tested.** A slide that simply has no heading is *not* affected: requiring a heading to exist is WCAG 2.4.10, Level AAA, outside the standard the law names, and that stays unscored exactly as before. The new rule fires only where a heading visibly exists and is not marked up — a text box carrying no placeholder role at all, a short line, and a size or weight set explicitly on the text rather than inherited from the slide layout. Three test documents pin the boundary from both sides: one with typed headings, one with proper titles, and one with no heading at all that must keep scoring 100. Removing the rule fails the first; letting it grow to cover every untitled slide fails the last two.
- **Where a slide has a typed heading, the "every slide has a title" best-practice row steps aside** — the fix is the same action, so listing it as optional beside a scored failure would contradict the report. It still appears for slides that genuinely have no heading, where the advice is real and the law is silent.

## [1.149.1] - 2026-08-31

### Fixed

- **Two gaps in yesterday's label fix, found on a real 23-page report the same day.** The release above stopped a category saying "No issues found" when it had reported something — but only caught some of them. On that report, **Link Quality** and **Reading Order** each scored 100, each reported a finding that is never counted, and both still read "No issues found". Two separate causes: the check ran one step too early in the pipeline, before the pass that adds several of those findings, so six control documents kept the wrong label; and it recognised only advisories written in one particular shape, missing two wordings the checker genuinely uses — including the raw-URL note, one of the most common findings there is. Both fixed. Nine more labels corrected across the control set, and **no score changed** again.
- **A new battery-wide check, rather than another test document.** Every control document is now examined for exactly this contradiction: a category that scored a perfect 100 while carrying a finding the checker marks as never counted. It failed nothing on the current build, and reintroducing either bug makes it name the affected documents outright. The defect was never about a particular file — it was a label derived from a number — so the guard is written the same way: over all of them, and over every document added in future.

## [1.149.0] - 2026-08-31

### Fixed

- **A category that scored 100 no longer says "No issues found" when it reported something.** A reader checking a 41-page annual report noticed Bookmarks reading **100 · A · No issues found** directly above its own finding — that the document has 41 pages and no bookmarks — and beside a best-practices row calling bookmarks worth doing. The 100 is right: no WCAG 2.1 criterion requires bookmarks inside a single document, so nothing was counted against the file. The label was what overstated it. Those categories now read **"No scored issues"**: nothing was counted, and something was still reported. "No issues found" keeps its old meaning for a category that genuinely had nothing to say. **No score changes** — 119 category labels move across the control corpus, and not one number.
- Two other places this was hiding: a document whose title is set but whose viewer-title preference is off (the largest group, 79 controls), and a reading order carrying an unmapped custom tag — both scored 100 while reporting a real, uncounted finding.
- The severity column on the score-breakdown bars was widened slightly, because the new label measures 99 pixels in a 104-pixel track. It fits, but five pixels is luck with one font rather than margin, and every bar shares that track.

## [1.148.3] - 2026-08-31

### Fixed

- **The big figures on the trust page are centred, and can no longer run to the edge of their card.** "144 / 144" had grown wide enough to almost touch the right edge of its box. The cause was that each figure was sized against the width of the *window* rather than the width of the card it sits in — so it was set, twice, to whatever happened to fit the largest number of the day ("100 / 100" on the printed brief, "39 / 39" in the app), and both went wrong the moment the trap collection grew. Each figure is now measured against its own card, so it stays inside it however the layout reflows and however large the numbers get, and it is centred rather than pushed to the left edge.

## [1.148.2] - 2026-08-31

### Changed

- **Best practices is extra credit, and now contains only extra credit.** A reader put it plainly: *"Best practices should only list stuff that might be good — not stuff that's already been checked. Reduce the visual noise. Extra credit — the student that wants to go above and beyond, past what's already graded."* The section now lists a practice only when there is something to act on or take credit for — **worth doing**, or **met** — and nothing else. Everything the grade already dealt with is left out, in both of the ways that happens: a row whose own defect is a scored WCAG failure belongs in the action plan, and a practice that could not be judged *because* a scored failure got in the way is not something anyone could go and do. On the annual report that prompted this, the section went from nineteen rows to six.
- **Three labels are gone, and no fourth was invented.** Those rows were called "not applicable" (on a defect that had just cost points), then "counted in your score" (beside practices that are never scored — skipping heading levels is a PDF/UA concern, and this tool's own report says so), then "not checked" (beside a category the same page had scored zero and named a failing rule against). Each read as a contradiction, because the section was being asked to describe things that belong in the action plan. Listing fewer rows needs no label at all.
- **The ⓘ explaining why a check did not run has gone with them**, since the rows it explained are no longer listed. The four benign "we only speak up on trouble" cases are simply not shown; the action plan and the manual-review section are unchanged, and neither ever depended on them.

## [1.148.1] - 2026-08-31

### Fixed

- **A label correction, within the hour, on the release above.** v1.148.0 replaced a misleading "not applicable" with "counted in your score" — and a reader immediately caught that this was wrong in the other direction. The chip sits beside the practice's *name*, so "counted in your score" next to **Heading level order** says that heading level order is scored. It is not, and never has been: this tool's own analyzer says so in as many words — skipping heading levels is "a PDF/UA / best-practice concern, not a WCAG 2.1 failure, so your grade is not affected". What was scored on that document was the *absence* of headings, which is a different thing that happened to be sitting in the same row.
- **The section now holds only what it says it holds.** Following the rule that settles this properly — best practices are things above and beyond WCAG 2.1, so anything already counted does not belong here at all — a row whose own defect is scored (a two-axis table with no scope declared, an empty bookmark outline, characters outside the tag tree) no longer appears in the section. It is in the action plan, which is the whole of the point. On a remediated report used for testing, two rows correctly disappear.
- **A practice that could not be checked now says so.** The five heading rows on a document with no headings at all, and the table-scope rows on tables with no header cells, are genuinely above-and-beyond checks that simply could not be run. They now read **NOT CHECKED**, with the reason — "this document has no heading tags at all, so this could not be checked; that absence is in your action plan above" — and, alone among the not-checked explanations, they do not end by saying nothing is wrong with your document, because something is.

## [1.148.0] - 2026-08-31

### Fixed

- **A defect that already cost you points no longer says "not applicable".** Reported from a real report: an annual report with no heading tags at all showed nine amber **NOT APPLICABLE** chips in the Best practices section — five of them about headings — while the same report scored that document's heading structure **0 out of 100** and named a WCAG 1.3.1 Level A failure. Headings were the single biggest reason the file graded F, and the section appeared to say they were irrelevant to it. The text inside those rows was already right ("that absence is counted in your score — see the action plan above"); only the label above it was wrong, because the label knew the row did not apply but not *why*. Two reasons now travel with every such row. **Not applicable** is kept for what it always meant: there is genuinely nothing of that kind in your document — no links to judge, no tables to check — and nothing was lost. **Counted in your score** is the other case: the practice does apply, the document falls short, and the points are already gone, so the row points at the action plan instead of repeating it. It is shown in the same colour as the plan it refers to, never the muted grey of a true "not applicable", and the summary counts the two separately — "9 not applicable" was the same untruth in miniature. On the reported file, seven rows now read *counted in your score* and the two that still read *not applicable* are the link rows, where the document really has no links.
- **Table header rows say which case they are in.** "Your tables have no header cells, so there is no header scope to check" is true of a clean document and of a broken one, and it read the same in both. It now adds that the missing header cells are in your action plan — but only when they actually cost points, so the report can never claim a deduction that did not happen.

## [1.147.0] - 2026-08-31

### Added

- **An audit now survives leaving the page.** Clicking **Status** in the header while a document was being checked — or reloading, or following any link and coming back — used to throw the audit away and ask you to upload the file again. It no longer does. The check itself never actually stopped: it runs on the server, and its finished report waits there for ten minutes until a page comes to collect it. What was missing was the browser's memory of *which* check was running, so that is what the page now keeps — in per-tab session storage that the browser empties when you close the tab. Come back and the page rejoins the same check and carries on; if it finished while you were away, the report is simply there. Nothing is uploaded twice. A report you have already read is kept the same way, so a trip to the status page and back re-renders it instead of starting over.

### Changed

- **The warning before leaving got narrower, not louder.** The prompt that said an audit "will be cancelled and its report discarded" was describing something that, for a single document, no longer happens — and a warning about a loss that does not occur is how people learn to click through warnings without reading them. It now appears only when leaving really would destroy something: a **batch** (whose queue holds the files themselves and cannot be restored), an older deployment without the job endpoints, or a browser where the audit could not be remembered at all — some privacy settings refuse the storage outright, and the page checks whether the write succeeded rather than assuming it did. For the ordinary case of one document, following a link is now simply safe, and nothing interrupts you.
- **The Status link opens in a new tab only when that is worth doing.** It used to open one every time, which left a stray tab behind on every visit, so it was changed back. It now opens a new tab in exactly the cases above — where leaving would cost you the audit — and behaves normally the rest of the time. When it does, it says so to screen-reader users.

### Documentation

- **The data-retention page now says what your own browser keeps.** § 8 has always answered "what does the server store?"; it had never needed to answer "what does your browser store?", because the answer was nothing. It now names all of it: while a check runs, the job's identifier, its one-time key, and the file's *name*; once it finishes, the report itself, so it can be shown again without re-uploading. Never the file. Cleared when the tab closes, when another audit starts, or when the app is updated.

## [1.146.0] - 2026-08-31

### Changed

- **Three rules stopped taking points for things the report could not tie to the law.** Every deduction this tool makes is supposed to name the WCAG criterion behind it — that is the promise on the trust page, and a gate in the build enforces it. A review of the test suite found three rules escaping that gate for the same reason: no control document in the corpus exercised them, so the gate had nothing to walk. **Weak link text** ("click here", "read more") is the largest. A Word document with two such links scored zero on Link Quality, severity Critical, which capped the whole file at a D — while the verdict named no criterion at all. WCAG 2.4.4 (Level A) lets the sentence around a link supply its purpose, which no automated text-only check can weigh; judging the text alone is a Level AAA rule. The PDF checker adopted that reasoning in the scoring change of two days ago and the Word, PowerPoint and Excel checkers were never updated. They are now: weak link text is reported in full and never counted. **A link with no text at all is still counted**, and now says why — a link is a user interface control, and WCAG 4.1.2 Name, Role, Value (Level A) requires every one of them to carry a name software can read. There is no surrounding sentence that can supply a name which is absent, which is what makes this the one link-text defect a machine may assert. **A PowerPoint slide whose title is not the first shape** no longer costs 15 points either; the file's own conformance gate had always ruled that heuristic "not a confirmed WCAG violation", and the slide is still named, under the same "not scored" heading its sibling rule uses. No existing control document's grade moved.

### Added

- **Fourteen new trap documents, and the two rules they caught.** The corpus grew from 130 designed-defect documents to 144. Each new one pins a scored rule that nothing exercised before: a Word file whose only headings are blank lines, one that declares no language, one with a link and no link text, a page of "click here" links that must *not* be scored, yellow text on white, a hand-typed bullet list, a PowerPoint slide whose title reads second, and an Excel table built with "my table has no headers" ticked — each with a correct twin that must never score lower. Two of them found the live defects above within seconds of existing. Every one was verified by breaking the rule it guards and confirming the trap fails, then restoring the code byte for byte.

### Fixed

- **Nine checks that could no longer fail for the reason they were written.** A test that always passes is worse than no test, because it reads as coverage. The worst guarded this tool's central promise — that only WCAG 2.1 moves a grade — by searching the scoring source for the text "2.5.8"; that string never appears there, so the check passed no matter what the code did. It now runs a real document through the verdict under both settings of the standard. Another had been quietly pinned to the wrong version of WCAG since the switch to 2.1, hiding any drift in a quarter of the report tests. A third asserted "one fixed width" while checking only that three rows existed — which is how a 94 came to draw a longer bar than a 100. The build's own scripts were never type-checked and carried three real errors, two of which reached the published trust brief: it displayed 130 test documents while its summary counted 128, and advertised one caught defect as having "passed clean". Scripts are type-checked now, and the brief refuses to build unless its three counts add up to the number of documents shown.
- **A guard added the day before had nothing testing it.** The check that stops a Word document being graded A while its verdict names a Level A failure could be deleted with the entire suite and all nine build gates still passing. It now has a document of its own, and the accuracy gate written for that exact contradiction fires on it.

## [1.145.1] - 2026-08-31

### Added

- **The document being analysed is now named above the spinner.** "Analyzing your document" is true of any document — someone who started an audit, switched tabs and came back had nothing on screen telling them which one this was. The filename now leads the waiting screen, in the heading colour, and leads in reading order too, so it is also the first thing a screen reader announces. URL audits have no file, so the line simply does not appear; multi-file uploads already named every file in their queue.

### Fixed

- **The last places that still advertised the older standard.** The page description search engines and AI assistants quote said "an instant WCAG 2.2 AA score", and the machine-readable descriptions of this tool (`llms.txt`, `llms-full.txt`) called the conformance verdict a WCAG 2.2 verdict and listed 2.2 as the operative standard. Reports themselves have named WCAG 2.1 since the previous release; this is the metadata catching up. Four archive announcements that described the audit in the present tense as a "WCAG 2.2 AA accessibility audit" were corrected too — the events they record are unchanged.

### Notes

- Tests 3,395 (API 1,628 · Web 1,718 · CLI 49). veraPDF's vendored validation profile, the WCAG 2.2 criteria data, and the sentences that exist to explain what 2.2 adds all still say 2.2, correctly.

## [1.145.0] - 2026-08-31

### Changed — reports name WCAG 2.1, the version the law names

- **Every label, criterion link and export now says WCAG 2.1.** It is the version ADA Title II and the Illinois IITAA both require, the only version that has moved a grade here since the legal-only scoring change, and the one this agency's readers actually hear. Until now a report's verdict could say "does not meet WCAG 2.1" while the links beside it opened pages for 2.1's successor — one standard stated, another linked. Seventeen statements of the standard were corrected, along with two quick-reference links whose address disagreed with their own label. **WCAG 2.2 still exists and is still explained** on *What's new in WCAG 2.2*; nothing it adds has ever been counted.
- **One consequence, stated plainly.** On PDFs with interactive form fields, three criteria that exist only in WCAG 2.2 — Target Size (2.5.8), Redundant Entry (3.3.7) and Accessible Authentication (3.3.8) — no longer appear in the verdict as manual-review notes. They were never failures and they are not part of 2.1. All three are named on the *What's new in WCAG 2.2* page instead, so the advice is still there for anyone with a form to check.
- **Two criterion listings were wrong, which matters more than a missing link.** The text-extractability card cited **1.4.5 Images of Text** — a criterion the same report lists among those it explicitly does *not* assess — while omitting **1.1.1 Non-text Content**, which it does check. Form accessibility omitted **3.3.2 Labels or Instructions**. Both corrected.

### Added — the fonts by name, and an answer to "well, could it be checked?"

- **The font check now lists every font in the document and whether it is embedded**, instead of only saying whether they all are. A communications team choosing typefaces needs the names, and an author fixing a failure needs to know *which* font is missing. The list was always computed; only the failing case ever showed it.
- **Every practice the checker could not examine now carries an icon explaining why.** "Not checked" is the one status a reader can mistake for an accusation. Hovering or focusing the icon gives that practice's own reason, says whether re-running the audit would settle it or whether it needs a person, and begins by saying that nothing is wrong with the reader's document.
- **Every WCAG criterion the reports name is now a link to the rule itself.** Nineteen practices named one without linking it. A guard added with them fails the build if a new practice ever names a criterion it does not link.

### Fixed

- **A heading made of a picture is a heading.** A masthead or banner image carries no text of its own, so a document whose headings were built that way reported "No headings were found" and its outline read as starting a level below where it does. The picture's description is what a screen reader announces there, so that is now the heading's text. A picture with *no* description is deliberately left alone — it is silent to a screen reader, but the image check already covers that, and charging it twice would be wrong.
- **Four sentences that the version change had made untrue.** Switching the displayed standard to 2.1 stopped a per-document disclosure that four surfaces still promised. Each now says what actually happens.
- **The evolution timeline on the trust page** stopped at v1.117 while the heading above it read 144. Three entries added, and the build now warns when the newest falls more than five releases behind.

### Notes

- Tests 3,390 (API 1,628 · Web 1,713 · CLI 49). Traps 130. Score ledger 174 rows, unmoved: the grade has never measured anything but WCAG 2.1, so naming it changed no document's result.

## [1.144.0] - 2026-08-31

### Changed — blank headings in Word are counted; the same defect in a PDF still is not, and the report says why

- **A heading style applied to a blank line now costs points in a Word document.** It puts a section in the outline that has no content in it: someone moving through the document by heading lands on silence, and the list of headings they navigate by has entries that lead nowhere. That is a WCAG 1.3.1 (Level A) failure — ten points each, capped at thirty so it can never make the heading category worse than Minor — and it comes with its own fix step, written for this defect rather than the opposite one. **The identical defect in a PDF is still reported without being counted**, because there the evidence is an estimate rather than a certainty, and that row now says plainly that checkers disagree about it. Where a rule is contested, the report says so instead of picking a side quietly.
- **No document in the test corpus changed grade.** The rule is proven by two new trap documents — one carrying the defect, one with it corrected — and by a third that guards the mistake this change nearly shipped with.

### Fixed — an audit of every claim the reports make, and one accusation that was false

- **A Word document could be told it was failing the ADA about headings that were not blank at all.** A heading built from a picture — an agency letterhead or masthead — or from a symbol carries no text of its own, and the new count mistook that for an empty line. Worse, such a document reported grade A, "ready to publish", "no headings were found", "nothing needs fixing" **and** "one criterion failing" on the same screen. Fixed where it started: a heading holding a picture or a symbol is not a blank line, and the score and the verdict can no longer disagree about whether a category was examined at all. A trap document now holds it in place.
- **The compliance dates for the ADA Title II rule were out of date everywhere they appeared.** The Department of Justice extended them in April 2026: **April 26, 2027** for public bodies serving 50,000 people or more, and **April 26, 2028** for smaller ones and special districts. Ten surfaces said the deadline had already passed, including the printable brief and the trust page.
- **Five standards citations were wrong, and two of them would have been fatal to a reviewer.** A W3C technique was described as satisfying a requirement it is only advisory for — and the row linked to the page that said so. A help link named "WCAG 1.3.1: Labels for Form Fields", which is not the name of any success criterion, and it shipped inside every downloadable report. Also corrected: a checkpoint number that described a different practice, a clause said to require something it leaves open, an annotation clause off by one, and four techniques written for web pages now cited as the analogies they are.
- **Three claims about other people's software were wrong or contradicted our own code.** The reports said no checker analyses colour contrast inside a PDF — one does. They called a missing-headings finding the kind of thing Acrobat reports as an error, while this project's own Acrobat-parity table correctly records that Acrobat has no such rule. And the security log described WCAG 2.2 as legally required; the law names 2.1.
- **A best-practice row could print "this is optional" directly above its own evidence saying the opposite.** That answer no longer appears on rows that exist to point at the score, and the word "optional" — a claim about the law rather than about the grade — is gone from the section entirely.

### Added — an ⓘ beside "not checked", and the gate that catches the opposite mistake

- **Every "not checked" row now carries an ⓘ that says why — and that it is not your document's fault.** "Not checked" is the one status a reader can mistake for an accusation. Hovering or focusing the icon explains which of two things happened: the checker only speaks up when something looks wrong and stayed quiet, or this report carries no data for that check at all. Every wording opens the same way — nothing is wrong with your document — and clicking the icon opens the row, where the same reason is written out in full.

- **`pnpm best-practice-basis`, running in CI.** The existing legal-basis gate catches over-scoring: points taken with no failing criterion behind them. Nothing caught the reverse — a real legal failure presented to a public body as optional — which is the more damaging error, because it tells an agency it is compliant when it is not. The new gate pairs every "worth doing" row against the criteria the same report attributes to that row's own category, and requires that a person has reviewed and recorded each pairing. Seven exist today, each with its written reason; anything new stops the build.
- **The legal-basis gate now also catches a category reported as "not examined" that carries a confirmed failure.** It found a second, older instance the day it was widened: a document graded 100/A whose table category was reported unscored beside a Level A failure about that same table.

### Notes

- Tests 3,381 (API 1,625 · Web 1,707 · CLI 49). Traps 130 (110 PDF + 20 Office). Score ledger 174 rows, re-blessed for the new trap documents only — no existing document's grade moved.

## [1.143.0] - 2026-08-30

### Added — a Best practices section, with your document's own evidence

- **A new section now sits between the numbered action plan and "Above and beyond,"** in the Visual view, the Detailed view, shared reports, and the printable plan. It lists every non-scored best practice for the file's format — 38 in all, across PDF, Word, PowerPoint, and Excel — and for each one shows whether **this** document meets it, the evidence found in the document itself, both ways to fix it (in the source file, and in the finished file), and a link to learn more. Nothing in the section is scored: a "worth doing" row is never a failure, and the section's own heading says so.
- **The point is proven in the test corpus, not just claimed in copy.** Three new documents — a PDF, a Word document, and an Excel workbook — were built to score completely clean under WCAG 2.1 while still carrying real best-practice work, and each one does: 100/A, zero conformance failures, and best-practice rows the new section reports anyway. All three are CI-gated so that can never quietly stop being true. A document can pass the law outright and still have work worth doing.

### Changed

- **"Above and beyond" narrows to what only veraPDF can say.** Retitled "Above and beyond — veraPDF's verdict," it no longer repeats items the new Best practices section already covers in more depth, and its now-duplicated "BEST PRACTICE — NOT SCORED" label is gone — the new section's own heading already says "not scored."

### Fixed

- **Six advisory findings for Word and Excel documents were rendering under the heading that says the score measures them.** The check that separates scored findings from "Note — not scored" ones recognized only two of the three prefixes the analyzer actually writes; it now recognizes all three, so those six lines sit where their own label says they belong.
- **A shared report older than one of its checks can no longer show that check as met.** The Best practices section reads a stored report's findings, and the analyzer's advisories were added on different dates — the Office checkers in July, most of their advisories in late August. A report analyzed before an advisory existed carries no complaint from it, and that silence used to read as a pass. Each witness-based practice now records the date its advisory began, and a shared report created before that date shows the row as **Not checked** with the reason, and a suggestion to re-run the audit.
- **Best-practice rows no longer say "does not change your score" beneath a finding that does.** Unreadable characters or untagged text past the scored thresholds, an empty bookmark outline, a data table with no header row, and complex tables missing both /Scope and /Headers are all counted in the grade and already appear as required steps in the action plan; the corresponding rows now say so and point upward instead of calling the same defect optional. Also corrected: complex-table header association is no longer reported as met on the strength of a line that unscoped simple tables satisfy; a list with no bullet or number labels is caught from the analyzer's per-list marks even when its summary advisory never fired; a document whose headings are all generic `<H>` is told which row assesses that; every table practice recognizes the analyzer's own "layout tables only" and "no header cells" outcomes; and a Word or Excel card's "Also recommended" tier no longer names PDF/UA.

### Notes

- Tests 3,367 (API 1,624 · Web 1,694 · CLI 49). Traps 127 (110 PDF + 17 Office) — three more than v1.142.0, the clean-but-improvable documents described above. No scores moved: the new traps are all clean documents, and this release narrows no scoring rule.

<details>
<summary><strong>v1.142.0 → v1.88.0</strong> (2026-08-29 → 2026-08-22) — click to expand</summary>

## [1.142.0] - 2026-08-29

### Security — red/blue audit of the entire day's changes (v1.130.0 → v1.141.3)

- **Full audit documented in [`docs/security-audit-2026-08-29-legal-only-sweep.md`](docs/security-audit-2026-08-29-legal-only-sweep.md).** Verdict: **no critical, high, or medium findings, and no new attack surface** — zero new routes, zero storage changes, zero new parsers of user input, zero new outbound requests, zero `v-html` added. The three red-sweep hits (one qpdf round-trip in a dev/CI-only script) verified safe; the newly rendered veraPDF `error` field can only ever be one of three fixed literal strings; the v-html'd trust body's data-driven fields all pass through `escHtml`. Two robustness items surfaced during the day were already fixed in-flight (a guard-regex backtracking hole; the missing-category guard on the criteria bridge). One pre-existing, by-design behavior is documented as accepted: the copy-for-AI block quotes document text into a prompt the user pastes into their own assistant.

### Changed

- **"Good twins" explained for non-technical readers** (user-caught jargon): the trust page now says *"for each flawed file, a matching corrected copy — the same document with the mistake fixed — that the checker must NOT flag,"* and the pair rule reads *"the broken version may never outscore the corrected one."* The dated announcement's "done-right twins" phrasing gets the same treatment.

## [1.141.3] - 2026-08-29

### Fixed

- **The last staled bug-count on the live page**: the original trap-battery announcement (dated 2026-08-28, riding the app bundle onto every page) still said *"passed all eighteen — after the battery caught one real bug."* Now historically qualified and countless: *"passed all eighteen then in the battery — after it caught the first of its own bugs."*
- **The announcement guard now catches this class too**: word-number status claims ("passed all eighteen") and any "one real bug" phrasing fail the suite alongside digit totals — and fixing the guard caught its own regex backtracking hole ("eightee" sneaking past the lookahead; a word boundary closes it).

### Notes

- Tests 3,011.


## [1.141.2] - 2026-08-29

### Fixed

- **Two more staled counts in the trust timeline** (user-caught, then made a standing rule: *"always seek and fix these stats throughout the trust page"*): the v1.117 milestone said "caught **one** of its own bugs" beneath six bug chips, and the v1.107 milestone said "Lost **two** public arguments" after the third loss. Both rewritten **countless** — "caught the first of its own bugs… every one since is documented above" / "Loses public arguments — and fixes them" — so they can never stale again; the docx brief's milestone line matches.
- **`build-brief` now carries a banned-pattern list**: any template sentence matching a staled-once phrasing class (one real bug, caught one of its own bugs, Lost N public arguments, See all N trap documents, All N traps held without the historical qualifier) fails the build with instructions to make it placeholder-driven or countless. The list grows each time a new one slips.

### Notes

- Tests 3,011.


## [1.141.1] - 2026-08-29

### Fixed

- **"2 criteria failing in 1 categories"** — the criteria↔categories bridge never singularized its noun, caught live on the Elderabuse2 remediation report (title and language both failing inside the one Title & Language category). Now "in 1 category", pinned by a test in both directions.

### Notes

- Tests 3,010 → **3,011**.


## [1.141.0] - 2026-08-29

### Changed — the remediation page and the AI block join the two-standards story

- **The remediation results page** ("is this info still correct given all of our changes?" — the data was, the presentation wasn't): both the AFTER and BEFORE reports now open with the same **two-standards strip** every audit report gets, reading each receipt's own conformance verdict and veraPDF totals. The page's copy audit found nothing false — its only "required by law"/"WCAG 2.2" strings were the bundled announcements history — and its scores are computed fresh under the legal-only model.
- **The "For Use with AI Assistants" block now keeps the two standards straight end-to-end** (user rule: WCAG is required, PDF/UA is best practice):
  - The **Practical score is relabelled** — "remediation tracking — adds PDF/UA best-practice signals; informational, never the compliance verdict" (was "WCAG + PDF/UA," which handed an AI a number that folded PDF/UA in), with the parenthetical stating outright that PDF/UA is ISO 14289 best practice, not a legal requirement.
  - Each failing category's findings are **partitioned**: "Findings (these are what fails WCAG 2.1 here)" vs "Also reported — best practice, NOT scored and NOT required by WCAG 2.1" — an AI can no longer read an unscored font advisory as part of a legal failure.
  - A **fifth standing instruction** closes the prompt: *"Keep the two standards straight… never present it as legally required or as part of the score."*
  - The clean-pass path carries the same 2.1-scored precision as the failing path.

### Notes

- Tests 3,008 → **3,010**. No scores moved.


## [1.140.1] - 2026-08-29

### Changed

- **The "Above and beyond" group is now a section a reader cannot miss** (user request: "more infographic-ish — the actual fixes are above, and here are the extra fixes if you want them"). A full-width seam divider — *"Everything the law requires is above ↑"* — separates it from the numbered plan; the heading and badge grew to headline scale inside a heavier sky-bordered card; and a row of at-a-glance stat chips leads the content: **"0 of these count toward your score"**, the number of optional items from this report, and veraPDF's own totals ("4,732 occurrences · 8 rules", or a ✓ on a clean pass).

### Notes

- Tests 3,007 → **3,008**. Copy strings the earlier tests pin ("Above and beyond — not required by WCAG 2.1", "BEST PRACTICE — NOT SCORED") are unchanged.


## [1.140.0] - 2026-08-29

### Changed — every bug, on the record

- **"The battery caught one real bug" sat above five bug chips.** The prose was hand-written history; the chips were data. In the spirit the user named — transparency — the trust page now details **all six real checker bugs**, each with who found it and what it wrongly cost: the blank-spaces description (the battery's own first run); the rejected `/Scope /Both` value that graded a correct DoIT reference file 89/B; values stored behind references that invented two false failures on an accessible syllabus; the wrong language declaration nobody's tool flagged (the silence was the bug); the class-map route caught by the encoding gate before any file arrived; and the one-row-table misread the trap-first battery forced the fix for — **trap 124 now wears the bug chip it earned**.
- **The count can never go stale again**: the headline and the modal's breakdown line use a `{{TRAPS_BUGS}}` placeholder computed from the manifests, `build-brief` fails if the hand-written detail list drifts from the chip count, and a trust-page test holds the same line from the app side. The docx brief's two "one real bug" passages carry the same dynamic count.

### Notes

- Tests 3,006 → **3,007**. No scores moved; all 124 truths held with the re-chipped manifest.


## [1.139.2] - 2026-08-29

### Fixed

- **The trap modal really did end at "synthetic-115"** — the user was right to push back. All 124 cards were present, but the merge concatenated the PDF battery (…100, then 116–124) before the Office battery (101–115), so the list *ended* on 115 and a reader scrolling to the bottom read that as the total. The merged manifest is now sorted numerically across both batteries — the modal runs 01 → 124 and ends on the highest trap — and a new test pins the invariant: **card order strictly ascending, always ending on the highest-numbered trap.**

### Notes

- Tests 3,005 → **3,006**.


## [1.139.1] - 2026-08-29

### Fixed

- **"4 + 1 = 5 … but this says 6 criteria failing"** — a reader adding the severity tiles (categories) against the strip (criteria) had no bridge between the two true numbers: one category can fail two criteria (a missing title AND a missing language both live in Title & Language). Verified on the Violence Prevention Plan report that raised it: 5 categories below 100, 6 failing criteria — both correct.
- The strip now bridges them whenever they differ: **"6 criteria failing in 5 categories"** (terse as before when they agree, and never shown when a legacy stored report's failures lack category data). The plan's subtitle completes the arithmetic when there are more criteria than fixes: *"Together they clear all 6 failing WCAG 2.1 criteria — fix № 1 clears more than one."*

### Notes

- Tests 3,002 → **3,005**. No scores moved.


## [1.139.0] - 2026-08-29

### Fixed

- **Two dated announcements still carried old trap totals** — the v1.124 entry said "All 115 traps held" with a link reading "See all 115 trap documents", and the v1.122 entry linked "See all 100 trap documents" — while the /trust modal itself (self-updating from the trap manifests) correctly shows all 124. The links are now count-free ("See the trap documents"), the historical body is marked as historical ("All 115 traps *then in the battery* held"), and **a new guard test makes the class impossible to repeat**: no announcement's linkText may ever hardcode a trap count, and a body naming a total must carry the historical qualifier.

### Added — four more legal encodings in the invariance gate (now 13)

- The answer to "can we find odd table and text configurations preemptively, without waiting for files": the encoding-invariance gate — the machinery that caught `/ClassMap` before any document arrived — now also re-emits the canonical document as:
  - **`<THead>`/`<TBody>` row groups** (ISO 32000 Table 337) — a walker reading only a Table's direct `<TR>` children sees zero rows here;
  - **attribute arrays with interleaved revision numbers** (`/A [<<…>> 0]`, ISO 32000 14.7.6.2) — a reader assuming every element is a dictionary trips on the bare integer;
  - **the whole table vocabulary behind a RoleMap** (custom `/BodyRow`/`/HeadCell`/`/DataCell` mapped to TR/TH/TD);
  - **the table painted inside a Form XObject** the page invokes with `/Do` — marked content in a *different stream*, keyed by the XObject's own `/StructParents`, referenced through `/MCR` dicts with `/Stm` (ISO 32000 14.7.4.2) — the cross-stream case every content-reusing exporter produces.
- **All 13 encodings produce the identical verdict** — the analyzer already handled every one, and each is now pinned forever; any future parser change that goes blind to one of these shapes fails the build, not an agency's file.

### Notes

- Tests 3,000 → **3,002**. Named for later, still uncovered: `/ActualText` substitution over unmapped glyphs, Type3 (glyph-procedure) fonts, and incremental-update saves — each buildable in the same harness when wanted.


## [1.138.1] - 2026-08-29

### Fixed

- **The softened trust hero never reached the page.** v1.138.0 changed "So check it." → "See for yourself." in the *markdown* template — but the hero `<h1>` lives in the *HTML* template (`checker-brief.template.html`), which is what `build-brief` renders into both the brief and the `/trust` page's `trustBody.ts`. Caught by checking the live page after deploy; the HTML template is now fixed and both twins regenerated.
- **The title/language fix step now says only what actually failed.** The SFY25 report showed *"Give the document a title and set its language"* on a file whose language was already declared — a step telling the reader to do something already done. The step now has findings-keyed variants (the same mechanism alt-text and links use): title-only ("Give the document a title", noting the language is already set — with the language rows removed from its Acrobat/source steps), language-only ("Fix the document's language declaration"), and the combined default when both are missing.

### Notes

- Tests 2,997 → **3,000** (three variant tests — coincidentally restoring the pre-v1.137 count; the earlier drop to 2,997 was the retired VerdictStrip's three tests, verified against the commit diff).


## [1.138.0] - 2026-08-29

### Fixed — the full-copy audit ("one error in copy sinks the whole tool")

- **A flatly false legal claim, in two places**: the technical explainer and the footer's Scoring Rubric both said bookmarks are *"required by ADA Title II for documents over a certain length."* No law requires bookmarks in a single document. Both now say so plainly, and the rubric row explains the category can never subtract points.
- **Every "How it's scored" block in the technical explainer described the pre-sweep model** — the font 85-cap, heading 75/60/55/40 tiers, bookmark 45s, reading-order bands, link-wording percentages, the seven-part table weights. All nine blocks rewritten to the legal-only model, each naming what scores (with its WCAG 2.1 criterion) and what is reported-never-scored.
- **"Score based on WCAG 2.2" claims corrected everywhere they appeared as a scoring basis**: the landing hero and stat tile, two README sections, the Scoring Rubric intro, and the copy-for-AI block's framing (its per-category reference lists — 2.1-pure by construction — are now labelled "WCAG 2.1 references"). The consistent statement: **the score counts only WCAG 2.1 A/AA, the standard ADA Title II and the Illinois IITAA name; WCAG 2.2's added criteria are disclosed for manual review and never counted.** The trust brief gained the same sentence.
- **The table-scope fix step's stale hedge** ("experts may disagree about whether this is a failure") contradicted its own earned REQUIRED chip: post-split, that step only fires for two-axis/spanned tables where the association genuinely cannot be determined — a confirmed 1.3.1 failure, which the copy now states plainly, pointing simple tables at the "Above and beyond" group instead.
- **The trust-page hero softened** at the user's request: "Built to be checked. **See for yourself.**" (was "So check it.") — one source in the brief template, regenerated into both twins.

### Verified — veraPDF is auditing correctly (no update needed)

- **Ground-truth runs** against designed-defect traps on the local 1.30.1 (byte-identical role to prod): the unembedded-font trap fired **7.21.4.1**, the simple-table trap fired **7.5** (the split live: PDF/UA flags what the WCAG grade rightly doesn't), and the wrong-language trap fired **no** language rule — veraPDF checks `/Lang` presence, not truthfulness, which is exactly why this tool's own 3.1.1 mismatch check exists. The DoIT newsletter reproduces **106 occurrences across 7 rules** on every run, local and prod.
- **The WCAG second opinion is live and correct**: the vendored `WCAG-2-2-Machine.xml` profile (byte-identical to upstream `rel/1.30`, commit-pinned in its README) runs on prod (`wcagVerdict` present on live reports) and fired sensible rules on the untagged-link trap.
- **Version: current.** Server and local both run **1.30.1**; 1.30 (2026-06-03) is the latest stable release, and 1.31.x is the development stream. When 1.32 ships, the vendored WCAG profile must be re-fetched from the matching `rel/` branch — its README says exactly how.

### Notes

- Tests 2,997 — the ledger and legal-basis gates confirm no score moved.


## [1.137.0] - 2026-08-29

### Fixed — the last WCAG 2.2 leak, caught by the user from a live report

- **The verdict banner said "Does not meet WCAG 2.2 Level AA" one inch above the strip saying "Nothing beyond WCAG 2.1 A/AA is counted."** Since every criterion that can appear in the failures list is a WCAG 2.1 criterion (enforced by the `wcag21Purity` tests), failing them fails 2.1 — the standard the law actually cites — and that is now what every failing verdict says: the banner headline, the conformance verdict's own `headline` sentence, and the executive summary (which also feeds the copy-for-AI block). The Understanding links keep the audit-basis URLs.
- **Two stacked verdict banners became one.** The legacy `VerdictStrip` duplicated the two-standards strip's verdict directly above it, violating the one-publish-verdict rule — it is retired, and the strip absorbed its one unique piece (the "N criteria still need a quick manual review" line on passing reports). The component and its tests are deleted, and the visual-composition order tests now anchor on the two-standards strip.

### Notes

- No scores moved (`score-ledger`: no movement; `legal-basis`: green across 167 documents). Tests 3,000 → **2,997** (the retired component's three tests).


## [1.136.0] - 2026-08-29

### Changed — the legal-only scoring sweep

- **The user's ruling, implemented in full:** *"anything recommended should not (a) be a WCAG 2.1 requirement and (b) not impact the score… DoIT has made clear that the ONLY guidelines now are Title II ADA, WCAG 2.1, and IITAA — everything else is interesting and useful but should not impact a user's score."* Every deduction in every scorer (PDF, Word, PowerPoint, Excel) was audited against one bright line: **a deduction must correspond to a failing WCAG 2.1 A/AA criterion the conformance verdict can name, or it may not move the grade.**
- **Unscored (now labelled advisories, loudly reported, never counted):** bookmarks on long PDFs; the reading-order fidelity heuristic at every band (completing the v1.107 form doctrine — "where the measurement cannot support a verdict, report it"); flat structure trees; heading-level skips, mixed `<H>`/`<Hn>` conventions, generic-`<H>`-only outlines, and heading content-quality judgments; `DisplayDocTitle` (PDF/UA 7.1, not 2.4.2); vague link wording ("click here" — 2.4.4 Level A explicitly allows purpose-from-context; judging text alone is 2.4.9, a AAA rule); the small unmapped-character band; docx heading skips and first-heading level; pptx untitled and duplicate slide titles (the pptx gate's own doctrine, now honored by the score); xlsx default sheet names and the dataful-without-table heuristic; docx nested tables and bare unstyled grids (mirroring the gate's layout-construct rule).
- **Attributed (kept scored, given the legal citation they were missing):** a substantive document with zero heading tags (1.3.1); structural table defects — missing `<TR>` rows, irregular grids, complex two-axis tables without `/Scope`/`/Headers` (1.3.1); visible text painted outside the tag structure (1.3.1); unpronounceable text at the failure band (1.1.1); tagged structure yielding no extractable text (1.1.1); untagged documents' missing reading sequence (1.3.2); untagged links via the same per-link census the score uses (1.3.1); filename-as-title (2.4.2, WCAG's own failure F25); unusable or **wrong** language declarations (3.1.1 — a broken declaration determines nothing, and a wrong one determines the wrong thing); Word paragraphs styled as headings (1.3.1, failure F2) and typed bullets (1.3.1).
- **A permanent CI gate enforces the rule**: `pnpm legal-basis` walks every control document and fails the build if any scored category sits below 100 without a failing WCAG criterion attributed to it — *every point lost names the law it broke*. Sabotage-verified (re-adding the bookmarks penalty turned it red on 4 documents). First run found 164 violations; the sweep ended at **zero across 167 documents**.
- **183 ledger rows moved, all upward, none down** — real documents modestly (the 246-page Juvenile Justice report 57/F → 67/D; ARIFactSheet 59/F → 63/D), advisory-defect traps to 100/A. The three prod sentinels' overall scores are untouched. Blessed in this commit.
- The plan's "Above and beyond" badge is now **BEST PRACTICE — NOT SCORED** (its contents are no longer only PDF/UA items), and the step chips, severity pills, and Show-how links align into clean vertical columns.

### Notes

- Trap truths updated for the nine policy flips (bookmarks ×2, heading trio ×3, content quality, one-row table, pptx titles, xlsx names); docx trap fixtures gained real table borders so the headerless-table trap still tests a data table. Corpus 124, tests 3,000 — every one green under the new policy.


## [1.135.0] - 2026-08-29

### Fixed

- **"3 criteria failing" above five REQUIRED BY WCAG 2.1 chips** — reported from a real report, and the chips were wrong, not just confusing. v1.132's chip was stamped unconditionally on the reasoning that only legal items become steps; that missed the class of **scored-technique steps**: bookmarks on a long PDF (2.4.5 applies to sets of pages — the step's own finding says no criterion strictly requires them) and the reading-order fidelity signal. The bookmarks step wore a REQUIRED chip one inch above its own text saying otherwise.
- **The chip is now earned.** REQUIRED BY WCAG 2.1 appears only on a step whose category actually produced a failing criterion in the conformance verdict — matched on the finding's own `category` field, not on shared SC numbers, so two categories citing the same criterion (1.3.1 spans tables, headings, links, and forms) can never borrow each other's failures. Every other step says **RECOMMENDED**, and a report with no conformance verdict (old stored reports) shows no chip at all — never assert what cannot be verified.
- **The plan's opening line now does the reader's arithmetic**: *"5 fixes, in order. № 1–2 block publication… 3 of the 5 clear WCAG 2.1 criterion failures; the other 2 are recommended — they raise your score and help real readers, but are not WCAG 2.1 failures."* Verified against the report that surfaced the bug: exactly 3 REQUIRED (alt text, title, links) + 2 RECOMMENDED (bookmarks, reading order), matching the strip's count.

### Changed

- **"…everything 2.1 requires, and more" is gone from the strip** — "and more" read as if the grade might include WCAG 2.2 extras, which is precisely the SiteImprove failure mode this product exists to avoid. The line now states the guarantee outright: *"Nothing beyond WCAG 2.1 A/AA is counted — not the criteria WCAG 2.2 added, not PDF/UA."* And the guarantee is **pinned as an invariant, not copy**: new `wcag21Purity` tests fail the build if any scored category or the conformance builder ever cites one of the nine WCAG 2.2-only criteria (2.4.11–13, 2.5.7–8, 3.2.6, 3.3.7–9). Verified true today by mechanical scan: the 2.2-only criteria appear solely in the "not checked by this tool" disclosure list, unexamined and uncounted, which is the one place they belong.

### Notes

- This makes the standing open decision **visible instead of contradictory**: bookmarks and the reading-order signal still affect the score while not being criterion failures — the same class as the heading-technique items deliberately left scored in v1.131. Whether they should remain scored is still an open product decision, now labeled honestly in the meantime.
- Tests 2,996 → **3,000**.


## [1.134.0] - 2026-08-29

### Added

- **Per-rule fix routes in the "Above and beyond" group.** Every veraPDF failure the plan lists now carries a collapsed **"How to fix"** expander with two routes: **in the source file** (Word/InDesign — prevent it before export) and **in the exported PDF** (Acrobat — repair it after). A reader who chooses to go past the legal floor gets a starting point on whichever side of the export they work, without the list growing any taller until they ask.
- The mapping (`pdfUaFixRoutes` in `pdfUaFixHint.ts`) follows the module's existing doctrine: keyword matching on the stable English descriptions (clause numbers drift across veraPDF versions), **most-specific first, and conservative — an unmapped rule renders as a plain row with no advice**, because wrong advice under the referee's words is worse than none. Ordering is load-bearing and pinned by tests: the Form/widget rule contains "annotation", the Tabs rule contains "annotation", the annotation rule contains "Alt", both `7.18.5` link rules must reach *different* advice, and the PDF/UA identifier's advice warns it is **"a claim of conformance, not a repair"** to be applied last.
- **Verified against the real document that prompted the request** (an agency annual report, 68/D, 281 occurrences across 10 rules): every one of its rules maps — untagged content, figure alt, CIDSet, dc:title, DisplayDocTitle, both link rules, annotation Contents, page Tabs, and the PDF/UA identifier.

### Notes

- Tests 2,991 → **2,996** (mapped-rule expander with both routes; unmapped rule renders plain; three keyword-ordering pins).


## [1.133.0] - 2026-08-29

### Changed

- **"Required by law" is now "Required by WCAG 2.1" everywhere** — the strip, the per-step chips, and the Detailed view's tier heading. WCAG 2.1 AA is the standard the ADA Title II rule and the Illinois IITAA actually name, so the precise claim is stronger than the vague one; when the audit basis is WCAG 2.2 the strip says so in the same breath ("Audited here against WCAG 2.2 AA — everything 2.1 requires, and more"). Everything optional is now consistently labelled a **PDF/UA best practice**, never "readiness".
- **The plan's "Above and beyond" group now carries veraPDF's verdict in full.** Every failing PDF/UA rule with its ISO clause, description, and occurrence count; the totals line ("106 occurrences across 7 failing rules of PDF/UA-1"); a clean pass stated positively; an incomplete run's error surfaced instead of hidden. The group also renders on veraPDF failures alone — the DoIT-newsletter shape, 100/A on the legal standard with 106 PDF/UA items, previously showed nothing here. Visually promoted from a muted footnote to a bordered section with a PDF/UA BEST PRACTICE badge.

### Fixed — from a same-day self-review of the v1.130–v1.132 changes

- **A one-row table was read as a crosstab** (`[TH TD TD]` in a single row puts its only header in row 0 AND column 0 at once, which the exactly-one-axis test called two-axis) and docked for missing `/Scope` — the exact false positive the split exists to prevent. Found by writing **trap 124** first and watching it fail at 89/B; the fix makes one-row (and one-column) layouts simple, and a lone corner header over a real 2-D grid stays complex. No stored score moved — no real corpus document had the shape.
- **The two-standards strip was not actually in the Detailed view** (it sat in the Visual page's technical expander instead — v1.131's "both views" claim was wrong). It now opens `ReportContent` itself, so both standalone Detailed views carry it, suppressed inside the expander where the Visual page already shows it. It is also now **gated off page-audit rows**, where a green document-law verdict could have sat above failing axe results.
- **The plan's optional items dropped their "How to fix (optional)" lines** — the group now buckets findings through the same `partitionCardFindings` the Detailed view uses, so the two views cannot disagree.
- **Printing no longer loses the collapsed metadata table**: `beforeprint` force-opens the disclosure and `afterprint` restores it, keeping the reorder's "no details removed" promise in print.

### Added

- **Traps 122–124** (corpus **124**): an unembedded ArialMT that must stay 100/A while the census names it; a properly tagged nested table that must stay 100/A while the nesting is reported; the one-row table above. A sabotage run (temporarily disabling `simpleHeaderLayout`) confirmed traps 121, 123, and 124 all go red — the battery has teeth, not just coverage.
- **Two qpdf-transformed encodings in the encoding-invariance gate** (now nine): the same document packed into compressed **object streams** (how modern exporters actually save) and expanded to **QDF form** (renumbered objects, normalized dictionaries). Both must produce the identical verdict, catching whole classes of parser-subset bugs before a real file does.

### Notes

- veraPDF on the server is **1.30.1 — the current stable release** (1.30 shipped 2026-06-03; the 1.31.x line is the development stream). No update needed.
- Tests 2,985 → **2,991**.


## [1.132.0] - 2026-08-29

### Fixed

- **The strip's failing-verdict link scrolled to the wrong place.** It pointed at `#technical-report` — evidence, not action. A reader who has just been told their document fails the law wants the fixes, so it now targets a new `#action-plan` anchor and reads **"Go to the fixes"**.

### Changed

- **Every numbered step is now labelled REQUIRED BY LAW**, beside its severity chip. This is honest by construction rather than by assertion: a PDF/UA-only item carries no severity, so it never becomes a step in the first place — the chip simply says out loud what the plan already is. A compliance reviewer scanning the page can now see, per step, that each one is a legal obligation.
- **Optional work is listed separately, never as a numbered step.** A new "Above and beyond — not required by law" group closes the plan, collecting every reported-but-unscored item with the note that none of them affected the grade and that they are worth doing if the author is aiming at PDF/UA conformance as well as WCAG, ADA Title II and IITAA. Keeping them out of the numbered list is the point: **a number in this plan means a legal obligation**, and mixing optional work back into it would re-create the exact conflation the previous two releases removed.

### Notes

- Tests 2,981 → **2,985**, including one that pins the link target in both directions (the plan's anchor must exist; the strip must not point at the technical report again).


## [1.131.0] - 2026-08-29

### Changed

- **Every report now opens with the compliance answer.** A new two-standard strip sits directly under the grade in **both** views: the legal verdict — *"Required by law · WCAG 2.2 AA · ADA Title II · Illinois IITAA"* — in full width, large type and colour, stating plainly **"This — and only this — is what your grade measures"**; and beneath it, in a quiet dashed footnote, PDF/UA readiness with veraPDF's verdict and *"Not counted in your score."* v1.130.0 made the split real but only visible on documents that happened to have unscored items, which is a minority — the answer a reviewer actually wants was undiscoverable. It is now on every report, before any scrolling. Deliberately not a tab: a tab would hide half a reader's issues behind a click and imply they must pick a standard.
- **Audited every deduction the score is made of, and removed two that no law requires.** The claim "your grade measures only the legal standard" is only worth making if it is true everywhere, so each scoring operation was checked against WCAG 2.2:
  - **Font embedding** no longer caps the score at 85. No WCAG success criterion requires it — a substituted font still renders and still reads aloud; the loss is visual fidelity. PDF/UA 7.21.4.1 requires it, so it is now reported as an unscored PDF/UA item (wording preserved so the action plan's "Embed the fonts" step still triggers).
  - **Nested tables** no longer cost 10 points. A properly tagged nested table has determinable relationships and satisfies 1.3.1; "harder to navigate" is real and still reported, but it is not "not programmatically determinable".
- **Seven real documents scored higher**, all from the font cap, and **none changed letter grade** (e.g. `ARIFactSheet` 56 → 59, `COVID arrests` 64 → 67, `Juvenile Justice` 54 → 57). Blessed through the ledger in this commit.

### Notes

- The strip never overstates: veraPDF's silence renders as *"Not checked on this document"* rather than a pass, and a Word/PowerPoint/Excel file is told the standard *"Does not apply to this file type"* — pinned by tests in both directions (7 new).
- **Deliberately left scored, and worth a decision later**: mixed heading conventions (Matterhorn 14-002), generic `<H>` with no levels, and skipped heading levels. Each is defensible under WCAG 1.3.1 via a W3C sufficient technique rather than a bare criterion, so reclassifying them is a judgment call rather than an audit finding — they are named here so the choice is visible rather than buried.
- Tests 2,974 → **2,981**.


## [1.130.0] - 2026-08-29

### Changed

- **The grade now measures only what the law requires; PDF/UA work is reported beside it, never folded into the number.** The objection this answers is a fair one and was going to be raised: *WCAG 2.2 AA / ADA Title II / IITAA are the law, PDF/UA is not — so do not mark a document down for a PDF/UA-only requirement.* The scoring profile was already WCAG-anchored (`pdf_ua_compliance: 0`, "strict mode does not use PDF/UA conformance as the primary document-level score"), but one deduction leaked across the line, and the report's own copy admitted the contradiction — calling a finding "a readiness gap rather than a confirmed WCAG failure" while deducting points that moved the letter grade.
- **The line is drawn where the standards actually draw it, not as a compromise.** WCAG 1.3.1 asks that header-to-data relationships be *programmatically determinable*. In a plain grid whose headers sit along ONE edge with nothing spanned, a marked `<TH>` row already makes them determinable — there is only one relationship they can express — so a missing `/Scope` is PDF/UA readiness and **no longer affects the score**. Where headers run along BOTH edges, or cells span, the association genuinely cannot be worked out, and that remains a scored **WCAG 1.3.1 failure**. New analyzer signal `simpleHeaderLayout` decides it from the table's own shape.
- **Both report views now show the two tiers explicitly**: findings that make up the score sit under **"Required by law — WCAG 2.2 AA · ADA Title II · IITAA"**, and unscored items under **"Also recommended — PDF/UA readiness (not counted in your score)"**, visually quieter and dashed. The headings appear only when a card actually has both tiers, so ordinary cards are unchanged. Driven by a prefix contract the analyzer owns (`PDF/UA only — not scored:` / `Advisory — not scored:`), so old stored reports render exactly as before.

### Added

- **Trap 121** (`synthetic-121-simple-table-no-scope.pdf`): a plain one-header-row grid with no `/Scope` — must score **100/A** *and* still report the missing Scope as an explicitly unscored PDF/UA item. **Trap 24 is now its complex twin**: headers along the top *and* down the left, which must still be scored, because there the relationship really is indeterminable. The two traps hold the line from both sides. Corpus **121**.

### Notes

- **Two real documents moved, both defensibly**: `ARIFactSheet` 55 → 56 (table 75 → 90) and the 246-page `Juvenile Justice` annual report 53 → 54 (table 55 → 70) — simple grids that were being marked down for a PDF/UA-only requirement. Neither changes letter grade. Blessed through the ledger (**165 rows**) in this commit, which is exactly the workflow that exists for a deliberate scoring change.
- Tests 2,971 → **2,974**. This also strengthens the position rather than softening it: where a table IS scored now, the report can say precisely why it is a legal failure and not standards pedantry — and veraPDF's co-signature still appears beside PDF/UA items in both tiers.


## [1.129.0] - 2026-08-29

### Added

- **A gate that stops waiting for the next dispute: `pnpm encoding-invariance`.** Five author disputes in two days, and every bug had one shape — *the same meaning, encoded a legal way we did not anticipate*: a `/Scope` value we did not accept, attributes behind a reference, a value behind a reference. Each was found by a real agency file, after a wrong grade had already been published. ISO 32000 permits many encodings of the same semantics and every exporter picks differently, so this gate builds **one document and re-emits it in every legal encoding of the same meaning** — attributes inline, behind a reference, as an array, and via a class map; values direct and indirect; role-mapped custom tags; the single-kid shorthand — then asserts the analyzer returns an **identical verdict** for all of them: score, grade, and the whole per-category vector. It is the re-save invariance gate generalized from *different bytes* to *different legal structure*. In CI on every push.
- **It found a real gap on its first run, before any document arrived** — which is the entire point. **Class-map attributes** (`/C` naming a class, resolved through the structure tree root's `/ClassMap`) are the third legal way to attach attributes, beside an inline dictionary and a reference to one, and nothing had ever exercised them: a table scoped entirely through a class map scored **89/B instead of 100/A**, its headers reported as missing scope. All three attribute readers — scope, header association, and cell spans — now resolve `/A` and `/C` through one shared path, so any future attribute reader inherits both routes for free.

### Notes

- Every one of the six encodings now agrees with the baseline, and no existing document's score moved (ledger unchanged at 163 rows, all 119 traps hold). Tests 2,971 — the gate is a script, like its siblings.
- Worth stating for the record: this is the first bug in this class the project found **preemptively** rather than being handed by an agency whose file we had graded wrongly.


## [1.128.0] - 2026-08-29

### Fixed

- **Attribute VALUES stored as indirect references were read as literal strings — two false findings from one root cause.** ISO 32000 lets any value be indirect, and Word uses that freely: `/Scope 65 0 R` → `/Column`, and the same for `/ColSpan` and `/RowSpan`. The checker resolved the containing `/A` dictionary but not the value inside it, so it compared the string `"65 0 R"` against `/Column` and against a number. On a reference syllabus that cost **two** wrong findings at once: all 19 correctly scoped headers reported as "missing Scope", and a perfectly regular 3-column grid reported as having inconsistent columns, because every span read as 1. (The RowSpan carry-over was right all along — it was being fed 1s.) Values now resolve, falling back to the original when a reference is dangling, since a dangling ref still proves the key was written. That file goes **89/B → 100/A on tables**, matching veraPDF, which passes it outright.

### Added

- **A declared language that contradicts the text is now reported.** The same syllabus declares `/Lang FR` on unmistakably English prose — its Word source is correct (`en-US`, with one genuinely French sentence marked `fr-FR`), and the export promoted that one sentence's language to the whole document. Every conformance checker passes it, veraPDF included, because they verify a language tag **exists and is well-formed**, not that it is **true**. A screen reader follows the declaration and reads the entire English document with French pronunciation — WCAG 3.1.1 failing in the most literal way. Scored like a malformed tag (partial credit: the declaration exists and defeats pronunciation just as thoroughly), with copy that names both languages, shows the evidence count, and explains the correct fix for a document that really does contain a foreign passage.
- The detector is **deliberately hard to trigger** — four independent guards, all required: at least 60 words, a declared language the stopword table can actually recognise (never accuse a language we cannot read), an absolute evidence floor, and a wide margin over **both** the declared language and the runner-up (which is what stops Spanish, Portuguese and Italian, who share many function words, from accusing each other). Silence in every case of doubt.
- **Three traps** (corpus now **119**): `synthetic-117-indirect-attr-values.pdf` (scope and spans as indirect references, sabotage-verified to fail against the old code with the exact production symptom), `synthetic-118-language-mismatch.pdf`, and `synthetic-119-language-good-twin.pdf` — the same English document declared correctly **with one real French passage**, which must never be accused. Plus 9 unit tests on the detector, mostly about its silence.

### Notes

- **Our own "accessible PDF" integration fixture is that syllabus**, and it has carried the wrong language declaration since the fixture was added — a test asserted `title_language === 100` for it all along. The test now asserts 75 and explains why. A checker's own reference documents deserve the same suspicion as anyone else's.
- Tests 2,962 → **2,971**. No real document's score moved from the indirect-value fix; the ledger grew to **163 rows** (the three new traps plus three DoIT files added as ground truth).


## [1.127.0] - 2026-08-29

### Added

- **The independent referee's verdict now appears beside the finding it corroborates — in both report views.** veraPDF (published by the PDF Association; this project did not write a line of it) has always run beside the checker on every PDF report, but its verdict lived only in its own panel. A reader looking at a fix step and asking *"says who?"* now gets the strongest possible answer: not us. Where veraPDF independently failed the same point on **this** document, the step quotes **veraPDF's own words, its ISO 14289-1 clause, and its failed-check count**. Rendered in the visual action plan and in the detailed report's evidence cards, so the two views tell the same story.
- **And where veraPDF is *stricter* than this checker, the report says so too** — a category that passed our checks but failed a PDF/UA rule belonging to it shows "veraPDF is stricter here than this checker", explicitly marked as **not counted in the score** (we never score from another tool's verdict). This is the more valuable half for documents that look clean: the DoIT reference set passes our link and font checks while failing veraPDF's link-description and font-embedding rules.
- **Silence is never dressed up as agreement.** The block renders only when veraPDF actually ran *and* actually failed a point mapping to that category. No verdict, an unavailable verdict, a clean verdict, or an unmapped rule all render nothing at all — pinned by tests in both directions.

### Notes

- Mapping lives in `apps/web/app/components/pdfUaCategory.ts`, keyed on veraPDF's **description keywords, not clause numbers** — the same doctrine as the existing `pdfUaFixHint.ts`, because clause numbers drift across veraPDF versions while the English is stable. Deliberately conservative: a rule that does not map cleanly to one of our categories returns null and stays in veraPDF's own panel, because an over-eager mapping would put words in the referee's mouth.
- Tests 2,952 → **2,962** (10 new: the mapping's conservatism, the confirmation case, the stricter case, and four silence cases across both views). Verified end to end by driving a browser through a real report — the DoIT reference document, where clause 7.5 now appears verbatim beneath the table fix.


## [1.126.0] - 2026-08-29

### Fixed

- **`/Scope /Both` was rejected — a correctly built table was reported as missing header directions.** ISO 32000-1 (Table 384) defines **three** scope values for a table header cell: `Row`, `Column`, and `Both`. `hasNodeScope` accepted only the first two, and because a table qualifies only when *every* header is scoped, a single correct `/Both` cell flipped the whole table to "missing scope" and cost the document 11 points. `/Both` is not an edge case — it is the right markup for the corner header of a cross-tab table, the cell that labels its row *and* its column. All three values are now accepted, case-folded.
- **Found in reference documents published by the Illinois Department of Innovation & Technology**, and their file was right: `newsletter-accessible.pdf` has all seven headers scoped — three `/Row`, three `/Column`, one `/Both`, each through an indirect `/A` reference — and this checker called one of them missing. It re-grades **89/B → 100/A**. Verified by reading the object graph directly, not by trusting our own output; the other four DoIT files were re-checked the same way and **their grades did not move** (two genuinely carry no `/Scope` or `/Headers` anywhere in the file — a real PDF/UA gap, which the report already frames as a readiness gap rather than a confirmed WCAG failure).
- **The advice was wrong too, and taught the wrong habit.** The fix-it text told authors the corner cell should "be left as a data cell, or if it holds a label give it Column", and a summary line described scope as "(/Column or /Row)". Both now name `Both` and explain when it applies — the checker was steering people away from the most correct markup.

### Added

- **Trap 101 (`synthetic-116-crosstab-scope-both.pdf`)**: a cross-tab table with `/Column` across the top, `/Row` down the side, and `/Both` in the corner — written the way real exporters write it, with `/A` pointing at shared attribute objects rather than holding them inline. Must score 100/A with no header reported as missing scope. **Sabotage-verified**: against the old code it fails with the exact production symptom (89/B, "reported as missing scope"). Corpus is now **116 traps** (101 PDF + 15 Office).
- **Three unit tests** on the parser: `/Both` accepted, scope read through an indirect `/A` reference, and — the other direction — a header with an attribute dictionary but no scope still counted as missing.
- **The five DoIT documents are now ledger-pinned ground truth** (`controls/doit/`). The score ledger walks one level of subdirectories, so provenance-tagged sets keep their own folder; **157 rows** pinned.

### Notes

- Tests 2,949 → **2,952**. This is the **fourth** author dispute and the score is now 2–2: twice the checker was right, twice the file was. None of the 115 existing traps caught this, because every one of them used only `/Column` and `/Row` — a blind spot in the test corpus, not just the code. The trust page's dispute tally is updated accordingly (three lost arguments, all fixed).


## [1.125.0] - 2026-08-29

### Added

- **Sabotage tests: the accuracy gates are now proven able to FIRE.** Every prior run of the score ledger, twin rule, and template fill was a happy path — nothing demonstrated the alarms ring. The gates' pure decision logic is extracted to `scripts/gateLogic.mjs` (shared by the ledger, both trap batteries, and build-brief — one implementation, no drift) and 12 new tests feed it exactly the failures it exists to catch: a drifted score, a moved category verdict, a vanished category, a pinned-failure file that starts succeeding, an inverted twin pair, a template placeholder with no value. Each must trip the alarm — and stay silent when nothing is wrong.
- **Boundary tests from the 8×8 lesson** (6): the tiny-image threshold is pinned at the unit level — a 49-pixel image is skipped as decoration even painted 300 points wide, a 50-pixel one is counted — and `markedContentAttributionReliable`'s exported thresholds (20 items to judge, more than 2 ids to average, half must carry text; the exact DVFR shape declared unreliable) each get a test on their line.
- **Public-route render smoke** (6): every sitemap-listed page must mount, render real markup, and show exactly one h1 — the landmark screen-reader users navigate by, which this checker of all sites keeps on its own pages. (The landing page deliberately carries zero of its own; the layout's site-name h1 is the one, and the test encodes that.)
- **The /trust deep-link rule, pinned** (1): any announcement whose `linkTo` targets a `/trust` `#fragment` must be `linkExternal: true` — the modals open via CSS `:target`, which needs a real navigation. The first draft of this pin was a blanket hash rule and immediately flagged `/#matterhorn` — the deliberate counter-example (opened by a route-hash watcher, correctly a router link) — so the test now encodes the precise distinction.

### Notes

- Tests **2,924 → 2,949** across 192 files (API 1,610 · Web 1,290 · CLI 49). All four corpus gates re-verified green after the gateLogic refactor. New test-only infrastructure: a `vue-router` stub aliased in the web vitest config (the real package is a Nuxt transitive pnpm does not expose to the test resolver).


## [1.124.0] - 2026-08-29

### Added

- **The trap battery now covers all four formats: 100 PDF traps + 15 native Office traps = 115, all held.** Word, PowerPoint, and Excel checking had no adversarial coverage — three of four supported formats guarded only by real controls and unit tests. `pnpm synthetic-office-controls` closes that: hand-built `.docx`/`.pptx`/`.xlsx` files with designed truths, modeled on the habits those programs actually produce — bold 16-point text posing as headings (flagged as fake), alt panels never opened (census reads 0 of 2), header rows never marked, untitled documents (readers hear the filename), slides with no titles, workbooks still named "Sheet1" — each beside its done-right twin, which must pass clean and did. A CI gate like its PDF sibling; its manifest merges into the trust page's inventory modal, which now lists all 115.
- **The twin rule, enforced in both batteries**: for every matched good/bad pair (labeled vs unlabeled form, titled vs untitled, marked vs unmarked header row — 11 pairs across the two batteries), the flawed twin may never outscore the correct one, overall or in the defect's own category. This is monotonicity — a checker for which adding a defect can *raise* a score is broken in a way no single-file test can see.
- **README brought current**: the Tests section's stale counts corrected (2,843/181 → **2,924 tests across 189 files**), a new **Accuracy gates** section documenting all six corpus-level gates (both trap batteries, the score ledger, re-save invariance + determinism, the corpus sweep, the live-site sentinels) with what each guarantees, linked from Contents; the project-structure listing now names every gate script.
- The ledger grows to **151 pinned rows** (136 + the 15 Office traps); the trap-inventory modal's tallies update to 56 caught · 58 passed clean · 1 real bug found.

### Notes

- One first-run failure, and the checker's rules won again: the Office good twins genuinely lacked a language declaration (my skeletons had none), so title-and-language dinged them — correctly. The skeletons now declare `en-US` the way real exports do, isolating each trap to exactly one designed defect. Tests 2,924 unchanged (the batteries are gate scripts).
- Still-open recommendation from the accuracy review, deliberately deferred: veraPDF concordance assertions (needs veraPDF on the dev box), the remediation round-trip test, and property-based struct-tree fuzzing.


## [1.123.0] - 2026-08-29

### Added

- **Three new accuracy gates — and the first one caught something on its very first run.**
  - **The golden score ledger** (`pnpm score-ledger`, `scripts/score-ledger.json`): every control document's exact score, grade, and per-category verdict — all 136, the 100 traps and the 36 real documents — is committed, and any drift fails the gate until a human re-blesses the ledger in the same commit. A scoring change can no longer move a grade silently; every movement is a visible, deliberate decision in review. Files the analyzer refuses are pinned too, by error class. On CI the regenerated traps verify; real-corpus rows verify wherever the files exist.
  - **Re-save invariance + determinism** (`pnpm resave-invariance`): every trap is rewritten by qpdf — new object order, new cross-reference layout — and must grade identically, digit for digit; byte layout can never change a grade. Two traps whose designed defect *is* byte damage a rewrite repairs (dangling references) are excluded with the reason stated. Then determinism: sentinel traps audited five times, two serial and three concurrent, must return identical results — the v1.109 contention bug lived exactly in this gap and nothing tested it. Both run in CI on every push.
  - **Live-site sentinels** (`pnpm prod-sentinels`): after a deploy, three traps with designed answers are uploaded to the real site — the metadata-rich scan lie must still score exactly 0/F, the hollow-alt file's census must still read 1 of 3, the perfect hundredth must still score exactly 100/A. CI proves the code; this proves the deployment. All three pass against production today.
- **The first-run catch**: the invariance gate exposed that the trap fixtures' 8×8 images sat under the analyzer's tiny-image threshold, making their census depend on whether pdf.js could resolve the image — which varied with byte layout. The fixtures now use realistic 64×64 images with spec-conforming stream framing (real exporters ship neither 8×8 art nor unframed streams); three trap rows moved and were re-blessed in this commit, through the ledger, exactly as the workflow intends.
- **The trust page explains all of it**: a second modal — "How this app is tested before anything ships" — lists the twelve gates between a code change and the live site in plain language, each with its cadence (every change / before release / after deploy / every report). The hero stat cards now link straight to both modals ("How it's tested →", "See all 100 →"), and the self-check examples gain the new promise: a re-saved copy of a document must receive the identical grade, digit for digit.
- **New hero**: "Built to be checked. So check it." — the old line spent "the person who built it," which the objection section now plays better; the objection itself settled to two sentences ("But... but one person built this. It's not Google or Microsoft or Adobe.") answered "True — and it doesn't need to be," with the battle-tested rebuttal on live numbers.

### Notes

- Tests 2,924 (pins extended in place). The three new gates are scripts, wired into CI after the trap battery; local release practice adds `pnpm score-ledger` (full corpus) before releasing and `pnpm prod-sentinels` after deploying.


## [1.122.0] - 2026-08-28

### Added

- **The trap corpus doubles again: 50 → 100 documents, ALL 100 designed truths held.** Batch four is modeled on the three tools behind most problem uploads. **Canva (51–68):** the flat untagged poster, the never-named download, a twelve-shape decorative swarm beside its properly-artifacted twin, a headline that is a picture of words, mixed link habits, no language, a social square page, ornamented headings, four pages of style with zero heading tags, a tag pointing at a deleted page, one passage claimed by two tags, blank padding pages, an H1 forest, a twelve-page story with no navigation, forty vector shapes, an emoticon alt (the human 60–70%), and a hand-remediated Canva layout. **InDesign (69–86):** the untagged book with perfect metadata, mapped custom styles and an unmapped orphan tag, three alt-less anchored images, artifacted master-page furniture, unlinked and linked contents pages, a bold-only header row, reverse-threaded frames, a facing-page spread, a dead bookmark, a figure-caption group, a 120-span style-run explosion, emptied heading frames, crop marks, text inside a placed form object, soft hyphens, and InDesign done right. **Word (87–97):** text effects rasterized line by line, a whitespace "table" the checker must not hallucinate, boilerplate auto-alt, sixteen empty spacer paragraphs, track-changes leftovers, a clean H1–H2–H3 ladder, a real list beside a typed dash list, merged header cells, a classic-metadata title, "Print to PDF" (three losses named on one report), and Word done right. **Finale (98–100):** three tools' habits stapled into one file (all caught together), a remediated four-page brochure, and the hundredth document — perfect, and graded exactly 100/A.
- **The full inventory is now public, in the product**: the trust page's trap section opens a modal listing **all 100 documents** — each with a plain-language label and its verdict chip (48 designed defects CAUGHT · 51 correct or hostile documents PASSED CLEAN · 1 FOUND A REAL BUG). Rendered from `scripts/trap-manifest.json`, which only a fully verified `pnpm synthetic-controls` run can write, and pinned by a test that counts the cards against the same number the hero stat uses — the page cannot claim documents that were not verified. The modal is pure HTML/CSS (`:target`), so it works identically on /trust and in the emailable brief; the document version carries the same list as an appendix.
- **The trap battery is now a CI gate.** `pnpm synthetic-controls` runs on every push after the test suites: all 100 documents are rebuilt from scratch and pushed through the real analyzer, and one violated truth fails the build. This is the corpus's real job — every failure is a defect to fix, in a sample or in the checker itself, exactly how it caught the whitespace-only-/Alt bug.
- **"Can I trust this?" is now the FIRST item in the top navigation** — the skeptic's question leads the menu.

### Notes

- Batch four's three first-run failures were all sample defects, and the checker's rules won each argument: an all-alt'd page prints no "X of Y" census line (there is nothing to count against), and a four-page artifact test legitimately owed a heading under the substantive-document rule. Zero new checker bugs found in batch four; the corpus's one real catch remains the whitespace-only-/Alt bug from batch one, and eleven of the hundred now re-prove past real-world fixes on every run.
- Tests 2,922 → **2,923** (the modal-count pin). The verification corpus now spans **136 documents: 36 real + 100 synthetic.**


## [1.121.0] - 2026-08-28

### Security

- **Every open Dependabot alert cleared** — GitHub's automatic advisory watcher had flagged three third-party components; all three are now current:
  - **puppeteer ^23 → ^25.9.0** (api). The high-severity alert was on `extract-zip`, a helper with **no patched version anywhere** — the only cure was removal, and puppeteer 25's browser installer no longer uses it at all. The package is gone from the dependency tree entirely.
  - **@nuxt/ui ^4.5.1 → ^4.8.1** (web, resolves 4.11.0). Clears the form-component advisory; the affected components were never used here, but the patched line now exists and we are on it.
  - **mermaid 11.15.0 → 11.17.2** (root, development-only — used to pre-render the documentation diagrams). Clears five advisories.
- Rode-along fixes the bumps required: puppeteer ≥24 resolves its browser path asynchronously, so the `/status` engine probe now awaits it; Nuxt UI 4.11's stricter head types wanted a literal `rel` on the analytics preconnect hint; and `scripts/generate-diagrams.mjs` now resolves the mermaid bundle through `require` instead of a hardcoded version path that broke on any bump.

### Notes

- Verified before release: all five gates green (**2,922 tests unchanged**); a live page render + axe pass on the new Chrome 152; the `/status` chromium probe healthy locally **and on production after deploy**; landing and What's New pages screenshotted intact on Nuxt UI 4.11; all four documentation diagrams re-rendered pixel-identical on mermaid 11.17.2; `fast-xml-parser` unmoved at 5.10.1, so document scores cannot shift.
- The first deploy after this change downloads puppeteer's Chrome (~180 MB) during install — a few extra minutes, one time. (Already done: production deployed and verified.)


## [1.120.0] - 2026-08-28

### Added

- **The adversarial corpus grows again: 39 → 50 trap documents, all 50 truths held.** Batch three rounds out coverage with navigation and the remaining structures: a twelve-page document with no bookmarks (flagged) beside its bookmarked twin (clean), a one-page cover sheet that must not be punished for being small, the contradictory image painted as decoration yet tagged `<Figure>` with no alt (the tag is the author's claim — flagged), rotated pages (extraction unbothered), a formula with no spoken form (flagged) beside its `/ActualText` twin (clean), a properly-declared French language span (never penalized), a descriptive tagged link (clean), an integration file carrying **three unrelated defects at once** — untagged text, an alt-less figure, a headerless table — all three flagged in one report, and **the grand good twin**: headings, described figure, a table with directed headers, a labeled tagged form field, tab order, title, language — **100/A**, proving the checker recognizes complete work, not just fragments of it.
- **The trust page now names and explains the Matterhorn Protocol** — all 31 checkpoints listed in a scannable grid, with the tandem spelled out: Title II and IITAA name WCAG (rules for *any* content); Matterhorn, published by the same PDF Association that builds veraPDF, translates those rules into 31 PDF-specific testable checkpoints; so the law, this checker, veraPDF, and a human evaluator's checklist all read from connected pages. The "one person built it" closer gains its strongest card: **qpdf, veraPDF, and Matterhorn are the world's own tools** — used daily by professional remediators and certified accessibility specialists everywhere. One person assembled them; the world builds and checks them.
- Hero copy sharpened: check-ups run for **internal and external agencies** — the quick per-file check-up that has caught on beyond ICJIA: easier than SiteImprove, clearer than PAC. The two verdict pills now say what each verdict *is* (ours: the score, grade, and fix-it list; theirs: veraPDF's pass/fail against PDF/UA).
- **New trust-page section: "Does it actually work? Fail. Fix. Re-check. Pass."** — the same document graded twice is evidence no sales pitch can fake. An infographic loop (D → FIX → A) with live numbers: documents re-checked after repairs in the last 30 days, and how many climbed to an A. A grade is a to-do list, not a verdict.
- **New trust-page section: an honest SiteImprove comparison.** What SiteImprove does well (whole-website monitoring, trends, governance), what it isn't built for (the single document in your hand; scores that mix legal AA with stricter best-practice items; subscription cost), and the same honesty about this checker (no crawling, no dashboards, the 30–40% automation ceiling everyone shares). Both viable — different jobs. The advantage here: faster, and free.
- **The self-checks explained with examples**: the 2,922 promises re-tested before every release now include plain-word samples — a scanned page with no readable text must score zero; a file with no tables must never be graded on tables; the on-screen grade and the downloaded report must match digit for digit; a blank-spaces image description must be caught as empty; all 50 traps must still be judged correctly. And the release rule stated plainly: all must pass — one failure stops the release cold, fix and re-run the full battery.
- **The evolution section now links the receipts**: the full change log and every numbered version on GitHub, open for anyone to read. The objection section answers its unspoken half head-on — *"it can't be serious software if one person built it"* — it is, and here's why, with every claim checkable.

### Notes

- Two of batch three's initial failures were the samples again, and the checker's floors won both arguments: a 48-character "cover sheet" was honestly called textless (the real-text floor is 50 characters — the sample was too spartan, not the checker too harsh), and a good-twin sample was docked for genuinely lacking `DisplayDocTitle`, the exact advisory another trap exists to prove. The third was a test regex missing the finding's actual wording.
- Tests: API 1,592 · web 1,281 · CLI 49 (**2,922**), unchanged — this release is trap documents and generated-page content.


## [1.119.0] - 2026-08-28

### Changed

- **"Can I trust this?" is now a real page of the app.** v1.118.0 (below, never deployed) served the trust brief as a static `/trust.html`; it now lives at **`/trust`** inside the site's own layout — the header nav, footer, and theme come along for free, and the header link is a proper router link. The body is still generated: `pnpm build-brief` writes `app/data/trustBody.ts` from the same fill that produces the emailable `docs/brief` twins, and a test pins that the page body appears verbatim inside the standalone brief — the site can never tell a different story than the document being emailed around. Its evolution timeline now reads **newest first**.
- **Nav rows no longer wrap mid-label.** At laptop widths the footer showed *"What's / New"*, *"Can I trust / this?"*, *"Data Retention / Policy"*: seven items in a `max-w-4xl` row with no wrap allowance, so flex compressed the labels in half. Header and footer chrome now run at `max-w-6xl` (reading content keeps its `max-w-4xl` measure), rows wrap as **whole items** (`flex-wrap` + `whitespace-nowrap` labels), pinned by test.

### Added

- **`sitemap.xml`, regenerated by `pnpm build-brief`** so its `<lastmod>` stays honest — listing every public page and nothing `robots.txt` disallows (a sitemap inviting crawlers to a disallowed URL is an argument between two files; pinned by test). `robots.txt` gains its `Sitemap:` line.
- **SEO pass** (prompted by a MetaPeek report, 94/100): the site meta description cut from 217 to 151 characters (search results truncate at ~160); `/trust` gets its own title, description, canonical, and og/twitter overrides so a shared link previews as that page's argument; a `preconnect` hint for the one third-party origin the page contacts (the analytics host, emitted only when analytics is configured). Hreflang was reviewed and deliberately not added — the site is single-language, single-region.

### Notes

- Tests: API 1,592 · web 1,281 · CLI 49 (**2,922**), 7 new.
- The generated `apps/web/public/trust.html` from v1.118.0 is gone; `app/data/trustBody.ts` replaced it in `.prettierignore`.



## [1.118.0] - 2026-08-28

### Added

- **"Can I trust this?" — a plain-English trust page, served by the site itself and linked from both navs.** Written for the reader who knows the words *Title II ADA*, *WCAG* and *IITAA* and doubts a checker built in-house: what the tool is, what every check-up looks at, the law in three linked cards (Title II's April-2026 deadlines; IITAA; WCAG 2.2 AA containing everything in the 2.1 both laws name), the veraPDF second-opinion referee, the trap-document battery, the working sessions with internal and external accessibility specialists, the grade disputes it lost in public and fixed the same day, and a **big amber date stamp** so anyone can see the numbers are at most days old. Lives at `/trust.html` as a static file — every link to it is a plain `<a>`, never NuxtLink (the twice-shipped `/status` trap), pinned by test.
- **`pnpm build-brief`** regenerates the page with live numbers in one command: production totals from `/status`, commit counts and project age from git, the version count from `package.json`, today's date — writing `docs/brief/checker-brief.{html,docx}` (the emailable twins; docx verified free of Word field codes), `apps/web/public/trust.html` (the served copy, **byte-identical** to the brief by construction and pinned so), and `~/Downloads` copies. Run before every release commit, so the page can never silently go stale.
- **The adversarial trap corpus more than doubled: 18 → 39 documents, all 39 truths held.** Batch two covers the rest of what a non-accessible document plausibly does: skipped heading levels, generic-only and mixed heading conventions, empty headings, a filename-shaped title, a title the viewer is told not to display, header cells with no direction (the v1.108 dispute, as a permanent fixture), fake typed bullets, nested and ragged tables, bare-URL and "click here" and untagged links, ID-less footnotes, unnamed layers, a circular RoleMap (no hang), a standard type remapped, JavaScript actions, missing tab order — plus two good twins that must NOT be flagged (`/ActualText` descriptions; proper `/Artifact` decoration). Every one passed on the first run.

### Notes

- Tests: API 1,592 · web 1,274 · CLI 49 (**2,915**), 5 new — the trust page's static-file/plain-anchor rules and the byte-identity guarantee.
- Generated outputs joined `.prettierignore`: formatting a byte-identical twin would break the identity and be overwritten on the next regeneration.



## [1.117.0] - 2026-08-28

### Fixed

- **Whitespace-only alternative text no longer counts as alternative text.** `/Alt (   )` — three spaces — passed the figure census's emptiness check and was counted as a real description; a screen reader reading it announces nothing. The formula branch has trimmed before testing since v1.92.0; the figure branch predated it and never caught up. Both now share the doctrine: hollow alt is missing alt, for `/Alt` and the `/ActualText` fallback alike. Swept against every real control document: **none carries hollow alt, so no existing score moves** — this closes a door, it does not re-grade anything.

### Added

- **An adversarial synthetic corpus: 18 hand-built PDFs, each constructed around one designed truth, all 18 held.** The real-document corpus proves the checker agrees with itself; it cannot prove the checker is *right*, because nobody knows a real 246-page report's ground truth to the last tag. These are the opposite trade — tiny, synthetic, truth designed in: a document that lies about being scanned (0/F held), hollow alt (the one that caught the bug above), gibberish `/Lang`, a structure-tree **cycle** (no hang, no double-count), sixty levels of nesting, paragraphs wearing `<H1>` tags (caught), a headerless table, an empty `<Table>` shell (no crash), the Colton-shape **detached decoy subtree** (ignored, as v1.111.0 promises), text painted outside any tag (flagged), hostile `<script>`/mustache strings in headings and alt (inert), the lazy-author bold-text-instead-of-headings document (flagged), **InDesign RoleMap soup** with a misspelled `/Lbody` (named as a spelling slip, headings recognized through the map), the **Canva empty-pairs page** (headings NOT reported empty — the v1.110.0 guard's first end-to-end fixture), an **unlabeled form** (flagged) beside its **properly labeled twin** (clean, and reading order reported-not-scored per v1.107.0), and a **rasterized letterhead line** (the v1.105.0 lettering warning fires). Run with `pnpm synthetic-controls`; the PDFs regenerate deterministically into `controls/` with a `synthetic-` prefix so each can also be uploaded to audit.icjia.app by hand.
- `scripts/tsconfig.json` + `pnpm verify-controls`: the `#config` alias never resolved for scripts, which had silently broken `verify-controls.ts` since the analyzer extraction. Both harnesses now run from the repo root.

### Notes

- **Building the suite validated the checker's judgment more than its code.** Three of the four initial failures were the *samples* being wrong, and the checker's definitions won the argument each time: a TAGGED image-only document is deliberately not "scanned" (its text may legitimately live in `/Alt` — blanket-zeroing would punish a properly described poster); a 12-paragraph one-pager is deliberately excused from the heading requirement (the substantive gate asks for 4+ pages or 20+ paragraphs); and the third exposed a pdf.js extraction quirk — a single unbroken `Tj` run wider than the page loses text (~112 chars at 11pt) — which no real exporter ever produces, so the sample now paints line by line as real tools do.
- Full corpus after the change: **54 documents (36 real + 18 synthetic), zero invariant failures, zero real-document score changes.**
- Tests: API 1,592 · web 1,269 · CLI 49 (**2,910**), 3 new.



## [1.116.0] - 2026-08-28

### Fixed

- **The attribution guard now covers everything that reads the marked-content map, not only headings.** v1.110.0 established that some pages defeat pdf.js's text-to-tag attribution entirely, and taught the heading census to treat those pages as unreadable rather than as evidence. Two censuses were left on the raw data: **figure text** (a mis-attributed page could call a plain photo a "figure containing text", with a garbled preview driving retag-don't-describe advice) and **tagged-link text** (a link could be handed a fragment of somebody else's sentence, and a non-empty fragment suppresses the geometry fallback that served links before the census existed). Both now honor the same per-page verdict, computed once: on an unreliable page the figure census stays silent, and link text falls back to geometry — with the annotation's tagged status and any author-given `/Alt` preserved, since both come from the structure tree rather than the attribution map.
- **A document cannot flip its own finding's icon by containing the right word.** The neutral-icon classifier keyword-matched whole finding lines, and findings quote document text verbatim — so a heading containing "advisory" turned its own failure line into a neutral bullet (display only, the author's own report only; flagged in today's security review as below the exploitability bar and fixed anyway). The classifier now strips balanced quoted spans before matching, so it judges the report's wording and never the document's; and heading samples replace embedded double quotes at the source, so the quoting stays balanced.

### Changed

- **The Matterhorn "Issues found" chip is red.** Green good, red bad — against a page of emerald "no issues" chips, amber did not read as the bad one. The `veraPDF` source tag stays amber: it labels provenance, not a verdict.

### Notes

- **Full control-corpus verification ran with this release: 36 documents, zero invariant failures.** Every PDF, Word, PowerPoint and Excel control was pushed through the real pipeline with per-document assertions — grade always equals the grade its score implies, every category weight matches its format's authored table (PDF, DOCX, PPTX and XLSX each carry their own, each summing to exactly 1.0), severity caps are never exceeded, and the legacy `.xls` is refused as designed. The corpus was swept before and after this release's changes: **no control document's score, grade, or category moved.**
- Today's security review of v1.105.0→v1.115.0 (13 commits, 59 files) found no new vulnerabilities; the two items it surfaced below the reporting bar are both closed by this release.
- Tests: API 1,589 · web 1,269 · CLI 49 (**2,907**), 10 new.



## [1.115.0] - 2026-08-28

### Changed

- **The Matterhorn checklist is one column, with its checkpoint numbers at display size.** The two previous passes fixed which findings belong to which checkpoint, but left a mixed rhythm: one column where a checkpoint had findings, two where it did not, and — where a lone checkpoint sat in a row of its own — a zebra band that stopped halfway across the panel. Every checkpoint is now its own row, top to bottom, so a band always spans the full width and there is no pairing left to reason about. The row index simply is the visual row; the placement computation that mirrored CSS auto-placement is gone with it.
- **Each checkpoint number is now a step marker** — 24px, monospaced, tabular figures so the column of numerals lines up, and quiet in colour so it marks the step without competing with the checkpoint's name. This is a numbered standard, and the numeral is how a reader crossreferences a finding against PAC or the Matterhorn document itself.

### Notes

- Layout only, for the third time: same checkpoints, statuses, evidence, and the honesty contract (no aggregate count, no bare "Pass").
- The panel is taller than before. That is the trade: 31 rows read top to bottom rather than tiled, which is what makes each step visible on a document with many findings.
- Tests: API 1,583 · web 1,265 · CLI 49 (**2,897**), 1 new — one checkpoint per row (the list is never a two-column grid), numerals at display size, and bands alternating on the row index.



## [1.114.0] - 2026-08-28

### Changed

- **The Matterhorn checklist is zebra striped, so each row reads as one thing.** The full-width change in v1.113.0 fixed which findings belong to which checkpoint; this makes the boundary between checkpoints visible without the reader having to trace it. The catch is that a row here is a **visual** row, not a list item: a checkpoint with findings takes a whole row alone, while two clean ones share one — so `nth-child` striping would band one half of a pair and leave the other bare, which reads as a rendering fault rather than a stripe. The band therefore follows the row the grid actually places each checkpoint in, and both halves of a shared row always match.
- Grid gaps became cell padding, so the bands meet edge to edge, with a matching negative margin on the list so a band bleeds to the card's inner edge instead of eating each cell's width — without it the longer checkpoint names ("Stretchable Characters") wrapped their status chip onto a second line.
- The band is `--surface-raised`, the token the rest of the report uses for a lifted surface — #16191f on #111111 in dark, #eef2f7 on #ffffff in light. `--surface-card-alt` was tried first and is three levels of grey: correct in principle, invisible in practice, which fails the one job the stripe has.

### Notes

- Layout only, again: same checkpoints, statuses, evidence, and the honesty contract (no aggregate count, no bare "Pass") untouched.
- Checked by eye at both token choices before settling — the faint one was rejected on the rendered page, not in review.
- Tests: API 1,583 · web 1,264 · CLI 49 (**2,896**), 1 new: bands alternate by visual row, both halves of a pair agree, and a checkpoint with findings never shares its row.



## [1.113.0] - 2026-08-28

### Changed

- **The Matterhorn checklist is readable on a document with many findings.** Reported from a real report: _"for files with lots of errors, it can be difficult to see what goes with what."_ The 31 checkpoints tiled two-up, and a grid row is as tall as its tallest cell — so checkpoint 01 with two long veraPDF clauses sat beside an empty 02, and 06 with three clauses sat beside a one-line 05, leaving a column of dead space and the reader to work out which heading a block of findings belonged to. **A checkpoint that has findings now takes the full width**, so its evidence can only sit under its own heading; the one-line clean checkpoints keep tiling two-up, which is what they are good for.
- **Findings are tied to their checkpoint and share one left edge.** The evidence list gained a rail — a left border running down the block — and each line is a two-column grid with a fixed-width tag column, so the `veraPDF` markers stack in their own column and every description starts at the same x, including the plain-language findings that carry no marker. A wrapped clause now hangs under its own text instead of running back to the margin, which is what made a list of five long ISO clauses hard to read.

### Notes

- No change to what the panel says: same checkpoints, same statuses, same evidence, same honesty contract (no aggregate count, no bare "Pass"). This is layout only.
- Verified by eye, not only by test: rendered against a 246-page report carrying the exact veraPDF clauses from the report that prompted this, and screenshotted at full-panel and single-checkpoint zoom.
- Tests: API 1,583 · web 1,263 · CLI 49 (**2,895**), 2 new — one pinning that a checkpoint with findings spans the full width while a clean one does not, one pinning the rail.



## [1.112.0] - 2026-08-28

### Added

- **Byte counters on `/status` now carry a human-readable twin.** The JSON published `free_bytes: 58131922944`, `total_bytes: 82086711296` and `size_bytes: 89382608` and left the reader to do arithmetic the HTML page had already done for years. The payload now pairs each with the formatted figure — `free_human: "54.1 GB"`, `total_human: "76.4 GB"`, `size_human: "85.2 MB"` — the same way `finished_at` has always been paired with `finished_at_chicago`. Raw counters are unchanged and stay authoritative.

### Changed

- **One byte formatter, in `@file-audit/shared`, used by both surfaces.** The HTML page had carried its own copy; the payload would have needed a second. Two implementations of one format is how a page ends up reading "54.1 GB" beside a payload reading "54.2 GB", so the copy is gone and the page's test now asserts against the shared helper rather than a literal — reintroducing a local formatter fails the moment its output differs.
- **An unreadable size renders as "unknown" rather than "0 B".** The old display formatter coerced anything unusable to zero, so a size that could not be read looked like an empty disk. `null` in, `null` out, and the page prints "unknown".

### Notes

- `statusPrivacy.test.ts` pins the exact key set of `payload.disk`, so the two new keys are an explicit, reviewed addition rather than a silent one: both are the same numbers already published, formatted, and disclose nothing further about the machine.
- Tests: API 1,583 · web 1,261 · CLI 49 (**2,893**), 9 new.



## [1.111.0] - 2026-08-28

### Fixed

- **Figures that are not in the document were being counted against it — a report graded C is in fact an A.** The remediator was told two images lacked alternative text and replied that "the two figures aren't in the text". That was correct, and reading the file settles it: `coltons-task-force-2025-A0.pdf` has **four** `<Figure>` elements in its live tag tree and **all four carry `/Alt`**. The two the report complained about live in a **detached `<Part>`** — an object with no `/P` that nothing references, holding a leftover paragraph, two headings, and the two figures — the tag structure of a title page that had been rebuilt. That subtree hangs off nothing, appears in no ParentTree, and has no `/Pg`: it is on no page and no screen reader can reach it. The document scores **100/A, up from 79/C**.
- **Root cause: reachability was inferred instead of traced.** Orphan pruning (added for InDesign leftovers) asked of each element alone, _"does it carry a `/P`, or does some `/K` name it?"_ Both are true of an element inside a subtree that is itself detached — the figures point at their orphaned parent, and the parent names them. Reachability is a property of the path to the root, so it is now computed **from** the root: `collectLiveStructRefs` walks `/K` transitively (iterative, visited-guarded, bounded) and membership in that set is the test. The old check remains as a fallback for the case the walk yields nothing at all, so a parse quirk can never prune an entire document.
- The file was made in **Canva**, and the leftover is the shape editors leave when a page is rebuilt: the new tags are written and the old subtree stays behind. Nothing about the submitted document needed fixing.

### Notes

- **Swept all 29 control documents: not one score or grade moved.** The fix only stops counting structure that is genuinely detached, and no control carries any — the change is visible solely on documents with leftovers like this one.
- The gate covers figures, tables, lists, formulas and notes. Headings were already safe by a different route (they are re-collected by a live tree walk), which is why this document's two phantom `<H2>` tags never reached its heading count.
- Verified against the PDF's own object graph before any code changed: 10 objects carry `/S /Figure`, 4 are in the live tree, 4 more are unreferenced with no `/P` (already pruned correctly), and exactly 2 sat in the detached subtree — the two the report named.
- Tests: API 1,576 · web 1,259 · CLI 49 (**2,884**), 2 new.



## [1.110.0] - 2026-08-28

### Changed

- **Heading structure is now scored on what the headings SAY, not only on their levels — some documents will score lower.** A 246-page annual report scored 60/Moderate for "the hierarchy has gaps", a deduction earned by six level skips. Reading its page content streams told a much worse story: of 96 heading tags, 19 carried no text at all, 14 held an entire paragraph, and 29 were cut mid-word — _"Population d"_, _"property crime a"_, _"la"_, _"the rate of formal p"_. Only about a third were headings in any useful sense. **The report was already printing those fragments in its outline and scoring none of them**, so an author would have fixed six skips and left the outline unusable for the screen-reader users who navigate a long report by heading. That file now scores 40/Moderate for headings (53/F overall, from 56/F).

### Fixed

- **A finding that sent authors looking for content that was already in the file.** The same report was told _"13 list(s) have items missing `<LBody>` elements"_ and advised to add them. Nothing was missing: it contains **43 list bodies spelled `/Lbody`** — one lowercase letter off the standard `/LBody` — with no RoleMap entry to say what they are. Both halves were true and separately reported (the missing bodies in one category, an unmapped custom tag in an advisory far below), and nothing joined them. The report now says the bodies are almost certainly present under the wrong name and gives the actual repair: one RoleMap line. Any tag a capital letter away from a standard type is now named that way, not only `LBody`.
- **A page whose text cannot be attributed to its tags is no longer counted against the document.** Building the check above turned up a real extraction limit: on some pages pdf.js emits every marked-content boundary as an immediately-closed empty pair and delivers the text separately, so nothing can be matched to a tag. `controls/DVFR_Biennial_Report_2024` page 2 does exactly that — 168 text items, 17 marked-content ids, text for **one** of them — which made five perfectly ordinary `<H1>` tags look empty. The first cut of this feature dropped that conformance-clean document from **100/A to 79/C** on the strength of it. Such pages are now excluded from the census rather than held against the file: _"we could not attribute this page"_ and _"these headings are empty"_ are different statements, and only one of them is ours to make.

### Notes

- **Scope, measured rather than asserted**: swept all 27 control documents — **26 come out with the identical score and grade**, and the only one that moved is the report this began with (56/F → 53/F). Two further "accessible" example fixtures added during the session also score 100 on headings, untouched.
- The check is deliberately reluctant, because any sub-100 category becomes a severity and a severity caps the whole grade. It needs at least six headings to judge, at least three of them bad, and a fifth of the outline affected before it deducts anything; it ignores pages it could not read; and "fragment" is written to leave ordinary English alone — _"What we do"_ ends in a two-letter word, _"iPhone adoption"_ starts lowercase, and neither is a fragment.
- Everything reported here was verified against the PDF's own structures first — the tag tree, the RoleMap, and the page content streams — rather than by re-running the tool and trusting it.
- Tests: API 1,574 · web 1,259 · CLI 49 (**2,882**), 17 new.



## [1.109.1] - 2026-08-28

### Fixed

- **The proxy in front of the app was still enforcing the old one-minute limit.** v1.109.0 raised the audit's own budget to two minutes, but nginx's `location /api/` block carried `proxy_read_timeout 60s`. Verifying the release on production, the same 246-page report came back as an nginx HTML `504 Gateway Time-out` at 61.9s — one the application never saw, never logged, and left no failed-audit row for, because the proxy hung up on a request the server was still legitimately working on. With `proxy_read_timeout 180s` the same file returns **HTTP 200 in 59.8s**, complete with both veraPDF verdicts. It was finishing within a second of the old ceiling, which is precisely why it kept failing.
- The browser's audit page was never affected — it creates a job and polls, so every request is short. The exposed callers were the **synchronous** ones: `/api/analyze` (the fallback path) and `/api/audit-url`, **which the fleet scanner uses** on documents of exactly this size.

### Added

- `DEPLOY.NGINX_PROXY_READ_TIMEOUT_S` (180) and `DEPLOY.PROXY_TIMEOUT_HEADROOM_S` (30), recording a contract this repository cannot enforce — nginx is configured through Forge. `deployLimits.test.ts` now fails the build if the audit's own budget outgrows the documented proxy patience, the same guard the 2026-08-13 `client_max_body_size` incident left behind. One of the new tests exists specifically because v1.109.0 changed the arithmetic: qpdf and pdfjs no longer overlap, so their budgets **add** (30s + 120s = 150s) rather than max — restoring the `Promise.all` would silently make this ceiling over-generous, and now fails loudly instead.

### Notes

- No runtime behaviour changed in this release: it is one configuration contract, its guard tests, and the documentation of both. The fix itself was a one-line nginx change made on the server.
- Tests: API 1,557 · web 1,259 · CLI 49 (**2,865**), 5 new.



## [1.109.0] - 2026-08-28

### Fixed

- **A 246-page annual report was told it was "too complex to analyze within the time limit". It was not — the audit was competing with itself for the server.** Measured on the production droplet: qpdf parses that document in **1.7s**, pdfjs in **14.2s**. What timed out was qpdf's 30-second clock, and qpdf was not doing 30 seconds of work. The two passes ran under one `Promise.all`, but pdfjs runs **in-process**, so Node only drained qpdf's 3.1 MB of JSON off its stdout pipe between pdfjs page chunks — qpdf sat blocked on a full pipe while its own timeout ran. Add the two veraPDF JVMs (**785 MB RSS and 191% CPU each**, on a 2-vCPU / 3.9 GB box already in swap) and pdfjs stretched to 41s, dragging qpdf past 30s. Reproduced end to end: qpdf alone 1.7s → beside pdfjs 15.7s → with both JVMs **killed at 30s**.
- **qpdf now runs to completion before pdfjs starts**, so its timeout measures its own work. The overlap was never real on long documents (15.7s concurrent vs 1.7 + 14.2 sequential), and under full contention the qpdf phase now measures **2.7s against a 30s limit**.
- **The two veraPDF passes run one after the other** (`VERAPDF_MAX_CONCURRENT: 2 → 1`), halving peak memory from ~1.5 GB to 785 MB. Each pass gets the cores to itself instead of both being starved into losing their verdicts.
- **`/status` stops reporting a healthy engine as down.** A failed probe was cached for the same 10 minutes as a passing one, so a 40-second saturation left "veraPDF down (timed out)" on the page long after veraPDF was answering `--version` in 2.4s — which is what visitors were seeing as a degraded badge that would not clear. Failures that can clear on their own now re-probe after 60s (`STATUS.ENGINE_PROBE_FAILURE_TTL_MS`); a `not_configured` / `not_executable` engine keeps the long TTL, because that state needs a deploy and re-probing it every minute would spend a JVM start per minute.

### Changed

- **The timeout message no longer diagnoses the document.** It was reached from a catch-all on `err.killed` — any killed subprocess, whatever the cause — and it told authors their file was too complex. It now reads *"This audit could not be finished in time."*, says the cause is usually timing rather than a fault in the document, asks for a retry first, and offers splitting the document **last**. One constant (`AUDIT_TIMEOUT_MESSAGE`) shared by all six surfaces that can produce it.
- **PDFs now get up to two minutes** (`PDFJS_TIMEOUT_MS` 60s → 120s), with veraPDF's per-pass budget 30s → 45s and its queue budget 60s → 90s — one PDF/UA pass over the 246-page report measured 25.3s on an idle server, so 30s was losing the verdict on exactly the documents where conformance matters most. The waiting screen and drop zone now say "up to two minutes", and a test reads that ceiling from the config so the promise cannot outlive the budget again.

### Notes

- The document now audits in 1.95s locally: 246 pages, **56/100, grade F**. It does have real accessibility problems — it simply could not be graded before.
- Technical Details described a pipeline that no longer exists; five passages and the `two-tool` diagram (which had a node reading "Run in parallel") were corrected.
- The fleet inventory route's per-entry error mapping was **duplicated inside its own test and had drifted** — the copy asserted that an unmatched error echoes `err.message`, which the route has never done (an earlier security finding forbids it). The mapping is now exported and the test runs the real thing.
- Only 17 timeout failures exist in the whole audit log, three of them this document today, so no archive of silently mis-flagged reports needs re-running.
- Tests: API 1,552 · web 1,259 · CLI 49 (**2,860**), 17 new.



## [1.108.0] - 2026-08-27

### Changed

- **Table headers are now told which way they point.** A header cell can be tagged correctly and still not say whether it labels the column beneath it or the row beside it — that is what `/Scope` carries. The old fix text said _set Scope to "Column" or "Row"_ and left the reader to work out which; it now states the rule by position: cells along the **top** are Column, cells down the **left** are Row, and the empty corner cell needs nothing. It also gives the Word shortcut most authors should use instead — tick Header Row (and First Column) and Word writes the scopes on export.
- **The Visual view needed its own version of this.** Its table step read _"Make tables real tables with a marked header row"_ — useless advice for a document whose header row is already marked. It now leads with "Say which way your table headers point", and the applicable instruction is pushed ahead of the generic per-document Acrobat block, which opens with "how to add header cells" this document already has.
- **The PDF/UA versus WCAG split is explained rather than left to confuse people.** Authors keep being told by one expert that a file is fully compliant and by this report that something is missing, and **both can be right — they are reading different rulebooks.** PDF/UA treats a header with no direction as a defect outright; WCAG only asks that the header-to-data relationship be determinable somehow and never names Scope as the only way. The copy says so, and closes on the practical point: setting Scope satisfies both, so the argument does not need resolving.

### Notes

- Prompted by a DoIT Accessibility example — a clean two-way table (labels across the top *and* down the left) with all seven header cells tagged and not one carrying a Scope, whose author believed the file was fully compliant. Verified against the file directly: not one of its 16 cells carries an `/A` attribute dictionary, so no Scope, no `/Headers`, no IDs.
- **No scoring change** — the finding was already correct, so this release adds explanation rather than leniency. That document still scores 89/B with table markup at 85/Minor, and the 185-test calibration passes unchanged. Reported as a PDF/UA readiness gap, never as a confirmed WCAG failure: the tool's conformance verdict for that file remains "no automated failures", which is what the new copy now says out loud.
- Tests: API 1,536 · web 1,258 · CLI 49 (**2,843**), 5 new.


## [1.107.0] - 2026-08-27

### Fixed

- **Reading order is no longer scored on forms — some form documents will see their grade rise.** The metric compares the tag sequence against the *draw* sequence, which is meaningful for flowing prose and structurally meaningless in a form: field captions and widgets are painted in a later pass, so a **correctly** tagged form — one whose tags sit in logical reading position rather than paint position — scored worst. A DoIT Accessibility XFA example took a 35-point deduction (65/D) whose entire cause was four `/Caption` elements reading _"Order Date:", "City:", "State:", "ZIP:"_, tagged exactly where a reader meets them and painted last. **The document's author disputed the grade and was right**; that file now scores 100/A. Where the measurement cannot support a verdict it is reported and not scored, with a check a person can actually run: tab through the form, then read it with a screen reader.
- The card had also been contradicting itself, printing _"divergence is not automatically wrong"_ directly above the deduction for that divergence. Prose and arithmetic now agree.
- **Neutral findings no longer wear a failure mark.** The report card picked one icon from the *category* score and stamped it on every line, so a card scoring 65 put a red ✗ beside plain measurements ("Structure tree depth: 7 level(s)"), the methodology paragraph, and its own caveat. Findings are now classified per line.
- **The lettering note no longer scolds an author who did the right thing.** It fired its full correction on a banner that already carried alt text, under a category scoring 100/A. It now credits the description, keeps the point that a description does not make words searchable or resizable, and marks itself advisory.

### Notes

- **Scope of the scoring change, verified rather than asserted**: the 185-test calibration passes unchanged and a re-sweep of all 27 control PDFs shows every non-form document keeping its exact score — only the form moved. A test pins that a *perfectly* ordered form is also unscored, so this is "the metric does not apply here", not "forms get a pass".
- Tests: API 1,536 · web 1,253 · CLI 49 (**2,838**), 11 new. The load-bearing one is negative: a real fault must never be softened into a neutral bullet.

## [1.106.0] - 2026-08-27

### Added

- **The Visual view now carries the lettering-as-artwork warning too.** Most authors never open the Detailed view, so the action plan gains its own step that answers the question the report otherwise provokes — *"what images? I never added one"* — before it asks for anything.

### Fixed

- **v1.105.0 described the wrong cause, and this corrects it.** That release asserted one mechanism: Word flattens effect-carrying text into a picture, so remove the effect and re-export. Re-examining the reference agenda's content stream showed its letterhead words were **vector outlines** — 194 bezier curves and zero text operators — that is, lettering inside placed artwork, which no export setting recovers. An author following the old advice would have hunted through Word for an effect that was never there. The finding is renamed **"Some Lettering May Not Be Real Text"** and now names both causes with their different remedies: lettering baked into a logo or letterhead (not recoverable — put the same wording in real text on the page and mark the graphic decorative) versus typed text carrying an effect (genuinely repairable at the source).
- **The Visual step's Acrobat route was opening with the wrong instruction.** A report's own per-document Acrobat block outranks the dictionary copy, and here that block leads with *"Add alternate text — Acrobat detects all figures and walks through them"* — precisely the move the step exists to prevent. A variant lead-in (`acrobatLead`) now sits ahead of it, keeping the block's still-valid advice for real photos underneath. Caught by rendering the real document rather than by a unit test.

### Notes

- **A correction to v1.105.0's own claim**: it said every hand-checked flag was a true positive. Inspecting the two remaining flagged control files found **three true positives and one false positive** — a fact sheet's section title and a form's header really are lettering-as-artwork, while a chart's solid callout-box background is not (its text extracts fine). The finding was already worded as something to check rather than a failure it declares; that wording is now doing real work.
- **The v1.105.0 announcement banner was corrected in place** rather than re-shown, because that release was tagged but never deployed — no visitor ever read the original wording. This entry is the on-the-record disclosure, following the v1.73.0 precedent.
- Known limits, stated rather than buried: the width-grouping rule that drops sliced graphics will also suppress genuine lettering if three or more lines share a width, the 4:1 aspect floor misses short single words, and the check only ever finds these documents when images accompany the outlines — a purely vector logo is invisible to it. It remains a proxy signal, and it still never moves the score.
- Tests: API 1,529 · web 1,249 · CLI 49 (**2,827**). No API, scoring, storage, or retention change.

## [1.105.0] - 2026-08-27

### Added

- **A new finding: "Possible Text Turned Into Pictures."** Word's PDF export rasterizes text carrying an effect it cannot express in PDF — a shadow, outline, glow, reflection, or a gradient or partly transparent fill — and it does so **one image per line**. A real board agenda found it: the letterhead read "ILLINOIS / CRIMINAL JUSTICE / INFORMATION AUTHORITY" and all three lines were pixels. The string "ILLINOIS" appeared nowhere in the PDF's text layer, so the agency's own name could not be read aloud by a screen reader, searched for, or reflowed on zoom — while the report said only "3 images missing alt text" and sent the author to Acrobat to describe their own letterhead.
- **The finding says the opposite of what the old advice implied.** A description stands in for the words instead of restoring them, so it explains that the fix belongs in Word rather than Acrobat, names the effects that cause it, and gives a ten-second check anyone can run: try to select the words — if they will not highlight, they are a picture. Written for a non-technical reader, with no jargon: no "rasterized", no "artifact".
- **This is the class of defect no source-side checker can catch.** In the `.docx` it is still text, so Word's own Accessibility Checker reports nothing and nothing looks wrong on screen. It becomes an image only at export, which makes the PDF the first place it can be found.

### Notes

- **Evidence, not a verdict.** The detector recognises the shape of a line of type — wider than 4:1, 8 to 120 pixels tall, at least 40 wide — so the finding asks the reader to confirm, never asserts a WCAG failure, and **never moves the score**. The 185-test scoring calibration passes unchanged: every control document keeps its exact score and grade.
- Measured, not guessed. Dimensions come from qpdf's object graph, not pdf.js, because pdf.js resolves image objects lazily while *rendering* — an operator-list walk read 0 on a file with three such images. Every threshold excludes something real, and a width-grouping rule drops pictures sliced into identical horizontal bands after a control file's state seal came out as six 392-pixel strips that all matched the shape test (that file went from 7 flags to 1). Across the 27 control PDFs it fires on four; the ones opened by hand are true positives — one of them had a section title stored as a picture.
- Tests: API 1,529 · web 1,240 · CLI 49 (**2,818**), 13 new, each threshold pinned to the real file that would otherwise be misread. No API, storage, or retention change.

## [1.104.0] - 2026-08-27

### Removed

- **The acknowledgment notice is withdrawn** (user request), pending a rethink of how it should look and work. Everything added for it in v1.102.0 and v1.103.0 is gone: the dialog itself, the page freeze, the drop-zone and remediation gates, the shared state, the stored `localStorage` timestamp, and the `AUTOMATION_ACK_HOURS` setting. Uploading, checking, and remediating all behave exactly as they did in v1.101.0 — no notice, no acknowledgment, nothing to click first.
- **This never reached production.** v1.102.0 and v1.103.0 were tagged but never deployed, so no visitor ever saw the notice and nobody's browser ever stored an acknowledgment. There is no migration and nothing to clean up.

### Notes

- **The disclosure itself stays put.** What was removed is the *gate*, not the message: every report still carries the automation-limit band at every grade — the 30–40% machine-checkable split, the sourced figures with their links, and the line that a good score does not mean the document is accessible. The landing-page announcement now describes that band rather than the withdrawn notice.
- Tests: API 1,516 · web 1,240 · CLI 49 (**2,805**) — 26 fewer, all of them the withdrawn notice's own. No API, scoring, storage, or retention change.

## [1.103.0] - 2026-08-26

### Changed

- **The acknowledgment now freezes the page until it is answered** (user request). The page does not scroll and a dimmed backdrop shows why. This **reverses v1.102.0's "deliberately not a modal"**, and the reversal is the accessible choice rather than a concession to it: a scroll lock *without* dialog semantics is the genuinely broken option, because keyboard users would still tab into content they can no longer scroll to and screen-reader users would get no signal that the page behind is inert. So freezing brings the rest with it — `role="dialog"`, `aria-modal="true"`, labelled and described, focus moved onto the button and held there. There is no Escape handler on purpose: the acknowledgment is required, so the button is the only way out, which is why focus starts on it. A dialog released by its own control is not a WCAG 2.1.2 keyboard trap.
- The freeze is lifted on acknowledgment **and on unmount**, so a frozen page can never outlive the gate — and it is never applied at all for someone who already acknowledged.
- **The wording is rewritten for a non-technical reader** (user request), and a test enforces it: "alt text", "reading order", "WCAG", "PDF/UA", and tool acronyms now fail the suite if they creep back into this copy. It says the tool finds *some* accessibility problems and not all of them; that checkers like this one — including the ones built into Adobe Acrobat and Microsoft Word — catch only about 30–40% of the problems in a document; that the rest can only be found by a person opening the file and looking (whether the description of a photo actually describes it, whether the pages read aloud in an order that makes sense, whether a table still makes sense read one cell at a time); and then the sentence the whole gate exists for — **a good score means the document passed the checks a computer can run, not that the document is accessible.**

### Notes

- Presentation and copy only. The gate's enforcement, the one-week window, the fail-closed behaviour, and the privacy posture are all unchanged from v1.102.0 — still a single `localStorage` timestamp, never a cookie, never sent to the server, no identity recorded. No API, scoring, storage, or retention change. Tests: API 1,516 · web 1,266 · CLI 49 (**2,831**).

## [1.102.0] - 2026-08-26

### Added

- **The tool now says what it cannot check — and asks you to confirm you've read it** (user request, for legal compliance). Automated checkers can only test *part* of accessibility: roughly **30–40% of issues** in independent testing. That is true of every checker — this one, Adobe Acrobat's, PAC, Word's — and the remainder is judgment no software can make (does the alt text actually describe the image, does the reading order make sense in a screen reader, do complex tables navigate sensibly, is the writing clear). A site-wide bar states this and requires a click on **"I understand"** before any file can be checked or remediated; the acknowledgment is remembered for a week.
- **The figures are sourced, and the sources are linked in-product**: the [UK government's ten-tool study](https://accessibility.blog.gov.uk/2017/02/24/what-we-found-when-we-tested-tools-on-the-worlds-least-accessible-webpage/) (143 planted barriers — best tool 41%, worst 17%), [Deque's own coverage report](https://www.deque.com/automated-accessibility-coverage-report/) (57% of issue volume — named in place as the most optimistic figure on record, so the vendor's higher number isn't hidden), and [Adobe's checker documentation](https://helpx.adobe.com/acrobat/using/create-verify-pdf-accessibility.html) (reading order and contrast are manual checks) — plus Matterhorn's own 47-of-136 human-judgment split, read live from the protocol data.

### Changed

- **The automation-limit band is now ungated: one form, every grade, every report.** It previously showed in full only above a 79 (A and B) with a one-line reminder elsewhere. Nobody sees a score from this tool without seeing what the tool cannot check. The band draws the split — *Machine-checkable, roughly 30–40%* beside *Human judgment, roughly 60–70%* — names the peer checkers so the limit reads as a property of automated checking rather than a hedge about this tool, and points further questions at the reader's agency accessibility coordinator. The same box now rides the printable plan and the downloaded HTML report at every grade, and the share email quotes the range beside the score it sends.
- This **amends** the v1.58.1 rule against figures near the grade rather than repealing it: a bare figure out of 100 beside a letter grade is still read *as* the grade, so the band may carry only the paired coverage ranges and the attributed study figures. The test enforces that as a whitelist — strip those five figures and nothing percent-like may remain.

### Notes

- **Not a modal, deliberately.** No backdrop, no focus trap, no `aria-modal`; the page stays scrollable and fully readable — the FAQs, Technical Details, and the Matterhorn checklist are all reachable without acknowledging anything. What is gated is starting *work*, not reading the site: a focus trap would add an accessibility defect to an accessibility tool. A blocked attempt pulls focus to the bar and flashes it, so the block always names its own remedy.
- **Privacy unchanged.** The acknowledgment is a single `localStorage` timestamp — never a cookie, never sent to the server, no identity recorded. It evidences that the disclosure was made and required on a device, not who agreed to it; recording that would mean identifying visitors, which this service deliberately does not do. It **fails closed**: absent, junk, future-dated, or unreadable storage all leave the tool gated.
- Verified end-to-end in a browser against the production build, not only in unit tests: with the acknowledgment cleared, a click on the drop zone opened no file picker and a genuine drop event carrying a PDF started no audit. No API, scoring, storage, or retention change. Tests: API 1,516 · web 1,260 · CLI 49 (**2,825**).

## [1.101.0] - 2026-08-26

### Added

- **The Matterhorn checklist now says who it's for** (user request): a scope note at the top of the landing-page checklist — _"Why is this checklist only about PDFs?"_ — explaining that the Matterhorn Protocol is PDF/UA's test model and applies to exactly one format by construction (its checkpoints test machinery that only exists inside a PDF — the tag tree, artifact marking, bookmarks, font embedding), while Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) files are **still fully checked here** under their own per-format audits (linked to the technical-details page). Includes a new-tab link to the Matterhorn Protocol specification at the PDF Association.
- Both halves of the claim are test-pinned so neither wrong reading — that Office files aren't checked, or that this list applies to them — can sneak back in.

### Notes

- Copy + pins only — no API, scoring, or storage change. Tests: API 1,516 · web 1,234 · CLI 49 (**2,799**).

## [1.100.0] - 2026-08-26

### Added

- **Real per-pass progress — the job-model audit** (user request, closing the day). New additive endpoints: `POST /api/analyze-job` answers `202 {jobId, token}` immediately, then runs the **identical** pipeline as the synchronous endpoint (extracted verbatim into `services/analyzeCore.ts` so the two can never drift — same audit_log row, same error mapping, proven by the 54 existing route tests passing unchanged against the thinned handler); `GET /api/analyze-job/:id?t=…` reports **real observed step states** — the engine analysis and the two veraPDF passes each flip pending → running → done as the pipeline actually reports them (per-pass hooks in `runVeraPdfChecksOnBuffer`), and delivers the result — or the exact error body the synchronous endpoint would send — **exactly once**, deleting the job on delivery.
- **The overlay's steps mode**: real rows (pending ○ · running ● with that pass's own seconds · done ✓; skipped rows — non-PDF, WCAG pass disabled — never render), replacing the v1.99.0 rotating queue the moment observed states exist. **Never a percentage** — the JVM passes expose none, and a percent would be invented (pin-tested).
- **Privacy posture unchanged, stated not assumed**: jobs live in an in-memory Map only — no disk, no database, no new columns; no owner identity (the remediation precedent: an unguessable token returned once, stored only as its SHA-256, compared timing-safe; wrong id and wrong token are indistinguishable 404s); the finished result waits in process memory until collected or a 10-minute TTL, and the uploaded buffer's lifetime is unchanged. Capacity-capped (100 jobs) with a 5-minute hard-timeout backstop. Data-retention policy → **v1.17** (§ 2, § 14).
- **Deploy-skew-proof**: the page falls back automatically to the synchronous endpoint (and the v1.99.0 rotating queue) when the job endpoints don't exist — uploads can never break on the progress feature. The synchronous `POST /api/analyze` is untouched for the CLI, the fleet, and the batch path.

### Notes

- Tests: API 1,516 · web 1,231 · CLI 49 (**2,796**). Analyzer untouched — scoring identical by construction.

## [1.99.1] - 2026-08-26

### Changed

- The overlay's two veraPDF lines are now enumerated — "Running veraPDF (pass 1 of 2, both run together): PDF/UA conformance…" / "(pass 2 of 2, both run together): WCAG 2.2 machine checks…" (user question: "should it say pass 2 of 2?"). The concurrency qualifier is deliberate: a bare "pass 2 of 2" would claim sequential progress the client cannot know — the passes run together and the server reports nothing until both are done. Copy + pin only. Tests unchanged, **2,783**.

## [1.99.0] - 2026-08-26

### Added

- **The audit no longer looks stuck** (user request, prompted by a real case: a design-heavy InDesign PDF measured ~26 s in production while the overlay showed one frozen line — which even said "Extracting PDF structure…" for Word files). The processing overlay now shows a **rotating queue of the real checks** ("Reading the PDF's internal structure (qpdf)…", "Running veraPDF: WCAG 2.2 machine checks…", per-format lists), a **live elapsed counter**, and **escalating truthful reassurance** at 15 s (large PDFs can take 30–60 seconds; the veraPDF passes are the slow part) and 60 s (every step is hard-timeout-bounded — it finishes or fails cleanly, never hangs).
  - **Honesty shape:** the server reports nothing until it's done, so no precise "now on step N" claim is possible — the queue *cycles* through the real check suite under a line stating they run together, and never fakes completion of a step. URL audits keep their genuinely-known milestones ("Fetching …").
  - **Screen readers get a humane cadence:** the 2.5-second rotation is visual only; a separate live region announces progress every ~15 seconds instead of firehosing.
- **The drop zone sets the expectation up front:** "Analysis isn't instant — most files finish in seconds, but large or design-heavy documents can take up to a minute while the full check suite runs."

### Notes

- All behavior is client-side presentation — no API, scoring, or storage change. Tests: API 1,509 · web 1,225 · CLI 49 (**2,783**).

## [1.98.0] - 2026-08-26

### Changed

- **The two Technical Details surfaces are now one content source** (user decision: identical, and kept in sync for every future change). The `/technical-details` page no longer carries its own separately-authored prose — it renders the same `TechnicalExplainer` component as the audit page's collapsible, wrapped in page chrome only (header, back nav, related-documents grid). Sync is **by construction**, and `technicalDetailsSync.test.ts` pins the construction: the page must render the shared component, must contain no section prose of its own, and its header must state the identity claim — because the failure mode is exactly what v1.95.2 had to fix, a separately-authored page teaching a scoring model retired six weeks earlier.
- **Nothing the standalone page uniquely had was lost** — its three one-of-a-kind pieces moved into the shared component, so both surfaces now carry them: the worked scoring example (current passing-weight model *plus* the severity-cap step, ending at the capped 79 · C), the **WCAG 2.2 Alignment** section (2.2 AA as a strict superset of the legally-required 2.1 AA, with the "legal minimum" precision line), and the open-source **toolchain license table** (veraPDF row already naming the v1.97.0 WCAG profile).
- Tests: web 1,217 → 1,219 (**2,777**).

## [1.97.0] - 2026-08-26

### Added

- **WCAG machine checks — a veraPDF second opinion on every PDF audit.** The deferred item from the 2026-08-25 Matterhorn audit, built after a server-side probe settled the scoping: the installed veraPDF 1.30.1 has no built-in WCAG flavour and ships no profile files, so the **machine-testable WCAG 2.2 validation profile** (107 rules — the human-judgment WCAG conditions are deliberately absent) is now **vendored in-repo** (`apps/api/resources/verapdf/WCAG-2-2-Machine.xml`, byte-identical to upstream `rel/1.30` @ `bc8e773`, provenance README beside it, verified against the production engine before a line of integration code was written) and runs via `--profile` as a second concurrent JVM pass per PDF audit — the analog of PAC 2024's separate WCAG module. Its rules include **PDF text contrast**, which the score itself deliberately does not compute.
- **A new report panel on all three audit surfaces** (`WcagMachineChecks.vue`; the remediation page deliberately excluded): word statuses only — *No machine-detected failures* (never "Pass", never a conformance claim — the panel says so itself), a flagged rule list behind a toggle (SC-shaped clauses labeled "WCAG 1.4.3", ISO clauses "Clause 7.1"), the v1.91.0 *Did not run* disclosure when the check could not run, and **nothing at all when the field is absent** — stored reports from before this release, and deployments with the `VERAPDF_WCAG_ENABLED=false` kill switch, never render a false "Did not run" (the census-generation discipline).
- **Plumbing with the old invariants kept:** one shared temp copy serves both veraPDF passes (same lifecycle §2 of the data-retention policy already describes — the pass count changed, the file count did not); each JVM takes its own concurrency slot with the **first slot still gating the temp write** (a queued upload never spills to disk — the pre-existing hardening pin caught my first draft breaking this, and the design was corrected rather than the test); under saturation the WCAG pass degrades to "Did not run" before the PDF/UA pass does. `rebuild.sh` probes the vendored profile on every deploy.

### Security

- Reviewed as new attack surface: the second pass runs the same secret-stripped, timeout-bounded, output-capped invocation path as the first; the vendored profile is repo-static; and the panel bounds a **forged shared-report payload** to its top-20 render with visible truncation (attack-replayed with a 5,000-row flood test). A failing WCAG second opinion is pinned by test to change nothing about the score, grade, or categories.

### Notes

- Calibration: byte-identical to v1.95.0 across all 32 controls (the analyzer is untouched — the second opinion is API-side and informational).
- **The law linkage, spelled out** (user request): both the landing-page Matterhorn checklist and the per-report Matterhorn panel now answer the question an Illinois agency reader actually has — *WCAG and IITAA are the law, so what is Matterhorn and why care?* The chain is drawn in plain language (ADA Title II + IITAA → require WCAG 2.1 AA → tested inside PDFs via Matterhorn's 31 checkpoints → shown in your report), with the load-bearing precision line test-pinned on both surfaces: the law requires WCAG, not a PDF/UA badge — the block can never imply otherwise.
- Data-retention policy → **v1.16** (§ 2 lifecycle unchanged and stated so; § 5/§ 12/§ 14 describe the added pass). Tests: API 1,509 · web 1,217 · CLI 49 (**2,775**).

## [1.96.0] - 2026-08-26

### Changed

- **The data-retention policy page, verified and reshaped** (user request — the same full-read treatment the other explanation surfaces got, plus three usability changes; policy version 1.14 → **1.15**, all presentation and wording — no retention period, storage location, or data practice changed):
  - **A "Last updated" date now leads the header**, pinned by test to § 14's newest change-log entry (`dataRetentionVersion.test.ts` — the same discipline that already holds the version constant to § 14).
  - **§ 4's AI exclusion list drops model version numbers** — providers and model families only (OpenAI/GPT family, Anthropic/Claude family, Google/Gemini family, …), with the rationale stated in the policy itself: versions change too quickly for a policy to chase, and the exclusion covers every past, current, and future version. The retired "Bard"/"PaLM" names — the churn problem in miniature — are gone; the page-top banner matches.
  - **§ 7's 13-row retention wall became three color-banded tables** — the document itself (red, held seconds to minutes), the application's own records (emerald, metadata only), and adjacent systems (sky: host nginx log, self-hosted Plausible) — each row led by a scannable retention chip ("Seconds", "≤ 30 min", "365 days", "No auto-purge"), with every fact string carried over verbatim (the `activityExportPolicy`/`tableSemantics`/`backupsExplained` pins all pass unchanged; each table keeps its caption and scoped headers).
  - **§ 10 collapses 148 earlier reviews into one native `<details>` fold** with the most recent review expanded — the changelog's own pattern. Every entry stays in the DOM (`securityAudits.test.ts` still counts all 149 articles); the card markup moved to `Section10AuditEntry.vue` so the two render sites share one template.
  - Verification findings were minor: § 13's glossary now notes the PDF/UA-2 successor standard, and §§ 1–3, 5–9, 11–15 checked out accurate (the § 2/§ 5/§ 12 PDF/UA fixes shipped in v1.95.1).
- Tests: web 1,202 → 1,203 (**2,752**).

## [1.95.2] - 2026-08-26

### Fixed

- **The standalone `/technical-details` page brought back into truth** (the diagram-led manager tour — a separate surface from the audit page's Technical Details expander, which v1.95.1 already fixed). Twelve corrections, two of them material and long-standing:
  - **The worked scoring example still taught the pre-v1.58.3 redistribution model** — dividing by the reduced weight sum when not-applicable categories have counted as *passing* (keeping their weight) since v1.58.3. Its own arithmetic was wrong under the current model (82 vs 85), and it never mentioned the severity cap. The example now shows the passing-weight arithmetic **and** the cap step (the Moderate heading fault caps the 85 at 79 · C), and the surrounding paragraph explains the two "N/A" states — Not applicable counts as passing, Not assessed is excluded — instead of "weight is redistributed."
  - **The OOXML path was described as "no subprocess"** while the diagram directly below it showed the child process — it runs in a short-lived, per-request child Node process (SIGKILLable on timeout). Both prose spots corrected.
  - Office category paragraphs no longer call Form Accessibility "omitted"/"Not applicable" — the card renders as **Not assessed** on all three formats, now with the v1.95.0 census disclosures named (Word floating objects and form controls; Excel form/OLE controls and hidden sheets).
  - Three PDF/UA-1-only labels (audit prose, flowchart, diagram description) and the toolchain table's veraPDF row now carry the PDF/UA-2 clause; the remediation stage correctly keeps `--flavour ua1`.
- Copy only — no code behavior, scoring, or API change. Tests unchanged, **2,751**.

## [1.95.1] - 2026-08-26

### Fixed

- **Accuracy pass across every explanatory surface** (user-requested verification of the front-page teasers, Technical Details, data-retention policy, README, and llms docs against v1.91.0–v1.95.0). Copy only — no code behavior, scoring, or API change.
  - **Front page:** the standards tile now reads **PDF/UA** — PDF/UA-2 (ISO 14289-2) is validated when a document declares it (v1.94.0), so "PDF/UA-1" undersold it; ADA Title II is "in effect since April 2026."
  - **Technical Details — fourteen fixes.** The QPDF/PDF.js extraction tables gained the v1.92–v1.94 census rows (footnotes/formulas, annotation tagging via OBJR, document behaviors; unmapped glyphs, untagged visible text); four category cards now describe the current scoring (the two v1.94 Text Extractability caps, the v1.92 language-shape half credit, the mixed /H+/Hn → 60 rung, the untagged-widget proportional reduction); the Supplementary Analysis table gained the footnote-ID, role-map-validity, and behaviors rows; two audit-pipeline labels became "PDF/UA" (remediation diagrams correctly keep ua1). Plus two pre-existing errors found by the read-through: **the Bookmarks and Reading Order cards had swapped weights** (10%/5% shown; 5%/10% actual — the weight table beside them was right, so the page contradicted itself), and **the Regression Guards section described a three-profile comparison with "all six numbers"** while the code checks two (overall + strict) — leftover prose from the dual-profile system retired in v1.21.0. Also corrected the stated reason PDF contrast is not assessed (rendered-page analysis not implemented — not "inherited colors").
  - **Data retention:** §2, §5, and §12 no longer describe veraPDF as PDF/UA-1-only; §12 now also says the check runs on every PDF audit, not just remediation.
  - **README + llms.txt + llms-full.txt:** the teaser table and the pre-v1.21 note carry the PDF/UA-2 clause; llms-full no longer claims veraPDF runs only in remediation (stale since v1.37.0), and its Forms/Tables/Reading-Order/Title-&-Language category details describe the v1.94/v1.95 censuses.
- Retention facts, endpoints, payload shapes: verified unchanged — nothing needed. The JSON export's `"PDF/UA (ISO 14289-1)"` literal in `llmContext.standards` is left as-is deliberately (documented payload contract).

### Notes

- veraPDF WCAG profile investigation (user-requested): server probe of veraPDF 1.30.1 shows flavours `ua1/ua2/wt1r/wt1a` but no built-in WCAG flavour and no bundled profile XMLs — implementing it means vendoring the version-matched WCAG-2-2 validation profile and a second JVM run per PDF audit via `--profile`. Feasible; deferred as its own release.
- Tests: unchanged, **2,751** (API 1,500 · web 1,202 · CLI 49) — all green, plus root typecheck/lint/format/build.

## [1.95.0] - 2026-08-26

### Added

- **Word theme-color contrast is resolved.** Text and shading that reference the document theme (`themeColor`/`themeTint`/`themeShade`, `themeFill`) now resolve through `word/theme/theme1.xml` — the PowerPoint path's approach, ported — so the format's headline machine check covers the colors most Word text actually uses instead of going silent on them. A failing theme pair asserts a confirmed WCAG 1.4.3, exactly like an explicit pair. Style-inherited and `auto` colors stay honestly unresolved.
- **Excel theme and legacy indexed colors are resolved.** Cell styles using `<color theme="N"/>` (with `tint`, in Excel's light-first index order — the classic dk1/lt1 swap) and `<color indexed="N"/>` (the ECMA-376 66-entry default palette, plus any workbook `<indexedColors>` override) now feed the contrast check alongside literal rgb colors.
- **Word run-language census (WCAG 3.1.2 evidence).** Distinct run-level languages that differ from the document default are collected (BCP 47-validated primary subtags, capped at 8) and named in the conformance gate's 3.1.2 entry and the language card — the PDF gate's evidence-based approach, ported.
- **Word floating-object census (1.3.2 evidence).** Anchored drawings — content whose reading position is set by anchoring, not text flow — are counted and named in the 1.3.2 reason and the reading-order card, replacing the unconditional boilerplate.
- **Word table advisories at Microsoft-checker parity:** merged/split cells (gridSpan + vMerge) and entirely empty table rows are counted and disclosed (never scored). Runs of 3+ consecutive empty paragraphs (spacing-by-blank-lines) get the same advisory treatment with the Layout → Spacing fix named.
- **Forms honesty, both formats.** Word content controls and legacy form fields, and Excel legacy form/OLE controls, are detected and disclosed — the form cards are now evidence-based ("N detected, not automatically assessed") instead of an unconditional "forms are uncommon" claim.
- **Excel disclosure advisories:** hidden sheets are named as excluded on the sheet-names card, and data starting far from A1 (screen readers land there) gets a per-sheet advisory naming the first data cell.

### Security — the adversarial red/blue pass on the new surface

My own red-team sweep hardened three forged-input paths (each attack replayed in tests): forged `w:lang` values (kilobytes of junk) cannot reach report or reason strings — primary subtags are BCP 47-validated before collection; a forged million-entry `indexedColors` override is capped at 256 with past-cap indices honestly unresolved; out-of-range theme indices and junk tints resolve to *unresolved*, never to a defaulted color. An independent high-effort code review then confirmed TEN more findings, all fixed before this tag (each with a replay test):

- **CR-1 (worst):** every `w:sdt` counted as a content control — Word wraps automatic TOCs, cover pages, citations, and bibliographies in `w:sdt`, so one of the most common document shapes got a false "1 content control(s) were detected" forms claim. Only sdts declaring an interactive type (text/comboBox/dropDownList/date/checkbox/picture) count now.
- **CR-9:** `Number("") === 0` — a malformed empty `theme=""` attribute resolved to slot 0 (white in the stock theme) and could fabricate a confirmed white-on-white 1.4.3 from a corrupt attribute. Digits-only validation; malformed → unresolved.
- **CR-4:** Word routinely splits a field's instruction across `instrText` runs, so a split FORMTEXT token was invisible and the card asserted a false "No form controls were detected." The census now matches against the concatenated instruction text.
- **CR-2:** the blank-paragraph census walked every paragraph including table-cell interiors, so an all-empty table row chained into a "spacing run" with the wrong fix advice, double-reporting what the empty-row census already flags. Body-flow paragraphs only now.
- **CR-3:** with no resolvable document language, routine generator-stamped `en-US` runs read as "foreign passages alongside the main language" — self-contradicting the missing-language finding on the same report. The census requires a baseline language.
- **CR-8:** a table row whose only content is an image (logo/signature rows) counted as an "entirely empty spacing row." Cells with drawings are content.
- **CR-7:** the zero branches claimed "No floating objects / no form controls **in this document**" from body-only evidence while a letterhead's floating logo lives in the header — wording now scoped to the document body with headers/footers named as manual-review territory.
- **CR-10:** a present-but-unreadable `indexedColors` override entry silently fell back to the spec default the workbook had overridden — scored against a color the workbook never renders. Present-but-invalid is now unresolved; only indices past the override use the default table.
- **CR-5/CR-6:** two web surfaces still carried the pre-v1.95.0 claims ("inherited theme/style colors could not be resolved"; "form fields are uncommon in Word, PowerPoint, and Excel") — both updated, the forms sentence split per-format since PowerPoint alone keeps the old truth.

### Notes

- **Calibration:** two real-world Excel controls flip Color Contrast from N/A to a scored 100 — their theme/indexed colors, previously unresolvable (nothing to check), now resolve and all pass. No score, grade, category, or verdict moved anywhere else — including through all ten review fixes; all 27 control PDFs byte-identical for the fifth consecutive release.
- Tests: API 1,500 · web 1,202 · CLI 49 (**2,751**).

## [1.94.0] - 2026-08-26

### Added

- **Unmapped-glyph census (Matterhorn 10).** Extracted characters in the Unicode Private Use Areas (or U+FFFD) — pdf.js's signature for glyphs whose fonts carry no usable text mapping — are counted from the text layer. A heavy share (≥5% and ≥100 chars) caps Text Extractability at 50; a smaller count at 85; a handful stays advisory (symbol-font bullets). The page can LOOK perfect while a screen reader gets unpronounceable symbols — font embedding was only a proxy for this.
- **Partial-tagging census (Matterhorn 01-005/006).** Visible, non-artifact text painted outside every MCID-carrying run — text no structure element can reference — measured per page from the same text-layer item stream (annotation appearance streams can never pollute it). Heavy share caps at 50, smaller at 85, tiny stays advisory; affected pages are named. Closes the gap between "content-free tree" and truly tagged.
- **Widget/annotation OBJR census (Matterhorn 28).** Visible form-field widgets no structure element references (no OBJR) reduce Form Accessibility proportionally — the same treatment untagged links get — and assert a confirmed 1.3.1 failure; comments/markup/attachments get tagging and /Contents advisories. Adobe-parity's "Tagged annotations" now aggregates links + widgets + other annotations, and "Tagged form fields" is computable instead of not_computed.
- **Reference XObjects (30-001), embedded-file /Desc (21 — /EF required, external file references excluded), and signature-field (23) censuses** as behaviors advisories.
- **PDF/UA-2 flavour detection.** A buffer declaring pdfuaid part 2 runs veraPDF with `--flavour ua2` (threaded through every error path), and the report panel names PDF/UA-2 / ISO 14289-2 accordingly.
- **Two synthetic integration fixtures** (hand-authored, qpdf-normalized) prove both text censuses through the REAL pipeline: `partial-tagging.pdf` (81% untagged → 50) and `unmapped-glyphs.pdf` (ToUnicode→PUA, 77% unmapped → 50).

### Changed

- **The landing-page Matterhorn checklist moved above the fold** (user request): now a collapsible `<details>` directly beneath the Technical Details expander — with its section landmark and `<h2>` preserved — and the What's New `/#matterhorn` link opens it via a reactive route-hash watch (a same-page click previously landed on a closed bar).
- Landing-page promotions, pinned by test: checkpoints 10, 21, 30 → **Engine + veraPDF**.
- **Stored-report honesty for the Matterhorn panel:** results now carry a census generation, and reports from before the v1.92/v1.94 censuses demote the census-backed checkpoints (10/17/19/20/21/30) to veraPDF-era coverage — never a green "No machine-detected issues" for a check that did not exist when the report was made.

### Security — the requested adversarial red/blue pass (v1.91.0 → v1.94.0 surface)

My own red-team sweep fixed three findings (RB-1 hostile-RoleMap quadratic hang in the main process — hop-capped and entry-capped with a 10,000-entry-chain wall-clock test; RB-2 forged shared-report verdicts flooding the Matterhorn panel with DOM nodes — bounded at every dimension; RB-3 multi-megabyte /Note IDs held whole — 256-char prefix), and an independent high-effort code review then confirmed ten more findings, ALL fixed before this tag:

- **F1 (worst):** OBJRs written as indirect objects, via indirect kids arrays, or inside inline struct-element kids were invisible to the widget census — a correctly tagged form read as "every widget untagged" and earned a FALSE confirmed 1.3.1. All serializations are now collected (cycle-guarded, depth-capped) and pinned by test.
- **F2:** the `/#matterhorn` auto-open only ran on mount; the banner's same-page click never opened the panel. Route-hash is now watched reactively.
- **F3:** the widget gate could fire beside an N/A Form Accessibility category (widgets without /AcroForm) — gate now requires the form context the category scores.
- **F4:** the census COUNT lines (printed even for the "No action needed" advisory tier) flipped Matterhorn panel rows to "Issues found" — markers now match the SCORED-branch sentences only, with both-direction tests.
- **F5:** the action plan headlined the new caps with the scanned-document "picture of text → OCR" copy — two findings-keyed variants added (untagged text; unmapped characters), advisory tiers can't hijack the headline.
- **F6:** /Filespec objects WITHOUT /EF (external file references, e.g. /GoToR targets) counted as attachments and sent users to an empty Attachments panel — /EF is now required.
- **F7:** pre-census stored reports rendered promoted checkpoints as green "clean" though nothing had checked them — the census-generation demotion above.
- **F8:** the RB-2 unmapped cap silently dropped overflow while the panel promised "nothing dropped" — overflow is now counted and rendered as "and N more".
- **F9:** print-production annotations (PrinterMark/TrapNet/Watermark) produced untaggable findings on press-ready PDFs Acrobat passes — excluded from the census.
- **F10:** the checklist's collapse had removed its `<h2>` and section landmark from the landing page — restored (an accessibility product's disclosure must stay reachable by H-key and region navigation).
- Near-misses fixed too: veraPDF error paths no longer hardcode `ua1` when ua2 ran, and the untagged-widget score penalty is proportional (the links precedent) instead of a cliff.

### Notes

- **Calibration: zero drift, fourth release running** — all 27 control PDFs byte-identical on scores, grades, categories, and gate verdicts; censuses verified live on real controls (the static-XFA form's 3 JavaScript actions now disclosed).
- Deferred from the backlog: running veraPDF's WCAG profile alongside ua1 (needs a server-side profile check first).
- Tests: API 1,472 · web 1,202 · CLI 49 (**2,723** across 174 files).

## [1.93.0] - 2026-08-26

### Added

- **"Your document against the Matterhorn checklist" — a per-report Matterhorn view on every PDF report.** A collapsed panel on all four report surfaces (Visual + Detailed, live and shared pages) that regroups the report's existing findings under the 31 Matterhorn Protocol checkpoints the landing page discloses: the engine's conformance failures and category findings map to their checkpoints, and veraPDF failures group by the checkpoint their PDF/UA clause belongs to (7.4 → Headings, 7.5 → Tables, …), with the raw clause and rule wording shown verbatim.
- **Four statuses, in words — never a second grade.** *Issues found* (with the evidence listed), *No machine-detected issues* (never "Pass" — human-judgment conditions remain on most checkpoints, and the footer says so), *Needs human review* (Flicker, Color and Contrast, Article Threads — always), and *Not machine-checked* (veraPDF-covered checkpoints on reports where veraPDF did not run — the v1.91.0 "Did not run" disclosure carried down to checkpoint level). A pin test asserts the panel never renders an aggregate count, a percentage, or the word "Pass".
- **Nothing dropped:** a veraPDF rule whose clause has no checkpoint mapping lands in a visible "Other PDF/UA rules" block.

### Notes

- **Presentation only — computed from the report payload at render time.** No API, schema, scoring, or storage change; **existing stored reports gain the panel retroactively.** URL page-audit rows (no categories) and non-PDF reports never render it.
- A real captured analyzer payload (`fixtures/analyzer-output.pdf.json`) guards the finding-marker mapping, so a reworded analyzer finding that would silently unmap fails CI.
- Tests: API 1,437 · web 1,185 · CLI 49 (**2,671** across 172 files).


## [1.92.0] - 2026-08-26

### Added

- **Eight new Matterhorn machine checks in the PDF analyzer** — the second tranche of the 2026-08-25 completeness audit:
  - **`<Formula>` text alternatives (checkpoint 17)** — formulas join the alt-text category's coverage figure, and a formula with neither `/Alt` nor `/ActualText` is asserted as a confirmed WCAG 1.1.1 failure (a formula's glyphs rarely extract as speakable text).
  - **Mixed heading conventions (14-002)** — generic `<H>` tags alongside numbered `<H1>`–`<H6>` now score 60 with a targeted finding. PDF/UA prohibits mixing; a generic `<H>` conveys no level, so the announced outline has holes. The heading check previously tolerated it silently.
  - **`/Lang` value shape (checkpoint 11)** — a declaration that is not a usable code ("english", "en_US") earns half the language credit with a targeted fix instead of full credit; never asserted as a 3.1.1 gate failure, because a declaration does exist.
  - **`<Note>` /ID census (checkpoint 19)** — footnotes/endnotes without an /ID, or with duplicate IDs, are disclosed as advisories (Word footnote exports trip this constantly in PAC).
  - **RoleMap validity (checkpoint 02)** — circular chains (02-003), remapped standard types (02-004), and custom tags with no standard mapping (02-001) are disclosed as advisories.
  - **JavaScript and multimedia presence (29/05)** — Screen/Movie/Sound/RichMedia annotations and JS actions are censused; media adds a 1.2.2 not-assessed entry to the conformance panel, and the Adobe-parity rows for scripts, multimedia, and flicker now report **measured** passes ("none found") instead of "vacuous pass assumed".
  - **Optional-content checks (checkpoint 20)** — layer configurations missing `/Name` (20-001) or carrying `/AS` auto-state (20-002) are disclosed.

### Fixed

- **Transitive RoleMap resolution.** A chained role map (`Custom → MyPara → P`) previously resolved one hop, so chained headings, tables, lists, and figures silently vanished from every census that keyed on the standard tag. The walk is now transitive with a cycle guard.

### Changed

- **The landing-page Matterhorn checklist was rewritten in plain language** (user request): it now opens with three non-technical answers — why "Matterhorn" (the PDF Association's test model, named after the Alpine mountain), what veraPDF is (an independent second opinion that runs automatically), and a plain **"No"** to "does this change my score?" (the score comes from the WCAG categories; these checkpoints cover the same ground, so fixing report findings improves both).
- Checklist promotions, pinned by test: checkpoints 17 and 19 → **Engine + veraPDF**, checkpoint 20 → **Audit engine**.

### Notes

- **Calibration: zero drift.** All 27 control PDFs keep byte-identical scores, grades, per-category scores, and conformance-gate verdicts — the new checks fire only on documents that actually carry the defects.
- No schema change, no new route, no retention change; nothing new is collected or stored — data-retention policy stays **v1.14**.
- Tests: API 1,437 · web 1,164 · CLI 49 (**2,650** across 171 files).


## [1.91.0] - 2026-08-25

### Added

- **PDF reports disclose when the veraPDF machine check did not run.** The PDF/UA-1 panel now renders for **every** PDF — the live result, both report views, and stored shared reports. When veraPDF did not run (binary not configured, or its bounded JVM queue was saturated) the panel says **"PDF/UA-1 machine checks (veraPDF): Did not run"**, states that not run means not checked — never passed — and that the WCAG score is computed independently. Previously the panel silently disappeared, so a PDF report looked complete while the machine-checkable subset of the Matterhorn Protocol's 31 checkpoints went unexamined — the highest-priority finding of the 2026-08-25 analyzer completeness audit. A stored PDF report from before the field existed shows the same disclosure.
- **The landing page carries the Matterhorn checklist.** All 31 checkpoints of the Matterhorn Protocol (the PDF Association's PDF/UA test model, the one professional checkers like PAC implement), each labeled with the layer that checks it — the audit engine, the veraPDF pass that runs alongside every PDF audit, or human review — with the protocol's own arithmetic stated (136 failure conditions: 87 machine-checkable, 47 human, 2 untestable). Data-driven (`apps/web/app/data/matterhorn.ts`); `matterhornChecklist.test.ts` pins the overclaim guards — the human-judgment checkpoints can never claim machine coverage, and Character Mappings stays veraPDF-attributed until the planned in-house glyph census ships.
- **`rebuild.sh` probes the veraPDF engine after every deploy** via `/status?format=json`, so a deploy that lost the binary (env drift, broken install) fails its smoke checks loudly instead of being discovered one "Did not run" report at a time.

### Changed

- `POST /api/analyze` now attaches `pdfUaVerdict` with `available: false` when veraPDF did not run for a PDF (previously the field was omitted). Absent now means non-PDF result or a pre-v1.91.0 stored report; the shared-type doc comments say so.

### Notes

- No schema change, no new route, no retention change; nothing new is collected or stored — data-retention policy stays **v1.14**. The disclosure renders static repo-authored copy only (no document- or request-derived values).
- Tests: API 1,410 · web 1,160 · CLI 49 (**2,619** across 170 files).


## [1.90.0] - 2026-08-25

### Changed

- **`document_progress_30d` counts public uploads only.** On its first live day the block read 3,781 documents / 3,293 re-audited / median lift 0 — the trusted-tool fleet re-scans the same unchanged documents on a schedule, and its runs drowned out the picture of documents people actually fix, which is the question the block exists to answer. The grouping now takes `privileged = 0` rows only: fleet runs are excluded, and so are unknown-tier rows written before migration 12 (unknown might be the fleet), so the figures **climb from when tier recording began** — the same reasoning and the same climb-from-migration behavior `privileged_audits` has had since v1.86.0. The "Do documents improve?" card says so in its caveat.
- **`distinct_documents` deliberately keeps every tier** — it is a volume figure, already contextualized by `privileged_audits` — and is now pinned to keep counting fleet documents.

### Notes

- Data-retention policy → **v1.14** (§ 14 clarification entry), pinned by `statusProgressPolicy.test.ts` (+1 → 4). Two new exclusion tests in `status.test.ts` (+2 → 80): a leaked fleet row would flip `improvable`, and unknown-tier rows contribute nothing. Announcement banner entry (with `linkExternal: true` — the v1.89.1 data contract holds it there).
- No schema change, no new route, no retention change; nothing new is collected or stored.
- Tests: API 1,410 · web 1,143 · CLI 49 (**2,602** across 169 files).

## [1.89.1] - 2026-08-25

### Fixed

- **The v1.89.0 What's New link to the status page rendered the SPA 404.** The new announcement's `linkTo: "/status?html"` was missing `linkExternal: true`, so the banner and archive rendered a client-side `<NuxtLink>` to a Nitro server route — the Vue router finds no such page and shows "Page not found" without ever contacting the server; the direct URL worked throughout. One field fixes it; found by a visitor click minutes after deploy.
- **The whole class is now pinned.** The existing tests proved the component honours `linkExternal`; nothing proved the DATA sets it — the same gap that shipped v1.39.0's identical bug. `AnnouncementBanner.test.ts` (+1 → 21) now walks the real `ANNOUNCEMENTS` and fails if any entry pointing at `/status` lacks the flag.

### Notes

- Config data + one test only; no route, data, or retention change. Tests 2,598 → **2,599** (API 1,408 / web 1,142 / CLI 49).

## [1.89.0] - 2026-08-25

### Added

- **`/status` answers "do documents improve?"** — in both the JSON payload and the HTML view. `distinct_documents` counts distinct uploaded contents per window (by hash, counted inside SQLite: the same bytes re-checked stay one document; a re-export counts as a new one). `document_progress_30d` is the audit → fix → re-audit loop over the last 30 days, grouped by file name inside SQLite: documents checked, checked 2+ times, improved after starting below an A, reached an A, and the median score change among re-checked documents. The HTML view renders it as the **"Do documents improve?"** card.
- **A small-sample floor** (`STATUS.PROGRESS_MIN_DOCS`, 5): below it, `median_lift` is `null` in the JSON and the HTML card replaces every rate and the median with an em dash and says why. Raw counts are always published — they are ordinary aggregates like every other number on the page.
- **Privacy proven, not asserted.** The grouped SQL selects only numbers — the file name is the partition key and is never in the SELECT list; the hash is consumed by `COUNT(DISTINCT …)`. `statusPrivacy.test.ts` now seeds two versions of a secret filename and proves the new blocks consumed the name and both hashes while neither appears anywhere in the serialized JSON; the payload's top-level key allow-list gained the two fields as deliberate additions. Data-retention policy → **v1.13** (§ 14 entry), pinned — including the overclaim guard — by the new `statusProgressPolicy.test.ts`.
- Announcement banner entry (visitor-facing); README documents both fields, and its `/api/status` sample also gained the v1.86.0 fields (`privileged_audits`, `disk`, `privileged_tier`) it had silently been missing.

### Security

- Reviewed before release: parameterized SQL built from config constants only (no injection path), only numbers reach the HTML tier (no XSS vector), no filename or hash serialization (seeded-secret proof). One residual accepted and documented in § 10 and the README security log: with no accounts, same-named uploads merge in the grouped counts, so someone who already knows a document's exact file name could infer its score movement from count deltas during quiet traffic — it discloses only an accessibility score, and anyone holding the file itself can already get the exact score by auditing it.

### Notes

- No schema change, no new route, no retention-period change; nothing new is collected or stored.
- Tests: API +5 → 1,408 · web +7 → 1,141 · CLI 49 (**2,598** across 169 files).

## [1.88.5] - 2026-08-25

### Added

- **`./logs.sh docs [N|DATE]` — the remediation loop, grouped.** One row per document audited 2 or more times: how many runs, how many distinct versions (content hashes), the first and last score, and the change between them, newest activity first. With no arguments it looks among the 500 most recent audits, like a bare `./logs.sh`; `docs 200` picks a different window, `docs 2026-08-19` one day. Documents audited once are left out and counted in the caption; failed audits are not counted — `./logs.sh failed` shows those.
- **`./logs.sh doc PATTERN` — one document's whole story, oldest first, across every day on file**, failed attempts included with their reason. PATTERN is a file-name fragment (case-insensitive) or a content-hash prefix (6+ hex characters), so one exact upload can be followed by its hash. The whole archive is searched on purpose — a journey must not lose its first chapter to a row window.
- Both commands speak every existing format (`--table` / `--csv` / `--tsv` / `--md` / `--copy`), and the help header documents them with worked examples (`./logs.sh docs yesterday --md`, `./logs.sh doc grant-report`, `./logs.sh doc 4c5e4b5abd70 --table`).
- **`logsSh.test.ts` +11 → 36**: the grouping math (runs, distinct versions, first → last score, signed change), newest-activity-first ordering, the 2-or-more filter with the singleton counted in the caption, the `docs DATE` and `docs N` windows, `doc` matching by name fragment and by hash prefix, oldest-first ordering with failed attempts included, the clean no-match answer, the PATTERN usage error, the midnight explanation for `docs today`, the tail wait-then-follow handoff from both starting states, and the help examples.

### Changed

- **`./logs.sh tail` started before the day's first error now explains and waits** — `no errors so far today — errors-….log is created by the first error of the day; waiting for it (Ctrl-C to stop)` — then announces the file and follows it the moment the first error lands. Previously tail was handed the missing path, and its `cannot open … No such file or directory` warning read like a failure.

### Notes

- Operator tooling only; no route, no data, no retention period changed; the script reads the same files over the same SSH credential. Not visitor-facing, so no What's New entry.
- Tests: API +11 → totals API 1,403 · web 1,134 · CLI 49 (2,586).

## [1.88.4] - 2026-08-23

### Changed

- **A bare `./logs.sh` now shows the 500 most recent audits instead of 50** — more history per look, same behavior otherwise: newest first, across as many days' files as it takes, empty days stepped over, the caption naming the span. `recent N` (or simply `./logs.sh 200`) still picks any other count.

### Added

- **The default is now pinned.** `logsSh.test.ts` (+1 → 25) runs a bare `./logs.sh` against a 505-row fixture day and holds the output to exactly the 500 newest rows — the shared 5-row fixture would have passed at any default — and holds the help header to naming the real default, so the constant and its documentation cannot drift apart.

### Notes

- Operator tooling only; no route, no data, no retention period changed; the script reads the same files over the same SSH credential. Not visitor-facing, so no What's New entry.
- Tests: API +1 → totals API 1,392 · web 1,134 · CLI 49 (2,575).

## [1.88.3] - 2026-08-23

### Changed

- **`./logs.sh` with no arguments now shows the 50 most recent audits, newest first** — across as many days' files as it takes (an empty day is stepped over), under a caption naming the day span and stating that a day's file is written just after midnight Central, so today's audits are not on file yet. `recent N` (or simply `./logs.sh 200`) for more; the file listing moved to `list [N]`. The same `--table` / `--csv` / `--tsv` / `--md` / `--copy` formats apply; for the paste formats the caption goes to stderr so the pasted text stays clean.
- **`./logs.sh help` is a listed command** (`-h` / `--help` too) and the header it prints was rewritten for someone new to the project: QUICK START, where to run it (server or laptop), what the two kinds of file are, every command, a DATE section with accepted and rejected examples (`2026-08-19` yes; `2026-8-19`, `08/19/2026`, `20260819` no — and why each), every format with examples, requirements, environment overrides. The help text is the script's own header comment, so the two cannot drift apart.
- **DATE accepts `today` and `yesterday`.** Any other shape is rejected with the accepted form and a live example; a missing day points at `./logs.sh list`; asking for today's activity explains why it is not on file yet. Shortcuts: a bare date (`./logs.sh 2026-08-19`) is `activity DATE`, a bare number is `recent N`. Unknown options (`--markdown`) and commands fail with the list of valid ones instead of being silently ignored. Running from a laptop says on stderr that it is going to the server.

### Fixed

- **A malformed DATE could print two errors, and `./logs.sh errors 08/19/2026` exited 0.** Output is now collected before it is paged (so a failure leaves its message on the screen instead of an empty pager waiting for `q`) — and bash switches `errexit` off inside a command substitution, so a `die` nested in `$(resolve_date …)` no longer stopped the command, which carried on with an empty date. Every such assignment now carries an explicit `|| exit $?`: exactly one message and exit 1, pinned for every command that takes a DATE. `list` no longer dies of SIGPIPE under `pipefail` with a year of files (`sed -n` instead of `head`).

### Added

- **`logsSh.test.ts`** (24 tests) runs the real script against a fixture `logs/` directory — `LOGS_DIR`, never SSH: the bare run's ordering across days, `recent N` stepping over an empty day, the shortcuts, the caption and where it goes, a quoted comma staying one cell in `--tsv`, the date words, the single-message failures, and `help` naming every command, format and date example.

### Notes

- No route, no data, no retention period changed; `logs.sh` still reads the same files over the existing SSH credential. Not visitor-facing, so no What's New entry.
- Tests: API +24 → totals API 1,391 · web 1,134 · CLI 49 (2,574).

## [1.88.2] - 2026-08-23

### Fixed

- **Finished remediation jobs were never purged — the 30-day promise was not being kept.** Step 4 of the retention sweep (`DELETE FROM remediation_jobs … past JOB_ROW_RETENTION_DAYS`) had failed on every run since `remediation_events` gained rows: the events table carried a `FOREIGN KEY (job_id) REFERENCES remediation_jobs(id)`, the API runs with `foreign_keys = ON`, and events are kept for `EVENT_LOG_RETENTION_DAYS` (7 years) — so any job old enough to purge still had events and SQLite rejected the whole statement. Nothing reported it until v1.88.1's sweep summary did, on its first production run (`purge_jobs: FOREIGN KEY constraint failed`; 62 finished jobs, the oldest 97 days old). **Migration 15** rebuilds `remediation_events` without the constraint — the events are the standalone audit trail the data-retention policy describes and outlive their job by design; same columns, same ids, same indexes; re-run safe. Pinned end to end: a 40-day-old job with events purges, its events survive, and the `[sweep]` line comes back `errors: 0` (`jobPurgeWithEvents.test.ts`, plus three migration tests). `user_version` 15.

### Notes

- No route, no new data, no retention period changed — the policy's 30-day job-row window is now actually enforced (it had been silently exceeded). The error log will stop receiving the `[sweep] step purge_jobs failed` line after the deploy.
- Tests: API +5 → totals API 1,367 · web 1,134 · CLI 49 (2,550).

## [1.88.1] - 2026-08-23

### Added

- **`logs.sh` at the repository root — the quick way to the logs.** `./logs.sh` (newest files), `activity [DATE]`, `failed [DATE]`, `errors [DATE]`, `grep PATTERN [DATE]`, `tail`, `pull DATE`. The activity CSV is parsed properly (quoted commas, the BOM) and rendered as an aligned table on a terminal, raw CSV when piped, `--md` for a Markdown table, `--tsv` for spreadsheets, and `--copy` to the clipboard (pbcopy / wl-copy / xclip / xsel). Runs on the server from the checkout root, or from a laptop — where it runs the same command on the server over SSH and streams the result back, so the clipboard copy and `pull` happen locally. Needs `python3` for the table formats.
- **The retention sweep reports itself.** Every startup sweep logs one `[sweep] activity files: N written, N pruned · error logs pruned: N · audit_log rows purged: N · …` line, and an interval sweep logs one whenever it did anything; every captured step error now goes to stderr (`[sweep] step … failed: …`), so it reaches `logs/errors-*.log` — previously those errors were visible only from the hand-run CLI, and `pm2 logs` could not answer "did the first materialisation run?". `runScheduledSweep()` is the single entry point `index.ts` and the interval share.
- **Migration 14: `idx_audit_created_at`.** Every time-windowed read of `audit_log` — the activity export's per-day SELECT, the retention purge, `/status`'s 24 h / 30 d counts — was a full table scan (the first export run after v1.88.0 was 365 of them); they are index seeks now (`EXPLAIN QUERY PLAN` pinned). `user_version` 14; no column changes; `CREATE INDEX IF NOT EXISTS`, safe to re-run.

### Changed

- README test tables now list every test file in all three suites (8 rows added; the API and web tables had been curated subsets). CI actions bumped — `actions/checkout` v7, `actions/setup-node` v7, `pnpm/action-setup` v6 — to clear GitHub's Node 20 runtime deprecation notice.

### Notes

- **No new attack surface.** No route was added or changed; `logs.sh` reads files over the existing SSH credential and nothing is served by the site. The sweep's summary lines carry counts and step names only.
- Tests: API +11 → totals API 1,362 · web 1,134 · CLI 49 (2,545).

## [1.88.0] - 2026-08-22

### Added

- **Failed audits are recorded.** An audit the tool attempted and could not complete now leaves an `audit_log` row of its own — `analyze-failed`, `analyze-url-failed`, `audit-url-failed`, `audit-url-page-failed` or `bulk-from-inventory-failed` — with the same fields as a successful audit, NULL score/grade/content hash, and a one-word `reason` from a closed set: `unreadable`, `timeout`, `fetch-failed`, `navigation-failed`, `internal` (migration 13 → `user_version` 13). Never the error text. Capacity (503) and refusals are not failures and record nothing. The new event types sit outside every counting allow-list, so `/status` figures are unchanged — pinned by test.
- **Daily activity export.** The retention sweep (step 8) writes one CSV per complete America/Chicago calendar day of the `audit_log` table to `logs/activity-YYYY-MM-DD.csv` at the repository root on the server (`ACTIVITY_LOG_DIR` overrides), derived from the database, kept for the usage log's own 365 days (`SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS` — no second setting), pruned by file-name date, not in backups, not served. Columns `id, timestamp_utc, timestamp_chicago, event, filename, score, grade, content_hash, tier, reason`; RFC 4180 quoting, formula-injection guard, UTF-8 BOM, LF. The first sweep after deploy materialises the whole window; a missed midnight heals itself; a complete day's file is never rewritten. Runbook: `docs/activity-export.md`.
- **Application error log.** The API process tees everything it writes to stderr (`console.error`/`console.warn`, `util.format`-ed, stacks included) into `logs/errors-YYYY-MM-DD.log` — installed at startup, PM2's stream unchanged — so an unexpected error can be diagnosed from the same directory the activity files live in, without `~/.pm2/logs` and its 14-day rotation. Kept 30 days (`ACTIVITY_EXPORT.ERROR_LOG_RETENTION_DAYS`), pruned by the sweep; a day's file stops at 50 MB with a final notice so a crash loop cannot fill the disk; a write failure never throws. Holds what stderr holds — never the requester's address, browser identifier, token or request body (tested for every app-written line); a message can name a file, a page address, a library path or the address of a server the tool tried to reach.
- **The policy is pinned to the code.** `activityLogsPolicyConformance.test.ts` reads the data-retention sections and fails if their retention windows, directory name or reason list differ from the constants the sweep and writers use.

### Changed

- **Two log-noise trims.** A classified page-audit navigation failure or timeout (a fleet page URL that is really a download — 315 identical stack traces on 2026-08-19) now logs one line; the global error handler logs a 4xx (incl. the 413 "too large") as one line and keeps the stack for 5xx only. The handler moved to `middleware/errorHandler.ts` so it is tested. No response changed.
- `DEPLOY.LOCAL_TIME_ZONE` (`America/Chicago`) is now the one place the human-facing time zone lives; `/status`'s `*_chicago` fields read it. `defaultDataDir` and `sqliteUtcToIso` moved to their own modules (re-exported from `services/status.ts`).
- Data-retention policy → **v1.12**: § 7 row + sweep paragraph, § 8 bullets, § 8a schema (migration 13), § 14 entry.
- `docs/process-supervision.md` no longer promises gzipped PM2 logs: `pm2-logrotate` 3.0.0's `compress true` is ineffective (the module's `parseBool` accepts only the string `'true'`; pmx casts the stored value to a boolean). Rotated files are plain `.log`; the 14-file retention is what bounds the disk.

### Notes

- **No new surface.** No route was added or changed; nothing reads the activity files but the operator on the server.
- **Privacy.** Failure rows and activity files carry exactly the usage log's fields. Nothing about the requester — address, browser identifier, token or body — is written anywhere new; the one-line log formats are tested for it. The file name remains the one field that can carry personal information, and the policy says so.
- Tests: API +96 / web +7 → totals API 1,351 · web 1,134 · CLI 49 (2,534).

</details>

<details>
<summary><strong>v1.87.1 → v1.80.0</strong> (2026-08-21 → 2026-08-17) — click to expand</summary>

## [1.87.1] - 2026-08-21

### Changed

- **"What's New" entries that mention a page now link to it.** The landing-page security announcement said its details were "recorded in the security log" and "section 10 of the data-retention policy" but gave no link; it now carries **"Read the security review log" → `/data-retention#security-audits`** (§10, the on-site security review history). Two older status-related announcements gained **"View the status page" → `/status?html`** links as well. New standing practice: any announcement referencing a reachable page — the data-retention policy, changelog, security log, status page, or a GitHub repo page — carries a working link rather than bare prose.
- Conventions matched exactly: on-site Vue pages use a plain internal link (the §10 link deep-links via the `#security-audits` anchor); the status page is a Nitro server route, so those links keep `linkExternal: true` and the established `/status?html` form that avoids the SPA 404.

### Notes

- **Copy/navigation only — no new attack surface.** Three existing `ANNOUNCEMENTS` entries in `audit.config.ts` gained `linkText`/`linkTo` (and `linkExternal` for the two server-route links); no new announcement, no behavior, storage, retention, or dependency change. The security log is unchanged content — the announcement just points at it now. The on-site security log is §10 of the data-retention policy; the fuller technical version remains the README's Security section on GitHub. Tests 2,431 (unchanged); the announcement-archive and banner suites already cover link rendering, including the truncated-entry-plus-own-link spacing case.

## [1.87.0] - 2026-08-21

### Security

- **The app processes bind to loopback in production, closing the audit finding that they listened on `0.0.0.0`.** The 2026-08-20 review found the API (5103) and web (5102) reachable on every interface, with only the host firewall between them and the internet. Both now bind `127.0.0.1` in production — the API through a new `resolveBindHost` helper reading `DEPLOY.BIND_HOST`, the web (Nitro) through a `HOST` env var in `ecosystem.config.cjs`. nginx proxies to `127.0.0.1`, and nothing legitimate reaches the raw ports from off-host (the fleet uses `https://audit.icjia.app`), so this removes the exposure with no functional change. Verified at the socket level: a production start binds `127.0.0.1:5103`, a development start still binds all interfaces.
- **Scoped to this app only.** The change touches `apps/api/src/index.ts` and this repo's `ecosystem.config.cjs`, which defines only `file-audit-api` and `file-audit-web`. Other processes on the shared host (e.g. Strapi) run from their own configs and are untouched — no server-wide, nginx, or `/etc/environment` change.

### Notes

- **Production only, by design.** Development binds all interfaces unchanged: the Nuxt dev proxy targets `localhost:5103`, which resolves to IPv6 `::1` first on some systems, so an IPv4-only bind would break the dev proxy intermittently. Dev runs on a laptop where binding all interfaces is a non-issue, and the audit finding is about the production droplet. `resolveBindHost(isProduction, host)` returns the loopback host in production and `undefined` (all interfaces) in development.
- **Single source of truth.** `DEPLOY.BIND_HOST` (`"127.0.0.1"`) is what the API reads directly; the web reads the same value as the `HOST` env in `ecosystem.config.cjs`. `bindLoopback.test.ts` pins that the two agree and that the API binds through the helper, so neither can silently regress to `0.0.0.0`.
- **Deploy:** `rebuild.sh` already restarts with `pm2 restart ecosystem.config.cjs --update-env`, so the new web `HOST` env is picked up on a normal deploy — no re-register needed. Verify afterward with `ss -lntp | grep -E '510[23]'`: both should show `127.0.0.1`, not `0.0.0.0`/`*`. The API binds loopback the moment its process restarts; the web binds loopback once the refreshed env reaches Nitro.
- TDD throughout: the pure `resolveBindHost` helper (prod → loopback, dev → all-interfaces, passthrough of the configured value), the ecosystem/config agreement, the API wiring, plus a real socket-level check. No new external surface — it removes surface; no change to rate limits, SSRF controls, size caps, or dependencies. Tests 2,425 → 2,431 (API 1,255 / web 1,127 / CLI 49).

## [1.86.0] - 2026-08-21

### Added

- **The status page reports privileged-tier audit volume.** `/status` gains a "Trusted-tool (privileged) audits" card and a `privileged_audits` field (`last_24h` / `last_30d` / `total`), counting audits that came through the `API_PRIVILEGED_TOKEN` tier — the automated fleet inventory — separately from public uploads. After the shared token is rotated, this is the signal that confirms privileged volume matches the fleet's activity and nothing else is using the token. It counts a property of the shared service token, **never identity** — nothing about who made a request.

### Changed

- **`audit_log` gains a `privileged` column (migration → user_version 12).** Nullable on purpose: rows written before the migration have no recorded tier and read NULL (unknown), because writing `0` would falsely claim they were anonymous. `recordAudit` now requires the tier as an explicit field, so a new call site is caught by the compiler rather than silently mis-recording — the same enforce-at-the-writer discipline the filename clamp uses. Every one of the eight call sites (uploads, URL audits, page audits, bulk-from-inventory, refused uploads) was threaded with its real tier.
- **Data-retention policy → v1.11.** §8a documents the new column and names the request tier as one more thing `audit_log` can hold — flagged explicitly as a property of the shared service token, not an identity. §14 carries the change-log entry.

### Notes

- **Counting starts at the migration.** The 24-hour figure is accurate immediately; the 30-day and all-time figures climb from the deploy date, because pre-migration rows are NULL and are excluded by design (they are not fabricated as either tier). The status card and the policy both say so.
- It counts privileged **audits** (audit_log rows), not raw requests — a privileged request that is refused, errors, or is a dedup cache hit is not an audit and does not appear. That is the right measure for "does privileged volume match the fleet's activity."
- **Also recorded in this release:** the operational server hardening performed 2026-08-21 (privileged-token rotation, database/backup permission tightening, removal of an unused print service, OS patch) is disclosed in §10 of the data-retention policy — it rode this release rather than forcing a deploy of its own, as planned.
- No new external surface; no change to rate limits, SSRF controls, size caps, or dependencies. Tests 2,415 → 2,425 (API 1,249 / web 1,127 / CLI 49).

## [1.85.0] - 2026-08-20

### Security

- **Nuxt 4.4.7 → 4.5.2, closing six advisories — one of which was reachable in production.** The app defines no server islands, but the island endpoint was registered and answering anyway: `/__nuxt_island/<name>` returned 204 carrying this site's own CSP nonce and security headers, while sibling paths 404'd with a different, minimal CSP. That endpoint is the delivery path for **server-side RCE via runtime template injection in island props**, an unauthenticated out-of-memory crash via unbounded `v-for` expansion, and unauthenticated CPU exhaustion from parsing and hashing the island body before hash validation. Also fixed by the same bump: unauthorized component instantiation via island props, a runtime payload cache that could disclose one visitor's SSR data to another (`>=4.4.0 <=4.5.0`, which 4.4.7 was inside), and route rules being silently dropped for mixed-case paths. The last was tested directly before and after — this site's security headers were **not** affected on `/Announcements`, `/ANNOUNCEMENTS` or `/PubList` — but the version is no longer in range regardless.
- **`@nuxt/devtools` pinned to ^3.4.0** (resolved 3.4.1), clearing a **critical** advisory in 3.2.4: an unauthenticated DevTools RPC allowing arbitrary command execution on a developer's host while `nuxt dev` runs. It never shipped — verified absent from `.output/` — so this is a workstation exposure, not a production one, but it was live for anyone running the dev server.
- **`ip-address` pinned to ^10.5.0** (three advisories: octal/leading-zero octet confusion, CIDR-suffix suppression of special-use classification, and IPv4-mapped/NAT64 misclassification — all SSRF/trust-boundary bypasses) and **`nanoid@3` to ^3.3.18** (infinite loop on zero-size custom generators).
- Production advisory count: **1 critical / 8 high / 5 moderate → 0 critical / 1 high / 1 moderate.**

### Notes

- **The two remaining advisories are deliberate, not overlooked.** `extract-zip` has no non-vulnerable release — 2.0.1 is both the latest version and the vulnerable one — and it is reached only when Puppeteer downloads a browser build. `@nuxt/ui` requires ≥4.8.1 for the `UAuthForm`/`UForm` SSR `method` advisory; this app is on 4.5.1 and uses **neither** component (the login page it once applied to was deleted in v1.68.0), so the fix is a five-minor UI jump to close a hole the app cannot open. Both stay on the record rather than being suppressed.
- **Framework version bumps here have a history, and it was checked against it.** The 2026-08-03 attempt at this upgrade left `nuxt` at 4.4.7 precisely because 4.5.1 dragged in `unhead` 3 and `h3@2.0.1-rc.26`, giving two incompatible `H3Event` types and failing `pnpm typecheck` on every Nitro route. That does not reproduce on 4.5.2 with the `h3@1` and `unhead@2` overrides now in place. The upgrade was done as a **targeted** `pnpm --filter web update nuxt`, never `pnpm update -r`, and the declared range needed no widening — `^4.4.7` already admitted 4.5.2, only the lockfile pinned it.
- `fast-xml-parser` did **not** move, so the four OOXML control documents did not need re-verification (the parser is the engine behind every DOCX/PPTX/XLSX check, and a behaviour change there moves scores silently rather than throwing).
- No application code changed. Tests **2,415**, unchanged (API 1,241 / web 1,125 / CLI 49); lint, format, typecheck and build all clean on the new tree.

## [1.84.0] - 2026-08-20

### Changed

- **The landing-page "What's New" banner shows an update's first four sentences and links through for the rest.** User request, matching the fleet site's banner. Announcement copy has been *editorially* capped at "four or five sentences" since v1.61.0, but the entries outgrew the rule: the newest ran to 892 characters — about ten lines sitting directly above the drop zone — so the tool itself started below what a visitor sees first. The banner now renders only the opening `ANNOUNCEMENT_BANNER_SENTENCES` (4) sentences of the newest entry, followed by a **Read the full update** link to `/announcements`. That link appears **only** when something was actually cut, so it never promises text that does not exist, and short entries still render whole with no link at all.
- **`/announcements` is unchanged and remains the full record** — every entry, word for word, linked from the header and the footer of every page. Deliberately **not** an in-place expander: the archive already holds the full text, so a second way to read the same string would be a second thing to keep true, and the one that drifts is always the copy nobody re-reads. A test pins the asymmetry in both directions — the archive must render the raw entry and must never reach for the summarizer, while the banner must always use it. Without that, "Read the full update" could quietly start leading to the same truncated paragraph the visitor had just read.

### Notes

- **The cut is always at a sentence boundary**, never at a character count: a half-sentence reads as a rendering fault rather than an editorial choice, and there is nowhere to put an ellipsis that does not collide with the entry's own punctuation. The documented consequence is that a single very long sentence is shown whole, because there is no earlier boundary to stop at — the fix for that is a shorter opening sentence, not cutting words. Sentence detection is built against the copy actually shipped rather than against an idealized English: a terminator must be followed by whitespace, so `WCAG 2.2` and `PDF/UA-1 (ISO 14289-1)` are never boundaries; closing curly quotes and parentheses stay with the sentence they end; and a period followed by a lowercase word is read as an abbreviation rather than a break. All three cases are pinned by tests, and every one of the 38 shipped entries is run through the summarizer and asserted to yield a non-empty prefix of its own text.
- **One rendering defect was found and fixed before release.** An entry that is both cut *and* carries its own link rendered as `Read the full updateHow the audit works` — two underlined links touching — because Vue's condense mode drops whitespace-only text between two elements when it contains a newline. Fixed with an explicit space and pinned by a test. It was latent (no shipped entry currently sets `linkTo`) and would have appeared on the first release that used one.
- Presentation only: the change is confined to how much of an already-published, repository-authored string the home page renders. No route, parameter, payload, stored field, retention window, or dependency changed, and the data-retention policy is unaffected (stays at v1.10). Tests 2,387 → 2,415 (API 1,241 / web 1,125 / CLI 49).

## [1.83.0] - 2026-08-20

### Fixed

- **PDF link text is read from the link's tag, not from whatever text sits under its rectangle.** An independent re-verification of a shared report (a 46-page Word export, 69/D) against the file reproduced every count the report made — fonts, figures, headings, all eight tables, lists, artifacts, the reading-order percentage — and then found the link text wrong. The analyzer had been collecting every text item whose origin fell inside the link annotation's rectangle, whole items included, so a link on "here" followed by ". FOID statistics are available" in the same text run was scored as descriptive (two such links were missed), and a link wrapped across two lines produced the fragment "PA", flagged as too short (a false positive). Link text now comes from the `<Link>` structure element's own marked-content runs — the same id mapping the heading outline uses — one entry per link, with its page number; a line break inside a link is a word boundary ("Revocation Enforcement Fund", not "RevocationEnforcement"). Geometry remains only as the fallback for annotations no tag claims. On the trigger file Link Quality moves 97 → 89, with all three "here" links named by page; the overall score is unchanged.
- **Links with no tag are a finding now, everywhere they belong.** Six link annotations inside a Word text box on that file had no `<Link>` element at all — a screen reader following the tags never meets them, and with the tab order set to follow the structure they cannot be tabbed to. veraPDF had counted them (rule 7.18.5-1) in the PDF/UA panel; the main report said nothing. They now appear as a "Links Not Tagged" block in the Link category (counted against the score, and never judged on the text near them), as a confirmed **1.3.1** failure in the conformance verdict for tagged documents, as a computed Acrobat-parity "Tagged annotations" row (previously "not computed"), and in the Acrobat fix steps (Tags panel → Find → Unmarked Links → Tag Element). The action plan's link step gains a real Acrobat route for this case instead of "only fixable in the source document".
- **The reading-order card names its drift pages.** "6 page(s) had noticeable drift" gave an author nothing to open; the card now lists each page with its match — "page 5 (58%), page 6 (76%), …". On the trigger file the drift is genuine: Word tagged each chart's data labels ahead of the page's first heading on three pages, so a screen reader hears "74, 67, 38, 112, 244…" before "EXECUTIVE SUMMARY".
- **"Add alt text" is no longer the advice for figures that are really text boxes.** Word exports text boxes, sidebars, SmartArt and chart title bars as `<Figure>` with the text nested inside — 16 of the trigger file's 26 alt-less figures, one of them holding 108 text runs. A figure's alternate text _replaces_ its contents for assistive technology, so describing those would have hidden the text they hold. The alt-text card now lists them by page with a short preview under "Figures That Contain Text" and says to change the tag (Properties → Type → Section) rather than describe it; the Acrobat steps and the action plan's alt-text step say the same. Pictures and charts are handled exactly as before.

### Notes

- Every new signal — `tagged` and `page` on each link, the link-annotation census, the text-bearing-figure census, the drift-page list — is absent from reports stored before this release, and every consumer treats absence as "unknown" and behaves exactly as before: a shared link keeps the text it was stored with, and re-analysing the file produces the corrected report. The reading-order metric itself is unchanged (it still excludes only a figure's direct content, per v1.81.0). Stored reports now carry one more kind of document-derived string — an excerpt of up to 80 characters from each text-bearing figure, so the report can point at the right box — disclosed in the data-retention policy (v1.9 → v1.10). Full story, with paste-ready replies for the document's author: `docs/link-text-from-tags-fix.md`. Tests 2,341 → 2,387 (API 1,241 / web 1,097 / CLI 49).

## [1.82.1] - 2026-08-18

### Fixed

- **Analytics count web-page audit report views as `/page-report`, never as individual reports.** User report (Plausible dashboard screenshot): each visit to a page-audit report registered its own Top Pages row — `/page-report/<id>`, one visit apiece — the same per-file noise the v1.76.0 generalization eliminated for `/remediate/<uuid>` and `/report/<id>`. Cause: `analyticsPagePath` collapses the per-id routes it is taught, and nobody taught it `/page-report/[id]` when v1.82.0 shipped the page — so for part of one day, individual report addresses reached the analytics server against the data-retention policy's stated rule that per-file addresses never leave the visitor's browser. The route now collapses to its base, and a new contract test walks the real `pages/` directory and fails on any dynamic `[param]` route the normalizer does not collapse — the next per-id page type gets caught by CI, not by the dashboard.

### Notes

- The leaked path segment is the report's random identifier — the same one in the shareable link; it names a stored report, not a visitor, and query strings were never affected (reporting has been path-only since v1.76.0). Plausible never rewrites stored rows, so the handful recorded before the fix remain in the dashboard's historical date ranges (on ICJIA's self-hosted instance) while every later visit counts as the base route. Data-retention policy v1.8 → v1.9 (§ 8a and § 9 name the third collapsed route; § 14 discloses the gap). Tests 2,339 → 2,341 (API 1,202 / web 1,090 / CLI 49).

## [1.82.0] - 2026-08-18

### Fixed

- **Web-page audit report links open a report now instead of a 404 — the page they pointed at never existed.** User report: a fleet-audit report linked `https://audit.icjia.app/page-report/<id>` and got "Page not found," while the stored report behind it served perfectly from the API. `POST /api/audit-url-page` (the fleet pipeline's endpoint for auditing the HTML pages that link to documents) has returned `reportUrl: <base>/page-report/<id>` since the day it shipped (v1.26-era), but the web app never had a `/page-report/[id]` page — every link it ever emitted was dead: 5,854 unexpired page-audit reports in production at fix time, their links baked into published fleet bundles. The page exists now: a standalone share view in the mold of `/report/[id]`, fetching the same `GET /api/reports/:id` and rendering the axe page audit — grade ring and score, all four severity buckets (zeros included), violation cards with impact badges, affected-element selectors and "How to fix" links, incomplete checks as a "Needs manual review" section open by default, link-expiry footer, and the same 404/410 messaging. Because the URL scheme is unchanged, every previously published link starts working on deploy — no fleet-side regeneration needed.

### Notes

- Why nothing caught it: the fleet pipeline consumes the JSON (score/grade into CSV cells) and never follows the link, and the API suite asserts the response shape, not that the URL resolves. A new route **contract test** derives the reportUrl path segment from the API route's own source and requires the matching web page file to exist, so either side renaming without the other fails the suite instead of prod silently 404ing. Rendering trust boundary: `url`, `pageTitle`, and element selectors originate in the audited page; nothing from the payload becomes a link unless it parses as plain http(s), and links use the themed `--link` tokens (AA contrast in both themes) with persistent underlines. Full story: `docs/page-report-missing-page-fix.md`. Tests 2,325 → 2,339 (API 1,202 / web 1,088 / CLI 49).

## [1.81.0] - 2026-08-17

### Fixed

- **The reading-order check no longer penalizes images painted out of sequence — image paint order is not reading order.** User report (an "accessible" Excel-exported order form scoring 89): the only reading-order divergence was the company logo — a `/Figure` correctly tagged FIRST because it sits in the top inch of the page — which Excel painted LAST, as Office exporters do with images. 27 of 28 marked-content runs agreed (96.4%), just under the metric's 97% "perfect" band, so a correctly ordered one-page document lost 10 points and took a Minor. The fidelity comparison (tag order vs content-stream draw order, longest-common-subsequence) now **excludes Figure MCIDs** — role-mapped figures included (Excel's `Diagram → Figure`), captions nested inside figures still compared as text — because exporters paint images by z-order, which carries no reading-order information, while text paint order at least correlates. Displaced TEXT deducts exactly as before (test-pinned), and stored reports from before this release lack the new figure census and keep the legacy all-MCIDs comparison until re-analyzed.

### Notes

- The same order form's Table Markup finding was verified TRUE and stands: its 8 `<TH>` cells (a two-way header table — header row plus row headers) genuinely carry no `/Scope` and no `/Headers`, the one configuration where header association is ambiguous for assistive technology. Acrobat's built-in checker doesn't test Scope, which is why files like this arrive believed to be "100% accessible". The technical explainer's reading-order scoring description was also rewritten — it still described a pre-fidelity 20%-band model that no longer exists. Verified against the reported file (Reading Order 90 → 100; overall stays 89 on the genuine table finding) with no change to the other two 2026-08-17 incident files. Tests 2,319 → 2,325 (API 1,202 / web 1,074 / CLI 49).

## [1.80.0] - 2026-08-17

### Fixed

- **Multi-file results are now a visible scoreboard — resolving "I don't see the second tab."** User report: dropping two files appeared to show only the first file's report. Both results were in fact rendering; the inactive tab was styled as small muted text on a transparent gradient, visually indistinguishable from disabled chrome, while the Reset/Export cards and the giant grade circle below pulled the eye. The batch tab bar is now a **scoreboard of per-file report cards** (`BatchFileSwitcher.vue`): each card shows a grade ring in the grade's own color — a miniature of the report hero — plus the score out of 100 and the filename, with honest labels for errored ("Couldn't analyze") and cancelled files. Every card, active or not, carries full card chrome; the active card is raised. The "All N files processed" message is the scoreboard's own header now, replacing the separate dismissible green banner — the element that announces the reports is the element that switches between them.
- **The dropzone enforces the five-file limit its copy has always advertised.** The label said "up to 5 files, max 25 MB each"; the code capped at 3, so dropping four or five files hit "Maximum 3 files allowed" under a label promising five. The limit is now 5. Client-side batch concurrency stays at 2, matching the server's analysis semaphore — more files queue, they don't run hotter.

### Notes

- Frontend-only: the same per-file calls to the existing `/api/analyze` endpoint; no new routes, parameters, or dependencies. Pinned by 13 new tests including a page-wiring pin (the index page renders the switcher; the old inline tablist and banner are gone) and a copy-matches-limit pin on the dropzone. Verified in a real browser with five files, light and dark themes, including card switching. Tests 2,307 → 2,319 (API 1,196 / web 1,074 / CLI 49).

</details>

<details>
<summary><strong>v1.79.0 → v1.70.0</strong> (2026-08-17 → 2026-08-13) — click to expand</summary>

## [1.79.0] - 2026-08-17

### Fixed

- **The font-embedding check now flags only fonts actually used to display text — resolving two classes of false positive where Adobe's preflight passes a file this tool marked down.** User reports (two files, both "Adobe gives this a thumbs up"): a newsletter scored 89 for a non-embedded ArialMT whose every use in the content stream paints exactly one space character — word processors emit inter-run whitespace in the paragraph's default font, and a space paints no glyph and extracts from the document's encoding tables, not the font program, so it cannot garble anything. A set of meeting minutes was flagged for three non-embedded fonts that exist only as styling metadata in the structure tree (`/ADBE_FT-Style` attribute entries) — leftovers of Acrobat's **own** remediation, which had re-embedded every font the pages actually use; no content stream can select them. The check previously counted every `/FontDescriptor` object in the raw file; it now runs a two-stage census matching how Adobe Preflight (and the PDF/A / PDF/UA embedding rules) evaluate "fonts used for rendering":
  - **Reachability (qpdf):** a descriptor counts only when a font in a `/Font` resource dictionary — pages, form XObjects, annotation appearances, AcroForm `/DR`, with Type0 `/DescendantFonts` chains and indirect dictionaries resolved — references it. Orphaned descriptors and structure-tree-metadata leftovers are excluded, and the reported font census now matches `pdffonts`.
  - **Usage (pdfjs):** a new content-stream signal records which fonts paint at least one visible, non-whitespace glyph (text in invisible render mode 3 — the OCR text layer, which the PDF/A rules also exempt — doesn't count). A reachable non-embedded font that never displays visible text no longer caps the score; the report says so honestly, per font ("NOT embedded (never displays visible text — no impact)") and in the summary, while the font census stays factual. The Adobe-parity character-encoding rule applies the same evaluation.

### Added

- **The landing-page announcement banner now carries a standing "What's New" heading** (user request, matching the fleet site's banner) — the entry text alone read as static site copy, so visitors didn't realize it described a recent change.

### Notes

- Fail-safe by construction: the exemption applies only when the usage census is present and complete — stored reports from before this release (which lack the new signals) regrade under the legacy behavior, and a text run whose font pdfjs cannot resolve disables the exemption entirely, so an unknown font errs toward flagged, never toward silently passing. The exempt-path wording deliberately never contains the phrase "non-embedded font", which the action plan uses to select its "Embed the fonts" step — an exempt file can no longer be told to embed harmless fonts (pinned by test). Because the fix changes the analyzer's extracted signals rather than the scoring model, **previously stored reports keep their old finding until the file is re-analyzed** (`POST /api/audit-url` with `force=true`); read-time regrading alone cannot apply it. Verified against both reported files: the meeting minutes rise from 89/B to 100/A; the newsletter's Text Extractability rises from 85/Minor to 100/A (its overall score stays 89 due to an unrelated table-markup finding). Tests 2,288 → 2,307 (API 1,196 / web 1,062 / CLI 49).

## [1.78.1] - 2026-08-16

### Fixed

- **`POST /api/audit-url` dedup hits now regrade the stored report before answering — a cached score can no longer disagree with the report page it links to.** Operator report (fleet-inventory screenshots): the fleet table said F/30 while the linked report page said 47/100 — and F/19 beside a page saying 38/100. Cause: the endpoint's content-hash dedup branch returned `strict.score` exactly as stored on the original audit date, while the `reportUrl` in the **same response** serves through `/report/:id`, which has regraded stored reports to the current scoring model on read since v1.58.4 — one response, two eras of scoring. Every consumer that re-checked an unchanged file — the fleet-audit tool's re-runs above all — republished pre-rework scores beside links showing current ones. The dedup branch now applies the same `regradeStoredReport` before extracting the scalar pair, so fresh audits, cached answers, and report pages state one number.

### Notes

- Pinned by a wiring test that invokes the real route handler against the real stored payload of the report that exposed it ("2006 Annual Report.pdf", stored 30/F on 2026-05-21 → 47/F under the current model, matching production's served value). Stored rows stay byte-identical — the regrade remains a read-time derivation. Fleet inventories keep their own local score caches: after deploying, clear the fleet tool's cache (`~/.filecap/audit-cache.json`) and re-run its score refresh (without `force` — every re-check is a cheap dedup hit) to republish corrected numbers. Tests 2,287 → 2,288 (API 1,178 / web 1,061 / CLI 49).

## [1.78.0] - 2026-08-16

### Added

- **"About this document" card: the stored document metadata now shows where the fix steps are read.** Operator request (with screenshot): show the document metadata — source file type (Word, InDesign, etc.), date authored, "everything in the metadata so the fix steps make sense," in both views. The Visual view gains an About-this-document card between the WCAG verdict strip and the action plan showing every field the file records about itself — Source Application, PDF Producer, PDF Version, Page Count, Author, Subject, Keywords, Created, Last Modified, Encrypted (Title / Creator / Language / counts for Word, PowerPoint, and Excel uploads) — with an italic "Not set" where the file is silent, and a plain "This file doesn't record which program made it or when it was created" when there is no metadata at all.
- **A tie-in line names which app the fix steps target, and why — in both views.** An InDesign-made PDF reads "The fix steps in this report are written for Adobe InDesign because this document records it as its source application"; a Word-made PDF gets the Word equivalent; an unknown or missing creator gets the honest fallback ("…the most common source — if you know this document was made in a different program, make the same fixes there"); Word/PowerPoint/Excel uploads are told the uploaded file itself is the source. The Detailed view's existing Document Metadata panel carries the same line.

### Changed

- The metadata field inventory and date formatting moved to a shared util (`apps/web/app/utils/documentMetadata.ts`) consumed by both views, so the two surfaces cannot drift. The plan's InDesign detection is now exported as `isInDesignCreator` and shared with the tie-in line — a test pins that the card and the plan can never name different apps.

### Notes

- The Visual view's zone order is now hero → tiles → verdict → about-document → plan (pinned by the DOM-order test). Tests 2,271 → 2,287 (API 1,177 / web 1,061 / CLI 49).

## [1.77.0] - 2026-08-16

### Added

- **InDesign-aware fix steps: a PDF that says it was made with Adobe InDesign now gets InDesign instructions on the action plan's source route.** Operator report: "Many of the annual reports were made with InDesign — not Word," and every source-document route was written for Word menus (`File → Save As → PDF → Options…`) that an `.indd` author cannot follow. The analyzer has always stored each PDF's Creator metadata (shown as "Source Application" in the Detailed view); `buildActionPlan` now takes that creator, and when it matches InDesign the source route renders as "Easiest — fix the InDesign file, then re-export" with the real InDesign workflow per category: "Create Tagged PDF" on export, Paragraph Styles → Edit All Export Tags for headings (H1–H6), Object → Object Export Options → Alt Text, the Articles panel (plus anchored objects) for reading order, Table → Convert Rows → To Header, TOC-generated PDF bookmarks, File → File Info title with the export dialog's Language / Display Title settings, Buttons and Forms descriptions for form fields, and font-license guidance for embedding. All 11 PDF plan entries and all three `text_extractability` failure-mode variants carry the InDesign steps.
- **Detection fails safe.** Only a PDF whose stored Creator matches InDesign (any era, any case — "Adobe InDesign CC 2019" included) swaps the route. Word-made PDFs, scans, missing metadata, and old stored reports keep today's copy byte-for-byte — pinned by a routes-deep-equality test. OOXML uploads ignore the creator entirely (the upload IS the source). The Acrobat route is untouched.

### Changed

- **The fix-step version note now names InDesign.** Every InDesign menu path was verified 2026-08-16 against Adobe's current InDesign help ("Accessible PDFs", last updated June 2, 2026, and its linked task pages; current version InDesign 2026 / 21.4.x); `FIX_STEPS_WRITTEN_FOR` says so, and `docs/fix-step-accuracy-2026-08.md` gained the full InDesign path table for the next accuracy pass.

### Notes

- Wired and pinned on all three surfaces that render fix routes — the Visual action plan, the printable plan (source-scan: its `window.open` flow can't run in tests), and the HTML export (whose `ReportResult` type gained the optional `pdfMetadata`). The remediation receipt consumes only step titles/whys, so it needed no wiring. Completeness is enforced: every plan entry with PDF source steps must carry InDesign steps, and none of them may mention Word menus. Tests 2,260 → 2,271 (API 1,177 / web 1,045 / CLI 49).

## [1.76.0] - 2026-08-15

### Changed

- **Analytics now count routes, not files: `/remediate/<jobId>` and `/report/<id>` report to Plausible as `/remediate` and `/report`.** Operator report (dashboard screenshot): every remediation job registered its own single-visit page, so Top Pages was filling with per-file UUID rows — "the /remediate route is all that matters, not each individual file." The snippet switched from Plausible's stock auto-tracking `script.js` to `script.manual.js`, and a new client plugin (`plugins/plausible.client.ts`) sends one pageview per route change built as origin + `analyticsPagePath(route.path)` — a pure normalizer that collapses the two per-file routes and passes everything else through.

### Security

- **Query strings no longer reach the analytics server at all.** The stock script includes the full `location.href` in its event payload — on a remediation result page that meant the one-time download token (`?t=…`) was being sent to the (ICJIA-owned, but separate) analytics server. The reported URL is now built from the route *path* only, so no query parameter of any page can leave with the beacon. Data-retention policy **v1.7 → v1.8** (§ 14 entry; § 8a and § 9 now state the generalization).

### Notes

- The `/report/<id>` collapse follows the same rationale (shared-report links are per-file hashes); per-report visit counts are no longer distinguishable in the dashboard — say the word to revert that half if per-report visibility was wanted.
- CSP, `ANALYTICS` config contract, data-domain, and the no-SRI decision are all unchanged; `script.manual.js` keeps Plausible's own localhost exclusion, so the dev snippet stays unconditional.
- Pinned by `analyticsUrl.test.ts` (new) and a strengthened `plausibleAnalytics.test.ts` (manual script pinned, plugin sends normalized paths and never `location.href`/query). Tests 2,255 → 2,260 (API 1,177 / web 1,034 / CLI 49).

## [1.75.4] - 2026-08-15

### Changed

- **Accuracy-and-absoluteness pass over the source-document guidance.** Operator direction, starting from one sentence and applied to the whole `SourceDocumentNotice` component: "the PDF inherits that structure automatically and no remediation is needed" promised too much — it now reads "…exported with tagging turned on, the PDF carries that structure with it, and **in most cases** no further remediation is needed — re-check the exported PDF here to confirm." The same standard applied to the component's other claims: the Word/PowerPoint/Excel variants no longer say *any* exported PDF inherits structure *automatically* (only an export with tagging on does, and they now say so); the Office accessibility-checker tips no longer claim it "finds and fixes **most** issues" (it "finds many common issues and offers fixes" — this product's own automation-limit stance is precisely that automated checkers don't catch most of the job); and "the **#1 cause** of remediable PDFs **we see here**" — a statistic this tool does not collect — became "the classic cause of PDFs that need remediation," here and in the remediation page's source-first explainer.

### Notes

- Copy only; menu paths unchanged. Pinned by two new assertions blocks in `SourceDocumentNotice.test.ts` (the hedge is present, the absolute inherit/most-issues/#1-cause claims are absent in all four variants). Tests 2,253 → 2,255 (API 1,177 / web 1,029 / CLI 49).

## [1.75.3] - 2026-08-15

### Changed

- **The failed-remediation card now leads with the source-document route.** Operator direction: remediating a finished PDF — with this tool or any other — is always the last resort, and the easiest path to an accessible document is fixing the original Word/PowerPoint/InDesign/Google Docs file, re-exporting to PDF with tagging on, and re-auditing. The card's "Recommended next step" became two ordered steps — source first, Acrobat Pro as the no-source fallback (verified current + classic menu paths unchanged) — and the failed state now also renders the `SourceDocumentNotice` card with its per-app source-document steps, previously shown only on success. The card also gains the fix-step version note, per the standing rule that every card showing Acrobat menu paths carries it.

### Fixed

- **The "common reasons" list no longer claims scanned content is a common failure cause.** A scanned PDF scores 0 before and after tagging, and a 0→0 delta passes the worker's net-gains-only regression guard — so scanned files normally *complete* with a low score rather than fail. The list now names the real failure paths: an already-tagged PDF the re-tagging would have made worse (the attempt is discarded rather than serve a worse file), layouts the automatic tagger mis-reads, files the preparation/validation steps can't safely process, and the processing time limit.

### Notes

- Pinned by `remediationFailedCard.test.ts` (source route ordered before the Acrobat route, the scanned claim's absence, the version note, and the notice rendering on failure). Tests 2,245 → 2,253 (API 1,177 / web 1,027 / CLI 49).

## [1.75.2] - 2026-08-15

### Changed

- **The automation-limit band's headline now says "Even a high score is not a guarantee" (was "perfect score").** Operator wording call: the band appears for A *and* B grades, so "high" states the actual trigger where "perfect" overclaimed it. Swapped on every live surface the headline renders — the band component (both report views and the remediation cards), the downloaded HTML report, the printable plan, and the landing-page announcement (edited in place, same id — a one-word tightening shouldn't re-show a dismissed banner) — plus the README feature description. Dated records (CHANGELOG, §10 audit history, README §Security history) keep their original wording, append-only as always.

### Notes

- Copy only; the `shouldShowAutomationLimit` predicate, thresholds, and layout are untouched. Test pins updated to the new phrase across both suites that quote it. Tests unchanged at 2,245.

## [1.75.1] - 2026-08-15

### Fixed

- **The "← Back" button no longer overlaps the page eyebrow on /technical-details and /data-retention.** User-reported (screenshot): the Back link rendered on top of "TECHNICAL DETAILS" / "POLICY · V1.7". A Tailwind v3 idiom broke silently in the Tailwind v4 upgrade: the back nav used `-mb-4` to tighten the `space-y-10` section gap to 1.5rem, which worked in v3 (space-y set `margin-top` on the *next* sibling and the negative margin collapsed against it) but not in v4 (space-y sets the margin on the nav *itself* through a zero-specificity `:where()` selector, so the real `-mb-4` class replaces it outright — net −1rem, pulling the header up over the button). Both navs now state the intended gap directly (`mb-6`); a repo sweep found no other negative vertical margins under `space-y` containers.

### Notes

- Pinned by `backNavSpacing.test.ts` (both pages, with the v3→v4 mechanism documented in the test). Verified visually on both pages before and after.
- No behavior, storage, or dependency change. Tests 2,239 → 2,245 (API 1,177 / web 1,019 / CLI 49).

## [1.75.0] - 2026-08-15

### Fixed

- **The "Make the text readable by screen readers" step no longer catastrophizes a font-embedding advisory.** A user-reported fact sheet (`controls/ARIFactSheet-SFY26-20260427T20572257.pdf`, 60/D) has fully extractable text (5,447 characters) and a proper tag structure — its only text-layer flag was three non-embedded fonts, a Minor 15-point cap — yet the action plan presented the scanned-document copy ("some or all of this document is a picture of text") with OCR steps that would have been wrong to follow. One category id (`text_extractability`) covers four distinct problems; the plan step now picks its copy by the failure mode the analyzer actually found: non-embedded fonts on a clean text layer get a font-embedding step ("Embed the fonts so the text stays correct everywhere", with a why that says outright the text itself is readable), a missing or empty tag tree gets a tagging step, a security setting that denies assistive-technology access gets a security-settings step, and a genuinely scanned document keeps the original OCR copy. Detection keys on finding strings the analyzer has emitted verbatim into every stored report; unrecognized findings (old reports, other formats) keep today's copy, so a failed match can only reproduce previous behavior. Menu paths reuse strings already verified in the 2026-08 fix-step accuracy pass. **Scoring is untouched** — Minor is correct for a fonts-only advisory, and a document whose text truly cannot be read still scores 0 overall.

### Changed

- **Remediation results now match the audit findings: every flagged category states what the automatic pass did — or could not do.** Reproduced on the same fact sheet (60/D → 77/C after remediation): a category the pass could not improve (text extractability, 85→85) appeared only inside a severity list whose three visible findings were all positive statements — the actual font problem never rendered and nothing said "unchanged" — while reading order (65→85) was listed under BOTH "Fully fixed" and "Minor issues still outstanding". Every category flagged before or after remediation now gets exactly one disposition — *fixed*, *improved — not fully fixed*, **no change**, *got worse*, or *newly flagged after tagging* — with its before → after scores; unchanged rows state in words that the automatic pass could not improve them. Still-flagged rows carry the same plain-language step copy as the audit report's action plan (same builder, including the new failure-mode variants), so the two surfaces name each finding identically. "Fully fixed" now means the severity actually cleared, not "scored ≥ 80". The dispositions live in a pure, unit-tested module (`apps/web/app/utils/remediationOutcome.ts`) whose fixtures are the real remediation pipeline run on the reported file.

### Notes

- The remediation page's per-category Acrobat hint for text extractability now also covers the non-embedded-fonts case (Fonts tab + Preflight → Fix → Embed missing fonts).
- Preserved and re-verified: outstanding issues stay open by default, the download block's placement, the fix-step version note, and the shared publish verdict.
- Full writeup: `docs/remediation-results-and-text-extractability-copy-fix.md`.
- Tests 2,214 → 2,239 (API 1,177 / web 1,013 / CLI 49).

## [1.74.1] - 2026-08-14

### Changed

- **The "Even a perfect score is not a guarantee" warning got louder and moved up — the words are unchanged.** Operator feedback: the band works and the wording is fine, but non-technical managers stopped reading at the green "Excellent — ready to publish" line and never reached it — and this warning "is probably the most critical thing we can add". Two escalations: the band's headline now sits in a **solid amber header bar** (filled amber-400 with black text, ~10:1 contrast in both themes — the loudest element on the page after the grade itself), and the band moved **above the fix-progress meter**, directly under the verdict line, in both report views and the remediation cards — so the reassuring parts of the page cannot be reached without passing the warning. The downloaded HTML report's band leads with the same filled header. The compact lower-grade reminder, the printable plan's box, and all copy are unchanged.

### Notes

- Position and the filled header are test-pinned in both heroes (`automationLimitBand.test.ts` — band index precedes "Fix progress" in the rendered output).
- No behavior, threshold, storage, or dependency change. Tests 2,210 → 2,214 (API 1,177 / web 988 / CLI 49).

## [1.74.0] - 2026-08-14

### Added

- **The printable action plan now links every WCAG rule — with the address written out for paper.** On the operator's request: a printout can't click, so each criterion's W3C address should be printed for someone to type out. Every criterion in the plan is now a real link — the "Meets: WCAG 2.4.2 Page Titled" references on each fix step link to their W3C "Understanding" pages, the "Not checked by this tool at all" list links each criterion from the server's own per-criterion URL, and the footer adds "The full standard: WCAG 2.2 Level AA quick reference". In the browser-tab preview the links are clickable; on paper, the print stylesheet's existing `a[href^="http"]::after` rule writes each address out in full parentheses after the link text — no new print machinery.
- **The criterion→slug table moved to `@file-audit/shared`** (`WCAG_UNDERSTANDING_SLUGS` + `wcagSlugFor`), and the analyzer's conformance gate now imports it instead of holding its own private copy — one source, so the printed links and the API's conformance links can never drift apart. A criterion with no known slug falls back to the version's quick-reference page, exactly as the gate always has.

### Notes

- The address on a stored report's "not assessed" entry is attacker-controlled JSON on the shared page, so it passes `safeHttpUrl` before rendering — a non-http(s) address is dropped, not linked or printed (test-pinned, alongside a test that old callers passing no link options keep producing a link-free plan).
- The printable page remains fully standalone: `href` attributes load nothing, and the no-scripts/no-network tests still pass.
- No announcement banner — the "not a guarantee" banner from v1.73.0 stays up; this improvement is visible the next time anyone prints a plan.
- Tests 2,203 → 2,210 (API 1,177 / web 984 / CLI 49).

## [1.73.2] - 2026-08-14

### Fixed

- **Documentation-accuracy pass for auditors: every surface describing the scoring model now describes the CURRENT model.** Prompted by an operator review of the landing-page stat tiles. Four surfaces still described the pre-v1.58.3 renormalization — "categories that don't apply are excluded and the remaining weights renormalized" — which the scorer has not done since v1.58.3 (a non-applicable category counts as passing and keeps its weight; only not-assessed checks sit outside the score). Corrected in the technical-details explainer (section retitled "Categories That Don't Apply", with the removal's history stated), the site-wide scoring-rubric panel (two sentences), the report-page MethodologyCard (all four per-format paragraphs, which now also distinguish "no equivalent for this format" / "always Not Assessed" / "doesn't apply to this document"), and `llms.txt`/`llms-full.txt`.
- **The v1.58.x cap is now described by its actual mechanism** on /technical-details: the SCORE is capped by the worst open finding (Minor 89 / Moderate 79 / Critical 69, since v1.58.2) and the letter follows the score — the old text said "the letter is capped" (the interim v1.58.0 model whose correction cost three releases).
- **v1.73.1's README category recount is reverted as itself miscounted.** It changed "nine WCAG-aligned categories" to "up to ten", counting displayed category rows; the product's established basis (llms.txt, MethodologyCard, the landing tile) counts SCORED categories — 9 for PDF and PowerPoint, 8 for Word, 7 for Excel — with always-"Not Assessed" placeholder rows shown on top (which is where PDF's 10 rows come from). The README now states the scored basis with per-format numbers, and the landing tile's "9" carries a source comment so the same recount cannot happen a third time.

### Verified (no change needed)

- The landing stat tiles' operational claims were verified against code, all accurate: the remediation pipeline is qpdf → OpenDataLoader → veraPDF with a job-failing no-regression guard (`remediate.ts` fails the job if the overall or strict score drops); uploads use multer memory storage; remediated outputs are deleted on first download or the 30-minute `OUTPUT_TTL_MS`, with `deleteAndVerify`/`verifyAbsent` recording `output_deleted` and fs.stat-backed `verified_absent` lifecycle events; the audit trail (audit_log + remediation_events) has held no identity columns since v1.68.0.
- One tile updated for completeness rather than error: the "No AI, no third-party APIs" tile (last touched at v1.18.0, before analytics existed) now scopes itself to "every audit step" and discloses the self-hosted Plausible page-view counter, matching § 8a's qualified claim from v1.72.0.

### Notes

- No behavior change anywhere: prose, one tile link, versions, and this paperwork. No announcement banner — nothing changes for a visitor's use of the tool; the corrected pages are themselves the record.
- Tests 2,203 → 2,203.

## [1.73.1] - 2026-08-14

### Added

- **Humans stay in the loop at every grade: the score display is never silent about the human half.** v1.73.0 scoped the full "Even a perfect score is not a guarantee" band to the grades that look done (A/B). This release adds the other half of the rule — *always remind, no matter the grade*: every C/D/F (or unknown/junk) grade now shows a compact one-line reminder in the same spot instead — "Whatever the grade, automated checks are only part of the job — a person still has to review this document" — linking to "Still worth checking by hand" where the checklist exists. The two forms live in the same self-gating component, so no score display can render without one of them. The HTML export gains the same one-liner below the threshold, and the share email's qualifier is now deliberately unconditional (a test asserts no grade gate can creep back in). The printable plan already reminded at every grade via its footer.

### Changed

- **The word "strong" is retired from every live surface, per the operator's voice preference.** Seven strings, no logic: the v1.73.0 landing banner and § 10 entry now say "high score" / "high grade (A or B)"; ScoreCard's conformance body says "a high mark overall" and its verdict line "a good structural signal"; the PDF/UA verdict's reassurance reads "and it's high"; and the CLI fleet summary reads "High accessibility compliance" / "maintain this high standing". Dated audit-history records keep their original wording — they are append-only compliance records — and `<strong>` HTML emphasis tags are unaffected (markup, not voice).
- README accuracy: the score description said "nine WCAG-aligned categories"; the count varies by file type (ten for PDF and Word, nine for PowerPoint), so it now reads "up to ten … depending on file type".

### Notes

- v1.73.0's banner and § 10 wording were corrected in place rather than annotated: v1.73.0 was tagged but never deployed, so no visitor or auditor ever saw the original phrasing — this entry is the disclosure.
- Verified on request: the automation-limit band's "N WCAG criteria on this document were never machine-checked at all" count is computed per document from the audit's own conformance verdict (`notAssessed.length`), and no surface — band, banner, § 10, README — hardcodes a number. The 9 shown in the release screenshots was the live value for the control PDF (contrast + five universally-unassessed criteria + three WCAG 2.2 form criteria, since that document contains a form); other documents correctly show their own counts.
- No route, storage, retention, or dependency change. Tests 2,201 → 2,203 (API 1,177 / web 977 / CLI 49).

## [1.73.0] - 2026-08-14

### Added

- **The score now states its own limits, visually: an unmissable "Even a perfect score is not a guarantee" band under every good-looking grade.** Accessibility remediators keep having to explain the same thing about automated checkers: a 100 does not mean the document is accessible — it means the document handles the signals automated tests can measure, and it is in good shape; whether it actually works with a screen reader is a judgment only a person can make. The report already said this in prose ("Still worth checking by hand", the caveat box), but nothing said it *at the score*, which is exactly where a reader decides they are done. A new amber band (`AutomationLimitBand.vue`) sits directly under the score in both report views, splitting the job into two halves: **Automated checks — ✓ Done, this score** beside **Human review — ◯ Always still required**, the second drawn with an open dashed border (work that never closes automatically). It names what only a person can confirm — alt text that describes each image, headings that match their sections, a reading order that makes sense, a screen-reader pass — and reports the document's own count of WCAG criteria never machine-checked at all, linking to "Still worth checking by hand" where that list lives.

- **Shown only where the grade looks done: any grade over a 79 (A and B).** Under the severity caps, 80+ means the worst automated finding was Minor or nothing — exactly when a reader closes the tab satisfied. A C/D/F report already leads with an action plan full of work, so the band would be noise there; the ManualReviewCard still covers the human half on every report at every score. One predicate (`shouldShowAutomationLimit` in `utils/automationLimit.ts`) gates every surface, and the band gates *itself* on the same displayed grade shown above it, so no mount can forget the rule and the two report views can never disagree.

- **The message travels with the score.** The same warning appears on the remediation before/after score cards, as a dashed box directly under the `Grade A · 100/100` line of the printable action plan, as a band under the downloaded HTML report's hero, and as a one-line qualifier after `Score: N/100` in the share email — each gated by the same predicate.

### Notes

- **Deliberately no percentage.** The band never quotes an "automated tools catch ~30% of issues" industry statistic: any figure out of 100 beside a letter grade is read AS the grade no matter its label (the v1.58.1 lesson), and a canned statistic would be someone else's number about someone else's tool. The band's only number is this audit's own count of never-machine-checked criteria, and a test asserts no `%`, `/100`, or "of 100" can ever appear in it.
- A report without a conformance block (forged or legacy shared JSON) gets no count claim rather than a fabricated "0 criteria" — null and zero are different statements. Junk grades in forged reports fail closed to hidden.
- ReportGradeHero's grade label now carries `data-testid="grade-label"`; the page-audit "no publication clause" test asserts on that element (its old whole-hero em-dash scan tripped on the band's legitimate em-dashes).
- Tests 2,175 → 2,201 (API 1,177 / web 975 / CLI 49).

## [1.72.0] - 2026-08-14

### Added

- **Privacy-friendly page-view analytics: self-hosted Plausible, and the CSP's first — and only — external origin.** Every page now carries the standard Plausible snippet (`<script defer data-domain="audit.icjia.app" src="https://plausible.icjia.cloud/js/script.js">`), injected from `nuxt.config.ts`. The instance is Plausible running on ICJIA's own DigitalOcean droplet (`plausible.icjia.cloud`) — no commercial analytics provider, ad network, or tracker is involved, and the visitor's browser reports directly to that server; the audit application never receives or forwards the data. Plausible is cookie-free by design: per view it records the page URL, referrer, browser and OS family, device type, and country/region — never a stored IP address or user-agent — and it links one day's views with a salted hash that rotates every 24 hours, so activity cannot be connected across days or sites ([how Plausible approaches privacy](https://plausible.io/privacy-focused-web-analytics)).

  The wiring is centralized in a new `ANALYTICS` block in `audit.config.ts`, read by both consumers so they cannot drift: `nuxt.config.ts` builds the script tag from it, and `buildCspHeader` allows the origin in **both** `script-src` and `connect-src`. The two-directive contract matters because missing either fails silently — without `script-src` the script never loads; without `connect-src` it loads but the browser refuses every `/api/event` POST. Setting `ANALYTICS.PLAUSIBLE_HOST` to `""` removes the snippet and the CSP allowances together. The nonce-based `script-src` discipline is unchanged: still no `'unsafe-inline'`, and a new assertion pins the Plausible origin as the only `scheme://host` source in the entire policy, so a second external origin cannot ride in quietly.

  Because this is the first time anything about a *visit* leaves the page, the data-retention policy moves to **v1.7**: § 7 gains a retention row for the analytics store, § 8's "never stored" analytics and fingerprint bullets are reworked to name what the counter does collect, § 8a's "No AI services, analytics, or trackers receive data" verification row is qualified (dated 2026-08-14) rather than silently left overclaiming, § 9 describes the safeguard with a link to Plausible's privacy page, and § 14 records the change. A landing-page announcement discloses it to visitors, and the README documents it in the Tech Stack and Security sections.

### Notes

- New `plausibleAnalytics.test.ts` pins the three silent failure modes: the snippet is built from `ANALYTICS` rather than a hardcoded copy that could drift from the CSP; `data-domain` equals `DEPLOY.PRODUCTION_URL`'s hostname (the self-hosted instance discards events for any site it doesn't know); and the origin is https with no trailing slash, since it is used verbatim in both the CSP and the script URL.
- `/status` remains JavaScript-free — the snippet rides the Nuxt app head, and `/status` is rendered by its own Nitro route that never loads it (its existing no-`<script>` test still passes) — so uptime-monitor traffic is not counted.
- No server or nginx change is needed to deploy this: the beacon goes browser → `plausible.icjia.cloud` directly and never transits this application or its proxy.
- **Deliberately no `integrity=` (SRI) attribute on the snippet, on the record:** the self-hosted `script.js` is a rolling file that changes whenever the Plausible server is upgraded, so an SRI hash would silently kill analytics at the next upgrade — precisely the failure mode the new tests exist to prevent. SRI is for immutable, versioned URLs on infrastructure you don't control; this origin is ICJIA's own droplet, in the same trust domain as the site, and the CSP still confines what any loaded script may contact. If that trade-off is ever revisited, the right alternative is Plausible's same-origin proxy pattern (serving the script through this site's own nginx), which removes the external origin entirely.
- First release to ship the 2026-08-13 `DEPLOY.NGINX_CLIENT_MAX_BODY_SIZE_MB` contract pin and `deployLimits.test.ts` (`b52e84c`, documented under v1.70.0's corrected deploy note below).
- Tests 2,163 → 2,175 (API 1,177 / web 949 / CLI 49).

## [1.71.0] - 2026-08-13

### Added

- **Every rate-limit rejection is now logged, and a rejected privileged token says so on the caller's first request.** On 2026-08-12 a fleet-audit run was reported as the audit server being "offline". It was not: the host had been up four days, both PM2 processes 29 hours with zero unstable restarts, no OOM kills in seven days, and nginx had logged no 5xx or upstream error all day. The run was simply calling `/api/audit-url` with no privileged token, sat in the anonymous tier (500/hour, 100/min), and spent its wall-clock honoring `Retry-After` — which from the client side is indistinguishable from a dead server.

  What made it expensive to diagnose is that nothing recorded it. This site's nginx vhost sets `access_log off`, and the limiters rejected silently, so the single most useful fact had to be reconstructed from process uptime and an absence of errors. `rateLimiter.ts` now emits one line per 429 — `[rate-limit] 429 limiter=… tier=… auth=… path=… limit=N/Ns` — wired into all five limiters (`analyze`, `global`, `reports`, `remediationStatus`, `status`) through a shared `loggedHandler`. `authOutcome()` distinguishes a **wrong** token from an **unconfigured server**: both silently degrade to the anonymous tier and were previously indistinguishable. `tokenAuditMiddleware` is mounted ahead of `globalLimiter` so a misconfigured client is named on its first request rather than only once it has been throttled, rate-limited to one warning a minute so it cannot flood the log.

  **No identifiers are logged** — no IP, no `Authorization` value, no user agent. The service stores no identity (v1.68.0) and the limiter buckets hold IPs in memory only; a log file is disk, and writing them there would contradict § 14. A test named _"NEVER writes the caller's IP or the token value to the log"_ guards it.

- **`/status` reports whether the privileged rate-limit tier is armed, so losing the token pages instead of going unnoticed.** New payload field `privileged_tier: "on" | "off"`. When `off`, `"privileged_tier"` joins the `degraded` array and the top-level status becomes `degraded` — so the **existing** UptimeRobot keyword alert on `degraded` fires with no new monitor and no new keyword.

  The failure it catches is real and silent: the token reaches the API only through the process environment (`ecosystem.config.cjs` reads `process.env.API_PRIVILEGED_TOKEN || ""`, sourced from `/etc/environment`, which PAM loads for **login** shells). A PM2 resurrect from a non-login shell after a reboot is enough to lose it, at which point `isPrivilegedRequest` fails closed, every caller is forced anonymous, and the weekly fleet audit quietly drops from 5,000/hour to 500/hour. Nothing else on the page moves — engines, database, disk and backup all stay green.

  Deliberately **not** a core failure: it stays HTTP 200, matching `disk` and `backup`. The service can still audit perfectly well; it is the fleet integration that loses its headroom, and a 503 would take the public tool down over it. Wired into **both** verdict paths (`getStatus` and `getHealthSummary`) with a test asserting the two agree — a card wired into only one surface has shipped here before. Privacy: on/off only, never the token, a prefix of it, its length, or a hash; added to the `statusPrivacy.test.ts` top-level allow-list deliberately.

### Notes

- **The rate limiter itself is unchanged.** No limit, window, or tier was altered. v1.70.0 already recorded that the two-tier system was correct and simply had no token configured; this release makes that state visible rather than adjusting it.
- **Companion change in the fleet client** (`icjia-fleet-audit` v1.41.0, separate repository): `AUDIT_ICJIA_TOKEN` is read from the environment, falling back to `~/.filecap/secrets.json`; the tier is announced at run start; and the retry layer now tallies 429s and total wait, reporting them at end of run so a throttled run reads as throttled rather than as a broken server.
- Three existing test files now set `API_PRIVILEGED_TOKEN` in setup. Without it they would assert the shape of an unhealthy service, and unrelated backup and disk assertions would fail for a reason that has nothing to do with backups or disks.
- Tests 2,145 → 2,163 (API 1,170 / web 944 / CLI 49).

## [1.70.0] - 2026-08-13

### Changed

- **The upload / fetched-file size cap rises from 15 MB to 25 MB** (`ANALYSIS.MAX_FILE_SIZE_MB`). The ICJIA fleet audit graded 1,966 PDFs on 2026-08-12/13 — its first complete pass since 2026-07-02 — and this cap refused six of them with HTTP 413. All six are legitimate published agency documents: a 17.3 MB budget-committee packet, a 20.9 MB HR newsletter, two ILFVCC protocol documents (17.5 / 18.5 MB), and two drone reports (49.4 / 59.7 MB). The boundary the run measured was exact — largest file graded 14.3 MB, smallest refused 17.3 MB.

  25 MB clears four of the six and holds worst-case buffer memory at `2 × 25 = 50 MB` under the unchanged `MAX_CONCURRENT_ANALYSES: 2`. It deliberately stops short of the 49.4 / 59.7 MB reports: admitting those needs a ~64 MB cap, which is past the 50 MB `audit.config.ts` already warns about on a 4 GB droplet, and a 60 MB PDF is its own accessibility problem rather than a reason to raise a shared server limit.

  Updated in every place the value is asserted or displayed: `audit.config.ts`, the hardcoded `MAX_FILE_BYTES` in `bulk-from-inventory.ts`, `DropZone.vue` (client check + copy), `technical-details.vue`, the data-retention sections (02, 09), `llms.txt` / `llms-full.txt`, the README limit tables and memory-exhaustion calculation, and three `components.test.ts` assertions (including the oversized-file fixture, which was a 16 MB file and would have passed under the new cap).

  **Deploy note:** nginx `client_max_body_size` lives in the Forge config, outside this repo, and must be at least **60 MB** on the `location /api/` block, or the proxy will reject uploads before they reach the API.

  > **Corrected 2026-08-13 — this note originally said 35 MB, and that figure is wrong.** It was derived from the 25 MB audit cap plus 10 MB of headroom, overlooking `REMEDIATION.MAX_FILE_SIZE_MB`, which is **50 MB** — deliberately double the audit cap, because remediation handles annual reports and multi-section dossiers. Acting on the 35 MB figure narrowed the proxy the same day and broke every remediation upload between 35 and 50 MB with a 413 from nginx: a live feature failing in production, with a green test suite and nothing in the application logs, because a request the proxy rejects never reaches the app. The binding constraint is remediation, not the audit cap: **50 + 10 = 60 MB.** The value is now recorded as `DEPLOY.NGINX_CLIENT_MAX_BODY_SIZE_MB` and pinned by `deployLimits.test.ts`, which fails the build if either cap outgrows it.

### Notes

- **No change to the rate limiter.** The 2026-08-12 fleet run spent eight hours throttled, but the two-tier system was already correct and complete — it simply had no token configured. Setting `API_PRIVILEGED_TOKEN` here and the matching client token in the fleet-audit pipeline moves that caller from 500/hour + 100/min to 5,000/hour + 1,000/min, which is what `RATE_LIMITS` was sized for.
- **No change to the 422 path.** Eight agency "PDFs" were refused with 422 during the same run. `urlAuditPipeline.ts` was right: those files are HTML — saved GitHub file-view pages uploaded into Strapi with a `.pdf` extension, served with `content-type: application/pdf` and HTTP 200. Loosening `detectFileType` to accept them would have masked eight broken documents on the agency site. Reported upstream instead.

</details>

<details>
<summary><strong>v1.69.0 → v1.60.0</strong> (2026-08-11 → 2026-08-07) — click to expand</summary>

## [1.69.0] - 2026-08-11

### Fixed

- **Every Word and Acrobat menu path in the fix steps was re-verified against current vendor documentation, and the stale ones corrected — prompted by a user who followed the steps and couldn't find the menus.** Root cause: Adobe replaced Acrobat's entire menu system in the "new experience" rolled out through 2023 (☰ menu + an **All tools** panel; `Tools → Accessibility` no longer exists), and pockets of the app still described the old interface. Worst was the remediation page's per-category Acrobat dictionary — classic-only paths throughout (`Tools → Accessibility → Set Alternate Text`, `Tools → Prepare Form`, `Tools → Print Production → Preflight`, plus one hint that was actually a **Word** menu). Every Acrobat step app-wide now leads with the current path and gives the classic path in parentheses where the two differ sharply — the same both-audiences convention the printable plan already uses for fix routes, chosen deliberately over a current/classic toggle (stored reports carry frozen Detailed-view steps a toggle can't rewrite, a printout can't toggle, and readers can't reliably name their Acrobat generation).
- **Word steps corrected where Microsoft's current docs disagree with our copy:** the hyperlink menu item is **Edit Hyperlink** (one string said "Edit Link"); the ribbon tab in Microsoft's own repeat-header article is **Table Layout** (one step said "Layout", and the older **Table Tools** location is now noted); and the right-click alt-text command is **View Alt Text** in Microsoft 365 but **Edit Alt Text** in perpetual Word 2019–2024 — both wordings now appear wherever the command is named (analyzer findings included, so Detailed-view guidance matches whichever Word the reader has). The Acrobat checker's rename is also reflected where the app describes it (Accessibility Check, formerly Full Check), and the source-document notice's Mac export tip now matches the current Word for Mac dialog (newer builds tag PDFs on plain Save As; the "Best for electronic distribution and accessibility" radio belongs to older builds).

### Added

- **A version-and-support note on every fix-step card, on all six surfaces** (Visual-view plan cards, Detailed-view "How to Fix in Adobe Acrobat" blocks, Issues-to-fix rows, the printable plan, the HTML export, and the remediation page): which app versions the steps were verified against (Microsoft 365 Word — Windows Version 2607, Mac 16.111 — and Acrobat Pro 26, August 2026), a one-line "which Acrobat am I looking at?" test (☰ + All tools = current; a Tools tab with an Accessibility toolset = classic → use the parenthesized paths), and the agency support line: contact IDS at ICJIA to make sure you have the most recent versions installed. The note lives in one place (`apps/web/app/utils/fixStepVersions.ts`); eleven new wiring tests pin it to each surface so no view can silently drop it.
- `docs/fix-step-accuracy-2026-08.md` — the verification record: the canonical current-vs-classic path table, exact versions and dates verified against, perpetual-license notes for IT (Acrobat 2020 support ended 2025-11-30; Acrobat Pro 2024 ships the *new* UI despite the "Classic" branding; the "Disable new Acrobat" toggle still exists), and the vendor-doc ambiguities already litigated so the next accuracy pass doesn't start from zero.

### Notes

Guidance-copy release plus one new UI element (the per-card note); no scoring, storage, retention, schema, or dependency change. Menu paths verified 2026-08-11 against live Adobe helpx and Microsoft support pages (Adobe's fetched via a real browser — helpx blocks plain HTTP clients). Old stored reports keep their frozen findings text; the note renders from the web layer, so they get it too. Tests 2,134 → 2,145 (web 933 → 944).

## [1.68.3] - 2026-08-10

### Changed

- **The landing-page announcement now says the sign-in system was never switched on, not merely that it was removed.** The v1.68.0 banner told visitors sign-in "has been removed" and stopped there, leaving the stronger — and fully checkable — fact unsaid: `AUTH.REQUIRE_LOGIN` was `false` in **every tagged release from v1.0.0 through v1.67.1** (verified tag by tag before this wording was written). `authMiddleware` returned the anonymous sentinel _before_ it ever verified a token, `remediate.ts` stored `null` where a job owner's email would have gone, and `audit_log.email` accordingly held `anon:<ip>` for everyone. Nobody ever needed an account here and no audit was ever tied to one. The banner now says that, and says why the unused machinery was deleted rather than left sitting in the code: the tool is in wide use and stays free and open, with nothing to register for.
- **Deliberately not phrased "never implemented."** The OTP login was built and shipped — v1.0.0's own changelog lists "OTP authentication" as a feature, and the middleware demanded a JWT unconditionally for the ~1 day before the toggle existed (it landed 2026-03-07 defaulting to `false`, the date the changelog gives v1.0.0). What the repository can back is that it was never _enabled_ in a released version, so that is what the banner claims. The distinction is exactly the one an auditor would test.
- The announcement `id` gains `-r2`, which re-shows the corrected wording to anyone who dismissed the weaker one — the banner is per-`id` permanently dismissible, so a silent edit would have reached only new visitors. This amendment is the release's banner step; no second `ANNOUNCEMENTS` entry was added, because the correction belongs to the announcement it corrects.

### Notes

Copy-only: one string and one id in `audit.config.ts`. No behavior, storage, retention, dependency, or schema change, and no new attack surface. Test count unchanged.

## [1.68.2] - 2026-08-09

### Fixed

- **The documentation-truth pass: 27 findings from an adversarial verification of the data-retention page, README, and technical-details surfaces against the v1.68.0 code.** The two that mattered most: the policy page's header still advertised **"Policy · v1.4"** while its own § 14 change log said v1.6 (the constant had been forgotten on two consecutive releases — a new test now pins the header to § 14's newest entry), and § 9 still listed "HTTP-only cookies for authentication" and a "per-user concurrency limit" citing a config key that no longer exists (replaced by the real safeguards: no cookies at all, and the in-memory per-IP daily cap). Also corrected: § 11's receipt URL now shows the required `?t=<token>` (a bare jobId 404s by design); § 7 gains a row for the host nginx access log (rotated daily, 52 kept — the one identifier-bearing store that had no retention listed) and names `PURGE_GRACE_DAYS` and `BACKUP_KEEP_COUNT`'s real home (a backup-script env var, not audit.config.ts); § 8a's Limitations paragraph, verdict-table attribution, and "standard web logs" cross-reference now match what the sections actually say; § 6 no longer promises an `audit_log` schema it doesn't show; § 2 scopes "the only thing an audit produces" to the browser-upload path (URL/fleet audits also persist a shared report); § 3's poll line carries the token; the §§ 12–15 HTML comments are renumbered.
- **Technical-details/explainer factual drift, some of it predating v1.68.0:** the last surviving identity claim (a "per-user concurrency limit" bullet) replaced with the real per-IP daily cap; Bookmarks/Reading Order weight percentages un-transposed (5%/10%, matching the file's own table); the PPTX and Excel category lists corrected (PPTX omits Heading Structure and Bookmarks — slide titles ARE the outline; Excel also omits Reading Order and List Structure); four "fully in-process, no subprocess" claims about OOXML parsing corrected to the real design (dedicated short-lived child process, in-memory hand-off, no temp file) — the page's own ASCII diagram had it right four lines away; the status-poll interval corrected to once per second with backoff; veraPDF described as conditional on configuration (it is configured in production) and its own short-lived temp copy disclosed alongside qpdf's.
- **One code change to make a promised guarantee true instead of softening the promise:** remediation outputs are now `chmod 0600` after the tagged file lands (`jobs/remediate.ts`) — the JVM wrote it under the process umask, so § 9's "0600 on output files" described only the input until now. Stale auth-era comments swept from audit.config.ts, auditLog.ts, remediationCleanup.ts, and scoring.ts.

### Notes

Copy + comments + one chmod; no behavior change beyond the file mode. Findings produced by two read-only verification agents cross-checking every claim against the code — the same pass that caught v1.68.1's broken shared-report links. Tests 2,133 → 2,134.

## [1.68.1] - 2026-08-09

### Fixed

- **Shared-report links were broken on production since v1.68.0 deployed — every `GET /api/reports/:id` returned 500.** Migration 11 dropped `shared_reports.email`, and this route's SELECT still named the column; better-sqlite3 threw "no such column" at prepare time and the catch-all turned it into a 500 for every stored report, including the fleet's stable reportUrls. The removal sweep caught every writer but missed this one reader, and no test exercised the route against the migrated schema — the suite stayed green while production broke. Found within the hour by the post-release documentation verification pass (an agent checking §8a's "every statement enumerated" claim against the code), confirmed live, fixed by dropping the column from the SELECT, and pinned by a new `reportsRoute.test.ts` that runs the real route against a real migrated database (200 / 404 / 410 paths, plus "nothing email-shaped in the payload").

## [1.68.0] - 2026-08-09

### Removed

- **The sign-in system, in its entirety.** The tool is free and open to use, and now the code says so: the OTP email flow, JWT sessions, the logout jti denylist, personal access tokens (`fap_`), the admin role, the login and My History and Admin Logs pages, the auth middleware on every route, and the mailer itself (OTP codes were the only email the service ever sent — there is no mail-sending code left, and `JWT_SECRET`/`SMTP_*`/`ADMIN_EMAILS`/`ALLOWED_DOMAINS` are no longer read). The `API_PRIVILEGED_TOKEN` fleet service credential is unchanged — it is a rate-tier/allowlist bypass for the fleet integration, not a user account, and never touched identity storage.
- **Identifier storage, at the schema level.** Migration 11 **drops the columns and their data**: `audit_log.email` (which held `anon:<ip>` sentinels for everyone since login was never required), `audit_log.ip_address`, `audit_log.user_agent`, `shared_reports.email`, `remediation_jobs.email`, and the whole `otp_codes` / `revoked_jtis` / `access_tokens` tables. What remains per audit is metadata about the event — file name (sanitized), score, grade, timestamp, content hash — data about the file, never the file, and nothing about the caller. `statusPrivacy.test.ts` now asserts the columns are physically absent, not merely unwritten. Old nightly snapshots carry the old shape until the keep-5 rotation ages them out (≈5 days).

### Changed

- **The remediation gates were rekeyed for an identity-free world.** The audit-before-remediate gate binds to the **content hash** alone: these exact bytes must have passed a recent audit (any path), which is still the property that stops callers bypassing the audit pipeline's rate limit. The per-caller daily cap moved to **process memory** (`remediationCap.ts`), keyed by the caller's IP used transiently — never written to disk, a row, or a log — with single-threaded check-and-reserve replacing the old P2.4 SQL transaction; it resets on API restart, which is acceptable for an abuse brake. Job status/download/receipt authorize by the job's **download token only** (the C5 anonymous path, now the only path — 404 on failure so existence never leaks). URL-audit dedup keys on content hash alone, which preserves the exact behavior production already had (every caller shared the `anonymous` identity). Per-IP rate limiting itself is unchanged and in-memory (express-rate-limit's MemoryStore).
- **Every policy and status surface now tells the identity-free story in "metadata" terms** — data about the file, never the file: the `/status` backup card (✗ column now includes "Who uploaded it"), data-retention §§ 2, 3, 4, 5, 6, 7, 7a, 8, 8a and § 11's sample SQL, the §&nbsp;4 no-AI diagram (Mailgun node removed — its mermaid source is now inline in `scripts/generate-diagrams.mjs`), and the technical explainer. § 8a is re-verified and dated 2026-08-09: four tables, no identity columns anywhere, no email can leave the server at all. Policy change log **v1.6**. The overclaim guards remain and got stronger: "no personal data"/"no PII"/"anonymized" are still banned phrases (a file name as uploaded can itself name a person; shared reports quote short labels), and the surfaces must now state the affirmative absences — no accounts or sign-in, and no email/IP/browser column in the schema for anything to fill.

### Notes

The header nav no longer has an auth-gated section or a mobile hamburger (its only cargo was My History/Admin/Logout); FAQs joined the always-visible links. `nodemailer`, `jsonwebtoken`, `bcryptjs`, and `cookie-parser` left the dependency tree. Origin: the user's decision, in their words — "it's more important that this be free of PII instead of an auth sign in."

## [1.67.1] - 2026-08-09

### Changed

- **The records are described as what they are: metadata about the audit event — wording only, for federal and state auditors.** The `/status` backup card's "why back up anything?" answer and the data-retention §&nbsp;7a lane now state that what is kept is *metadata about the audit* — date, file name, score, grade — "a record **about** the document, never a copy of any part of it — it says the file was checked, not what the file said." §&nbsp;7a also gains the reconciliation auditors need in one place: the policy **never claims the records are free of personal detail** — the personal fields are named (sign-in email for signed-in users; the connection log's IP address and browser user-agent, purged after 365 days; the file name as uploaded, which can itself name a person), and what the records never hold is the document or anything read from inside it. A blanket "no PII" claim was considered and rejected: §&nbsp;8a's own verification names the sign-in email and uploaded file name, and `backupsExplained.test.ts`'s overclaim guards fail any surface that claims otherwise — those guards forced one rewording of this very release's copy, which is them working. Policy change log gains **v1.5** recording the clarification. Nothing stored, used, or retained changed.

### Notes

Copy-only release; behavior, storage, and retention unchanged. Both pinned surfaces (`/status` card and §&nbsp;7a) updated together — `backupsExplained.test.ts` exists precisely because they once drifted.

## [1.67.0] - 2026-08-09

### Added

- **Word reports list the document's heading outline with its real text.** The DOCX heading card gains a `--- Heading Outline ---` technical-signals group listing every real heading as `H2 "Introduction"` — the analyzer had been capturing `{level, text}` for each heading and printing only counts. Paragraphs that merely *look* like headings (bold/large text, no Heading style) are listed verbatim under `--- Paragraphs Styled Like Headings ---` so an author can find each one and restyle it — those were the single most requested "what, exactly, is missing" detail for non-technical remediators. This is the first technical-signals content on any Office-format card, which also means DOCX heading cards get the Basic/Advanced pill for the first time. Outlines cap at 40 lines with a visible `... and N more` note; heading text truncates at 80 characters.
- **PDF heading cards show each heading's text, not just its level.** Below the existing `--- Heading Tree ---` level flow (`H1 → H2 → H2`), a new `--- Heading Outline ---` group gives every heading its text, resolved through pdf.js: `page.getStructTree()` content leaves and `getTextContent({ includeMarkedContent: true })` marked-content items share the same `p{pageObjId}_mc{mcid}` id format (verified against the installed pdfjs-dist 4.10.38 source before building on it), so a per-page id → text map plus a tree walk for H/H1–H6 roles recovers the outline. Text attribution follows the innermost marked-content run; an author-supplied `/Alt` or `/ActualText` on the heading node wins over painted text; headings with no resolvable text are skipped rather than listed blank. Extraction is never fatal — a page with a broken struct tree contributes nothing — and is bounded at 300 entries before the display cap of 40. The group is wired through the full real pipeline (qpdf binary + pdfjs + scorer) by a new integration assertion, not just unit-tested.

### Changed

- **Technical-signals panels start open.** Someone reading the Detailed view — or the Visual view's expanded "Full technical report" — has already asked for depth, so every category card's signals panel now renders expanded, with the Basic/Advanced pill starting on **Advanced** and existing to collapse rather than to reveal. By the report-view asymmetry rule (v1.61.1): hiding the specifics from someone who needed them costs more than showing them costs someone who didn't. The HTML export is unaffected — it already force-expands any `aria-expanded="false"` toggle before snapshotting, which is now simply a no-op in the default state.

### Notes

Tests 2,233 → 2,254 (API 1224 / web 981 / CLI 49, 136 files). Origin: a "where did the Basic/Advanced cards go?" investigation — they were never gone (the always-open-on-Visual default of v1.61.1 hid them behind one more click) — that turned into "the advanced view must carry as much concrete detail as possible: alt text, headings, table headers, by name."

## [1.66.0] - 2026-08-08

### Changed

- **Scoring conventions with no standards basis are now advisory instead of grade-capping.** From an adversarial review of the analyzer against the `controls/` corpus — whose headline verdict was that every conformance failure and every pass hand-checked at byte level came back **true** — the residual problem was opinion leaking into the letter grade. Because any sub-100 category score becomes a severity and a severity **caps the grade**, only findings with a standards or tool-precedent basis may now score below 100:
  - **Multiple H1 headings** no longer score 75/Minor. No WCAG criterion, PDF/UA-1 clause, or Matterhorn condition requires a single H1 — PDF/UA explicitly permits repeated H1s — and Acrobat/PAC do not flag it, yet it was capping conformance-clean documents at B (`DVFR_Biennial_Report_2024`: 5×H1, its only finding, now 100/A). The observation survives as an advisory finding with its basis stated; hierarchy **skips** keep their 60 (Matterhorn 13-004).
  - **Single-column tables** are excluded from the PDF table score using the conformance gate's exact expression (`(columnCounts[0] ?? 2) >= 2`), so the score can never again dock layout scaffolds the gate itself classifies as non-data — `2022_DVFR_Annual_Report`'s 26 single-column tables had it at table_markup 75. They still appear in the overview, marked "layout, not scored". The merged-first-row classifier weakness stays on the ledger — now consistently applied instead of contradictory.
  - **Bookmarks keep their 45/Moderate** (Acrobat's own checker flags long documents without them), but the finding no longer cites 2.4.5 as the requirement — Multiple Ways is scoped to a *set* of web pages, and the copy now says exactly what the basis is.

  Controls re-run before/after: **zero conformance-verdict changes**; four scores moved, all up, each traceable (`DVFR_Biennial_2024` 89→100/A, `WomenInPolicing-remediated` 88→89/B, `2022_SFS` 73→77/C, `Full_DJJ` 59/F→66/D). Stored shared reports keep their stored numbers — a fresh audit of the same file can now score higher, the same drift class as v1.58.x, already caveated on `/status`.

### Added

- **The "not checked by this tool at all" disclosure is now complete.** `conformance.notAssessed` held only contrast and (conditionally) reading order, implying everything else was covered. Five criteria that apply to every document and are genuinely never assessed are now disclosed on every verdict, all four formats: **3.1.2 Language of Parts, 1.4.1 Use of Color, 1.4.5 Images of Text, 1.4.11 Non-text Contrast, 1.3.3 Sensory Characteristics**. The live counterexample that forced it: a 100/A control declaring `no/de/da/it` spans in an English report — Word autodetect noise, squarely 3.1.2 territory, previously undisclosed. For PDFs the 3.1.2 entry cites the document's own measured span languages (primary-subtag compare, so `en` vs `en-US` is not "foreign").
- **The manual-review card and the printable plan warn when every image is excluded from scoring.** A 100/A control carries four images hidden as artifacts — one a 612×423pt half-page **cover image** marked as a "Pagination/Header" artifact — and the card whose premise is "each passing check contributes the judgment automation could not make" said nothing about images on exactly that report. A category with images present but excluded (score null + notAssessed) now emits a **caution-tone** prompt — amber `!`, never the passed-check ✓ — on the card and on paper.
- **Alt text that declares itself decorative is flagged.** Three `<Figure>`s in a control carry `/Alt "Decorative border"` — announced three times by a screen reader as pure noise. Alt matching `^decorat…` (or bare "border"/"spacer"/"divider"…) now draws an advisory to mark the image as an `/Artifact` instead. No score change, and anchored so alt that *depicts* decoration ("Photo of decorative ironwork…") is untouched.

### Fixed

- **`ecosystem.config.cjs` no longer claims `pm2 restart` re-evaluates the whole file.** True for environment, false for restart options — proved on production, where twenty deploys had left `max_restarts` unset. The comment and `docs/process-supervision.md` now document the real procedure (`pm2 delete` + `pm2 start` + `pm2 save`).

### Notes

Tests 2,215 → 2,233 (API 1206 / web 978 / CLI 49). Full writeup: `docs/scoring-calibration-and-disclosure-2026-08-08.md`. The review itself verified the analyzer's honesty end to end: all 33 controls batch-audited, ~12 hand-verified with qpdf/unzip, remediated pairs ordered correctly, and the empty-tag-tree detector caught a cosmetically-tagged "remediated" file exactly as designed.

## [1.65.1] - 2026-08-08

### Changed

- **The tooltip's glyphs are coloured: green ✓, red ✕, muted —.** Requested after using v1.65.0: the states were words with monochrome marks, and a coloured mark reads at a glance. Colour is added as a **second** channel beside the word, never instead of it (WCAG 1.4.1 was the reason the words exist), using the same status tokens the header text already uses — so the contrast test's measurements on `--surface-raised`, the tooltip's own background, cover these exact pairs in both palettes with nothing new to prove. "Not yet checked" deliberately stays muted: it is not good news or bad news, and painting it green would dress an unverified state up as up — the exact overclaim the tri-state exists to avoid. Verified in the browser in both themes.

### Notes

Tests 2,214 → 2,215.

## [1.65.0] - 2026-08-08

### Added

- **The header's status light is now a link to the status page, with a tooltip naming what "online" is actually claiming.** The one always-visible signal on the site was informational only; now it goes where its own message points ("degraded — see status"), and hovering or keyboard-focusing it lists every system behind the verdict — Database, Document audits (qpdf), PDF/UA checks (veraPDF), Web-page audits (Chromium), Nightly backup, Disk space — each with a glyph **and a word**, never colour alone (WCAG 1.4.1).

  `/api/health` gains a `systems` array carrying those per-system states. Three states, honestly: up, down/stale/low, and **"not yet checked" / "never recorded"** for anything not established — an engine `/status` has never probed, a backup that has never run. Claiming "up" about a system nothing has verified would be an unverified claim on the one signal visible on every page. The `degraded` list is derived from the same array, so the dot's colour and the tooltip's contents are structurally incapable of disagreeing, and the load-bearing "never triggers an engine probe" property is unchanged and still pinned.

  The tooltip is a real on-page element, not a `title` attribute — `title` needs a ~1s mouse hover, never appears on touch, and is silent to screen readers (the same reasons the "Don't Panic" chip dropped it in v1.37.5). It opens on hover **and** keyboard focus, Escape dismisses it without moving focus, a fresh hover reopens it (WCAG 1.4.13), and it is wired with `aria-describedby`, so a screen reader announces the full system list as the link's description. The visible text remains the link's accessible name (WCAG 2.5.3), and the polite live region still announces state changes. The link is a plain `<a href="/status?html">` — deliberately not a `NuxtLink`, which would client-side-navigate a Nitro server route into the SPA 404 — matching every other in-site status link.

### Fixed

- **The status text itself failed contrast on the light theme.** Verifying the tooltip on both themes exposed it: the text was raw `green-500`/`amber-500`, which measured **~2:1 on the light header** — under the 4.5:1 AA floor, on what is now a link's visible name, in an accessibility tool. It now uses the theme's status tokens, and the light `--status-success`/`--status-error` values darkened one step (green-700 → green-800, red-600 → red-700) because they measured **4.46:1 and 4.3:1 on the hover surface** (`--surface-raised`) — the same lesson as v1.60.0: measure on every surface the colour is actually painted on, not the one that comes to mind. A test now computes contrast for the tooltip's text and the status text against both the resting and hover surfaces, in both palettes, straight from `main.css`.

### Notes

Tests 2,193 → 2,214. Verified live in the browser in **both** themes: screenshots with the tooltip open, keyboard focus → open → Escape → dismissed → reopen, the accessibility tree showing the full system list as the link's description, and the click-through landing on `/status?html`. Sabotage-verified: removing the tooltip's role, un-wiring Escape, swapping the measured surface token, and paling a light token each fail their test.

## [1.64.0] - 2026-08-08

### Added

- **The security-audit record is complete: every release since v1.18.0 now has an entry in both places it belongs.** 27 releases had no § 10 entry on the data-retention page and 29 had no README § Security entry — overwhelmingly the small follow-up corrections (v1.24.x, v1.30.x–v1.32.x, v1.37.x, v1.41.x–v1.42.x, and the v1.58.x–v1.62.0 runs of 2026-08-07/08). Each has been written from that release's own changelog: § 10 in plain language for the non-technical reader the page is written for, README § Security in technical framing.

  **They are marked, not backdated.** Every backfilled entry carries *"entry recorded 2026-08-08"*, and both surfaces explain why in their own introduction. Those releases were reviewed at the time; this write-up of them was not. A compliance record that quietly presents a reconstruction as contemporaneous is worth less than one that says which of its entries were written after the fact — and an auditor cares about exactly that distinction.

  Two entries are worth calling out as deliberate. **v1.58.1** records an attempt that *failed* — relabelling the score instead of changing it, replaced the same day — because a failed attempt is part of the honest history of how the scoring was corrected, and because the lesson it produced ("any figure out of 100 beside a letter grade is read as the grade") is the one that settled the design. **v1.58.0**'s existing § 10 entry describes the *final* rule rather than the letter-cap it actually shipped; the README entry for it now says so explicitly rather than leaving the two records to disagree.

### Changed

- **`securityAudits.test.ts` now asserts completeness, not just the release in hand.** The v1.63.2 check — does the shipping version have an entry? — could not tell you anything about the archive behind it. Now that the archive is intact, that is worth pinning: every version in `CHANGELOG.md` at or above 1.18.0 must appear in § 10 **and** in the README's Review history, and the "recorded after the fact" markers must still be present. Sabotage-verified by deleting a mid-history entry from each and by stripping the markers.

### Notes

Tests 2,190 → 2,193.

## [1.63.2] - 2026-08-08

### Changed

- **§ 10 of the data-retention page — the security-audit history — is now data plus one renderer.** It was 3,273 lines of hand-written markup: 65 `<article>` blocks of ~46 lines each, 536 duplicated class attributes, and the same card copied and re-edited for every release. The entries now live in `apps/web/app/data/securityAudits.ts` (781 lines of prose in a typed structure) and the component is 161 lines. Adding a release is a few lines instead of fifty.

  **No record changed.** Verified by rendering the old component and the new one and comparing the text of all 65 entries — identical, character for character, once inter-element whitespace is ignored. Two content bugs surfaced doing it and were fixed: 28 findings' follow-up notes contained inline markup and were being rendered through text interpolation (so a reader would have seen a literal `<strong>`), and three sub-headings kept a raw `&amp;`.

  **On the `v-html`.** Entries use inline emphasis mid-sentence, so their text is markup and is rendered as markup. That is safe for one reason only: the strings are authored in the repository and compiled into the bundle — the component takes no props, makes no requests, and nothing user-supplied or database-derived can reach it. `securityAudits.test.ts` makes that a checked claim rather than a comment, asserting the data contains only `<a> <br> <code> <em> <strong>`, no event handler, no `style`, no `src`, no `data:`/`javascript:` URI, and no template interpolation. Each of those assertions was sabotage-verified.

### Fixed

- **A release can no longer ship without its auditor-facing entries.** § 10 (step 4) and the README § Security review history (step 3) were both documented in AGENTS.md and neither was enforced — v1.63.1 shipped without either, which is how this was found. Tests now fail until the version in `package.json` appears in both. v1.63.0, v1.63.1 and v1.63.2 are recorded in both.

  The checks cover the release in hand, not the archive. 27 earlier releases have no § 10 entry and 29 have no README entry, mostly the v1.58.x–v1.62.0 patch runs of 2026-08-07/08; those are worth backfilling deliberately, and are deliberately not backfilled by a test that would otherwise be satisfied with fabricated dated reviews. Nothing already published is wrong — § 10's v1.58.0 entry describes the *final* scoring rule, not the letter-cap version that was corrected two patches later.

### Notes

Tests 2,177 → 2,190.

## [1.63.1] - 2026-08-08

### Fixed

- **The header indicator now reports the same verdict as `/status`.** It polled `/api/health`, which answered only *"is this process alive"* — so the one signal visible on every page could show a confident green "audit server online" while `/status` reported a stale backup, a low disk or a dead engine. It now shows an amber **"degraded — see status"** and names what is degraded in its tooltip.

  Deliberately **not** by polling `/status`: that endpoint is capped at 120/min shared *globally*, because Nitro proxies it over loopback and every browser hit arrives as `127.0.0.1` in one bucket. At three requests a minute per open tab, roughly 40 concurrent tabs would exhaust the budget, `/status` would start answering `"unknown"`, and the uptime monitor's keyword alert would go blind. Making the header prettier by disabling the alarm is not a trade worth making.

  Instead `/api/health` carries the verdict, computed from state that is **already cached** — `getHealthSummary()` never triggers an engine probe, since those spawn processes (veraPDF starts a JVM) and a header polling every 20 seconds across every open tab would make the most expensive operation on the service its most frequent one. Pinned by a test that counts probe invocations and requires zero.

- **The printable plan no longer prints a dead link on the remediation page.** Its header carried the source URL, which there points back at a job that expires — and which cannot show the original audit either, since the file has already been remediated. A dead link on a printout is worse than no link. The audit report, which is a live shareable page, still prints its URL.

### Notes

Tests 2,171 → 2,177.

## [1.63.0] - 2026-08-08

### Added

- **Printer-friendly action steps.** The workflow this tool serves is *drop a file, get a grade, get fixes* — and that last step required keeping a browser tab open while working in Word or Acrobat. The fix steps are exactly the part someone needs beside the document rather than behind it. A large button on every report opens a self-contained page in a new tab: every fix expanded, **both** routes always shown (source document *and* Acrobat, because the person holding the printout may not be the one who chose the route), the human checks, and the unexamined WCAG criteria. Print it or save it as a PDF.

  Its own renderer rather than a reuse of the HTML export: that one reproduces the whole report — score tiles, category bars, technical signals — styled dark for screen. This is the opposite document, ink-friendly and instruction-first, with page-break rules so a fix and its steps never straddle a page. No scripts, no external requests, everything escaped.

- **The same button on the auto-remediation result**, printing what the automatic fixes could *not* repair, plus the human-only checks — retitled *"What still needs fixing"* since it prints a different thing.

- **The button appears in both the Visual and Detailed views**, on the audit page and on shared reports. Someone reading the detailed report is just as likely to be the person who has to go and make the fixes.

### Fixed

- **The audit report and the remediation result no longer contradict each other about publishing.** Reported on a real file: the audit page said *"ready to publish"* while the remediation page said *"Not ready to publish yet"* — same PDF, opposite answers to the only question a non-technical author actually has.

  Two different rules were answering it. The audit report used `publicationVerdict` (a severity tally: Critical blocks, Moderate cautions); the remediation page used `grade === "A"`. On a file graded B with three Minor findings and nothing worse, those disagree. The audit page's rule survives because it is the one the grade ladder already publishes everywhere: A = nothing found, B = only minor items, C = a real problem, D/F = do not publish. Treating B as unpublishable contradicted our own scale. Both surfaces now call the same function.

  The genuine caution about auto-remediation — that machine-generated structure can satisfy a checker without being good — has **not** been dropped. It moved out of the verdict into a note shown at *every* grade, which is where it belongs: it is equally true of an A, and previously a file good enough to publish never heard it.

  A regression caught by the existing suite while making this change: delegating naively made a missing or unreadable audit report *"ready to publish"*, because a severity tally of nothing finds nothing wrong. It now **fails closed** and says the file could not be re-checked. The old grade gate got that right by accident (`null !== "A"`); it is now right on purpose.

### Changed

- **The Visual/Detailed chooser reads as buttons**, on a raised surface (`--surface-raised`) with a heavier border, so it separates from the page background instead of floating on it. The announcement banner now shares that token — one "lifted off the page" surface rather than two with the same values.

- **In-app documentation** gained a *"How a report is presented"* section covering the two views, why the choice is not remembered, the human-check list, and the printable plan.

### Notes

Tests 2,149 → 2,171.

## [1.62.0] - 2026-08-08

### Changed

- **The Visual/Detailed chooser is now a chooser, not a hint.** It was two `text-xs` labels in a small right-aligned strip above the report — and it was missed: a reader looking for the step-by-step plan could not find the control that shows it, and reported the plan as gone. A toggle nobody sees is not a toggle; it is a hidden setting.

  It now runs full width above the report in both views, asks its own question ("How do you want to read this report?"), gives each option a glyph and a sentence saying what you actually get — *"Your grade, then a numbered plan — one fix at a time, in plain language"* vs *"The full technical report: every finding, WCAG criteria and evidence"* — and marks the active view with the word **Showing** rather than by background colour alone. Colour is not available to every reader, and this is an accessibility tool (WCAG 1.4.1).

- **The remediation result page shows outstanding issues by default.** They sat behind a closed "Show outstanding issues" disclosure, so the only thing visible after a successful remediation was a green panel and a one-line count. That is the moment someone is most likely to conclude the file is finished — the count reads as a footnote next to the success. The detail is now open whenever anything remains, and collapsed only when nothing does, since an expanded empty disclosure under "No issues remain" is noise. It is still collapsible; `open` is an initial state, not a lock.

### Notes

Tests 2,141 → 2,149. The toggle's new tests pin the properties that make it *findable* rather than merely present — "it renders" was already true while it was being missed.

## [1.61.1] - 2026-08-08

### Fixed

- **Every report opens in the Visual (stepper) view, for everyone, every time.** The Visual/Detailed choice used to persist per device, so anyone who opened the Detailed view once got it for every report afterwards. Reported as *"the stepper is gone"* — a reader who had toggled to Detailed earlier met the technical view on a fresh audit, and because the action plan has only ever existed in the Visual view, the plan appeared to have been deleted. It had not; it was one click away, behind a toggle whose state nobody remembered setting.

  The preference is no longer stored at all, and the legacy `far:report-view` key is cleared from the browser on mount, so a stale "detailed" cannot linger on anyone's device. The toggle still works — it applies to the report in front of you rather than to every report you will ever open.

  The default carries the product's whole intent: the stepper is the view written for non-technical document authors, and the cost of being wrong is asymmetric. Showing it to someone who wanted detail costs one click; hiding it from someone who needed it costs them the guidance.

- **The data-retention policy's v1.54.0 entry** stated the view preference "is kept on your own device (in your browser's local storage)". True when written, no longer true. Corrected in place rather than quietly deleted, with a pointer to the change — and § 10 gains its own entry, since this *removes* one of the few things the tool kept on a visitor's device.

### Notes

Tests 2,140 → 2,141. The load-bearing assertion mounts with a stored "detailed" preference — the exact state the reader was in — and requires Visual anyway.

## [1.61.0] - 2026-08-08

### Fixed

- **The landing page's layout shift (CLS 0.104 → effectively zero).** The announcement banner rendered only after hydration, so it appeared ~250px tall above everything and pushed the heading, the drop zone and the whole page down in one 0.067 shift — essentially the page's entire CLS, and over Google's 0.1 "good" threshold.

  The cause was a deliberate trade made the wrong way round: the banner started hidden and revealed itself on mount so that a *dismissed* banner never flashed. That made every **first-time** visitor pay a layout shift to spare returning dismissers a brief flash — and a first-time visitor is precisely who the banner is written for. It now renders during SSR and only ever *hides* on mount. Measured after the change: **0.0698 → 0.0001**.

  The residual is stated rather than hidden: someone who previously dismissed an announcement sees it for a frame before it goes. Removing that too would need the dismissal readable on the *server* — a cookie rather than localStorage — which is a new piece of client-side storage on a tool that documents every one it keeps, and not worth it for a frame.

- **`scrollbar-gutter: stable`.** A page growing past the viewport gained a scrollbar mid-render, jumping every centred element left by half its width. Small (0.0023) and free to fix; no amount of content reservation could, since the cause is the viewport narrowing rather than content moving.

### Changed

- **Announcement copy is capped at four or five sentences.** Today's two entries had grown to 135 and 247 words (six and eight sentences) and dominated the page they sit above; now 95 and 123 words, four and five sentences. Shorter copy also shrinks the residual shift for dismissers — the banner is 183px tall rather than 228px.

- **The banner gets its own surface** (`--surface-announce`: `#16191f` dark, `#eef2f7` light) rather than reusing the card colour, so it reads as distinct from the page without becoming a second card competing with the report below it. Text contrast measured 11.9:1 dark and 9.2:1 light.

### Notes

Tests 2,138 → 2,140. The regression test asserts the banner is visible in its *initial* render, deliberately without `await` — awaiting would let `onMounted` run and make it pass for the wrong reason, which is exactly the bug it guards. Sabotage-verified against the old behaviour.

## [1.60.1] - 2026-08-08

### Fixed

- **`/status` rendered the disk line in five-digit megabytes** — *"61112.6 MB free of 78284.0 MB"* for a 76 GB volume. `formatBytes` had been written for the backup row, whose only values are snapshot-sized (~28 MB), and capped there; the new disk line reused it. Technically correct, unreadable, and on the page written specifically for people who do not think in megabytes. It now scales to GB and TB: *"Disk 78% (59.7 GB free of 76.4 GB)"*.

  Caught on production rather than by test, because nothing asserted a gigabyte-scale value — the formatter had only ever been fed megabytes. Three tests now cover it, including that a backup-sized snapshot does not regress into "0.0 GB".

### Notes

Tests 2,135 → 2,138.

## [1.60.0] - 2026-08-07

Clearing the four items carried since the 2026-08-05 operational review.

### Added

- **Disk-space probe on `/status`.** A full disk breaks uploads *and* the nightly backup at the same time, silently, while every other check on the page stays green — the audit path holds files in memory and the backup writes elsewhere, so neither surfaces a disk problem as its own failure. The first symptom would otherwise be a failed restore months later. The payload gains a `disk` section (free bytes, total, percent) measured on the volume holding the database, and drops below `STATUS.DISK_LOW_FREE_PCT` (10%) into `degraded` — where the existing UptimeRobot keyword alert already watches. It is a degradation, never a 503: the service can still audit with a nearly-full disk, and paging about an outage that has not happened is how alerts get ignored. `unavailable` deliberately does **not** degrade — an unqueryable filesystem is a gap in our knowledge, not evidence of a problem. **No path is ever reported**; `statusPrivacy.test.ts` now asserts the section contains no path separator at all.

- **PM2 `max_restarts` + `min_uptime`, and a log-rotation runbook** (`docs/process-supervision.md`). Both were missing. Without them PM2 restarts an instantly-dying process for ever: a bad deploy becomes a silent hot loop that burns CPU and fills the log disk while `pm2 status` shows "online" between crashes. A process that cannot stay up 20s ten times running is now marked **errored** and left down — failing visibly beats failing invisibly. Exponential backoff keeps that from being trigger-happy, so a merely-slow dependency still recovers on its own. `pm2-logrotate` is a server-side module the repo cannot install, so the runbook carries the exact commands and the `pm2 save` that makes them survive a reboot.

### Fixed

- **Light-mode contrast on the grade and severity palette.** The colours are tuned for the dark UI (5.3–10.3:1). On the light theme the same colours measured **1.9–3.8:1 — every one of them below the 4.5:1 WCAG AA floor**, in a tool whose entire purpose is catching exactly that. Worst was Moderate yellow at 1.92:1.

  One palette cannot serve both backgrounds, so there are now two, selected by `useTokenColors()` from the active theme. The light values clear AA against **all three** light surfaces — a detail that mattered: yellow-700 passes on white and the body surface but lands at 4.47:1 on `#f3f4f6`, caught by test rather than by eye, which is why the test measures every surface rather than the one that came to mind.

  The obvious implementation — emitting `var(--grade-a)` and letting CSS choose — was built and rejected: these colours are consumed through inline `:style` bindings, and the test DOM drops any inline style containing `var()` or `color-mix()` **entirely**, which would have blinded every colour assertion in the suite. Deriving the hex in JS keeps the tests real.

  Along the way this removed two hard-coded copies of the palette (`BatchProgress.vue`, `my-history.vue`) that had drifted out of shared entirely — the reason those two surfaces would have stayed unreadable even after a CSS-only fix — and replaced 13 hand-written hex-alpha suffixes across 8 files with `withAlpha(color, percent)`.

- **A WCAG 2.5.3 Label in Name violation**, found by re-running Lighthouse: the announcement banner's "See all updates" link carried the accessible name *"See all previous announcements"*, so a speech-input user saying the visible words matched nothing. It was the site's only accessibility failure.

- **README's Lighthouse figures**, which claimed "95+ accessibility" and predated the v1.54 report redesign. Re-measured against production: **Accessibility 100, Best Practices 100, SEO 100, Performance 97.** The old figure was *understating* the real number — the less common way for a stale claim to be wrong, but stale either way. The remaining performance gap (CLS 0.104) is recorded rather than quietly dropped.

### Notes

Tests 2,099 → 2,135. The new `colorTokens.test.ts` measures both palettes against the surfaces they are actually painted on, asserts the two stay parallel, and includes a deliberately non-vacuous check that the *old* single palette really did fail — so the file cannot quietly start passing if the thresholds or surfaces drift.

</details>

<details>
<summary><strong>v1.59.2 → v1.50.0</strong> (2026-08-07 → 2026-08-05) — click to expand</summary>

## [1.59.2] - 2026-08-07

### Changed

- **The human-in-the-loop statement is now unconditional.** The manual-review card previously rendered only when it had passing checks or unassessed criteria to list — so a badly-failing document, the case that most needs a person, could get no such statement at all. Every report with categories now opens that card with a standing line, independent of the score: *"No automated audit — this one included — can tell you a document is accessible. It can only tell you where it definitely is not. Whatever the score, a person has to look at the document before it is published."* A document that still has findings additionally gets told that clearing the action plan is not the finish line, since a fixed plan is a stronger pull toward "done" than a 100 ever is.

- **`/status`: "Checking engines" → "Audit engines"**, and each engine now carries a plain-language description written for the page's actual audience. The people who open a status page are rarely developers; they are managers arriving sceptical — *what is this thing, and is it really doing what you say?* So each entry says what the program is, who maintains it, what it does here specifically, and what its running does and does not prove: qpdf reading the tag tree every PDF finding traces back to, veraPDF as the externally-maintained ISO 14289-1 validator that stops this being the tool marking its own homework, Chromium loading a page the way a visitor's browser would and never touching an uploaded file.

- **`/status` states its own freshness.** The always-visible strip now carries the moment the page was generated ("as of Aug 7, 2026, 4:30:00 PM CDT"). Both tiers already send `Cache-Control: no-store` and the counts behind the page have a 5-second TTL, so it was live — but a reader had to take that on trust, and a proxy quietly ignoring `no-store` would have been invisible. The one genuine exception is now stated where it applies rather than hidden: the engine probes are cached for `STATUS.ENGINE_PROBE_TTL_MS` because each spawns a process (veraPDF starts a JVM), so the engines card reports when its reading was actually taken.

### Notes

Tests 2,095 → 2,099. The whole-document "prose bounded" assertion was refocused rather than raised: it measured hidden text, so it failed the moment the engine descriptions landed, and deleting them to satisfy it would have been the tail wagging the dog. Its real intent — *a reader must not meet an essay* — is now measured outside the collapsed card bodies, which is all anyone sees on arrival, with a companion assertion that the explanations are genuinely present so the test cannot pass on a page that threw them away.

## [1.59.1] - 2026-08-07

### Fixed

- **The manual-review checklist reaches the Detailed view too.** v1.59.0 wired it into the Visual view only, while also changing ScoreCard's copy to point at "the manual-review list" — which, in the Detailed view, did not exist. Worse, `IssuesSummary` is `v-if="rows.length"`, so a document with no findings rendered **nothing at all** below the hero on that view. A reader's honest reaction was *"where are the findings?"*.

  The card now renders on all three report surfaces — the Visual view, and the Detailed view on both the audit page and the shared-report page — and a source-scan test pins each one, including that both `categories` and `conformance` are passed (without the verdict, the "not checked at all" half silently disappears, which is the half a perfect report most needs).

  The card reads its own WCAG version rather than taking it as a prop, since neither page had a binding to thread through.

### Notes

Tests 2,091 → 2,095.

## [1.59.0] - 2026-08-07

### Added

- **"Still worth checking by hand" — a real checklist on every report, including perfect ones.** A document scoring 100 got an empty action plan and a one-line green card listing bare criterion numbers, which left its author with the obvious question: *what should I still look at?*

  The honest answer is that these checks confirm accessibility structure **exists**; almost none can judge whether it is **correct**. Alt text of "image" passes. A heading that describes the wrong section passes. A reading order tagged in the wrong sequence passes if it is tagged at all. That gap is invisible on a clean report unless the report names it — so now it does.

  Every check that **passed** contributes an entry: what the automated check actually established, and the judgment only a person can make, phrased as something to go and do ("Read each description and ask whether it tells someone who cannot see the image what the image is doing there — 'image', 'logo' and a filename all pass this check and convey nothing"). Failing checks are deliberately absent; they are already the action plan. Below that, the WCAG criteria this tool does not evaluate at all are listed by name with links to their W3C pages, stated plainly as unexamined rather than failed.

  The card sits directly under the action plan, so on a clean report it is the first substantial thing the author reads. The plan's pass card now hands off to it instead of printing SC numbers, and the hero stops saying "fix the steps below" on a document with no steps.

### Notes

Tests 2,078 → 2,091. A completeness test asserts every scoring category that can pass has a prompt, so a category added to the profile later cannot silently vanish from an author's checklist; another asserts each prompt names a concrete action rather than restating the check it came from.

## [1.58.4] - 2026-08-07

### Fixed

- **Already-shared report links now recompute under the current scoring rule, not just the severity ceiling.** Found by verifying v1.58.3 on production: a shared link to `Public Notice of Meeting.docx` served **71 / C** while re-uploading the identical file gave **79 / C** — precisely the "an old link and a fresh audit disagree" problem that regrading on read exists to prevent.

  The cause was that `regradeStoredReport` only applied `capScoreBySeverity`, which is a one-way ceiling. It could pick up v1.58.0 and v1.58.2 (which only ever *lowered* a score) but was structurally incapable of picking up v1.58.3, which *raised* simple documents by counting inapplicable checks as passing.

  Stored reports carry every input the calculation needs — per-category `score`, `weight` and `notAssessed`, plus `isScanned` — so the raw score is now re-derived from them under current rules and the ceiling applied afterwards. Both guards travel with it: `notAssessed` categories stay excluded, and a stored scanned report scores 0 regardless of how its categories look. Where a row cannot support a recompute (a missing or malformed weight, a much older build), it falls back to capping the stored number so it still gets the ceiling rather than nothing.

  **Note this can now raise a stored score** — that is the point, and it is what makes an old link agree with a fresh audit. The severity cap applied afterwards remains one-way.

### Notes

Tests 2,075 → 2,078. The regrade fixture was replaced with the **real** production payload of the report that exposed this; the previous two-category stub recomputed to a different number and would not have caught it. Added cases pinning the `notAssessed` exclusion and the scanned guard on the stored path specifically, since it is a separate code path from a fresh audit.

## [1.58.3] - 2026-08-07

### Fixed

- **A document is no longer penalized for being simple.** Checks that don't apply now count as **passing** and stay in the denominator, instead of being dropped from it. A document with no tables does not have a table-markup problem — it has no tables.

  Reported from the field, on two Word files: a one-page public notice and a longer meeting agenda, both missing a document title and nothing else in common. The notice scored **71** and the agenda **79** — the notice *worse*, despite having strictly **fewer** findings (the agenda also had a minor heading issue). The cause was the original renormalization behaviour: only 3 of the notice's 10 categories could be checked at all, so its single fault was **58%** of its whole score, while the agenda's faults were spread across 7 checks and diluted to 20%. Capping first the letter (v1.58.0) and then the score (v1.58.2) had corrected the ordering of the *letters* while leaving the *numbers* inverted. **Both files now score 79 / C** — same worst finding, same result.

  Two guards, both found by test rather than by argument:
  - **`notAssessed` categories are still excluded** from the denominator. A null score means two different things and the reports already distinguish them: *"no tables were found"* (not applicable — nothing to fail) versus *"contrast could not be resolved in this version"* (not assessed — we don't know). Scoring the second as a pass would be an unverified claim.
  - **A scanned document still scores 0.** Its categories come back null because there is no extractable content to check, which is the opposite of "nothing wrong" — a screen reader gets nothing at all. Without the guard the scanned fixture scored **55**; the existing "overall score is 0" test caught it and now carries a note saying why it is load-bearing.

  Corpus impact: 2 of 31 grades change, both **F → D** on documents where fewer than half the checks applied. Both still carry Critical findings, are still capped at 69, and still read "do not publish". Nothing moves up into A or B.

### Notes

Tests 2,074 → 2,075. Distribution across the 31 controls: A:6 B:3 C:8 D:9 F:5.

## [1.58.2] - 2026-08-07

### Fixed

- **The severity cap moved from the letter grade onto the score, so the published scale holds again.** v1.58.0 capped the *letter* at the document's worst finding and left the weighted average alone, which severed the two: a report headline read `D` above `80/100`. Reported twice — *"a 'D' is not 80"*, then *"80 and above is a B. Not a C, and certainly not a D."* On the scale this tool publishes (90 = A, 80 = B, 70 = C, 60 = D, below that F) the report was wrong on its face.

  v1.58.1 tried to solve it by relabelling the number as "Fix progress"; that failed for the same reason, and a reader read "81 of 100" as a percentage grade within minutes. **Any figure out of 100 beside a letter grade is read as the grade.** The number itself had to change, not its packaging.

  The cap now lowers the **score** — Minor to 89, Moderate to 79, Critical to 69, ceilings *derived* from `GRADE_THRESHOLDS` so they cannot drift from the published bands — and the letter is derived from that score exactly as it always was. Every contradiction v1.58.0 fixed stays fixed: across the 31-document control corpus the grade distribution is byte-identical to the letter-cap version (A:6 B:3 C:8 D:7 F:7), with the two Word files sharing the same defect landing on the same letter and the two PDFs with the worse defect ranking below them. What changes is that 69 is now a D, 79 a C, and 71 a C — each by the same rule anyone reading the page already knows.

- **The four documents that drove this are now permanent controls.** Checked into `controls/`, bringing the corpus to 31.

### Added

- **`scorer.test.ts` gained THE INVARIANT test**: a real audit's grade always equals `gradeForScore(overallScore)`, for the document and for both published score profiles. Nothing in the suite tied the score to the letter, which is why v1.58.0 shipped green; sabotage-verified by re-introducing that exact bug, which the test catches with "score 92: expected 'C' to be 'A'". `severityGradeCap.test.ts` carries the same invariant as an exhaustive sweep over all 101 scores × 4 severities.

### Notes

Tests 2,069 → 2,074.

## [1.58.1] - 2026-08-07

### Fixed

- **The score is no longer presented as a peer of the letter grade.** v1.58.0 capped the letter at the document's worst finding but left the raw score rendering in bold directly beneath the grade circle, so a report headline read `D` above `80/100` — reported immediately, and verbatim: *"a 'D' is not 80."* That was more confusing than the contradiction the cap had just removed.

  The two now answer different questions and are shown as different things. The letter is the verdict. The number moves into a labelled **Fix progress** panel — `80 of 100`, a bar, and one sentence — sized as supporting detail, because progress across re-audits is the job the weighted average was always good at. Where the grade is capped, that sentence reconciles the two in the place the number actually appears ("How much of the automated checking already passes — but a critical issue is still open, and the grade follows the worst issue rather than the average. On the score alone this would be a B."); where it isn't, there is nothing to reconcile and the panel just says what it measures. Both report views changed identically, or switching views would have become its own contradiction.

### Notes

Tests 2,068 → 2,069. Three tests asserting the literal `/100` suffix — two of them predating this work — correctly went red and now pin the new form; `reportVisualView`'s DOM-order test had anchored the hero on `"/100"`, which after the change first matched inside the technical report far below, so the marker was pointing at the wrong element.

## [1.58.0] - 2026-08-07

Two contradictions the tool was showing to the people it exists to help: a grade that could rank a worse document higher, and a backup that looked like it contradicted "your file is never stored".

### Changed

- **The letter grade is now capped by the document's worst unresolved finding** — Minor caps at B, Moderate at C, Critical at D (F if the average is also failing). The weighted average still decides where a document sits *within* a band; the worst finding decides which band it can be in.

  Reported from the field: two shared reports "both have document title issues but look to be graded differently". They did. Renormalizing away inapplicable categories has two consequences, both confirmed against a 31-document corpus:

  1. **A single failure dominates a sparse document and is diluted in a rich one.** Two Word files with the *identical* defect — no document title, language present, Title & Language scoring 50/Moderate in both — graded **B (87)** and **C (71)**, because one had 7 of 10 applicable categories to average against and the other only 3. Same fault, different letter.
  2. **Four perfect categories outvoted one catastrophic one.** Two PDFs missing *both* title and language (0/Critical, two WCAG failures each) graded **B** — above the Word file with strictly the milder defect. Corpus-wide, 4 documents held an **A** while carrying an unresolved Moderate and 2 held a **B** while carrying a Critical.

  An averaged score cannot express "one thing here is disqualifying", but accessibility conformance is pass/fail per criterion, not a mean. The letters now carry a rule that fits in one sentence for staff deciding whether to publish: **A = nothing found · B = only minor items · C = a real problem to fix · D/F = do not publish.** Grade and publication verdict are now structurally incapable of disagreeing — the reported symptom was that ranking documents by letter gave the opposite of the truth. 11 of the 31 corpus documents change grade, all downward. The cap only ever lowers, never raises, so a poor average keeps its worse letter.

- **Already-shared report links self-correct.** The cap is a pure function of a report's own stored category severities, so the API applies it when *serving* a stored audit (shared reports and both remediation audits) rather than migrating the database. Stored rows stay byte-identical — they are an agency's evidence of what was computed on the day — while a link shared last week no longer disagrees with the same document re-audited today. The stored executive summary is regenerated rather than string-patched, because it *branches* on the grade: swapping the letter inside stale prose would leave the sentence arguing against its own grade.

- **Both report views explain a capped grade in place.** "Held at C by a moderate issue. The 87 average on its own would be a B — but the worst unresolved issue sets the grade." Shipping a C beside an 87 with no explanation would have traded one contradiction for another.

### Added

- **The `/status` backup card answers "why back up anything if nothing is stored?"** — asked by a real reader, and a fair question when the tool promises your file is never saved and then announces a nightly backup. The card now carries a ✓/✗ split of what a snapshot contains (one line per audit; sign-in emails; saved and shared reports; the routine connection log) against what it cannot (the document itself, its pages, anything a readable copy could be rebuilt from), then the resolution: the *document* is never saved, the *record* that it was checked is, and that is what the backup copies. The collapsed peek reads "of records, not documents" so a reader who never expands it does not read "28.0 MB" as 28 MB of files.
- **Data-retention § 7a, "Why anything is backed up when documents aren't stored"** — the same answer drawn as two side-by-side lanes, one ending in *discarded*, one in *backed up*, listed in the table of contents and linked from the status card.

  Both surfaces deliberately state what the records **do** carry — a sign-in email, the IP/user-agent connection log, and the file name as uploaded (a file named after a person stores that name). "Contains no personal data" would be false, and being caught on it once would discredit the rest of the policy.

### Fixed

- **The landing page advertised a severity level that does not exist** ("Critical / Serious / Moderate"). The scorer emits Critical / Moderate / Minor and always has — an invented fourth level on the page whose job is explaining what the grades mean.
- **Reading-order and contrast "not assessed" notes called every document a PDF.** Both render on Word, PowerPoint, and Excel reports too, where "this PDF" is simply wrong to the person reading it. Observed on a `.docx` report while verifying the grade cap.
- **`TechnicalExplainer` said the database "is not replicated to external storage or backup services"** — true as written, but it reads as *no backups at all*, which stopped being the case in v1.49.0.

### Notes

Tests 2,027 → 2,068. The two scorer tests that went red on the cap had encoded the behaviour it removes (a high average outranking a real finding) and were rewritten to assert both halves. The cap, the render-time regrade, and both explanation notes were each sabotage-verified; a premise guard in the new ladder tests caught a fixture that scored Moderate while claiming to test the Minor rung. The four documents that triggered the change are pinned by name, so a future change that re-inverts them fails with the original complaint spelled out.

## [1.57.0] - 2026-08-07

Follow-through on the adversarial review: the gaps it found in the safety net, and a status page that tells an operator how bad it is.

### Added

- **The `/status` HTML view gained a "Checking engines" card** listing each engine's state, version, failure reason, and — in plain words — what stops working without it. It opens itself whenever an engine is down. Previously a broken qpdf (nothing can be audited at all; the endpoint returns 503) rendered exactly like a broken Chromium (page audits only), so a reader could not tell an outage from a minor degradation without expanding the raw JSON and knowing which engine was which. The status strip now says **"Outage — document auditing unavailable"** for a core failure instead of the same amber "Degraded" it shows for everything else.
- **A contract test against real analyzer output.** `apps/web` imports nothing from the analyzer and every web test ran on hand-typed fixtures, so a renamed field or a changed severity string would have been caught by the API suite while the web suite stayed green and the UI broke. One real pipeline result is now captured as a fixture, the invariants the UI actually switches on are pinned (each cited to the component that consumes it, with the severity set checked against the live thresholds), and `ReportVisualView` is mounted against it so a field rename breaks a render rather than a schema assertion.
- **Prop-wiring tests for both report pages.** Changing `:result="data.report"` to `:result="data"` would have shown every visitor a blank hero while all 1,998 tests passed — no test referenced those bindings at all. They are now pinned at the source and by mounting the real page (inside a `Suspense` host, since its top-level `await useFetch` compiles to an async setup); both were verified by sabotage before being trusted.

### Changed

- **The raw status payload is now open by default** in the HTML view, while the interpretive cards stay folded. Operators and monitors come to this endpoint for the JSON; it should not cost a click.

### Fixed

- **"Evidence & technical detail" now moves focus, not just the scrollbar.** It scrolled the matching category card into view but left focus on the button, announced nothing, and sent the next Tab press back to the old position — on the exact path built for non-technical readers, in an accessibility tool. The cards are now focusable targets and receive focus without fighting the smooth scroll.

### Notes

Tests 1,998 → 2,027. Two of the new tests were confirmed to fail when the fix they cover is reverted, because a test that cannot fail is worse than no test — one of them caught that happy-dom does not gate `focus()` on `tabindex`, which would have left half the focus fix unverified.

## [1.56.0] - 2026-08-07

A whole-app adversarial review — six reviewers over UX, security, docs, ops, code health and test architecture — and the fixes it produced.

### Fixed

- **The grade and its publication verdict could contradict each other.** The grade is a weighted average; the verdict beside it was a raw severity tally, so a single Critical in a low-weight category (bookmarks at 39, everything else perfect) still averaged to an "A" and the report read **"Excellent — not ready to publish" in reassuring green**. Now the blocker leads on its own and counts itself — "Not ready to publish — 2 critical issues", coloured by severity — while moderate and clean results keep the familiar "Good — fix recommended before publishing" shape. The grade letter is unchanged and still tells the truth. The downloaded HTML report composes its hero identically, so an export can never contradict the screen.
- **A forged shared report could permanently break its own page.** Two long-standing gaps — a non-string entry inside a category's `findings[]`, and an array-like object forged into `scoreProfiles.strict.categories` — threw during render, returning HTTP 500 on every visit to that report's link. Both are fixed in the shared utilities, so the classic Detailed layout (which crashed identically) is protected too. No other report was ever affected.
- **The remediation page never listed Minor findings.** It filtered for a severity value, "Serious", that has never existed in the taxonomy, leaving that section permanently dead. Outstanding issues are now listed Critical → Moderate → Minor.
- **Two "No source file? Fix the PDF in Acrobat" routes told readers to go fix the source file** — the one thing that reader just said they don't have. Colour contrast and link quality now carry an honest "Only fixable in the source document" label and a straight answer.

### Changed

- **Acrobat steps now say Acrobat *Pro***, because every one of them routes through Pro-only menus that free Reader does not have.
- **Plain-language glosses at first use** for "structure tags", "OCR", and the raw tag names in the table and list steps — each fix step can be the only one a reader sees, so each explains its own jargon.
- **The "not scored" explanations no longer leak implementation detail** into the default view ("MCID fidelity check", "not yet implemented"); they lead with what the reader should do instead.
- Accessibility of the new report UI: `role="list"` on the three list-style-none containers (Safari/VoiceOver drops list semantics otherwise), "Step N of M" announced on action-plan steps whose numbers are decorative, and a real heading on the "Full technical report" trigger so heading navigation no longer skips the section.
- **The publish-readiness gate is now executable code with tests.** It previously existed only as page markup whose sole coverage was a source-text grep — a change could have inverted the ready/warning banner while every test stayed green.
- **CI gates formatting**, `rebuild.sh` preflights the Node version, and `apps/cli`, `packages/analyzer` and `packages/shared` rejoin the version line (the CLI's `--version` had reported 1.34.0 for 21 releases).

### Notes

Documentation corrections: a README bullet still advertised a "Recommendation card" removed in v1.21.0; the shared-report list described Detailed-view content as if it were the default; the backup runbook documented an 08:00 UTC cron for a job that runs at 00:00 UTC. Tests 1,973 → 1,998.

## [1.55.0] - 2026-08-07

The status page now opens as five one-line cards instead of a wall of tables.

### Changed

- **Every section of the `/status` HTML view is now a collapsible card, collapsed by default** — grade distribution, format split, refused uploads, the backup row, and the raw JSON tree. Each card's summary carries its headline fact as a right-aligned peek ("4,143 documents all-time · 12 in the last 24 h", "✓ 13.6 h ago · 28.0 MB"), so a collapsed card still answers its question without a click.
- **An always-visible status strip** sits above the cards: a colored pill (green "All systems normal" / amber "Degraded" / red otherwise), the version, humanized uptime, and the degraded list when present — the at-a-glance answer that must never hide behind a fold.
- **A stale backup card pre-opens.** The one card state that demands attention arrives expanded; healthy and never-run states stay compact.

### Notes

Still zero JavaScript — collapsing is native `<details>/<summary>`, keyboard-accessible, invisible to the CSP. The machine contract is untouched: the JSON body, the negotiation rules (`?json` monitor URL, wildcard-Accept → JSON), and the top-level key allow-list are byte-identical, so UptimeRobot's keyword alert is unaffected — all 67 pre-existing renderer tests pass unmodified, 12 new ones pin the folds and the strip. Tests 1,961 → 1,973.

## [1.54.1] - 2026-08-07

The remediation result now hands you the file with its verdict attached.

### Changed

- **The remediated-file download moved inside the "After Remediation" card.** The card now reads top to bottom: grade, score comparison and per-category explanation, then the download controls (filename recommendation and options unchanged) — instead of a separate download section below both cards.
- **A grade-driven readiness banner sits above the download.** Anything below an A carries an explicit warning that the auto-remediated file still has issues to fix — ideally in the source document — before publishing, absorbing the old blanket manual-review note. A grade-A result gets a "ready to publish" confirmation with a short nudge to spot-check alt text for accuracy, since automated checks verify presence, not meaning. The banner derives its grade exactly the way the score card above it does, so the two can never disagree.

### Notes

Presentation-only change to the remediation results page; the remediation pipeline, downloads, and API are untouched. Tests 1,956 → 1,961 (new source-inspection suite pinning the placement and the grade-A gate).

## [1.54.0] - 2026-08-07

The audit report now leads with a visual, plain-language view built for non-technical document authors — with the complete technical report one toggle away.

### Added

- **Visual report view (new default).** Both the live result and the shared report page open in an infographic-style layout: an oversized grade circle with the score and a plain-English verdict ("Poor — not ready to publish"), color-coded severity count tiles, a one-line WCAG 2.2 AA verdict strip, and a numbered **action plan** that orders fixes by severity — one step open at a time, each with big visual step numbers and plain-language instructions for the source document (Word / PowerPoint / Excel) plus, for PDFs, an Acrobat route drawn from the report's own findings where available. The remediation button stays available in the new view for eligible PDFs.
- **Visual / Detailed toggle.** The upper right of every report switches between the new view and the exact report layout that shipped before this release — nothing was removed, and the preference persists per device. The Detailed view is byte-identical to v1.53.0.
- **"Where the score comes from" bars** carry the score table's full data in the Visual view — score, grade, and severity per category, with the not-scored explanations beneath.
- **Full technical report expander** collects the WCAG criteria detail (with W3C links), executive summary, audit-scope caveat, detailed findings and evidence, PDF/UA checks, methodology, and document metadata behind a single control — full data parity with the Detailed view.
- **The downloaded HTML report mirrors the Visual view**: severity tiles, the verdict phrase, and the ordered action plan now open the file, every legacy section retained; the snapshot exporter forces all accordion steps visible so the download never hides content. Print styles expand everything and keep the tile/bar colors on paper.

### Fixed

- URL page audits (stored in the same shared-report table) can no longer render a false "nothing to fix" card or a blank score in the new view — category-less reports show the grade hero only, and the hero falls back to the page-audit score field.
- The action-plan rail and step badges meet WCAG AA contrast in dark mode, verified with a live contrast audit during development (105 checks passing).
- Legacy shared reports from before v1.21 now derive the same strict-profile grade, score, and categories in both views — the toggle can no longer show two different scores for the same report.

### Notes

Web-only change: no analyzer, API, or database modifications, so previously shared reports get the new view with no migration in either direction. Rollback is layered: the Detailed view itself (one click, always available) and the `pre-report-redesign` git tag. Tests grew **1,879 → 1,956** (web 679 → 756, 9 new test files); lint, typecheck, build green.

## [1.53.0] - 2026-08-05

Every technical code block on the explanatory pages is readable again — and the technical-details page got the full treatment.

### Fixed

- **Twelve mangled "code blocks" converted to real `<pre>` elements.** The schemas, ASCII pipeline flows, auditor SQL queries, sample JSON, the regression-guard snippet, and the deploy commands were rendered inside `whitespace-pre` styled divs. Prettier preserves genuine `<pre>` content but reflows div text, so every format pass re-wrapped these blocks into single horizontally-scrolling lines — worst in the deploy snippet, where shell comments merged into commands. Real `<pre>` elements are whitespace-safe by construction; all blocks were hand-restored to their intended multi-line form, color-coded (sky = structure/SQL keywords, emerald = tools and success events, amber = deletions/guards, purple = types and event names, muted = comments), and given `tabindex="0"` so keyboard users can scroll them.

- **The § 6 schema display had drifted from the real database.** Restored from `migrations.ts` verbatim: the displayed `remediation_jobs` gained the `original_filename` column (added v1.48.0) and shows the real `CHECK` status constraint instead of a comment.

### Added

- **Four new detailed blocks on `technical-details.vue`**: the full audit pipeline (memory-only buffer → per-format dispatch with all three PDF engines → scorer), a worked scoring example showing exactly how weights renormalize when categories don't apply (6525 ÷ 80 = 81.6 → 82, grade B), the structure-tree DOM of a tagged PDF, and the four-stage remediation flow with every delete-and-verify checkpoint marked.

### Notes

Zero-dependency by choice: coloring is inline spans with theme tokens, not a highlighter library — the CSP carries no third-party script and the build gains no weight. The one remaining `whitespace-pre-wrap` (dynamic failure text on the job page) is correct as-is. Tests unchanged at 1,879; lint, typecheck, build green.

## [1.52.0] - 2026-08-05

A silently dead backup job now pages someone.

### Changed

- **A stale backup joins the `/status` `degraded` list.** Since v1.50.0 the page *showed* the last successful backup; now a backup older than `STATUS.BACKUP_STALE_AFTER_HOURS` (30 — nightly cadence plus slack) also appends `"backup"` to `degraded` and flips the payload to `status: "degraded"`, which the uptime monitor's existing keyword alert matches with no monitor-side change. Deliberately unchanged, both pinned by test: `"unavailable"` (no backup has ever completed — the expected state of a fresh deployment) still does not degrade, and the backup can never contribute to `isCoreFailure`, so an overdue backup cannot turn `/status` into a 503 — the service keeps auditing either way.

### Notes

Residual, accepted and documented in the code: deleting `last-backup.json` demotes "stale" to "unavailable" and silences the signal; a live nightly job rewrites the file within 24 hours, so only the compound failure — file gone *and* job dead — stays quiet. The announcement banner is deliberately untouched (monitoring internals, not visitor-facing). Tests 1,877 → 1,879 (API 1,149 → 1,151); lint, typecheck, build green.

## [1.51.1] - 2026-08-05

Documentation release: the backup arrangement is now stated in the standing docs, in general terms.

### Changed

- **README § Security gains a standing "Nightly database backups" posture bullet** — nightly cadence, integrity checks, the five-newest rotation, general location (on-server, beside but outside the application, unreachable from the web), `/status` visibility, and the drill-tested restore path — so the guarantee no longer lives only in per-release history entries. AGENTS.md's repo map now lists `scripts/backup-db.sh` / `restore-db.sh`.

- **Public surfaces no longer print the literal backup directory.** The data-retention § 7 row and the README v1.50.0 entry described the exact location; both now say what a reader actually needs — that snapshots are on the same server, in a dedicated directory beside but outside the application, unreachable from the web. The operator runbook (`docs/database-backups.md`) deliberately keeps exact paths (its commands must be copy-pasteable), and CHANGELOG history is left as written.

### Notes

No code, test, or behavior change; tests unchanged at 1,877. The announcement banner is deliberately untouched — the standing Privacy banner from v1.51.0 already covers backups and shared-report deletion.

## [1.51.0] - 2026-08-05

Shared reports are now actually deleted, and retention no longer hangs off a feature flag. Closes findings #2 and part of #5 from the 2026-08-05 operational assessment.

### Added

- **Cleanup sweep step 8: physical deletion of expired `shared_reports` rows.** `SHARED_REPORTS.EXPIRY_DAYS` (365) has always disabled the link; nothing ever deleted the row, so the table — up to 1 MB of `report_json` per row, written per-file by four paths — grew without bound, and the config comment's "eligible for cleanup" described a cleanup that did not exist. Rows are now deleted once `PURGE_GRACE_DAYS` (30, new config) past expiry.

  **The grace window is the design decision worth recording.** The read gate deliberately answers `410 — This report link has expired` while the row exists: a visitor with a year-old link learns their link was real and aged out, rather than getting a bare `404`. Purging at the moment of expiry would erase that distinction for everyone; a 30-day grace preserves it for the realistic window in which an expired link still gets clicked, then lets the row — and the document-derived strings § 8a documents inside `report_json` — disappear for good. Total stored lifetime: ≈395 days, now stated exactly in the policy (§ 7, policy v1.4). Dedup lookups are unaffected by construction: they already filter to unexpired rows.

### Fixed

- **The retention sweep no longer stops when the remediation feature is off.** `startCleanupInterval()` early-returned when `REMEDIATION.ENABLED` was false — reasoning that predates v1.20.1, when the sweep was purely remediation housekeeping. Ever since, the audit_log purge, the revoked-token backstop, and (as of this release) the shared_reports purge all lived behind that gate: turning the feature off — or restarting PM2 from a shell that never sourced `/etc/environment`, which defaults the flag off — would silently reduce every periodic purge to "once per process restart." Never active in production (the flag is on), but latent, and exactly the kind of coupling that fails years later. The sweep now schedules unconditionally; the remediation-specific steps are cheap no-ops when the feature is off, and a test runs the interval with the flag disabled to hold the line.

### Notes

The sweep does not `VACUUM`: deleted pages are reused by SQLite for future inserts, so the purge bounds *growth*, which is the actual problem — shrinking the file would take a lock better scheduled by an operator than a 5-minute timer. Revisit only if disk pressure ever appears. Tests 1,874 → 1,877 (API 1,146 → 1,149); lint, typecheck, build green.

## [1.50.0] - 2026-08-05

The status page now answers "did last night's backup run?" — remotely, without SSH.

### Added

- **A `backup` section on `/status`,** read from the `last-backup.json` that the backup job writes only after a snapshot passes its integrity check: completion time (UTC + Chicago), age in hours, snapshot size, and the usage-log row count it contains. Rendered on the HTML view as a **Last successful backup** row; `"unavailable"` (with plain-words copy, not an alarm) until the first scheduled run completes; `"stale"` once older than `STATUS.BACKUP_STALE_AFTER_HOURS` (30 — nightly cadence plus slack).

  Privacy posture: the source file carries two absolute server paths; neither crosses into the payload, asserted by a unit test and by the page-wide privacy suite, whose top-level allow-list gains the one key deliberately. Deliberately **not** in the `degraded` list, so enabling the feature cannot trip the uptime monitor's keyword alert before the first backup has ever run; promoting `stale` into `degraded` is the intended follow-up once the cadence has history.

### Changed

- **Default backup location is now beside the repository checkout** — `~/audit.icjia.app/backups` on the production server — instead of `~/backups/audit-db`. Beside, never inside: backups inside the working tree would be deleted by the same `git clean -xdf` that would delete the database, which is the exact disaster they exist to survive. The shell wrapper and the API derive the identical default independently from their own file locations (no shared config to drift), pinned by test. `BACKUP_DIR` still overrides both.

- **The recommended Forge Scheduler command is now just the script path** — no log redirect. Forge captures each run's output itself, and the earlier redirect form could fail on the very first run: the shell opens `>> logfile` before the script executes, so a not-yet-existing log directory kills the job before the script (which creates directories itself) ever starts.

### Notes

Verified against the real pipeline: the local drill's `last-backup.json` renders the row end-to-end. Tests 1,857 → 1,874 (API 1,135 → 1,146; Web 673 → 679); lint, typecheck, build green.

</details>

<details>
<summary><strong>v1.49.0 → v1.40.0</strong> (2026-08-05 → 2026-08-03) — click to expand</summary>

## [1.49.0] - 2026-08-05

Nightly database backups — the top finding of the 2026-08-05 operational review — plus a dated, code-quoting verification of the data-retention policy's storage claims, published on the policy page as a new § 8a.

### Added

- **Nightly SQLite backups.** `apps/api/scripts/backup-db.mjs` snapshots the database with SQLite's online-backup API (better-sqlite3 `db.backup()`) — WAL-safe by construction, where the previously-suggested `cp` cron would miss every committed row still sitting in `audit.db-wal`. Safety properties, each pinned by one of 9 new tests: refuses a missing source (`fileMustExist` — a mispointed job cannot manufacture an empty database and "succeed"), refuses a database without `audit_log` (wrong file = loud error), runs `integrity_check` on the snapshot before keeping it, rotates **count-based** (the newest 5 kept, `BACKUP_KEEP_COUNT` to change; deliberately count- not age-based so disk use stays bounded regardless of manual runs), touches only its own `audit-*.db.gz` files, and writes `last-backup.json` atomically so a silently-stopped backup is observable. Plain JS on purpose — under cron's minimal PATH, `node <file>` is the whole toolchain.

- **Cron wrapper + scripted restore.** `scripts/backup-db.sh` (Forge Scheduler entry point; resolves the repo from its own location, probes for node, pins cwd to `apps/api`) and `scripts/restore-db.sh` (verifies the snapshot first; sets the current DB aside together with its `-wal`/`-shm` — a stale WAL beside a restored main file corrupts it — and deletes nothing). Backups live in `~/backups/audit-db`, outside the working tree, where a `git clean -xdf` cannot reach them. **Restore drill performed the same day**: 68 rows → snapshot → verified restore with a planted stale-WAL case. Setup + drill instructions: `docs/database-backups.md`.

- **§ 8a "Storage verification" on the data-retention page** — a dated evidence annex proving § 8 against the source: the complete seven-table inventory (no BLOB column exists — the DB is structurally incapable of holding file bytes; there is also no user-accounts table), the memory-only upload configuration, the random-name temp-file lifecycles with their `finally` deletes, the exhaustive filesystem-write audit (8 sites, all accounted for), what the process log and the single outbound email can contain, and a verdict table giving each § 8 claim a dated Verified / Qualified / Corrected ruling with the decisive evidence.

### Changed

- **Data-retention policy → v1.3.** The verification found one over-broad claim and the policy now says so instead of quietly narrowing: a **saved or shared** report quotes short strings from inside the document in its findings — metadata fields (title, author, subject, keywords), image alt-text values, link text and destinations, bookmark titles, form-field names — because naming a problem requires showing it. A plain unshared audit stores none of those strings, and page/paragraph text, images, form-field values, and file bytes are never stored anywhere. § 7 gains the backup-snapshot retention row and an honest note that a purged row persists in snapshots roughly 5 further days; § 8's backups bullet now describes the on-server snapshots instead of denying backups exist.

### Notes

The remediation-jobs table carries the same before/after report JSON for its 30-day row life; the `shared_reports` no-physical-delete finding from the 2026-08-05 assessment stands and is stated honestly on the page (the link stops working at 365 days). Tests 1,848 → 1,857 (API 1,126 → 1,135); lint, typecheck, build green.

## [1.48.1] - 2026-08-05

Documentation-accuracy release. Every explanatory surface — the data-retention policy, the technical/scoring pages, README, AGENTS.md — was audited against the code and brought current, and two user-visible corrections shipped alongside. No scored result, endpoint, or stored value changed.

### Fixed

- **The report legend contradicted the scorer.** The severity legend in the layout said Pass means "category score 90–100" and Minor "70–89" — but `SEVERITY_THRESHOLDS` reserves "No issues found" for exactly 100 and labels 70–99 Minor. A category scoring 95 was rendered as Minor by the report while the legend explaining it called the same score a pass. The legend now says 100 and 70–99.

- **`MethodologyCard.vue` hardcoded "WCAG 2.2"** in all four format variants and pinned the quickref link to WCAG22, so under the documented `WCAG_VERSION=2.1` fallback it would contradict every other surface. It now reads `useWcag()` like `technical-details.vue` does.

### Changed

- **Data-retention policy → v1.2** (effective 2026-08-05, § 14 has the dated entry). The corrections it records:
  - **§ 8 claimed IP addresses are never stored.** Every `audit_log` row records the caller's IP address and user-agent, and always has (`migrations.ts` columns, both write paths). Moved to the "stored" list; the policy now says so plainly.
  - **§ 7 claimed the audit log is retained indefinitely.** The cleanup sweep purges it past `SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS` (365) and has since v1.20.1; the sweep description said five tasks where the code runs seven. Also: OTP lifetime corrected to 15 minutes (`AUTH.OTP_EXPIRY_MINUTES`), and the shared-reports row now states what expiry means (the link stops working).
  - **Refused uploads (v1.46.0) are documented** in §§ 2, 7, and 8: a refusal stores the offered file name (sanitized) and a timestamp — no content, no content hash, no score.
  - **§ 10 was six releases behind** (newest entry v1.42.0). Back-filled v1.43.0–v1.47.0 and added the full plain-language entry for the v1.48.0 red/blue audit; the v1.39.0 entry's "publishes no score or grade" claim is now scoped to as-shipped, since v1.44.0 publishes grade distributions.
  - **§§ 12–15 headings were numbered one behind the table of contents** (two sections both rendered "11.") — renumbered, cross-references fixed.
  - § 5 and the stat tiles: veraPDF runs in the audit **and** remediation pipelines; the toolchain tile counts all six tools, not three.

- **v1.37.0's PDF/UA-on-audit change finally propagated.** Five surfaces still said veraPDF runs "only in the remediation pipeline": `technical-details.vue` (pipeline prose, diagram description, tool table), `TechnicalExplainer.vue` (How-It-Works prose, ASCII pipeline, PDF/UA paragraph, privacy bullet), `MethodologyCard.vue`, data-retention § 5, and the README scoring note. All now state that every PDF audit carries the veraPDF PDF/UA-1 verdict.

- **`TechnicalExplainer.vue`** additionally gains a short paragraph on refused formats (legacy binary Office, CSV — v1.45.0 behavior) and a link to the public status page.

- **README**: badges and test counts were ten releases stale (v1.37.5 / 1,594 → v1.48.0 / 1,848 across 111 files); sample `/status` payload refreshed.

- **AGENTS.md** was the worst offender: still described a PDF-only tool scoring "9 categories under two profiles", claimed 876 API tests (1,126), pointed the release checklist at a § 10 location that moved in the section split, and presented the API surface "as of v1.19.0" with PDF-only endpoint descriptions. All corrected; the missing `/api/status`, `/api/health`, `/api/logs` and Nuxt `/status`/`/healthz` routes are now listed.

### Notes

Tests unchanged at 1,848 — no behavior changed; the existing suites (including the source-scan tests over these exact files) pass as-is. Lint, typecheck, and build green.

## [1.48.0] - 2026-08-05

Full red/blue security audit of the whole application. Two findings, both fixed; no critical or high-severity issue found.

### Security

- **R1 — Unsanitised filename persisted from the upload filter (Low/Medium, fixed).** The multer file filter passed `file.originalname` straight to `recordRejectedUpload`, so a refused upload stored its filename verbatim. Confirmed empirically: a 4,040-character name carrying raw `<img src=x onerror=alert(1)>` was written to `audit_log.filename` unchanged, while the success path in `routes/analyze.ts` sanitised the same value correctly.

  It was not exploitable as stored XSS — those rows surface only through the admin-only `/api/logs` (`SELECT *`), and no `v-html` renders log data, so Vue's default escaping stood between it and execution. But it put untrusted, unbounded text into an authenticated UI with a single control in the way, and the rejection path is the *cheapest* request an attacker can make: refused at the filter, so the file body is never even uploaded.

  Fixed at the **writer** rather than the call sites — `recordRejectedUpload` now sanitises internally, so no future caller can reintroduce the gap by forgetting. `recordAudit` additionally clamps `filename` and `user_agent` to 512 characters as a backstop (length only, no character filtering, because `audit-url-page` deliberately stores a URL in that column). `routes/analyze.ts` now calls the same exported sanitiser, so the two paths cannot drift.

- **R2 — Newlines survived filename sanitisation (Low, fixed, pre-existing).** Found by the regression test written for R1. `FILENAME.ALLOWED_CHARS` is `/[a-zA-Z0-9._\-\s]/`, and `\s` matches `\n`, `\r` and `\t` as well as the ordinary space — so line breaks passed the allow-list and were stored. This predates R1 and affected the success path too. A filename is a single line by definition, and anything downstream rendering these rows line-by-line or exporting them as delimited text would inherit it.

  Fixed by collapsing all whitespace to a plain space *before* the allow-list runs, inside `sanitizeStoredFilename` rather than by narrowing the shared config regex — `routes/remediate.ts` uses the same constant to build on-disk names, and changing it there was out of scope for this fix.

### Notes

**Scope.** Endpoint inventory, authentication and authorisation, injection (SQL and template), SSRF, subprocess execution, denial of service and resource limits, secret handling, transport and CSP headers, and the client render path — plus a focused pass on everything added in v1.44.0–v1.47.0, which was the least-audited code in the tree.

**Verified sound, no change needed.** Auth is fail-closed: `authMiddleware` returns the anonymous sentinel *before* reaching JWT verification when `REQUIRE_LOGIN` is off, so the in-repo dev secret is unreachable in the deployed configuration, `adminMiddleware` rejects that sentinel explicitly, and `checkAuthConfig` refuses to boot on a missing or default `JWT_SECRET` when login is enabled. OTPs use `crypto.randomInt` and are bcrypt-hashed; JWT verification pins `algorithms: ["HS256"]`. Share IDs and access tokens are 128-bit and 256-bit random respectively, tokens SHA-256 hashed at rest. SSRF is defended by manual redirect walking with a private/loopback/link-local IP check at every hop. Every subprocess uses `execFile` (never a shell). All SQL is parameterised; the only interpolations are compile-time constants. CORS is pinned to one origin, CSP carries a per-request nonce with no `script-src 'unsafe-inline'`, and `object-src`/`base-uri`/`frame-ancestors` are all `'none'`. `audit_log` retention (365 days) bounds the new rejection rows. Only `.env.example` files are tracked, with placeholder values.

**The v1.44.0–v1.47.0 render path is clean.** Every interpolation in the three new `/status` sections is either wrapped in `escapeHtml` or a number validated through `asCount`; the sole unescaped value is a hex colour read from the compile-time `GRADE_THRESHOLDS` constant. `detectLegacyFormat` compares eight signature bytes and runs one bounded `Buffer.includes` over at most 8 KB, with no allocation proportional to input.

Tests 1,841 → 1,848 (API 1,119 → 1,126); lint, typecheck, build green.

### Deployment-layer findings (live probe of production; fixed in nginx, no code change)

A read-only probe of the deployed service — headers, TLS, exposed artefacts, direct-port reachability — plus a full adversarial suite (SSRF, zip bomb, XML entity-expansion, XXE, concurrency, remediation gate, admin authz, body caps) run against an isolated local instance so production traffic and statistics were untouched. The application tier defended every attack. Three findings, all in the Forge-managed nginx vhost, all **fixed and verified live**:

- **L1 — HSTS was missing on the frontend (Low, fixed).** Helmet sent `Strict-Transport-Security` on the Express API (`/api/*`), but the Nuxt tier — the HTML a browser actually navigates to and latches onto — did not, so the header was absent on every page. `http://` already 301s to `https://`, but without HSTS that first request is downgrade-interceptable. Fixed with `add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;` at the nginx edge, which is where transport security belongs and which blankets both tiers and error pages at once. `preload` deliberately omitted (a one-way commitment needing apex-domain control); `includeSubDomains` scopes to `*.audit.icjia.app` only.

- **L2 — Conflicting `X-Frame-Options` on the frontend (Informational, fixed).** The Nuxt tier sent `DENY` and the nginx vhost added `SAMEORIGIN`; a repeated XFO with differing values is treated as invalid by some browsers. The app already sets its own on every proxied response, so the nginx line only ever produced a duplicate — removed it, leaving each tier one clean value (`DENY` frontend, `SAMEORIGIN` API). `frame-ancestors 'none'` in the CSP was the authoritative control throughout. The deprecated `X-XSS-Protection` line was dropped in the same edit.

- **L3 — Security headers absent on nginx-generated error responses (Low, fixed).** `add_header` without the `always` flag skips 4xx/5xx, so the `/.env` 403 (and other error pages) carried no security headers. Adding `always` restored them; verified against the live 403.

Everything else was confirmed sound at the edge: TLS 1.3 / AES-256-GCM, the API port not reachable externally, `.git`/`.env` denied, no source maps shipped, `http→https` redirect in place. The one residual is accepted: nginx's own 403 deny-page no longer carries `X-Frame-Options` (it has no framable content and never carried a CSP), which is the reason the "remove the duplicate" fix is clean rather than perfect.

## [1.47.0] - 2026-08-05

Two catch-all buckets on one page were both called `other` and meant opposite things.

### Changed

- **`documents_audited.by_format_*.other` is now `unknown_extension`.** It means *the document was audited normally, we just could not classify its filename* — in practice a URL audit whose path ends in something like `download?id=123`. It is near-always zero and exists so the format split always sums to the document total.

  `documents_rejected.by_format_*.other` keeps its name and now has the page to itself. It means the opposite: *refused, and not one of the named unauditable formats* — `.jpg`, `.zip`, and files whose extension lies.

  Sharing one name made the page actively misleading: a zero sitting beside a non-zero, apparently contradicting each other, with nothing on the page to say they were answering different questions. This is a **breaking change to the JSON**, made deliberately after confirming nothing external reads that key.

### Added

- **A "What was audited" section** between the grade distribution and the refusals, so the catch-all's meaning is visible without reading the raw JSON tree. The label there is **Unrecognized extension**, never "Other", and the caveat explains the term even in a window where the row itself is hidden for being zero — otherwise a reader meeting it for the first time in the tree has nothing to go on. It also states plainly that an unclassified filename **is not a refusal**.

  The page now reads as three distinct questions: how did audited documents score, what kinds of document were they, and what could not be checked at all.

### Notes

**One test's stated rationale was corrected rather than its assertion.** `statusHtml.test.ts` carried a test named *"carries no explanatory prose — just the tree and the toggle"*, commented *"the page is the JSON, formatted. Nothing else."* That stopped being true in v1.44.0 when the grade-distribution caveat was added deliberately; it only kept passing because its fixture lacked the fields that trigger the newer sections. It now guards what still matters — that the page does not become an essay with a tree at the bottom — and keeps the same length bound. A test whose stated reason contradicts the design is a trap for whoever reads it next.

Tests 1,833 → 1,841 (Web 665 → 673); lint, typecheck, build green.

## [1.46.0] - 2026-08-04

`/status` now counts what people bring that the tool cannot check at all.

### Added

- **`documents_rejected` on `/status`,** counting refused uploads over 24h / 30d / all time, split by the extension they were offered under (`doc`, `xls`, `ppt`, `rtf`, `csv`, `other`). Rendered on the HTML view as a **Files the tool could not check** section below the grade distribution.

  This answers a question the audit counts structurally cannot. A refused file never reaches the audit path, so it was never recorded anywhere — which is why `by_format_*.other` sat at zero and looked like dead weight. The information was not being bucketed wrongly; it was not being captured at all. Refusals are now recorded at all three rejection sites: the upload filter, the analyze route's content sniff, and the URL / inventory pipeline.

### Notes

**It is a sibling of `documents_audited`, never a bucket inside it.** A refusal has no score and no grade. Folding the two together would inflate the audit total *and* drop every refusal into the grade distribution's `ungraded` bucket, which would quietly destroy the figure v1.44.0 added. The separation is enforced by `STATUS.REJECTION_EVENT_TYPES` being disjoint from `DOCUMENT_EVENT_TYPES`, asserted directly by test rather than only observed through its effects.

**Rejection rows carry a NULL `content_hash`, deliberately.** The remediation audit-gate (`hasRecentAudit`) matches on `content_hash + email` with **no `event_type` filter**, so a hash on a refusal row would let *"this content was refused"* satisfy a check that means *"this content was audited"*. NULL can never match, closing it by construction rather than by remembering to filter — and the multer filter has no buffer to hash at that point anyway, so the guarantee and the mechanics agree. A test probes the gate's own SQL with three different hashes to pin it.

**`other` is genuinely populated in the new block**, unlike `FormatCounts.other`: it covers unrelated types (`.jpg`, `.zip`) and files whose extension lies — a `.doc` renamed to `.docx` is caught by content detection but buckets by its *stated* extension, since that is all the SQL can see.

**`by_format_*.other` was deliberately left in place.** Removing it was considered and rejected: an extension-less filename from a URL audit legitimately lands there (pinned by an existing test), so dropping the bucket would silently break the property that the format split sums to the document total.

**The caveat differs from the grade distribution's** — these are *attempts, not documents*, so one person retrying the same file counts each time, and the copy says so.

**Verified end-to-end** against a running server: four refusals plus one real PDF moved `documents_audited.total` by exactly one, left `by_grade_total.ungraded` at zero, and moved `documents_rejected.total` by four, with the renamed `.docx` landing in `other` as designed.

The JSON gains one top-level key, added to `statusPrivacy.test.ts`'s allow-list as a deliberate decision. Everything reported remains an aggregate `COUNT(*)`: filenames are consumed by the bucketing `CASE` inside SQLite and never cross the boundary.

Tests 1,815 → 1,833 (API 1,112 → 1,119; Web 654 → 665); lint, typecheck, build green.

## [1.45.0] - 2026-08-04

Files the tool recognizes but cannot audit now get an answer instead of a list of what it accepts.

### Added

- **Specific guidance for legacy binary Office files (`.doc`, `.xls`, `.ppt`, and `.rtf`).** These are OLE2 compound binaries — a different container from the OOXML this tool audits, not an older version of the same one — and they cannot store the headings, alt text, table headers or document language an accessibility check looks for. Word and Excel disable their own Accessibility Checker for them for exactly that reason.

  The message names the format, gives the Save As path to the modern equivalent, and states plainly that **converting carries content across but not accessibility structure**, so the user should expect to still add headings and alt text afterwards. That last sentence is pinned by test for all four formats: without it, people convert, re-upload, score badly, and feel misled by the tool that told them to convert.

- **Content-based recognition, so a renamed file is caught.** A `.doc` saved as `.docx` passes every extension check and previously failed with *"check that you are not uploading a renamed file of another type (e.g., .zip, .jpg)"* — told to a user holding a genuine Word document. `detectLegacyFormat` now sniffs the OLE2 signature and scans a bounded 8 KB prefix for the UTF-16LE CFB stream names (`WordDocument`, `Workbook`, `Book`, `PowerPoint Document`), falling back to a generic legacy-binary message for the rest of the family (`.msg`, `.vsd`).

  It deliberately does **not** parse the compound-file container. Doing that properly means reading the CFB header and walking the FAT — a new parser over untrusted input, to compose a sentence. We are not auditing these files, only explaining why we cannot.

- **CSV and TSV get the opposite advice, on purpose.** A CSV has no accessibility structure either, but that is not a defect and telling someone to convert it would be wrong: for raw tabular data CSV is often the right format, and converting it to `.xlsx` to score better produces a worse artifact and a meaningless grade. The message says there is nothing to check, that this is not a fault, and points at the page linking the file — describe the data, state the format and size, identify the header row. A test pins that this copy can never contain "Save As".

### Changed

- **The copy moved to `@file-audit/shared`.** It previously existed only in the browser drop zone, so three server paths still emitted the generic accepted-formats list: a direct `POST /api/analyze` (what the CLI, curl, and the fleet-audit integration actually see), the analyze route's content-detection failure, and the URL / inventory pipeline — the last being where legacy formats show up in bulk, as an agency's back catalogue of `.doc` returning a wall of identical generic failures with no sign that one action fixes all of them. All four call sites now share one source. `legacyFormatMessage` became `unsupportedFormatHint`, since "legacy" stopped being accurate once CSV joined it.

### Notes

**No scored path, response shape, or status code changed.** Rejections still return 400 from the upload filter and analyze route and 422 from the URL pipeline; only the message body differs, so the fleet-audit integration is unaffected. Legacy extensions are still refused at the filter rather than accepted-then-detected, so no upload bandwidth is spent on a file certain to be rejected. `.csv` is deliberately absent from the file input's `accept` attribute — the browse dialog should not offer a format the tool rejects, while a drag-and-drop still produces the explanation.

**Verified over real HTTP**, every path: an honest `.doc` at the extension filter, a `.doc` renamed to `.docx` through the content sniff, an unnamed OLE2 binary falling back correctly, `.rtf`, and `.csv`. Regression check on the controls corpus: `2022-DVFR-Annual-Report-A0.pdf` still scores 100 / A, unchanged.

Tests 1,787 → 1,815 (API 1,091 → 1,112; Web 647 → 654); lint, typecheck, build green.

## [1.44.0] - 2026-08-04

The status page now shows how the documents people check here have actually scored — with the sampling caveat printed beside the numbers rather than left for the reader to infer.

### Added

- **A letter-grade distribution on `/status`, over three time windows.** `documents_audited` gains `by_grade_24h`, `by_grade_30d`, and `by_grade_total`, each an `{A, B, C, D, F, ungraded}` breakdown. The HTML view renders them as a proportional bar plus an exact table per window.

  The counts were already derivable from the database but were not published, and as six bare numbers they say very little. Rendered as a proportion, the same data answers the question most people actually arrive with: are the documents we publish anywhere near accessible? For a manager who has never opened a screen reader, "2,560 of 4,122 scored F" carries a scale that a raw audit count does not.

  Colours and labels come from `GRADE_THRESHOLDS` in `@file-audit/shared` — the same source the report UI scores against — so an `F` is the same red here as on a report, and a future change to the scale cannot leave this page behind.

### Notes

**The sampling caveat is part of the feature, not decoration.** The corpus is self-selected: people upload documents they already suspect have problems, alongside test files, and the same file may be uploaded repeatedly. A reader who takes "62% F" as a population statistic about their agency's document library has been misled by the page. The caveat therefore sits *above* the numbers, and a test asserts it appears both in the section and ahead of the JSON tree on the assembled page, so it cannot drift below the fold in a later edit.

**The buckets reconcile, by construction.** `ungraded` is a real bucket rather than a dropped row: `audit_log.grade` is nullable (failed audits, and rows predating the column) and any unrecognized value funnels there too. Every window's buckets sum to the document total printed beside it, asserted per window by test — two figures on one page that disagree read as a broken page, and would undermine the caveat sitting directly above them. The row is rendered only when non-zero, so a normal day shows no permanent zero.

**The chart is accessible.** The proportional bars are `aria-hidden`; the meaning lives in a real `<table>` with `scope`d headers, inside a labelled `<section>`. The page also gained an `<h1>` — it had none, which would have left the new `<h2>` orphaned. An accessibility tool shipping an inaccessible chart would be its own worst advertisement.

**The machine contract is additive.** The new keys are nested inside `documents_audited`, so the top-level allow-list is untouched and every existing consumer — UptimeRobot's keyword alert on `degraded`, the fleet-audit project's `/api/audit-url` calls — reads exactly what it read before. A payload predating the fields renders no distribution rather than breaking, so shared reports and an older API build still work; pinned by test.

Verified by rendering the built output at production-shaped figures and inspecting it in both colour schemes and at a 390px viewport, where the three windows stack without horizontal overflow.

Tests 1,764 → 1,787 (API 1,084 → 1,091; Web 631 → 647); lint, typecheck, build green.

## [1.43.0] - 2026-08-04

The status page is no longer a dead end, it no longer costs you a browser tab, and a stray click can no longer discard a running audit without warning.

### Added

- **A link back to the audit tool on the HTML status page.** `/status` is a bare Nitro route with none of the site's chrome, so anyone arriving from a monitor alert, a bookmark, or a pasted link had no way into the app at all — the browser Back button only worked for people who came from the site. The toolbar now carries the app name with a back arrow on the left, opposite the existing "View raw JSON" toggle on the right. The label comes from `BRANDING.APP_SHORT_NAME` through `runtimeConfig` rather than being hardcoded, so it follows a rebrand; the arrow is `aria-hidden` so it is not announced ahead of the link name.

- **A warning before a click throws away a running audit.** An audit lives entirely in the page — a single file is an in-flight request, a batch is a client-side loop over the queue — so leaving discards it with no way back short of re-uploading and waiting again. Leaving now asks first.

  **It is silent unless an audit is actually running.** No banner, no caution text, no interception on an ordinary click. A permanent warning would fire on nearly every visit and become the kind of notice people dismiss unread, which is worse than none.

  Three separate exits needed covering, because the browser treats them as unrelated events: `beforeunload` catches real document navigations (the **Status** link — a plain `<a>` by design — plus FAQs, reload, and closing the tab, none of which the router ever sees); a router guard catches in-app links like **What's New**, which never unload the document; and `goAnalyze` asks for itself, since clicking the site title to reset navigates to the route it is already on and so trips neither hook, while mid-batch it abandons the queue. The prompt is the browser's native dialog rather than a bespoke modal — keyboard-operable, screen-reader announced and correctly modal for free, where a hand-rolled one would need a focus trap, `aria-modal`, Escape handling and focus restoration to match.

### Changed

- **The header "Status" link opens in the same tab.** It opened in a new one to protect an in-progress audit, but that left a stray tab behind on every visit — and the warning above now protects the audit directly, which the new tab only did by accident. Pinned by a test that fails if `target=` reappears on that anchor. The announcement-banner and "What's New" links to `/status` already navigated in-tab and are unchanged.

### Notes

**The machine contract is untouched.** `/status`, `/status?json`, and any wildcard-`Accept` request return exactly the JSON they returned before — same payload, same status codes, same `Link` header. Only the HTML representation changed. Verified against the built server with the API deliberately stopped, so the degraded path was exercised too: `/status?html` still renders the tree (`{"status":"down","web":"ok","api":"down"}`) with the back link intact, while `?json` and the bare URL both stayed `application/json`.

Both new hrefs and the app name are HTML-escaped like every other value on the page, asserted by test — they are our own config today, which is exactly why they would be easy to leave unescaped.

**Verified in a live browser** against the built server, every branch: idle, a synthetic `beforeunload` is not cancelled and an in-app navigation is never intercepted (0 prompts); with an audit running, `beforeunload` cancels, the router guard asks and answering "no" leaves the route unchanged while "yes" proceeds, and the site-title reset asks only while running. The flag clears on unmount, so a confirmed departure does not leave it stuck true and prompting on every later click.

Tests 1,748 → 1,764 (Web 615 → 631); lint, typecheck, build green.

## [1.42.1] - 2026-08-03

In-site links to `/status` now request the HTML view explicitly.

### Changed

- **Every link to `/status` from the site — the header "Status" link and both announcement-banner entries — now points at `/status?html`.** Browsers already received HTML through `Accept` negotiation, so this changes nothing a visitor sees; it makes the intent legible in the markup, survives any future change to how negotiation works, and mirrors `?json`, the monitor URL. Both audiences now have an explicit address rather than relying on a header. Pinned by test, including that no announcement entry links to the bare `/status`.

- **The in-page toggle and the `Link` header use the short form** (`/status?json`, `/status?html`) rather than `?format=`. `?format=json|html` still works and is unchanged.

Tests 1,747 → 1,748 (Web 614 → 615); lint, typecheck, build green.

## [1.42.0] - 2026-08-03

`/status` now renders as a readable JSON tree in a browser, while machines keep getting exactly the JSON they got before.

### Added

- **A human-readable HTML view of `/status`**, shown automatically to browsers. The payload is rendered as a syntax-coloured, collapsible JSON tree — the view a browser JSON formatter extension would give you — so someone curious about the service sees structure rather than a wall of text. No explanatory prose: the page is the JSON, formatted, plus a "View raw JSON" toggle.

- **`/status?json` — an explicit JSON URL for uptime monitors.** Pointing a monitor at this makes its contract self-describing and immune to any future change in content negotiation: the URL states what it wants, so no `Accept`-header behaviour can hand it HTML and silently blind a keyword alert. `?html` is the mirror image, and `?format=json|html` also works (that is what the in-page toggle links to).

### Notes

**This is additive; the machine contract is unchanged.** JSON remains the default for everything that is not unambiguously a browser. Only an explicit `text/html` in `Accept` selects the HTML view — a wildcard `Accept`, which UptimeRobot and curl send, still receives JSON. The payload itself is byte-identical and the top-level key allow-list in `statusPrivacy.test.ts` is untouched: the HTML view is advertised to JSON clients through a `Link: </status?format=html>; rel="alternate"` **header**, because adding a field for it would have changed the payload every monitor reads.

**The page contains no JavaScript.** Collapsing uses native `<details>`/`<summary>` and the toggle is an ordinary link. That keeps it clear of the app's nonce-based CSP (`script-src` has no `'unsafe-inline'`, so an inline script would need a nonce threaded through a non-Vue route), and it works with JS disabled — plausible for someone poking at an unfamiliar status URL. Every key and value is HTML-escaped, asserted by test, even though nothing in the payload is currently attacker-shaped.

Tests 1,725 → 1,747 (Web 592 → 614); lint, typecheck, build green.

## [1.41.2] - 2026-08-03

`rebuild.sh` now re-executes itself after `git pull`, so a deploy always runs the code it just fetched.

### Fixed

- **`rebuild.sh` pulled a new copy of *itself* and then kept executing the old one.** bash reads a script lazily, by byte offset — it does not read the whole file up front. When `git pull` (line 219) rewrites `rebuild.sh` mid-run, bash keeps reading from its saved offset into the **new** contents. The visible symptom: the v1.41.1 deploy fetched the fixed smoke checks but ran the v1.41.0 ones, so the same false `502` / `502000` output appeared even though the fix was already on disk. The worse, unobserved case is the offset landing mid-line and bash executing a fragment of a command.

  The script now re-execs once, immediately after the pull and only when the pull actually moved `HEAD`, so every later step runs the freshly fetched code. A guard environment variable prevents recursion, and the pre-pull SHA is carried across the re-exec so the failure banner still prints a rollback target that predates the deploy. Verified by simulation: re-execs exactly once when `HEAD` moves, not at all when it does not, and the rollback SHA survives.

### Notes

**The `Sourcemap is likely to be incorrect` warnings during `pnpm build` are cosmetic and expected.** They come from `@tailwindcss/vite` (and Nuxt's module-preload polyfill) transforming files without emitting a sourcemap, so Vite warns that the *server* build's sourcemap may be imprecise for those chunks. They do not affect the shipped application. Client sourcemaps are already disabled — the built client bundle contains **zero** `.map` files, so no source is exposed to browsers. No action needed.

## [1.41.1] - 2026-08-03

Fixes the post-deploy smoke checks added in v1.41.0, which reported false failures against a healthy deploy.

### Fixed

- **The smoke checks probed before the app was listening, reporting `502` on a perfectly healthy deploy.** `pm2 restart` returns as soon as the process is *spawned*, not when it is accepting connections, so the probes were measuring the script's own impatience. They now wait for `/healthz` to answer 200 (polling every 2s, up to 60s) before probing, and say explicitly when they gave up waiting so a slow start is not mistaken for a fault.

- **`HEAD` probes reported a nonsense `502000` status.** The probe used `-X HEAD`, which leaves curl waiting for a response body that a HEAD response never sends; curl blocked until `--max-time` and exited non-zero, printing the real code *and* the `|| echo "000"` fallback. Now uses `--head`, and the fallback can no longer concatenate — an absent response reads as a clean `000`.

Both bugs were in the deploy script's self-check only. **No application code was involved, and production was healthy throughout** — verified live during diagnosis: v1.41.0, `status: ok`, `GET` and `HEAD` both 200 on `/status` and `/healthz`.

The `robots.txt` / `favicon.ico` 404s the checks reported were **real** — an nginx configuration issue on the droplet, not a build problem. See the v1.41.0 notes below for the diagnosis. **Resolved on the server 2026-08-03**; all five smoke-check probes now pass.

## [1.41.0] - 2026-08-03

Header cleanup: adds a Status link, removes the redundant Analyze link, and makes the site title keyboard-operable. Adds post-deploy smoke checks that catch the production `robots.txt` 404.

### Added

- **A "Status" link in the header**, pointing at `/status`. It is a plain `<a>`, **not** a `<NuxtLink>` — `/status` is a Nitro *server* route with no Vue page behind it, so a NuxtLink would navigate client-side, find no match, and render the SPA "Page not found: /status" without ever contacting the server. That exact bug shipped in v1.39.0; a test now pins the element type so it cannot return. Opens in a new tab so clicking it mid-audit cannot discard an in-progress report.

- **Post-deploy smoke checks in `rebuild.sh`.** Non-fatal — PM2 has already restarted successfully by then, so a failed probe is information rather than a reason to abort a working deploy. Probes `/healthz`, `/status` (GET **and** HEAD), `/robots.txt` and `/favicon.ico`, and prints the exact nginx fix when the last two fail.

### Changed

- **The "Analyze" links are gone from both the desktop nav and the mobile dropdown.** Clicking the site title clears results and starts a new file — behaviour the title already had, now the single obvious way to do it. Both were removed so mobile and desktop do not end up with different navigation.

### Fixed

- **The site title is now keyboard-operable (WCAG 2.1.1).** It was a bare `<h1>` with an `@click` handler: no focus, no Enter activation, no role — unreachable without a mouse. Now that it is the *only* way to reset, that would have been a real barrier, and a poor one to ship on an accessibility auditing tool. It is an `<a href="/">` wrapped in the `<h1>`, which brings keyboard focus, Enter activation, middle-click/open-in-new-tab and no-JS behaviour for free; `@click.prevent` adds the state reset.

### Notes

**`/robots.txt` and `/favicon.ico` 404 in production, and this release does not fix it — the fix is on the server.** Diagnosed conclusively: every working static asset (`/favicon.png`, `/llms.txt`, `/og-image.png`) returns `etag` + `last-modified`, i.e. served by Nitro through the proxy; these two return nginx's own HTML 404 with no etag. They are precisely the two paths in Laravel Forge's default vhost template:

```nginx
location = /favicon.ico { access_log off; log_not_found off; }
location = /robots.txt  { access_log off; log_not_found off; }
```

An exact-match `location =` block outranks the `proxy_pass` to Nuxt and resolves against the vhost `root` (Forge's default `/home/forge/<site>/public`), which holds neither file for a Nuxt app — so nginx answers 404 itself and never forwards the request. **Fix:** delete those two blocks from the site's nginx config, then `sudo nginx -t && sudo service nginx reload`. Until then the entire `robots.txt` is missing in production; `/status` and `/healthz` are still covered by their `X-Robots-Tag` headers, but `/login`, `/my-history`, `/history` and `/publist` have no backstop.

> **RESOLVED 2026-08-03.** Both blocks were deleted from the production vhost and nginx reloaded. Verified live: `/robots.txt` returns `200 text/plain` with every `Disallow` intact, and `/favicon.ico` returns `200 image/vnd.microsoft.icon`. This also closes the unexplained `/favicon.ico` 404 that had been open since v1.28.0 — same root cause. The post-deploy smoke checks now pass all five probes.

Tests 1,722 → 1,725 (Web 589 → 592); lint, typecheck, build green.

## [1.40.3] - 2026-08-03

`/status` and `/healthz` now answer HEAD requests, which several uptime monitors send by default.

### Fixed

- **`GET /status` and `GET /healthz` returned 404 to HEAD requests.** Both were Nitro `*.get.ts` route files, so Nitro matched only GET. Several uptime monitors — UptimeRobot among them — send HEAD by default, and one configured that way would have reported the service **down while it was perfectly healthy**: the worst kind of monitoring failure, because it teaches you to ignore the alert. Both files are now unsuffixed (`status.ts`, `healthz.ts`), which matches any method, with an explicit guard narrowing that back to GET and HEAD; anything else gets `405` with an `Allow: GET, HEAD` header.

  A HEAD request runs the **real probe** rather than short-circuiting, so the status code reflects reality — a HEAD that always returned 200 would be worse than the 404 it replaced. Verified against the built server: with the API down, `GET` and `HEAD` both return 503; with it up, both return 200, and `POST`/`DELETE` return 405. `X-Robots-Tag: noindex, nofollow` is still set on every response.

`GET /api/status` on the Express tier already handled HEAD — Express routes GET handlers for HEAD automatically — so no API change was needed.

Tests 1,713 → 1,722 (Web 580 → 589); lint, typecheck, build green.

## [1.40.2] - 2026-08-03

Moves the Scoring Rubric from the top navigation to the footer.

### Changed

- **"Scoring" now lives in the footer link row** rather than the header nav, restyled to match the neighbouring Changelog / What's New / Data Retention links. The rubric dialog itself is unchanged — same content, same behaviour, just a different trigger location. This also moves it out of the auth-gated `<nav v-if="user">`, so its visibility no longer depends on login state.

### Fixed

- **Corrected a wrong comment and test rationale** introduced in v1.39.2. Both asserted that the header's `<nav v-if="user">` never renders for ordinary visitors. It does: `/api/auth/me` returns `{ "email": "anonymous" }` rather than `null` while `AUTH.REQUIRE_LOGIN` is `false`, so `user` is truthy. The "What's New" link's placement outside that nav is still correct — enabling login, or changing the anonymous sentinel to `null`, would silently hide anything inside it — but the stated reason was wrong and would have misled the next reader.

Tests unchanged at 1,713; lint, typecheck, build green.

## [1.40.1] - 2026-08-03

Clears the last fixable dependency advisory left after v1.40.0.

### Security

- **`esbuild` pinned to `^0.28.1`** (was 0.27.3), closing a low-severity advisory covering arbitrary file read via esbuild's *development* server — a surface this application does not expose in production, which is why it is low. The override is free: Vite 7.3.6 already declares `^0.27.0 || ^0.28.0`, and 0.28.1 was in the tree via nitropack; only `@nuxt/fonts` was still holding 0.27.3. The tree now resolves to a single esbuild version.

### Notes

One advisory remains open and is **not actionable**: a medium-severity `@nuxt/ui` issue where `UAuthForm` / `UForm` SSR markup omits `method`. No patched version exists yet. It also does not apply here — this application uses `UFormField` (a field wrapper), not `UForm` or `UAuthForm`, and only on the login page, which is inert while `AUTH.REQUIRE_LOGIN` is `false`. It will close when upstream ships a fix.

Tests unchanged at 1,713; lint, typecheck, build green.

## [1.40.0] - 2026-08-03

Dependency security release: clears every open Dependabot advisory. Adds a local-time field to `/status`.

### Security

- **All ~25 open dependency advisories are resolved,** including high-severity ones in `postcss`, `tar`, `brace-expansion`, `shell-quote`, `ws`, `js-yaml`, `lodash`, `linkify-it`, `picomatch`, and `vite`. Every one was a *transitive* dependency of build tooling (nuxt, nitropack, puppeteer, `@nuxt/ui`) rather than of application code.

- **Dependabot could not fix these itself, and its failing runs were the symptom rather than a broken CI job.** It reported `security_update_not_possible` — e.g. postcss `latest-resolvable-version: 8.5.8` against `lowest-non-vulnerable-version: 8.5.18` — because it attempts to bump a transitive package in isolation against the *locked* tree. The declared semver ranges already permitted the patched versions; nothing had refreshed the lockfile. Fixed with explicit `pnpm.overrides` pinning each affected package to its lowest non-vulnerable version, using version-scoped keys (`brace-expansion@2` / `@5`, `picomatch@2` / `@4`, `h3@1`, `vite@7`) where two major lines legitimately coexist.

- **Direct dependency bumps** from the three open Dependabot PRs: `fast-xml-parser` 5.9.3 → 5.10.1, `sharp` 0.34.5 → 0.35.0, `svgo` 4.0.1 → 4.0.2.

### Added

- **`last_audit_at_chicago` on `/status`** — the same instant as `last_audit_at`, rendered in `America/Chicago`. Derived from the UTC value rather than stored separately, so the two can never disagree; `null` when there is no audit yet or when Node lacks full ICU.

### Notes

**Framework versions are deliberately unchanged.** A blanket `pnpm update -r` does resolve every advisory, but it also performs in-range minor upgrades — `nuxt` 4.4.7 → 4.5.1 and `@nuxt/ui` 4.5.1 → 4.10.0 — and Nuxt 4.5.1 pulls `unhead` 3, which drags in `h3@2.0.1-rc.26`, a **release candidate**. Two incompatible `H3Event` types then coexist and `pnpm typecheck` fails on every Nitro route, including the pre-existing `/healthz`. Targeted overrides give the security fixes without moving the framework; upgrading Nuxt should be its own release with its own testing.

`fast-xml-parser` is the XML engine behind every DOCX/PPTX/XLSX check, so a behaviour change there would move scores silently rather than throw. Verified by auditing the four OOXML control documents on both 5.9.3 and 5.10.1: results are identical (92/A, 80/B, 90/A, 90/A).

Tests 1,711 → 1,713 (API 1,082 → 1,084); lint, typecheck, build green.

</details>

<details>
<summary><strong>v1.39.3 → v1.30.0</strong> (2026-08-03 → 2026-07-01) — click to expand</summary>

## [1.39.3] - 2026-08-03

The status page's document counts now refresh within seconds instead of up to a minute.

### Changed

- **`/status` database aggregates are cached for 5 seconds instead of 60.** Auditing a document and then checking the status page showed the count unchanged, which reads as the page being broken rather than merely cached. The original 60s value mistakenly applied the engine-probe cost reasoning to queries that have no such cost: a `COUNT(*)` over a few thousand rows is sub-millisecond, and a request flood is already bounded by the endpoint's own 120/min per-IP limiter. Freshness is worth far more here than the handful of scans the longer cache saved.

The **engine-probe cache is unchanged at 10 minutes** and is the one that actually matters — those probes spawn processes including a veraPDF JVM, so their cost must stay decoupled from how often a monitor polls. The two TTLs are deliberately independent; conflating them is what caused this.

Tests unchanged at 1,711 (they assert against the constant, not a literal); lint, typecheck, build green.

## [1.39.2] - 2026-08-03

Makes the v1.39.1 announcement archive actually reachable: "What's New" now appears in the header and footer.

### Added

- **A "What's New" link in the site header and footer,** both pointing at the `/announcements` archive. v1.39.1 added the archive but linked it only from the announcement banner — which shows one entry and is *permanently dismissible*, so the archive disappeared at exactly the moment it became useful. Both new links render on every page regardless of banner state.

### Fixed

- **The header link is placed outside the signed-in-only navigation.** The header's main `<nav>` is `v-if="user"`, and `AUTH.REQUIRE_LOGIN` is `false`, so that block never renders for ordinary visitors — a link added inside it would have looked correct in review while being invisible to essentially everyone. A test asserts the link is not inside that gated block.

### Notes

Wording is "What's New" rather than "Updates" because the footer already carries a "Changelog" link to the technical `CHANGELOG.md` on GitHub; two adjacent links named "Updates" and "Changelog" would invite the question of which is which, whereas "What's New" reads as the plain-language counterpart.

The banner entry was extended rather than replaced by a new one. v1.39.1's entry had not yet deployed, so prepending would have buried the status-page announcement a second time before any visitor had seen a working version of it.

Tests 1,701 → 1,711 (Web 570 → 580); lint, typecheck, build green.

## [1.39.1] - 2026-08-03

Hotfix for v1.39.0: the banner link to the new status page 404'd. Adds an archive of past announcements.

### Fixed

- **The "View the status page" link in the home-page banner no longer shows "Page not found: /status".** `/status` is a Nitro *server* route, not a Vue page, so the Vue router has no match for it. The banner used an ordinary `<NuxtLink>`, which navigates **client-side** — the router found nothing, rendered its own 404, and never contacted the server. Visiting the URL directly always worked, which is what made it look like a deploy problem rather than a link problem. Announcement entries now carry a `linkExternal` flag that forces a real document navigation; it is required for any link whose target is a server route. Both states are pinned by tests so this cannot ship broken again.

### Added

- **An archive of every past announcement at `/announcements`,** linked as "See all updates" from the banner. The banner shows only the most recent entry and can be dismissed permanently, so previous updates were otherwise unreachable. The archive applies the same WCAG-version filter the banner does, so it never shows an announcement that does not describe the running configuration.

### Notes

The banner entry for the status page had its `id` bumped rather than being replaced by a new entry. Prepending a new announcement would have buried the status-page one — which, because of the bug above, no visitor could successfully act on. Changing the id re-shows it once, including to anyone who had already dismissed it.

Tests 1,698 → 1,701 (Web 567 → 570); lint, typecheck, build green.

## [1.39.0] - 2026-08-03

Adds a public service-status page at **`https://audit.icjia.app/status`** — health, engine checks, and how many documents the tool has audited, as JSON. No scoring change: every score, grade and verdict is byte-identical to v1.38.2.

### Added

- **`GET /status` — a public, unauthenticated service-status document.** Reports both tiers (`web`, `api`), the database, live checks of all three audit engines (qpdf, veraPDF, Chromium), the API process's uptime, and aggregate usage: documents audited in the last 24h / 30d / all time, split by format (PDF, DOCX, PPTX, XLSX). It answers two questions that previously had no answer without SSH access — "is the service healthy?" and "is anyone using it?" — and is intended for internal developers and interested managers. Served by the Nuxt tier so a single URL covers both processes, since production nginx sends `/api/*` straight to Express.

- **Tiered failure semantics, so a monitor is not paged for a non-outage.** A core failure — API unreachable, database down, or qpdf missing — returns `503` with `"status":"down"`. An optional engine failing returns `200` with `"status":"degraded"` and a `degraded: […]` array naming it. veraPDF or Chromium being unavailable removes the PDF/UA verdict or page audits, but document auditing still works, so treating either as an outage would be wrong. Adding an uptime-monitor keyword alert on `degraded` is what catches a silently broken engine — veraPDF can die while every other signal reports a healthy 200.

- **Two independent cache TTLs.** Database aggregates refresh every 60s; engine probes every 10 minutes. The probes spawn processes including a veraPDF JVM, so a single short TTL would mean a monitor polling at UptimeRobot's 5-minute default misses the cache on *every* check — roughly 288 JVM starts a day purely to answer monitoring traffic. With the split, probe cost is bounded by the TTL rather than by poll frequency. `engines.checked_at` reports how stale a passing result is.

### Security

- **The status document discloses no identifying data, by construction and by test.** The endpoint is public, so every figure it reports is an aggregate `COUNT(*)` or a boolean about a local engine. No filename, email address, IP, user-agent, or content hash is serialized — filenames are consumed by the by-format `CASE` expression *inside SQLite* and never cross the module boundary. Probe failures collapse to a closed reason enum (`not_configured` / `not_executable` / `timeout` / `error`) rather than echoing subprocess stderr, which routinely embeds absolute paths; the real error is logged server-side only. This is the same class of leak v1.38.0 fixed for veraPDF, so it is enforced by a test that seeds identifying values and fails the build if any reaches the payload, plus an allow-list assertion on the top-level key set so a field cannot be added by accident.

- **`/api/status` is exempt from the global rate limiter and carries its own per-IP cap.** The Nuxt tier proxies `/status` over loopback, so every browser hit arrives at Express as `127.0.0.1` and shares one global bucket. Left under the global limiter, ordinary site traffic could exhaust that budget and 429 the status page — making it unavailable precisely when someone is checking whether the service is healthy.

- **Both `/status` and `/healthz` are excluded from search indexing**, via `robots.txt` and an `X-Robots-Tag: noindex, nofollow` response header. Both, because robots.txt is advisory and only consulted by well-behaved crawlers, while the header is honoured even when the URL is reached directly.

### Fixed

- **The qpdf check probes the binary the analyzer actually uses.** `qpdfService` resolves qpdf through a fallback chain (`$QPDF_PATH`, then `PATH`, then `/opt/homebrew/bin`, then `/usr/local/bin`); probing a bare `qpdf` instead would have reported a false **outage** anywhere PATH lacks those directories — the normal case under PM2 — returning 503 and paging an operator about a service that was auditing documents perfectly well. `QPDF_BIN` is now exported and shared.

- **A core failure reaches the caller with its diagnosis intact.** Express answers 503 *with* a full payload naming the broken component, but `$fetch` throws on any non-2xx, so the web tier would have discarded that body and reported a bare `"api":"down"` — throwing away the exact information the endpoint exists to deliver. When the API is genuinely unreachable the response is deliberately minimal (`{"status":"down","web":"ok","api":"down"}`) rather than partial, because without the API no count or engine result is knowable and emitting zeros would be a false statement rather than a missing one.

### Notes

Two metrics were considered and deliberately left out. **Page-audit counts** are available but excluded: the document-versus-web-page distinction is inscrutable to the non-technical readers this page is written for and raises more questions than it answers (the plumbing is generic over event types, so adding it later is a one-line change, and a test asserts the key is currently absent). **Report-sharing counts** are excluded because sharing is not observable — a row records that a report was *generated*, never whether its link was copied or sent to anyone — so any figure published under the word "shared" would be an assertion the application cannot support.

`/healthz` is unchanged and retained as a dependency-free liveness fallback: it runs no engine probes and touches no database, so it still answers when `/status` cannot.

Tests 1,644 → 1,698 (API 1,041 → 1,082 / Web 554 → 567 / CLI 49); lint, typecheck, build green.

## [1.38.2] - 2026-07-26

Completes the v1.38.1 reordering: the **second** PDF/UA panel now sits below the blocking issues too. No scoring change.

### Fixed

- **The "PDF/UA-1 signals" card no longer renders at the top of the report, above the critical issues.** v1.38.1 moved the veraPDF verdict below the blocking issues, but missed this second, separate PDF/UA surface — it is rendered by `ScoreCard` itself, so it appeared inside the score hero, above the "N critical issues must be fixed before publishing" banner. Both PDF/UA panels are now grouped together below the issues. `ScoreCard` gained a `showPdfUaSignals` prop (default `true`) so the remediation page's before/after cards are unchanged.

- **PDF/UA-1 signals are no longer presentable as a WCAG pass.** The card leads with a "Conformance signals · beyond the WCAG score" banner over a green "N of 6 essentials met" readiness box, which reads as a pass — on a document that may simultaneously carry critical WCAG failures. PDF/UA-1 essentials are *structural* markers (tagged, marked, fonts embedded); they cannot tell whether alt text is meaningful or the reading order makes sense, which is exactly what the grade measures. When Critical issues remain, the card now states that meeting the essentials does not mean the document is accessible, and names how many issues are still outstanding — counted with the same helper the action banner and the veraPDF panel use, so all three numbers agree.

Tests 1,637 → 1,644 (Web 547 → 554); lint, typecheck, build green.

## [1.38.1] - 2026-07-26

Report layout fix: blocking issues now come before the informational PDF/UA panel. No scoring change — every score, grade and verdict is byte-identical to v1.38.0.

### Fixed

- **Critical issues are now shown above the PDF/UA-1 (veraPDF) panel, not below it.** The two checks answer different questions, and only one of them decides whether a document can be published: PDF/UA-1 verifies the file's formal tagging, while the WCAG grade reflects whether people can actually use the document. Because of that, veraPDF can return a green "✓ Pass" on a document that still carries Critical WCAG failures — and the panel was rendering *above* the "N critical issues must be fixed before publishing" banner. An author, especially a non-technical one, reads the first green badge as "done" and stops scrolling. The order on both the audit page and shared reports is now: score → critical-issues banner → issues to fix (with fix steps) → auto-remediate / source-document notice → PDF/UA-1 panel → methodology → category scores. The ordering is pinned by a test so it cannot silently regress.

- **A PDF/UA-1 "Pass" no longer reads as a publishing green light while Critical issues remain.** When veraPDF passes but the document still has Critical WCAG failures, the panel now states plainly that this is not a green light, names how many critical issues are still outstanding, and explains the distinction in one sentence. It counts those issues with the same helper the action banner uses, so the two numbers can never disagree. A document that genuinely has no critical issues still shows the plain "Pass" exactly as before, and the panel is unchanged on the remediation page, which reuses it without category data.

Tests 1,624 → 1,637 (API 1041 / Web 534 → 547 / CLI 49); lint, typecheck, build green.

## [1.38.0] - 2026-07-26

A fresh-eyes review of the audit algorithms, followed by fixes for the five defects it confirmed. **This release changes scores and verdicts for some documents** — see the note at the end. It is also a **security release**: it closes a remotely-triggerable denial of service, a secret-inheritance gap, and a path-disclosure leak.

### Fixed

- **A structure tree that contains nothing is no longer treated as a tagged document.** Both the score and the WCAG verdict tested only whether a `StructTreeRoot` object *existed*. A file whose tag tree held nothing — every character of body text outside it — therefore earned a perfect Text Extractability (100) and a clean "no automated WCAG failures" verdict, while the **same file with the root stripped** correctly failed 1.3.1. Adding an empty root laundered a failing document into a passing one. Such a document now scores 50 (identical to untagged, which is what it is for a screen-reader user) and fails 1.3.1 with an explanation. The detection is a conjunction of independent signals, each of which must be *present-and-empty* rather than merely absent, so a gap in any single signal can only suppress the finding — never fabricate one.

- **Content images that were never tagged as `<Figure>` are now counted and failed.** They are *strictly worse* than a tagged figure with missing alt text — they are absent from the reading order entirely — yet the tool counted only tagged figures, so the worse case scored N/A and dropped out of the weighted average. A document with 10 untagged content images scored **100/A with a clean verdict**, while the same document with 1 of 10 figures missing `/Alt` scored 98/A and failed 1.1.1. Untagged content images now count against alt-text coverage and raise a confirmed 1.1.1 failure. The count is measured from PDF.js's artifact-aware content-stream walk, so graphics the author correctly marked as decorative `/Artifact`s are excluded — the noise that made this signal advisory-only before.

- **A `StructTreeRoot` written directly inside the Catalog is no longer invisible.** The root can be a direct dictionary rather than its own indirect object, in which case it is not an entry in the object map at all and the previous `/Type` scan could never find it. A real, populated structure tree consequently read as **depth 0** (reporting a false "flat tree" and dropping Reading Order to 30/Critical), headings fell back to object-number order instead of document order, the per-page MCID map came back empty so reading-order fidelity could never be computed, and the `/RoleMap` was only followed when the root was a reference — silently discarding role-mapped headings and tables. The root is now resolved through the Catalog's own pointer in either form, with the old scan kept as a fallback. `/RoleMap` resolution also moved to a pre-pass, so it no longer depends on the order objects happen to appear in.

- **A false "images painted beyond the tagged figures" advisory.** It compared the raw image count against the figure count, ignoring artifacts entirely — so a document whose only extra images were correctly artifacted decorative graphics was told they were "missing from the reading order entirely." It fired on a control that otherwise scored a perfect 100/A. Fixed as a consequence of the artifact-aware count above.

### Security

- **Denial of service via a crafted structure tree (fixed).** A PDF's structure tree is an object *graph*: nothing prevents a `/K` entry from naming an ancestor (a cycle) or two elements from sharing a child (a DAG). Four walkers — tree-depth measurement, list analysis, table analysis, and the page-tree fallback — resolved indirect references with no visited-set, so every *path* through the graph was re-expanded: cost grew exponentially in the depth limit rather than linearly in the object count. Measured against the unguarded code, a **three-object** cyclic tree took the depth walker **9 seconds** at a fanout of 2 and never returned at a fanout of 3. Because this work runs synchronously in the main API process (only the qpdf subprocess and the PDF.js pass were time-boxed), a single small upload could block the event loop for every other request, health checks included — and PM2's `max_memory_restart` could not catch it, since a blocked loop does not grow the heap. All four walkers now carry the same visited-set guard the other four walkers already had. Real documents are unaffected: all 23 control PDFs report byte-identical structure-tree depths.

- **veraPDF no longer inherits the API's secrets.** `buildChildSpawnEnv()` — the denylist already applied to qpdf and to the OOXML and remediation workers, precisely because they parse attacker-controlled bytes — was not applied to veraPDF, a JVM parsing hostile PDFs. As of v1.37.0 it runs on the main audit path for every PDF upload, so it was inheriting `JWT_SECRET`, `API_PRIVILEGED_TOKEN`, and the SMTP credentials on each one.

- **veraPDF concurrency is now bounded.** It runs alongside the analysis rather than inside it, and only the analysis took the 2-slot semaphore — so every in-flight upload spawned its own JVM, unbounded, on a box sized for two ~50 MB analyses. (The analyze rate limit bounds *rate*, not *concurrency*.) veraPDF now has its own budget, `REMEDIATION.VERAPDF_MAX_CONCURRENT`, acquired **before** the temporary file is written so a queued caller costs neither a JVM nor a copy of the upload on disk. If no slot frees up in time the PDF/UA panel is simply hidden — a supplementary check never takes the audit down with it.

- **Server paths no longer leak to clients.** When veraPDF failed, the underlying `Command failed: <binary path> --flavour ua1 … <temp path>` message was returned verbatim in the API response and persisted into shared reports. The detail now goes to the server log; callers get a generic message.

### Note on score changes

Re-auditing the same document can now produce a different score than it did on v1.37.5. Across the 23-document control corpus, **19 are byte-identical** and 4 changed — every one of them in the direction of catching a real barrier the tool previously missed, and no previously-clean document became failing except the one that genuinely should have. Shared reports saved before this release keep their original snapshot values, so a stored report and a fresh audit of the same file may disagree; the fresh audit is the correct one.

Tests 1,594 → 1,624 (API 1011 → 1041 / Web 534 / CLI 49); lint, typecheck, build green.

## [1.37.5] - 2026-07-23

Attribution and accessibility fix on the veraPDF panel's "Don't Panic" chip (follow-up to v1.37.4). No scoring change.

### Fixed

- **The "Don't Panic" chip now actually credits Douglas Adams — and is reachable by everyone.** The reference previously lived only in a native `title` tooltip, which requires a ~1s hover, never appears on touch devices, and is not announced to screen readers: for most people nothing happened, and the borrowed phrase read as uncredited. The chip is now a real `<button>` with `aria-expanded` that reveals an on-page footnote crediting **Douglas Adams** by name and citing _The Hitchhiker's Guide to the Galaxy_ (1979). A superscript asterisk marks it as a citation and is `relative`-positioned so it stays out of the line box — the chip's geometry is unchanged from v1.37.4. Collapsed by default; the `title` remains as a fast path for mouse users and now names Adams too.

Tests 1,591 → 1,594 (API 1011 / Web 534 / CLI 49); lint, typecheck, build green.

## [1.37.4] - 2026-07-23

Copy/UI polish on the veraPDF panel (follow-up to v1.37.3). No scoring change.

### Changed

- **The veraPDF verdict no longer leads with the word "Fail."** A non-conformant machine-check result now reads **"Additional checks could be addressed"** (the status icon softened from an amber `!` to a sky `+`), and "Fail" is gone from the reconciliation copy — framing PDF/UA-1 gaps as optional improvements rather than an alarm, consistent with the WCAG grade being the measure that matters for real users. The actual failing rules remain one click away in the existing "show the rule types" expander.
- **The "Don't Panic" reassurance badge is now larger and on its own line** (bold, uppercase), and its hover tooltip spells out the reference — _"In large, friendly letters. — The Hitchhiker's Guide to the Galaxy."_

Tests unchanged at 1,591 (API 1011 / Web 531 / CLI 49); lint, typecheck, build green.

## [1.37.3] - 2026-07-23

Follow-up to v1.37.2: makes the veraPDF panel reassuring and actionable when a strong WCAG grade sits beside a machine-check Fail. No scoring change (pure UI; controls corpus unchanged).

### Added

- **Grade-aware reconciliation on the veraPDF panel.** When PDF/UA-1 machine checks Fail, the panel now explains why that can coexist with a strong WCAG grade: a friendly **"Don't Panic"** badge when the grade is good (A/B), an honest "worth your attention" note when it's poor (C–F), and a neutral explainer when no grade is available (the remediation page's reuse of the panel). A collapsible "Why the tools differ — and what's worth doing" lays out that WCAG (graded, human-impact) and PDF/UA-1 (binary, formal file conformance) answer different questions — so Adobe Acrobat, PAC, and veraPDF can each differ from the grade — and frames the failures as a punch-list, not an alarm. The grade is threaded into the panel from the audit and shared-report pages.

### Fixed

- **CIDSet / font-embedding fix hint no longer recommends tag-stripping remediation.** The hint previously suggested "Distiller or Print-to-PDF," which flattens a tagged PDF and destroys its structure tree — trading a cosmetic conformance nit for a real accessibility regression. It now points to tag-preserving repairs (Acrobat Preflight font fix-ups, or a PDF/UA tool such as axesPDF) and explicitly warns against re-distilling.

Tests 1,584 → 1,591 (API 1011 / Web 531 / CLI 49); lint, typecheck, build green.

## [1.37.2] - 2026-07-23

Presentation fix for the veraPDF PDF/UA-1 verdict (v1.37.0): the panel no longer leads with the raw per-occurrence failure sum, which read as thousands of distinct problems and clashed with a strong WCAG grade on the same report. No scoring change (pure UI + verdict data-shape; controls corpus unchanged).

### Changed

- **The veraPDF verdict headlines the actionable count, not the occurrence sum.** veraPDF emits one failure _per occurrence_, so "Fail — 6,941 rule failures" overstated the work — it's really a handful of distinct rule types, each counted once per object. The panel now leads with **"N rule types to fix"** (the distinct-rule count), demotes the occurrence total to muted context, and adds a one-line explainer that veraPDF counts every occurrence separately — plus a Pareto callout ("the top 3 cause ~X% of them") shown only when there are ≥4 rule types **and** the top 3 genuinely cover ≥60% of occurrences (a flat spread is never dressed up as a Pareto). All counts use thousands separators; the checkpoint list renders most-frequent-first and reads "top 20 of N" when truncated.

### Fixed

- **veraPDF failures are now sorted by occurrence count before truncation.** The verdict stores the top 20 rules for compactness; previously they were sliced in veraPDF's emission order, so the stored list — and therefore both "most frequent first" and the new Pareto math — could omit the actual highest-count rules. Failures are sorted count-descending before the slice, and the true pre-truncation distinct-rule count is recorded on the verdict (`distinctRuleCount`, optional; reports saved earlier fall back to the shown-list length — no schema change).

Tests 1,572 → 1,584 (API 1011 / Web 524 / CLI 49); lint, typecheck, build green.

## [1.37.1] - 2026-07-22

Two follow-up enhancements that make the v1.37.0 PDF/UA-1 verdict actionable and at-a-glance. No scoring change (pure UI; controls corpus unchanged).

### Added

- **Per-checkpoint fix hints** on the veraPDF verdict panel: each failed Matterhorn checkpoint now shows a short, Acrobat-oriented "Fix:" line (e.g. untagged content → "Automatically tag PDF, then Fix reading order"; TH scope → "give each header cell a Scope of Row/Column"), keyed off the rule description with a safe generic fallback. Turns the panel from purely diagnostic into actionable.
- **PDF/UA-1 readiness headline** on the signals card: a deterministic "N of 6 PDF/UA-1 essentials met" rollup, computed from the always-runs signals (tagged, marked content, fonts embedded, language, title, PDF/UA identifier) — no veraPDF needed, so it's server-independent and shown on every PDF audit. Framed as structural essentials, distinct from the WCAG grade and the (config-gated) veraPDF verdict; structure depth and artifact count stay informational.

Tests 1,557 → 1,572 (API 1008 / Web 515 / CLI 49); lint, typecheck, build green.

## [1.37.0] - 2026-07-22

Feature: a **PDF/UA-1 (ISO 14289-1) machine-check verdict** on the audit results page and saved reports, via veraPDF — the automatable equivalent of PAC's Matterhorn checks (PAC itself is a Windows GUI with no CLI/API).

### Added

- **PDF/UA-1 verdict panel** on the audit page and `/report/:id`: a binary **Pass / Fail / "Could not validate"** badge plus an expandable list of failed Matterhorn checkpoints (clause · rule · description · count), honestly labeled as *machine-checkable conditions only* (never a bare "Conformant" — full PDF/UA conformance also needs manual review). Rendered by a shared `PdfUaVerdict.vue` component now reused by the remediation page too.
- veraPDF runs at `POST /api/analyze` **concurrently** with the analysis (`Promise.all`, cost = max), **PDF-only**, and **config-gated** on `REMEDIATION.VERAPDF_PATH` — the panel is hidden entirely when veraPDF isn't installed. A short-lived temp copy (its own, same pattern/lifecycle as the qpdf temp copy, deleted in the same request) feeds `verapdf --flavour ua1`; the verdict never throws and never blocks the audit. Audit-time runs use a shorter `VERAPDF_AUDIT_TIMEOUT_MS` (30 s) than the remediation job's 120 s, so a pathological PDF degrades to "Could not validate" instead of stalling.
- The verdict persists with saved reports (rides the existing whole-result JSON store — no schema change) and is disclosed in the data-retention audit-flow section.

### Notes

- **No scoring change.** The verdict is a standalone informational field beside the Strict grade — it does not affect the grade or any scored category. Verified against the 23-document controls corpus: 0/23 scores changed.
- **Deploy:** the audit tier needs the veraPDF binary installed and `REMEDIATION_VERAPDF_PATH` set for the panel to appear; consider veraPDF JVM memory/concurrency when enabling on a busy tier.

Tests 1,544 → 1,557 (API 1008 / Web 500 / CLI 49); lint, typecheck, build green.

## [1.36.3] - 2026-07-22

Follow-on to v1.36.2, same root cause. The user who reported the phantom-figure false positive on `controls/2022-DVFR-Annual-Report-A0.pdf` found the tool still counted **27 phantom `<L>` lists** (reported as "incomplete structure") and 3 phantom `<Table>` objects. v1.36.2 only de-phantomed `<Figure>`; this generalizes the reachability gate to all orphaned container tags. A0 goes 96/A → **100/A**.

### Fixed

- **Orphaned `<L>` and `<Table>` phantoms are pruned like `<Figure>`.** The qpdf walk collected every object carrying `/S` regardless of tree reachability, so InDesign/Acrobat export leftovers — container tags with no `/P` parent that are named by no element's `/K` — were scored as real structure: A0's 27 empty phantom lists produced 27 false "incomplete structure" list findings (and a false WCAG 1.3.1 malformed-list conformance failure), and 3 phantom tables dragged `table_markup` to 70. `<Figure>`, `<L>`, and `<Table>` are now collected only when reachable (`structReachable`), and the reachability set (`referencedStructRefs` + a `docHasStructTree` guard, so untagged documents are never pruned) is built in a pre-pass. Headings, paragraphs, MCIDs, and other signal counts are not gated (no control document carries orphaned ones).

Controls corpus: 22 of 23 PDFs byte-identical; A0 96/A → 100/A (lists 71 → 44, tables 5 → 2, `table_markup` 70 → 100, conformance failures 1 → 0). Tests 1,541 → 1,544.

## [1.36.2] - 2026-07-22

Accuracy patch prompted by a user-reported document (`controls/2022-DVFR-Annual-Report-A0.pdf`) that v1.36.1 scored 89/B with a false "3 of 6 images missing alt text" finding; it now scores 96/A with a clean, accurate verdict. Two related fixes to PDF image handling:

### Fixed

- **Orphaned `<Figure>` phantoms are no longer scored as images.** The qpdf walk collected every object carrying `/S /Figure`, including struct objects that are not reachable in the live structure tree — no `/P` parent and named by no element's `/K`. Design tools (notably InDesign → Acrobat) leave these phantom figures behind; a screen reader never encounters them, so counting them as real images (and flagging a missing `/Alt`) was a false positive. A figure now survives only if it is reachable (`figuresWithParent || referencedStructRefs`) — `qpdfService.collectStructKidRefs`. The reported document carried 6 such phantoms (3 without `/Alt`); every other control document has zero, so only that file's score moves.
- **Fully-artifacted image sets read as "no content images", not "untagged images".** When the struct tree has 0 figures but the page paints images, the scorer now consults pdfjs's new `nonArtifactImageCount` (painted images outside any `/Artifact` run). If every painted image is a decorative artifact — and qpdf sees no image objects beyond those — the category reports a clean N/A ("all images are decorative artifacts, no alt text required") instead of the alarming "images detected but no `<Figure>` elements" manual-review advisory. The advisory still fires for genuinely untagged content images.

Controls corpus: 22 of 23 PDFs byte-identical; the reported document 89/B → 96/A. Tests 1,537 → 1,541.

## [1.36.1] - 2026-07-19

Accuracy patch prompted by a real accessible static-XFA form (`controls/example-8`) that v1.36.0 scored 90/A with a refused ("incomplete — XFA") verdict; it now scores 96/A with a clean verdict. Four fixes:

### Fixed

- **Static XFA is audited normally.** The v1.36.0 "XFA → incomplete" rule now fires only for DYNAMIC XFA (catalog `/NeedsRendering` true — the placeholder-page case). Static XFA ships a full conventional rendering that is exactly what viewers display; refusing a verdict there wrongly withheld clean verdicts from accessible Designer forms. Static XFA gets a not-scored disclosure in Form Accessibility instead ("the XFA template layer itself was not separately audited").
- **Indirect catalog references are resolved.** Designer/LiveCycle output stores `/Lang` and `/ViewerPreferences /DisplayDocTitle` as indirect references; the parser read the raw reference string, reporting "252 0 R" as the document language and treating a set DisplayDocTitle as missing (a false −15 on the title). Scalar reference targets (v2 `{value}` wrappers and v1 bare scalars) now resolve; `/NeedsRendering` gets the same treatment.
- **Reading-order lower bands are Moderate, not Critical.** 50–80% tag-vs-draw-order agreement is routine for correctly tagged forms (fields paint in creation order; tags order logically) and the metric cannot say which side is wrong — the band now scores 65 (was 40) and <50% scores 30 (was 10); the 1.3.2 manual-review notAssessed entry covers both lower bands. No control-corpus document sat in these bands, so all 22 prior scores are unchanged.
- **`/Headers`-associated tables no longer lose Scope points.** The explicit `/Headers` attribute is a complete, spec-correct association method (the conformance gate and PAC already treat Scope-or-Headers as equivalent); missing `/Scope` on such tables is now a belt-and-braces advisory instead of a deduction.

Controls corpus: all 22 pre-existing documents byte-identical; example-8 90/A "incomplete" → 96/A "no-automated-failures". Tests 1,528 → 1,537.

## [1.36.0] - 2026-07-19

Accuracy & verdict-integrity release — the full P0/P1/P2 fix set from the 2026-07-19 four-agent review of the audit algorithms, across all four formats. Governing principle now enforced everywhere: **never assert a confirmed WCAG violation (or a Critical score) from a defaulted or unresolved value** — unresolved becomes notAssessed/advisory instead.

### Fixed — false confirmed verdicts and silent passes

- **AT-blocked encrypted PDFs are caught** (the worst silent pass): qpdf's `encrypt.capabilities.accessibility` is now read; legacy-encrypted files that deny screen-reader access were scoring 100/A with a clean verdict — they now fail 1.1.1 with a Critical text-extractability finding (PDF/UA 7.16 / Matterhorn 26-002). The Adobe-parity panel simultaneously stops failing *every* encrypted document.
- **Short born-digital PDFs are no longer "scanned images"**: the confirmed 1.1.1 scanned-document claim now requires truly zero extracted text AND page images (the 50-character `hasText` heuristic remains scoring-only, with honest "minimal text" wording); `isScanned` follows the same rule.
- **DOCX contrast** resolves table-cell shading (`w:tcPr/w:shd`) and treats styled-table and text-box backgrounds as unresolved — white-on-dark header rows (the correct practice) no longer produce confirmed 1.4.3 failures at "1:1". **PPTX contrast** requires background provenance (explicit same-shape or slide `bgPr` fill; layout/master/`bgRef` backgrounds are unresolved) and no longer holds inherited-size titles to the 4.5:1 bar in the 3.0–4.5 band.
- **Word text boxes are not images**: drawings are classified by `graphicData` URI, so text-bearing shapes no longer fail 1.1.1 for missing alt (pictures/charts/SmartArt still require it).
- **PPTX language**: run-level `a:rPr@lang` (where PowerPoint actually stores language) satisfies 3.1.1 via a dominant-language fallback — Google Slides exports no longer get false "no language declared" failures.
- **XLSX link text is read from the linked cells** (shared strings incl. rich runs, inline strings, cached values; range refs use their first cell; `display` is the fallback) — real workbooks had every link flagged "(empty)". Unresolvable links are excluded from judgment, never counted as violations.
- **Reading order**: the struct-tree vs content-stream comparison measures DRAW-order agreement, which cannot prove the tags are wrong — heavy divergence is now a notAssessed manual-review item instead of a confirmed 1.3.2, the 0.8–0.97 band deducts lightly (85), and all prose says "draw order". Professionally remediated documents are no longer punished for re-ordering tags.
- **Gate scope corrections**: PDF table claim gains the ≥2×2 layout filter the OOXML gates had; DOCX headerless-table claims skip layout-like tables (no style/borders/shading/header marks) and honor `w:tblHeader w:val="0"` + first-row semantics; XLSX skips single-column banded lists; hidden Excel sheets, hidden/NoView form fields, and hidden slides no longer drive findings; XFA (LiveCycle) forms return an honest `incomplete` instead of failing their placeholder page; DOCX gains the `incomplete` state for unparseable bodies plus per-part parse tracking (unreadable styles/core parts no longer produce confirmed 3.1.1/2.4.2 claims); Figure `/ActualText` counts as a text alternative; `mc:AlternateContent` is walked Choice-only (text-box content was double/triple-counted, inflating verdict evidence).

### Changed — cross-format scoring equity

- **One link-text doctrine** (`classifyLinkText` shared in scoring/common.ts): raw URLs satisfy 2.4.4 and are advisory-only in every format (DOCX previously scored an all-URL memo 0 while its PDF twin scored 100); vague phrases ("click here") are penalized everywhere (PPTX/XLSX previously let them pass).
- **One alt-text convention**: any missing alt caps the category at 85 (Minor ceiling) and all-decorative is N/A in DOCX, PPTX, and XLSX alike; Title-only alt (AT reads Description, not Title) counts as missing with a targeted advisory.
- **Proportional deductions with floors/caps** replace linear cliffs: slide titles and sheet names score by ratio (floor 40 / cap 85 — a 95%-titled 100-slide deck was scoring an identical 0 to an all-untitled one), heading-level skips cap at −30.
- **Parity**: a heading-less SHORT PDF scores heading_structure N/A like DOCX (same memo was 70/C as PDF, 100/A as DOCX; substantive documents keep the 0); missing XLSX title scores 50 like every other format (was a full-category 0); XLSX "Advisory:" labels no longer deduct (merged cells are a note; a workbook with no header semantics anywhere caps table_markup at 60 with honest wording; pivot sheets stop getting impossible "Insert → Table" advice); PPTX reading_order is N/A when no visible slide has a title (was a vacuous 100).
- **DisplayDocTitle** (`/ViewerPreferences`) is parsed: a title that viewers won't show earns 35/50 with a targeted fix, and the Adobe-parity Title rule now reports Acrobat's actual verdict; parity list/nesting rules stop fabricating "passed" (nesting derives from the real skip detection).
- Executive summary A/B branches never claim "cleared every check" beside a Critical/Moderate category.

### Added — extraction coverage

- DOCX: headers/footers, footnotes/endnotes (images, hyperlinks with per-part rels, contrast), field-code hyperlinks (`fldSimple` + `instrText` begin/separate/end), legacy VML images (`w:pict`/`v:imagedata` with `v:shape@alt`), custom heading styles via `outlineLvl`/`basedOn` chains and direct paragraph `outlineLvl` (agency `ChapterTitle` templates were invisible AND flagged fake), style-level list numbering + `numId=0` exclusion + numbered headings no longer "manual bullets", empty-heading advisory.
- PPTX: master-inherited bullets for body placeholders, decorative pics excluded from title-first, group-level alt/decorative covers members, consecutive link runs merged + picture-level links, slide order from `sldIdLst`, hidden-slide detection, `firstRow` ST_Boolean.
- XLSX: chartsheets audited (chart alt review) with generic rels-path resolution, used-range = max(declared dimension, real cells), text-extractability keyed to actual cell values with text-box disclosure, localized default sheet names (Hoja/Feuil/Tabelle/…, copy suffixes), pivot detection, defined-table column spans.
- PDF: MarkInfo `/Suspects` advisory, painted-images-beyond-figures advisory (partial tagging no longer claims full alt coverage), qpdf v2 stream-object unwrap (the image-XObject census was permanently zero on modern qpdf; test fixtures regenerated to the true v2 shape).

Verified against the 19-document controls corpus: PDF scores essentially unchanged (±3 — DisplayDocTitle docking vs reading-order softening), both sample decks and both public datasets shed exactly their false confirmed failures (sample-1 83/B fail(3) → 92/A fail(1); rdca datasets 76/C → 90/A). Tests 1,418 → 1,528 (API 986 / web 493 / CLI 49); lint, typecheck, build green.

## [1.35.0] - 2026-07-19

Uptime-monitoring release: one probe URL now proves both production processes are up.

### Added

- **`GET /healthz` aggregate health endpoint** (Nitro server route: `apps/web/server/routes/healthz.get.ts` + `server/utils/health.ts`). Production nginx routes `/api/*` straight to Express and everything else to Nuxt, so the two PM2 processes fail independently and no single URL proved both were up (`/` covers only the web tier, `/api/health` only the API). `/healthz` is served by the web process and probes the API's existing `/api/health` over loopback (3 s timeout, no retries; default `http://127.0.0.1:<API_PORT>`, overridable via `NUXT_API_INTERNAL_URL`): `200 {status:"ok",web:"ok",api:"ok",apiUptime}` only when both tiers answer, `503 {…,api:"down"}` otherwise — point one external uptime monitor (e.g. UptimeRobot) at `https://audit.icjia.app/healthz` and it alerts if either process, or nginx itself, is down. Deliberately independent of the dev-only Nitro `/api/**` proxy routeRule; responds `Cache-Control: no-store`; `robots.txt` disallows the path for crawlers (uptime monitors don't consult robots.txt).
- **Uptime-signal integrity:** a 429 from the API's own rate limiter counts as alive — `/healthz` itself is un-throttled on the Nitro tier while its loopback probe shares the API's `127.0.0.1` rate bucket, so without this a >100 req/min flood at `/healthz` could fabricate a false "API down" alert. Only 429 is special-cased; any other HTTP error still reports down.

### Changed

- README documents the health endpoints and monitoring setup (Deployment § Health checks & uptime monitoring); data-retention § 10 gains the auditor-facing entry.

Tests 1,410 → 1,418 (API 876 / web 493 / CLI 49); lint, typecheck, and build green; verified end-to-end against the built Nitro output (API up → 200; API killed → 503 in ~7 ms).

## [1.34.0] - 2026-07-12

Infrastructure, hardening, and structural-quality release from a five-track whole-app review: the codebase gains CI, linting, and a proper package boundary around the audit engine; the app gains five preventive security hardenings; the scoring engine and report output are unchanged (PDF and Word remain frozen for calibration — verified by the untouched 876-test API suite passing throughout).

### Added

- **GitHub Actions CI** (`.github/workflows/ci.yml`): every push and pull request runs install → lint → typecheck → build → all three test suites. This mechanically enforces the previously manual "build before push" convention (Vitest's esbuild pipeline does not catch `tsc` errors).
- **ESLint + Prettier + `.editorconfig`** repo-wide, with `pnpm lint` / `pnpm format`; the whole repo was formatted once in a dedicated logic-free commit.
- **`pnpm typecheck`** — API `tsc --noEmit` plus the web app via `nuxt typecheck` (`vue-tsc`); the Nuxt build previously never type-checked the web app.
- **Vitest v8 coverage** scripts in all three apps (non-gating), and the root `pnpm test` now runs the CLI suite too (it was silently skipped — the filter used the wrong package name).
- **Server-side session revocation.** Sign-out now revokes the JWT's `jti` in a denylist checked by the auth middleware, so a captured cookie is dead after logout instead of valid until expiry; legacy tokens without a `jti` simply age out.
- **Numbered SQLite migrations** on `PRAGMA user_version` replace the grown-per-release probe-and-`ALTER` blocks; an existing production database fast-forwards to the baseline without re-running DDL (dual-guarded and regression-tested against the literal legacy schema).

### Changed

- **The audit engine is now a workspace package: `@file-audit/analyzer`** (`packages/analyzer`) — the PDF/Word/PowerPoint/Excel analyzers, qpdf integration, OOXML child worker, and all scoring moved out of `apps/api` as a byte-identical closure; the API keeps thin re-export shims so every internal import (and all 876 API tests) is unchanged. The CLI now depends on the package instead of reaching into API source by relative path, declares its real dependencies, and its never-used `tsup` bundle/`bin` was removed (it runs via `tsx` everywhere).
- `scorer.ts` split into per-format modules (`services/scoring/{pdf,docx,pptx,xlsx,common}.ts`) behind a facade; qpdf struct-tree walkers extracted to a leaf module; the `analyze-url`/`audit-url` routes share one extracted fetch-and-detect pipeline service.
- **Web maintainability pass:** the homepage's 2,100-line technical explainer is a lazily-hydrated component (`hydrate-on-visible`) and the data-retention policy is split into per-section components — both proven byte-identical in SSR output; the history pages share one paginated table; the five export buttons are one `ReportDownloadBar` component; export builders are pure utils; `file-saver` was replaced by a native download helper; the report page's data path is fully typed against `@file-audit/shared` (no `as any` casts remain).
- The data-retention page now reports the real app version from runtime config (it was hardcoded at "1.18.0" while the app shipped 1.33.0), and the page-metadata `dateModified` derives from the last git commit at build time instead of manual edits.

### Fixed

- **Accessibility of the tool's own UI:** analysis progress and error banners are now announced to screen readers (`role="status"` / `role="alert"` live regions), every data table has `scope="col"` headers and a visually-hidden caption, and keyboard/screen-reader focus moves to the results heading when an analysis completes.
- `@types/express` matched to the installed Express 4 runtime (the v5 typings could bless code that breaks at runtime); multer typings aligned likewise.
- The CLI reports its real version (was hardcoded `1.0.0`) and renders its HTML grade palette from `@file-audit/shared` instead of hand-copied hex values.

### Security

- **Preventive hardening, no known exploitation:** OOXML packages are rejected before parsing if they exceed aggregate zip limits (entry count / total declared uncompressed size — a many-part zip-bomb fast-fail ahead of the existing per-part caps and child-process timeout); OOXML XML parts containing a `DOCTYPE` declaration are refused outright (entity-expansion defense); remediation job status/receipts in anonymous mode now require the job's private token and answer plain 404 otherwise (no job-existence oracle); application secrets were already stripped from child-process environments (v1.33.0) and the API process now carries top-level `unhandledRejection`/`uncaughtException` guards.

Tests 1,286 → 1,410 (API 876 / web 485 / CLI 49), build, lint, and typecheck green throughout.

## [1.33.0] - 2026-07-03

### Added

- **PowerPoint (`.pptx`) and Excel (`.xlsx`) accessibility auditing** — the tool now audits all four major document formats (PDF, Word, PowerPoint, Excel) through one scoring engine. Per-format WCAG 2.2 AA scoring (PowerPoint 9 categories, Excel 7) with a separate binary conformance verdict, matching the existing PDF/Word model.
- Fleet (`/api/audit-url`), bulk (`/api/bulk-from-inventory`), and the CLI `publist` command now audit all four formats, not PDF-only.
- Explicit rejection of legacy binary formats (`.xls` / `.doc` / `.ppt`) in the upload dropzone, with guidance to re-save as the modern format.
- The report's **Document Metadata** panel now renders for Word, PowerPoint, and Excel (title, creator, language, and page/slide/sheet counts as applicable), not only PDF.

### Changed

- OOXML analysis (Word/PowerPoint/Excel) now runs in an interruptible child process, so an analysis timeout genuinely cancels the work.
- App-wide copy sweep: every UI surface, doc page, diagram, and the social-preview image now present a four-format tool rather than a PDF-centric one.

### Security

- Full three-team red/blue re-audit of the four-format attack surface (parser/DoS, injection/XSS, logic/bypass); every confirmed finding fixed test-first: OOXML DoS hardening (cap-before-walk on shapes/text/cells, an XLSX drawing-part cumulative byte budget), a `publist` download-link scheme guard, `err.message` info-leak fixes on the bulk and page-audit routes, store-sanitize consistency across all shared-report inserts, a CSV formula-injection guard, and stripping application secrets from every child-process environment (OOXML, remediation, and the qpdf subprocess).

### Note

- The PDF and Word audit paths are unchanged (frozen for scoring calibration).

## [1.32.1] - 2026-07-02

Bugfix: the auto-remediation progress page no longer rate-limits itself. Clicking **Auto remediate this file** on any job longer than ~25 seconds made the page's own status polling (every 250 ms = 240 requests/min) drain the anonymous global rate-limit budget (100/min/IP), so the UI reported "Too many requests" mid-job — even though the remediation itself was completing fine on the server.

### Fixed

- **Remediation status polling is no longer counted against the global burst limiter.** `GET /api/remediate/:jobId/status` is skipped by the catch-all limiter and guarded by its own dedicated flood cap instead (`RATE_LIMITS.remediationStatus`, 600/min/IP — the endpoint is a single indexed SQLite read). The dedicated limiter runs ahead of the remediation feature-flag gate, so the cap holds even on servers with remediation disabled. Live-verified: 150 rapid status polls produce zero 429s while other routes still throttle at exactly 100/min; 650 polls admit exactly 600.
- **The progress page polls politely and recovers from throttling.** The poller now runs at 1 s (was 250 ms) on a self-scheduling timer that never stacks overlapping requests, backs off exponentially on any failure (2 s → 4 s → capped at 8 s), treats a 429 as silent back-off feedback rather than a job failure, and clears the error banner as soon as a poll succeeds — previously a transient error message stuck on screen forever.

13 new tests (API 613 / web 319 — 932 total).

A structural-quality pass across all three apps, a follow-up red/blue security audit of those changes, and CSP hardening — the browser now refuses injected inline scripts outright.

### Added

- **`packages/shared` (`@file-audit/shared`) — one source of truth for scoring.** The scoring profiles, grade/severity thresholds, category weights, and WCAG category map moved out of `audit.config.ts` (which now re-exports them, so every `#config` consumer is unchanged) into a browser-safe workspace package the web app imports directly; the report-payload types (`CategoryResult`, `ScoreProfileResult`, …) moved out of `scorer.ts` the same way. The web UI now **derives** the Scoring Rubric weights, the grade table, and every grade/severity colour from this package instead of hand-copied literals — the copies had already drifted (see the Bookmarks/Reading Order fix below). A grep of the built client bundle confirms the package carries no secrets into the browser.
- **Nonce-based `script-src` Content-Security-Policy.** Production `script-src` no longer allows `'unsafe-inline'`. A per-request nonce is minted in a Nitro plugin (`apps/web/server/plugins/csp.ts`) and stamped onto every `<script>` Nuxt emits (hydration payload, color-mode init, JSON-LD), so an injected inline script — or a `javascript:` URI — is refused by the browser. `style-src` keeps `'unsafe-inline'` (Vue `:style` object bindings emit inline style _attributes_, which nonces cannot cover). Verified against a production build in-browser: zero CSP violations, working hydration and color-mode, and an injected inline script blocked.

### Fixed

- **Scoring Rubric weights corrected.** The methodology modal showed Bookmarks **10%** / Reading Order **5%**, but the engine's strict profile weights them **5% / 10%** — the two were swapped for several releases. The modal now derives its numbers from the engine, so it cannot drift again.

### Changed

- **The live audit page and the shared-report page now render a single shared `ReportContent` component** (Score Table, Document Metadata, Detailed Findings, "Not Included in Scoring") instead of ~635 duplicated template lines plus ~14 duplicated helpers on each page. The copies had already drifted and previously caused a production 500 (`0f39c96`). The dead `CategoryRow` / `AdobeParityCard` components and the retired "Practical"-mode scoring branches (unreachable since v1.21.0) were removed, and `src/spike/` was taken out of the API build gate.
- **`services/urlPolicy.ts`.** The SSRF / URL-allowlist policy moved out of the `analyze-url` route into a service, so the four URL-fetch routes import one implementation and the SSRF tests exercise the real code instead of a re-implemented copy that could drift.

### Security

- **Follow-up red/blue audit** of the structural changes (three parallel red-team passes, every finding verified against the code). The two headline changes were clean — the URL-policy extraction is behaviour-preserving (a mutation test broke 22 tests, proving the suite gates the allowlist) and `@file-audit/shared` leaks no secrets into the client bundle. The audit surfaced and **fixed** two pre-existing issues on the public shared-report render path:
  - **Stored XSS via report help-link URLs.** `POST /api/reports` stored arbitrary JSON validating only `filename`/`overallScore`, so a report's `helpLinks[].url` was attacker-controlled and rendered into an `<a href>` unvalidated — a `javascript:` URL executed on click (CSP permitted it under `'unsafe-inline'`, since fixed above). Help-link URLs are now scheme-validated to `http(s)` at the store boundary (recursively, including nested `scoreProfiles.*.categories`) and again at the render sink, and the HTML export routes them through the same guard.
  - **Malformed stored reports could 500 the public page.** A forged report with a non-array `categories`/`findings`, or a `conformance` object missing its arrays, crashed SSR (`reading 'length' of undefined`). The render path now coerces those to safe defaults and the store boundary rejects a non-array `categories`.

### Tests

- **919 tests across 54 files** (`tsc --noEmit` and `nuxt build` clean). New coverage for the remediation subsystem (jobs, events, cleanup), the extracted URL policy, the shared scoring constants, the shared `ReportContent` component, the help-link URL-scheme guard, the report store-sanitizer, and the CSP header builder.

## [1.31.1] - 2026-07-01

### Fixed

- **HTML export drops the now-inert toggle controls.** Because the export is a static snapshot with everything pre-expanded, the interactive affordances it captured — the per-category **"Basic / Advanced"** technical-signals pill, the **"Show / Hide fix steps"** chevron on issue rows, and the "click a row" hint — had nothing to do: they were visible but dead. They are now removed from the export (marked `data-export-exclude`), while all the content they revealed stays fully expanded. The live page keeps them, unchanged. Pure-CSS affordances that still function in a static file (the N/A cell "i" tooltips, native `<details>`) are left intact. Verified in-browser on a PDF export: 4 Basic/Advanced pills on the live page → 0 in the export, with the technical-signals content shown in full.

## [1.31.0] - 2026-07-01

The downloadable HTML report is now a faithful snapshot of the live results — identical content and wording, fully expanded, no interaction required. For both PDF and Word.

### Changed

- **HTML export = the live report, exactly.** The HTML download was previously a separately hand-built document (`buildHtml()`), which drifted from the on-screen report: mismatched wording, and missing the methodology card, the disclaimer, and per-category detail. It now **snapshots the actual rendered results DOM** (`[data-report-content]`) and inlines the app's stylesheet + color mode so the file renders standalone. Collapsed sections are auto-expanded first (the document needs no interaction and shows everything), and interactive-only controls (Remediate button, action bar) are dropped. This guarantees the download can never disagree with what the author saw — critical for the reports sent back to authors when a file fails accessibility. `buildHtml()` is retained only as a fallback for when there is no live DOM (SSR / programmatic use). Verified end-to-end in-browser on a Word result: the export is byte-faithful to the live page (banner, grade, conformance, executive summary, disclaimer, issues with fix steps, methodology, scored + "Not Included in Scoring" tables, and all detailed findings).
- Markdown and plain-text exports retain the v1.30.3 scored-vs-N/A split.

## [1.30.3] - 2026-07-01

Extend the v1.30.2 export-parity fix to the Markdown and plain-text exports.

### Fixed

- **Markdown and plain-text exports** now use the same scored-vs-N/A split as the HTML export, the live page, and the shared report: scored categories in the category table, a separate "Not Included in Scoring" section for the N/A ones ("Not assessed" vs "Not applicable", with the reason), and detailed findings for scored categories only. All four surfaces (live, shared, HTML, Markdown/text) now present a Word (or PDF) result identically.

## [1.30.2] - 2026-07-01

Fix: the downloaded HTML report now matches the live page and shared report exactly.

### Fixed

- **HTML-export category parity.** The downloadable HTML report listed every category in one table (rendering N/A categories as a bare "N/A") and showed detailed findings for all of them, while the live page and the shared `/report/:id` page split categories into a scored table plus a separate **"Not Included in Scoring"** section — distinguishing "Not assessed" from "Not applicable" (as the `NaCell` component does) — and show detailed findings only for scored categories. The HTML export now mirrors that structure exactly. Most visible on Word (.docx) results, which have several N/A categories (reading order and forms always; tables / images / contrast when absent) — e.g. a document that shows 5 scored categories on the page previously showed 10 rows in the export.

## [1.30.1] - 2026-07-01

Documentation and diagram consistency for the v1.30.0 Word (.docx) feature — no code paths changed.

### Changed

- **The `/technical-details` page, the "What this tool does" hero, and the Scoring Rubric modal now reference both PDF and Word.** The audit pipeline is explained for both formats (PDF's two-tool qpdf/pdfjs path vs. Word's fully in-process JSZip + fast-xml-parser path), a `.docx` format primer and Word's rubric differences (contrast scored, List Structure category, Reading Order / Form Accessibility N/A) are documented, PDF-only sections (remediation, "why two tools") are labelled as such, and JSZip + fast-xml-parser are added to the open-source toolchain table.
- **The audit-pipeline flowchart is redrawn to show the PDF vs. Word branch**, regenerated from its mermaid source. The diagram generator now launches the system-installed Chrome (portable, no `puppeteer install` needed), and `mermaid` + `svgo` are re-added as dev-only dependencies for diagram generation (not shipped to the browser).

### Tests

- 880 tests pass; `tsc --noEmit` and `nuxt build` clean.

## [1.30.0] - 2026-07-01

Microsoft Word (`.docx`) accessibility auditing alongside PDF, plus a three-front adversarial red/blue audit of the new untrusted-input surface with all findings mitigated.

### Added

- **Word (`.docx`) accessibility checker.** Upload a `.docx` for the same WCAG 2.2 AA / IITAA / ADA Title II audit as PDFs. A `.docx` is parsed as OOXML in pure JS (`jszip` + `fast-xml-parser`, no external binary) and mapped onto the shared scoring model, conformance gate, report UI, exports, and CLI. It extracts document title/language, heading structure (with fake-heading detection), image alt text, table header rows, hyperlink text quality, list semantics, and **machine-checkable color contrast** (Word stores explicit + theme colors, so 1.4.3 is checked here — unlike PDF). Reading order and form accessibility show as N/A; `list_structure` is a new Word-specific category (WCAG 1.3.1). A single dropzone auto-detects PDF vs Word by file _content_; results, exports, hero copy, SEO/OG, and the CLI all adapt.
- **`DOCX_ENABLED` feature flag** (`audit.config.ts`, env `DOCX_ENABLED`). On by default; set `false` for a clean PDF-only fallback across the upload, URL, and CLI paths with no code change. The PDF pipeline is behaviourally unchanged.
- **Results-page UX.** A large Reset / Export-Results action bar atop each result and a floating back-to-top button. The source-document, methodology, and conformance cards adapt their copy for Word vs PDF, and the announcement banner promotes `.docx` with a visible "Updated" date.

### Security

- **Adversarial red/blue audit of the new `.docx` surface** (ZIP/XML parsing, DoS/concurrency, injection/XSS/dispatch/auth) with all confirmed findings fixed test-first: a **decompression-bomb** guard (streaming per-part uncompressed-size cap, `DOCX.MAX_UNCOMPRESSED_BYTES`); the docx path now shares the PDF **concurrency semaphore + a wall-clock timeout** plus a `MAX_PARAGRAPHS` cap; `escapeHtml` on the HTML export's numeric/grade fields + type-validation in the report store; and the URL route no longer echoes raw error messages. XXE, billion-laughs, prototype pollution, deep-nesting, zip-slip, ReDoS, and the docx-string XSS vector were verified already-safe. Full writeup in [README § Security](README.md#security).

### Fixed

- **Dev server: `TMPDIR=/tmp` for `nuxt dev`.** On macOS the default `$TMPDIR` made the vite-node dev socket path exceed the 104-char unix-socket limit, intermittently killing `pnpm dev`. Pinned in `apps/web` (dev-only; a no-op on Linux where `/tmp` is already the default).

### Tests

- API suite now **561**, Web **319**, total **880** (new: docx extractor, scorer, conformance, dispatcher, and integration suites, plus a zip-bomb streaming-cap test). `tsc --noEmit` and `nuxt build` clean.

</details>

<details>
<summary><strong>v1.29.0 → v1.18.0</strong> (2026-06-27 → 2026-05-18, plus an empty Unreleased placeholder) — click to expand</summary>

## [1.29.0] - 2026-06-27

Two-tier rate limiting with an optional privileged bearer token, plus a strict revert of the anonymous limits left elevated by the fleet-audit campaign.

### Added

- **Privileged API token (`API_PRIVILEGED_TOKEN`).** A single static bearer token (env var; never committed) that promotes a request carrying `Authorization: Bearer <token>` from the strict anonymous tier to a generous one **and** lets it audit URLs outside the ICJIA / illinois.gov allowlist (any _public_ URL). It is independent of the OTP/JWT/DB-PAT auth system, which stays off. It grants only those two things: it never bypasses the private/reserved-IP SSRF block (enforced independently in both the `safeFetch` and headless-Chromium paths), the 15 MB cap, the http(s)-only rule, or the 2-slot concurrency semaphores — a leaked token cannot reach internal services. Unset/empty → feature off → every request is anonymous. Constant-time compare; read from `process.env` (mirrors the `JWT_SECRET` pattern).

### Changed

- **Anonymous rate limits reverted from the campaign bump and split into tiers.** `RATE_LIMITS.analyze`: anon **500/hour per IP** (was 5000 for everyone), privileged **5000/hour**. `RATE_LIMITS.global`: anon **100/min per IP** (was 1000 for everyone), privileged **1000/min**. The strict anonymous tier blocks the "thousands of requests an hour" abuse case while still admitting a known automated client (~320 single-IP files) with retry headroom; the privileged tier carries the fleet-audit pipeline. The true resource ceiling remains the 2-slot concurrency semaphore.

### Security

- Reverting the loose campaign-era anonymous limits tightens the public abuse surface, and the allowlist bypass is gated behind the token while never relaxing the SSRF (private-IP) controls. Running review history is in [README § Security](README.md#security).

### Tests

- API suite now **510** (13 new: `rateLimiter.test.ts` covering the constant-time token check, tier selection, and a live limiter test proving a token exceeds the anonymous cap on the same IP; plus a `pageAuditGuard` case proving the allowlist bypass still forces the private-IP check). Web **317**, total **827**. `tsc --noEmit` and `nuxt build` clean.

## [1.28.1] - 2026-06-10

### Fixed

- **Missing loading-spinner icon (404 on `/api/_nuxt_icon/...`).** `@nuxt/icon` (bundled by Nuxt UI) defaults its icon-data endpoint to `/api/_nuxt_icon`, which this app's `/api/**` proxy forwards to the Express backend — so icon requests (e.g. the Nuxt UI `:loading` spinner `lucide:loader-circle`, seen when starting an auto-remediation) 404'd. The v1.27.0 CSP (`connect-src 'self'`) also blocked the external Iconify fallback. Fixed by moving the icon endpoint off `/api` (`localApiEndpoint: '/_nuxt_icon'`), client-bundling the icons we use (so the spinner needs no runtime fetch), and disabling the external API fallback. Verified: the new endpoint returns the icon data and `lucide:loader-circle` is bundled into the client.

## [1.28.0] - 2026-06-10

Front-end simplification and performance: two heavy client dependencies removed, diagrams made static. No change to the audit/scoring engine.

### Changed

- **Word (.docx) export replaced with plain text (.txt).** The Word export pulled in the ~0.5 MB `docx` library for no real benefit over the existing Markdown/HTML/JSON formats. It is replaced with a dependency-free plain-text report (filename, scores, conformance verdict, category scores, detailed findings). The `docx` dependency is removed entirely.
- **Mermaid diagrams are now pre-rendered to static SVG.** The diagram sources never change at runtime, so they are rendered once at dev time (`scripts/generate-diagrams.mjs`) to dark-theme SVGs, SVGO-optimized, and served as lazy-loaded, cached `<img>` assets. This removes the ~640 KB mermaid runtime from the browser (the 7 SVGs gzip to ~11 KB total). Diagrams render identically, now with zero diagram JS.
- **Auth gating removed from `/history` and `/my-history`.** These already passed through in the default no-auth mode (`AUTH.REQUIRE_LOGIN=false`); the now-pointless `middleware: 'auth'` declarations are removed (also dropping a per-navigation `/api/auth/config` round-trip). The `auth` middleware is kept dormant — re-gate by restoring the one-line declaration and/or flipping `REQUIRE_LOGIN`.

### Performance

- ~1.1 MB of client JavaScript dependencies eliminated (`docx` + `mermaid`). Lighthouse accessibility stays **100** and axe-core reports **0 WCAG AA violations** across all pages (audited against production). The remaining mobile-perf ceiling on the content pages is the Nuxt UI + Vue framework baseline (documented for a future Astro-hybrid evaluation).

### Tests

- Web suite **316 → 317** (new `buildText` export tests replace the docx-banner tests). API unchanged. `tsc --noEmit` and `nuxt build` clean.

## [1.27.0] - 2026-06-10

Security-hardening release. Implements every fix identified by the 2026-06-10 comprehensive adversarial red/blue audit of the whole application (Nuxt frontend, Express API, audit pipeline, and the optional auto-remediation pipeline). The audit found **no live critical-severity issue** — SQL injection, command/argument injection, path traversal, insecure deserialization, stored/DOM XSS, and authentication bypass were each examined and verified clean — so the items below are denial-of-service or misconfiguration/forward-looking hardening. Running review history is in [README § Security](README.md#security). Per responsible disclosure, step-by-step exploit detail is kept private.

### Fixed (security)

- **Headless-browser page-audit SSRF.** `/api/audit-url-page` rendered a URL in Chromium behind only a string allowlist; Chromium resolved DNS and followed redirects itself. It now installs a request interceptor that blocks non-http(s) schemes, resolves and rejects private/reserved-IP targets on every request (navigation, redirect, subresource), and re-checks document navigations against the allowlist per hop. Verified end-to-end: loopback navigation blocked, legitimate allowlisted pages still render. A concurrency cap bounds simultaneous renders.
- **Auto-remediation worker had no enforced timeout.** `WORKER_TIMEOUT_MS` was defined but never used. Every pipeline subprocess (qpdf normalize, qpdf check, veraPDF) now passes a `timeout`, and the worker arms a master self-timer that SIGKILLs its whole process group (worker + the OpenDataLoader JVM) when the budget elapses.
- **In-process extractor parse timeout.** pdfjs had no wall-clock bound; a pathological PDF could pin an analysis slot. It now times out (HTTP 504) and frees the slot.
- **URL-fetch size cap.** URL-fetched PDFs were capped at 100 MB (6.6× the direct-upload cap), buffered before the concurrency gate. Lowered to match the upload cap.
- **Fail-closed auth startup + admin gate.** The API refuses to start when login is enabled without a strong `JWT_SECRET` (mirroring the SMTP check); the admin gate now rejects the anonymous sentinel and an empty admin list unconditionally.
- **IPv6 private-range classifier fail-open.** `isPrivateIP` returned false for bracketed/IPv4-mapped IPv6 forms (`[::1]`, `[::ffff:127.0.0.1]`); fixed with regression tests.
- **Defense-in-depth.** Content-Security-Policy + `X-Content-Type-Options`/`X-Frame-Options`/`Referrer-Policy`/`Permissions-Policy` on the web app (production); the HTML-export escaper now covers the single quote (shared, tested helper); the public share endpoint no longer returns the sharer's email; the dev OTP `000000` bypass is gated on an explicit `ALLOW_DEV_OTP_BYPASS` flag instead of `NODE_ENV`.

### Tests

- API suite **447 → 487**, Web **311 → 316**, total **803** across 39 files. New: `safeFetch`, `authConfig`, `pageAuditGuard`, `pdfAnalyzerTimeout`, `escapeHtml`, plus admin-gate and qpdf-normalize-timeout cases. `tsc --noEmit` and `nuxt build` clean.

### Follow-up

- Nonce-based `script-src` to drop `'unsafe-inline'` from the CSP is tracked for a later release; the headless-browser still runs `--no-sandbox` (deploy constraint) with the request interceptor as the SSRF control.

## [1.26.1] - 2026-06-10

Follow-up fixes to 1.26.0, surfaced by testing remediation on a damaged PDF and by the WomenInPolicing control pair.

### Fixed

- **Remediation no longer fails on damaged-but-recoverable PDFs.** Step 1 of the pipeline (qpdf normalization) treated qpdf exit code 3 — "operation succeeded with warnings", i.e. qpdf *repaired* the file and wrote valid output — as a hard failure, so exactly the files remediation exists for died with "qpdf normalization failed". Normalization now succeeds when the repaired output exists (mirroring the audit's 1.26.0 exit-3 recovery) and the job event log records `repaired_with_warnings`. The strict `qpdf --check` gate on the *output* is unchanged — a freshly written tagged PDF should be pristine.
- **Timestamped export filenames used as titles are now flagged.** The 1.26.0 calibration that protects legitimate single-hyphen titles ("COVID-19", "Section-508", "2024-2025") also let `Report-210525T15080148`-style export filenames through with full title credit — caught live on the remediated WomenInPolicing control, which scored 100 on a filename title. Timestamp patterns and long no-space tokens containing digits now get the filename advisory and partial credit (25/50); the protected titles remain unflagged.
- **Missing loading spinner / icon 404 in the dev console.** Nuxt UI 4's default loading icon (`lucide:loader-circle`, used by every button with a `:loading` state, e.g. the Remediate button) was never bundled because `@iconify-json/lucide` was not installed; the icon endpoint returned 404. The collection is now a web dependency so all Nuxt UI default icons are served locally.

### Tests

- API suite **436 → 447** (qpdf-normalize exit-3 contract — new `qpdfNormalize.test.ts`; timestamped-filename discriminators incl. the WomenInPolicing regression). Total **758** across 34 files. `tsc --noEmit` and `nuxt build` clean.

## [1.26.0] - 2026-06-10

Accuracy and trust fixes across the auditing algorithms, from a full review of the qpdf/pdfjs extraction and scoring pipeline: two production bugs verified end-to-end against real qpdf output, several false-positive/false-negative generators removed, and every "How to Fix" step and help link re-verified against current Adobe, WebAIM, and W3C documentation. Independently code-reviewed before tagging. Full write-up in [docs/qpdf-warning-recovery-and-evidence-fixes.md](docs/qpdf-warning-recovery-and-evidence-fixes.md).

### Fixed

- **A recoverable qpdf warning no longer wipes out the entire structural analysis.** qpdf exits with code 3 ("succeeded with warnings") on damaged-but-readable files — damaged xref, missing trailer `/Size` — while still writing complete JSON to stdout; that output was discarded as a failure. Verified A/B: the *identical* tagged document scored **100 (A)** clean vs **42 (F)** with one trivial warning, with false "Document is NOT tagged" / "No heading tags found" Critical findings. Recovery is gated on exit code 3 and a document-shaped payload; exit 2 ("errors") is deliberately still treated as a failure so the conformance gate never asserts findings from disclaimed data.
- **Nested tables were double-counted again on modern qpdf (JSON v2).** The 1.24.1 exclusion compared object-map keys (`obj:N 0 R`) against reference values (`N 0 R`) and never matched on qpdf ≥ 11 — its regression tests passed only because the fixtures used a hybrid JSON shape real qpdf never emits. Verified: a one-table PDF reported 2 tables / 3 rows; now 1 table / 2 rows. All key↔value comparisons are normalized, which also revived the AcroForm `/Fields` fallback (additionally fixed to resolve an indirect `/AcroForm` ref) and the `/Pages`-tree page-map fallback. New fixtures mirror real qpdf-v2 output exactly.
- **Real document titles were erased and reported as confirmed WCAG 2.4.2 failures.** Any no-space title ("Budget2024", "Introduction") was nulled as "filename-like", producing a false *confirmed* "no title in its metadata" conformance failure (−50 in Title & Language). Titles are now always preserved; a narrowed classifier flags genuinely filename-like titles ("report_v3_final.pdf", "Microsoft Word - …") for partial credit (25/50) with an advisory, and 2.4.2 fires only when no title exists. Single-token hyphenated titles ("COVID-19", "Section-508", "2024-2025") are never flagged.
- **1.3.2 Meaningful Sequence was asserted without evidence.** A flat-but-correctly-ordered structure tree (heuristic score 30) tripped the "confirmed reading-order violation" gate although no order comparison had run. The gate now consumes the rigorous struct-tree vs. content-stream MCID comparison directly (shared module `scoring/readingOrderFidelity.ts`) — and conversely, flat documents with *measured* drift are now caught.
- **Radio groups were reported as N unlabeled form fields.** `/TU` lives on the parent field dict in the split field/widget pattern; each kid widget was counted as its own unlabeled field, so a 5-option radio group produced five false "missing tooltip" findings plus a false 4.1.2 confirmed failure. Kid widgets now resolve their owning field via the `/Parent` chain and the field is counted once.
- **Correctly spanned tables were flagged "inconsistent column counts".** Per-row cell counts ignored `/ColSpan` and `/RowSpan`; rows are now measured in effective grid columns, with row-span carryover into following rows.
- **PDF/UA identifiers written in XMP attribute form were invisible** (`<rdf:Description … pdfuaid:part="1"/>`): pdf.js's metadata parser only reads child elements, so the signals panel denied valid claims. A raw-XMP fallback now reads both forms.
- **veraPDF failure rows showed "FAILED" as the rule identifier** — the mapping read `ruleStatus` (a status string) instead of the rule's identity. Rows now read `clause-testNumber` ("7.1-1"), matching veraPDF's own rendering.
- **The Acrobat "How to Fix" guide for forms never rendered** — the guide was keyed `form_fields` but the category id is `form_accessibility`.
- **Help links and Acrobat instructions corrected.** Five WebAIM links used a nonexistent `#702` anchor (verified against the live site) and now point to the correct series pages; W3C "Understanding" links follow the active `WCAG_VERSION` instead of hardcoded 2.1; Acrobat steps name the current tools (All tools → Prepare for accessibility → Check for accessibility / Automatically tag PDF / Fix reading order) with classic-UI fallbacks; the table-Scope instruction now describes the real path (Reading Order tool → Table Editor → Table Cell Properties); the bookmarks-from-structure and form-tooltip (Prepare a form) paths were also corrected.

### Changed

- **Lists: `<LBody>` required, `<Lbl>` advisory.** ISO 32000 permits label-less list items and common tooling emits LBody-only lists; requiring `<Lbl>` on every item produced over-strict *confirmed* 1.3.1 failures. A missing `<Lbl>` is now an optional, non-penalized note; an `<LI>` without `<LBody>` remains a confirmed failure (content not programmatically associated — matches PAC/Acrobat).

### Tests

- API suite **373 → 436** (qpdf exit-3 recovery + exit-code gating, real qpdf-v2 fixtures, span-aware column grids incl. multi-row RowSpan carry, multi-widget fields incl. merged-dict dedupe, LBody-only lists, title classifier + real-pdfjs wiring, XMP element/attribute forms through real pdfjs, veraPDF verdict mapping, 1.3.2 evidence gating, help-link accuracy). Web suite **311** (unchanged behavior; veraPDF clause display tweak). Total **747**. `tsc --noEmit` and `nuxt build` both clean.

## [1.25.0] - 2026-06-05

Accuracy fixes and a new PDF/UA-1 conformance-signals panel, prompted by a user auditing four PDF/UA-tagged ICJIA reports against PAC. Full write-up in [docs/pdfua-artifacts-fonts-and-scoring-fixes.md](docs/pdfua-artifacts-fonts-and-scoring-fixes.md).

### Fixed

- **"No PDF/UA identifier" reported on PDF/UA-1 files.** The detector read a `qpdf --json` stream field that flag never emits (and the XMP is Flate-compressed), so the check could never succeed. The PDF/UA identifier (`pdfuaid:part`) is now read from the parsed XMP via pdf.js. Findings text only — no score impact.
- **"No artifact tags" reported on artifact-tagged files.** The detector counted structure-tree `/S=/Artifact` elements (almost always zero); real artifacts are content-stream marked content (`/Artifact BDC … EMC`). Artifact runs are now counted from the pdf.js operator list. Findings text only.
- **Type3 fonts mis-flagged as not embedded.** Type3 fonts define their glyphs inline (`/CharProcs`) and never carry a `/FontFile`; they are now correctly treated as embedded. Verified against `pdffonts` across the control set.
- **Reading Order docked points silently.** A near-perfect document (98% tag-vs-visual reading-order fidelity) was dropped from 100 to 90 with no visible reason, and the category still carried stale boilerplate claiming it could not perform the comparison it had just performed. The top fidelity band is now ≥97% (absorbing MCID-extraction jitter), the stale text is gone, and any remaining deduction is stated explicitly.

### Changed

- **Raw URLs as link text are no longer penalized.** A visible URL satisfies WCAG 2.4.4 (the destination is determinable) and PAC does not flag it; it is now surfaced as a best-practice advisory rather than scored as a failure. Genuinely non-descriptive text ("click here", empty) is still penalized. Documents that cite full URLs score higher (e.g. four PDF/UA control files moved 95/95/96/98 → 100).
- **The Acrobat "How to Fix" guide no longer appears on categories scoring 100.** A guard checked a severity label that never existed, so the remediation card attached to every scored category, including perfect ones. It now appears only below 100.

### Added

- **PDF/UA-1 conformance-signals panel.** A new section on every report (live and shared) summarizes the machine-checkable PDF/UA-1 signals — identifier, tagging, marked content, artifacts, embedded fonts, structure depth, language, title — and explains honestly that these are *signals, not a verdict*, pointing to PAC and veraPDF for the full Matterhorn Protocol conformance test.

### Tests

- API suite **358 → 373** (PDF/UA + artifact sourcing, Type3 fonts, link recalibration, reading-order band/transparency, PDF/UA signals). Web suite **308 → 311** (PdfUaSignalsCard). `tsc --noEmit` and `nuxt build` both clean.

## [1.24.2] - 2026-06-05

Follow-up to 1.24.1: a table-scoring refinement and a docs reorganization.

### Changed

- **Table captions no longer reduce the score.** A `<Caption>` is a best-practice enhancement, not a WCAG 2.1/2.2 requirement (no success criterion mandates one). Previously a fully-conformant simple table without a caption capped at 95; the 5 caption points are now awarded unconditionally, and a missing caption is surfaced as an optional recommendation only. Combined with the 1.24.1 header-association fix, a simple table that is fully conformant via `/Scope` now scores 100. (Category impact: +5 for any table without a caption; small upward movement on affected documents' overall scores.)
- **`/docs` trimmed to the current set.** Only `table-and-heading-accuracy-fixes.md` remains in the `docs/` root; all design, deployment, integration, and roadmap documents now live in `docs/archive/` (with a README distinguishing the superseded docs from still-accurate reference docs). References in the README, `AGENTS.md`, `audit.config.ts`, API code comments, and the data-retention page's GitHub links were repointed to `docs/archive/`.

### Tests

- API suite **357 → 358**: new "captionless-but-conformant table scores 100" case; four existing table-scoring expectations updated because captions no longer deduct.

## [1.24.1] - 2026-06-05

Accuracy fixes for table-structure and heading diagnostics, reported by a user. Full write-up in [docs/table-and-heading-accuracy-fixes.md](docs/table-and-heading-accuracy-fixes.md).

### Fixed

- **Inflated table and row counts.** A table nested inside another table's cell was counted as a separate top-level table, inflating both the table count and the summed row count shown in the report ("more rows than the PDF actually has"). Nested tables are now excluded from the top-level list; the parent table still reports the nested-table flag.
- **Heading outline shown out of order.** Headings were listed in PDF object-number order rather than document reading order, so an H1 tagged late (e.g. during remediation) could appear at the *end* of the outline. Headings are now collected by walking the structure tree in reading order. This also removes a latent mis-scoring: object-order headings could trigger a false "heading hierarchy skip" and wrongly lower the Heading Structure category.
- **Table scored below 100 while passing every check.** The 5-point header-association check credited only the explicit `/Headers` attribute and ignored `/Scope`. A simple table correctly built with `/Scope` (the recommended technique for simple tables) was docked 5 points it should have earned. Header association is now satisfied by `/Scope` **or** `/Headers`, per **WCAG 2.1/2.2** Level AA (Success Criterion 1.3.1, Info and Relationships — unchanged between the two versions). This satisfies the IITAA 2.1 legal floor and the app's 2.2 anchor equally; no version dependence.

### Changed

- `parseQpdfJson` now collects headings and tables by traversing the structure tree (`StructTreeRoot` → `/K`) in document order, falling back to the flat object scan only when the tree yields nothing. Tables are also analyzed after the full object map is read, so custom-role tables map correctly regardless of object number.
- WCAG references in the scoring-rubric tooltips, the README category table, and the new accuracy doc now name the version explicitly ("WCAG 2.1/2.2 SC 1.3.1" rather than a bare "1.3.1"), so a reader scanning for WCAG 2.1/2.2 sees it up front. This is presentational only — the version-neutral criterion data that powers the version-aware UI and the `WCAG_VERSION` 2.1↔2.2 switch is unchanged.

### Compatibility

- No category-weight, API, schema, or export-format changes. Scores may move for affected files: a table using `/Scope` without `/Headers` gains up to 5 points in the Table Markup category (e.g. the inconsistent-columns + scope case now scores 90, was 85); documents whose headings were mis-ordered no longer incur false hierarchy-skip penalties; and table/row counts in the detail decrease where nested tables were previously over-counted.

### Tests

- API suite **354 → 357**: new coverage for document-order heading collection, nested-table exclusion, and `/Scope`-based header association; the inconsistent-columns expectation was corrected (85 → 90).

### Docs

- Added `docs/table-and-heading-accuracy-fixes.md` (diagnosis, fixes, tests, follow-ups).
- Trimmed `/docs` to the currently-applicable set; superseded and roadmap-only documents moved to `docs/archive/` (Phase 2/3/4, use-cases, the remediation feasibility spike, and the Adobe-parity note).

## [1.24.0] - 2026-06-03

### Added
- **WCAG 2.2 re-anchor.** The audit now reports against WCAG 2.2 Level AA (a strict superset of WCAG 2.1 AA). New 2.2 criteria are surfaced honestly as "not assessed — manual review"; the form-relevant ones (2.5.8 Target Size, 3.3.7 Redundant Entry, 3.3.8 Accessible Authentication) appear in the verdict only for PDFs with interactive form fields. Automated checks and score weights are unchanged.
- **Illinois IITAA 2.1** cited alongside WCAG + ADA Title II across the homepage, footer, conformance box, exports, and meta.
- **Reusable landing-page announcement banner** (permanently dismissible per announcement id).
- **New `/wcag-2-2` page** — plain-language manager guide to how WCAG 2.2 differs from 2.1.
- **`WCAG_VERSION` env flag** — set to `2.1` to revert all labels, links, and the 2.2 not-assessed criteria. The API reverts on restart; the web UI reverts on rebuild (Nuxt bakes runtimeConfig at build time). A normal redeploy does both.

### Changed
- 4.1.1 "Parsing" removed from criterion references (obsolete in WCAG 2.2).

## [1.23.0] — 2026-06-03

### Added — Prominent filename banner on every report

Every downloadable and shareable report now leads with a full-width banner across the top that names the audited file, so a saved or forwarded report can never be mistaken for another document.

- **New `ReportFileBanner` component** shows an `ACCESSIBILITY REPORT FOR` eyebrow, the filename in bold (wrapping, never truncated), and an `N pages · PDF` line. It sits at the top of the live audit result — including each batch tab — and the shared `/report/:id` page, and is inherited by the browser print / Save-as-PDF path.
- **Exports carry the same prominence.** The HTML export gains a styled banner above the title with a print-legible rule; the Word export gains a shaded, bordered filename block before the title; the Markdown export now leads with the filename as its top-level `#` heading. JSON is unchanged — it already carries `file.name`.
- **No duplicated filename.** `ScoreCard` gains a `showFilename` prop (default on); the live and shared pages turn it off so the filename is not repeated in gray beneath the new banner. The remediation before/after cards are unchanged.

### Tests

- Web suite grows to **301 tests** (from 280): new `reportBanner`, `ReportFileBanner`, and `reportExportBanner` suites plus a `ScoreCard` `showFilename` case. Project total: **651 tests** across 27 files.

## [1.22.3] — 2026-05-22

### Changed — Scoring follow-ups

A cleanup pass on the scoring engine following the v1.22.0 conformance-gate release. No category weights changed.

- **Executive summary reconciled with the conformance verdict.** `generateSummary` now takes the WCAG conformance verdict into account: a confirmed conformance failure outranks the numeric grade, so the summary no longer reads positively while the verdict box separately reports a failure. An incomplete analysis (encrypted or damaged file) is now summarised honestly as such.
- **Severity-label bug fixed in the summary.** The summary's issue-free category count filtered on the severity label `"Pass"`, which v1.22.0 renamed to `"No issues found"` — so for grade-B documents the count had silently read **0 of N** since v1.22.0. Fixed.
- **Coverage ratios floor instead of round.** Alt-text, link-quality, and form-accessibility category scores are now `floor((covered / total) × 100)`. Previously `round()` could lift a 99.5%-coverage ratio to a perfect 100 and a "No issues found" severity — a category looked flawless with an item still missing. A sub-100% ratio now always scores at most 99. Per-category impact is ≤ 1 point.

### Removed

- Deleted two confirmed-unreachable scoring functions from `scorer.ts` — `scorePdfUaCompliance` (~159 lines; the PDF/UA category was dropped from the audit in v1.21.0) and `refreshCategoryPresentation` — trimming dead, auditable surface.

### Compatibility

- No category-weight, API, schema, or export-format changes. The only score movement is the ≤ 1-point `floor` adjustment on the alt-text / link-quality / form-accessibility categories when coverage is not a whole percentage; an overall document score may therefore shift by a fraction of a point.

## [1.22.2] — 2026-05-22

### Changed

- **Conformance verdict copy for a failing document.** For a failing document (grade C/D/F), the verdict box heading now reads "This document needs **additional manual** remediation" (was "This document needs remediation"), and the body spells out the next step — the remaining fixes are hands-on: run the file through Adobe Acrobat's Accessibility Checker, or repair the source document (Word, InDesign) and re-export, then re-run the audit to confirm. It makes explicit that the automated audit and auto-remediation only go so far.

### Fixed

- **`README.md` `## Tests` section.** The per-file test tables and totals had drifted stale — they reported 236 API / 238 Web tests against an actual suite of **342 API / 280 Web (622 tests across 24 files)**. The tables now list every test file with its current count and coverage.

### Compatibility

- No API, schema, scoring, or export changes — UI copy and documentation only.

## [1.22.1] — 2026-05-22

### Changed — Conformance verdict presentation

A copy and presentation refinement of the WCAG conformance verdict introduced in v1.22.0, plus a small wording tweak to the server-status indicator. The verdict logic, the success criteria it checks, and the export wording are all unchanged — only how the on-page verdict box looks and reads.

- **The verdict box color now follows the grade**, not pass/fail: a green panel for an A or B grade, red for C/D/F, neutral grey when analysis could not complete. A strong document with a single flagged criterion is no longer shown an alarm-red box — but the box still lists every flagged criterion regardless of color, so nothing is hidden.
- **Grade-aware verdict copy.** The headline softens to "A few items still need attention" for an A/B document and "This document needs remediation" for C/D/F. For a high-scoring document the body now explains *why* a strict reading still flags it — WCAG conformance is all-or-nothing per success criterion, so a single missing tag flags the whole document — while affirming that the grade reflects a document in good shape.
- **The standards named in the verdict box footer are now clickable** — WCAG 2.1 Level AA links to the W3C quick reference, the **Illinois IITAA links to the IITAA 2.1 standards**, and ADA Title II links to the DOJ rule.
- The Word / HTML / Markdown / JSON exports keep the formal "does not meet WCAG 2.1 Level AA" wording — a downloaded report is a compliance record, where firmer language is appropriate.
- **Server status indicator** now reads "audit server online / offline" instead of "up / down".

### Compatibility

- No API, schema, or scoring changes. The `conformance` verdict data, the category fields, and all four export formats are byte-identical to v1.22.0; only the audit-page and saved-report-page rendering of the verdict box changed.

## [1.22.0] — 2026-05-21

### Added — WCAG 2.1 conformance gate

Every audit now produces a binary **WCAG 2.1 conformance verdict** alongside the 0–100 score — on the audit page, on saved-report pages, and in all four export formats (Word, HTML, Markdown, JSON). The score is a weighted, partial-credit *prioritised-readiness* metric, but WCAG conformance is all-or-nothing per success criterion, so a document can score 90+ ("A") and still fail WCAG. The gate answers that pass/fail question honestly and separately.

- **`apps/api/src/services/scoring/conformance.ts`** (new) — flags confirmed, machine-checkable WCAG 2.1 violations: untagged document (1.3.1), no extractable text (1.1.1), tagged figures missing alt text (1.1.1), no document language (3.1.1), no document title (2.4.2), malformed lists (1.3.1), tables without header cells (1.3.1), unlabeled form fields (4.1.2), and confirmed reading-order drift (1.3.2). Each failure links to its W3C "Understanding" page.
- The verdict is framed around **Level AA** — the bar the Illinois IITAA and the ADA Title II rule require. It never claims "conformant": a clean automated run reports "no automated failures detected — manual review still required." When an analyzer cannot process a file (encrypted/damaged) it reports `incomplete` rather than guessing.
- The verdict box names the standards basis in plain language (WCAG 2.1 AA / IITAA / ADA Title II) for non-technical reviewers.

### Changed — Scoring rigor

- **Reweighted** to match WCAG conformance levels: Reading Order 5% → 10% (1.3.2 is Level A — out-of-order content makes a document unusable), Bookmarks 10% → 5% (2.4.5 is Level AA and partly satisfiable by a clear heading structure). Weights still sum to 100%.
- **Missing bookmarks** softened from 0 / Critical to 45 / Moderate — an absent navigation aid for a Level-AA criterion is no longer scored as a critical failure.
- **Link Quality** now flags the canonical WCAG 2.4.4 failures — vague phrases such as "click here" and "read more" — not only raw URLs.
- **Per-category severity** "Pass" renamed to **"No issues found"** and reserved for a perfect 100; 70–99 is now "Minor". A category at 90–99 still has at least one finding, so it is no longer labelled issue-free.
- **N/A split** into "Not applicable" (the document genuinely has no tables/forms/links) and "Not assessed" (the tool did not or could not evaluate it). Color contrast now reads "Not assessed", never a silent pass.
- **Published WCAG success-criteria map** — each category declares the exact WCAG 2.1 success criteria and conformance level it evaluates; surfaced on the Technical Details page.

### Fixed

- The conformance gate emitted fabricated WCAG failures when an analyzer errored on a damaged or encrypted PDF. It now returns an honest `incomplete` verdict. Found in this release's adversarial scoring review; regression test added.

### Compatibility

- **Score discontinuity.** Because category weights, the bookmarks penalty, and the severity labels changed, **v1.22.0 scores are not directly comparable to pre-v1.22.0 scores.** A fleet audit spanning the upgrade will show score movement that reflects the methodology change, not the documents — re-baseline any in-progress campaign against v1.22.0.
- `audit_log`, `shared_reports`, and `remediation_jobs` schemas unchanged. The audit response gains a `conformance` object and each category gains optional `notAssessed` and `wcagCriteria` fields; consumers that ignore unknown fields are unaffected.
- Saved reports created before v1.22.0 carry no `conformance` data — the verdict box is simply hidden on those.

## [1.21.1] — 2026-05-19

### Fixed — Saved-report UI now matches the real-time audit page

v1.21.0 removed the Adobe Acrobat parity card from the real-time audit page when the dual Strict/Practical scoring toggle was retired, but the same card block was left behind on the shared-report page (`/report/:id`). Anyone receiving a saved-report link still saw the 32-rule Acrobat assessment that the live audit no longer showed, so two auditors comparing notes against the same content could end up looking at two different summaries depending on which URL they had.

- **`apps/web/app/pages/report/[id].vue`** — removed the `<AdobeParityCard :parity="data.report.adobeParity" />` block (5 lines net). The saved report now renders the same single Strict score, category table, and detailed findings as the real-time audit page.
- **No schema migration.** The `adobeParity` field is still persisted in `shared_reports.report_json` for backward compatibility with any external consumer that already parses it; only the rendered card is gone. Historical shared-report rows are unaffected.
- The per-finding "How to Fix in Adobe Acrobat" remediation guidance inside each category card was intentionally kept — that guidance also appears on the real-time audit page and is per-finding remediation advice, not a separate scoring profile.

### Changed — Analyze rate limit temporarily raised for the ICJIA fleet audit pass

- **`RATE_LIMITS.analyze`** raised from `35` to `5000` per hour per email (`audit.config.ts`) to support the in-flight ICJIA fleet audit campaign — the ~5000-PDF inventory is being re-audited across multiple passes over several days as content is remediated and re-checked, not a single one-shot pass. The comment in `audit.config.ts` documents the reason and the intent to revert once the campaign concludes. The daily remediation cap (`100/day/caller`), the 60-minute audit-gate hash check, the URL allowlist + SSRF protections, the upload size cap, and the auth gate are all unchanged.

### Compatibility

- `audit_log`, `shared_reports`, and `remediation_jobs` schemas unchanged.
- `result.scoreProfiles.remediation` and the `practical` key in `/api/audit-url` continue to be structural aliases of Strict (carried forward from v1.21.0); the alias will be removed in a future release once consumers have migrated.

## [1.21.0] — 2026-05-19

### Changed — Single Strict score, veraPDF promoted on the remediation page

User feedback consistently flagged the audit UI as information-dense — auditors and agency staff were toggling between two scoring profiles ("Strict" and "Practical") and trying to reconcile the difference instead of acting on the underlying findings. After review, **Practical was retired**. The remaining profile, **Strict (WCAG 2.1 AA + IITAA §E205.4)**, is the one anchored to actual legal accessibility requirements in Illinois, and is what every publication decision should be made on.

The PDF/UA signal that Practical tried to summarize (MarkInfo, tab order, PDF/UA identifiers, list/table legality, partial-credit floors on headings and tables) is now surfaced more authoritatively on the **remediation result page** via the optional **veraPDF** check (ISO 14289-1 conformance). The veraPDF verdict is a binary Pass/Fail against the published PDF/UA-1 standard, which is more useful to an auditor than a synthetic weighted readiness number.

Specifically:

- **Audit page and shared-report page**: no more Strict/Practical toggle. The score card shows a single number anchored to WCAG + IITAA §E205.4. The dual-score audit row, mode badge pill, PDF/UA signals pill, and the cross-mode `ModeCompareBox` are gone.
- **Remediation result page**: a compact **"PDF/UA-1: conformance passed / N rule failures / check not run"** badge now appears immediately below the After-remediation score, jumping to the existing veraPDF detail panel. The detail panel was renamed from "Compliance disclaimer" to "PDF/UA-1 conformance check" to match what it actually is.
- **Per-card Basic/Advanced toggle** in the audit kept as-is — it's a per-category control over how much detail to show, not a separate scoring profile.
- **`pdf_ua_compliance` category dropped from the audit** — its signals are still inspectable in the underlying audit JSON if needed, and veraPDF is the authoritative source on the remediation page.

### Compatibility / API contract

- `result.scoreProfiles.remediation` is emitted as a **structural alias of `scoreProfiles.strict`** (same score, same grade, same summary). Historical shared-report JSON, fleet CSVs, and any external `/api/audit-url` consumer keep parsing without changes — they just get the Strict number under both keys. The alias will be removed in a future release once consumers have migrated.
- `/api/audit-url` response retains both `strict` and `practical` keys (same scalar pair) for the same reason.
- `audit_log`, `shared_reports`, and `remediation_jobs` schemas are unchanged. Historical rows are not migrated.

### Removed

- `ScoreProfileBanner.vue` and `ModeCompareBox.vue` components (deleted).
- Mode-toggle plumbing on `index.vue`, `report/[id].vue`, and `remediate/[jobId].vue` (`selectedScoreMode`, `flipScoreTableMode`, `compareProps`, `hasCrossModeSignal`, `remediationModeActive`).
- `MODE_BUTTON_LABELS`, `MODE_PROFILE_DESCRIPTIONS`, `MODE_PROFILE_LABELS`, `MODE_RECOMMENDATION_*`, `CATEGORY_TABLE_PRACTICAL_*`, `STRICT_MODE_RATIONALE_TEXT`, `PRACTICAL_*` constants from `scoringProfiles.ts`.
- `DIVERGENCE_COPY`, `canCategoryDiverge`, `getDivergenceCopy` from `modeDivergence.ts`.
- `scorePdfUaCompliance` is no longer added to the audit categories list.
- The dedicated "Practical aggregate" describe blocks and the Practical-mode regression check on the remediation worker.

### Doc / changelog updates

- `apps/web/app/pages/index.vue` "How Scores Are Derived" + "How Scores Are Calculated" sections rewritten — single-mode, links to veraPDF for the PDF/UA story.
- `apps/web/app/pages/data-retention.vue` § 4 regression-guard pseudocode + § 9 regression-guard plain-language copy updated to drop the Practical reference. Historical v1.20.x audit entries left intact as the historical record at those versions.
- README, dateModified, and three `package.json` files bumped to 1.21.0.

## [1.20.1] — 2026-05-18

### Added — Remediation audit-gate, daily-cap, and unified audit_log

To address the "automated thousands-of-remediations" abuse case (and tighten the workflow generally), every call to `POST /api/remediate` now requires the same content to have been audited in the previous 60 minutes by the same caller. Identity is the authenticated email, or `anon:${ip}` in no-auth mode (see P2.1 below). The check matches on `sha256(bytes)` so any audit path counts — browser upload via `/api/analyze`, URL audit via `/api/analyze-url`, fleet bulk via `/api/bulk-from-inventory`, or persistent audit via `/api/audit-url`. Without a matching `audit_log` row in the window, the endpoint returns `403 { error: "Audit required before remediation." }` with a link back to the audit UI.

A daily cap of **100 remediations per caller per rolling 24-hour window** sits on top of the gate. Sized to comfortably cover a normal agency workflow (~50 PDFs/day) while blocking abuse at scale (3000+ PDFs would take ~30 days at the cap). Returns `429` with `{ limit, used }` when exceeded.

To make the gate work uniformly, **every audit endpoint now writes to `audit_log` with a content_hash**. Previously only the browser-upload path (`/api/analyze`) wrote to `audit_log`, and even that write omitted the hash. v1.20.1 wires `audit_log` writes — including the hash — into `/api/analyze`, `/api/analyze-url`, `/api/audit-url`, and `/api/bulk-from-inventory`. `audit_log` is now the canonical "this content has been audited by this caller" record.

A new `SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS = 365` constant adds a periodic purge of `audit_log` rows older than the window — matches the shared-report retention so audit-related records age out together. Closes the slow-burn growth vector (P2.3).

### Fixed — Six security findings from the post-feature red/blue team review

The v1.20.0 release added the `/api/audit-url` endpoint and the fleet integration story. The standard practice is to follow every feature with a fresh red/blue team review *before* tagging — we found six findings worth fixing, plus one previously-latent issue uncovered during the audit. All fixed in v1.20.1.

- **P1.1 / fixed — DNS rebinding bypassed the URL allowlist.** The previous `isAllowedUrl()` check ran against the hostname *string* before DNS resolution. An attacker who controlled DNS for any subdomain of an allowlisted apex (e.g., `evil.icjia-api.cloud`) could point it at `127.0.0.1` (or the API's own internal address, or any future internal service). The hostname passed the allowlist; `fetch()` then resolved DNS and connected to loopback, turning the audit pipeline into an SSRF proxy. **Fix:** new `apps/api/src/services/safeFetch.ts` resolves DNS in-process, rejects any private/loopback/link-local/multicast IP (IPv4 + IPv6, including IPv4-mapped IPv6 variants), and dials the resolved IP directly with `Host:` header set to the original hostname.
- **P1.2 / fixed — `redirect: 'follow'` chained into private networks.** Even with a strict allowlist, `fetch(..., { redirect: 'follow' })` followed up to 20 redirects *without re-validating*. An attacker who could plant content on an allowlisted host (e.g., a redirector at `https://agency.icjia-api.cloud/redirect.php`) could 302 us to `http://10.0.0.1/anything`. **Fix:** `safeFetch` handles redirects manually with the full allowlist + DNS check on every hop, capped at 3 hops.
- **P1.4 / fixed — `/api/bulk-from-inventory` had its own private `fetchWithTimeout` with NO allowlist check.** Caught during the SSRF review while migrating the URL-fetch endpoints to `safeFetch`. Authenticated callers could submit an NDJSON inventory listing arbitrary URLs — including internal addresses — and the server would fetch them, returning the response body and timing through the per-entry result. Textbook authenticated-SSRF. **Fix:** replaced with the same `safeFetch` + `validateUrlForFetch` plumbing used by the other URL-fetch endpoints.
- **P2.1 / fixed — Audit-gate identity collapse in anonymous mode.** With `AUTH.REQUIRE_LOGIN=false`, every caller's identity was a shared `'anonymous'` bucket. User A audits PDF X → User B can remediate PDF X because B's gate check matches A's `audit_log` row. **Fix:** new `gateIdentity()` helper returns `anon:${ip}` when not authenticated, so two different anonymous callers don't share a single bucket. Production deployments with `REQUIRE_LOGIN=true` were never affected.
- **P2.3 / fixed — `audit_log` grew unbounded.** No retention policy on the canonical `audit_log` table — a slow-burn DoS where an attacker floods `/api/analyze-url` with unique-hash PDFs to bloat the table indefinitely. **Fix:** new `SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS = 365` plus a step-6 cleanup pass in `remediationCleanup.runCleanup()` that purges expired rows alongside the existing remediation cleanup.
- **P2.4 / fixed — Race window on the daily-cap check.** The fast-path cap check happened before the expensive `analyzePDF` preflight; a second concurrent request could pass the same check and both create the (cap+1)th job. **Fix:** the cap check is now repeated inside a `db.transaction()` immediately before `createJob()`. SQLite serializes writes, so two concurrent requests now reliably reject the cap-exceeding one. The earlier fast-path check remains as a cheap early-exit for the obvious case.
- **P3.5 / verified clean — Cookie security flags.** `auth.ts` already sets `httpOnly: true`, `secure: isProduction`, `sameSite: 'strict'` in production. No change needed.

### P3 — Accepted with documented mitigation

These were reviewed and found to be theoretical, fully mitigated by existing controls, or accepted by design. Listed for transparency in the auditor record.

- **P1.3 / mitigated, not fixed** — Download token in query string ends up in nginx access logs. Single-use enforcement (`setExpired()` before stream) shrinks the replay window to near-zero. A hardline fix (token in POST body) would break the `<a href>` download UX. Accepted as-is.
- **P2.2 / partial mitigation** — Daily-cap bypass via multi-account creation. Mailgun has disposable-email signals; per-IP registration rate limit is reasonable future work. Not currently exploited; tracked for a future release if abuse surfaces.
- **P2.5 / mitigated, not fixed** — Future CVE in OpenJDK, OpenDataLoader, or one of ODL's deps could enable RCE in the worker via a crafted PDF. Existing mitigations: JVM heap cap, 5-min worker timeout, detached child process, no `--hybrid` (no ODL network fetches), pinned Java major version. Future hardening (dedicated unprivileged user, egress block) tracked.
- **P3.1 — SHA-256 collision in the audit-gate.** Computationally infeasible (2^128 work).
- **P3.2 — IPv4-mapped IPv6 SSRF.** Verified not exploitable against current `safeFetch` (the new `isPrivateIPv6()` check handles `::ffff:127.0.0.1` and similar forms).
- **P3.3 — Timing side-channel on gate check.** Indexed SQL SELECT is ~constant-time. Response code (200 vs 403) is the larger giveaway. Not meaningfully exploitable.
- **P3.4 — PDF embedded URLs trigger fetches.** Neither qpdf nor pdfjs fetches external resources. ODL doesn't in non-hybrid mode (our default).
- **P3.6 — Trust-proxy depth.** Production runs nginx directly behind DigitalOcean — no proxy chain to exploit.

### Methodology note (for auditors)

This release follows the team's standing practice: **every feature ships through a fresh red/blue team review before tagging**. The review examines the newly-introduced surface from a sophisticated-adversary perspective, catalogs findings by severity (P1 real-and-exploitable / P2 bounded / P3 theoretical or accepted), fixes everything that can be fixed in the same release window, and documents the rest for the audit record. v1.20.0 added the fleet-integration surface; v1.20.1 is the security-followup that resulted. The full review notes appear in `README.md` § Security and in plain language in the policy page (`/data-retention` § 10).

### Commits

(this section is filled in at commit time)

## [1.20.0] — 2026-05-18

### Added — CMS-aware remediation download dialog

Replaces the single "Download Remediated PDF" button with a three-option dialog that defaults to preserving the exact original filename — critical for CMS workflows where the file is replaced in place and existing links resolve by name.

- **"Keep original filename"** is selected by default and badged **Recommended**. Downloads the remediated PDF under the user's exact uploaded filename (spaces, unicode, every byte). Server uses RFC 6266 dual-name `Content-Disposition` (`filename="<ascii-safe>"; filename*=UTF-8''<percent-encoded>`) so the original characters survive intact in modern browsers and curl.
- **"Add a '_remediated' suffix"** is an opt-in for users who want to keep the original alongside the remediated copy (e.g., archive workflows, not CMS replacement).
- **"Use a different filename"** is the destructive path — it shows a warning explaining that a different filename breaks every existing link to the PDF and requires a second click of the Download button to actually proceed (an "are you sure?" confirm gate).
- Above the radios, an explainer paragraph states *why* keeping the name matters: CMS file replacement under the same name preserves every existing reference without redirects or fix-up.

Schema change: added `original_filename TEXT` column to `remediation_jobs` via the existing ALTER TABLE probe pattern. The upload handler captures `file.originalname` before sanitization so the exact name survives end-to-end. Pre-v1.20.0 jobs have null `originalFilename` and fall back to the existing `<basename>_remediated.pdf` behavior — no breakage for in-flight rows during the rollout.

### Added — PDF export for the audit report

Adds a "PDF (browser print)" button next to the existing Word / HTML / Markdown / JSON export buttons on `/` and `/report/:id`. Calls `window.print()` and lets the OS save the report as PDF (default destination on macOS, Windows, ChromeOS). Zero new dependencies — avoids puppeteer / playwright / pdfkit (~100 MB combined).

A print stylesheet in `apps/web/app/assets/css/main.css` (`@media print`) handles the visual switch to ink-on-paper:

- Hides site chrome (header, nav, footer, buttons)
- Switches to white background + black text
- Expands all `<details>` so collapsed Technical Details prints in full
- Scales mermaid SVGs to container width
- Avoids page breaks inside headings and card sections
- Surfaces external link `hrefs` as inline text on paper

### Added — Mermaid diagrams in the Technical Details expandable

The standalone `/technical-details` page already had four mermaid diagrams; the inline Technical Details `<details>` expandable on the main results page had none. Added matching diagrams at four subsections:

- "How It Works" → audit pipeline
- "Application Architecture" → architecture diagram
- "Why Two Tools?" → two-tool parallel analysis
- "PDF Auto-Remediation: Pipeline Overview" → remediation pipeline

Same diagram sources as the standalone page so they stay in sync.

### Added — `AGENTS.md` at repo root

Cross-tool agent orientation for Claude Code, Codex, Cursor, Gemini CLI, etc. Consolidates the conventions that previously lived only in the user's private global `~/.claude/CLAUDE.md` (stack basics, the `./start-dev-server.sh` requirement, no-AI-co-author commit rule, `pnpm build` before push, `#config` path alias, the ALTER TABLE migration pattern, current API surface, common pitfalls like Nuxt 4 not 3 and mermaid render ordering). One short read orients any agent without trial-and-error.

### Fixed — `/remediate` desktop CLS 0.252

The result page rendered three discrete `v-if` regions (loading spinner / running progress / result content) and the page height jumped roughly 3000px when the third one mounted, pushing every subsequent paragraph down. Reserved space with `min-h-[calc(100vh-4rem)]` on the page container so the layout stays consistent between status transitions. Lighthouse perf score on `/remediate` desktop went **84 → 96**; CLS dropped out of the top issues entirely.

### Fixed — Result sections appearing mid-animation

Result sections (score banner, comparison table, issues, receipt) used `v-if="status?.status === 'complete'"` and appeared as soon as the server reported done — which could be roughly halfway through the local progress animator's walk through the four stages. New `isVisuallyComplete` computed (`status === 'complete' && !isVisuallyRunning`) gates all five result-page `v-if` guards so the progress arc finishes before any result content paints. One visual beat instead of two.

### Commits

- `8ec23a5` — feat(v1.20.0-pre): AGENTS.md, CLS fix, remediation filename dialog, PDF export, tech-details diagrams

## [1.19.0] — 2026-05-18

### Added — Fleet inventory integration

The fleet-audit story is now end-to-end. ICJIA's fleet inventory tool (and any similar PDF enumerator across ICJIA / Illinois state agency sites) can enrich each PDF row in its HTML / CSV output with a strict score, a practical score, and a stable click-through link to the full audit report — one HTTP call per PDF.

- **New endpoint: `POST /api/audit-url`** — combined "analyze a PDF by URL **and** persist a shareable report" route. Returns a trimmed scalar-only response shape (filename, pageCount, audited, strict score+grade, practical score+grade, reportId, reportUrl, reportExpiresAt, cached). Designed for direct flattening into CSV columns.
- **Hash dedup (Policy A).** After fetching the PDF the server computes `sha256(bytes)` and looks for an unexpired `shared_reports` row matching `(email, content_hash)`. On a hit, the cached `reportUrl` is returned and no new audit runs (`cached: true`). On a miss, a fresh audit runs and a new report row is persisted. Re-running the fleet job for unchanged PDFs returns the same URL — quarterly CSV diffs cleanly distinguish "file changed" from "row unchanged" without client-side caching. Optional `force=true` (body field or `?force=true` query param) bypasses dedup.
- **`docs/archive/fleet-inventory-reporting.md`** — self-contained integration brief for the fleet tool author. Covers PAT setup, request/response shape, 8 recommended CSV columns mapped to response fields, HTML grade-cell color coding, per-PDF pseudocode, status-code matrix with retry policy, dedup behavior, pacing guidance (1-2 concurrent max), URL allowlist with look-alike rejection examples, TTL recommendations (< 11-month re-run cadence), and a smoke-test plan against three known production PDFs.
- **README § "Fleet PDF Auditing (`POST /api/audit-url`)"** — endpoint comparison table vs `/api/analyze-url` and `/api/bulk-from-inventory`, the trimmed response example, hash-dedup explanation, and a jq one-liner to flatten the response into a CSV row.

### Changed — URL allowlist (broader fleet coverage)

Added four bare-domain entries to `DEFAULT_ALLOWED_HOSTS` in `apps/api/src/routes/analyze-url.ts`:

- `illinois.gov` — covers every `*.illinois.gov` state agency subdomain (large surface but exactly the fleet-audit intent)
- `icjia.cloud` — covers `*.icjia.cloud`
- `icjia.app` — covers `*.icjia.app` (production `audit.icjia.app` + future siblings)
- `ilheals.com` — covers `*.ilheals.com` (program partner)

The matcher's `host === ah || host.endsWith('.' + ah)` rule means each bare-domain entry auto-covers all subdomains. Look-alike domains (`illinois.gov.evil.com`, `fakeillinois.gov`) are still rejected. Operators can extend per-deployment via the `ANALYZE_URL_ALLOWED_HOSTS` env var.

### Changed — Shared-report TTL: 15 days → 365 days

`SHARED_REPORTS.EXPIRY_DAYS` bumped from 15 to 365 in `audit.config.ts`. The auditor / fleet-inventory use case needs report links that stay valid for at least a year between scans. Database growth cost is real but accepted — the row payload is content-free metadata, and a 100-PDF fleet at 50 KiB per report adds ~5 MB per year.

All five UI surfaces that hardcoded "15 days" were updated to "365 days" (`apps/web/app/pages/report/[id].vue`, `apps/web/app/pages/data-retention.vue`, three places in `apps/web/app/pages/index.vue`).

### Fixed — `/api/audit-url` returned strict score in the practical slot

The scoring engine emits `scoreProfiles.strict` and `scoreProfiles.remediation`; the UI labels the latter "Practical readiness score." The v1.19.0-pre `audit-url` extractor looked for `scoreProfiles.practical` (the user-facing name), found nothing, and fell back to the top-level `overallScore` — which is the strict score. Every audit-url response showed practical = strict.

Fixed by mapping the user-facing `practical` → internal `remediation` key inside the extractor. The 8 inline test cases were updated to match. Verified post-fix against three ICJIA agency PDFs:

```
NCHIP_Live_Scan_NOFO_Instructions  16 pp  strict 52/F  practical 56/F
ICJIA_Budget_Committee_Minutes     11 pp  strict 74/C  practical 74/C
Winter_2026_Newsletter              2 pp  strict 93/A  practical 95/A
```

(PDF 2's identical pair is genuine — the file has no PDF/UA signals that would split the profiles. The other two show the expected 2-4 point divergence.)

### Fixed — Accessibility violations across `/data-retention` and `/technical-details`

A full `axecap + lightcap + viewcap` sweep across mobile, tablet, and desktop viewports caught seven axe-AA violations and three missing-canonical SEO failures. All fixed:

- **`aria-prohibited-attr`** — 7 MermaidDiagram instances carried `aria-label="..."` on a plain inner `<div>`, which is prohibited per the ARIA spec when no widget/landmark role is present. Dropped the duplicative attribute (the parent `<figure>`'s `<figcaption>` already provides the accessible name) and added `tabindex="0"` so keyboard users can focus the scroll viewport.
- **`scrollable-region-focusable`** — code-block wrappers and table wrappers on `/data-retention` (5 instances) and `/technical-details` (1 instance) were keyboard-inaccessible. Added `tabindex="0"` to all of them.
- **`link-in-text-block`** — inline body link in `/data-retention` § 10 v1.17.0 article relied on color alone. Added `underline` to its class list.
- **`canonical` missing** — `/data-retention` and `/technical-details` now emit per-page canonicals via `useHead` keyed off `runtimeConfig.public.siteUrl`. `/remediate/<id>` is correctly `noindex,nofollow` (private session-bound URL).

Each MermaidDiagram instance also gets a unique `aria-describedby` target via `useId()`. Previously every diagram referenced `id="mermaid-desc"`, which produced duplicate IDs on any page with multiple diagrams (a latent a11y bug not flagged by today's audit but worth fixing).

Post-fix scores:

```
/data-retention     desktop  axe 0  a11y 100  SEO 100   (was a11y 92, SEO 92)
/data-retention     mobile   axe 0  a11y 100             (was a11y 92)
/technical-details  desktop  axe 0  a11y 100  SEO 100   (was a11y 96, SEO 92)
/technical-details  mobile   axe 0  a11y 100             (was a11y 96)
/remediate/<id>     desktop  axe 0  a11y 100  SEO 58    (SEO low is intentional —
                                                          private noindex page)
```

### Commits

- `0ba8cf2` — fix(a11y,seo): resolve 7 axe violations + 3 canonical-missing pages
- `b9e6578` — feat(api): POST /api/audit-url for fleet inventory enrichment
- `017a2a1` — fix(audit-url,web): practical score mapping + stale 15-day TTL text
- `78c2f72` — docs(fleet): integration brief + expanded URL allowlist (4 new domains)

### Deferred to a later release

- `/remediate/:id/download?name=` filename-choice option + UI dialog (CMS replacement workflow)
- Audit report export to PDF / Markdown / HTML (new format dropdown next to the existing Word export)
- `reportPdfUrl` / `reportMdUrl` / `reportHtmlUrl` fields on the `/api/audit-url` response
- `AGENTS.md` at repo root to consolidate cross-tool agent guidance
- CLS 0.252 investigation on `/remediate` (likely score-banner shift after content loads)

## [1.18.1] — 2026-05-18

### Fixed — PDF/UA-1 conformance verdict and remediation result UX

Three correctness fixes against the v1.18.0 remediation feature, plus one preflight enhancement. All issues are operational; none affect data privacy or retention guarantees.

- **veraPDF 1.30.x verdict was always reported as "not compliant"** regardless of the input PDF. In v1.30.x the validator output reshapes `validationResult` from a single object to a single-element array (`.report.jobs[0].validationResult[0]`); the v1.18.0 extractor read the array as an object, so `compliant` was always `undefined` and the truthy-check fell through to `passed: false` for every PDF. Auditors consulting the PDF/UA-1 disclaimer card on the remediation result page would have seen a silently wrong verdict in any deploy running veraPDF 1.30.x or newer. **Fixed** by detecting the array shape and unwrapping to `[0]` before extraction. Older veraPDF (≤ 1.26.x) keeps working unchanged.
- **Rule-summary extraction could crash** on veraPDF 1.30.x output. The 1.30.x schema places rule data at `validationResult[0].details.ruleSummaries` (array) and `details.failedRules` (number, count of distinct rules — not an array). The extractor's fallback chain included `details.failedRules` as an array source; a `.map()` on a number would have thrown `TypeError`. **Fixed** by removing the `details.failedRules` fallback and reordering the chain newest-first.
- **`totalFailureCount` under-reported failures on heavily-non-compliant PDFs.** Previously summed only the displayed (top-20) rule summaries. **Fixed** by preferring veraPDF's server-reported `details.failedChecks` when present; falls back to the old sum when not (older versions).
- **"Fix steps" links on the remediation result page were dead.** The `IssuesSummary` component built `href="#cat-<id>"` anchors that only exist on the audit pages, not on the remediation result page. Clicks fell through to no-ops. **Fixed** by replacing the broken anchor links with inline accordion expansion — each row now opens a panel showing the full findings list and the numbered Adobe Acrobat fix steps directly. Same data source as the audit-page cards (`partitionCardFindings`), so the remediation page stays in sync without duplicating logic.

### Added — rebuild.sh preflight auto-detects veraPDF

The Ubuntu deploy script now auto-detects veraPDF at four common install paths (`/opt/verapdf`, `/home/forge/verapdf`, `$HOME/verapdf`, `/usr/local/bin`), exports `REMEDIATION_VERAPDF_PATH` for the deploy if found, and warns when the path isn't persisted in `/etc/environment` for PM2 to inherit across reboots. When veraPDF isn't installed at all, the script now prints inline copy-paste Ubuntu install instructions (download → izpack interactive installer → cleanup → persistence command) so a fresh server can get to PDF/UA-1 conformance reporting in one operator visit.

### Commits

- `49b9cca` — feat(deploy): rebuild.sh preflight auto-detects veraPDF + prints install instructions
- `d35bc6b` — fix(remediation): handle veraPDF 1.30.x array-shaped validationResult
- `6d9e193` — fix(remediation): correct veraPDF 1.30.x rule-summary path + use server total
- `24a3cd0` — fix(remediation): inline fix-step expansion in IssuesSummary

## [1.18.0] — 2026-05-18

### Added — PDF auto-remediation feature

Optional feature that produces a tagged, more-accessible PDF from an audited one. Gated behind `REMEDIATION_ENABLED=true`; disabled by default. Full architectural spec in [`docs/archive/pdf-remediation-integration-plan.md`](docs/archive/pdf-remediation-integration-plan.md); feasibility data behind every decision in [`docs/archive/spike-remediation-results.md`](docs/archive/spike-remediation-results.md); Phase 1 follow-up spec (interactive alt-text walkthrough) in [`docs/archive/pdf-remediation-alt-text-walkthrough-spec.md`](docs/archive/pdf-remediation-alt-text-walkthrough-spec.md).

**Pipeline:**

```
upload → qpdf --object-streams=disable (preprocess)
       → OpenDataLoader tagged-pdf (basic mode)
       → qpdf --check (validate output is a parseable PDF)
       → veraPDF --flavour ua1 (validate PDF/UA-1 conformance, optional)
       → re-audit (verify scores didn't regress on Overall, Strict, OR Practical)
       → finalize OR reject
```

**Privacy & retention:**

- PDFs are never persistently cached between audit and remediation — re-upload required.
- Inputs deleted between pipeline stages (after qpdf normalize, after ODL tag).
- Output deleted on first successful download (single-use token) OR after a 30-minute TTL.
- Lifecycle audit trail (`remediation_events` table) records every step including post-deletion `fs.stat` ENOENT verification (`verified_absent` event) — the auditor's evidence that the file is gone.

**UI:**

- "Auto-Remediate this PDF" button under the score on the audit results page, including in batch (per-tab) mode. Greyed-out + disabled with explanation for already-A files.
- `/remediate/[jobId]` progress + result page with Before/After ScoreCards (vertical, infographic banners), Strict + Practical score comparison table, "What we fixed" / "Improved but still needs review" / "Outstanding by severity" sections, veraPDF verdict + IITAA disclaimer with manual-review-required notice + links to [verapdf.org](https://verapdf.org/) and Illinois DOIT, source-document accessibility recommendation, and a processing receipt panel.
- Adobe Acrobat parity removed from the UI on both audit + remediation pages — visible metrics that can decrease (e.g., vacuous-pass dynamics) erode user trust. Backend still computes for data-shape stability.

**Backend:**

- New API routes: `POST /api/remediate`, `GET /:id/status`, `GET /:id/download`, `GET /:id/receipt`. All gated behind `REMEDIATION.ENABLED` (`404` when off).
- Detached child worker (`apps/api/src/jobs/remediate.ts`) preserves synchronous audit-pipeline performance.
- 5-step cleanup sweep on a configurable interval + on every API startup (expired outputs, stuck jobs, orphan files, purged old job + event rows).
- Per-user concurrent-job limit (1), file-size cap (50 MB), page-count cap (500), JVM heap cap (`-Xmx768m`).
- veraPDF integration via `REMEDIATION_VERAPDF_PATH` (optional; preflight warns when missing).
- Per-profile regression guard: rejects output if Overall, Strict, or Practical scores decrease.

**Deployment:**

- `ecosystem.config.cjs` forwards `REMEDIATION_*` env vars from the parent shell so `REMEDIATION_ENABLED=true ./rebuild.sh` flips the feature on without code changes.
- `rebuild.sh` preflight checks for OpenJDK 17, `qpdf --object-streams` support, and `REMEDIATION_VERAPDF_PATH` configuration. Non-blocking warnings except `pnpm` (hard requirement).

**Security audit:** see [README § Security](README.md#security). Two P1 issues caught and fixed before tagging (download-endpoint memory exhaustion + concurrent-download token race), two P2s mitigated/accepted, no P0s.

**Spike validation:** OpenDataLoader's basic mode tested against 12 representative ICJIA-style PDFs. Untagged inputs (5/5): avg +25 score, zero damaged outputs. Tagged inputs (4): two produced damaged outputs that the discovered qpdf preprocessing step fully mitigates. Hybrid mode and SmolVLM tested but deferred to roadmap.

### Added — `content_hash` on `audit_log` and `remediation_jobs`

SHA-256 of the input PDF bytes is recorded on every audit and remediation, enabling a future "did this file go through our tool?" verification endpoint (Phase 3 roadmap). Hash is pure metadata — no PDF content stored.

## [Unreleased]

### Added — `POST /api/analyze-url` and `?prefill=` web UI parameter

New endpoint and web integration that allow a PDF to be audited by URL rather than file upload.

**API (`POST /api/analyze-url`):**

```bash
curl -X POST https://audit.icjia.app/api/analyze-url \
  -H "Authorization: Bearer fap_yourtoken" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://icjia.illinois.gov/documents/2024/annual-report.pdf"}'
```

Returns the same `AnalysisResult` JSON shape as `POST /api/analyze`.

**Web UI (`?prefill=<url>`):**

Visiting `https://audit.icjia.app/?prefill=https%3A%2F%2Ficjia.illinois.gov%2Fdocs%2Freport.pdf` auto-fetches and analyzes the file on page load, displaying the result in the existing single-file analysis UI. This makes the "Audit Link" column generated by [filecap-cli](https://github.com/ICJIA/filecap-cli) work end-to-end — click a row link and the audit runs immediately.

**Security:**

- URL allowlist: only ICJIA-owned domains accepted by default; extendable via `ANALYZE_URL_ALLOWED_HOSTS` env var.
- SSRF block: localhost, RFC1918 private ranges, link-local, `.local`/`.internal` are rejected even if allowlisted.
- 100 MB per-file cap; 30 s fetch timeout; magic-bytes PDF check.
- Auth required (same `authMiddleware` + `analyzeLimiter` as `/api/analyze`).

**Files changed:**
- `apps/api/src/routes/analyze-url.ts` — new route
- `apps/api/src/index.ts` — route mount
- `apps/api/src/__tests__/analyze-url.test.ts` — unit tests
- `apps/web/app/composables/usePrefill.ts` — new composable
- `apps/web/app/pages/index.vue` — wires `usePrefill`
- `apps/web/app/__tests__/usePrefill.test.ts` — unit tests

### Added — Personal access tokens for CLI/API authentication

New `access_tokens` table and three token management endpoints so headless clients (e.g. [@icjia/filecap](https://github.com/ICJIA/filecap-cli)) can authenticate without a browser session.

**Endpoints:**

- `POST /api/tokens` — create a named token (session auth only; returns the raw token once)
- `GET /api/tokens` — list the caller's tokens (metadata only; raw tokens never returned)
- `DELETE /api/tokens/:id` — revoke a token by ID (session auth only; row retained for audit trail)

**Token format:** `fap_<32-hex-chars>` (128-bit entropy). The server stores only the SHA-256 hash.

**Auth middleware change:** `authMiddleware` now checks for an `Authorization: Bearer fap_xxx` header before falling through to the existing cookie/JWT check. Sets `req.user.authMethod` to `'pat'` or `'session'` so downstream route handlers can distinguish.

**Security:**
- Raw token shown once at creation; never stored or retrievable.
- PAT-authenticated requests cannot mint or revoke tokens (prevents a leaked token from compounding damage).
- `last_used_at` updated on each authenticated request; `revoked_at` retained for paper trail.
- Per-user cap of 10 active tokens (configurable via `MAX_TOKENS_PER_USER`).

**Migration:** `CREATE TABLE IF NOT EXISTS access_tokens` and its indexes are added to the existing startup `db.exec(...)` block in `db/sqlite.ts` — no separate migration step required for new installs. Existing installs: the table will be created on next startup.

---

### Added — `POST /api/bulk-from-inventory` endpoint (closes #9)

New endpoint that accepts a [filecap](https://github.com/ICJIA/filecap-cli) NDJSON inventory, fetches each PDF server-side by its public URL, runs the existing `analyzePDF` scoring pipeline, persists every result via `shared_reports`, and returns a manifest with per-file scores, grades, and shareable report links.

**Request (JSON body):**

```json
{ "inventory": "<NDJSON content>", "filterCategory": "pdf" }
```

**Request (raw text — for `curl --data-binary`):**

```bash
curl -X POST \
  -H "Cookie: token=<your-jwt>" \
  -H "Content-Type: text/plain" \
  --data-binary @inventory.ndjson \
  https://audit.icjia.app/api/bulk-from-inventory
```

**Response:**

```json
{
  "summary": { "total": 10, "analyzed": 9, "failed": 1, "skipped": 3 },
  "results": [
    { "path": "2024/report.pdf", "publicUrl": "...", "overallScore": 78, "grade": "C", "reportId": "...", "reportUrl": "/api/reports/..." },
    { "path": "2024/scan.pdf",   "publicUrl": "...", "error": "not a valid PDF (header bytes: ...)" }
  ]
}
```

**Key behaviors:**

- Parses filecap NDJSON: recognizes header/footer records, reconstructs `publicUrl` from `publicUrlBase` when individual entries omit it, filters to `category === filterCategory`.
- 5 MB inventory cap; 15 MB per-PDF cap (matches `ANALYSIS.MAX_FILE_SIZE_MB`); 100 files per request maximum.
- Processing is intentionally serial to respect the existing 2-at-a-time semaphore in `pdfAnalyzer.ts`.
- Auth required. Uses existing `authMiddleware` (cookie JWT) and `reportsLimiter`.
- Adds `express.text({ limit: '5mb', type: 'text/plain' })` in `index.ts` for the raw text/plain intake mode.

</details>

<details>
<summary><strong>v1.17.0 → v1.0.0</strong> (2026-05-04 → 2026-03-07) — click to expand</summary>

## [1.17.0] - 2026-05-04

### Added — Action banner + Issues to fix punch list

Two new in-page blocks under the score hero on both the shareable-report page (`/report/:id`) and the post-upload page (`pages/index.vue`):

- A one-line **action banner** with severity-keyed copy (e.g., `2 critical issues must be fixed before publishing.`) that gives an at-a-glance verdict in plain English. Tinted red for Critical, yellow for Moderate-only, blue for Minor-only, green when the PDF passes outright.
- A severity-ordered **Issues to fix** punch list with anchor links that jump straight to the matching Detailed Findings card. Sort order is Critical → Moderate → Minor; Pass and N/A categories are excluded. Each row shows the category name, severity pill, a one-line plain-English summary derived from the category's first actionable finding, and a `↓ Fix steps` jump anchor.

Each Detailed Findings card root div now carries a stable anchor id (`cat-${cat.id}`) so the punch-list jump links — and any future linkable export — can target it.

### Changed — Detailed Findings card layout

The technical-detail lines that some categories emit (the `--- Section ---` headers and their indented data lines) are no longer interleaved with plain findings. They now group into a clearly-labeled **Technical signals** panel within each card:

- The panel only renders when the per-card `Basic` / `Advanced` toggle is on **Advanced**.
- It uses a subtle left rule, dim text, and a monospace font to visually separate the data signals from the human-readable findings above it.
- A small `N technical signals` count label sits next to the toggle so the user knows what's available before flipping. Cards with zero technical signals hide the toggle and label entirely.

The plain findings list, the guidance lines (`Fix:` / `Tip:` / `Note:`), and the Adobe Acrobat fix-steps panel are unchanged in both modes — they always render the same way regardless of Basic / Advanced.

### Refactored — utility extraction

- `isGuidanceFinding` and a new `firstActionableFinding` helper extracted into `apps/web/app/utils/findings.ts` for reuse by the Issues summary component. The two duplicate copies in `pages/report/[id].vue` and `pages/index.vue` are intentionally left in place; deduping is a separate engagement.
- New `partitionCardFindings` helper in the same util splits a category's findings array into `{ main, signals, signalCount, acrobat }` in one pass, so each Detailed Findings card no longer has to chain `splitAcrobatGuide` + `filteredFindings` + per-line conditionals during rendering.
- New `tallySeverity` utility in `apps/web/app/utils/severityTally.ts` aggregates category severity counts for the action-banner copy.

### Tests

15 new unit tests across the new utilities and components: `tallySeverity` (3 cases), `findings` helpers including `partitionCardFindings` (14 cases), and the `ReportActionBanner` and `IssuesSummary` components. Total web suite: 283 / 283 passing.

## [1.16.3] - 2026-05-04

### Fixed

- Shareable report links (`/report/:id`) returned a 500 server error in production whenever the link resolved to a real `shared_reports` row. SSR rendering threw `ReferenceError: gradeColors is not defined` from `apps/web/app/pages/report/[id].vue`'s `catColor()`. The function was rewritten in v1.12.x to look up `gradeColors[cat.grade]`, but the `gradeColors` map was only added to `pages/index.vue` — not to the shared-report page. Local development never tripped it because the local SQLite usually has no row matching the prod link, so the page rendered the `v-else-if="error"` ("Report Not Available") branch and never hit `catColor`. Vitest tests parse `.vue` source as text rather than SSR-rendering with valid data, so they passed too. Fix: declare the same five-entry `gradeColors` map (`A → #22c55e` … `F → #ef4444`) directly above `catColor()` in `pages/report/[id].vue`. Verified by seeding the prod payload into local SQLite and confirming `/report/:id` now returns 200 with the full rendered report.

## [1.16.2] - 2026-04-22

### Docs

README's "Adobe Acrobat parity panel" section brought up to date with the v1.16.1 UX changes: card renamed to "the third view," placement above Category Scores documented, interactive-tallies behaviour described (click to filter, hover for rule-name tooltip, keyboard-navigable, vacuous pass marker in the tooltip), direct link to Adobe's 32-rule documentation called out. No code changes — docs-only release so deployed instances match the README's narrative.

## [1.16.1] - 2026-04-22

### Changed — Adobe parity card: prominence and interactivity

Follow-up polish for v1.16.0, shipped same day after live review. The parity card was sitting below the Category Scores table and reading as a secondary panel — users weren't registering that Acrobat's view was a *third* lens alongside Strict and Practical. The tallies were also static summary numbers with no path to "which rules passed vs failed?"

- **Card moved above Category Scores** on both `pages/index.vue` and `pages/report/[id].vue`. Report now reads: grade circle → Strict/Practical dual row → Acrobat parity card → Category Scores. The three lenses land in a single scan.
- **Eyebrow reframed** from "Reconciliation view" to "Third view · alongside Strict & Practical" so the pattern is explicit. Card itself now uses an indigo accent border (`border-2 border-indigo-500/30`) that differentiates it from the neutral-chrome Category Scores card.
- **Tallies enlarged.** Numbers jumped from `text-lg` to `text-2xl sm:text-3xl font-bold` and pills grew in padding. The five tallies now carry the visual weight of the section.
- **Tallies are interactive.** Each pill is now a `<button>` with `aria-pressed` state. Clicking a pill filters the rule detail list to just that bucket (Passed / Failed / Manual / Skipped / Not computed) and auto-expands the detail section with a smooth scroll-into-view. Clicking the active pill again clears the filter; a "Show all 32" button in the filtered-state banner does the same. Pills with 0 rules are disabled.
- **Hover tooltips via native `title`.** Hovering a pill previews the rule names in that bucket without opening the detail view, with vacuous passes marked `(vacuous)`. Works cross-platform with no custom tooltip library.
- **Direct link to Adobe's 32-rule reference.** Header subtitle and the authority callout both link to `https://helpx.adobe.com/acrobat/using/create-verify-pdf-accessibility.html` so managers can verify Acrobat's ruleset against Adobe's own documentation with one click.
- **Internal reorder: tallies first, authority callout below.** The numbers land first (Acrobat-view at a glance), then the one-line vacuous-watch callout, then the "Adobe is not the canonical reference" amber box with WCAG / IITAA / PDF/UA / Matterhorn context. The authority callout still stays visible when rule detail is collapsed.
- **Accessibility.** Pills are keyboard-navigable via Tab, operate via Enter/Space, announce their count and pressed state to screen readers, and are visually ring-highlighted when active. The tally grid has `role="group"` with a descriptive `aria-label`.

## [1.16.0] - 2026-04-22

### Added — Adobe Acrobat parity panel

New **Adobe Acrobat parity** card on every report, mirroring Acrobat's 32-rule built-in Accessibility Checker alongside this tool's verdict. Purpose: close the expectation gap for managers and authors who anchor on "Acrobat says my PDF passes" as a compliance answer, and to surface that Acrobat is neither the Illinois compliance bar (WCAG 2.1 AA via IITAA §E205.4) nor the PDF/UA bar — it is a lightweight subset Adobe chose to automate.

- `apps/api/src/services/scoring/adobeParity.ts` — pure function mapping QPDF + pdfjs signals onto Acrobat's 32 rules, grouped by Acrobat's native categories (Document / Page Content / Forms / Alternate Text / Tables / Lists / Headings). Each rule returns status (passed / failed / manual / skipped / not_computed) plus a `vacuous: boolean` flag and a per-rule note explaining what this tool actually saw.
- Summary tallies (`passed`, `failed`, `manual`, `skipped`, `notComputed`, `vacuousPasses`, `total`) at the top of the card. **No aggregated "Adobe score" is exposed** — anchoring on that number would defeat the purpose. Parity is qualitative and rule-by-rule.
- `apps/web/app/components/AdobeParityCard.vue` — collapsible card with an always-visible authority callout. The callout names the references that do govern Illinois electronic-document accessibility (**WCAG 2.1 AA via IITAA §E205.4**) and positions PDF/UA (ISO 14289-1) as industry-standard but not required by Illinois law (IITAA §504.2.2 covers authoring-tool export capability only). Matterhorn Protocol is cited as the PDF Association's formal 136-condition PDF/UA test so readers understand Acrobat's 32 rules are well below either canonical standard.
- **Vacuous-pass annotations.** When Acrobat's rule clears its bar only because the relevant content type does not exist in the document (no tables → 4 table rules pass, no figures → all 5 alt-text rules pass, no headings → "Appropriate nesting" passes), the card tags the row `⚠ vacuous` and the per-rule note explains why. On documents with sparse structure, vacuous passes can dominate Acrobat's "Passed" count — on the ILHEAL control fixture Acrobat reports `28/32 passed` while ~20 of those 28 are vacuous.
- **`ScoringResult.adobeParity`** added to the API / JSON-export response. Shared reports gracefully degrade on older snapshots via `v-if="data.report.adobeParity"`.

### Tests

6 new scorer tests covering: always-32-rules shape in Acrobat's native 8/9/2/5/5/2/1 grouping, ILHEAL "Potemkin-tagged" case (StructTreeRoot present but empty → `tagged_pdf` and `tagged_content` as vacuous passes, `figures_alternate_text` note surfaces painted-but-untagged images), real-structure case on a well-tagged fixture (non-vacuous passes dominate, malformed lists produce `lbl_and_lbody` failure), invariant that `Summary` is always skipped and `Logical Reading Order` / `Color contrast` are always manual, and that no aggregated Adobe score leaks into the summary shape. 255 / 255 tests pass (6 new + 249 existing).

### References

Parity UI and README point to [Adobe's official Acrobat Accessibility Checker documentation](https://helpx.adobe.com/acrobat/using/create-verify-pdf-accessibility.html) for anyone who wants to verify the 32-rule set against Adobe's own reference.

## [1.15.1] - 2026-04-20

### Fixed

- Production `tsc --noEmit` build failure introduced by v1.15.0. The new scorer invariant tests constructed `heading` fixtures with numeric `level` (`level: 1`) and `list` fixtures with non-interface properties (`hasLI`, `hasLbl`, `hasLBody`). Vitest uses esbuild which is permissive about these type mismatches, so local `pnpm test` passed, but production builds through `tsc --noEmit` in `apps/api/package.json` caught them. Fixtures are now type-correct: `level` is `"1"` / `"2"` (the canonical string-form the parser emits) and lists use `hasLabels`, `hasBodies`, `nestingDepth` matching the `ListAnalysis` interface.

## [1.15.0] - 2026-04-20

### Added

- **Always-visible dual-score audit row** under the main grade circle in `ScoreCard`. Renders `Strict X/100` in emerald and `Practical Y/100` in amber side-by-side, regardless of which mode is selected via the toggle. Auditors no longer need to flip the mode switch to confirm both numbers. `data-testid="dual-score-audit-row"`, `role="group"`, and per-pill `aria-label` attributes for screen readers.
- **Export parity.** The Markdown / AI-analysis / plain-text exports now emit both scores: `Strict score (WCAG / IITAA §E205.4): X/100 (grade)` followed by `Practical score (WCAG + PDF/UA): Y/100 (grade)`. When the Strict floor lifts Practical, the export line also includes `(raw weighted-average: Z/100; floored to Strict)` so downstream consumers can reconstruct the pre-floor math.
- **`scoreProfiles.remediation.rawOverallScore`** and **`scoreProfiles.remediation.flooredToStrict`** on the API / JSON-export response. `rawOverallScore` is always the pre-floor weighted-average number; `flooredToStrict` is true when the floor lifted the displayed `overallScore`. Strict profile mirrors `rawOverallScore = overallScore` and `flooredToStrict = false`.

### Changed — `Strict ≤ Practical, always` invariant

The scorer now guarantees `Practical.overallScore ≥ Strict.overallScore` for every document. If the raw Practical weighted-average math produces a lower number (because Practical's different category weights moved scoring mass onto a category that happened to score low, or for any reason a future document might surface), Practical is lifted up to Strict. The per-category Practical scores are unchanged — only the overall aggregate is floored — so the raw category math remains inspectable.

This subsumes the v1.14.1 bonus-only PDF/UA rule (still in place as an internal first pass) and gives users a single simple invariant to remember: "Practical can only add points to Strict, never subtract."

### Changed — clearer framing of what each score covers

- **Strict** is now positioned as **the canonical score covering WCAG 2.1 AA + ADA Title II + Illinois IITAA §E205.4** — the three rules that actually govern non-web document accessibility in Illinois. This is the number to cite in legal-compliance contexts, agency sign-off, FOIA responses, and audits with groups (e.g. Illinois DoIT) that evaluate documents against IITAA without a PDF/UA overlay.
- **Practical** adds an **ISO 14289-1 (PDF/UA) layer** on top of Strict. The description in the homepage / mode-toggle / export copy now explicitly notes that PDF/UA is *not* a legal requirement for final PDFs under Illinois rules — IITAA §504.2.2 references PDF/UA only for authoring-tool export capability, not for the PDF artifact itself.

### Simplified — user-facing explanatory text

The "Why the two scores can differ" technical-details paragraph is rewritten around the single `Strict ≤ Practical` invariant. The previous three-paragraph version (higher / lower / bonus-only) is replaced by one paragraph describing Strict's coverage and one describing the relationship. The `PDF/UA is a bonus-only contribution` subsection in the README is replaced by a fuller `Strict is the canonical score and the floor for Practical` section.

### Tests

Three new scorer invariant tests: (a) `Practical.overallScore >= Strict.overallScore` for every document, (b) `rawOverallScore` and `flooredToStrict` are always present and correctly populated, (c) non-floor cases retain `flooredToStrict = false`. 500 tests pass in total (251 web + 249 api).

## [1.14.1] - 2026-04-20

### Changed — PDF/UA becomes a bonus-only contribution in Practical

The 9.5% `pdf_ua_compliance` category used to be aggregated into Practical's weighted average like any other category, which meant a weak PDF/UA score could drag the Practical aggregate below what a WCAG-only renormalization would produce. That was counterintuitive — a "practical readiness" profile shouldn't punish a document for missing PDF/UA markers that have no bearing on WCAG conformance.

**Now:** Practical computes its overall score two ways and keeps the higher number:

1. With `pdf_ua_compliance` included in the weighted average (historical behavior).
2. With `pdf_ua_compliance` excluded and the remaining weights renormalized (WCAG-only Practical).

When the document's PDF/UA signals are strong, path (1) wins and PDF/UA lifts the aggregate as before. When they're weak, path (2) wins and the PDF/UA category is silently dropped from the aggregate, surfacing the WCAG-only Practical score instead. The `pdf_ua_compliance` row still appears in the per-category breakdown with its own score, so the signal is visible to auditors — only the aggregation step is guarded.

### Control-fixture effect

| Fixture | Strict | Practical v1.14.0 | Practical v1.14.1 |
|---|---|---|---|
| FY_22 Annual Report (baseline) | 39 | 57 | 57 (unchanged — PDF/UA 75 lifts) |
| FY_22 Annual Report (remediated) | 67 | 83 | 83 (unchanged — PDF/UA 85 lifts) |
| WomenInPolicing 2021 (baseline) | 65 | 65 | 65 (unchanged — PDF/UA 65 neutral) |
| **WomenInPolicing 2021 (remediated)** | **81** | **80** | **81** (no longer drops below Strict) |

Strict is unaffected by this rule (its `pdf_ua_compliance` weight is 0; the category is surfaced as N/A with guidance text).

### Documentation

- **Homepage "Why the two scores can differ" section** expanded to explain (1) that weight differences alone can make Practical score below Strict even without PDF/UA in the mix (different weight-mass on the same categories), and (2) the bonus-only PDF/UA rule with a plain-language explanation.
- **README "Scoring Rubric" section** rewritten with a control-fixture table showing the before/after impact on both fixture pairs and clear language that Practical is "Strict with different weights, plus an extra PDF/UA category" — not "Strict + a bonus."
- Four new scorer tests lock in the invariants: (a) Practical overall ≥ WCAG-only Practical score for every document, (b) the `pdf_ua_compliance` row is still present with its own score, (c) a strong PDF/UA signal lifts Practical above WCAG-only, (d) Strict is not affected by the bonus-only rule.

497 tests pass (251 web + 246 api).

## [1.14.0] - 2026-04-20

### Added

- **Rigorous per-page reading-order check in Strict mode.** When the analyzer can extract a structure-tree MCID sequence (logical tag order from QPDF) and a content-stream MCID sequence (visual draw order from pdfjs-dist) for the same page, it computes a longest-common-subsequence ratio, weights across pages, and produces a 0–100 Strict score with bands at 100% / 95% / 80% / 50% / <50%. When the sequences don't overlap sufficiently (fewer than 2 shared MCIDs per page), Strict falls back to an honest N/A.
- **New `QpdfResult.structTreeMcidsByPage`** (`Record<number, number[]>`) built in `qpdfService.ts`: walks the StructTreeRoot, tracks enclosing `/Pg` references, resolves MCR dicts that may override the page, and skips OBJR (non-content) kids. Cycle-guarded and depth-limited.
- **New `PdfjsResult.contentStreamMcidsByPage`** (`Record<number, number[]>`) built in `pdfjsService.ts`: piggybacks on the existing operator-list loop, captures MCIDs from `OPS.beginMarkedContentProps`, and skips `/Artifact`-tagged runs (which don't participate in logical reading order). Handles pdfjs-dist's two tag shapes (plain string vs. `{name: string}`) and the two properties shapes (bare MCID number vs. dict).
- **New `computeReadingOrderFidelity()` and `longestCommonSubsequence()` helpers** in `scorer.ts`. LCS is O(m·n) with negligible cost at typical PDF MCID counts (tens to low hundreds per page).
- **Practical mode gains an informational finding** reporting the rigorous fidelity percentage; the Practical score itself still uses its proxy formula (unchanged).
- **Six new scorer tests** cover the rigorous path: perfect match, partial drift, reverse order (worst case), N/A fallback when MCIDs don't overlap, Practical still uses proxies, fidelity finding appears in Strict output.
- Control-fixture validation: baseline annual-report → Strict reading_order 70 (C); remediated → 70 (C). Strict overall 37 → 39 / 66 → 67 (tiny uptick from the reading_order category no longer being excluded via null).
- UI copy on `ModeCompareBox` and `NaCell` updated to describe what Strict now does instead of "abstains because not yet implemented."

### Changed

- **`MAX_FILE_SIZE_MB` lowered from 50 to 15.** Updated `audit.config.ts`, the `.env.example.local` / `.env.example.production` hints, `DropZone.vue` client-side check + drop-zone copy, error messages in `apps/api/src/index.ts` (now interpolated from config), `llms.txt` / `llms-full.txt`, README table + memory-exhaustion mitigation calc, and two `components.test.ts` assertions.

### Tagged

- `revert-point-pre-reading-order` — safe restore point pinned at v1.13.8. If the reading-order work needs to be undone: `git reset --hard revert-point-pre-reading-order && git push --force-with-lease origin main`.

## [1.13.8] - 2026-04-20

### Added

- **Compact Strict / Practical mode switch in the Category Scores header.** Lets users flip the active scoring mode in place without scrolling back to the top-of-page ScoreProfileBanner toggle. Segmented pair of `<button>` elements with `aria-pressed` state and `role="group"` / `aria-label="Switch scoring mode"` for screen-reader context. Active side uses emerald (Strict) or amber (Practical) tinting; inactive side is muted with a hover state.
- **Scroll-preservation** on the switch: `categoryScoresAnchor` ref captures the card's viewport top before the flip, and `window.scrollBy` cancels the delta after `nextTick` + one `requestAnimationFrame`. The card stays visually pinned while the table rows and descriptive header copy re-render at different heights. Same pattern used in `ModeCompareBox.flipMode` (v1.13.5).
- Mirrored on `pages/index.vue` and `pages/report/[id].vue`.
- 251 web tests still pass.

## [1.13.7] - 2026-04-20

### Changed

- **ModeCompareBox's divergence badge is now visually prominent.** Bumped text from 10px to 11px, raised weight to `font-semibold`, gave it a larger pill (`px-2.5 py-1`), and added a leading glyph (`=` for matching scores, `⚠` for divergent). The "same" state uses emerald tinting (previously muted gray that faded into the background); the "diverges" state stays amber.
- **Badge label** on non-branching categories updated from "Same in both modes" to "Same score in both modes" so the badge can't be read as "same scoring mode."
- **New inline explainer** rendered immediately below the pills when scores match: "Both pills show the same score because this category scores the same under both methodologies — only the profile weight differs, which affects the overall grade. Not a bug."

## [1.13.6] - 2026-04-20

### Added

- **Accessible N/A tooltips in the Category Scores table.** Each N/A cell now renders a small focusable "i" button that exposes an `aria-describedby` tooltip explaining *why* the analyzer abstained — e.g. "Strict does not include a PDF/UA category" or "Reading Order requires per-page marked-content vs. page-stream comparison, which this analyzer doesn't yet perform." Shows on mouse hover and keyboard focus-within; screen readers announce the reason via the `aria-label` on the button plus the `role="tooltip"` element.
- **New `<NaCell>` component** (`apps/web/app/components/NaCell.vue`) drives the tooltip. Backed by a new `naReason(catId, mode)` helper in `modeDivergence.ts` with distinct copy for `pdf_ua_compliance`, `reading_order`, `color_contrast`, `bookmarks`, and the image/table/link/form "none detected" cases.
- **Footnote below the Category Scores table** spelling out that N/A is an analyzer abstention, not a WCAG/ADA/IITAA exemption, with a visual hint to hover/focus the "i" button for the specific reason per row.
- **`na-cell.test.ts`** (3 tests) locks in the a11y contract — `aria-describedby`, `aria-label`, `role="tooltip"`, and per-category reason strings. 247 web tests pass.

### Changed

- Score cells where `cat.score === null` now render the `<NaCell>` instead of an empty string (previously blank under Strict for PDF/UA and Reading Order).
- Grade / Severity em-dash placeholders for N/A rows are now `aria-hidden="true"` so the tooltip becomes the single accessible source of truth.

## [1.13.5] - 2026-04-20

### Changed

- **Clicking a Strict/Practical pill no longer causes the viewport to jump.** The ScoreProfileBanner's rationale paragraph and several mode-dependent badges re-render at different heights when the active mode flips; that shifted the clicked card up or down relative to the viewport. `ModeCompareBox.vue` now captures its own `getBoundingClientRect().top` before emitting the mode change and, after Vue has flushed the DOM and one animation frame has elapsed, calls `window.scrollBy` to cancel out any delta. The clicked card stays visually static across the flip.
- No-op when the click is for the already-active mode, and no-op in SSR contexts where `window` is undefined.

## [1.13.4] - 2026-04-20

### Changed

- **Divergent categories (PDF/UA, heading_structure, table_markup, reading_order) now stay anchored in Detailed Findings** regardless of which mode is active. Previously, flipping to Strict via the PDF/UA mode-compare pill moved the card out of Detailed Findings into "Not Included in Scoring," which shifted the viewport — the next card underneath (often Text Extractability at 100/100 in both modes) scrolled into view and looked like the pill scores had changed. They hadn't; a different card had taken the position.
- `scoredCategories` filter now keeps any category that is scored in at least one profile (via `hasCrossModeSignal`); `naCategories` only catches categories that are N/A in both profiles (currently just `color_contrast`). The Detailed Findings card header gracefully displays `N/A` when the active mode is null for that category.
- Applied to both `index.vue` and `report/[id].vue`.

## [1.13.3] - 2026-04-20

### Changed

- **ModeCompareBox now renders inside "Not Included in Scoring" cards too** when the two profiles diverge for that category (e.g. PDF/UA Compliance Signals: Strict = N/A, Practical = scored). Previously clicking the Strict pill on a PDF/UA Practical card flipped mode to Strict, which moved the card out of Detailed Findings into the N/A section — and the mode-compare pills disappeared because the N/A section didn't render ModeCompareBox. Now the pills travel with the card so Strict = N/A and Practical = its score stay visible across the toggle.
- **New `hasCrossModeSignal(catId)` helper** on both `index.vue` and `report/[id].vue` gates the N/A-card ModeCompareBox so categories that are N/A in both modes (e.g. `color_contrast` without rendered-contrast analysis) don't get a useless "N/A vs N/A" box.
- **New `mode-compare-stable.test.ts`** locks in the invariant that ModeCompareBox's two pill scores stay put when `selectedMode` flips — 244 web tests now pass.

## [1.13.2] - 2026-04-20

### Changed

- **Practical mode's rationale block is now a single paragraph** instead of two. Dropped the redundant "NOTE:" amber banner — its content ("both evaluate the same document under WCAG … pick whichever view") duplicated the top-level `mode-recommendation-summary` directly above it.
- **The remaining Practical paragraph is tightened to match Strict's word count** (~36 vs. ~35 words): "Practical adds a PDF/UA Compliance Signals category (MarkInfo, tab order, list/table legality, PDF/UA identifiers) plus partial-credit floors on heading and table structure. Useful for tracking PDF/UA tools and authoring exports referenced in IITAA §504.2.2 PDF Export."
- **Keeps the §504.2.2 PDF Export link** and the indicator that Practical is useful for tracking PDF/UA tools per IITAA guidelines.
- `data-testid="practical-disclaimer"` now points at the single remaining Practical paragraph (the element previously carrying `strict-findings-note`).
- Test assertions updated; all 243 web tests pass.

## [1.13.1] - 2026-04-20

### Changed

- **Mode-compare boxes inside Detailed Findings are now clickable.** The per-category Strict / Practical score pills in `ModeCompareBox.vue` are rendered as `<button>` elements with `aria-pressed` state. Clicking either pill emits `update:selectedMode`, which the index and report pages bind to `selectedScoreMode` so the global mode flips from any category card.
- **The active profile's rationale paragraph moves to the top** of the "Why Strict matters / Why Practical matters" stack and gets an `· active view` tail indicator. Switching modes reorders the paragraphs in place so the relevant rationale is read first.
- **All 243 web tests still pass.**

## [1.13.0] - 2026-04-20

### Changed — profile messaging rewrite (no scoring-logic changes)

This release rewrites how the two scoring profiles are described throughout the app, exports, docs, and LLM files. Scoring weights, partial-credit floors, and scoring branches are unchanged. Stored reports continue to render identically. Internal profile keys (`strict`, `remediation`) are unchanged.

Motivation: ICJIA has not yet formally adopted a rubric, so framing Strict as "ICJIA's rubric" was premature. The previous messaging also unnecessarily positioned Practical as a "developer extension" with less standing than Strict. The new framing describes both profiles neutrally as two scoring methodologies that evaluate the same document using WCAG guidelines — differing only in category weights and whether PDF/UA signals are included.

- **Removed "ICJIA's rubric" and "developer extension / developer-added" language** from all user-facing copy: `apps/web/app/pages/index.vue`, `ScoreProfileBanner.vue`, `ScoreCard.vue`, `scoringProfiles.ts`, `modeDivergence.ts`, `useReportExport.ts`, `audit.config.ts`, `public/llms.txt`, `public/llms-full.txt`, `README.md`, `docs/archive/00-master-design.md`, `docs/archive/10-scoring-reconciliation.md`.
- **Profile labels** changed:
  - Strict: `Strict semantic score (ICJIA rubric)` → `Strict semantic score (WCAG + IITAA §E205.4)`
  - Practical: `Practical readiness score (developer extension)` → `Practical readiness score (WCAG + PDF/UA)`
- **Origin tags** changed (this is a machine-visible JSON-export change — downstream consumers filtering on origin need to update):
  - Strict: `icjia.iitaa.wcag21` → `wcag.iitaa.strict`
  - Practical: `developer-extension.pdfua` → `wcag.pdfua.practical`
- **Origin labels** changed:
  - Strict: `ICJIA / IITAA-aligned` → `WCAG + IITAA §E205.4`
  - Practical: `Developer extension — adds PDF/UA` → `WCAG + PDF/UA signals`
- **New explanatory section on the homepage** ("Why the two scores can differ") explicitly addresses when Practical scores higher than Strict (remediation scaffolding such as 70-point floors, PDF/UA signals that Strict doesn't count) and when Practical scores lower (solid WCAG semantics combined with missing PDF/UA markers like `MarkInfo /Marked true`, PDF/UA identifier, complete tab order — the 9.5% PDF/UA Compliance Signals category drags down Practical while Strict ignores it).
- **Color Contrast row in the ScoreProfileBanner weights table** now correctly displays `4.5%` for Practical (the config has always included it; the display row was stale at `N/A`).
- **Test assertions updated** to match the new copy across `components.test.ts`, `scoring-display.test.ts`, and `responsive.test.ts`. All 243 web tests pass.
- **Profile weights verified** to sum to 100% in both profiles (Strict: 20 + 15×3 + 10×2 + 5×3 = 100%; Practical: 17.5 + 13×3 + 9.5 + 8.5×2 + 4.5×2 + 4×2 = 100%).

### Breaking

- JSON-export consumers filtering on `profile.origin` must update from `icjia.iitaa.wcag21` → `wcag.iitaa.strict` and from `developer-extension.pdfua` → `wcag.pdfua.practical`. Stored reports generated before this release retain the old tags.

## [1.12.10] - 2026-04-19

### Changed

- **`docs/archive/00-master-design.md` updated to match v1.12.9 attribution** (doc version bumped from 1.7 → 1.8). Project Overview now states explicitly that the app computes two attributed profiles (Strict = ICJIA's rubric, Practical = developer-introduced extension) and that only Strict speaks for ICJIA. A new **Scoring Profiles & Attribution** table at the top of §5 Scoring Model pins the origin tags (`icjia.iitaa.wcag21` / `developer-extension.pdfua`), authority, weight scope, and role of each profile. Added "Attribution-first scoring" to the Core Principles list so the architectural invariant is surfaced at the top of the design doc.

## [1.12.9] - 2026-04-19

### Changed — attribution overhaul (no scoring-logic changes)

This release is entirely about **honestly attributing** the two scoring profiles. No weights, partial-credit floors, or scoring branches were altered. Stored reports continue to render identically. Internal profile keys (`strict`, `remediation`) are unchanged — only labels, disclaimers, and docs.

The correction is: **Strict is ICJIA's rubric** (anchored to WCAG 2.1 AA and Illinois IITAA §E205.4). **Practical is a developer-introduced extension** that layers PDF/UA-oriented checks on top of ICJIA's Strict rubric — it is NOT ICJIA's rubric and NOT required by Illinois accessibility law. IITAA §504.2.2 references PDF/UA only for authoring-tool export capability; §E205.4 governs final-document accessibility through WCAG 2.1.

### Added

- **Origin tags on both profiles** in `audit.config.ts` — `strict.origin = "icjia.iitaa.wcag21"` and `remediation.origin = "developer-extension.pdfua"` — carried through the JSON export so downstream consumers can filter on rubric authority.
- **Yellow `practical-disclaimer` banner** inside the Score Profile card that appears only when Practical is selected. It explicitly states Practical is a developer extension, not ICJIA's rubric, and not required by Illinois accessibility law, with references to IITAA §504.2.2 vs §E205.4.
- **Header labels in the Strict/Practical weights table** now read "Strict weight · ICJIA rubric" and "Practical weight · developer extension" so the weight columns are self-attributing.
- **Comment header** in `audit.config.ts` above `SCORING_PROFILES` spelling out the attribution and the fact that Practical's weights and partial-credit floors are judgment calls, not published standards.

### Changed

- **All public-facing Practical copy** (MODE_PROFILE_LABELS, MODE_PROFILE_DESCRIPTIONS, MODE_RECOMMENDATION_TITLES, MODE_RECOMMENDATION_SUMMARIES, STRICT_MODE_RATIONALE_TEXT, PRACTICAL_FINDINGS_NOTE_*, CATEGORY_TABLE_* in `apps/web/app/utils/scoringProfiles.ts`) rewritten to frame Strict as ICJIA's rubric and Practical as a developer extension. Practical is no longer described as a "valid accessibility lens" — it is described as a progress / vendor-reconciliation lens that adds PDF/UA signals.
- **Mode-divergence copy** in `apps/web/app/utils/modeDivergence.ts` — every "Why Practical matters" line was rewritten to (a) identify the relevant partial-credit or weight as a developer judgment call, and (b) explicitly note that the Practical score is not an Illinois accessibility-law signal. Applies to `heading_structure`, `table_markup`, `reading_order`, and `pdf_ua_compliance` card explainers.
- **Methodology summary card** under the score hero now frames Strict as ICJIA's rubric and Practical as the developer-added extension.
- **Technical Details "Scoring modes and legal interpretation" panel** and the PDF/UA Compliance Signals per-category card rewritten with the corrected attribution.
- **AI-analysis payload** (`useReportExport.ts` → `buildAiAnalysis`) now emits a parenthetical disclaimer next to the Practical readiness score line so anything pasted into ChatGPT/Claude carries the attribution correction.
- **Export profile labels and descriptions** (`useReportExport.ts` → `profileLabel`, `profileDescription`) updated to qualify each profile with its origin. Exports to Word, HTML, Markdown, and JSON now display "Strict semantic score (ICJIA rubric)" and "Practical readiness score (developer extension)".
- **README "Two scoring modes, one document" section** renamed to "Two profiles, one document — and only one of them is ICJIA's rubric" and rewritten with a prominent attribution block, a "Caveats about Practical" checklist, and explicit guidance that Strict is the score to cite in Illinois accessibility-law contexts.
- **`docs/archive/10-scoring-reconciliation.md`** rewritten with a new "Attribution" section at the top, rewritten profile descriptions, rewritten Matterhorn / PDF-UA note, a specific worked example (the ICJIA annual-report fixture), and stricter "Recommended usage" guidance (do not cite Practical for Illinois publication decisions).
- **`llms.txt` and `llms-full.txt`** updated so that LLMs consuming these files describe Strict as ICJIA's rubric and Practical as a developer extension — preventing downstream tools from citing Practical as an Illinois accessibility-law signal.

### Fixed

- **Two test assertions in `components.test.ts`** that pinned the old recommendation-title phrases ("Use Strict as the primary mode" / "not the primary legal/compliance score") updated to match the new attribution-first copy; added two new assertions that verify the `practical-disclaimer` banner renders and contains the key disavowals ("not ICJIA's rubric", "not required by Illinois accessibility law").

### What does NOT change

- No scoring weights moved.
- No partial-credit floor numbers moved.
- No scoring branch behavior changes.
- Internal profile keys (`strict`, `remediation`) unchanged.
- Stored reports render identically; no data migration required.

## [1.12.8] - 2026-04-19

### Added

- **Per-card "How each mode scores this category" box** in every Detailed Findings card on both the main page and the shared report. The box shows the Strict score and the Practical score side by side (highlighting the active mode), labels whether the category actually diverges between modes, and includes three short rationale lines: *Why the scores differ*, *Why Strict matters*, and *Why Practical matters*. Four categories branch on the scoring mode and get category-specific copy: `heading_structure` (Practical credits rich tagged body structure + bookmarks + role-mapped heading-like tags), `table_markup` (Practical credits well-formed row structure and consistent columns even without `<TH>` header cells), `reading_order` (Practical scores proxies when Strict defers to N/A), and `pdf_ua_compliance` (Practical-only category, framed against IITAA §504.2.2 vs §E205.4). All other categories show a "Same in both modes" label with a note that only the weight differs.
- **New `apps/web/app/utils/modeDivergence.ts`** containing a `DIVERGENCE_COPY` lookup, `getDivergenceCopy()` helper, and `canCategoryDiverge()` predicate so the rationale copy is a single source of truth reused by the box and by tests.
- **New `apps/web/app/components/ModeCompareBox.vue`** — the presentational component that renders the side-by-side score pills and the rationale text.
- **Three new tests** in `scoring-display.test.ts` (one markup check across both pages, two unit tests over `modeDivergence.ts`). Suite total: 243 web tests (up from 240).

## [1.12.7] - 2026-04-19

### Changed

- **Merged the Recommendation card and the Score Profile card into a single consolidated card** in `ScoreProfileBanner.vue`. Instead of two stacked panels with overlapping responsibilities, the report now has one visual card that contains the Illinois agency recommendation, the mode-aware title/summary, two clickable Strict/Practical cards (which act as the mode toggle), the mode-specific rationale block (emerald for Strict, amber for Practical with the §504.2.2 IITAA link), the alternate-profile score, and the collapsible category weights table. No loss of functionality: every previous data-testid is preserved (`mode-recommendation-card`, `mode-recommendation-current`, `mode-recommendation-title`, `mode-recommendation-summary`, `score-mode-strict`, `score-mode-remediation`, `strict-mode-rationale`, `strict-findings-note`, `alternate-score-summary`, `iitaa-pdfua-link`, `profile-weights-details`, `profile-weights-table`), so existing mode-switching and assertions continue to work. The removed pieces were purely duplicated: the separate "Score profile" header, the redundant `MODE_PROFILE_DESCRIPTIONS` paragraph (the clickable cards already carry equivalent copy), and the secondary pill-button toggle group (the cards themselves are now the toggle).

## [1.12.6] - 2026-04-19

### Added

- **Profile badge on every Detailed Findings card** (main page and shared report). Each card header now shows a `Strict` or `Practical` pill driven by `MODE_BUTTON_LABELS[selectedScoreMode]` — emerald tint in Strict, amber tint in Practical — so readers can see at a glance which scoring lens produced the per-category score shown on that card.
- **Dedicated `PDF/UA signals` pill on the `pdf_ua_compliance` card in Practical mode**. The extra pill appears only when `cat.id === 'pdf_ua_compliance'` and Practical is selected, using a slightly stronger amber tint to distinguish PDF/UA-oriented signals from the other scored categories.
- **Two new tests in `scoring-display.test.ts`** verifying the badge markup and conditional rendering in both `pages/index.vue` and `pages/report/[id].vue`. Suite total: 240 web tests (up from 238).

### Notes

- In Strict mode the `pdf_ua_compliance` card falls into N/A (its score is `null` by design); the PDF/UA pill is therefore intentionally not shown in Strict mode. The Practical card surfaces the full scored findings and the new pill.

## [1.12.5] - 2026-04-19

### Changed

- **Strict and Practical description cards in the Score Profile banner are now clickable** — they act as the primary mode selector in addition to the toggle buttons below. Inactive cards show a hover background and pointer cursor; the active card is tinted (emerald for Strict, amber for Practical) with an `Active` pill inside the heading. Cards are real `<button>` elements with `aria-pressed`, focus-visible rings, and native keyboard support (Enter/Space).

## [1.12.4] - 2026-04-19

### Added

- **PDF/UA Compliance Signals card now renders correctly in Practical mode** — `ScoreProfileResult` now carries a full per-profile `categories: CategoryResult[]` array (not just scores), and `categoriesForScoringMode` prefers the mode-specific array when it's supplied. The `pdf_ua_compliance` card now shows real Practical findings (tagged PDF detected, MarkInfo state, PDF/UA identifier, tab order, list/table legality) when Practical is selected, and the Strict-mode guidance text when Strict is selected.
- **Eleven-row weights comparison table in the Technical Details expandable**, showing Strict vs Practical weights side-by-side for every category, including the Practical-only PDF/UA Compliance Signals row (9.5%) and the reserved Color Contrast row.
- **Dedicated PDF/UA Compliance Signals per-category card in Technical Details** documenting what it measures, the scoring formula (+tags, +MarkInfo, +PDF/UA id, +tab order, +list legality, +table legality), and why it is Practical-only with IITAA §504.2.2 / §E205.4 context.
- **Collapsible `View category weights for both modes` table inside the Score Profile banner** so the full Strict/Practical weight breakdown is reachable from the hero without scrolling to Technical Details.
- **Extensive README "Two scoring modes, one document" section** that explains why two modes is a good thing rather than an annoyance — five concrete reasons, plus a rewritten Categories & Weights table with both modes side-by-side.
- **llms.txt and llms-full.txt updated** to surface both profiles, the new PDF/UA Compliance Signals category, and the full Strict/Practical weight split so LLMs and automated tools can cite either score correctly.
- New scoring-profile test covering the full per-profile `categories` override path (total suite: 474 tests, up from 473).

### Changed

- **Methodology summary card** under the score hero now states explicitly that Strict weighs nine core categories and Practical adds a dedicated PDF/UA Compliance Signals category (eleven scored categories total in Practical).
- **Technical Details "How Scores Are Calculated"** now reads "up to eleven" categories instead of "nine" and leads with the Strict vs Practical weights table before the per-category scoring logic cards.
- **Split `appendSupplementaryFindings` and `generateSummary` out of `scorer.ts`** into dedicated modules under `apps/api/src/services/scoring/`. `scorer.ts` is now ~390 lines shorter without changing any observable behavior.

### Fixed

- Stale "nine categories" wording in the public methodology summary and in llms.txt / llms-full.txt.

## [1.12.3] - 2026-04-19

### Added

- **Dual scoring profiles in the UI and exports** — reports now surface both a **Strict semantic score** and a **Practical readiness score**. Category tables follow the selected profile where alternate category scores are available, and exports/AI analysis include the practical-readiness label when present.
- **Prominent legal recommendation card** — the ScoreCard hero now shows a front-and-center Illinois agency guidance card explaining that **Strict** is the better primary mode for publication and ADA/WCAG/ITTAA-oriented legal accessibility review, while **Practical** is a secondary progress view.
- **Expanded methodology/legal guidance** — the Technical Details section now explains why accessibility is not always a simple binary, what each mode means, and how weight renormalization helps scoring without replacing strict semantic findings.
- **Scoring-profile utilities and tests** — added shared profile-selection helpers and dedicated tests covering category-profile switching, UI copy, and export output.
- **Dedicated Practical `pdf_ua_compliance` category** — the broader remediation-oriented profile now scores PDF/UA-oriented signals such as tagging/`StructTreeRoot`, `MarkInfo`, tab order, PDF/UA metadata, and list/table legality checks.

### Changed

- **Renamed the softer profile in user-facing copy** from "Remediation" / "Remediation-oriented" to **"Practical" / "Practical readiness"** to avoid implying that a file is already fully remediated.
- **Strict is now explicitly framed as the primary legal/compliance signal** throughout the app, shared report, and exports because it prioritizes programmatically determinable headings, table semantics, and logical structure.
- **Recommendation copy is mode-aware** — when Practical is selected, the UI now explains that the score may be higher because it rewards usable improvements even while semantic accessibility gaps remain.
- **PDF/UA guidance now cites IITAA 2.1 more precisely** — the docs and UI now explain that Illinois expressly references PDF/UA in IITAA 2.1 `504.2.2 PDF Export` for authoring-tool export capability, while `E205.4` frames non-web document accessibility through WCAG 2.1.
- **Matterhorn terminology is now explained more plainly** — README guidance now clarifies that Matterhorn is a technical PDF/UA testing protocol/checklist used by some tools, not a separate legal standard.
- **Strict vs Practical responsibilities are now more explicit** — Strict does not use PDF/UA conformance signals as the primary document-level publication/compliance score driver, while Practical does include them, to avoid overstating noncompliance or skewing remediation priorities by treating a helpful technical standard as though it were the governing rule for every final PDF.
- **Same-document lens guidance is now explicit** — the UI and docs now clarify that Strict and Practical are two valid accessibility lenses applied to the same document, not different document states; Strict is the semantics-first/publication lens, while Practical is the remediation/progress lens.
- **Extracted the Score-Profile recommendation banner into a dedicated component** (`apps/web/app/components/ScoreProfileBanner.vue`) so `ScoreCard.vue` is ~180 lines shorter and purely owns grade/verdict/summary presentation.
- **Consolidated duplicated Strict/Practical copy into shared constants** in `apps/web/app/utils/scoringProfiles.ts` (`MODE_RECOMMENDATION_TITLES`, `MODE_RECOMMENDATION_SUMMARIES`, `STRICT_MODE_RATIONALE_TEXT`, `PRACTICAL_FINDINGS_NOTE_*`, `CATEGORY_TABLE_*`). The category-table subtitle in `index.vue` now reads from the same constants instead of inlining near-duplicate paragraphs.
- **Centralized the IITAA link and mode-label lookups** (`IITAA_PDFUA_URL`, `MODE_BUTTON_LABELS`, `MODE_PROFILE_LABELS`, `MODE_PROFILE_DESCRIPTIONS`) so button labels, profile descriptions, and external links cannot drift across components.

### Fixed

- **API TypeScript build in `qpdfService`** — added a null-safety guard before recording language-span tags so `pnpm --filter api build` no longer fails when `mapToStandardTag(...)` returns `null`.
- **Duplicate `## [1.12.2]` CHANGELOG heading** — the 2026-04-19 release block is now correctly labelled `1.12.3`. Root, web, and API `package.json` versions are bumped in sync and tagged `v1.12.3`.

### Removed

- **Binary accessibility verdict banner** — removed the "This file is accessible" / "This file is not accessible" banner because the absolute phrasing overstated certainty in cases where practical improvement and stricter semantic accessibility diverge.

## [1.12.2] - 2026-04-17

### Changed

- **AI analysis prompt now instructs the LLM to verify the PDF is attached** — the prompt references the filename directly and tells the assistant to ask the user to upload the PDF if it wasn't attached to the conversation. Makes remediation guidance much more accurate by prompting the model to inspect the actual tag tree, reading order, alt text, and form fields rather than reasoning only from the audit summary.

## [1.12.1] - 2026-04-17

### Changed

- **AI analysis panel only renders when remediation is needed** — the "For Use with AI Assistants" card is hidden entirely on clean reports (no Critical or Moderate severity categories). Passing documents now go straight from Export & Share to the "Analyze More Files" button without AI copy clutter.
- **AI analysis output lists only failing items** — `buildAiAnalysis` no longer emits the "What's working" or "Not applicable" sections. When called on a clean document the function short-circuits to a compact "No remediation is needed" message. This keeps LLM context focused on what actually needs fixing.
- **Preview textarea is always visible and full-width** — removed the `<details>` collapsible wrapper and the narrow flex column that was clipping lines. The textarea now spans the full card width, uses `resize-y` so users can drag to expand, wraps long lines (no horizontal scrollbar), and is labeled "AI Analysis Preview".
- **Copy button moved beneath the preview** and centered; full-width on mobile.
- **Removed the "if I can only fix three things" remediation question** — the AI analysis now asks the LLM to help fix every failing category, not to triage.

## [1.12.0] - 2026-04-17

### Added

- **Prominent accessibility verdict banner** — ScoreCard now displays a large green "This file is accessible" or red "This file is not accessible" banner above the grade circle, with thumbs-up/thumbs-down icons, WCAG-AA-compliant contrast (`#15803d` / `#b91c1c` on white), and `role="status"` + `aria-live="polite"` for assistive technology. Grades A and B are considered accessible; C/D/F are not.
- **Verdict explanation sentence** — a new sentence under the grade label quantifies the remaining Critical and Moderate issues (e.g. "Resolving 2 critical issues and 1 moderate issue in the detailed findings below will move this document toward WCAG 2.1 AA and ADA Title II compliance"), with four wording variants covering accessible-with/without-remaining-issues and failing-with/without-counts.
- **AI-ready analysis panel** (`apps/web/app/pages/index.vue`) — new card after Export & Share with a "Copy Analysis for AI" button and a collapsible preview textarea. Clipboard payload includes verdict, grade, executive summary, passing categories, failing categories with findings and WCAG 2.1 references, N/A categories, and five remediation questions for an LLM to answer. Designed for pasting into ChatGPT, Claude, or any LLM to get plain-language explanations and step-by-step remediation guidance.
- **`buildAiAnalysis(result)` exported helper** (`apps/web/app/composables/useReportExport.ts`) — pure function that produces the AI-ready Markdown. Composable also exposes `copyAiAnalysis`, `aiCopied`, and `buildAiAnalysisText` for UI wiring.
- **Test coverage** — 15 new tests (5 verdict-explanation cases in `scoring-display.test.ts`, 10 cases in the new `ai-analysis.test.ts`). Suite is now 222 tests, all passing.

### Changed

- `ScoreCard.vue` `result` prop accepts an optional `categories` array; the verdict explanation is only rendered when categories are provided.
- `vitest.config.ts` registers `~` and `@` aliases so tests can import from `~/utils/*` the same way runtime code does.

## [1.11.0] - 2026-04-13

### Added

- **WCAG 2.1 References card in every scored category** — each basic/advanced card on the audit results page and shared report page now includes a dedicated "WCAG 2.1 References" sub-card listing the exact success criteria the score is tied to (id, name, and Level A/AA badge), with each row linking to the official W3C Understanding document. Makes the rubric externally anchored and auditable so reviewers can verify the grade against the source standard.
- **Shared WCAG utility** (`apps/web/app/utils/wcag.ts`) — single source of truth mapping each scoring category to structured `WcagCriterion` objects (`id`, `name`, `level`, W3C Understanding URL). Replaces the previous duplicate map that lived only inside the export composable.
- **JSON export enrichment** — exported reports now include `wcag.successCriteriaDetailed` (structured objects with URLs) alongside the existing `successCriteria` string array. Additive change; no breaking change to existing consumers.

### Changed

- `useReportExport.ts` now imports the WCAG map from the shared util instead of defining its own copy, keeping web UI citations and exported reports in lockstep.

## [1.10.1] - 2026-04-12

### Added

- **Responsive layout test suite** (`responsive.test.ts`) — 48 tests covering mobile navigation, responsive padding, ScoreCard/CategoryRow responsive classes, table overflow handling, CSS transitions, and scoring modal breakpoints

### Fixed

- Updated ScoreCard selectors in `scoring-display.test.ts` to match new responsive class names (`text-5xl`/`w-28` instead of `text-7xl`/`w-40`)

## [1.10.0] - 2026-04-12

### Added

- **Fully responsive layout** — mobile-first redesign across all pages and components
  - Hamburger menu with animated slide-down navigation drawer on screens below `md` breakpoint
  - CategoryRow stacks label and score bar vertically on mobile for readability
  - Grade circles scale down on small screens (`w-28`/`w-24` mobile, `w-40`/`w-32` desktop)
  - All data tables (`Category Scores`, `My History`, `Admin Logs`, `Scoring Rubric`, `QPDF`, `PDF.js`) scroll horizontally on narrow viewports with `min-width` constraints
  - Metadata rows stack vertically on mobile (`flex-col sm:flex-row`)
  - Grade scale grid adapts from 3 columns on mobile to 5 on desktop
  - Responsive padding throughout: `px-3 sm:px-6`, `p-3 sm:p-5`, `py-4 sm:py-8`
  - Heading sizes adapt: `text-xl sm:text-2xl`, `text-base sm:text-lg`
  - Info card text scales: `text-2xl sm:text-3xl`

## [1.9.1] - 2026-04-11

### Changed

- **Increased font sizes globally** — overrode Tailwind's default text size scale via `@theme` in `main.css` for improved readability across the entire UI (xs: 12→17px, sm: 14→19px, base: 16→21px, lg: 18→23px)
- Technical Details section uses `text-sm` container for balanced density in long-form content

## [1.9.0] - 2026-03-22

### Added

- **Publication batch audit CLI** (`pnpm a11y-audit`) — new `publist` subcommand that fetches all ICJIA publications via GraphQL, audits every PDF, and generates reports with grades, category scores, and remediation guidance
  - **SQLite cache** — results cached in `~/.a11y-audit/cache.db` so re-runs only audit new publications; `--force` and `--clear` flags for full re-scans
  - **CSV report** — grade distribution summary, temporal comparison (recent vs. legacy), per-file scores across all 10 categories
  - **HTML report** — interactive standalone page with:
    - Grade distribution bar chart and stacked visualization
    - Assessment summary with remediation recommendations
    - Sortable columns (instant client-side sort on all columns including grade, score, date, and category scores)
    - Pagination (150 rows per page) for fast rendering of 1,000+ publications
    - Expandable detail rows with per-category grade/score/severity cards, publication summary, tags, type, and critical findings
    - Horizontally scrollable title and critical issues columns
    - Embedded CSV download button (no server round-trip)
  - **Concurrent analysis** — configurable concurrency (1–10, default 3) with progress bar
  - **Publication metadata** — fetches summary, tags, and publication type from ICJIA API; backfills existing cached rows automatically
- **Manager report route** (`/publist`) — HTML report auto-deployed to `apps/web/public/publist.html` on each audit run, served via Nitro server route at `/publist` (no `.html` needed)
  - Blocked from search engines via `robots.txt` and `X-Robots-Tag: noindex, nofollow` header
  - Returns 404 with guidance if report hasn't been generated yet
- **Modular CLI architecture** — refactored CLI from 280-line monolith to subcommand router with extracted modules:
  - `commands/audit.ts` — original single-file audit
  - `commands/publist.ts` — batch publication audit orchestrator
  - `lib/graphql.ts` — GraphQL publication fetcher with pagination
  - `lib/cache.ts` — SQLite cache layer with migration support
  - `lib/csv.ts` — CSV generator with grade distribution and temporal comparison
  - `lib/html.ts` — client-side rendered HTML report generator
  - `lib/progress.ts` — terminal progress bar
  - `lib/colors.ts` — shared ANSI color utilities

### Changed

- CLI entry point (`src/index.ts`) reduced to 19-line subcommand router
- `better-sqlite3` added as CLI dependency; externalized in tsup build config

## [1.8.0] - 2026-03-12

### Added

- **Font embedding scoring** — non-embedded fonts now cap Text Extractability at 85 (Minor severity, never Pass), with per-font listing and Acrobat fix guidance
- **Multiple H1 detection** — documents with more than one H1 heading score 75 (Minor) for Heading Structure; combined with hierarchy gaps, score drops to 55
- **Acrobat remediation panel** — Adobe Acrobat fix instructions are now rendered in a distinct amber-bordered panel with numbered steps, separated from findings
- **Inline guidance styling** — "How to fix:", "Fix:", and "Tip:" lines now render with amber left border and background tint for visual distinction

### Changed

- Font embedding moved from informational supplementary finding to scored component of Text Extractability
- Acrobat remediation guide now always visible in Basic view (no Advanced toggle needed)

## [1.7.1] - 2026-03-12

### Added

- **Adobe Acrobat remediation guide** — every category that scores below "Pass" now includes a `--- Adobe Acrobat: How to Fix ---` section with:
  - The exact Acrobat Full Check rule name to look for (e.g., "Document → Tagged PDF", "Alternate Text → Figures alternate text")
  - Step-by-step menu paths (e.g., "File → Properties → Description tab → Title field")
  - Specific fix instructions for each issue type
  - Guidance is shown in Advanced view only (no score impact)

### Changed

- List structure analysis moved from Table Markup to Reading Order category — lists no longer appear orphaned under N/A when a document has no tables

## [1.7.0] - 2026-03-12

### Added

- **PDF/UA identifier detection** — checks XMP metadata for `pdfuaid:part` to report whether a document claims PDF/UA (ISO 14289) conformance (informational, no score impact)
- **Artifact tagging analysis** — counts `/Artifact` structure elements to verify decorative content (headers, footers, watermarks) is properly distinguished from real content (informational, no score impact)
- **ActualText & expansion text detection** — reports `/ActualText` (glyph/ligature overrides) and `/E` (abbreviation expansion) attributes that help screen readers pronounce content correctly (informational, no score impact)
- **QPDF binary string decoder** for `b:` prefixed hex strings — attempts UTF-16BE and UTF-8 decoding
- New QpdfResult fields: `hasPdfUaIdentifier`, `pdfUaPart`, `artifactCount`, `actualTextCount`, `expansionTextCount`
- 16 new tests (379 total): PDF/UA detection, artifact counting, ActualText/expansion text, scorer supplementary findings

### Changed

- Technical details section updated with 3 new QPDF extraction rows and 3 new supplementary analysis entries

## [1.6.0] - 2026-03-12

### Added

- **Per-card Basic/Advanced toggle** — each category card has its own sliding switch to show or hide detailed findings (per-table breakdowns, per-font listings, heading trees, link inventories, form field names)
- **Alt text quality heuristic** — non-scoring warning flags alt text that appears to be hex-encoded, machine-generated, a filename, or a generic placeholder (e.g., "image", "photo")
- **QPDF binary string decoding** — `b:` prefixed hex strings from QPDF are now decoded as UTF-16BE or UTF-8, producing human-readable alt text instead of raw hex
- **Detailed per-item findings** — scorer now produces per-table structure breakdowns, per-image alt text listings, per-link URL mappings, per-font embedding status, per-form-field label inventory, and compact heading hierarchy trees
- **Guidance line rendering** — "How to fix:", "Tip:", and "Fix:" lines no longer display failure icons; they render with a subtle `›` marker instead

### Changed

- Basic/Advanced toggle styling: Basic state uses emerald/green pill, Advanced uses blue pill — both visually distinct
- Supplementary findings (role mapping, tab order, language spans, font analysis) are now classified as "advanced" and hidden by default in Basic view
- Technical details section updated with alt text quality check documentation
- All `  `-prefixed detail lines in scorer output are consistently classified as advanced findings

## [1.5.0] - 2026-03-11

### Added

- **Comprehensive supplementary analysis** — 10 new detection checks appended as informational findings to existing scoring categories:
  - **List markup analysis** — detects `/L`, `/LI`, `/Lbl`, `/LBody` tags; reports well-formed vs malformed lists and nesting depth
  - **Marked content & artifact detection** — checks `/MarkInfo` dictionary for proper content/artifact distinction
  - **Font embedding analysis** — identifies embedded vs non-embedded fonts from `/FontDescriptor` objects
  - **Paragraph structure** — counts `/P` tags to assess body text tagging
  - **Role mapping** — detects `/RoleMap` on StructTreeRoot for custom-to-standard tag mappings
  - **Tab order** — checks `/Tabs /S` on page objects for keyboard navigation
  - **Natural language spans** — identifies structure elements with explicit `/Lang` attributes for multilingual content
  - **Empty page detection** — flags pages with < 10 characters of text content
- `ListAnalysis` interface with 5 fields for list structure data
- New QpdfResult fields: `lists`, `paragraphCount`, `hasMarkInfo`, `isMarkedContent`, `hasRoleMap`, `roleMapEntries`, `tabOrderPages`, `totalPageCount`, `langSpans`, `fonts`
- New PdfjsResult field: `emptyPages`
- 23 new tests (363 total): list detection, MarkInfo, RoleMap, tab order, font embedding, paragraph/language spans, and scorer supplementary findings

### Changed

- Supplementary findings appear as grouped sections (e.g., "--- Font Analysis ---") within existing scored categories, preserving scoring stability
- All new checks are **informational only** — no scoring weight changes, ensuring existing document grades remain consistent

## [1.4.0] - 2026-03-11

### Added

- **Enhanced table accessibility analysis** — six sub-checks replace the old binary header detection:
  - Header cells (TH tags) — 30 points
  - Scope attributes (/Column or /Row) — 20 points
  - Row structure (TR tags, handles THead/TBody/TFoot) — 15 points
  - Nested table detection — 10 points
  - Caption elements — 10 points
  - Column consistency across rows — 10 points
  - Header-data association bonus (/Headers attribute) — 5 points
- `TableAnalysis` interface with 12 fields for detailed table structure data
- 13 new QPDF parser tests and 7 new scorer tests (340 total)
- Changelog link and dynamic version display in footer
- `CHANGELOG.md` with historical entries for v1.0.0–v1.3.0

### Changed

- Table markup scoring now uses multi-factor weighted scoring instead of binary pass/fail
- Each table sub-check produces actionable findings with Adobe Acrobat fix instructions
- Technical details section updated with full table scoring methodology

## [1.3.0] - 2026-03-11

### Added

- **Batch PDF upload** — drop or select up to 5 PDFs at once with a staged file list and validation before analysis begins
- **Tab-based results** — grid layout shows all file tabs; click any tab to view its full report, export, or share
- **Cancel support** — AbortController-based cancel button stops remaining uploads mid-batch
- **Batch progress view** — per-file status (queued, processing, done, error, cancelled) with grade badges as they complete
- **Completion banner** — dismissible green notification when all files finish processing
- **Accessible tooltips** — custom WCAG 2.1 tooltip component (`AppTooltip.vue`) shows full filenames on hover/focus
- **Server semaphore timeout** — 60-second timeout prevents queue starvation under batch load (returns 503)
- **`BATCH.MAX_FILES`** constant in `audit.config.ts` (default 5)

### Fixed

- pdfjs document resource leak on error paths (try/finally destroy)
- File objects now nulled after upload to free browser memory
- Tab bar no longer disappears when clicking error/cancelled tabs

### Changed

- Rate limit increased from 30 to 35 analyses/hour to accommodate batch sessions with retries

## [1.2.0] - 2026-03-10

### Added

- **Document metadata section** in reports (creator, producer, dates, version, encryption status)
- **pdfjs image detection fallback** for untagged PDFs using operator list analysis
- **Expandable technical details** section explaining how the tool analyzes PDFs (QPDF + PDF.js methodology)
- **Idle-state hint** — "Analyze" nav link pulses when user is on the landing page
- Show all findings without truncation in detailed report

### Fixed

- TS2551: cast OPS to Record for pdfjs-dist type compatibility

## [1.1.0] - 2026-03-09

### Added

- **Light/dark mode toggle** with CSS variable theming and configurable default
- **a11y-audit CLI tool** for command-line PDF accessibility analysis
- **WCAG 2.1 AA compliance** — contrast fixes, accessibility tests, caveat text
- **Configurable branding** with rebrand script (`pnpm rebrand`)
- JSON download and CTA buttons on shared report page
- MIT license
- Clipboard fallback for older browsers
- `rebuild.sh` deployment script
- `datePublished`/`dateModified` in JSON-LD and OG meta tags
- Methodology card with severity highlights

### Fixed

- Scoring modal heading order a11y violation
- Robots warning for shared report pages
- Meta description length for SEO compliance
- Nitro esbuild target set to es2022 for BigInt support
- Deduplicated SEO config (removed @nuxtjs/seo, use Nuxt built-in head)

## [1.0.0] - 2026-03-07

### Added

- **Core PDF accessibility grader** — 9 categories scored against WCAG 2.1 and ADA Title II
- **Dual analysis engine** — QPDF (structure) + PDF.js (content) run in parallel
- **Report exports** — Word (.docx), HTML, Markdown, JSON
- **Shareable reports** — server-stored with 30-day expiry, public viewing without auth
- **OTP authentication** — passwordless email login via Mailgun
- **Rate limiting** — per-endpoint with IP and email keying
- **208 tests** across API and frontend
- OG image, meta tags, and structured data (JSON-LD)
- Environment-specific configuration with `.env` examples
- Deployment documentation for DigitalOcean/Forge/PM2/nginx

</details>

[1.8.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.7.1...v1.8.0
[1.7.1]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/ICJIA/file-accessibility-audit/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/ICJIA/file-accessibility-audit/releases/tag/v1.0.0
