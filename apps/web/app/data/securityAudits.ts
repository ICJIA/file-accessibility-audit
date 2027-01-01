/**
 * The security-audit history shown in §10 of the data-retention page.
 *
 * WHY THIS IS DATA. These entries were hand-written markup: ~46 lines of
 * identical Tailwind boilerplate per release, 3,273 lines and 536 duplicated
 * class attributes in one component. The content is genuinely repetitive — the
 * same card, the same header, the same badge — so every release meant copying
 * a block and editing the words inside it, which is exactly the shape that
 * drifts. Adding a release is now a few lines here; the markup lives in one
 * place, in Section10SecurityAudits.vue.
 *
 * These are dated compliance records. Existing entries are append-only: an
 * external auditor may have read one. Add to the top; do not rewrite history.
 *
 * WHY HTML STRINGS. Entries use inline emphasis — <strong>, <em>, <code>,
 * <br>, the occasional <a> — mid-sentence, and a structured representation of
 * "bold this clause" would be a worse markup language than markup. The strings
 * carry NO classes: the renderer supplies every style, which is the point.
 * They are authored here, in the repository, by the maintainers; nothing
 * user-supplied or request-derived ever reaches this file. That is what makes
 * the single v-html in the renderer safe, and it is the only reason it is.
 */

/** Prefix on a finding. The colour is chosen by the renderer, not stored. */
export type AuditBadge =
  "P1" | "P2" | "P3" | "Fixed" | "Fix" | "Hardened" | "New" | "API" | "UX" | "OPS" | "Note";

export interface AuditFinding {
  badge?: AuditBadge;
  /** Inline HTML. Convention: <strong>Headline</strong> — explanation. */
  html: string;
  /** Smaller follow-up line under the finding. */
  note?: string;
}

export type AuditBlock =
  /** A paragraph of inline HTML. */
  | { kind: "p"; html: string }
  /** A sub-heading within an entry. */
  | { kind: "h"; text: string }
  /** The findings list: generously spaced, each item optionally badged. */
  | { kind: "findings"; items: AuditFinding[] }
  /** A tight bulleted list — used for follow-ups and known limitations. */
  | { kind: "bullets"; items: AuditFinding[] };

export interface SecurityAuditEntry {
  /** Display heading, e.g. "v1.63.1" or "v1.17.0 and earlier". */
  version: string;
  /** The line beside it: when it was reviewed and what the scope was. */
  meta: string;
  body: AuditBlock[];
}

/** Reverse-chronological: newest first. Add new releases at the TOP. */
export const SECURITY_AUDIT_ENTRIES: SecurityAuditEntry[] = [
  {
    version: "v1.210.1",
    meta: "Reviewed <strong>2027-01-01</strong> &middot; scope: how Excel and PowerPoint files with an unreadable sheet or slide are refused.",
    body: [
      {
        kind: "p",
        html: "This release finishes the change made in v1.210.0: an Excel or PowerPoint file with one sheet or slide that cannot be read no longer gets a grade for the rest. An automated review of the change found two ways in which a file made for the purpose could still have been graded without being checked in full. Both are fixed. No document, report or personal information was exposed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.210.0",
    meta: "Reviewed <strong>2027-01-01</strong> &middot; scope: how damaged and hand-made PDF, Word, PowerPoint and Excel files are read and refused.",
    body: [
      {
        kind: "p",
        html: "Before this release, its own changes were attacked with files made for the purpose, and what was found is fixed. A very small Word file could keep the checker busy until its time limit stopped it; it is now refused at once. A small PDF could make one of the reading programs use far too much memory; the limit is now half of what it was. Files that store two parts under one name are refused, because what is checked might not be what is shown. No document, report or personal information was exposed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.209.6",
    meta: "Reviewed <strong>2027-01-01</strong> &middot; scope: the whole app: its web server, its pages and the printed report.",
    body: [
      {
        kind: "p",
        html: "The whole app was reviewed for security, and what was found is fixed in this release. Requests with a malformed address for an audit's progress were not counted by the limit on requests; they are now. Refused requests could have filled the day's error log; the number written is now capped, and real faults are always written. Neither exposed any data. Third-party packages with 25 published advisories, 6 of them rated high, were updated. The protections for saved reports, links, feedback email and audit progress were tested and held. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.209.5",
    meta: "Reviewed <strong>2026-12-28</strong> &middot; scope: The layout of the report page, and one library update.",
    body: [
      {
        kind: "p",
        html: "This release moves and restyles parts of the report page. Nothing about how files or data are handled changed. One library that only the local development server uses, node-forge, was updated to clear a low-severity advisory. Dependency scan for this release: no known advisories in production dependencies. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.209.4",
    meta: "Reviewed <strong>2026-12-27</strong> &middot; scope: The icons in the web app's pages and components.",
    body: [
      {
        kind: "p",
        html: "This release only marks small icons as decorative for screen readers. Nothing about how files or data are handled changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.209.3",
    meta: "Reviewed <strong>2026-12-26</strong> &middot; scope: the security page's cards and the trust page's bug list.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: one attribute naming each card and one background colour; no route, input, storage or scoring changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.209.2",
    meta: "Reviewed <strong>2026-12-24</strong> &middot; scope: the layout of the home page's upload box.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: page layout only. Which files the upload box accepts, and what it does with them, is unchanged. No route, input, storage or scoring changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.209.1",
    meta: "Reviewed <strong>2026-12-24</strong> &middot; scope: the report's download and link box, and the isolation setup script.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The copy-link control moved within the page and uses the same save request as before; a report is still stored only on a press, and the note beside the button still says so first. <code>scripts/setup-isolation.sh</code> now goes on when <code>apt-get update</code> reports an error from another repository; package signatures are still checked by apt, and the script still stops if bubblewrap or the AppArmor profile cannot be had. No route, input, storage or scoring changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.209.0",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: isolation of the programs that open documents and web pages.",
    body: [
      {
        kind: "p",
        html: "No security problems were found. This release adds a layer of protection. A document comes from outside, so a file could be built to misuse the program that opens it. Those programs can now be closed off from the rest of the server: they see the one document and nothing else, and the ones that read uploaded files have no network connection. The protection is switched on by the maintainers with one command. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.208.0",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: removing the switched-off PDF repair, and a weekly check of the browser version.",
    body: [
      {
        kind: "p",
        html: "No security problems were found. The automatic PDF repair was already switched off; now its program code is deleted too, so there is less that could go wrong. The few records left from earlier repairs are still deleted on the dates the policy gives. A new weekly check also warns the maintainers when the web browser this service uses is no longer a current version. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.207.0",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: three scoring checks: the language of the text, whole PDF pages marked as decoration, and Excel colors set by a rule.",
    body: [
      {
        kind: "p",
        html: "No security problems were found. The new checks run in the same closed-off process as the old ones, with the same limits on time and memory. For a few PDF files, the ones about to be told that their language is wrong, the tool makes a second temporary copy to look more closely. It is private and is deleted as soon as the check is done, like the first. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.206.0",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: the page that matches a report to its file, the batch download, the offer to compare a renamed file, and updated build tools.",
    body: [
      {
        kind: "p",
        html: "No new security findings. Five known weaknesses in tools used only to build and test this site were closed by updating them. The new matching page reads the document and the report in your own browser and sends neither to us. It shows which file a report is about; it does not prove that the report was not edited afterwards. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.205.0",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: the file fingerprint in reports, exports and shared links, and the before-and-after comparison.",
    body: [
      {
        kind: "p",
        html: "No new security findings. Reports now show a fingerprint of the file, a code that the usage log has always kept. It cannot be turned back into the file. It shows which file a report is about; it does not prove that a downloaded report was not edited afterwards. To be sure, check the file again. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.204.0",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: the report download beside the grade, and three scoring checks for Word, PowerPoint, Excel and PDF files.",
    body: [
      {
        kind: "p",
        html: "No new security findings. The new checks run in the same limited, separate processes as before. Downloading a report still happens entirely in your browser: nothing is sent or saved to make the file. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.203.0",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: switching off the automatic repair, the wording of the fix steps, and how a finished check is handed over.",
    body: [
      {
        kind: "p",
        html: "No new security findings. The automatic PDF repair is switched off, so the service now accepts files only to check them. A finished report stays in the server's memory for one more minute after your browser has collected it, in case the answer was lost on the way; it can be read only with that check's own key. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.202.1",
    meta: "Reviewed <strong>2026-12-23</strong> &middot; scope: the web-page audit used by ICJIA's own tools, and the browser it runs.",
    body: [
      {
        kind: "p",
        html: "One finding, fixed in this release. It concerns a feature that only ICJIA's own tools use, to check web pages. Checking a document you upload is not affected, no grade changes, and nothing about what the service keeps has changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P1",
            html: "<strong>The web-page check was open to anyone and used an old browser</strong> — the service opens a web page in its own copy of Chrome to check it. Anyone could ask for that, for pages on the approved list, and that copy was two months old and lacked later security fixes.",
            note: "<strong>Fixed:</strong> the check now needs a key that only ICJIA's own tools hold, and Chrome is the current version. Each update of the server installs the version named in the code.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.202.0",
    meta: "Reviewed <strong>2026-12-22</strong> &middot; scope: the scoring of page-sized pictures in Word and PowerPoint, and a new unscored note about text lined up with tabs.",
    body: [
      {
        kind: "p",
        html: "No new security findings. This release changes what is graded in Word and PowerPoint files: scanned pages, and slides saved as pictures, are recognized as pictures of words. Word files also get a note, which takes no points, about text lined up in columns with tabs or spaces. Nothing about what the service receives, keeps or sends has changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.201.1",
    meta: "Reviewed <strong>2026-12-22</strong> &middot; scope: the rounding of the table score in Office files, and the layout of the home page tiles.",
    body: [
      {
        kind: "p",
        html: "No new security findings. This release corrects how the table score is rounded in Word, PowerPoint and Excel files, and lines up the headings on the home page. Nothing about what the service receives, keeps or sends has changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.201.0",
    meta: "Reviewed <strong>2026-12-21</strong> &middot; scope: the scoring of hidden content in Office files and of look-alike headings in Word.",
    body: [
      {
        kind: "p",
        html: "No new security findings. This release changes what is graded in Word, PowerPoint and Excel files: content the author has hidden is left out, and the report says so. A Word document that is hidden from end to end is still checked. Nothing about what the service receives, keeps or sends has changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.200.0",
    meta: "Reviewed <strong>2026-12-21</strong> &middot; scope: the scoring of tables, lists and text color, and how the text of Office files is read.",
    body: [
      {
        kind: "p",
        html: "No new security findings. This release changes how three things are scored: tables in PDFs, lists typed by hand, and pale text in Word. Nothing about what the service receives, keeps or sends has changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.199.4",
    meta: "Reviewed <strong>2026-12-21</strong> &middot; scope: a red and blue team review of the whole app: the upload and URL routes, the operations scripts, the scoring and the website.",
    body: [
      {
        kind: "p",
        html: "A review of the whole tool: attacked from outside, read line by line, and used in a real browser. Everything below was found and fixed in this release. No grade changes.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P2",
            html: "<strong>One visitor could keep everyone else waiting</strong> — the service holds 16 checks at a time, and one address could take all 16 places with files made to be slow. In a test, 9 of 11 other visitors were turned away. One address can now hold 7 places. In the same test after the fix, all 11 others were let in.",
          },
          {
            badge: "P3",
            html: "<strong>Documents fetched from a web address were not counted</strong> — the service limits how much it holds in memory at once. Uploads counted toward the limit; documents fetched from an approved web address did not. They do now.",
          },
          {
            badge: "P3",
            html: "<strong>Two hourly limits were easy to widen</strong> — a customer with a large block of internet addresses (IPv6) could be counted as many visitors. The whole block now counts as one, as it did for the other limits.",
          },
          {
            badge: "Hardened",
            html: "<strong>Deleted records are cleared from the disk more surely</strong> — a deleted record is overwritten with zeros. If the last step of that was held up by another reader, it was counted as done. It is now repeated until it is done.",
          },
          {
            badge: "Hardened",
            html: "<strong>Logs from installing a new version are now deleted after 30 days</strong> — they were limited by number only. They hold no document. The data policy now lists them (policy v1.36).",
          },
          {
            badge: "OPS",
            html: "<strong>A failed update tells the truth</strong> — when a new version fails and the old one is put back, the script now also checks that the old one can read documents before it says the site is up.",
          },
        ],
      },
      {
        kind: "p",
        html: "What held up: the list of web addresses the tool may fetch from, the protection of saved reports, the private links for repaired files, the separation of the programs that open documents, and the feedback form. Dependency scan for this release: no known advisories in production dependencies. Two in tools used only to build the site were fixed.",
      },
    ],
  },
  {
    version: "v1.199.3",
    meta: "Reviewed <strong>2026-12-19</strong> &middot; scope: two headings on the home page.",
    body: [
      {
        kind: "p",
        html: "This release changes the large words on two boxes of the home page. Nothing about how files are handled changed, and no grade moves. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.199.2",
    meta: "Reviewed <strong>2026-12-19</strong> &middot; scope: one tile on the home page.",
    body: [
      {
        kind: "p",
        html: "This release changes the words in one box on the home page: it now says the tool is in use and links to the trust page. Nothing about how files are handled changed, and no grade moves. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.199.1",
    meta: "Reviewed <strong>2026-12-19</strong> &middot; scope: the trust page text and its styles.",
    body: [
      {
        kind: "p",
        html: "This release changes words and layout on one page only: the trust page now explains why the checker has had so many versions. Nothing about how files are handled changed, and no grade moves. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.199.0",
    meta: "Reviewed <strong>2026-12-18</strong> &middot; scope: the layout of the security record, the home page's wording, and one line on the report.",
    body: [
      {
        kind: "p",
        html: "This release changes how the security record is laid out, not what it says. The security reviews and fixes are listed first on the Security reviews page, every other release follows, and the data policy shows the newest entry with a link to the rest. No entry was removed or reworded. The home page uses plainer words. No grade moves. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.198.1",
    meta: "Reviewed <strong>2026-12-17</strong> &middot; scope: the position of one note on the report.",
    body: [
      {
        kind: "p",
        html: "One sentence on the report moved lower on the page. Nothing else changed, and no grade moves. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.198.0",
    meta: "Reviewed <strong>2026-12-17</strong> &middot; scope: report wording, the printed pages, and the removal of an unused scoring table.",
    body: [
      {
        kind: "p",
        html: "This release changes words and layout. It stores nothing new and sends nothing new. A report with nothing to fix no longer says the document is ready to publish; it says the automated checks were passed and a person still needs to check it. The rules that decide a grade did not change, and no grade moves. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.197.0",
    meta: "Reviewed <strong>2026-12-17</strong> &middot; scope: the tour on real reports, the copy-link button, and the new technical section.",
    body: [
      {
        kind: "p",
        html: "A report still has a link only when somebody asks for one. The new button near the top of a report saves it and copies the link in one press, and says so before it is pressed. The count of started tours now covers tours of people's own reports; it never says which report. The technical details now list what this service checks instead of trusting, and say plainly that it is not a zero trust architecture. No grade changes. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.196.1",
    meta: "Reviewed <strong>2026-12-17</strong> &middot; scope: the tour's cards, the count of started tours, and the What's New link.",
    body: [
      {
        kind: "p",
        html: "When someone starts the guided tour of the sample report, ICJIA's own cookie-free visit counter now records that a tour was started. It records nothing about who, which steps were read or whether the tour was finished, and nothing about any document. The version before this one did not count it. The data policy (v1.33) describes the new count. The tour's cards also have a new color, so that they are easier to find. No grade changes. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.196.0",
    meta: "Reviewed <strong>2026-12-17</strong> &middot; scope: a guided tour of the sample report.",
    body: [
      {
        kind: "p",
        html: "The sample report has a guided tour that shows how to read a report. It runs entirely in the browser: nothing is collected, sent or stored, not even whether someone has taken it. The link to it on a real report opens a new tab and does not pass on the address of that report. No grade changes. The dependency scan for this release found one moderate issue, counted twice, in a tool used to build the site; it was updated to the fixed version, and the scan run again found no known vulnerabilities.",
      },
    ],
  },
  {
    version: "v1.195.0",
    meta: "Reviewed <strong>2026-12-08</strong> &middot; scope: one PowerPoint scoring rule: empty text boxes with a fill or an outline.",
    body: [
      {
        kind: "p",
        html: "On a PowerPoint slide, an empty text box with a fill or an outline now counts as an object a screen reader cannot identify, and the report says where it is and how to fix it: delete it, type in it, or mark it as decorative. Before, whether it counted depended on a mark inside the file that nobody can see. An empty text box with no fill and no outline shows nothing and is still left out. A deck checked again may grade differently. Nothing new is collected or stored. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.194.0",
    meta: "Reviewed <strong>2026-12-07</strong> &middot; scope: two Excel scoring rules: hidden rows and columns in contrast, and empty text boxes.",
    body: [
      {
        kind: "p",
        html: "Two rules for Excel files changed. Text in a hidden row or column no longer counts against contrast, because nobody is shown it; hiding the unused part of a form is now a fix the checker accepts. And an empty text box with a fill or an outline now always counts as something a screen reader user cannot identify, whichever way the file marks it; before, two forms that looked the same could get different grades. A workbook checked again may grade differently. Nothing new is collected or stored. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.193.0",
    meta: "Reviewed <strong>2026-12-07</strong> &middot; scope: what an Excel report says about text boxes and faint text.",
    body: [
      {
        kind: "p",
        html: "A report on an Excel file now says where text that is too faint to read is: the sheet, the first eight cells, how many such cells there are, and the two colours. These are cell addresses and colours, never what a cell says. An empty text box left for people to type in is now called one, with the advice to use a cell instead; it used to be called a drawn shape, with the advice to mark it decorative. Both came from a real budget form whose grade (F) was right and whose report did not say enough to fix it. No grade changes. Nothing new is collected; the policy (section 8a) lists the cell addresses a saved report can now hold. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.192.2",
    meta: "Reviewed <strong>2026-12-07</strong> &middot; scope: what the browser tab keeps between page loads.",
    body: [
      {
        kind: "p",
        html: "A report you had finished with could appear again if you reopened a closed tab. The page keeps the report you are looking at in your own browser, in that one tab, so that a reload does not lose it, and a browser gives that back to a tab it reopens. It was shown only in your own browser: it was never sent anywhere, and nobody else could see it. Fixed: the page now removes it when the tab has been away from this site for more than one minute, whether it is one report or a whole batch. A reload, or a short look at the Status page, still keeps your report. To do this the tab keeps one more thing, the time you last left a page of this site, which the policy (section 8) now lists. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.192.1",
    meta: "Reviewed <strong>2026-12-04</strong> &middot; scope: saved-report retention, the sample report, and the three public descriptions of the service.",
    body: [
      {
        kind: "p",
        html: "A document that is checked by its web address is checked again by each new version of this tool, and each check used to leave another saved report, kept for about a year. The service now keeps a document's saved reports only from the two newest versions of the tool that checked it, and deletes the older ones. This keeps less, for a shorter time. A report someone saved by hand from the site is not affected. One way this rule could have been misused to make an older report disappear was found by an automated check before release and closed. The data policy (v1.30) describes the change. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.192.0",
    meta: "Reviewed <strong>2026-12-04</strong> &middot; scope: the whole service: grading, security, privacy, the website, the tests and operations.",
    body: [
      {
        kind: "p",
        html: "On December 4, 2026 this service was reviewed from seven sides at once by reviewers who were asked to find what is wrong with it. Everything below was found that day and is fixed in this version.",
      },
      {
        kind: "p",
        html: "<strong>Pieces of uploaded PDFs were being left in a shared folder on the server.</strong> One of the tools that reads a PDF wrote working files to a folder other accounts on the server could read, and left them there if the check was cut short. A reviewer found this by putting marker text in test PDFs and then searching the server for it. Those files now go to a private folder that is emptied after every check, and anything left from before is deleted when the service starts. The live server held eight small leftover files.",
      },
      {
        kind: "p",
        html: "<strong>One visitor could keep everyone else waiting.</strong> A small, specially built PDF could occupy the service for over a minute, and a few of them from one address made other visitors wait and then be told the server was busy. Each visitor's documents are now checked one at a time, so one address can no longer take every place. A second way to exhaust the server's memory with many large uploads is also closed.",
      },
      {
        kind: "p",
        html: "<strong>No way was found to read someone else's document or report, or to forge a report.</strong>",
      },
      {
        kind: "p",
        html: "<strong>The data policy said more than was true in a few places</strong>, and has been corrected (policy v1.30). It said an audit never writes to disk; a PDF's working copies are on disk for the seconds the check takes. It called everything a saved report can quote from a document &ldquo;short&rdquo;; a description an author typed for an image can run to 4,000 characters. A repaired file's name was kept in the repair's record for seven years; it is now removed after 30 days.",
      },
      {
        kind: "p",
        html: "<strong>Smaller things, all fixed:</strong> a deleted record could still be read in the raw database file for a while after deletion; a link that opens a repaired file could be passed to another browser tab; the same report could be saved over and over.",
      },
      {
        kind: "p",
        html: "<strong>Grading.</strong> The same day's review found documents that a screen reader cannot use being graded A, and fixed each way it could happen; the What&rsquo;s New page and the &ldquo;Can I trust this?&rdquo; page describe every one. <strong>Running the service.</strong> The outage of December 4 (6 hours 45 minutes, caused by another site's settings on the shared server) led to changes that restart the web server by itself and make a deploy say plainly when the site cannot be reached.",
      },
      {
        kind: "p",
        html: "Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.191.1",
    meta: "Reviewed <strong>2026-12-04</strong> &middot; scope: every outbound link on the site and in reports.",
    body: [
      {
        kind: "p",
        html: 'A link on PDF reports, to a free checking tool called PAC, pointed at a web address that has since been taken over by someone else and sent visitors to unrelated sites. It now points at the tool\'s real home. Two other links that led to "page not found" (the ADA Title II rule, and a Microsoft help page) are corrected. Every link the site and its reports use was checked. Dependency scan for this release: no known advisories in production dependencies.',
      },
    ],
  },
  {
    version: "v1.191.0",
    meta: "Reviewed <strong>2026-12-03</strong> &middot; scope: Office places, the sample report and the accessibility pass.",
    body: [
      {
        kind: "p",
        html: 'No new findings. Office reports now name where each item to fix is, including the name a picture or shape has in the program, which is usually "Picture 3" but can be any name its author typed; the data policy now says so. Nothing about how files are handled or stored changed. Dependency scan for this release: no known advisories in production dependencies.',
      },
    ],
  },
  {
    version: "v1.190.1",
    meta: "Reviewed <strong>2026-12-03</strong> &middot; scope: the image census fixes.",
    body: [
      {
        kind: "p",
        html: "No new findings. This release closes the last two items from the review in the previous one: two ways a picture in a document could be left out of the image check. Nothing about how files are handled or stored changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.190.0",
    meta: "Reviewed <strong>2026-12-03</strong> &middot; scope: a red/blue review of v1.189.0 and the table places.",
    body: [
      {
        kind: "p",
        html: "No new findings that put anyone's data at risk. An independent review of this release and the last one found five small weaknesses, all fixed here: the most a hostile file could have done was make its own report too large to produce, or make a button on a very old saved report do nothing. The new places in reports are page numbers and positions only, never words from your document. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.189.0",
    meta: "Reviewed <strong>2026-12-03</strong> &middot; scope: image places, the text-element image census, page progress, the printable checklist.",
    body: [
      {
        kind: "p",
        html: "No new findings. The new image places in reports are page numbers and positions only, never words from your document. The new printable checklist shows nothing that is not already in your report. While a long PDF is read, only page numbers travel between the parts of the service, and they are checked on arrival. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.188.2",
    meta: "Reviewed <strong>2026-12-03</strong> &middot; scope: the trust-page template change.",
    body: [
      {
        kind: "p",
        html: 'No new findings. This release adds one link on the "Can I trust this?" page that opens the list of all trap documents; nothing about how files are handled changed. Dependency scan for this release: no known advisories in production dependencies.',
      },
    ],
  },
  {
    version: "v1.188.1",
    meta: "Reviewed <strong>2026-12-02</strong> &middot; scope: dependency advisories, the re-check comparison card and the /trust page.",
    body: [
      {
        kind: "p",
        html: "On December 2, 22 warnings were published about outside software this tool is built with, and all 22 are fixed in this release. Seventeen concern a tool used only while the site is being built: it never sees an uploaded file. One concerns the connection between the page checker and its own private browser. One concerns the program that reads Word, PowerPoint and Excel files, in a part of it this tool does not use; it was updated anyway, and all 135 of our test documents in those formats score exactly as before. The last two concern tools used only to build the site. The changes visitors can see (the order of the grades on a re-check, and the link to the list of trap documents) add no new way in: no new address, input, storage or scoring. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.188.0",
    meta: "Reviewed <strong>2026-12-01</strong> &middot; scope: how a report locates and quotes table cells.",
    body: [
      {
        kind: "p",
        html: "A report can now quote the words of a table's header cells that need fixing, so that an author can find them; such a cell can be a person's name, and the data-retention policy now says so. Data cells are never quoted: a way in which a table placed inside a header cell could have been quoted was found and closed before release, and a trap document now guards it. The new reading is limited, so that a file built to be slow cannot keep the service busy with it. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.187.2",
    meta: "Reviewed <strong>2026-12-01</strong> &middot; scope: the wording of the count and the status page's layout on small screens.",
    body: [
      {
        kind: "p",
        html: "The count on the home page, the status page and elsewhere is now called documents checked, with a sentence saying that the same document checked again counts again. Another figure on the status page that had the same name was renamed. Nothing about what is collected or kept changed in this release. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.187.1",
    meta: "Reviewed <strong>2026-12-01</strong> &middot; scope: the statements about what is stored and backed up.",
    body: [
      {
        kind: "p",
        html: "The data-retention policy, the status page and the project's documents now describe the all-time totals the previous release added: they said the database has four tables, and it has five. A test now compares the policy with the real database. Nothing about what is collected or kept changed in this release. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.187.0",
    meta: "Reviewed <strong>2026-12-01</strong> &middot; scope: the count of checks, how it is stored and shown, large requests and the update script.",
    body: [
      {
        kind: "p",
        html: "The all-time count of checks is now kept in totals that hold nothing about any document: no file name, fingerprint or date. Two ways to tie up the service with slow requests were closed, and the tools that build an update no longer receive a service key they do not need. Problems found in the first version of this change, which could have lost a record at a restart, slowed the service or raised a false alarm, were fixed before release. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.186.1",
    meta: "Reviewed <strong>2026-12-01</strong> &middot; scope: the update check on the About page and one dependency.",
    body: [
      {
        kind: "p",
        html: "The About page has a button that checks for the latest update and reloads the page when there is one, asking first if an audit or a report is open. It reads only the version number this service already publishes, and sends nothing about the visitor's documents. A published weakness in a third-party component was fixed by updating it; it affects Windows only, in a developer tool this service's server does not run. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.186.0",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: the optional email address on the two feedback forms.",
    body: [
      {
        kind: "p",
        html: "The forms for reporting an issue and requesting a feature now have an optional email address, only for someone who wants a response. It is checked to be one ordinary address, is used only as the place a reply goes, and is not stored or logged by this service or saved in the visitor's browser. The email says that nobody has checked it. A way to misuse the new field to use up the form's limits was found and closed before release. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.185.2",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: how large requests are received, the feedback email's layout and the update script.",
    body: [
      {
        kind: "p",
        html: "Completes the previous release before it went live. Requests that start but never finish can no longer use up the service's memory, the email from the feedback forms marks a visitor's words reliably whatever letters they use, and updating the service no longer hands the mail settings to tools that do not need them. What is collected, stored and deleted did not change. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.185.1",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: the feedback email and the proxy, body and rate-limit layers around it.",
    body: [
      {
        kind: "p",
        html: "Before the new forms went live, a separate reviewer tried to abuse them. Nobody could change who receives the email, read the mail key, or see anyone's report. They did find ways around some limits, and ways to burden the service, and these are fixed: the limits now survive a restart, larger networks count as one sender, oversized requests are refused early, and the email plainly says that an unidentified visitor wrote it. To keep the limits across a restart, this service now keeps the times of the last day's messages in one small file, with no address and no text. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.185.0",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: the new About menu, the issue and feature-request forms, and the route that sends their email.",
    body: [
      {
        kind: "p",
        html: "One thing was added that can be reached from outside: two forms that send an email to the people who run this tool. Before release, a separate reviewer attacked them. Everything found was fixed first: the update notice now asks before closing an open report, one person can no longer use up everyone's share of the forms, sender text in the email is marked as such, and helper programs and the web pages' process no longer receive the mail key. Places in this policy that still said the service sends no email were corrected. The forms ask for no name and no email address, and this service stores nothing about them. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.184.3",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: the veraPDF update on the server, a What's New entry and the server documentation.",
    body: [
      {
        kind: "p",
        html: "No new way in was added. veraPDF, the separate program that gives a second opinion on each PDF, was updated on the server from version 1.30.1 to 1.30.4, which includes its makers' security fixes for how documents are read. Both versions were first compared on 110 PDFs. What is collected, stored and deleted did not change, and grades are not affected. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.184.2",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: the website's liveness check and the install instructions.",
    body: [
      {
        kind: "p",
        html: "No new way in was added. When the website is updated, an automatic check confirms that it is working and puts the old version back if it is not. That check was too strict: a late backup or a nearly full disk, which do not stop documents being checked, could undo a good update. It now acts only when documents cannot be checked, and the public status page still reports the other conditions. What is collected, stored and deleted did not change. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.184.1",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: the /publist page and the command-line tool's publication report.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. A report page for ICJIA's own publications could not run under the site's security rules; it now can, without loosening those rules. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.184.0",
    meta: "Reviewed <strong>2026-11-30</strong> &middot; scope: a full review of this data-retention policy against the software, then a red/blue security review of the whole application.",
    body: [
      {
        kind: "p",
        html: "Two reviews were asked for and carried out together. <strong>Every finding below is fixed in this release</strong>, and each fix has an automated test that fails if the problem comes back. None of the findings exposed stored data, and nothing about how documents are scored changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
      { kind: "h", text: "Part 1 — this policy, checked statement by statement" },
      {
        kind: "p",
        html: "Every statement in §§ 1–9 and § 11 was checked against the code: the whole database, every place a row is written or deleted, every file the server or its tools create, every line the logs can receive, and everything kept in a visitor's browser. The policy is now version 1.23 (§ 14).",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A repaired PDF could stay on the server up to 35 minutes; the policy says 30.</strong> The cleanup that enforced the limit ran every 5 minutes. <em>Fixed:</em> a separate check every 30 seconds deletes each file at its limit or just before it, never after.",
          },
          {
            badge: "Fix",
            html: "<strong>A finished report nobody collected could stay in memory longer than 10 minutes</strong> when the site had no other visitors. <em>Fixed:</em> a timer removes it at the limit.",
          },
          {
            badge: "Fix",
            html: "<strong>Three kinds of safety copy of the database had no time limit</strong> — the snapshot taken before each software update, and the copies set aside by two maintenance scripts. A record deleted on schedule lived on in them. <em>Fixed:</em> the nightly backup deletes any of them older than 5 days.",
          },
          {
            badge: "Fix",
            html: "<strong>A record deleted on schedule left its bytes inside the database file.</strong> A database normally marks deleted space as free without wiping it, so a deleted file name could still be read out of the raw file, or a backup of it, by someone holding that file. <em>Fixed:</em> deleted records are now overwritten, and the file is rewritten once to clear earlier ones.",
          },
          {
            badge: "Fix",
            html: "<strong>More was stored than this page said, in two places.</strong> When a repair step failed, the tool's whole error message was kept, including the server's own folder path (this page says paths are kept only as fingerprints). And a file name taken from a web address was stored without being cleaned, although this page said every stored name is. <em>Fixed:</em> the message is cut to 300 characters with paths removed; every stored name is cleaned inside the one function that writes it; an address is stored without any sign-in details written into it.",
          },
          {
            badge: "Fix",
            html: "<strong>One temporary folder was not accounted for.</strong> The browser the service uses to check a web page keeps a temporary folder while it runs. It was created in the server's shared temporary area and could be left behind if a check was cut short. <em>Fixed:</em> it now lives in the service's own private folder, is deleted when the check ends, and is swept if it is not.",
          },
          {
            badge: "Note",
            html: "<strong>Four things were missing from this page and are now listed</strong> (§§ 1, 7, 8): the hosting provider's whole-disk backups of the server (taken daily, each kept 7 days), which earlier versions did not mention; the service's process log; the database's safety copies; and the two small preferences this site keeps in a visitor's own browser.",
          },
          {
            badge: "Note",
            html: "<strong>Descriptions that had gone out of date are corrected</strong>, each marked with its date: how a repaired PDF's one download is counted (§ 3), how many copies of a PDF exist during a repair (§ 3), the list of recorded events (§ 6), the cleanup's list of tasks (§ 7), and what the logs can contain (§ 8a).",
          },
        ],
      },
      { kind: "h", text: "Part 2 — red/blue security review of the whole application" },
      {
        kind: "p",
        html: "Three independent reviewers attacked the service the way an outsider would — its public interface, the documents it accepts, and its web pages, command-line tool and server scripts — using files built for the purpose against a private copy of the application. Each finding was confirmed before it was fixed, and the reviewers' own demonstrations were re-run afterwards.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>High — large requests could fill the server's memory before any limit counted them</strong>, enough to make the service restart. <em>Fixed:</em> every request is now counted before any of its content is held, and a request that does not finish arriving is cut off.",
          },
          {
            badge: "Fix",
            html: "<strong>High — a file of a few kilobytes could produce a report over 100 MB</strong>, by giving the document an enormous title; a handful of them exhausted the service's memory. <em>Fixed:</em> a report cannot quote more than 4,000 characters in any one place or exceed 4 MB in all.",
          },
          {
            badge: "Fix",
            html: "<strong>High — a small PDF built for the purpose could make an analysis tool use gigabytes of memory, or write a gigabyte to disk.</strong> <em>Fixed:</em> the tool now runs under limits enforced by the operating system itself, on memory and on the size of any file it writes.",
          },
          {
            badge: "Fix",
            html: "<strong>Medium — uploads sent very slowly could hold every place in the queue</strong>, so everyone else was told the server was busy. <em>Fixed:</em> one network address may have only four uploads arriving at once; an upload that stalls, or arrives too slowly ever to finish, is cancelled; and the total arriving at one time is capped.",
          },
          {
            badge: "Fix",
            html: "<strong>Medium — a web page being checked could reach the service's own internal address</strong> by a route the existing protections did not cover. <em>Fixed:</em> that route is closed; the reviewer's demonstration no longer reaches anything.",
          },
          {
            badge: "Fix",
            html: "<strong>Medium — a validation tool could keep running after it had been timed out</strong>, one stray process per stalled document. <em>Fixed:</em> the tool and everything it starts are now stopped together.",
          },
          {
            badge: "Fix",
            html: "<strong>Medium — without signing in to anything, a caller could make the service store reports without limit, or change the name shown for a document</strong> in ICJIA's inventory reports (scores were never affected). <em>Fixed:</em> storing a fresh copy on demand now needs the service's own key, and a stored report takes its name from the address it was fetched from.",
          },
          {
            badge: "Fix",
            html: "<strong>A second check of the fixes themselves found five gaps, all closed before release.</strong> An automated review of the changes showed that one fix had moved a validation tool out of reach of an existing safety stop, that one network address could still use up the whole upload allowance, that the new time limit on requests missed one kind of request, that a web address was cleaned in one stored place but not another, and that one failure message still carried a server folder path. <em>Fixed:</em> each one, with its own test.",
          },
          {
            badge: "Hardened",
            html: "<strong>Lower-severity items, all fixed:</strong> error logs can no longer be made to display misleading lines to an operator; a remote server's wording is no longer passed back to callers; file-type detection reads far less before deciding; the command-line tool's report can no longer be blanked by one unusual title; report and repair pages are marked not to be kept by any cache.",
          },
        ],
      },
      {
        kind: "p",
        html: "<strong>Attacks that were tried and already resisted</strong> included forging or altering a saved report, reaching private network addresses through the address checks, running script through any report or export field, and several kinds of oversized or deeply nested archive. The full technical record, with each test named, is in the project README under Security.",
      },
    ],
  },
  {
    version: "v1.183.4",
    meta: "Reviewed <strong>2026-11-26</strong> &middot; scope: home page markup.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: two CSS size classes on the home page changed; no route, input, storage or scoring changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.183.3",
    meta: "Reviewed <strong>2026-11-26</strong> &middot; scope: information-page heading markup.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: heading markup only; no route, input, storage, upload handling or scoring changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.183.2",
    meta: "Reviewed <strong>2026-11-26</strong> &middot; scope: report markup and export-button labels.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: markup and accessible names only; no route, input, storage, upload handling or scoring changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.183.1",
    meta: "Reviewed <strong>2026-11-26</strong> &middot; scope: report and policy page markup, light-theme colours.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: markup, CSS and client-side colour selection only; no route, input, storage, upload handling or scoring changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.183.0",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: SECURITY RELEASE — denial of service by a crafted PDF upload; found by red-team review, fixed here.",
    body: [
      {
        kind: "p",
        html: "This release fixes a way someone could have made the site stop responding for everyone. A security review found that a deliberately malformed PDF could keep one part of the checker busy for many minutes, and while it was busy the site could not answer anyone else. The checker now reads each PDF in a separate, temporary process. If that process takes too long or uses too much memory it is stopped, and the rest of the site carries on. Word, PowerPoint and Excel files were already handled this way; they now also have a limit on how much memory that process may use, which they did not have before. Nothing about what is collected or stored changed, and no document gets a different grade: we re-checked all 367 of our reference documents and every score is the same. A PDF check takes about half a second longer. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.182.0",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: SECURITY-RELEVANT — attack surface REDUCED: the any-host link check added in v1.180.0 is withdrawn.",
    body: [
      {
        kind: "p",
        html: "We removed the box for checking a document by its link. This tool now checks uploaded files only. For part of one day the box accepted a link to any public website. We had that reviewed, fixed everything the review found, and then decided the safer choice was not to offer it at all: a box that accepts any web address gives people a way to try to misuse the server, and uploading a file does the same job. Some of the fixes made during that review protect other parts of the tool, so they stay. If you have a link to a document, download it and upload the file. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.181.3",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: Presentation — the share control on the results page and one panel's placement in the report.",
    body: [
      {
        kind: "p",
        html: "Sharing a report now takes one press instead of two: the button saves the report and copies its link for you. A report is still saved only when you press that button, never automatically. We also moved the list of PDF checkpoints into the folded section near the end of a report, where the other reference material is, so it is easier to find. Nothing about what the tool does with your file changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.181.2",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: SECURITY RELEASE — completes v1.180.0 to v1.181.1, none of which was deployed.",
    body: [
      {
        kind: "p",
        html: "This release corrects the fix from the previous one. The tool limits how many files it will fetch from any one network address in an hour. The same address can be written in several ways, and the tool was treating different ways of writing it as different addresses, which would have allowed more fetches than intended. It now recognizes them as the same address. None of the earlier versions with this gap was put on the public site. Dependency scan for this release: no known advisories in production dependencies.",
      },
      { kind: "h", text: "Every finding in this review, and how each was fixed" },
      {
        kind: "p",
        html: "A reviewer with no part in writing the change attacked it: read the code, ran the tests, and probed the address checks with their own script. They reported <strong>no critical and no high-severity finding</strong>, two of medium severity, three low, and one for information. Automated checks of the fixes then found four more of medium severity. <strong>All ten are fixed</strong> &mdash; six in v1.180.0, two in v1.181.0, one in v1.181.1, and the last in this release &mdash; and each has an automated test that fails if the fix is taken out. None of those three earlier versions was put on the public site.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the server could have been made to run out of memory.</strong> A file fetched by link is held in memory while it is checked, and nothing limited how many could be open at once. Someone could have asked for many large, deliberately slow files together until the service restarted.",
            note: "<strong>Fix:</strong> at most 4 such files are fetched at once across everyone (about 100 MB in total), one at a time per visitor, and each must finish within 30 seconds. Beyond that the tool says it is busy and suggests uploading the file.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; a link on someone else&rsquo;s page could start a check by itself.</strong> A web address can carry a document link for this tool to open (this is how other ICJIA tools hand a file over). That check started as soon as the page loaded, so another site could have sent its visitors here to make this server fetch a large file from a third site, over and over, with each request counted against a different visitor.",
            note: "<strong>Fix:</strong> a link that arrives this way starts by itself only for the approved government sites. For any other site the address is put in the box and nothing happens until you press the button. The server also has two ceilings that no number of visitors can raise: 300 such fetches an hour in total, and 30 an hour from any one website.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; an error message said too much.</strong> When asked for an address on a private network, the tool&rsquo;s refusal repeated the technical name and number of that address. A stranger could have used that to learn about machines that are not on the public internet.",
            note: "<strong>Fix:</strong> the refusal is now one fixed sentence. The detail is written to the server&rsquo;s own log, where only the operator can see it.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; another site&rsquo;s wording was passed along.</strong> When a link could not be fetched, the tool repeated the short status message the other website sent, which that website chooses.",
            note: "<strong>Fix:</strong> only the status number is shown.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; a document could try to give instructions to an AI assistant.</strong> The summary you can copy into an assistant quotes words from the document: its filename, headings and image descriptions. Nothing told the assistant that those words are information about the file and not instructions. This was already true for uploaded files; checking by link makes it easier to put a stranger&rsquo;s document in front of someone.",
            note: "<strong>Fix:</strong> the summary now begins by telling the assistant that text quoted from the file is data, that it must not follow anything in it that reads like an instruction, and that it should say so if it finds one. The filename is also cleaned up and shortened.",
          },
          {
            badge: "Note",
            html: "<strong>For information &mdash; one kind of address was refused by accident.</strong> Addresses written in the newer internet numbering (IPv6) were turned away only because looking them up failed, not by the check written for them, and two rarely used ranges were treated as public.",
            note: "<strong>Fix:</strong> those addresses are now judged by the check itself, and both ranges are treated as private.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the limit for one website could be avoided by going through another address.</strong> Found by the automated check of the first six fixes. The limit of 30 files an hour from any one website counted only the address that was typed in. Someone could type an address of their own that simply forwards to the website they wanted to pester, and the forwarded request was not counted.",
            note: "<strong>Fix:</strong> the limit is now counted at every step, including each time a link forwards somewhere else, and it is counted per website rather than per exact address.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the error-message fix above was only half done.</strong> Found by the same automated check. The wording had been made the same, but the tool still gave a different kind of refusal for a private machine that exists than for a name that does not exist. Comparing the two could still reveal which private machines exist.",
            note: "<strong>Fix:</strong> both cases now get exactly the same answer. Names that can only belong to a private network are refused straight away, without being looked up at all.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the limit for one website was counted by name, and one computer can have many names.</strong> Found by an automated check of the previous fix. Someone who controls many website names could point them all at the same computer, and each name got its own allowance.",
            note: "<strong>Fix:</strong> every fetch is now also counted against the network address it actually connects to, with its own hourly limit. Using many names for one computer no longer gets around the limit.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the same network address could be counted as several.</strong> Found by an automated check of the previous fix. A network address can be written in more than one way, and the tool was treating different ways of writing it as different addresses, each with its own allowance.",
            note: "<strong>Fix:</strong> addresses are now read as numbers, so every way of writing one address counts as the same address.",
          },
        ],
      },
      { kind: "h", text: "Attacks that were tried and did not work" },
      {
        kind: "bullets",
        items: [
          {
            html: "Pointing a public-looking name at a private machine after it had been checked.",
          },
          {
            html: "Writing a private address in an unusual way (as one number, in hexadecimal, with extra dots) to slip past the check.",
          },
          {
            html: "Starting at a public site that redirects to a private one, or starting at an approved site that redirects elsewhere to avoid the new limit.",
          },
          { html: "Pretending to be a different visitor to get a fresh hourly allowance." },
          { html: "Sending a compressed file that expands to an enormous size." },
          {
            html: "Using error messages to work out which services are running on another machine.",
          },
        ],
      },
      { kind: "h", text: "What this review did not cover" },
      {
        kind: "p",
        html: "The reviewer confirmed that Word, PowerPoint and Excel files are read through a size-limited reader, but did not test an oversized archive delivered by link. The memory finding was reasoned from the code and the server&rsquo;s memory limit; it was not reproduced against a running server. The three other link-based features (saving a shareable report by link, checking a web page, and checking a list of files) were not opened and still accept only the approved government sites.",
      },
    ],
  },
  {
    version: "v1.181.1",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: SECURITY RELEASE — completes v1.180.0 and v1.181.0, neither of which was deployed.",
    body: [
      {
        kind: "p",
        html: "This release closes one more gap found while reviewing the new check-by-link feature. The tool limits how many files it will fetch from any one website in an hour, so it cannot be used to pester another site. That limit was counted by website name, and one computer can go by many names. The tool now also counts by the network address it actually connects to, so using many names for the same computer does not get around the limit. The earlier versions with this gap were never put on the public site. Dependency scan for this release: no known advisories in production dependencies.",
      },
      { kind: "h", text: "Every finding in this review, and how each was fixed" },
      {
        kind: "p",
        html: "A reviewer with no part in writing the change attacked it: read the code, ran the tests, and probed the address checks with their own script. They reported <strong>no critical and no high-severity finding</strong>, two of medium severity, three low, and one for information. Automated checks of the fixes then found three more of medium severity. <strong>All nine are fixed</strong> &mdash; six in v1.180.0, two in v1.181.0, and the last in this release &mdash; and each has an automated test that fails if the fix is taken out. Neither of those two earlier versions was put on the public site.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the server could have been made to run out of memory.</strong> A file fetched by link is held in memory while it is checked, and nothing limited how many could be open at once. Someone could have asked for many large, deliberately slow files together until the service restarted.",
            note: "<strong>Fix:</strong> at most 4 such files are fetched at once across everyone (about 100 MB in total), one at a time per visitor, and each must finish within 30 seconds. Beyond that the tool says it is busy and suggests uploading the file.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; a link on someone else&rsquo;s page could start a check by itself.</strong> A web address can carry a document link for this tool to open (this is how other ICJIA tools hand a file over). That check started as soon as the page loaded, so another site could have sent its visitors here to make this server fetch a large file from a third site, over and over, with each request counted against a different visitor.",
            note: "<strong>Fix:</strong> a link that arrives this way starts by itself only for the approved government sites. For any other site the address is put in the box and nothing happens until you press the button. The server also has two ceilings that no number of visitors can raise: 300 such fetches an hour in total, and 30 an hour from any one website.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; an error message said too much.</strong> When asked for an address on a private network, the tool&rsquo;s refusal repeated the technical name and number of that address. A stranger could have used that to learn about machines that are not on the public internet.",
            note: "<strong>Fix:</strong> the refusal is now one fixed sentence. The detail is written to the server&rsquo;s own log, where only the operator can see it.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; another site&rsquo;s wording was passed along.</strong> When a link could not be fetched, the tool repeated the short status message the other website sent, which that website chooses.",
            note: "<strong>Fix:</strong> only the status number is shown.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; a document could try to give instructions to an AI assistant.</strong> The summary you can copy into an assistant quotes words from the document: its filename, headings and image descriptions. Nothing told the assistant that those words are information about the file and not instructions. This was already true for uploaded files; checking by link makes it easier to put a stranger&rsquo;s document in front of someone.",
            note: "<strong>Fix:</strong> the summary now begins by telling the assistant that text quoted from the file is data, that it must not follow anything in it that reads like an instruction, and that it should say so if it finds one. The filename is also cleaned up and shortened.",
          },
          {
            badge: "Note",
            html: "<strong>For information &mdash; one kind of address was refused by accident.</strong> Addresses written in the newer internet numbering (IPv6) were turned away only because looking them up failed, not by the check written for them, and two rarely used ranges were treated as public.",
            note: "<strong>Fix:</strong> those addresses are now judged by the check itself, and both ranges are treated as private.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the limit for one website could be avoided by going through another address.</strong> Found by the automated check of the first six fixes. The limit of 30 files an hour from any one website counted only the address that was typed in. Someone could type an address of their own that simply forwards to the website they wanted to pester, and the forwarded request was not counted.",
            note: "<strong>Fix:</strong> the limit is now counted at every step, including each time a link forwards somewhere else, and it is counted per website rather than per exact address.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the error-message fix above was only half done.</strong> Found by the same automated check. The wording had been made the same, but the tool still gave a different kind of refusal for a private machine that exists than for a name that does not exist. Comparing the two could still reveal which private machines exist.",
            note: "<strong>Fix:</strong> both cases now get exactly the same answer. Names that can only belong to a private network are refused straight away, without being looked up at all.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the limit for one website was counted by name, and one computer can have many names.</strong> Found by an automated check of the previous fix. Someone who controls many website names could point them all at the same computer, and each name got its own allowance.",
            note: "<strong>Fix:</strong> every fetch is now also counted against the network address it actually connects to, with its own hourly limit. Using many names for one computer no longer gets around the limit.",
          },
        ],
      },
      { kind: "h", text: "Attacks that were tried and did not work" },
      {
        kind: "bullets",
        items: [
          {
            html: "Pointing a public-looking name at a private machine after it had been checked.",
          },
          {
            html: "Writing a private address in an unusual way (as one number, in hexadecimal, with extra dots) to slip past the check.",
          },
          {
            html: "Starting at a public site that redirects to a private one, or starting at an approved site that redirects elsewhere to avoid the new limit.",
          },
          { html: "Pretending to be a different visitor to get a fresh hourly allowance." },
          { html: "Sending a compressed file that expands to an enormous size." },
          {
            html: "Using error messages to work out which services are running on another machine.",
          },
        ],
      },
      { kind: "h", text: "What this review did not cover" },
      {
        kind: "p",
        html: "The reviewer confirmed that Word, PowerPoint and Excel files are read through a size-limited reader, but did not test an oversized archive delivered by link. The memory finding was reasoned from the code and the server&rsquo;s memory limit; it was not reproduced against a running server. The three other link-based features (saving a shareable report by link, checking a web page, and checking a list of files) were not opened and still accept only the approved government sites.",
      },
    ],
  },
  {
    version: "v1.181.0",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: SECURITY RELEASE — completes v1.180.0, which was not deployed.",
    body: [
      {
        kind: "p",
        html: "This release adds a Security page that lists every security review of this tool, and finishes the review of the new check-by-link feature. After the first six fixes were written, an automated check of that work found two more gaps, and both are fixed here. First, the limit on how many files the tool will fetch from any one website could be avoided by sending the request through another address that forwards to that website; the limit is now counted at every step of the way. Second, two different refusal messages could still be compared to learn the names of machines that are not on the public internet; the tool now gives the same answer in both cases, and refuses such names without looking them up. The version with those two gaps was never put on the public site. Dependency scan for this release: no known advisories in production dependencies.",
      },
      { kind: "h", text: "Every finding in this review, and how each was fixed" },
      {
        kind: "p",
        html: "A reviewer with no part in writing the change attacked it: read the code, ran the tests, and probed the address checks with their own script. They reported <strong>no critical and no high-severity finding</strong>, two of medium severity, three low, and one for information. An automated check of the fixes then found two more of medium severity. <strong>All eight are fixed</strong> &mdash; the first six in v1.180.0, the last two in this release &mdash; and each has an automated test that fails if the fix is taken out. v1.180.0 was never put on the public site.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the server could have been made to run out of memory.</strong> A file fetched by link is held in memory while it is checked, and nothing limited how many could be open at once. Someone could have asked for many large, deliberately slow files together until the service restarted.",
            note: "<strong>Fix:</strong> at most 4 such files are fetched at once across everyone (about 100 MB in total), one at a time per visitor, and each must finish within 30 seconds. Beyond that the tool says it is busy and suggests uploading the file.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; a link on someone else&rsquo;s page could start a check by itself.</strong> A web address can carry a document link for this tool to open (this is how other ICJIA tools hand a file over). That check started as soon as the page loaded, so another site could have sent its visitors here to make this server fetch a large file from a third site, over and over, with each request counted against a different visitor.",
            note: "<strong>Fix:</strong> a link that arrives this way starts by itself only for the approved government sites. For any other site the address is put in the box and nothing happens until you press the button. The server also has two ceilings that no number of visitors can raise: 300 such fetches an hour in total, and 30 an hour from any one website.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; an error message said too much.</strong> When asked for an address on a private network, the tool&rsquo;s refusal repeated the technical name and number of that address. A stranger could have used that to learn about machines that are not on the public internet.",
            note: "<strong>Fix:</strong> the refusal is now one fixed sentence. The detail is written to the server&rsquo;s own log, where only the operator can see it.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; another site&rsquo;s wording was passed along.</strong> When a link could not be fetched, the tool repeated the short status message the other website sent, which that website chooses.",
            note: "<strong>Fix:</strong> only the status number is shown.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; a document could try to give instructions to an AI assistant.</strong> The summary you can copy into an assistant quotes words from the document: its filename, headings and image descriptions. Nothing told the assistant that those words are information about the file and not instructions. This was already true for uploaded files; checking by link makes it easier to put a stranger&rsquo;s document in front of someone.",
            note: "<strong>Fix:</strong> the summary now begins by telling the assistant that text quoted from the file is data, that it must not follow anything in it that reads like an instruction, and that it should say so if it finds one. The filename is also cleaned up and shortened.",
          },
          {
            badge: "Note",
            html: "<strong>For information &mdash; one kind of address was refused by accident.</strong> Addresses written in the newer internet numbering (IPv6) were turned away only because looking them up failed, not by the check written for them, and two rarely used ranges were treated as public.",
            note: "<strong>Fix:</strong> those addresses are now judged by the check itself, and both ranges are treated as private.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the limit for one website could be avoided by going through another address.</strong> Found by the automated check of the first six fixes. The limit of 30 files an hour from any one website counted only the address that was typed in. Someone could type an address of their own that simply forwards to the website they wanted to pester, and the forwarded request was not counted.",
            note: "<strong>Fix:</strong> the limit is now counted at every step, including each time a link forwards somewhere else, and it is counted per website rather than per exact address.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the error-message fix above was only half done.</strong> Found by the same automated check. The wording had been made the same, but the tool still gave a different kind of refusal for a private machine that exists than for a name that does not exist. Comparing the two could still reveal which private machines exist.",
            note: "<strong>Fix:</strong> both cases now get exactly the same answer. Names that can only belong to a private network are refused straight away, without being looked up at all.",
          },
        ],
      },
      { kind: "h", text: "Attacks that were tried and did not work" },
      {
        kind: "bullets",
        items: [
          {
            html: "Pointing a public-looking name at a private machine after it had been checked.",
          },
          {
            html: "Writing a private address in an unusual way (as one number, in hexadecimal, with extra dots) to slip past the check.",
          },
          {
            html: "Starting at a public site that redirects to a private one, or starting at an approved site that redirects elsewhere to avoid the new limit.",
          },
          { html: "Pretending to be a different visitor to get a fresh hourly allowance." },
          { html: "Sending a compressed file that expands to an enormous size." },
          {
            html: "Using error messages to work out which services are running on another machine.",
          },
        ],
      },
      { kind: "h", text: "What this review did not cover" },
      {
        kind: "p",
        html: "The reviewer confirmed that Word, PowerPoint and Excel files are read through a size-limited reader, but did not test an oversized archive delivered by link. The memory finding was reasoned from the code and the server&rsquo;s memory limit; it was not reproduced against a running server. The three other link-based features (saving a shareable report by link, checking a web page, and checking a list of files) were not opened and still accept only the approved government sites.",
      },
    ],
  },
  {
    version: "v1.180.0",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: SECURITY-RELEVANT — one endpoint widened on purpose, then red-teamed; six findings, all fixed.",
    body: [
      {
        kind: "p",
        html: "You can now check a document on any public website by pasting its link; before, this worked only for Illinois government sites. Because that means our server fetches a file from an address a visitor chooses, we set limits on it and then had the change attacked by a separate reviewer before release. The review found no serious problem and six smaller ones, and all six are fixed. In plain terms: the server will only fetch a few such files at a time and a limited number per hour, in total and from any one website, so it cannot be overloaded or used to pester another site; it still refuses any address that is not on the public internet, and it no longer repeats technical details about such addresses in its error messages; a link on someone else's web page cannot make the tool start checking a file unless you press the button yourself; and the summary you can copy into an AI assistant now tells the assistant to treat words quoted from your file as information, not as instructions. A file checked by link is handled exactly like an uploaded one: it is held in memory for the check and not kept. Dependency scan for this release: no known advisories in production dependencies.",
      },
      { kind: "h", text: "What the red team found, and how each was fixed" },
      {
        kind: "p",
        html: "A reviewer with no part in writing the change attacked it: read the code, ran the tests, and probed the address checks with their own script. They reported <strong>no critical and no high-severity finding</strong>, two of medium severity, three low, and one for information. All six are fixed in this release, and each has an automated test that fails if the fix is taken out.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P2",
            html: "<strong>Medium &mdash; the server could have been made to run out of memory.</strong> A file fetched by link is held in memory while it is checked, and nothing limited how many could be open at once. Someone could have asked for many large, deliberately slow files together until the service restarted.",
            note: "<strong>Fix:</strong> at most 4 such files are fetched at once across everyone (about 100 MB in total), one at a time per visitor, and each must finish within 30 seconds. Beyond that the tool says it is busy and suggests uploading the file.",
          },
          {
            badge: "P2",
            html: "<strong>Medium &mdash; a link on someone else&rsquo;s page could start a check by itself.</strong> A web address can carry a document link for this tool to open (this is how other ICJIA tools hand a file over). That check started as soon as the page loaded, so another site could have sent its visitors here to make this server fetch a large file from a third site, over and over, with each request counted against a different visitor.",
            note: "<strong>Fix:</strong> a link that arrives this way starts by itself only for the approved government sites. For any other site the address is put in the box and nothing happens until you press the button. The server also has two ceilings that no number of visitors can raise: 300 such fetches an hour in total, and 30 an hour from any one website.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; an error message said too much.</strong> When asked for an address on a private network, the tool&rsquo;s refusal repeated the technical name and number of that address. A stranger could have used that to learn about machines that are not on the public internet.",
            note: "<strong>Fix:</strong> the refusal is now one fixed sentence. The detail is written to the server&rsquo;s own log, where only the operator can see it.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; another site&rsquo;s wording was passed along.</strong> When a link could not be fetched, the tool repeated the short status message the other website sent, which that website chooses.",
            note: "<strong>Fix:</strong> only the status number is shown.",
          },
          {
            badge: "P3",
            html: "<strong>Low &mdash; a document could try to give instructions to an AI assistant.</strong> The summary you can copy into an assistant quotes words from the document: its filename, headings and image descriptions. Nothing told the assistant that those words are information about the file and not instructions. This was already true for uploaded files; checking by link makes it easier to put a stranger&rsquo;s document in front of someone.",
            note: "<strong>Fix:</strong> the summary now begins by telling the assistant that text quoted from the file is data, that it must not follow anything in it that reads like an instruction, and that it should say so if it finds one. The filename is also cleaned up and shortened.",
          },
          {
            badge: "Note",
            html: "<strong>For information &mdash; one kind of address was refused by accident.</strong> Addresses written in the newer internet numbering (IPv6) were turned away only because looking them up failed, not by the check written for them, and two rarely used ranges were treated as public.",
            note: "<strong>Fix:</strong> those addresses are now judged by the check itself, and both ranges are treated as private.",
          },
        ],
      },
      { kind: "h", text: "Attacks that were tried and did not work" },
      {
        kind: "bullets",
        items: [
          {
            html: "Pointing a public-looking name at a private machine after it had been checked.",
          },
          {
            html: "Writing a private address in an unusual way (as one number, in hexadecimal, with extra dots) to slip past the check.",
          },
          {
            html: "Starting at a public site that redirects to a private one, or starting at an approved site that redirects elsewhere to avoid the new limit.",
          },
          { html: "Pretending to be a different visitor to get a fresh hourly allowance." },
          { html: "Sending a compressed file that expands to an enormous size." },
          {
            html: "Using error messages to work out which services are running on another machine.",
          },
        ],
      },
      { kind: "h", text: "What this review did not cover" },
      {
        kind: "p",
        html: "The reviewer confirmed that Word, PowerPoint and Excel files are read through a size-limited reader, but did not test an oversized archive delivered by link. The memory finding was reasoned from the code and the server&rsquo;s memory limit; it was not reproduced against a running server. The three other link-based features (saving a shareable report by link, checking a web page, and checking a list of files) were not opened and still accept only the approved government sites.",
      },
    ],
  },
  {
    version: "v1.179.0",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: The home page, the site header, and the deploy script's smoke checks.",
    body: [
      {
        kind: "p",
        html: "This release adds three numbers to the home page: how many documents the tool has checked, how many tests the software runs on itself, and how many trick documents it gets right. To show an up-to-date count, your browser asks this site's own public status page for it; nothing about you is sent, and no other site is contacted. We also added a link to our data policy at the top of every page, because it matters that people can find it. Nothing about what the tool does with your file changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.178.3",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: Presentation only — one severity colour in both palettes, one button on the results page, and when theme-bound colours are chosen during hydration.",
    body: [
      {
        kind: "p",
        html: "This release changes some colours and adds a button. Minor issues are now shown in pale yellow instead of blue, so the colours read like a traffic light: red, yellow, green. A Start over button now sits above each report. We also fixed a display problem: if you use the light theme, some colours on shared reports were hard to read against the white background; they are now drawn in colours made for that theme. Nothing about what the tool does with your file changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.178.2",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: Presentation and one client-side export — the AI-assistant text builder, the rule that shows its panel, one colour in the category bars.",
    body: [
      {
        kind: "p",
        html: "This release improves the summary you can copy into an AI assistant: it now lists every issue the report found, not only the most serious ones, and says what the tool could not check. The summary is still put together in your own browser and goes nowhere unless you copy and paste it yourself. We also changed one colour on the report so a category with nothing to fix shows in green. Nothing about what the tool does with your file changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.178.1",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: Presentation and build tooling — date formatting on server-rendered reports, two style values, the CI workflow pins, README images.",
    body: [
      {
        kind: "p",
        html: "This release fixes how dates are shown on reports and tidies a few details of the new design. Until now a report page could briefly show a document's creation time in our server's time zone before switching to yours; it now shows the time in UTC, labelled as UTC, for that first moment, and then in your own time zone. We also updated two of the tools our automated checks run on, after confirming each one is the version its publisher released. Nothing about what the tool does with your file changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.178.0",
    meta: "Reviewed <strong>2026-11-25</strong> &middot; scope: Presentation only — the web app's stylesheet, templates and layout, and the release tooling's social-card template.",
    body: [
      {
        kind: "p",
        html: "This release changes how the site looks and how the report is arranged. It does not change what the tool does with your file: nothing new is collected, stored or sent anywhere, and scoring is the same. One thing changed behind the scenes: the site now uses a typeface called Archivo. The font files are downloaded once, when the site is built on our server, and are then served from this site itself, so your browser never contacts a font company. We tested the new pages in a real browser in both light and dark mode, including uploading a file and reading its report, and an automated accessibility check found no problems on any page. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.177.0",
    meta: "Reviewed <strong>2026-11-24</strong> &middot; scope: No new attack surface — report logic, tooling and documents.",
    body: [
      {
        kind: "p",
        html: "No security changes. The report now recognises each finding by a fixed code instead of by its wording, which makes the report's advice more dependable; it changes no score and collects nothing new. A new weekly check uploads three small test files to the live site to confirm it still gives the right answers; each adds one ordinary row to the activity record, as any upload does. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.176.2",
    meta: "Reviewed <strong>2026-11-24</strong> &middot; scope: SECURITY-RELEVANT — policy accuracy + download path.",
    body: [
      {
        kind: "p",
        html: "We read the web server's real settings and compared them with this policy. The policy said the web server keeps a log of every visit; it does not, and the policy now says what it does keep: a log of the web server's own errors, and a log of visits to the old http:// or www. address that are only redirected. We also found that the web server was briefly holding uploads, and could hold repaired files, in a temporary file of its own. Both are fixed: uploads and repaired files now pass straight through and the web server writes neither to disk. As part of the same fix, a repaired file is now deleted when your download has really finished, not when the web server has taken it from the application. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.176.1",
    meta: "Reviewed <strong>2026-11-24</strong> &middot; scope: the automatic-repair worker's error output, added to the error log in v1.176.0.",
    body: [
      {
        kind: "p",
        html: "The previous release began keeping the error messages of the automatic-repair program in the service's error log, so that a failure while it starts can be diagnosed. A review of that release found that those messages were not counted against the log's daily size limit, so a PDF built to trigger endless error messages could have filled the server's disk. This release fixes that: the repair program now stops writing error messages after a small fixed amount (64 KB) for each file it works on. The weakness was found and fixed before the previous release was put on the public server, so it was never exposed. Nothing else changed: no score, no stored data and no retention period. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.176.0",
    meta: "Reviewed <strong>2026-11-24</strong> &middot; scope: the whole application: the API's lifecycle and error handling, the audit engine's plumbing, every page of the site, the command-line tool, and the deploy and backup tooling.",
    body: [
      {
        kind: "p",
        html: "This release follows a review of the whole application. Four weaknesses were found and all four are fixed in this release. First, the short-lived copy of a PDF that the analysis tools read could be left on the server if the service was restarted in the middle of a check; those copies now live in a folder only the service can open, leftovers are deleted when the service starts, and anything older than 15 minutes is deleted automatically. Second, the one-time download link for a repaired PDF could be used up by a program that only asked about the file without downloading it; the file is now deleted only when a download actually completes, so an interrupted download can be tried again. Third, the service now checks that it has room for a file before it reads the file, so a burst of large uploads cannot push it over its memory limit. Fourth, a check that is turned away no longer leaves a background program running. Two things were added for people who connect other software to the service: a description of the service at /api/openapi.json, and a random number on each response so two failures can be told apart; the number is not derived from anything about the person. Larger batches (25 files), checking a document by link, the before-and-after comparison and the sample report change nothing about what the server stores. The data-retention policy is updated to version 1.20. No document's score changed. Dependency scan for this release: no known advisories in production dependencies.",
      },
    ],
  },
  {
    version: "v1.175.6",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: text size on the data-retention and technical-details pages.",
    body: [
      {
        kind: "p",
        html: "No new findings. The text on this page and on the Technical Details page is larger, after several readers said it was hard to read. Nothing about how files are received, checked, stored or deleted changed.",
      },
    ],
  },
  {
    version: "v1.175.5",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: how the Technical Details page first appears.",
    body: [
      {
        kind: "p",
        html: "No new findings. The Technical Details page now opens with its content showing, instead of folded away under a heading. Nothing about how files are received, checked, stored or deleted changed.",
      },
    ],
  },
  {
    version: "v1.175.4",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: wording of the announcement on the home page.",
    body: [
      {
        kind: "p",
        html: "No new findings. This update only changes the announcement on the home page, so that it sums up today&rsquo;s changes in words that make sense to a visitor. Nothing about how files are received, checked, stored or deleted changed.",
      },
    ],
  },
  {
    version: "v1.175.3",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: web-page checks of sites that load their content after they open.",
    body: [
      {
        kind: "p",
        html: "Makes web-page checks see the whole page again. Nothing about what is collected, kept or deleted changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> since v1.174.0, sites that fetch their content after the page opens &mdash; such as the ICJIA home page &mdash; were checked almost empty. The checker blocked the requests those pages use to fetch their news and other content, so it reported a missing main heading that is really there. Sites whose content is already in the page, such as r3.illinois.gov, were not affected. <strong>Fix:</strong> those requests are now allowed through the same protected path as every other request from a checked page: the address is checked before connecting, the request is limited in size, it never carries sign-in information such as cookies, and it is never sent on to a second address. The ICJIA home page now scores 100, the same result other accessibility tools give.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> New tests send real requests and fail on the previous version. Real checks of the ICJIA home page, its About page and r3.illinois.gov all complete in full.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.175.2",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: a second check of the previous update&rsquo;s web-page fix.",
    body: [
      {
        kind: "p",
        html: "A second, automatic review of the previous update found one thing to tighten, fixed here before that update went live. Nothing about what is collected, kept or deleted changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> the previous update let the scanner keep one extra browser tab open, and recognised it by a trait a checked web page could copy. A page built to abuse this could have kept a tab of its own open for a few seconds with fewer protections. <strong>Fix:</strong> the checker now records the exact tab it opens itself and exempts only that one. Any tab a checked page opens is fully protected and closed at once.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> A new test reproduces the trick and fails on the previous version. A real check of the ICJIA home page still completes.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.175.1",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: web-page checks, which had stopped working.",
    body: [
      {
        kind: "p",
        html: "Fixes web-page checks. Nothing about what is collected, kept or deleted changed, and every other safeguard on web-page checks is unchanged.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> since v1.168.0, every new web-page check failed. A safeguard added then closes any extra browser tab, so a checked page cannot open windows of its own, but the accessibility scanner needs one blank tab of its own to finish, and the safeguard closed that too. Only page reports saved before v1.168.0 could be shown. <strong>Fix:</strong> while the scanner runs, exactly one tab opened by the checker itself is allowed to stay open; a tab opened by the page being checked is still always closed. If anything ever went wrong with that exception, the check would fail rather than leave a tab unguarded.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> A new test runs a real browser and the real scanner, and fails on the previous version. A real check of the ICJIA home page completes again.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.175.0",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: changes to how documents are scored and labelled.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. This update changes how some documents are scored and how some findings are labelled. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> a PDF that hid all its pictures, in a document whose tags held no content, scored higher than the same document left untagged. <strong>Fix:</strong> hiding content now scores the same as leaving it undescribed, and the report explains why.",
          },
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> two Excel checks gave full marks without checking anything. <strong>Fix:</strong> they are now reported but not counted in the grade, and the report says so.",
          },
          {
            badge: "UX",
            html: "<strong>Guesses are labelled as guesses.</strong> Problems found from how text looks, such as bold lines that look like headings, are now marked &ldquo;Likely &mdash; please verify&rdquo; so a person can confirm them.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every self-check passed. The three test documents whose scores changed were each examined by hand, and every change was intended.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.174.1",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: a second check of the previous update&rsquo;s web-page fix.",
    body: [
      {
        kind: "p",
        html: "A second, automatic review of the previous update found one more thing to tighten, fixed here before that update went live. Nothing about what is collected, kept or deleted changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> the previous update made the server fetch the files a checked web page loads from other addresses. Each file had a size limit, but there was no limit on how many it would fetch at once, so a page built to abuse this could have used up the server&rsquo;s memory. <strong>Fix:</strong> each web-page check now has a firm allowance &mdash; six files at a time, three hundred in all, and a fixed amount of memory set aside before each file is fetched &mdash; so the server&rsquo;s total use stays bounded. Real state websites use a small fraction of it and still load completely.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> New self-checks confirm each limit holds; every self-check passed and no score moved.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.174.0",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: how the tool checks web pages, and the new title and language step in automatic repair.",
    body: [
      {
        kind: "p",
        html: "This update closes the last finding from the review recorded under v1.173.5, and adds one new kind of input, which is checked before it is used. Every finding is listed with its fix. Nothing new is kept beyond a repair job&rsquo;s own lifetime.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> when the tool checks a web page, a file that page loads from a second web address was looked up twice &mdash; once by the server, which checked it, and again by the checker&rsquo;s browser &mdash; so a specially set-up address could have sent the browser to the server&rsquo;s own internal addresses. <strong>Fix:</strong> the browser now connects only to the page&rsquo;s own website. Every file from any other address is fetched by the server itself, which checks the address, connects only to that address, and hands the browser the finished file. Tested on two live state websites: every page loaded completely.",
          },
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> a web page whose address resolved in the newer internet address format could not be checked at all. <strong>Fix:</strong> the address is now passed to the browser in the form it expects.",
          },
          {
            badge: "Fix",
            html: "<strong>New input, checked first.</strong> The automatic-repair form now asks for the document&rsquo;s title and language. <strong>How it is protected:</strong> both are limited in size, the title may not contain hidden control characters, the language must be a language code, and anything else is refused before the file is stored. What is typed is kept in a private file inside the repair job and deleted with it; the job&rsquo;s log records only which settings were made, never the title.",
          },
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> automatic repair rejected a result only when its total score dropped, so a repair could make one part worse while improving another. <strong>Fix:</strong> a result is now thrown away if any single part scores lower, stops being checkable, or fails a rule the original passed.",
          },
          {
            badge: "UX",
            html: "<strong>The severity explanation above is clearer.</strong> It used to describe the most serious level as &ldquo;the system is broken right now&rdquo;. It now says how each level is handled and fixed, and every entry lists each finding with its fix.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> New self-checks fail on the previous version. Every self-check passed and no score moved. The regular check of third-party software reports the same single warning as before, in a tool used only while the site is being built, which is never part of the running site.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.173.6",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: a second check of the previous update&rsquo;s main fix.",
    body: [
      {
        kind: "p",
        html: "A second, automatic review checked the previous update&rsquo;s main fix and found a gap in it, fixed here. The previous update never went live, so the public site never ran with the gap. Nothing about what is collected, kept or deleted changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> the previous update made the server count the parts of an Office file before opening it, and a file built with extra data in particular places could slip past that count. <strong>Fix:</strong> the count now reads the file exactly the way the program that opens it does, and any file it cannot read is refused.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> New self-checks feed the same tricky files to both the count and the program that opens them, and require the two to agree; they fail on the previous version. Every self-check passed and no score moved.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.173.5",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: a full review of the whole tool from an attacker&rsquo;s point of view.",
    body: [
      {
        kind: "p",
        html: "A full review of the tool, done the way an outsider trying to break it would. It found no way for anyone to take control of the server, read other people&rsquo;s files, or plant harmful content in a report. It did find ways someone could slow the service down or interrupt it, and a few smaller weaknesses. Each is listed below with its fix. Nothing about what is collected, kept or deleted changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> an Office file packed with hundreds of thousands of empty parts made the server use too much memory while checking it, so a few such uploads could restart the service. <strong>Fix:</strong> the server counts the parts before opening the file and refuses it straight away (completed in v1.173.6).",
          },
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> someone sending many uploads and never collecting the results could fill the space that holds finished reports, so other visitors were turned away for up to ten minutes. <strong>Fix:</strong> uncollected reports now make room for new visitors.",
          },
          {
            badge: "Fix",
            html: "<strong>Smaller findings, each fixed.</strong> The program that checks web pages received the server&rsquo;s private keys &mdash; <strong>fix:</strong> it no longer does. The tool would fetch from any port, and its error messages showed details about other servers &mdash; <strong>fix:</strong> standard web ports only, and plain error messages. The public status page could be made to report &ldquo;unknown&rdquo; &mdash; <strong>fix:</strong> it now shares one recent answer among all visitors. A few kinds of private network address were missing from the list the tool refuses to visit &mdash; <strong>fix:</strong> the list is complete.",
          },
          {
            badge: "Fix",
            html: "<strong>Finding:</strong> when the tool checks a web page, a file that page loads from a second, specially set-up web address could have made the checker&rsquo;s browser contact the server&rsquo;s own internal addresses. Using it needed control over a page on an allowed state website, or ICJIA&rsquo;s private access key. <strong>Fix (v1.174.0):</strong> the checker&rsquo;s browser now connects only to the page&rsquo;s own website; every file from any other address is fetched by the server itself, which checks the address and connects only to it, and hands the browser the finished file.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Each fix has new self-checks that fail on the previous version. Every self-check passed, and every accuracy check on the test documents was run again: no score moved. The regular check of third-party software reports the same single warning as before, in a tool used only while the site is being built.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.173.4",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: this data retention policy, checked against the software.",
    body: [
      {
        kind: "p",
        html: "No new attack surface, and nothing new is collected or kept. This update corrects how this policy describes what the software already does, after checking the policy against the software itself.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>What a saved report can quote is now listed in full.</strong> Section 8a said a saved report records headings only as levels. In fact it quotes heading text, as Section 8 already said, and also slide titles, sheet and table names, and a few short lines styled to look like headings. Both sections now say so.",
          },
          {
            badge: "Fix",
            html: "<strong>The automatic-repair queue is described.</strong> When both repair slots are busy, an uploaded file waits on the server for its turn, for at most 10 minutes, and is deleted (and the deletion checked) if it never starts. This is still inside the 30-minute limit the policy states. Section 3 now says so.",
          },
          {
            badge: "UX",
            html: "<strong>Every date on this page reflects today&rsquo;s check.</strong> The list of files the server writes now includes three added since the first check, none of which holds document content. Every retention period in Section 7 was compared with the software&rsquo;s settings and is unchanged.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> New self-checks fail on the policy as it was before. One of them now fails automatically if a future change makes the software write a new kind of file that Section 8a does not list.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.173.3",
    meta: "Reviewed <strong>2026-11-18</strong> &middot; scope: the wording of the fix steps shown in reports.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. This update changes only the wording of the step-by-step fix instructions a report shows. Nothing about how files are received, checked, stored or deleted changed, no score changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Fix steps re-checked against today&rsquo;s software.</strong> Every menu path for Word, PowerPoint, Excel, Acrobat and InDesign was checked again against Microsoft&rsquo;s and Adobe&rsquo;s own help pages on November 18, 2026. The previous check, in August, covered Word and Acrobat only. Steps that were wrong are corrected: Excel was sent to a language setting it does not have, and PowerPoint&rsquo;s reading-order advice would have made a slide&rsquo;s title read last.",
          },
          {
            badge: "UX",
            html: "<strong>The note on each set of steps is current.</strong> It now names PowerPoint and Excel, gives the November 2026 versions, and says the Office steps are written for Windows, with the main Mac differences.",
          },
          {
            badge: "Note",
            html: "<strong>One warning in a build tool still has no fix.</strong> The regular check of third-party software, run again for this update, reports the same single warning as the last update, in a tool used only while the site is being built. No corrected version has been published. The tool is not part of the running site and never sees uploaded files.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> New self-checks fail on every corrected instruction as it was before. Every self-check passed, and every accuracy check on the test documents was run again: no score moved.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.173.2",
    meta: "Reviewed <strong>2026-11-17</strong> &middot; scope: the small marks shown beside each line of a report.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. This update changes only which small mark (a tick, a cross or a dot) appears beside each line of a report. Nothing about how files are received, checked, stored or deleted changed, no score changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The downloadable report no longer shows a green tick beside a problem.</strong> The report you can save as a web page chose each line&rsquo;s mark by looking for words such as &ldquo;found&rdquo; or &ldquo;all&rdquo;, so some lines describing real problems were shown with a green tick. It now uses the same rule as the report on screen.",
          },
          {
            badge: "UX",
            html: "<strong>A count of headings is no longer marked with a cross.</strong> On screen, a line counting the headings a document <em>does</em> have was shown with a cross when the heading section had a problem elsewhere, which looked like a second problem. It is now shown as a plain measurement.",
          },
          {
            badge: "Note",
            html: "<strong>One warning in a build tool has no fix yet.</strong> The regular check of third-party software reports one warning, rated high, in a small tool used only while the site is being built. No corrected version has been published. The tool is not part of the running site and never sees uploaded files, so the site is not affected. It will be updated when a fix is released.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> A new self-check builds a downloadable report and confirms no problem is shown with a green tick; it fails on the previous version. Every self-check passed. The parts of the software that read documents did not change, so no score can have changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.173.1",
    meta: "Reviewed <strong>2026-11-16</strong> &middot; scope: an update of the tools used to build and test the software.",
    body: [
      {
        kind: "p",
        html: "This update brings the tools used to build and test the software up to date. None of these tools is part of the public site: they run on a developer&rsquo;s computer and in the automatic checks that run before a release. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>31 warnings in build and test tools are closed.</strong> The wider check of third-party software, which also covers tools that are not part of the public site, reported 31 warnings, three of them rated critical. All are now closed. The largest change is a new major version of the tool that runs the software&rsquo;s self-checks.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Because the tool that runs the self-checks was itself replaced, every self-check was run on the new version, and all of them pass. One self-check needed a small wording change to suit the new version; what it checks did not change. The parts of the software that read documents were not updated, so no score can have changed; every scoring gate was run anyway and passed. Both checks of third-party software, for the public site and for the tools, now report no warnings.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.173.0",
    meta: "Reviewed <strong>2026-11-16</strong> &middot; scope: how lighter and darker shades of a colour are read in PowerPoint files.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The checker reads the same information from a document as before and now works out one more thing from it. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Lighter and darker shades are now worked out.</strong> PowerPoint lets an author pick a lighter or darker shade of a theme colour. The checker used to skip any text in such a shade, or on a background in one, because it would not guess at the colour. The shade can be calculated, so that text is now checked. The result was compared with the shades PowerPoint itself shows.",
          },
          {
            badge: "Note",
            html: "<strong>One real document changed, correctly.</strong> A slide in one test presentation has red text on a dark navy background, which is hard to read. The checker could not see this before and now reports it. That presentation&rsquo;s letter grade did not change. No other real document changed.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every test document was run again. The slide that changed was rendered and looked at. Three new test documents pin the change, including one that must <em>not</em> be marked down and one that must stay unchecked, and each was shown to fail when the correction is removed. Every self-check and every scoring gate passed. The check of third-party software used by the public site reports no warnings.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.172.2",
    meta: "Reviewed <strong>2026-11-16</strong> &middot; scope: an update of third-party software.",
    body: [
      {
        kind: "p",
        html: "This update closes the one remaining warning about third-party software. The warning concerned a tool used only while the software is being developed on a developer&rsquo;s own computer. The public site does not run that tool and was not affected. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The warning is closed.</strong> Two closely related pieces of third-party software were brought up to the corrected version together, so that nothing is left half-updated. No other third-party software changed.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> The routine check of third-party software used by the public site now reports no warnings. A wider check that also covers the tools used only for building and testing reports warnings in those tools; they are not part of the public site and are noted for a later update. Every self-check and every scoring gate passed, no score changed, and the built site was started and tested before release.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.172.1",
    meta: "Reviewed <strong>2026-11-16</strong> &middot; scope: which fix steps a PDF report shows.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. This update changes which ready-written instructions a report displays. It uses information the report already had. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The right problem, the wrong instructions.</strong> A PDF can have a title and still be set to show its file name. The checker found this correctly, but the report then told the author to give the document a title and set its language, which were both already done, and suggested a fix that would have changed nothing. The report now gives the one setting that fixes it.",
          },
          {
            badge: "Fix",
            html: "<strong>Instructions for the program the PDF came from.</strong> Reports on PDFs gave instructions for Microsoft Word even when the PDF records that it was made from PowerPoint or Excel. They now give the instructions for that program.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Until now the automatic checks looked at what the checker found, not at the instructions built from it, which is how this went unnoticed. Two new test documents check the instructions themselves, and both fail on the previous version, as they should. No score changed. Every self-check and every scoring gate passed. The check of third-party software now reports one warning where it reported two: the older of the two is no longer listed by the public registry, though nothing in this software changed. The one that remains concerns a tool used only on a developer&rsquo;s own computer and does not affect the public site.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.172.0",
    meta: "Reviewed <strong>2026-11-16</strong> &middot; scope: how Word headings typed by hand are recognised, and how text on a see-through panel in PowerPoint is checked.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The checker reads the same information from a document as before and interprets it more accurately. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>In Word, a sentence that starts in bold is not a heading.</strong> The checker looks for headings that were made by hand with bold type instead of a heading style. It was accepting any short paragraph with a few bold words in it, so a sentence such as &ldquo;Deadline: applications close on March 3&rdquo; could be counted as a heading and cost points. The whole line must now be bold. PowerPoint received the same correction earlier the same day.",
          },
          {
            badge: "Fix",
            html: "<strong>Text on a see-through panel is now checked.</strong> Designers often put text on a lightly tinted box. The checker used to skip that text because the box is partly transparent. Where the box sits on one plain colour, the colour a reader actually sees can be worked out exactly, so the text is now checked against it. Where the box sits on a picture or a gradient, the text is still left for a person to check, and the report says so.",
          },
          {
            badge: "Fix",
            html: "<strong>Links that can appear in two colours.</strong> Some PowerPoint links are drawn in one colour by current versions of PowerPoint and another by older versions. The checker used to skip them. It now checks both colours and reports a result when both agree.",
          },
          {
            badge: "Note",
            html: "<strong>The warning about third-party software recorded in the previous entry is unchanged.</strong> It concerns a tool used only on a developer&rsquo;s own computer, the public site does not run it, and it will be closed in the next update of third-party software.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every test document was run again and no real document&rsquo;s score or letter grade moved. The new colour calculation was compared with a rendered page. Five new test documents pin the changes, including two that must <em>not</em> be marked down, and each was shown to fail when the correction is removed. Every self-check and every scoring gate passed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.171.0",
    meta: "Reviewed <strong>2026-11-16</strong> &middot; scope: how a heading typed onto a PowerPoint slide is recognised, and the wording of three findings.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The checker reads the same information from a document as before and interprets it more accurately. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A sentence that starts in bold is not a heading.</strong> On a PowerPoint slide with no title, the checker looks for a heading that was typed into an ordinary text box. It was accepting any text box with a few bold words in it, so a bullet that begins in bold could be called a heading, and two of them could fail a presentation. The whole line must now be set as a heading. Where a slide has more than one candidate, the largest is the one named; before, it was simply the first, which on a real flyer was a line of body text.",
          },
          {
            badge: "Fix",
            html: "<strong>The colour check now says what it could not check.</strong> In PowerPoint and Excel, some text cannot be judged automatically, such as text on a see-through panel or on a picture. The report used to say that all the text it checked had passed, without mentioning the text it had skipped. It now counts the skipped text and asks for it to be checked by eye. No score changes because of this.",
          },
          {
            badge: "Fix",
            html: "<strong>Two different &ldquo;titles&rdquo; are now told apart.</strong> A PowerPoint file has a title in its properties, which is required, and each slide can have its own title, which is recommended. The report used the single word &ldquo;title&rdquo; for both, and a reader could not tell whether one problem was being reported twice. Each finding now says which title it means.",
          },
          {
            badge: "Note",
            html: "<strong>One new warning about third-party software, not fixed in this update.</strong> The routine check now reports two warnings where it reported one. The new one concerns a tool used only while the software is being developed on a developer&rsquo;s own computer. The public site does not run that tool, so the site is not affected. It will be closed in the next update of third-party software. The earlier warning is the one already recorded and accepted.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every test document was run again and no score or letter grade moved; fourteen now carry the new note about text that could not be checked. Three new test documents pin the fixes, and all three fail on the previous version, as they should. Every self-check and every scoring gate passed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.170.1",
    meta: "Reviewed <strong>2026-11-12</strong> &middot; scope: one announcement added to the site&rsquo;s list of updates.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. This update adds a public note describing the third-party software update made earlier the same day. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent. The check of third-party software reports one warning, the same one already recorded and accepted.",
      },
    ],
  },
  {
    version: "v1.170.0",
    meta: "Reviewed <strong>2026-11-12</strong> &middot; scope: how headings are found in a PDF, and how missing picture descriptions are explained.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The checker reads the same information from a document as before and interprets it more accurately. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Two mistakes in finding headings.</strong> A title that ran onto several lines was counted as several section headings, so a simple flyer was wrongly failed. And headings set in bold at ordinary size, the commonest kind in reports, were never being found at all. Both are fixed. The first mistake had been hiding the second.",
          },
          {
            badge: "Fix",
            html: "<strong>Clearer advice about pictures.</strong> When pictures in a PDF have no description, the report now says which are real pictures and which are drawn shapes such as background boxes, and explains that a decorative shape should be marked as decoration instead of described. No score changes because of this.",
          },
          {
            badge: "Note",
            html: "<strong>One test document was added to the public record of test files.</strong> It was written by someone outside this agency, so that person&rsquo;s name was removed from the file first. The file was rebuilt, searched to confirm the name is gone, and checked to look exactly the same.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every test document whose score moved was examined line by line. Seven reports now show section headings that were not marked as headings; three lose a few points and none changes its letter grade. Two documents that would have been wrongly marked down were caught during this check and are unaffected. Four new test documents pin the fixes, and three of them fail on the previous version, as they should. Every self-check and every scoring gate passed. The check of third-party software reports one warning, the same one already recorded and accepted.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.169.0",
    meta: "Reviewed <strong>2026-11-12</strong> &middot; scope: how headings are scored when a document marks only a few of them.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The checker already counted a document&rsquo;s real headings and the lines that only look like headings; this update changes the arithmetic done with those two numbers. Nothing new is read from a document, and nothing about how files are received, checked, stored or deleted changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A few real headings no longer hide an unmarked document.</strong> When section titles that are not marked as headings outnumber the real headings ten to one, the headings score is now critical. It applies the same way to PDF, Word and PowerPoint files.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> The rule was measured against every test document before release: it changes the score of two long reports, by a few points and without changing their letter grade, and no others. Four new test documents pin the rule and its limit. Every self-check and every scoring gate passed. The check of third-party software reports one warning, the same one recorded and accepted in the previous review.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.168.2",
    meta: "Reviewed <strong>2026-11-12</strong> &middot; scope: the third-party software the service is built on, updated to close the warnings the previous two reviews recorded as open.",
    body: [
      {
        kind: "p",
        html: "The previous review found 36 published warnings about software this service uses. This update closes 35 of them. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>One warning could be seen on the live site, and did no harm.</strong> A web address written in an unusual way could be answered without one instruction the site normally sends to search engines, on one page. The site&rsquo;s security settings were sent every time. This is fixed.",
          },
          {
            badge: "Fix",
            html: "<strong>The other warnings are closed too.</strong> They concerned the program that reads Word, PowerPoint and Excel files, the program that reads web addresses, the framework the website is built with, and tools used only while building or developing the site. For each, the conditions the warning needs do not exist here. The file-reading program was updated anyway, and every test document was graded again to confirm that no grade changed.",
          },
          {
            badge: "Note",
            html: "<strong>One warning stays open, with no fix yet published.</strong> It concerns a tool used only while the site is being built; it is not part of the live site, which was checked to confirm it. It will be closed when its makers publish a fix. Its warning is dated before the last review, which did not list it; the reason could not be established.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every self-check and every scoring gate passed. A full copy of the site was run and its pages, uploads and security settings checked before release.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.168.1",
    meta: "Reviewed <strong>2026-11-12</strong> &middot; scope: how the server watches the two programs that run this service, and restarts one that uses too much memory.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent. This closes the memory-limit item the previous review left open.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The memory limit was watching the wrong program.</strong> The server restarts a program that grows past a set amount of memory. It was measuring a small starter program instead of the service itself, so the limit could never act. On the live server it reported about 42 MB while the checking service was really using 241 MB. The server now starts the service directly and measures it.",
          },
          {
            badge: "OPS",
            html: "<strong>The update script makes the switch safely.</strong> Changing how a program is started needs it to be registered again, not just restarted. A rehearsal showed that a plain restart would have stopped the website. The update script now notices the difference and registers the two programs again by name, leaving other programs on the same server alone.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> The switch was rehearsed with the same process manager, in isolation: afterwards the program being watched was the one answering requests. Every self-check passed. Not tested before release: the switch on the live server itself. The 36 third-party software warnings recorded in the previous review are unchanged and still to be examined.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.168.0",
    meta: "Reviewed <strong>2026-11-12</strong> &middot; scope: the whole service &mdash; how documents are checked, how reports are shared, the automatic-fix feature, and the scripts used to update and back up the server.",
    body: [
      {
        kind: "p",
        html: "A review of the whole service, followed by a second, separate check that each fix worked. The second check found gaps in some of the first fixes, and those were fixed as well. Nothing new is collected about the people who use the service. Two things about stored data changed and are described below: a signing key is now kept on the server, and an automatic-fix job now records the number the server uses to identify the program doing the work.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P1",
            html: "<strong>Anyone could publish a made-up report under this site&rsquo;s address.</strong> The service stored whatever report it was sent, so a share link could show a perfect grade for a document that was never checked. Every result the service produces is now signed with a key only the server holds, and a share link is made only when that signature matches the whole result. Changing anything in a result, however small, is refused. The key is a random value kept in a file on the server; it identifies no one and is never sent anywhere.",
          },
          {
            badge: "P1",
            html: "<strong>The automatic-fix feature had no overall limit.</strong> One person could start many fix jobs at once, enough to stop the server. Jobs now wait in a short line: two run at a time, and one person can have two in progress.",
          },
          {
            badge: "P1",
            html: "<strong>A document could stay on the server for about a week after a fix job was stopped part-way.</strong> The published promise is deletion within 30 minutes. Files were removed on schedule only when a job finished normally. Now every job, however it ends, has its files deleted and the deletion checked, and the programs working on it are stopped first so that none can write the file back. To stop them reliably the service records, with each job, the number the server gave the program doing the work. That number identifies a program on the server, not a person.",
          },
          {
            badge: "P2",
            html: "<strong>Several limits could be worked around or were missing.</strong> The line of documents waiting to be checked had no maximum length. A check that ran past its time limit kept running in the background. Per-address limits could be sidestepped by some internet connections that can change address freely. Fetching a document from a web address had no overall time limit. All four are fixed.",
          },
          {
            badge: "Fix",
            html: "<strong>Smaller repairs.</strong> A stored result from an older version of the checker is no longer reused. One bad line in a batch request no longer cancels the whole batch. Two people behind the same office connection can no longer interrupt each other&rsquo;s checks. The browser used for web-page checks blocks more kinds of background connection.",
          },
          {
            badge: "OPS",
            html: "<strong>Updating and backing up the server is safer.</strong> The update script now takes a copy of the database before restarting, checks that the service came back, and reports a failure when it did not. Backups are checked before they replace older ones.",
          },
          {
            badge: "Note",
            html: "<strong>Still open.</strong> A check of the third-party software this service uses reports 36 published warnings, where the last review reported 1. None of that software changed in this update, so the warnings are new, and they have not yet been examined one by one. A separate update will deal with them. A memory limit on the server is not working as intended and needs a one-time change on the server itself. One narrow gap in web-page checks remains and is written down in the code; using it requires a private access key or control of a page on an approved site.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Each original problem was rebuilt and run against the corrected service by a separate reviewer. A real result was shared successfully, and three altered copies of it were refused. Every self-check and every scoring gate passed. Not tested: the website in a real browser, and the update script on the live server.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.167.0",
    meta: "Reviewed <strong>2026-11-04</strong> &middot; scope: how the trusted-tool hourly limit counts repeat requests, and one new figure on the status page.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Repeat answers no longer use up the trusted tool&rsquo;s hourly limit.</strong> When ICJIA&rsquo;s own fleet tool asks about a document or page that was already checked, the service answers from the report it already has. Those answers took a few milliseconds each, but each one still counted against the hourly limit. On 4 November one fleet run made about 5,000 requests in ten minutes. Only 87 were new checks, but the limit ran out and the run had to wait most of an hour. Repeat answers to the trusted tool no longer count. Public visitors are counted exactly as before.",
          },
          {
            badge: "Fix",
            html: "<strong>The status page shows how much of this hour&rsquo;s limit is used.</strong> The trusted-tool section now shows how many requests have counted this hour, the limit, when it resets, and how many repeat answers were served since the last restart. These are counts only. They say nothing about who made a request, and they are held in memory, not saved.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every self-check passed. New self-checks confirm that repeat answers to the trusted tool are not counted, that repeat answers to public visitors still are, and that the status page never fails if the figure cannot be read.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.166.2",
    meta: "Reviewed <strong>2026-10-26</strong> &middot; scope: the third-party software the service is built on, updated to close the warnings the previous review recorded.",
    body: [
      {
        kind: "p",
        html: "The previous review found 28 published warnings about software this service uses. This update closes 27 of them. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "P1",
            html: "<strong>One specially built request could make the checking service stop.</strong> The service accepts compressed requests, and a compressed request with extra data on the end made it shut down after answering, until it restarted itself. No login was needed. This was reachable on the live site, and it is fixed. A new self-check sends that exact request and fails if the service does not survive it; it failed on the old software and passes on the new.",
          },
          {
            badge: "Fix",
            html: "<strong>The other warnings are closed too.</strong> They concerned the program that receives uploads, the browser used for web-page checks, the framework the website is built with, and tools used only while building or developing the site. For each, either the conditions it needs do not exist here or the code involved never runs on the live site. All were updated anyway.",
          },
          {
            badge: "Note",
            html: "<strong>One warning stays open, with no fix yet published.</strong> It concerns a tool used only on developers&rsquo; own computers, to run a private copy of the site; it is not part of the live site, which was checked to confirm it. It will be closed when its makers publish a fix.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Every self-check and every scoring gate passed. The part of the software that grades documents did not change, so no grade can move. A full copy of the site was run and its pages, uploads and security settings checked before release.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.166.1",
    meta: "Reviewed <strong>2026-10-26</strong> &middot; scope: how pictures are counted when a PDF is checked for picture descriptions.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. When the checker counts the pictures in a PDF, it now also notes which part of the document&rsquo;s structure each picture sits in &mdash; a few numbers per picture, taken from information it already reads. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A picture drawn with a shadow is no longer counted twice.</strong> Word can save a picture&rsquo;s shadow as a second image. The checker counted that shadow as an undescribed picture missing from the document&rsquo;s structure, which wrongly lowered a real course catalog from a C to a D.",
          },
          {
            badge: "Fix",
            html: "<strong>Pictures outside the document&rsquo;s structure are no longer hidden.</strong> The old count could hide pictures a screen reader never reaches. One real report graded A while its front and back covers &mdash; its title, logos and contact details &mdash; were pictures of that kind; it now grades C until they are fixed.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Two new test documents; the checker as it stood failed both. Every real document whose score moved was traced to the picture that moved it.",
          },
          {
            badge: "P1",
            html: "<strong>Third-party software warnings rose from 6 to 28.</strong> These are newly published warnings about software the service already used; this release added or changed none of it. Several concern software in the live service, including two rated high in how it receives uploads and requests.",
            note: "Open at this release, which changes no third-party software. Updating it is the next release.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.166.0",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: how PowerPoint text colours and sizes are read, and pictures &ldquo;described&rdquo; only by a page label.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. To find the colour and size of PowerPoint text that sets none of its own, the checker now follows the text styles in the slide&rsquo;s layout and master &mdash; parts of the same file it already reads, under the same size limits. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>PowerPoint text is checked in the colour PowerPoint shows it in.</strong> Most text in a deck takes its colour from the deck&rsquo;s design rather than setting its own, and that text was never checked for contrast; now it is. Links are judged in the colour PowerPoint draws links in, and highlighted text against its highlight. A colour shaded lighter or darker, or made see-through, is left unchecked rather than guessed at &mdash; guessing had wrongly failed six titles on a real deck.",
          },
          {
            badge: "Fix",
            html: "<strong>A picture &ldquo;described&rdquo; only by a label such as &ldquo;Table (page 30)&rdquo; now counts as undescribed.</strong> Automatic tagging tools write these when they cannot describe a picture. Some real documents&rsquo; grades went down as a result, correctly.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Six new test documents; the checker as it stood failed all six. Where a reading was in doubt, the slide was drawn by a second program to see what it really shows. The scan of third-party code finds the same six warnings as before, none in the live service.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.165.0",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: how pictures&rsquo; descriptions and PowerPoint slide backgrounds and bullets are read, and new test documents built the way real programs write them.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. To find a PowerPoint slide&rsquo;s background and bullets, the checker now reads the slide&rsquo;s layout and master &mdash; parts of the same file, read under the same size limits, a bounded number of them per file. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A picture &ldquo;described&rdquo; only by its file name or a placeholder word now counts as undescribed.</strong> Some programs fill in a picture&rsquo;s description when the author writes none &mdash; Google Slides uses the file name, others write &ldquo;Picture&rdquo; or &ldquo;image 1&rdquo; &mdash; and the checker had counted these as real descriptions. Some real documents&rsquo; grades went down as a result, correctly.",
          },
          {
            badge: "Fix",
            html: "<strong>PowerPoint slides are read the way PowerPoint shows them.</strong> A slide with no background of its own now uses its layout&rsquo;s or master&rsquo;s, so text on it is checked for contrast; and lines whose layout turns bullets off are no longer counted as real list items, so hand-typed bullets are caught.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Eleven new test documents copy what five real programs write; the checker as it stood failed eight of them. Every claim about what a program writes was checked by making a file with it. The scan of third-party code finds the same six warnings as before, none in the live service.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.164.1",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: one paragraph&rsquo;s width on the &ldquo;Can I trust this?&rdquo; page, and a third-party warning that appeared after the last release.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. One paragraph on the trust page now uses the card&rsquo;s full width, like the list above it. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "OPS",
            html: "<strong>A new warning about outside code, closed the same day.</strong> After the last release, the scan of third-party code began reporting a seventh warning, in a small text-quoting library. That library is used only by a developer tool that opens files in a code editor; it is not part of the live service, and the built site does not contain it. It was updated to the fixed version anyway, and the scan is back to the same six warnings as before, none in the live service.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.164.0",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: how the text inside Word, PowerPoint and Excel files is read, and a new check that reads one document written every legal way.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. This release changes how the text inside Office files is read, so the review looked closely at that path. The reader now turns the short character codes a file may contain (such as <code>&amp;#xA;</code> for a line break) back into the characters they stand for, as the format requires. Each code becomes at most one character, so nothing can grow, and files that try to define their own codes are still refused before they are read. Files stored in the UTF-16 text encoding are now read too, under the same size limits as every other file. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Seven ways of writing an Office file that the checker misread, all fixed.</strong> A new check builds one Word document, one presentation and one workbook, writes each one 81 different but equally valid ways, and requires the same grade every time. On its first run it found seven misreadings: line breaks in a picture&rsquo;s description kept as codes, files stored as UTF-16 refused, &ldquo;bold: off&rdquo; read as bold in Word and in Excel, &ldquo;true&rdquo; and &ldquo;false&rdquo; not understood, the wrong slide named, and spreadsheet cells without written addresses not found. No real document&rsquo;s grade changed.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Seven new test documents fail on the checker as it stood and pass now. Each of the thirteen individual corrections was undone on its own to confirm a test notices. Claims about what other software writes were checked by making files with that software. The scan of third-party code finds the same six warnings as before, none in the live service.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.163.0",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: how PDF tables are told apart from grids used only for layout, and three new notes about table headers that label nothing.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: the change is to how documents are graded and to the notes the report gives. To tell a PDF table apart from a layout grid, the checker now looks at whether the page draws lines or shading where the table sits &mdash; information it already read for other checks. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>PDF tables are judged by what they show on the page, as Word tables already were.</strong> A table with no header cells and nothing drawn &mdash; no lines, no shading &mdash; is a grid used only to line things up, and is no longer accused of a missing header row. A table drawn with lines is still a data table and still needs its headers. No real document&rsquo;s grade changed.",
          },
          {
            badge: "Fix",
            html: "<strong>Table headers that say nothing are pointed out.</strong> A header row that is marked but empty, or an Excel table still headed &ldquo;Column1, Column2&rdquo;, is now noted in the report. These do not change the grade.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Six new test documents were written before the changes and run against the checker as it stood. Three older test documents were corrected to draw the lines a real data table has, so they keep testing what they were built to test. The scan of third-party code finds the same six warnings as before, none in the live service.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.162.0",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: how Word tables are told apart from grids used only for layout, and seven new test documents for tables.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: the change is to how documents are graded and to one line of the report&rsquo;s wording. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Word tables are judged by what they show on the page.</strong> A grid with its borders switched off &mdash; how Google Docs and other programs save an invisible table &mdash; or one carrying a table style that draws nothing, was treated as a data table and accused of a missing header row. A data table drawn with lines around each cell, rather than around the whole table, was never checked at all. All three are now judged by what is actually drawn.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Seven new test documents for tables were written before any fix and run against the checker as it stood: three showed the problems above, and four confirm things it already gets right, each shown to fail if the part of the checker it protects is switched off. No real document&rsquo;s grade changed. The scan of third-party code finds the same six warnings as the previous release, none in the live service.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.161.1",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: updating third-party code named in the previous release&rsquo;s warnings.",
    body: [
      {
        kind: "p",
        html: "No new attack surface and no change to the service&rsquo;s own code: only third-party code it depends on was updated. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Six of the twelve warnings from the previous release are cleared.</strong> None affected the live service, as that release explained; the code is updated anyway so the scan reads clean. That includes the three warnings about code that does run in the live service: the part that works out a visitor&rsquo;s network address, the part that builds each page, and a code-mapping library that ships with it.",
          },
          {
            badge: "OPS",
            html: "<strong>Six warnings remain, none in the live service.</strong> Four concern a tool used only while developing the service on a programmer&rsquo;s own computer. Its fix is a new major version that the development toolkit cannot load yet, so it waits for that toolkit&rsquo;s next release. The other two still have no fix published. Every test, the full build and the pages of the built site were checked after the update, and no document&rsquo;s grade changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.161.0",
    meta: "Reviewed <strong>2026-10-06</strong> &middot; scope: section titles in PDFs that are tagged as plain text, a document&rsquo;s language when it is marked on the text itself, one new best-practice row, and ten newly published warnings about third-party code.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: the change is to how documents are graded and to the advice the report gives. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>PDF section titles tagged as plain text are now counted, as they always were in Word.</strong> Two annual reports tag only three of their headings &mdash; about seventy section titles are tagged as ordinary paragraphs &mdash; and their heading score read &ldquo;No issues found&rdquo;. Such titles now cost what they cost in a Word file. The check was measured against the test documents first, so that cover pages, letterheads, pull quotes and captions, which all look like headings, are never counted. Four real reports lost a score they had never earned; all four were already graded D for other problems.",
          },
          {
            badge: "Fix",
            html: "<strong>A language marked on the text itself now counts.</strong> A Word file with no overall language setting, whose every word was marked English exactly as this report advises, was still told it declared no language. Word and PowerPoint now both take the language marked on most of the text, and a single marked word no longer stands in for a whole presentation.",
          },
          {
            badge: "Fix",
            html: "<strong>PowerPoint gets the best-practice check Word has for tables used only to line things up.</strong>",
          },
          {
            badge: "OPS",
            html: "<strong>Ten new warnings about third-party code, none affecting the live service.</strong> The routine scan of the code this service depends on found ten warnings published since the previous release. Seven concern tools used only while building or developing the service. The other three concern code that does run in the live service, and each affects only a way of using it that this service does not use: one is about trusting address ranges where this service trusts a fixed number of hops, one about attribute names taken from outside data, which this service never does, and one about reading a kind of file (an indexed source map) that the service never reads. The update that clears the fixable ones follows as the next release. Two older warnings still have no fix published.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Seven new test documents pin the new rules, and each one that checks a fix was shown to fail when the old rules were put back. Every safeguard against a false accusation was shown to matter by switching it off and watching a test fail.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.160.0",
    meta: "Reviewed <strong>2026-10-05</strong> &middot; scope: the last small grading differences between file formats, two new checks for Word, PowerPoint and Excel files, and clearer advice about logos in page headers.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: the change is to how documents are graded and to the advice the report gives. To check a document&rsquo;s declared language, Word and PowerPoint files now have a short sample of their text read while they are being checked &mdash; the same size PDF files have had read since August. That sample exists only inside the separate process that checks the file and is discarded with it: it is never stored with a report, written to a log, or kept in the database. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The same share of described images now earns the same score in every format.</strong> A report with 16 of its 23 images described could grade a letter lower as a PDF than as a Word file, because the two used slightly different arithmetic. All four formats now use one rule.",
          },
          {
            badge: "Fix",
            html: "<strong>A damaged file is no longer reported as having no title.</strong> When the part of a PowerPoint or Excel file that holds its title could not be read, the report said the title was missing &mdash; a claim about something it never saw. Word files already said &ldquo;could not be read&rdquo; instead; all three now do.",
          },
          {
            badge: "Fix",
            html: "<strong>A table used only to line things up on a slide is no longer graded as a data table.</strong> Word files have always been treated this way; PowerPoint files now are too.",
          },
          {
            badge: "Fix",
            html: "<strong>Two problems that were missed in Office files are now caught.</strong> Light-colored text typed onto a spreadsheet&rsquo;s plain white grid is now checked for contrast, as the same text in a Word document always was. And a Word or PowerPoint file whose declared language does not match its text &mdash; a Spanish notice labeled English, for example, which a screen reader would read aloud with English pronunciation &mdash; is now flagged, as PDF files already were. A passage the file itself marks as Spanish is never flagged.",
          },
          {
            badge: "Fix",
            html: "<strong>Logos in page headers are explained.</strong> A logo without a description in a Word document&rsquo;s header still counts, but the report now says where it is and how to mark a purely decorative logo so it no longer counts.",
          },
          {
            badge: "Fix",
            html: "<strong>The fix-it step for a language problem no longer asks for a title that is already there.</strong> A Word or PowerPoint file with a good title and a missing or wrong language was told to &ldquo;give the document a title and set its language&rdquo;. It is now told to fix the language only.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Nine new test documents pin the new rules; each one that checks a fix was shown to fail when the old rules were put back. Every pinned document&rsquo;s grade was re-checked: no real document&rsquo;s grade changed. The scan for known problems still finds the same two, which have no fix published yet.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.159.0",
    meta: "Reviewed <strong>2026-10-05</strong> &middot; scope: three more grading rules made the same across file formats, and the fix-it step for document titles.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: the change is to how documents are graded and to the advice the report gives. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A list typed by hand no longer costs a D.</strong> In Word and PowerPoint, a list typed by hand instead of made with the Bullets or Numbering buttons graded the whole file down to a D, even though every word is still there and reads in order. It now costs what an unmarked table does: a C at most.",
          },
          {
            badge: "Fix",
            html: "<strong>Unmarked section headings in a slide deck now cost what they cost elsewhere.</strong> A deck whose section headings were all typed into text boxes, with no slide titles anywhere, was graded more gently than the same headings in a Word file or a PDF. All three are now graded the same way.",
          },
          {
            badge: "Fix",
            html: "<strong>Word, PowerPoint and Excel titles are now checked the way PDF titles always were.</strong> A title that is just a file name, or the default a program fills in, does not tell anyone what the document is &mdash; a standards failure only PDF reports caught. PowerPoint&rsquo;s own default, &ldquo;PowerPoint Presentation&rdquo;, was caught in no format at all, though an agency template carries it. The fix-it advice for titles also stopped asking for a language setting that was already in place, or that a spreadsheet cannot hold.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Four new test documents pin the new rules and two existing ones were updated; each was shown to fail when the old rules were put back. Every pinned document&rsquo;s grade was re-checked: no real document&rsquo;s grade changed. The scan for known problems still finds the same two, which have no fix published yet.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.158.0",
    meta: "Reviewed <strong>2026-10-05</strong> &middot; scope: how a document with no heading styles is graded when one line looks like a heading, and three wording changes on the &ldquo;Can I trust this?&rdquo; page.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: the change is to how documents are graded and to wording. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A memo&rsquo;s title is no longer graded as missing sections.</strong> When a document uses no heading styles, one line that looks like a heading is its title, and two or more are sections that need real heading markup. PDF reports have followed that rule since September. Word did not: a one-page memo with a single bold title line graded D, while the same memo saved as a PDF graded A, and PowerPoint took a smaller deduction for a lone title. All three now follow the same rule, and a document with two or more unmarked section headings is still flagged.",
          },
          {
            badge: "Fix",
            html: "<strong>The trust page no longer says &ldquo;alone&rdquo; after its 30-day figures.</strong> The figures are counted live, and the word read as a boast when a figure was small. The downloadable copy of the page also now names every checker bug the web page lists.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Three new test documents pin the rule from both sides, and each was shown to fail when the old rule was put back. Every pinned document&rsquo;s grade was re-checked: one real document moved &mdash; a quick-reference guide whose only heading-like line is its own title &mdash; and it still names that line in its report. The scan for known problems still finds the same two, which have no fix published yet.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.157.1",
    meta: "Reviewed <strong>2026-10-05</strong> &middot; scope: updating software written by others that this tool includes, to close the known problems reported in the entry below.",
    body: [
      {
        kind: "p",
        html: "No new page, no new question asked of anyone, nothing new kept or sent, and no change to how any document is checked. This release updates five pieces of software written by others, then re-runs every accuracy check to prove no document would now be graded differently.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>Twenty-four of the twenty-six known problems are closed.</strong> None could be reached through this site as it runs, as the entry below explains; they are updated anyway, so the scan comes back nearly clean instead of needing an explanation for each. The part of the web server that packages each page&rsquo;s data is now on its fixed version, and so is the component that receives uploaded files.",
          },
          {
            badge: "Note",
            html: "<strong>Two remain, because no fixed version exists yet.</strong> Both are in tools used only while the site is being built or worked on, never by the running site, and both will be updated as soon as their makers publish a fix.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> After the update, every accuracy check was run again: every trap document was judged the same as before, and every pinned document&rsquo;s grade came out exactly as it was. The software that reads Word, PowerPoint and Excel files did not change at all.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.157.0",
    meta: "Reviewed <strong>2026-10-05</strong> &middot; scope: how tables are graded in Word, PowerPoint and Excel files, how a Word table&rsquo;s header row is recognized, the advice given for PDFs made from Word, and a re-run of the scan for known problems in the software this tool depends on.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: the change is to how documents are graded and to the advice the report gives. Nothing about how files are received, checked, stored or deleted changed, and nothing new is kept or sent.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>A Word table marked the way Microsoft documents is no longer called unmarked.</strong> Microsoft tells authors to mark a table&rsquo;s header row with the Header Row box on the Table Design tab, and its own accessibility checker accepts that box. This tool accepted only a different, older setting, so a correctly built meeting agenda was graded D for a table it had marked properly. The box now counts, as the matching box in PowerPoint and Excel always has.",
          },
          {
            badge: "Fix",
            html: "<strong>The same problem in a table now costs the same whichever program made the file.</strong> A table whose header row really is unmarked held a Word or PowerPoint file to a D, a PDF to a C, and an Excel workbook to a B. It now holds all four to a C. Excel also stops piling the cost up table by table, and a table used only for layout no longer waters the cost down.",
          },
          {
            badge: "Fix",
            html: "<strong>Pasted layout grids are no longer mistaken for data tables.</strong> Text pasted from a web page or an email carries a marker that means &ldquo;no shading&rdquo;, and the checker read that marker as shading &mdash; a sign of a styled data table. A borderless grid used only for layout could then be graded as a data table missing its header row.",
          },
          {
            badge: "Fix",
            html: "<strong>The report no longer promises something Word does not do.</strong> For PDFs made from Word, the report said that re-saving from Word would add the label that tells a screen reader which way each table header points. Checked against real files, Word&rsquo;s built-in Save as PDF does not add it, so an author following the advice would have been flagged again. The advice now says so, and names the ways that do add it.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked, not assumed.</strong> Six new test documents pin the new rules, including one built like the agenda that started this, and each was shown to fail when the rule it protects was put back the old way. Every pinned document&rsquo;s grade was re-checked: only the two test documents for an unmarked table changed (both now a C), plus the agenda itself, which is now graded A.",
          },
          {
            badge: "Note",
            html: "<strong>The scan for known problems found 26, and none of them can be reached through this site as it runs.</strong> All 26 were made public between September 3 and October 1, and none was reported by the scan recorded for v1.156.4 on September 11, below. Nineteen are in tools used only while the site is being built or worked on, never by the running site; two of those have no fixed version published yet. Six are in the part of the web server that packages each page&rsquo;s data, and each needs a feature of it this site does not use or data this site cannot produce. The last affects a way of receiving uploads straight onto disk that this site does not use: the component here holds each upload in memory as it arrives.",
            note: "Updating them is left to a release of its own, because moving a dependency means re-running every accuracy check before it ships.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.156.5",
    meta: "Reviewed <strong>2026-09-16</strong> &middot; scope: the box on the home page where a file is chosen for checking, which could only be used with a mouse.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: presentation only. Nothing about how files are received, checked, stored or deleted changed &mdash; the same file types, the same limits and the same upload as before.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The box where you choose a file now works without a mouse.</strong> The accessibility check of September 16, 2026 found that someone using a keyboard or a switch device could not choose a file to check at all: pressing Tab jumped past the box, no key opened the file picker, and a screen reader heard three lines of text with nothing to say they could be pressed. The box is now a real button. Tab reaches it, Enter or the space bar opens the file picker, and a screen reader announces it as a button for choosing files to audit, including the limits the box shows.",
          },
          {
            badge: "Fix",
            html: "<strong>You can see where the keyboard is.</strong> When the box is reached with Tab, an outline appears around it in the site&rsquo;s link colour, measured at more than twice the contrast the standard requires in both the dark and the light appearance. Someone using a mouse sees exactly what they saw before.",
          },
          {
            badge: "OPS",
            html: "<strong>Checked in a real browser, not assumed.</strong> Before the change, the keyboard could not reach the box at all. After it, the box is reached once, in the expected place, and Enter, the space bar and a mouse click each opened the file picker. Pictures of the box taken before and after were identical in both appearances, on a desktop-sized and a phone-sized screen, and a file dropped onto it was checked as before. Ten new automated tests now guard this, and each one was shown to fail when what it checks was deliberately broken.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.156.4",
    meta: "Reviewed <strong>2026-09-11</strong> &middot; scope: updating the component that receives uploaded files and one tool used while the site is built, to close the six known problems reported in the entry below.",
    body: [
      {
        kind: "p",
        html: "No new page, no new question asked of anyone, nothing new kept or sent. This release updates two pieces of software written by others that this tool includes, switches on one safety limit that the updated component leaves off, and re-runs every accuracy check afterwards to prove no document would now be graded differently.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>A single crafted upload can no longer stop the service.</strong> The component that receives uploaded files could be made to fail in a way that shut the whole service down, using one request and no account. Before updating, the problem was reproduced against this site&rsquo;s own upload handling, on every route that accepts a file. After the update, the same request is simply refused.",
          },
          {
            badge: "Fixed",
            html: "<strong>A second crafted upload can no longer tie the service up.</strong> The update includes a limit that closes this problem, but ships with that limit switched off &mdash; so updating alone would have left it open. It is now switched on everywhere this site accepts a file, set as tightly as it can go, because no form here sends anything alongside the file itself.",
          },
          {
            badge: "Hardened",
            html: "<strong>A refused upload is now recorded as the sender&rsquo;s mistake, not a server failure.</strong> Uploads the component turned away were answered as internal server errors and logged in full, including text the sender had put in the request. They are now answered as ordinary refusals and logged as a single line that records the kind of refusal &mdash; and nothing the sender wrote.",
          },
          {
            badge: "Fixed",
            html: "<strong>The build tool is updated too.</strong> It only tidies the site&rsquo;s own style sheets before the site goes live and never handled anything a visitor sends, so it was never reachable. It is updated so that the scan comes back clean instead of needing an explanation, and the style sheets it produces were checked and came out the same as before.",
          },
          {
            badge: "OPS",
            html: "<strong>Every accuracy check was re-run, not assumed.</strong> All 156 trap documents were re-judged correctly, all 286 pinned scores came back identical, and the check that re-saves documents in different byte layouts still produced the same grades. The component that reads inside Word, PowerPoint and Excel files &mdash; the one whose behaviour could shift scores silently &mdash; did not change version. The scan for known problems now reports none.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.156.3",
    meta: "Reviewed <strong>2026-09-11</strong> &middot; scope: how one figure on the public status page is worked out, and a re-run of the scan for known problems in the software this tool depends on.",
    body: [
      {
        kind: "p",
        html: "Nothing about what this tool collects, keeps, or sends changed. The status page &mdash; the page anyone can read without signing in &mdash; now shows a resting server&rsquo;s processor figure as zero instead of saying it could not be read.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The status page said it could not measure a server that was simply resting.</strong> About an hour after the last document was checked, the server&rsquo;s processor figure settles at exactly zero, and the page treated that zero as a broken measurement &mdash; which is what zero means on Windows, a system that does not keep this figure at all. The page now treats zero as the ordinary reading of an idle server everywhere except Windows. Nothing new is published: zero was always one of the values this figure could show.",
          },
          {
            badge: "P1",
            html: "<strong>Four known problems were found in the component that receives uploaded files, and two of them could be used against this site.</strong> One could stop the service with a single specially crafted upload; the other could tie it up for a long time. Neither needs an account, and the published advice offers no way to avoid them short of updating. The remaining two affect ways of storing and checking uploads that this site does not use.",
            note: "Fixed in v1.156.4, released at the same time as this version rather than scheduled for later, so the deployment that ships this change ships the fix with it.",
          },
          {
            badge: "Note",
            html: "<strong>Two more were found in a tool used only while the site is being built.</strong> It tidies the site&rsquo;s own style sheets once, before the site goes live, and never handles anything a visitor sends &mdash; so nothing on the site could reach them. They are updated in v1.156.4 as well.",
          },
          {
            badge: "Note",
            html: "<strong>The previous clean scan was accurate.</strong> All six problems were made public on the evening of September 8, about four hours after the v1.156.2 review below recorded a scan that found none. Nothing in that entry needs correcting.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.156.2",
    meta: "Reviewed <strong>2026-09-08</strong> &middot; scope: updating outside software this tool relies on, to close the three known problems reported in the entry below.",
    body: [
      {
        kind: "p",
        html: "No part of the tool itself changed &mdash; no new page, no new question asked of anyone, nothing new kept or sent. This release only updates versions of software written by others that this tool includes, and re-runs every accuracy check afterwards to prove no document would now be graded differently.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>The two problems in the part that reads web-address options are closed.</strong> Every request to this service carries options at the end of its web address, and the component that reads them had two known faults &mdash; one that let a crafted address slip past a size limit, and one that could be used to make the service work far harder than it should. Both are fixed by the newer version now in use.",
          },
          {
            badge: "Fixed",
            html: "<strong>The problem in the unused text-editing component is closed.</strong> It arrived as part of the interface library, and no page here has ever used it, so nothing on this site could reach the fault. It is updated regardless, because unused today is not a guarantee about tomorrow.",
          },
          {
            badge: "Note",
            html: "<strong>The first attempt at that second fix was wrong, and is recorded rather than quietly discarded.</strong> Updating the single faulty package left 37 related packages from the same family behind at their old version, each expecting the newer one &mdash; a mismatch the packaging tool warned about and no automatic check would have caught. The fix was made one level up instead, by updating the interface library that brings the whole family in together.",
          },
          {
            badge: "OPS",
            html: "<strong>Every accuracy check was re-run, not assumed.</strong> All 156 trap documents were re-judged correctly, all 286 pinned scores came back identical, and the check that re-saves documents in different byte layouts still produced the same grades. The component that reads inside Word, PowerPoint and Excel files &mdash; the one whose behaviour could shift scores silently &mdash; did not change version at all. The scan for known problems now reports none.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.156.1",
    meta: "Reviewed <strong>2026-09-08</strong> &middot; scope: one paragraph of wording on the public status page, and a re-run of the scan for known problems in the software this tool depends on.",
    body: [
      {
        kind: "p",
        html: "Nothing about what this tool collects, keeps, or sends changed. The only change is the wording of one explanatory note on the status page &mdash; the page anyone can read without signing in.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>The status page was describing one of its own numbers incorrectly.</strong> The note under the server-load figures said they were all read at the instant the page was built. That is true of the memory and disk figures and not of the processor one, which is an average over the previous minute. A visitor who saw the processor figure at zero therefore could not tell a quiet server from a broken gauge. The note now says which figure is a one-minute average and that a quiet reading is normal. No number, limit or behaviour changed &mdash; only the sentence explaining them.",
          },
          {
            badge: "P3",
            html: "<strong>Three known problems were found in outside software this tool relies on, and none of them come from this change.</strong> All three are in code the project does not write but does include: two in the part of the web framework that reads the options at the end of a web address, and one in a text-editing component that ships with the interface library but which no page here actually uses. All three are rated moderate, and all three already have fixed versions available.",
            note: "Handled as its own release rather than folded into a wording fix, because changing the versions of underlying software means re-running the full set of control documents to prove no accessibility verdict moved. That work is scheduled next.",
          },
          {
            badge: "Note",
            html: "<strong>An earlier record in this log was too confident, and is corrected here rather than edited.</strong> The v1.156.0 entry, written the same day, reported that the scan for known problems found none. The three problems above had in fact been published six days earlier, so that scan result did not reflect them. These entries are dated compliance records that an auditor may already have read, so nothing below is rewritten; the correction is made in the open, here, and the practice is tightened: a scan result is recorded only when the scan was genuinely re-run for that release.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.156.0",
    meta: "Reviewed <strong>2026-09-08</strong> &middot; scope: the new server-load figures on the public status page, a published way to report a security problem, and the build system's own permissions.",
    body: [
      {
        kind: "p",
        html: "Nothing here changes what the tool collects. No new place to send anything, no new information kept, and nothing new about any person. The status page &mdash; which anyone can read, without signing in &mdash; now also says how busy the server is, so the addition was reviewed as a question of what the public should be told rather than as a new feature.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "New",
            html: "<strong>The status page says how hard the server is working.</strong> It already warned when the disk was filling up. It now also shows how busy the processors are and how much memory is in use, so a visitor whose document is taking a while can see whether the machine is simply busy. Busy is not broken: these figures can never mark the service as having a problem, and the page says so in those words. What is published is numbers and nothing else.",
          },
          {
            badge: "Note",
            html: "<strong>Three details were deliberately left out.</strong> The make and model of the processor was excluded, because it also names the kind of machine the service runs on. How long the machine has been running was excluded, because that quietly says how long it has gone without a security update &mdash; useful to nobody except someone looking for an unpatched server. And no folder or file location is published, which has been the rule for this page since a 2026-06 review found one being disclosed. An automatic check now lists exactly which figures the page is allowed to publish and refuses anything else. That check was tested by deliberately breaking it &mdash; adding the processor model on purpose to confirm the check catches it &mdash; rather than assumed to work.",
          },
          {
            badge: "Note",
            html: "<strong>What the figures could tell an outsider, and why it is accepted.</strong> Knowing how busy a server is could in principle help someone trying to overload it. Two things weigh against that: the page has published whether each checking tool is working for some time, which says more; and anyone can already estimate the server's load simply by timing how long a page takes to answer. The figures are also recomputed at most a few times a minute and sit behind the same request limit as the rest of the page. Recorded as an accepted, low-severity residual rather than an unnoticed one.",
          },
          {
            badge: "Fixed",
            html: "<strong>There is now a published way to report a security problem.</strong> A project with no stated channel invites people to raise problems in public before they are fixed. Reports now go through a private channel on the code-hosting service, with no personal mailbox on either side, and the policy says plainly what is welcome and what is not &mdash; for example, deliberately overloading the live site is not a finding, and a wrong accessibility verdict is an ordinary bug rather than a security problem. Reporters are not named in this log. An automatic check warns a month before the policy's own renewal date, so it cannot quietly go out of date.",
          },
          {
            badge: "Fixed",
            html: "<strong>The build system runs with fewer permissions, on fixed versions of its tools.</strong> The automated checks that run on every code change only need to read the code &mdash; they now hold read-only credentials, so nothing borrowed from outside could use them to alter the project. The three outside tools those checks rely on are now locked to exact versions by fingerprint rather than by a label, because a label can be quietly repointed at different code by whoever publishes it. Each fingerprint was verified against its published release before it was accepted, and a monthly job proposes updates so the locks stay current.",
          },
        ],
      },
      {
        kind: "p",
        html: "The scan for known problems in the software this tool depends on reported none.",
      },
    ],
  },
  {
    version: "v1.155.1",
    meta: "Reviewed <strong>2026-09-02</strong> &middot; scope: three report-copy follow-ups from reading a real report after v1.155.0.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: report copy and one additional not-assessed disclosure. The best-practices section now counts the practices it hides (waiting on the required fixes, or not judgeable yet) instead of reading as a clean bill; the link rows credit the links the tool could read and say how many it could not; and links whose text could not be attributed are listed for manual review under the name-role-value criterion. Every new sentence renders through the same escaped paths as the rest of the report; nothing new is accepted, stored, or sent.",
      },
    ],
  },
  {
    version: "v1.155.0",
    meta: "Reviewed <strong>2026-09-02</strong> &middot; scope: a second fresh-eyes audit of the product (accuracy, documentation, best practices, veraPDF) with a full security re-test.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The accuracy work changed what the reports assert and how the documentation describes it; the security review re-tested every control the two previous reviews had declared sound &mdash; parameterised SQL, 128/256-bit identifiers, non-reflecting CORS, escape-first HTML sinks, the nonce-based content security policy, the proxy trust setting, forwarded-address spoofing, and the timing-safe token comparison &mdash; and could break none of them. The production dependency audit reported zero advisories. Every regular expression applied to document text was timed on multi-megabyte adversarial inputs and measured linear.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>P2 &mdash; the page-audit fetch could be steered after its check.</strong> The address check for a web page audit read only the first address a name resolved to, and the browser that then fetched the page resolved the name again on its own, with a cache that kept a name marked safe for the whole audit. A name answering with a public address and a private one, or one changed mid-audit, could reach an internal service. Every address is now judged, each audit launches its own browser with the checked address pinned into it, and the cache is gone. What such a request could ever return was limited to the page title and rule selectors.",
          },
          {
            badge: "Hardened",
            html: "<strong>The one parser that runs inside the service.</strong> PDF text extraction runs in the API process (every other engine runs as a separate, secret-stripped process). It now refuses to compile code from a document's embedded programs and bounds the size of any image it decodes. Moving it into its own process remains open.",
          },
          {
            badge: "Hardened",
            html: "<strong>Bulk inventory scoring limited as the fan-out it is.</strong> One unauthenticated request can fetch and score up to a hundred allowlisted documents; it shared the share-link limit and its code comment still claimed a login that no longer exists. It has its own budget (three per hour per address) and an honest comment.",
          },
          {
            badge: "Fixed",
            html: "<strong>Hygiene.</strong> Temporary copies of uploaded PDFs are written readable by the service account only; fetched addresses and browser console messages are stripped of control characters before they are logged; the framework name is no longer announced in a response header; stored page reports have their help-link addresses neutralised at rest, as document reports already did.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.154.0",
    meta: "Reviewed <strong>2026-09-01</strong> &middot; scope: fix-time estimates in the report's action plan.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: presentation only. The action plan now shows how long each fix should take, computed inside your browser from numbers the report already contains — the app accepts nothing new, stores nothing new, and sends nothing anywhere. The estimate text renders through the same escaping as every other line of the report, on the page and in the printable plan alike.",
      },
    ],
  },
  {
    version: "v1.153.0",
    meta: "Reviewed <strong>2026-09-01</strong> &middot; scope: a fresh-eyes accuracy audit of the product, plus a security read of the two preceding days' changes.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: this release is scoring logic, report copy, and documentation — no new endpoint, input, output, storage, or dependency. It also records the security review that ran alongside the accuracy audit: the 108 commits from the two preceding days (v1.148.x through v1.152.0) were read for injection surfaces, new data paths, and privilege changes.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>No finding at reportable confidence.</strong> The one new browser-side persistence in the reviewed window — the store that lets an audit survive leaving the page — is written only by the audit page itself, holds a server-produced payload, renders through the same escaped components as a live result, and is cleared when the tab closes. Nothing user-supplied gains a new path into markup.",
          },
          {
            badge: "Fixed",
            html: "<strong>An overclaim in the tool's favour, closed.</strong> The Matterhorn checklist labelled three checkpoints \u201cchecked by veraPDF\u201d that its PDF/UA-1 profile has no rules for, so the promise could never fire and reports rendered them as machine-clean. All three now read \u201chuman review\u201d, and tests pin the correction.",
          },
          {
            badge: "Hardened",
            html: "<strong>The legal-basis CI gate now checks both directions.</strong> A deduction must name a failing WCAG criterion, and a criterion the verdict names must correspond to a deduction \u2014 the converse check found eleven real documents where a link census and the criterion disagreed, all corrected in this release.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.152.0",
    meta: "Reviewed <strong>2026-08-31</strong> &middot; scope: the plain-text summary offered for pasting into an AI assistant.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: presentation only. The summary is assembled from information the report already contains &mdash; no new data is collected, stored or sent anywhere.",
      },
      {
        kind: "p",
        html: "A Word document submitted for checking had no title but did declare its language correctly. The checker judged this exactly right and recorded a single failure. The summary offered for pasting into an assistant, however, listed <strong>two</strong> rules as failing &mdash; adding one about language &mdash; and printed the line &ldquo;Document language: en-US&rdquo; underneath a heading saying those were the failures. The language was fine. Anyone following that summary would have been told to change something that was already correct.",
      },
      {
        kind: "p",
        html: "The cause was the summary listing every rule a category <em>can</em> fail rather than the ones actually found failing, which the report already knew. It now takes them from the verdict itself. Reports saved before that detail was recorded fall back to the older list, clearly labelled as rules the category covers rather than as failures.",
      },
      {
        kind: "p",
        html: "The summary also gained two clearly separated sections, at a reader&rsquo;s request: work that is worth doing but is not required by law, and the independent PDF/UA check for PDF files. Both state plainly that nothing in them is scored or legally required, and the summary now instructs the assistant to keep them out of its priority list. A document that passes outright no longer says there is nothing to do when there is optional work worth listing.",
      },
    ],
  },
  {
    version: "v1.151.1",
    meta: "Reviewed <strong>2026-08-31</strong> &middot; scope: the pop-up panels, which the previous review could not see.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: presentation only. Nothing about how files are handled, stored or deleted changed.",
      },
      {
        kind: "p",
        html: "The review published hours earlier checked all six pages with three separate tools and found nothing left to fix. A reader&rsquo;s screenshot showed otherwise: the pop-up panels on the trust page opened as a dark sheet filled with white cards. The reason none of the tools caught it is worth recording &mdash; <strong>a panel that has not been opened is not part of the page yet</strong>, so no whole-page scan can measure anything that sits behind a click.",
      },
      {
        kind: "p",
        html: "Opening them and measuring inside found three faults. The panels themselves kept two fixed dark colours while everything inside followed the theme, which is what produced the split. The panel explaining how grades are awarded wrote its colours directly onto the text, which overrides any theme, so in light mode it drew its A and its C at roughly half the required contrast &mdash; while explaining what a good grade means. And two of the severity labels were a fraction under the requirement in dark mode as well, which had been true for some time.",
      },
      {
        kind: "p",
        html: "All are fixed and re-measured in both appearances, this time by compositing each colour over the surface it actually sits on rather than the page behind it.",
      },
    ],
  },
  {
    version: "v1.151.0",
    meta: "Reviewed <strong>2026-08-31</strong> &middot; scope: the site&rsquo;s own light mode, which had never been measured.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: presentation only. Nothing about how files are handled, stored or deleted changed &mdash; the edits are colour definitions, four underlines and one heading level.",
      },
      {
        kind: "p",
        html: "This site ships in dark mode, and the theme switch is easy to miss. Every automated check it runs on itself had therefore only ever looked at one of the two appearances it offers. Setting the default to light and re-running the contrast checks found <strong>136 failures</strong> &mdash; 135 of them on this page, and one on the home page where text sat at a ratio of 1.18 against a required 4.5. For a tool that grades other people&rsquo;s documents on exactly this, the honest thing is to publish the number rather than quietly correct it.",
      },
      {
        kind: "p",
        html: "It was one decision made twice, not 136 mistakes. The colours used for code and structure were chosen for a dark background and are close to invisible on a light one, and the panels behind them are see-through tints that turn muddy when the page beneath is white. Both are now corrected in a single place for the whole site, so the colour scheme stays consistent and no individual part of the page has to know which appearance is in use.",
      },
      {
        kind: "p",
        html: "Two older faults surfaced in the same pass and are fixed: four links on the home page were told apart from the text around them by colour alone, and are now underlined like every other link on the site; and this project&rsquo;s trust page skipped a heading level, the same fault it reports in documents it checks. Afterwards, all six pages were re-checked in both appearances with three independent tools: a perfect accessibility score on each, with no violations and no contrast failures.",
      },
    ],
  },
  {
    version: "v1.150.0",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: a real accessibility failure PowerPoint files could contain that the checker never reported.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: no data path, input, or output changes. Every other correction made today stopped the checker claiming more than it could support. This one is the reverse, and the more serious of the two: a slide whose heading was typed into a floating text box rather than the slide&rsquo;s title placeholder is a genuine Level A failure, Word has always caught it, and PowerPoint reported nothing at all. A tool that under-reports tells an agency a document is fine when it is not.",
      },
      {
        kind: "p",
        html: "The new check is deliberately narrow, because a false accusation costs more than a miss: the text must sit in a shape with no placeholder role at all, be short enough to be a heading, and have its size or weight set on the text itself rather than inherited from the slide layout &mdash; inherited sizes prove nothing and are ignored.",
      },
      {
        kind: "p",
        html: "The boundary matters as much as the rule, because the neighbouring question has the opposite answer: requiring a slide to <em>have</em> a heading is a Level AAA requirement that the law does not adopt, and it stays out of the grade. Three test documents pin both sides &mdash; one with typed headings, one done properly, and one with no heading at all that must keep a perfect score. Removing the rule fails the first; letting it grow to cover every untitled slide fails the other two. No existing document&rsquo;s score changed.",
      },
    ],
  },
  {
    version: "v1.149.1",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: completing the label fix released hours earlier, after a reader found two places it had missed.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The release above stopped a category claiming nothing was found when it had reported something, and did it incompletely: on a 23-page report checked the same day, two categories scored 100, each reported a finding that is never counted, and both still carried the old label.",
      },
      {
        kind: "p",
        html: "Two separate causes. The check ran one step too early &mdash; before the pass that adds several of those findings &mdash; so six test documents kept the wrong label; and it recognised advisories written only in one particular shape, missing two wordings the checker genuinely uses, one of them among the most common findings it produces. Both corrected. Nine further labels changed across the 188 test documents, and again <strong>no score changed at all</strong>.",
      },
      {
        kind: "p",
        html: "The guard added for it is a check across every test document rather than one more example file: no category may score a perfect 100, claim no issues, and still carry a finding marked as never counted. Reinstating either fault makes it name the affected documents outright. The original defect was never about a particular file &mdash; it was a label derived from a number &mdash; so the guard is written the same way, and applies to every document added in future.",
      },
    ],
  },
  {
    version: "v1.149.0",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: a category label that said nothing was found when something had been reported.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: no data path, input, or output changes. A reader checking a 41-page annual report found the Bookmarks category reading &ldquo;100 &middot; A &middot; No issues found&rdquo; directly above its own finding that the document has 41 pages and no bookmarks. The score was right &mdash; no WCAG 2.1 rule requires bookmarks inside a single document, so nothing was counted against the file &mdash; and the label was what overstated it.",
      },
      {
        kind: "p",
        html: "Categories in that position now read <strong>&ldquo;No scored issues&rdquo;</strong>: nothing counted, something still reported. &ldquo;No issues found&rdquo; keeps its meaning where a category genuinely had nothing to say. Across the 188 control documents, 119 labels changed and <strong>no score changed at all</strong> &mdash; the arithmetic of every grade is untouched, which is the property that had to hold.",
      },
      {
        kind: "p",
        html: "One risk was specifically guarded: the table that caps a document&rsquo;s grade by its worst finding lists only the three problem severities, and a test now asserts the new label can never appear there. Had it leaked in, every document carrying a harmless advisory would quietly have lost a grade.",
      },
    ],
  },
  {
    version: "v1.148.3",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: presentation of the figures on the trust page.",
    body: [
      {
        kind: "p",
        html: "Presentation only &mdash; no data path, input, or output changes. The large figures on the trust page were sized against the width of the window rather than the width of the card holding them, so the size had been chosen twice to fit whichever number was largest at the time. Both choices went stale as the collection of test documents grew, and one figure had reached the edge of its card. Each figure is now measured against its own card and centred, so it stays inside the box at any screen width and as the numbers continue to rise.",
      },
    ],
  },
  {
    version: "v1.148.2",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: narrowing the best-practices section to what a reader can actually act on.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: this narrows what a report displays. The best-practices section now lists a practice only when there is something to act on or take credit for, and nothing that repeats or contradicts the graded half of the report.",
      },
      {
        kind: "p",
        html: "Worth recording plainly, because it is the third entry about the same few rows in one day: three labels were shipped and withdrawn in a single afternoon, each wrong in a different direction, and every one was caught by a reader looking at a real report rather than by a test. The lesson is not about wording. A section defined as &ldquo;above and beyond the standard&rdquo; cannot describe things the standard already handled, under any label &mdash; so those rows are no longer described at all. The tests that guard this were rewritten to check that such a row is ABSENT rather than to check what it says, which is the only form of the check that cannot be satisfied by better phrasing.",
      },
    ],
  },
  {
    version: "v1.148.1",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: correcting the label shipped an hour earlier, after a reader caught it claiming the opposite.",
    body: [
      {
        kind: "p",
        html: "No new attack surface. The release above replaced a misleading &ldquo;not applicable&rdquo; with &ldquo;counted in your score&rdquo;, and a reader immediately pointed out that this was wrong in the other direction: the label sits next to the practice&rsquo;s name, so on <strong>Heading level order</strong> it claimed heading level order is scored. It is not, and never has been &mdash; this tool&rsquo;s own analyzer says as much in the report itself, that skipping heading levels is a best-practice concern and not a WCAG 2.1 failure, so the grade is not affected. What was scored on that document was the <em>absence</em> of headings, a different fact that happened to sit in the same row.",
      },
      {
        kind: "p",
        html: "The fix is the section&rsquo;s own definition rather than a third label: best practices are things above and beyond the legal standard, so anything already counted does not belong in the section. Those rows are now left out entirely and live only in the action plan. A practice that is genuinely above and beyond but could not be judged &mdash; heading level order on a document with no headings &mdash; is reported as not checked, with the reason, and is the one case that does not end by saying nothing is wrong with the document, because something is.",
      },
      {
        kind: "p",
        html: "Recorded here rather than quietly amended: two labels were wrong in one afternoon, in opposite directions, and both were caught by a reader looking at a real report rather than by a test. The sentences that drive this behaviour are now single shared constants with a test forbidding either being written out again, which is precisely how the label and the text beneath it came apart the first time.",
      },
    ],
  },
  {
    version: "v1.148.0",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: a label that told readers a scored failure did not apply to their document.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: nothing here adds a data path, an input, or an output. It corrects what a report <em>says</em>, which for a compliance tool is the part that carries the risk.",
      },
      {
        kind: "p",
        html: "A reader reported an annual report showing nine &ldquo;not applicable&rdquo; labels in the best-practices list &mdash; five of them about headings &mdash; while the same report scored that document&rsquo;s heading structure <strong>zero</strong> and listed a WCAG 1.3.1 Level A failure against it. Headings were the single largest reason the file graded F, and the section read as though they were irrelevant to it. The text inside those rows had said the right thing since the standards audit two releases earlier; only the label above it was wrong, because the label could tell that a row did not apply but not why.",
      },
      {
        kind: "p",
        html: "Rows now carry the reason. One means there is genuinely nothing of that kind in the document and nothing was lost; the other means the practice applies, the document falls short, and the points are already gone. Only the second gets the new <strong>counted in your score</strong> label, shown in the same colour as the action plan it points to. The summary counts the two separately, because &ldquo;9 not applicable&rdquo; was the same misstatement in miniature.",
      },
      {
        kind: "p",
        html: "Three properties are enforced rather than intended, since this was a repair of an earlier partial repair. The reason is worked out in one place from a single shared sentence, so a new case cannot forget to set a flag it never sets by hand. A test forbids that sentence being written out anywhere else, which is exactly how the label and the text came apart the first time. And the rows about table headers &mdash; which needed to know whether the missing headers had actually cost points &mdash; are checked against the real score, with a test that they never claim a deduction that did not happen: the mirror of this fault, and the more damaging direction to get wrong.",
      },
    ],
  },
  {
    version: "v1.147.0",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: the first thing this site has ever kept in a visitor\u2019s own browser, and the navigation warning it made unnecessary.",
    body: [
      {
        kind: "p",
        html: "This release stores something in your browser for the first time, so this entry is mostly about that. To stop a click on the <strong>Status</strong> link from throwing away an audit, the page now remembers the current audit in <strong>session storage</strong> &mdash; a per-tab store the browser empties when the tab is closed, readable only by this site, and never transmitted anywhere.",
      },
      {
        kind: "p",
        html: "What is kept, in full: while a document is being checked, the job&rsquo;s identifier, its one-time key, and the file&rsquo;s <em>name</em>; once the check finishes, the report itself, so that leaving and returning shows it again instead of asking for the file a second time. The uploaded file is never kept &mdash; it cannot be, and the server has already deleted it. The server&rsquo;s own behaviour is unchanged: a finished report waits in memory only until a page collects it, or ten minutes, whichever comes first. Section 8 of the data-retention page now names every one of these fields, because a page that only lists what it does <em>not</em> store invites a reader to assume the list is empty.",
      },
      {
        kind: "p",
        html: "Three properties are enforced rather than merely intended. Every access to that storage is guarded, because some privacy settings make it throw and a full quota rejects the write &mdash; a failure to remember simply returns the old behaviour and never breaks the audit. Every read is checked before anything is drawn: a report written by a different version of the app is discarded rather than rendered, as is a job older than the server keeps them, or any payload that is malformed. And returning to a job the server no longer has &mdash; already collected, expired, or lost to a restart &mdash; puts the upload form back quietly, rather than showing an error for something the visitor did not do.",
      },
      {
        kind: "p",
        html: "In the other direction, the warning shown before leaving a running audit was <em>narrowed</em>. It said the audit would be cancelled and its report discarded, which for a single document is no longer true. It now appears only when leaving would genuinely destroy work: a batch, an older deployment without the newer endpoints, or a browser that refused the storage. A warning that describes a loss which does not happen is how people learn to dismiss warnings without reading them.",
      },
    ],
  },
  {
    version: "v1.146.0",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: an audit of the test suite\u2019s own validity, and three scoring rules that took points without naming a rule.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: nothing in this release adds a data path, an input, or an output. It changes what can move a grade, and what the build is able to prove about itself.",
      },
      {
        kind: "p",
        html: "The review asked a single question of every automated check in this repository &mdash; can it still fail for the reason it was written? &mdash; and <strong>nine could not</strong>. The most serious guarded the promise that only WCAG 2.1 moves a grade, and did it by searching the scoring source for a piece of text rather than by running the code. The text it searched for never appears there, so the check passed no matter what the code did, and would have survived the exact change it existed to prevent. It now evaluates a real verdict under both settings of the standard, and was confirmed by making that change and watching it fail. A second had been pinned to the wrong version of WCAG since the switch to 2.1, hiding any drift across a quarter of the report tests. A third promised to check a column width and checked only that three rows existed.",
      },
      {
        kind: "p",
        html: "The repository&rsquo;s own build scripts were never type-checked, and carried three real type errors. Two of them reached the published trust brief: it displayed 130 test documents beneath a summary that counted 128, and advertised one <em>caught</em> defect as having &ldquo;passed clean&rdquo;. The scripts are type-checked in the build now, and the brief refuses to build unless its three counts add up to the number of documents it shows.",
      },
      {
        kind: "p",
        html: "Three scoring rules were taking points that the report could not tie to any WCAG criterion &mdash; the accuracy gate that exists to catch exactly this could not see them, because no test document in the corpus exercised them. The largest: a Word document with two &ldquo;click here&rdquo; links lost its entire Link Quality score at the highest severity, capping the file at a D, while the verdict named no rule at all. Weak link text is now reported in full and never counted, matching the reasoning already applied to PDFs &mdash; <strong>WCAG 2.4.4</strong> (Level A) lets the sentence around a link supply its purpose, which no automated check can weigh. A link with <em>no text at all</em> is still counted, and now cites <strong>WCAG 4.1.2 Name, Role, Value</strong> (Level A), which no context can satisfy. Fourteen new test documents pin these rules, each verified by breaking the rule it guards, confirming the failure, and restoring the file byte for byte.",
      },
    ],
  },
  {
    version: "v1.145.1",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: the filename shown while a document is analysed, and the last metadata still naming the older standard.",
    body: [
      {
        kind: "p",
        html: "The waiting screen now shows the name of the document being analysed. That name is the one string on that screen a visitor controls &mdash; it arrives from their own file picker &mdash; so it is rendered as text through the framework&rsquo;s escaping, never as markup, and a test feeds it a deliberately hostile filename and asserts that no element is created from it. Long names wrap rather than overflow. No new data is stored, sent, or logged: the name was already in the browser, and is simply displayed.",
      },
      {
        kind: "p",
        html: "Also corrected: the page description search engines and AI assistants quote, and the machine-readable descriptions of this tool, still advertised WCAG 2.2 as the operative standard after the reports themselves had moved to WCAG 2.1. No new attack surface; the change is what those files claim.",
      },
    ],
  },
  {
    version: "v1.145.0",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: the copy and citation sweep that made WCAG 2.1 the standard every report names, plus two criterion listings that were wrong.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: nothing in this release adds a data path, an input, or an output. It changes which standard the reports name and how they cite it. Every label, criterion link and export now says <strong>WCAG 2.1</strong> &mdash; the version ADA Title II and the Illinois IITAA both require. Until now a verdict could state one version while the links beside it opened pages for another.",
      },
      {
        kind: "p",
        html: "Two criterion listings were wrong in a way worth recording: the text-extractability card cited <strong>1.4.5 Images of Text</strong>, a criterion the same report lists among those it explicitly does not assess, while omitting <strong>1.1.1 Non-text Content</strong>, which it does check; and form accessibility omitted <strong>3.3.2 Labels or Instructions</strong>. Citing a rule the tool admits it never checks is worse for a reader than failing to link one, so both were corrected against the shared definition, which had them right.",
      },
      {
        kind: "p",
        html: "One consequence is stated plainly in the release notes rather than left to be discovered: on PDFs with interactive form fields, three criteria that exist only in WCAG 2.2 no longer appear as manual-review notes, because they are not part of 2.1. They are named on the What&rsquo;s new in WCAG 2.2 page instead. <em>(Corrected 2026-09-02: those notes were restored the same day as &ldquo;beyond the standard your grade measures&rdquo; &mdash; 2.5.8 and 3.3.7 are listed on any PDF with form fields; 3.3.8 is not, because a form is not an authentication process.)</em> A related check found four sentences that the version change had made untrue &mdash; each promised a per-document disclosure the new default no longer produces &mdash; and all four were rewritten to describe what actually happens.",
      },
    ],
  },
  {
    version: "v1.144.0",
    meta: "Reviewed <strong>2026-08-31</strong> · scope: an adversarial audit of every claim the reports make about the accessibility standards, carried out as a hostile reviewer looking for one error that would discredit the tool.",
    body: [
      {
        kind: "p",
        html: "No new attack surface: nothing in this release adds a data path, an input, or an output. The changes are to what the reports <em>assert</em>, and to two automated gates that check those assertions. The audit was deliberately hostile &mdash; four independent reviews, each verifying against the primary sources rather than against this project&rsquo;s own notes &mdash; because a compliance tool that gets a citation wrong has no way to argue it got the document right.",
      },
      {
        kind: "p",
        html: "<strong>One accusation was false.</strong> A Word document whose headings were built from a picture (an agency letterhead) or a symbol could be told it was failing WCAG 1.3.1 about headings that were not blank at all &mdash; while the same report showed grade A and said nothing needed fixing. It was found by the audit, reproduced, and fixed at the point where the count is made; a trap document now holds it in place. <strong>The compliance dates for the ADA Title II rule were also out of date on ten surfaces:</strong> the Department of Justice extended them in April 2026, to April 26, 2027 for public bodies serving 50,000 people or more and April 26, 2028 for smaller ones and special districts.",
      },
      {
        kind: "p",
        html: "Five standards citations were corrected, including a technique described as satisfying a requirement it is only advisory for, and a help link naming a success criterion that does not exist &mdash; which had been shipping inside every downloadable report. Three statements about other software were wrong or contradicted this project&rsquo;s own code, and have been corrected or withdrawn. Checked and found accurate, and therefore left alone: every success-criterion number, name and conformance level in the reports, all of the links to the W3C explanations, the ISO clause map, and the published figures for the industry checklist.",
      },
      {
        kind: "p",
        html: "A reader-facing addition in the same release: every practice the checker could not examine now carries an information icon explaining why, and each explanation opens by saying that nothing is wrong with the reader&rsquo;s document &mdash; &ldquo;not checked&rdquo; is the one status that can be mistaken for an accusation. Two gates were widened as a result of the audit. A new check, run on every change, fails the build if a practice reported as optional sits beside a legal failure in the same category that nobody has reviewed &mdash; the reverse of the existing check, and the more damaging error of the two, because under-reporting tells an agency it is compliant when it is not. The existing check now also fails when a category reported as &ldquo;not examined&rdquo; carries a confirmed failure; it found a second, older instance of exactly that the day it was widened.",
      },
    ],
  },
  {
    version: "v1.143.0",
    meta: "Reviewed <strong>2026-08-30</strong> · scope: the new Best practices section &mdash; 38 non-scored checks across PDF, Word, PowerPoint, and Excel, each showing a document&rsquo;s own evidence.",
    body: [
      {
        kind: "p",
        html: "The new section opens no new trust boundary. Every interpolated value in the printable plan passes through the same <code>escapeHtml</code> helper already used for scored findings; every link &mdash; the catalog&rsquo;s own and any built from document content &mdash; passes through <code>safeHttpUrl</code> before it can render, and an unparseable one is dropped rather than shown broken. The catalog&rsquo;s own copy (labels, descriptions, fix routes) is authored in this repository, never user-supplied. A second review pass (the same day) closed the one way a stored report could still overstate itself: the section reads findings a past version of the analyzer wrote, and a report created before one of its advisories existed carries no complaint from it. Each witness-based check now records the date its advisory began, and older shared reports show that row as <em>not checked</em> rather than met.",
      },
      {
        kind: "p",
        html: "<code>evaluateBestPractices</code>, which runs during <code>/report/[id]</code>&rsquo;s server-side render of stored JSON, narrows every field it reads &mdash; file type, category id, page count &mdash; before use, and returns nothing rather than throwing on a shape it does not recognize.",
      },
      {
        kind: "p",
        html: "Also fixed: six advisory findings for Word and Excel documents were rendering under the heading that says the score measures them. The check that separates them now recognizes all three of the analyzer&rsquo;s not-scored prefixes, not two.",
      },
    ],
  },
  {
    version: "v1.142.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: a requested red/blue security audit of every change shipped today (thirty releases). Verdict: no findings, no new attack surface.",
    body: [
      {
        kind: "p",
        html: "Today&rsquo;s thirty releases &mdash; the legal-only scoring change and everything that followed &mdash; were audited as one body of work: 75 files and roughly 4,400 added lines, swept mechanically for dangerous patterns and then verified by hand at every seam where new code touches data an attacker could influence. <strong>Verdict: no critical, high, or medium findings, and no new attack surface</strong> &mdash; no new web addresses, no storage changes, no new parsing of uploaded content, no new outbound requests, and no new raw-HTML rendering anywhere.",
      },
      {
        kind: "p",
        html: "The specifics worth stating: the one new shell invocation lives in a developer-only test gate, takes no user input, and passes arguments as a list (no shell interpretation); the validator error message newly shown on reports can only ever be one of three fixed sentences written by this project (never text from a document); and every new on-page field renders through the framework&rsquo;s escaping. One pre-existing behavior is documented as accepted by design: the &ldquo;For Use with AI Assistants&rdquo; text quotes passages from the analyzed document, which is its purpose &mdash; and its new standing instruction narrows what a malicious document could talk an assistant into claiming. The full audit &mdash; method, seams, verifications, and the accepted item &mdash; is published in the repository at <code>docs/security-audit-2026-08-29-legal-only-sweep.md</code>.",
      },
      {
        kind: "p",
        html: "In the same release, the trust page&rsquo;s &ldquo;good twins&rdquo; jargon was rewritten in plain language: for each flawed test file there is a matching corrected copy the checker must not flag, and the broken version may never outscore the corrected one.",
      },
    ],
  },
  {
    version: "v1.141.3",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the last staled bug-count on the page, made historical and countless; the automated guard now catches its whole class.",
    body: [
      {
        kind: "p",
        html: "One more dated announcement still said the battery had &ldquo;caught one real bug&rdquo; &mdash; true when written, staled by the five bugs found since. It now reads as history (&ldquo;the first of its own bugs&rdquo;), and the automated check that already forbids stale trap totals in announcements now also rejects word-number status claims and any &ldquo;one real bug&rdquo; phrasing. Writing that check exposed a small flaw in its own pattern, which is fixed and pinned. No score changed; nothing else changed.",
      },
    ],
  },
  {
    version: "v1.141.2",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: two staled counts in the trust timeline rewritten so they can never stale; the page generator now rejects that class of sentence outright.",
    body: [
      {
        kind: "p",
        html: "Two milestone lines on the trust page still carried counts from the moment they were written: &ldquo;caught <em>one</em> of its own bugs&rdquo; (the record is six, all detailed on the same page) and &ldquo;lost <em>two</em> public arguments&rdquo; (the record is three). Both are rewritten without numbers — &ldquo;caught the first of its own bugs; every one since is documented above&rdquo; — so growth can never silently falsify them.",
      },
      {
        kind: "p",
        html: "And the fix is enforced, not remembered: the page generator now refuses to build if any once-staled phrasing returns to the source — hard-coded bug counts, argument counts, or trap totals — with instructions to compute the number from live data or write the sentence without one. The banned list grows every time a new pattern slips.",
      },
      {
        kind: "p",
        html: "How this was reviewed: wording and one build-time check. No score changed, no new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.141.1",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: one grammar fix in the verdict summary (&ldquo;in 1 category&rdquo;).",
    body: [
      {
        kind: "p",
        html: "The verdict summary&rsquo;s new criteria-to-categories bridge did not singularize its noun &mdash; a live report read &ldquo;2 criteria failing in 1 <em>categories</em>.&rdquo; On a product whose credibility is its precision, grammar is copy. Fixed and pinned by a test in both directions. Nothing else changed.",
      },
    ],
  },
  {
    version: "v1.141.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: remediation reports open with the two-standards summary, and the copy-for-AI text can no longer blur required law with best practice.",
    body: [
      {
        kind: "p",
        html: "The auto-remediation results page was audited against the week&rsquo;s scoring changes. Its numbers were already correct &mdash; every remediation run grades with the current engine &mdash; but its presentation predated the split, so the before-and-after reports now open with the same summary every audit gets: <strong>what WCAG 2.1 requires (the whole score) and what PDF/UA adds (never counted)</strong>.",
      },
      {
        kind: "p",
        html: "The &ldquo;For Use with AI Assistants&rdquo; text got the same discipline, because an AI reading it will repeat whatever framing it is handed. The secondary &ldquo;practical&rdquo; number is now labelled <em>remediation tracking &mdash; informational, never the compliance verdict</em>; findings are split into <em>what fails WCAG 2.1</em> versus <em>best practice, not scored</em>; and a standing instruction tells the assistant outright: never present PDF/UA or &ldquo;not scored&rdquo; items as legally required.",
      },
      {
        kind: "p",
        html: "How this was reviewed: presentation and prompt-text changes, pinned by tests; no score changed, no new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.140.1",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the optional-work section is now visually unmissable. Presentation only.",
    body: [
      {
        kind: "p",
        html: "The &ldquo;Above and beyond&rdquo; section of the action plan — the optional PDF/UA and best-practice work that never affects a grade — was easy to read as a footnote. It is now a clearly separated section: a full-width divider states that <em>everything the law requires is above it</em>, the heading is headline-sized, and a row of at-a-glance figures leads it — <strong>&ldquo;0 of these count toward your score&rdquo;</strong>, how many optional items this report found, and the independent validator&rsquo;s own totals.",
      },
      {
        kind: "p",
        html: "How this was reviewed: presentation markup only, pinned by a new test; no wording that other tests rely on changed, no score changed, no new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.140.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: all six bugs ever found in this checker are now detailed on the trust page, and the count is computed, never hand-written.",
    body: [
      {
        kind: "p",
        html: "A reader noticed the trust page saying the test battery had caught <em>one</em> real bug while the trap inventory showed several &ldquo;found a real bug&rdquo; chips. The chips were right. In the spirit of the rest of that page, the checker&rsquo;s full defect history is now spelled out: <strong>six real bugs, each found, fixed, published, and turned into a trap document that re-proves the fix on every run.</strong> One was caught by the battery itself, three by real agency files (each of which was right and this checker was wrong), one by the encoding gate before any file arrived, and one by a trap written first and watched fail.",
      },
      {
        kind: "p",
        html: "The number itself is no longer prose: everywhere the bug count appears it is computed from the same data that renders the chips, the page generator refuses to build if the detailed list drifts from that count, and an automated test enforces the same rule. A tool whose credibility rests on admitting its mistakes should never be able to under-report them by forgetting to update a sentence.",
      },
      {
        kind: "p",
        html: "How this was reviewed: transparency copy and count plumbing, pinned by tests; the score ledger confirms no document&rsquo;s score changed. No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.139.2",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the trap-document list now runs in numeric order and ends on the highest-numbered trap.",
    body: [
      {
        kind: "p",
        html: "A reader reported the trap list &ldquo;showing 115&rdquo; — and on the second look they were right in a way the first check missed. All 124 documents were listed, but the two test batteries were joined in the wrong order: the PDF documents (…100, then 116–124) came first and the Office documents (101–115) last, so the list <em>ended</em> on &ldquo;synthetic-115&rdquo; and scrolling to the bottom read like a total of 115.",
      },
      {
        kind: "p",
        html: "The list is now sorted numerically across both batteries — it runs 01 through 124 and always ends on the highest-numbered document — and an automated check enforces exactly that, so a future battery can never make the bottom of the list understate the count again.",
      },
      {
        kind: "p",
        html: "How this was reviewed: a sort in the page generator and one new test. No score changed, no new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.139.1",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the failing-criteria count and the severity tiles now reconcile on sight. No scores changed.",
    body: [
      {
        kind: "p",
        html: "A reader added up the severity tiles (4 critical + 1 moderate = 5) and saw the verdict say <strong>6 criteria failing</strong>. Both numbers were right: the tiles count <em>categories</em>, and one category can break two laws at once — a document with no title and no language declaration fails both rules inside the single Title &amp; Language category. What was missing was the bridge.",
      },
      {
        kind: "p",
        html: "The verdict now reads <strong>&ldquo;6 criteria failing in 5 categories&rdquo;</strong> whenever the two counts differ, and the action plan finishes the arithmetic: <em>&ldquo;Together they clear all 6 failing WCAG 2.1 criteria &mdash; fix № 1 clears more than one.&rdquo;</em> Reports saved before category data existed never show the bridge rather than showing a wrong number.",
      },
      {
        kind: "p",
        html: "How this was reviewed: two sentences of presentation logic, pinned by new tests; the score ledger confirms no document&rsquo;s score changed. No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.139.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: four more legal PDF encodings verified identical (13 total), and announcement links can never carry a stale trap count again.",
    body: [
      {
        kind: "p",
        html: "A reader noticed old announcements still saying &ldquo;see all 115 trap documents&rdquo; while the trap list itself &mdash; which updates automatically &mdash; correctly shows all 124. The dated entries now read as history (&ldquo;all 115 traps <em>then in the battery</em>&rdquo;), their links no longer carry a number at all, and a new automated check forbids any future announcement link from hardcoding a trap count.",
      },
      {
        kind: "p",
        html: "The bigger addition answers a standing question: can unusual table and text constructions be caught <em>before</em> a real document exposes them? The same-document/many-encodings gate &mdash; which has already caught one such gap before any file arrived &mdash; now also rebuilds its test document with table rows wrapped in header/body groups, attribute lists interleaved with revision numbers, the entire table vocabulary renamed behind a role map, and the table&rsquo;s text painted inside a reusable form object referenced across streams. <strong>All thirteen constructions grade identically.</strong> Each is now locked in: a future change that goes blind to any of them fails the build, not an agency&rsquo;s file.",
      },
      {
        kind: "p",
        html: "How this was reviewed: test-document builders inside an existing local gate, two wording fixes to dated announcements, and new tests. No score changed, no new input is parsed from visitors, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.138.1",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: two copy follow-ups caught on the live site — the trust-page heading, and fix steps that now say only what actually failed.",
    body: [
      {
        kind: "p",
        html: "Two small corrections, both caught by re-checking the live site after the previous release. The trust page&rsquo;s new heading (&ldquo;Built to be checked. <strong>See for yourself.</strong>&rdquo;) had been edited in one template while the page renders from another; it is now fixed at the real source and both outputs are regenerated together.",
      },
      {
        kind: "p",
        html: "And a fix step could tell a reader to do something already done: a document with a missing title but a correctly declared language was shown &ldquo;Give the document a title <em>and set its language</em>.&rdquo; The step now adapts to the findings — title-only, language-only, or both — and each form lists only the repair steps that apply.",
      },
      {
        kind: "p",
        html: "How this was reviewed: template and wording changes, pinned by three new tests. No score changed, no new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed.",
      },
    ],
  },
  {
    version: "v1.138.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: every description of how scoring works was audited against the new legal-only model, and one false legal claim was removed. No scores changed.",
    body: [
      {
        kind: "p",
        html: "After the scoring change, every page that <em>describes</em> the scoring was audited against it — on the principle that one error in copy undermines the whole tool. The audit found and removed <strong>one flatly false legal claim, stated in two places</strong>: that bookmarks are &ldquo;required by ADA Title II for documents over a certain length.&rdquo; No law requires bookmarks inside a single document, and both places now say so. The technical explainer&rsquo;s per-category &ldquo;How it&rsquo;s scored&rdquo; descriptions, the footer&rsquo;s Scoring Rubric, the front page, and the copy-this-for-AI block were all updated to state the same, consistent rule: <strong>the score counts only WCAG 2.1 Level A/AA — the standard ADA Title II and the Illinois IITAA name — and WCAG 2.2&rsquo;s added criteria are disclosed for manual review, never counted.</strong>",
      },
      {
        kind: "p",
        html: "The independent validator was also verified end-to-end. Test documents with <em>designed</em> defects were run through veraPDF, and it flagged exactly the right rules — an unembedded font, a table header without a direction — and, correctly, said nothing about a document whose declared language contradicts its text, because the PDF/UA standard checks that a language is <em>declared</em>, not that it is <em>true</em>. That gap is precisely what this tool&rsquo;s own language check covers. The installed veraPDF (1.30.1, server and development machines alike) is the current stable release; the 1.31 series is the project&rsquo;s development stream, so <strong>no update is needed</strong>.",
      },
      {
        kind: "p",
        html: "How this was reviewed: wording changes across explanatory pages, pinned by the existing tests; the locked score ledger and the legal-basis gate confirm <strong>no document&rsquo;s score changed</strong>. No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.137.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: a failing verdict now names WCAG 2.1 — the standard the law cites — and the report shows one verdict banner instead of two. No scores changed.",
    body: [
      {
        kind: "p",
        html: "A reader of a live report caught the last inconsistency of the day: the red verdict banner said the document &ldquo;does not meet <strong>WCAG 2.2</strong> Level AA&rdquo; directly above the summary explaining that <strong>nothing beyond WCAG 2.1 is counted</strong>. Both statements were technically defensible; together they were confusing. Since every failure this tool can assert is a WCAG 2.1 criterion (a rule the test suite enforces mechanically), a failing verdict now says what matters plainly: <strong>&ldquo;Does not meet WCAG 2.1 Level AA&rdquo;</strong> &mdash; in the banner, in the verdict&rsquo;s explanation, and in the report summary.",
      },
      {
        kind: "p",
        html: "The report also showed two stacked verdict banners saying the same thing; the older one is retired, and its one unique line &mdash; how many criteria still need a quick manual review &mdash; moved into the summary that remains. One verdict, stated once, naming the standard the law names.",
      },
      {
        kind: "p",
        html: "How this was reviewed: wording changes and one component removal, pinned by tests; the locked score ledger confirms <strong>no document&rsquo;s score changed</strong>. No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.136.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: scores now measure WCAG 2.1 and nothing else. Most documents score the same or higher on re-analysis; none score lower.",
    body: [
      {
        kind: "p",
        html: "The standard this tool is accountable to is the one the law names: <strong>WCAG 2.1 A/AA, via ADA Title II and the Illinois IITAA</strong>. This release audited every check in the scoring engine — for PDF, Word, PowerPoint, and Excel — against a single rule: <strong>a deduction must correspond to a failing WCAG 2.1 criterion the report can name, or it may not touch your grade.</strong> Fifteen checks measured best practices rather than the law — bookmarks in long documents, reading-order estimates, heading-level conventions, link wording such as &ldquo;click here&rdquo;, slide titles, sheet names, and similar. All of them still appear in your report, clearly labelled <em>not scored</em>, and none of them affect your grade any more.",
      },
      {
        kind: "p",
        html: "The same audit worked in the other direction too: several genuine legal failures were being deducted without the report naming the criterion they break. They now carry explicit citations — a long document with no headings (WCAG 1.3.1), text painted outside the reading structure (1.3.1), a wrong or unusable language declaration (3.1.1), a filename standing in for the title (2.4.2), links assistive technology cannot reach (1.3.1). And a new automated gate re-verifies the whole rule on every code change: <strong>every point lost must name the law it broke</strong>, across all 167 test documents, or the build fails. The gate was deliberately sabotaged once to prove it fires.",
      },
      {
        kind: "p",
        html: "How this was reviewed: scoring rules, criterion attributions, one new verification script, and updated tests — 183 pinned document scores moved, <strong>every one upward, none down</strong>, and each movement was reviewed and re-approved through the locked score ledger in the same commit. No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.135.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the plan&rsquo;s REQUIRED label is now earned per step, and the fix list explains its own arithmetic. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "A reader caught a contradiction worth fixing the same day: a report could say <strong>&ldquo;3 criteria failing&rdquo;</strong> while listing five fix steps, each stamped &ldquo;Required by WCAG 2.1&rdquo;. For some steps that label was simply wrong &mdash; bookmarks in a long document and the reading-order check raise your score and genuinely help readers, but they are not WCAG 2.1 criterion failures, and the bookmarks step&rsquo;s own explanation said so directly beneath its label.",
      },
      {
        kind: "p",
        html: "Now the label is <strong>earned</strong>: REQUIRED appears only on a step whose category actually produced one of the failing criteria in the report&rsquo;s conformance verdict; every other step says <strong>RECOMMENDED</strong>; and a stored report from before conformance verdicts existed shows no label at all rather than an unverifiable claim. The plan&rsquo;s first line now does the math for the reader: <em>&ldquo;3 of the 5 clear WCAG 2.1 criterion failures; the other 2 are recommended.&rdquo;</em> The change was verified against the exact report that surfaced the problem.",
      },
      {
        kind: "p",
        html: "In the same pass, the summary&rsquo;s phrase &ldquo;everything 2.1 requires, and more&rdquo; was removed — &ldquo;and more&rdquo; could be read as the grade including WCAG 2.2 extras, which it never does. The line now says plainly: <strong>&ldquo;Nothing beyond WCAG 2.1 A/AA is counted — not the criteria WCAG 2.2 added, not PDF/UA.&rdquo;</strong> And that guarantee is now enforced by tests that fail the build if any scored check ever cites a criterion that exists only in WCAG 2.2.",
      },
      {
        kind: "p",
        html: "How this was reviewed: label logic and copy, both driven by data the report already carried, pinned by tests. No new input is parsed, no new request is made, no score changed, and no code path that receives, sends, or stores anything changed. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.134.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: each optional PDF/UA finding now opens into two fix routes — source file or exported PDF. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "The optional-work section of the action plan lists what veraPDF — the PDF industry&rsquo;s own validator — found on your document. Each of those findings now opens, only when you ask, into a short <strong>&ldquo;How to fix&rdquo;</strong> written both ways: <strong>in the source file</strong> (Word or InDesign, preventing the issue before export) and <strong>in the finished PDF</strong> (Adobe Acrobat, repairing it after). Whichever side of the export you work on, each item gives you a place to start.",
      },
      {
        kind: "p",
        html: "The advice is deliberately cautious. It appears only for rules this tool can speak to confidently; a rule it does not recognize shows veraPDF&rsquo;s own words and nothing more, because wrong advice underneath the referee&rsquo;s verdict would be worse than none. The guidance for the PDF/UA identification flag says explicitly that it is <strong>a claim of conformance to be added last, not a repair</strong>. The feature was verified against the real agency report that prompted it: every one of its ten failing rules received both routes.",
      },
      {
        kind: "p",
        html: "How this was reviewed: one pure text-mapping function and one template change, both exercised by new tests, including pins on the keyword ordering (several of veraPDF&rsquo;s rule texts contain each other&rsquo;s keywords). No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.133.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the required standard is named precisely (WCAG 2.1), veraPDF&rsquo;s full verdict appears in the plan, and a same-day self-review fixed a scoring blind spot before any file hit it.",
    body: [
      {
        kind: "p",
        html: "Precision over vagueness: what reports called &ldquo;required by law&rdquo; now says <strong>&ldquo;Required by WCAG 2.1&rdquo;</strong> &mdash; the exact standard the federal ADA Title II rule and the Illinois IITAA name &mdash; and everything optional is labelled a <strong>PDF/UA best practice</strong>. The action plan&rsquo;s &ldquo;Above and beyond&rdquo; section now shows <strong>veraPDF&rsquo;s complete verdict</strong> for the document: every failing PDF/UA rule with its ISO clause and how many times it occurs, a clean pass stated plainly, and an incomplete check&rsquo;s error shown rather than hidden. None of it is counted in the grade, and the section says so.",
      },
      {
        kind: "p",
        html: "The same day&rsquo;s scoring changes were then re-reviewed line by line, and the review found and fixed four of its own mistakes. The most important: <strong>a one-row table with a leading header cell was being misread as a two-axis grid</strong> and docked for a missing header direction &mdash; exactly the kind of false positive this week&rsquo;s work exists to prevent. A trap document was written first, confirmed to fail, and the fix confirmed against all 124 traps; a deliberate sabotage run proved the battery goes red if the new scoring rule is ever disabled. No stored document&rsquo;s score changed. The other fixes: the two-standards summary was missing from the Detailed view it claimed to be in, optional fix advice was dropped from the plan&rsquo;s optional-work list, and printing lost the collapsed document-properties table.",
      },
      {
        kind: "p",
        html: "How this was reviewed: presentation and scoring-rule changes, three new test documents, and two extra encodings in an existing local test gate (the same file re-saved by qpdf two more ways, which must not change any verdict). No new input is parsed from visitors, no new request is made, and no code path that receives, sends, or stores anything changed. The server&rsquo;s veraPDF was verified current (1.30.1, the latest stable release). No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.132.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: each fix step now states whether the law requires it, and optional work is listed apart from the numbered steps. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Two refinements to the report&rsquo;s fix list. First, the link on a failing legal verdict pointed at the technical evidence rather than the fixes; it now goes straight to the action plan, where a reader who has just been told their document does not meet the law actually needs to be. Second, <strong>every numbered step now says REQUIRED BY LAW</strong> beside it. That label is true by construction rather than by promise: an item that only the PDF industry standard asks for carries no severity, so it can never become a numbered step in the first place.",
      },
      {
        kind: "p",
        html: "Anything optional is now gathered at the end of the plan under <strong>&ldquo;Above and beyond &mdash; not required by law&rdquo;</strong>, with a plain statement that none of it affected the grade and that it is worth doing only if the author is also aiming at PDF/UA conformance. Keeping it out of the numbered list is the whole point: <strong>a number in this plan means a legal obligation</strong>, and folding optional work back in would undo the separation the last two releases established.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the change adds one anchor, one label and one grouped list, all rendering data the report already carried. No new input is parsed, no new request is made, no scoring rule changed and no document&rsquo;s score moved. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.131.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the legal verdict now leads every report, and two deductions no law requires were removed from the score. Seven documents score slightly higher; none score lower.",
    body: [
      {
        kind: "p",
        html: "The first question a reviewer asks is &ldquo;does this file meet the law?&rdquo; &mdash; so every report now answers it first. Directly under the grade, in full width and large type: <strong>Required by WCAG 2.1 &mdash; the standard ADA Title II and the Illinois IITAA name</strong>, with the verdict for this document and the plain statement that <strong>this, and only this, is what the grade measures</strong>. Beneath it, in a deliberately quiet footnote, sits PDF/UA readiness &mdash; the PDF industry&rsquo;s own standard, checked by an independent validator &mdash; marked <em>not counted in your score</em>. The previous release made that separation real; this one makes it impossible to miss.",
      },
      {
        kind: "p",
        html: "A claim like that is only worth making if it is true everywhere, so <strong>every deduction the score is built from was checked against the law</strong>, and two were removed. <strong>Font embedding</strong>: no legal requirement asks for it &mdash; a substituted font still displays and still reads aloud &mdash; though the PDF industry standard does ask for it, so it is now reported without affecting the grade. <strong>Nested tables</strong>: harder to navigate, genuinely, but a properly marked-up nested table still conveys its relationships, so it too is reported rather than scored. <strong>Seven documents in the project&rsquo;s own test set scored slightly higher; none scored lower and none changed letter grade.</strong> Three further judgment calls about heading rules were deliberately left as they are and written down publicly, so the decision is visible rather than quietly made.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the change adjusts scoring rules and adds one presentational panel that reads data the report already carried. No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed. <strong>Some documents score higher on re-analysis; none score lower.</strong> No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.130.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: the score now measures only what the law requires; PDF/UA work is shown beside it and not counted. Some documents score slightly higher.",
    body: [
      {
        kind: "p",
        html: "Two different rulebooks apply to a PDF, and only one of them is the law. <strong>ADA Title II and the Illinois IITAA both name WCAG 2.1 Level AA</strong>; <strong>PDF/UA is the PDF industry&rsquo;s own standard</strong> &mdash; excellent practice, not a legal obligation. This report was already built on the legal standard, but one deduction had drifted across the line, and the wording admitted it: a finding was described as &ldquo;a readiness gap rather than a confirmed failure&rdquo; while still costing points. That is now resolved. <strong>Your grade measures the law. PDF/UA work is listed beside it, clearly marked as not counted.</strong>",
      },
      {
        kind: "p",
        html: "The clearest case is the direction of table headers. The law asks that software be able to work out which header belongs to which cell. In a plain table whose headers run along a single edge, that is already clear from the table&rsquo;s shape &mdash; so a missing direction is now reported as optional PDF/UA work and <strong>does not affect the grade</strong>. In a table with headers along the top <em>and</em> down the side, it genuinely cannot be worked out, and that remains a real legal failure and is still scored. Both report views now show the two groups under plain headings, and two test documents were added to hold the line from both sides. <strong>Two real documents scored one point higher</strong> as a result; neither changed letter grade, and the change was approved through the locked score ledger in the same commit.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the change adjusts scoring rules and how findings are grouped on the page. No new input is parsed, no new request is made, and no code path that receives, sends, or stores anything changed. <strong>Some documents score higher on re-analysis; none score lower.</strong> No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.129.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: a new self-check that writes the same document every legal way and requires the same answer for all of them. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Five times in two days, a document from an outside agency revealed the same kind of mistake: the file said something perfectly ordinary, but <em>wrote it a legal way this checker had not seen before</em> &mdash; and the checker read the packaging instead of the content. Each time, the wrong grade had already been given to a real person. The PDF standard allows many different ways to record the same fact, and every program that makes PDFs chooses differently, so waiting to be surprised is not a plan.",
      },
      {
        kind: "p",
        html: "There is now a self-check that stops waiting. It builds one document, then rewrites the <strong>same content in every legal form of it</strong>, and requires the checker to return the <strong>identical grade and identical per-area verdicts</strong> for all of them. A difference means the checker is reading the packaging, and the check names exactly which form it cannot read. <strong>It found a real gap on its very first run, before any outside document arrived</strong>: one of the three legal ways to attach table-header directions had never been supported, and a table using it was marked down. That is now fixed, and this is the first problem of this kind the project caught by itself rather than being handed by an agency it had graded wrongly.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the check is a build-machine script that generates its own files; the fix widens where the checker looks for information already inside the document. No code path that receives, sends, or stores anything changed, and no existing document&rsquo;s score moved. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.128.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: two table findings corrected, and a new check for a document that declares the wrong language. One document\u2019s table score improves; a wrong language declaration now costs points.",
    body: [
      {
        kind: "p",
        html: "A table&rsquo;s header directions and cell spans can be stored as <em>references</em> to shared values rather than written out in place &mdash; permitted by the PDF standard, and how Word often writes them. This checker was reading the reference instead of the value it points at, which produced two wrong findings on the same well-built document: every header direction reported missing, and a perfectly regular table reported as having uneven columns. Both are fixed, and that document&rsquo;s table score rises from 85 to 100 &mdash; matching the independent validator, which passed the file all along.",
      },
      {
        kind: "p",
        html: "New check, from the same document: <strong>a file can declare the wrong language</strong>. This one is written in English but declares itself French, because a single French sentence in the Word original became the language of the entire PDF when it was exported. Every conformance checker passes it, because they confirm a language tag is <em>present and correctly formed</em> &mdash; not that it is <em>true</em>. A screen reader obeys the declaration and reads the whole English document with French pronunciation. Reports now say so, and the check is deliberately hard to trigger: it needs a substantial amount of text, a language it can actually recognise, and overwhelming evidence before it will say anything &mdash; and it stays silent for a document that correctly marks a foreign passage, which is a locked test.",
      },
      {
        kind: "p",
        html: "Worth recording plainly: the document that exposed both problems is <strong>this project&rsquo;s own reference example of an accessible PDF</strong>, and a test had asserted its language was fine for as long as the fixture has existed. It now asserts the truth. How this was reviewed: the changes read values already present in the file and one text heuristic; no new input is parsed and no new request is made. No code path that receives, sends, or stores anything changed. <strong>One stored table score improves on re-analysis; a document that declares a contradicted language now scores lower on that one category.</strong> No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.127.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: reports now show which findings come from the independent validator rather than from this tool. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Every PDF report has always been checked twice: once by this tool, and once by <strong>veraPDF</strong> &mdash; the validator published by the PDF Association, which nobody here wrote. Until now that second opinion sat in its own panel further down the page. It now appears <strong>beside the finding it supports</strong>, in both the plain-language plan and the detailed report, quoting veraPDF&rsquo;s own sentence, its standard clause number, and how many checks failed. Anyone who wonders whether a finding is just this tool&rsquo;s opinion can now see, in place, that an independent validator reached the same conclusion about their document.",
      },
      {
        kind: "p",
        html: "Two safeguards keep that claim honest. First, where veraPDF is <em>stricter</em> than this tool &mdash; it fails something this tool does not even score &mdash; the report says exactly that, and marks it <strong>not counted in your score</strong>, because this tool never scores from another tool&rsquo;s verdict. Second, <strong>silence is never presented as agreement</strong>: if veraPDF did not run, or ran and did not flag that point, nothing at all is shown. Both behaviours are locked by tests.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the change reads data the report already contained and renders it; no new input is parsed, no new request is made, and no score changed. No code path that receives, sends, or stores anything changed. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.126.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: a real scoring bug, found in the state IT agency\u2019s own reference documents \u2014 their file was right. One document\u2019s grade improved; no other grade moved.",
    body: [
      {
        kind: "p",
        html: "When a table has labels across the top <em>and</em> down the side, the corner cell labels both directions at once &mdash; and the PDF standard provides a third setting for exactly that case, &ldquo;Both,&rdquo; beside &ldquo;Row&rdquo; and &ldquo;Column.&rdquo; <strong>This checker recognised only two of the three.</strong> Because a table passes this check only when <em>every</em> header is marked, one correctly marked corner cell was enough to report the whole table as missing header directions and mark the document down. The bug was found in <strong>reference documents published by the Illinois Department of Innovation &amp; Technology</strong>, and their file was right: every one of its seven headers was properly marked. That document now scores <strong>100 instead of 89</strong>.",
      },
      {
        kind: "p",
        html: "Two things were checked before changing anything. First, the file itself was read directly &mdash; not the checker&rsquo;s own report &mdash; to confirm the markings really were there. Second, the other four documents from the same agency were re-examined the same way: <strong>their grades did not move</strong>, and two of them genuinely have no header directions anywhere in the file, which is a real gap under the PDF-specific standard even though the report already explains it may still satisfy WCAG. The fix-it advice was corrected as well: it had been steering authors <em>away</em> from the correct corner-cell marking. A new trap document locks the behavior, and was verified to fail against the old code with exactly the symptom the real document showed.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the change widens one comparison from two accepted values to three and corrects two lines of advice; no new input is parsed and no new code path exists. No code path that receives, sends, or stores anything changed. <strong>One stored grade improves on re-analysis; no grade worsens.</strong> No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.125.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: twenty-five new tests that prove the accuracy alarms can actually ring. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "A checkpoint that has only ever been passed proves less than it seems &mdash; nothing shows the alarm <em>works</em>. Twenty-five new tests close that gap. The decision rules behind the score ledger, the twin rule, and the page generator were gathered into one shared piece of code, and <strong>sabotage tests now feed those rules exactly the failures they exist to catch</strong>: a score that drifted, a per-area verdict that moved, a &ldquo;flawed twin&rdquo; that somehow outscored its corrected copy, a page template with a typo in a number slot. Each must set off its alarm &mdash; and stay quiet when nothing is wrong.",
      },
      {
        kind: "p",
        html: "Also pinned at the finest level: the exact line between a decorative speck and a real image (49 pixels is ignored, 50 is counted &mdash; the boundary behind last release&rsquo;s test-document fix), and the rule that made a wrongly-graded real report teach the checker humility (&ldquo;we could not read this page&rdquo; and &ldquo;these headings are empty&rdquo; are different statements). And every public page of this site now has its own render test with a one-main-heading rule &mdash; the landmark screen-reader users navigate by, which an accessibility checker of all sites should keep on its own pages.",
      },
      {
        kind: "p",
        html: "How this was reviewed: everything added is a test or a shared pure-logic module used by developer scripts; nothing runs on the server. No code path that receives, sends, or stores anything changed; no document&rsquo;s score moved. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.124.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: trap documents for Word, PowerPoint, and Excel, and a new fairness rule across matched pairs. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Until now the trap battery covered only PDFs. Fifteen new trap documents were hand-built in <strong>Word, PowerPoint, and Excel&rsquo;s own file formats</strong>, each around one designed answer known in advance: bold large text posing as headings (must be called fake), pictures whose description panel was never opened (the count must read 0 of 2), a table whose header row was never marked, a document with no title (readers hear the filename instead), slides with no titles at all, and a workbook still named &ldquo;Sheet1.&rdquo; Each sits beside a <em>done-right twin</em> that must pass clean &mdash; and every one of the <strong>115 traps returned its designed answer</strong>.",
      },
      {
        kind: "p",
        html: "A new rule is also enforced across every matched pair, in both batteries: <strong>the flawed version may never outscore the correct one</strong> &mdash; overall, or in the very area the flaw lives in. That sounds obvious; it is also the kind of promise that only holds if something checks it, and now something does, on every code change. The honest note, as always: the one first-run failure was the checker being <em>right</em> &mdash; the &ldquo;done-right&rdquo; twins genuinely lacked a language declaration, so the title-and-language check docked them correctly; the test documents were fixed to declare one, the way real exports do. The locked-in score ledger grew to 151 documents, and the trust page&rsquo;s inventory now lists all 115 traps.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the new traps come from a developer-only script that never runs on the server; the page changes are generated content; the technical guide (README) was corrected to current numbers. No code path that receives, sends, or stores anything changed; no real document&rsquo;s score moved. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.123.0",
    meta: "Reviewed <strong>2026-08-29</strong> · scope: three new accuracy gates on the checker itself, and a page explaining every gate. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Three new automatic gates now stand between every code change and this site, each built to guarantee the <strong>accuracy of your report</strong>, not just that the software runs. First, a <strong>score ledger</strong>: the exact score and per-area verdict of all 136 test documents is written down and locked in; if any change to the software would move any of those grades, the change is blocked until a person looks at the movement and approves it. No grade can drift silently. Second, a <strong>re-save test</strong>: every trap document is re-saved by a different tool &mdash; same content, different file bytes &mdash; and must receive the identical grade, digit for digit; how a file happens to be packaged can never change its grade. Third, <strong>live-site sentinels</strong>: after each deployment, trap documents with known answers are uploaded to this very site &mdash; the disguised scan must still score 0, the perfect document must still score 100 &mdash; proving the checker actually running here answers the same as the one that passed testing.",
      },
      {
        kind: "p",
        html: "Honest part, as always: the re-save test <strong>caught something on its very first run</strong>. The trap documents&rsquo; test images were unrealistically tiny &mdash; smaller than the checker&rsquo;s own &ldquo;ignore tiny decorations&rdquo; rule &mdash; which made one measurement depend on file packaging. The trap documents were rebuilt with realistic images (no real design program ships art that small), three of their locked-in scores moved for that stated reason, and the movement was approved through the new ledger &mdash; the exact workflow it exists for. The trust page now also opens a plain-language list of <strong>every way this app is tested before anything ships</strong>, twelve gates with their schedules, one click from the front page.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the gates are developer and build-machine scripts plus one committed list of scores; the sentinel check uploads only the app&rsquo;s own generated trap files, which are deleted after analysis like every upload. No code path that receives, sends, or stores anything changed; no real document&rsquo;s score moved. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.122.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: the trap-document battery doubled to 100 and published as a full inventory; the battery now runs on every code change. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "The battery of trap documents grew from 50 to <strong>100, with every designed answer returned correctly</strong>. The new fifty are modeled on the three programs behind most problem documents: <strong>Canva</strong> (beautiful posters exported with no reading structure at all, swarms of decorative shapes tagged as content, headlines that are pictures of words), <strong>InDesign</strong> (custom style names with and without their translation table, images whose description panel was never opened, header rows that are only styled bold), and <strong>Word</strong> (styled titles turned into one picture per line, &ldquo;tables&rdquo; drawn with spaces, files made with Print&nbsp;to&nbsp;PDF &mdash; which loses the reading structure, the title, and the language in one habit). Each family also includes documents done <em>right</em>, which must pass clean &mdash; and did.",
      },
      {
        kind: "p",
        html: "Two additions make the battery harder to doubt. First, the trust page now opens a <strong>full inventory of all 100 documents</strong> &mdash; each with a plain-language label and its verdict &mdash; drawn from a manifest file that only a fully verified battery run can produce, with a self-check that counts the listed cards against the same number the page&rsquo;s statistics use. Second, <strong>the battery now runs automatically on every code change</strong>: all 100 documents are rebuilt from scratch and re-judged, and a single wrong answer blocks the change from shipping. That is the battery&rsquo;s real job &mdash; every failure is a defect to find and fix, in a test document or in the checker itself, exactly how it caught a real bug once before.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the trap documents are files produced by a developer-only script that never runs on the server; the inventory is generated page content; the &ldquo;Can I trust this?&rdquo; link simply moved to the front of the menu. No code path that receives, sends, or stores anything changed; no score moved on any real document. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.121.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: routine dependency safety update — the third-party building blocks the software stands on, brought current. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "GitHub runs an automatic advisory watcher over every project it hosts; it had flagged three third-party components this software builds on, and all three are now updated. The most serious flag was on a small file-unpacking helper that has <strong>no fixed version anywhere</strong> &mdash; so the cure was removal: the browser engine that renders web pages for page check-ups was updated to a version that no longer uses that helper at all, and it is gone from the software entirely. The toolkit the site&rsquo;s buttons and menus are built from was brought to its patched line (the affected pieces were never used here to begin with), and a diagram-drawing tool used only while writing documentation &mdash; it never runs on the server &mdash; was updated past five advisories of its own.",
      },
      {
        kind: "p",
        html: "How this was verified before release: the full battery of 2,922 self-checks passed; a real web page was rendered end-to-end on the updated browser engine with the accessibility scan completing cleanly; the site&rsquo;s own pages were checked visually on the updated toolkit; and the component that reads Word, PowerPoint, and Excel files was deliberately left untouched &mdash; so no document&rsquo;s score can shift from this update.",
      },
      {
        kind: "p",
        html: "No code path that receives, sends, or stores anything changed. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.120.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: the trap-document battery grown to 50, and the trust page teaching the industry checklist by name. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "The battery of trap documents grew from 39 to <strong>50, with every designed answer still returned correctly</strong>. The new traps round out coverage: a twelve-page document with no bookmarks beside an identical one with them (only the first is flagged); a one-page cover sheet that must not be punished for being small; an image marked decorative yet also tagged as content with no description (the tag is the author&rsquo;s claim, so the missing description is flagged); pages rotated sideways; a mathematical formula with no spoken form beside one with it; a file carrying <strong>three unrelated defects at once</strong>, all three caught in one report; and a &ldquo;grand good twin&rdquo; that does everything right &mdash; and scores a perfect 100, proving the checker recognizes complete work, not just mistakes.",
      },
      {
        kind: "p",
        html: "Worth recording, again, because it is the honest part: two of the three traps that initially failed were OUR traps built wrong, and the checker&rsquo;s own rules won both arguments &mdash; a 48-character &ldquo;cover sheet&rdquo; really is too little text to call a readable document, and a &ldquo;good&rdquo; sample genuinely lacked the title-display setting another trap exists to catch. The third was a wording mismatch in the test itself. The trust page also now teaches the industry checklist by name: all 31 points of the <strong>Matterhorn Protocol</strong>, with the chain spelled out &mdash; the laws name WCAG, and Matterhorn (published by the same industry body that builds the veraPDF referee) translates WCAG into the 31 PDF-specific checks professionals test. The closing section now also says plainly what the app is built from: qpdf, veraPDF, and Matterhorn &mdash; tools used daily by remediators and certified specialists worldwide.",
      },
      {
        kind: "p",
        html: "The trust page also gained three sections managers asked for. <strong>&ldquo;Does it actually work?&rdquo;</strong> shows the fail &rarr; fix &rarr; re-check &rarr; pass loop with live numbers &mdash; how many documents came back for a second check-up after repairs in the last 30 days, and how many climbed to an A: the same file failed and then passed is evidence no sales pitch can fake. An <strong>honest SiteImprove comparison</strong>: what SiteImprove does well (watching whole websites over time), what this does well (one file, one minute, free), and what each is not built for &mdash; both viable, different jobs. And the <strong>self-checks are now shown with examples</strong> in plain words (a scanned page with no readable text must score zero; the on-screen grade must match the downloaded report digit for digit), with the release rule stated: all must pass, one failure stops a release cold. The project-history section now links to the public change log and every numbered version on GitHub.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the new traps are files produced by a developer-only script that never runs on the server; the page changes are generated content. No code path that receives, sends, or stores anything changed; no score moved on any real document. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.119.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: the trust page joined the app properly, menu rows stopped breaking words in half, and the site gained a sitemap. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "The &ldquo;Can I trust this?&rdquo; page described below now lives fully inside the site &mdash; same menu, same look, same footer as every other page &mdash; rather than as a separate standalone file. Its content is still produced by the same generator that keeps its numbers current, and a test guarantees the page and the emailable document version stay word-for-word identical. Its project timeline now reads newest-first. The menus at the top and bottom of every page were also repaired: on mid-sized screens they had been squeezing entries onto two lines mid-word (&ldquo;What&rsquo;s / New&rdquo;); rows now wrap as whole entries, never inside a word.",
      },
      {
        kind: "p",
        html: "Housekeeping for search engines, prompted by an external report card on our page metadata (94 out of 100): the site now publishes a <strong>sitemap</strong> &mdash; a machine-readable list of its public pages, refreshed with a real date whenever the trust page is regenerated &mdash; and the robots file points to it. The sitemap lists only pages meant for the public; addresses the robots file asks crawlers to skip are deliberately excluded, and a test keeps the two files from ever contradicting each other. The site&rsquo;s one-line description was shortened so search results and shared links stop cutting it off mid-sentence.",
      },
      {
        kind: "p",
        html: "How this was reviewed: appearance, navigation, and two static text files for search engines. The page renders the same generator-produced content as before; no code runs on it, nothing is collected, and no score moved. No web address handling, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.118.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: a new &ldquo;Can I trust this?&rdquo; page on the site, and the trap-document battery doubled. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "The site now answers its own hardest question. A new page &mdash; <strong>&ldquo;Can I trust this?&rdquo;</strong> in the menu at the top and bottom of every screen &mdash; lays out, in plain English, how this checker is verified: the laws it serves (Title II of the ADA, the Illinois IITAA, and the WCAG rulebook both point to, each linked to its official source), the independent referee program that co-signs every report, the battery of trap documents built to fool it, the working sessions with internal and external accessibility specialists, and the grade disputes it lost in public and fixed the same day. A large dated stamp shows exactly when its numbers were pulled from the live system, so a reader can always see how fresh the page is; it is regenerated with current numbers at every release.",
      },
      {
        kind: "p",
        html: "The trap battery described in the previous entry more than doubled, from 18 documents to <strong>39</strong> &mdash; adding, among others: headings that skip levels, headings that exist but say nothing, a title that is really a filename, header cells that point in no direction, bullets typed as plain text, tables nested inside tables, rows that do not line up, links that read &ldquo;click here&rdquo;, links no structure claims, footnotes that cannot be linked to, internal maps that loop in a circle, and hidden scripted actions &mdash; plus two &ldquo;good twin&rdquo; documents built CORRECTLY in unusual ways, which the checker must praise, not flag. <strong>All 39 held on the first run.</strong>",
      },
      {
        kind: "p",
        html: "How this was reviewed: the new page is a plain, static page &mdash; it runs no code, collects nothing, and has no form; the program that refreshes it runs only on the developer&rsquo;s machine, never on the server. A test now guarantees the page served by the site is byte-for-byte identical to the document version shared by email, so the two can never quietly disagree. No score changed, and no web address, stored record, or retention period changed beyond the one new page.",
      },
    ],
  },
  {
    version: "v1.117.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: a new battery of trap documents built to catch this checker being wrong, one real bug it caught, and the fix. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "A fair question was put to us: how do we know this checker actually works? Running it on real documents only proves it agrees with itself. So we built eighteen small PDF documents designed to trick it, each one constructed so the correct answer is known in advance: a document with a perfect title and language that is secretly just one big photograph; a description field filled with nothing but spaces; internal structure that loops back on itself; headings that are really whole paragraphs in disguise; a form with no labels next to an identical form with proper ones; the leftovers design tools leave behind; and text carrying hostile computer code, to prove it stays harmless. The checker was tested against all eighteen, and the battery can be re-run by anyone at any time &mdash; the documents are rebuilt from scratch on every run, so there is nothing to go stale.",
      },
      {
        kind: "p",
        html: "The battery caught one real bug, which is exactly what it is for. A picture description consisting only of blank spaces was being counted as a real description, because the check asked &ldquo;is there anything in the field?&rdquo; rather than &ldquo;is there anything a person would hear?&rdquo;. A screen reader reading three spaces says nothing. Fixed the same day, for both of the two fields a PDF can carry a description in &mdash; and we checked every real document in our test set: none of them has this defect, so no existing score changes. Three other traps initially failed and turned out to be OUR traps built wrong, not the checker &mdash; in each case the checker&rsquo;s existing judgment held up under scrutiny, including its deliberate choice not to call a fully-tagged image document &ldquo;a scan&rdquo;, since such a document can legitimately carry its text in its descriptions.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the fix is one word&rsquo;s worth of logic (trim before testing emptiness) in the reading of documents, plus two developer-only scripts that never run on the server. After the change, all 54 test documents &mdash; 36 real and 18 synthetic &mdash; pass every bookkeeping check, and not one real document&rsquo;s score moved. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.116.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: a full security review of the day&rsquo;s thirteen releases, the two small things it turned up, and a complete re-verification of every test document. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "At the end of a day with many releases, we reviewed all of them together as one body of change &mdash; every new way document content flows into a report was traced from the file to the screen, to the saved copy, and to the downloadable export. <strong>No security problem was found</strong>: text quoted from a document is always displayed through escaping that prevents it acting as code, the new internal walks over document structure are strictly bounded, and the additions to the status page are the same numbers it already published, written out readably. The two current advisories in our third-party libraries were checked and neither applies: one concerns a login form component this site does not use (and there are no logins), the other only runs while installing developer tooling, never while serving visitors.",
      },
      {
        kind: "p",
        html: "The review did surface two small things, both fixed the same day. First, an earlier safeguard &mdash; ignoring pages whose text our reader provably cannot match to the document&rsquo;s structure &mdash; protected headings but not two other checks, which could in principle describe a photo as text or misquote a link on such a page. Those checks now respect the same page-by-page verdict. Second, a purely cosmetic quirk: a document containing a particular word in a heading could make one line of <em>its own report</em> display a neutral marker instead of a failure mark, with the score and grade unaffected. The report now judges only its own wording, never the document&rsquo;s, when choosing icons.",
      },
      {
        kind: "p",
        html: "Alongside the review, every one of the 36 documents we keep for testing was run through the full pipeline with the bookkeeping checked document by document: the letter grade always matches the score, every category&rsquo;s weighting matches the published table for its format, no score ever exceeds the ceiling its worst finding imposes, and the one deliberately-unsupported legacy file is refused exactly as designed. The same set was run before and after today&rsquo;s fixes: <strong>not one document&rsquo;s score or grade moved</strong>. One visible change rides along: on the checklist panel, &ldquo;Issues found&rdquo; is now marked in red rather than amber, so good and bad read at a glance. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.115.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: laying one panel out in a single column with larger step numbers. No wording, scoring, or data changed.",
    body: [
      {
        kind: "p",
        html: "The last of three passes over the checklist panel described below. The first two settled which findings belong to which checkpoint and shaded alternate rows, but left the page reading unevenly &mdash; one column in places, two in others, and in one spot a shaded row that stopped halfway across. It now runs as a single column from the first checkpoint to the thirty-first, so every checkpoint is plainly its own row and the shading always crosses the full width.",
      },
      {
        kind: "p",
        html: "Each checkpoint&rsquo;s number is now printed large enough to see at a glance. That is worth the space here because the checklist is a numbered standard: the number is how someone matches a finding in this report against the same checkpoint in the industry document, or in the professional tools that evaluators use. The panel is longer than it was, which is the trade &mdash; thirty-one rows read top to bottom instead of tiled two across, and on a document with many findings that is what makes each step visible.",
      },
      {
        kind: "p",
        html: "How this was reviewed: appearance only. The same checkpoints, the same wording, the same evidence, and the same rule that this section never shows a total or a pass mark. No new information is shown, collected, sent, or stored; no score moved; and no web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.114.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: shading alternate rows of one panel so each row reads as one thing. No wording, scoring, or data changed.",
    body: [
      {
        kind: "p",
        html: "A follow-on to the change described below. That one settled which findings belong to which checkpoint; this one makes the line between checkpoints visible, by shading every other row very lightly. The care needed here is that a row on this panel is not simply a list item: a checkpoint with findings fills a row on its own, while two short ones sit side by side. Shading every other <em>item</em> would have tinted one half of a pair and left the other plain, which looks like a fault rather than a stripe, so the shading follows the actual row instead &mdash; both halves of a pair always match.",
      },
      {
        kind: "p",
        html: "Worth recording because it is the kind of detail that gets waved through: the first shade we tried was three shades of grey away from the background, which is correct in principle and invisible in practice. It was rejected by looking at the rendered page rather than by reading the code, and replaced with the slightly stronger tone the rest of the report already uses for raised panels. Nothing else changed: the same checkpoints, the same wording, the same evidence, and the same rule that this section never shows a total or a pass mark.",
      },
      {
        kind: "p",
        html: "How this was reviewed: appearance only &mdash; no new information is shown, collected, sent, or stored, and no score moved. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.113.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: the layout of one panel on the report, so a document with many findings can be read. No wording, scoring, or data changed.",
    body: [
      {
        kind: "p",
        html: "Reports carry a section that lays this tool&rsquo;s findings out against the PDF industry&rsquo;s 31-point checklist. It was arranged in two columns, and a document with a lot of problems became hard to follow: a checkpoint carrying five long technical findings sat beside one carrying none, so half the page was empty and it took effort to see which findings belonged to which heading. A reader told us exactly that. A checkpoint that has findings now takes the full width of the page, with its findings directly underneath it and a line down the left tying them together; the short, clean checkpoints still sit two to a row, which is what they suit.",
      },
      {
        kind: "p",
        html: "The findings themselves now line up in columns, so the long technical quotations start at the same place and a sentence that runs onto a second line stays indented instead of returning to the far left. Nothing about the content changed &mdash; the same checkpoints, the same wording, the same evidence, and the same rule that this section never shows a total or a pass mark, because a second number beside a grade is read as a second grade.",
      },
      {
        kind: "p",
        html: "How this was reviewed: this release changes appearance only &mdash; no new information is shown, collected, sent, or stored, and no score moved. It was checked by eye as well as by test, rendered against a 246-page report carrying the same findings as the one that prompted the report. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.112.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: making the machine-readable version of this page easier for a person to read. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "This page has a plain-data version that monitoring tools read, and anyone can open it. It reported sizes only as exact byte counts &mdash; <em>58131922944</em> for the free space on the server&rsquo;s disk, for instance &mdash; while the page you are reading has always shown the same figure as &ldquo;54.1 GB&rdquo;. The data version now carries both: the exact number, and the same number written the way people read it. Nothing was removed, and the exact counts remain the authoritative ones.",
      },
      {
        kind: "p",
        html: "The two versions now share a single piece of code for turning a byte count into words, rather than each having its own. That is the whole point of the change: two separate versions of the same calculation eventually disagree, and a page saying one thing beside data saying another is worse than either alone. One consequence worth naming: a size that cannot be read now says &ldquo;unknown&rdquo; instead of showing as zero, because an unreadable figure should never look like an empty disk.",
      },
      {
        kind: "p",
        html: "How this was reviewed: the added values are the same numbers already published, simply written out &mdash; they reveal nothing further about the server. This page&rsquo;s privacy test pins the exact list of fields it is allowed to publish, so the two additions had to be reviewed and approved deliberately rather than slipping in unnoticed. No web address, stored record, or retention period changed, and no score changed.",
      },
    ],
  },
  {
    version: "v1.111.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: images that are not in a document were being counted against it. One report goes from a C to an A. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "The remediator of a document told us that two images we had marked as needing a description &ldquo;aren&rsquo;t in the text&rdquo;. That was correct. The document contains four pictures, and every one of them already carries a description. The two we complained about are not pictures in that report at all: they are leftovers from a page that was rebuilt at some point &mdash; a scrap of an older version left inside the file, sitting on no page, connected to nothing, and impossible for a screen reader to reach. We were counting them as if they were real content. The report scores <strong>100 out of 100</strong>; we had given it 79.",
      },
      {
        kind: "p",
        html: "The mistake was in how we decided whether a piece of a document is really part of it. We had been asking each piece on its own &mdash; <em>does this one say who its parent is?</em> &mdash; which is true even when the parent is itself an abandoned scrap. Whether something is really in a document depends on the path back to the top, so we now follow that path instead of taking a single step. This kind of leftover is completely ordinary: it is what design and layout programs leave behind when a page is remade after being prepared for accessibility, and this file was made in Canva. Nothing about the submitted document needed fixing.",
      },
      {
        kind: "p",
        html: "How this was reviewed: we read the file&rsquo;s own internal structure before changing any code, and confirmed the picture exactly &mdash; ten leftover markers of this kind in total, four belonging to real images, four already correctly ignored, and exactly two being wrongly counted. Because this changes scores, all 29 documents we keep for testing were re-measured: <strong>not one of them moved</strong>, because none of them carries leftovers like these. This is the second time in two days that someone questioned a grade and turned out to be right; both times we read the document rather than defending the score. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.110.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: how headings are judged, and one piece of advice that pointed the wrong way. Some documents will score lower. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Someone asked us to check whether a report&rsquo;s findings were actually correct, so we read the document itself rather than re-running the tool and trusting it. The findings held up &mdash; but one of them was far too kind. The report noted that the document&rsquo;s headings &ldquo;skip levels&rdquo; and marked it down modestly for that. In truth, of its 96 headings, 19 contained no words at all, 14 were entire paragraphs marked as though they were headings, and 29 stopped in the middle of a word &mdash; things like &ldquo;Population d&rdquo; and &ldquo;property crime a&rdquo;. Only about a third were headings in any useful sense. Headings are how most screen-reader users move around a long document, in the way a sighted reader skims for bold titles; an outline like that leaves them landing on silence and half-sentences. The report was already listing those broken headings on screen and giving them no weight in the score. Now it weighs them.",
      },
      {
        kind: "p",
        html: "The second fix is a piece of advice that sent people the wrong way. The same document was told that 13 of its lists were &ldquo;missing&rdquo; the part that holds each item&rsquo;s text, and to go and add them. Nothing was missing: all 43 of them are there, spelled with one letter in the wrong case, and the document never tells software what that spelling means. Following the old advice would have meant hours of work rebuilding something that already existed. The report now says the parts are almost certainly present under the wrong name, and gives the actual repair &mdash; a single line in the document&rsquo;s tag dictionary.",
      },
      {
        kind: "p",
        html: "How this was reviewed, and one thing worth admitting. This release changes scores, so it was checked as one: all 27 documents we keep for exactly this purpose were re-measured, and 26 came out with precisely the same score and grade &mdash; the only one that moved is the report that prompted the question. Along the way our first attempt got it wrong: it dropped one of our known-good documents from a perfect score to a middling one. Rather than accept that, we looked, and found the cause was on our side &mdash; on certain pages the software we use to read PDFs cannot tell us which words belong to which heading, and five perfectly ordinary headings had looked empty as a result. Pages we cannot read properly are now left out of the count instead of being held against the document, because &ldquo;we could not check this&rdquo; and &ldquo;this is broken&rdquo; are different statements. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.109.1",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: a one-minute limit on the server&rsquo;s front door that was cutting off long audits. One configuration line. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "The release described below gave long documents up to two minutes to be checked. When we tested that on the live site rather than assuming it, we found a second limit we had not changed: the program that answers web requests before passing them to the audit tool was still hanging up after one minute. A 246-page annual report that the tool now finishes in <strong>59.8 seconds</strong> was being cut off at 61 &mdash; failing by a margin of about one second, which is why it looked intermittent. Nothing in our own records showed this, because the request was ended by the front door rather than by the tool, so there was nothing for the tool to write down.",
      },
      {
        kind: "p",
        html: "The waiting screen people see in a browser was never affected: it asks for the work to start and then checks back every second, so no single request is ever long. What was affected is the way our own scanner &mdash; the one that checks published documents across agency websites &mdash; asks for an audit, because it waits for the whole answer in one go. The limit is now three minutes, and the same report comes back complete, with both of the independent standards checks included.",
      },
      {
        kind: "p",
        html: "This is the second time a limit sitting <em>in front of</em> the tool has quietly broken something that worked, so we have recorded it the same way we recorded the first: the required setting is written down in the code alongside a test that fails the build if the audit is ever allowed to take longer than the front door will wait. The setting itself lives on the server rather than in the code, so the test cannot check the server &mdash; what it can do is make sure the two are never designed to disagree. No web address, stored record, or retention period changed, and no score changed.",
      },
    ],
  },
  {
    version: "v1.109.0",
    meta: "Reviewed <strong>2026-08-28</strong> · scope: why some long documents were refused instead of graded, and why the site sometimes reported itself as unwell when it was not. No scoring rule changed. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Someone asked us to check a 246-page annual report and the tool refused it, saying the file was <em>&ldquo;too complex to analyze within the time limit&rdquo;</em>. That was wrong, and it was our fault rather than the document&rsquo;s. We timed the document on the live server: the part that reads a PDF&rsquo;s structure finished it in <strong>under two seconds</strong>. Nothing about the file was difficult. What actually happened is that the tool runs several checking programs on one small server, and it had been starting them all at the same moment. They crowded each other out, and one of them was stopped by its own stopwatch while it was sitting waiting for a turn &mdash; not while it was working. The message the author then received blamed their document, and an author who believes that goes off and breaks up a perfectly good report for no reason.",
      },
      {
        kind: "p",
        html: "The same crowding explains something visitors saw at the top of the page: a red <em>&ldquo;audit server offline&rdquo;</em> mark, or an amber <em>&ldquo;degraded&rdquo;</em> one, during and after a large document was checked. The server was not offline. It was busy enough that its own health check could not get a word in, and &mdash; this is the part that made it look worse than it was &mdash; a failed health check was remembered for ten minutes, so the warning stayed up long after everything was working again. We confirmed that directly: one of the programs was answering normally in about two seconds while the page was still describing it as down.",
      },
      {
        kind: "p",
        html: "Four things changed. The checks now run <strong>in order</strong> rather than all at once, so none of them can starve another. The heaviest program &mdash; the independent validator that checks a file against the PDF accessibility standard &mdash; now runs its two checks one after the other instead of together, which halves the memory a single audit needs. Long documents are given <strong>up to two minutes</strong> rather than one, and the waiting screen says so. And a failed health check is now re-tested after a minute instead of being remembered for ten, so the warning clears itself once the server is free. The refusal message was rewritten as well: it no longer tells you your document is too complex, it explains that this is usually about timing, and it asks you to try again before it suggests anything else.",
      },
      {
        kind: "p",
        html: "How this was reviewed: this release adds nothing that receives, sends, or stores information. There is no new page, no new form field, no new address the tool talks to, no new program installed, and no change to what is recorded or how long it is kept. <strong>No scoring rule changed</strong> &mdash; a document that scored 78 yesterday scores 78 today. What changed is that documents which were previously refused now get a grade at all. The report in question now completes in about two seconds and scores 56 out of 100; it does have real accessibility problems, it simply could never be told so. We also checked our own records: only 17 audits have ever failed this way, three of them this document while we were investigating, so there is no backlog of wrongly-refused files to re-check.",
      },
    ],
  },
  {
    version: "v1.108.0",
    meta: "Reviewed <strong>2026-08-27</strong> · scope: better wording on one table finding, and an explanation of why two experts can disagree about it. No score changed. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "A table header can be marked correctly and still not say <em>which way it points</em> &mdash; whether it labels the column beneath it or the row beside it. The report was asking authors to set that direction without saying which value to use where, and in the step-by-step view it was telling people to &ldquo;mark a header row&rdquo; on documents whose header row was already marked. It now gives the actual rule: the cells along the top label what is beneath them, the cells down the left label what is across from them, and the empty corner cell needs nothing. It also points out that in Word you rarely need to do this by hand &mdash; tick the Header Row box and Word writes it for you.",
      },
      {
        kind: "p",
        html: "The more useful addition is an explanation of something that confuses people regularly. An author may be told by one expert that their file is fully compliant, and by this report that something is missing, and <strong>both can be right &mdash; they are measuring against different rulebooks</strong>. The PDF-specific standard treats a header with no direction as a defect outright. The web content guidelines only ask that the connection between headers and data be workable by software, and do not insist on this particular way of doing it. The report now says so plainly, and ends with the practical point: setting the direction satisfies both, so the disagreement does not need settling.",
      },
      {
        kind: "p",
        html: "This came from someone sending us a document and questioning the result &mdash; the second in two days. On the first, the tool was wrong and we changed it. On this one the tool was right, and we checked that properly before saying so: none of the 16 cells in that table carried the information in question, in any of the forms the standard allows. So this release changes wording only. The document scores exactly what it scored before, all 27 of our test documents are unchanged, and this finding is still reported as a &ldquo;not yet ready&rdquo; note rather than a declared failure &mdash; which is precisely what the new wording explains. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.107.0",
    meta: "Reviewed <strong>2026-08-27</strong> · scope: one measurement we were getting wrong, and two places the report was overstating a problem. Some forms will score higher than before. Nothing new is received, sent, or stored.",
    body: [
      {
        kind: "p",
        html: "Someone told us a score was wrong, and it was. A form built by the State&rsquo;s own accessibility team was marked down for &ldquo;reading order&rdquo;, and its author said the document was fine. They were right. The check compares the order the document is <em>tagged</em> in against the order it is <em>painted</em> in &mdash; useful for ordinary documents, but meaningless for a form, because a form paints its field labels last no matter how carefully they are tagged. The better the form was built, the worse it scored. In this case the whole mark-down came from four labels reading &ldquo;Order Date&rdquo;, &ldquo;City&rdquo;, &ldquo;State&rdquo; and &ldquo;ZIP&rdquo;. The report now says plainly that it cannot judge reading order in a form, and tells you how to check it yourself: tab through the form and see whether the cursor moves the way a person would fill it in, then listen to it with a screen reader.",
      },
      {
        kind: "p",
        html: "Two related over-statements are fixed as well. The report was drawing a red cross beside <em>every</em> line on a low-scoring card &mdash; including plain facts like how many pages the document has, and including its own note saying the measurement was not necessarily a problem. Those now show as neutral points. And the note about words being part of a picture was giving a full correction to authors who had already done the right thing by describing the image; it now says so, and marks itself as advice rather than a fault.",
      },
      {
        kind: "p",
        html: "How this was reviewed: this release changes a score, so it was checked as one. Every one of the 27 documents we keep for exactly this purpose was re-measured, and each of them &mdash; apart from the form &mdash; came out with precisely the same score and grade as before. Being straight about the trade: a form that genuinely has a bad reading order will no longer lose points for it here, because the measurement could not tell a good form from a bad one. We would rather say &ldquo;we cannot measure this, here is how to check it&rdquo; than keep publishing a verdict we know is unreliable. No web address, stored record, or retention period changed.",
      },
    ],
  },
  {
    version: "v1.106.0",
    meta: "Reviewed <strong>2026-08-27</strong> · scope: where the note described just below appears, and a correction to what it said. Nothing new is received, sent, stored, or scored.",
    body: [
      {
        kind: "p",
        html: "The note about lettering that may not be real text now also appears in the plain-language step list &mdash; the view most people actually read &mdash; instead of only in the detailed report. It leads by answering the question the report otherwise raises: <em>what images? I never added one.</em>",
      },
      {
        kind: "p",
        html: "We also got the explanation wrong the first time, and would rather say so than quietly change it. The previous release stated that Word had flattened text into a picture, and told authors to remove the visual effect on that text and save the PDF again. Looking more closely at the document that prompted the work, its letterhead words were not a picture at all &mdash; they were letter <em>shapes</em>, traced outlines inside a piece of pasted artwork. No export setting brings those back. Someone following the old advice would have gone looking in Word for an effect that was never there. The note now explains that there are two different causes, and that only one of them can be repaired: lettering baked into a logo or letterhead cannot be recovered, so the same wording needs to appear as ordinary text elsewhere on the page, while text that merely carries an effect does come through as text once the effect is removed.",
      },
      {
        kind: "p",
        html: "Two smaller corrections in the same spirit. The previous entry said every flagged item we inspected by hand was a genuine problem; checking the remaining ones found three genuine and one not (a solid coloured callout box behind a chart, whose text is perfectly readable). And the announcement about this feature was rewritten in place rather than shown again, because that release was never published to the live site &mdash; nobody had read the original wording. How it was reviewed: this release changes wording and where the wording appears. No web address, stored record, retention period, or document score changed, and all 27 test documents come out with exactly the same scores and grades as before.",
      },
    ],
  },
  {
    version: "v1.105.0",
    meta: "Reviewed <strong>2026-08-27</strong> · scope: one new thing the report can tell you about your document. Nothing new is received, sent, stored, or scored.",
    body: [
      {
        kind: "p",
        html: "Some documents contain words that are not really words. When a PDF is made from Word, text that has a visual effect on it &mdash; a drop shadow, an outline, a glow, a reflection, or a colour that fades or is see-through &mdash; can be flattened into a picture, one picture per line. It still looks perfect on screen. But a screen reader has nothing to read out, find-on-this-page cannot search it, it will not rearrange itself when someone zooms in, and it goes blurry when magnified. A real board agenda is what brought this to light: the letterhead carrying the agency&rsquo;s own name had become pictures, and nothing in the report said so.",
      },
      {
        kind: "p",
        html: "The report now points this out when it sees it, and says what to do &mdash; which is the opposite of the old advice. Adding a description to the picture does not bring the words back; the repair belongs in the Word file, not in Acrobat. The note also gives you a check you can run yourself in about ten seconds: open the PDF and try to select those words with your mouse. If they highlight, they are real text. If nothing highlights, they are a picture. This is a problem no check inside Word can find, because in the Word file it is still ordinary text &mdash; it only becomes a picture at the moment the PDF is made.",
      },
      {
        kind: "p",
        html: "How it was reviewed: this only looks at information the tool had already read out of the document &mdash; the recorded width and height of each picture &mdash; so nothing new is opened, run, sent, or kept, and no web address or stored record changed. It adds a note to the report and <strong>cannot change anyone&rsquo;s score</strong>: all 27 test documents come out with exactly the same scores and grades as before. And because recognising a shape is a clue rather than a certainty, the note is deliberately worded as something to check rather than a failure it declares &mdash; a rule the automated tests enforce.",
      },
    ],
  },
  {
    version: "v1.104.0",
    meta: "Reviewed <strong>2026-08-27</strong> · scope: removing the notice described in the two entries below. Nothing replaced it, and nothing about what is received, sent, stored, or scored changed.",
    body: [
      {
        kind: "p",
        html: "The notice that asked you to confirm you had read it &mdash; and held the page still until you did &mdash; has been withdrawn while we reconsider how it should look and work. Everything that existed for it is gone: the notice, the hold on the page, the block on checking or fixing a file, and the single date-and-time value it saved in your browser. Nothing was added in its place, so this release removes the only thing this service had ever asked your browser to remember on its own behalf. Uploading, checking, and fixing files all behave exactly as they did before that notice was written.",
      },
      {
        kind: "p",
        html: "Worth stating plainly for this record: <strong>the two releases that introduced the notice were never put onto the live site</strong>. So nobody ever saw it, no browser ever saved anything for it, and there is nothing to undo or clean up on anyone&rsquo;s machine &mdash; the entries below describe work that only ever existed in our source code.",
      },
      {
        kind: "p",
        html: "What has <em>not</em> changed is the honesty this was meant to serve. Every report still carries the same message it did: this tool checks roughly 30&ndash;40% of accessibility problems, the same is true of every automated checker, the rest has to be checked by a person, and a good score does not mean the document is accessible &mdash; with links to the independent studies those figures come from. Only the notice that interrupted you was removed, not the disclosure itself.",
      },
    ],
  },
  {
    version: "v1.103.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: how the notice described just below looks and behaves. Nothing about what is received, sent, stored, or scored changed &mdash; the acknowledgment still never leaves your browser.",
    body: [
      {
        kind: "p",
        html: "The notice now holds the page still until you answer it: the page will not scroll, and the area behind it dims so it is obvious why. We also rewrote it in plain language &mdash; no jargon, no acronyms &mdash; because the point is that anyone can understand it. It says the tool finds <strong>some</strong> accessibility problems and not all of them, that checkers like this one (including the ones built into Adobe Acrobat and Microsoft Word) catch only about 30&ndash;40% of the problems in a document, and that the rest can only be found by a person opening the file and looking. Then the sentence the whole notice exists for: a good score means the document passed the checks a computer can run &mdash; it does not mean the document is accessible.",
      },
      {
        kind: "p",
        html: "One earlier decision is reversed here, and we would rather say so than quietly change it. The previous release deliberately did <em>not</em> hold the page still, on the reasoning that trapping someone in a pop-up is itself an accessibility fault. Holding the page still changes that calculation: if the page cannot scroll, then a keyboard user could still tab onto things they can no longer reach, and someone using a screen reader would get no signal that the rest of the page is inactive. So the notice is now announced properly as a dialog, keeps the keyboard inside it, and is released by its own button &mdash; which is the standard, accessible way to do this, and is not the kind of trap the guidelines prohibit. There is no &ldquo;close&rdquo; or Escape shortcut on purpose, because the acknowledgment is required; the button you need is where the keyboard lands first.",
      },
      {
        kind: "p",
        html: "Two things are guarded by automated test because failing at them would be serious and easy to miss: the page is released both when you acknowledge <em>and</em> if the notice ever goes away for any other reason, so a stuck, unscrollable page can never outlive it; and someone who has already acknowledged never has their page held still at all. No web address, stored record, retention period, or document score changed in this release.",
      },
    ],
  },
  {
    version: "v1.102.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: a notice you have to acknowledge before checking a file, and a wider version of the same notice on every report. Nothing new is received, sent, or stored &mdash; the acknowledgment never leaves your browser.",
    body: [
      {
        kind: "p",
        html: "Automated checkers can only test <strong>part</strong> of accessibility &mdash; roughly 30&ndash;40% of issues in independent testing, and that is true of every checker, including Adobe Acrobat&rsquo;s, PAC, and Word&rsquo;s. The rest is judgment no software can make: whether the text describing an image actually describes it, whether a screen reader reads the page in an order that makes sense, whether a complicated table can be navigated. So the tool now says so plainly and asks you to confirm you have read it before it will check a file. Every report carries the same split at every grade &mdash; not only the good ones, as before &mdash; with the studies behind the figures linked so you can read them yourself.",
      },
      {
        kind: "p",
        html: "What that acknowledgment is, precisely: a single date-and-time value saved by your own browser, so the notice does not reappear for a week. It is not a cookie, it is never sent to us, and nothing about you is recorded &mdash; this service has no accounts and stores no identifiers. Being straight about what that means: it shows the notice was shown and required on a device, not who agreed to it. Recording that would mean identifying visitors, which we deliberately do not do. If the saved value is missing, unreadable, or has been tampered with, the notice simply comes back and the tool stays closed until it is acknowledged again.",
      },
      {
        kind: "p",
        html: "The notice deliberately does <strong>not</strong> trap you in a pop-up. There is no dark overlay, nothing steals your keyboard, and the rest of the page &mdash; the FAQs, the technical details, the Matterhorn checklist &mdash; stays open to read without acknowledging anything. Only <em>starting work</em> on a file is held back. A pop-up that seized keyboard focus would be an accessibility fault in an accessibility tool, which is the one place it cannot be excused. No part of this release changed a web address, a stored record, how long anything is kept, or how any document is scored.",
      },
    ],
  },
  {
    version: "v1.101.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: one explanatory card on the landing page's Matterhorn checklist. Nothing received, sent, stored, or scored differently.",
    body: [
      {
        kind: "p",
        html: "The checklist now answers a fair question up front: why is it only about PDFs? The Matterhorn Protocol is the test model for PDF/UA, a standard written for the PDF format alone, so its checkpoints have no meaning for Word, PowerPoint, or Excel files &mdash; which this tool still checks fully, under their own per-format audits. The card says both halves out loud (each pinned by an automated test, so neither wrong reading can creep back), points at the technical-details page for the per-format checks, and links the protocol&rsquo;s specification at the PDF Association &mdash; static, repository-authored copy whose only new outbound link opens the PDF Association&rsquo;s own page.",
      },
    ],
  },
  {
    version: "v1.100.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: two new endpoints that let the page show real progress while an audit runs. The checks themselves are the same code; policy v1.17 describes the one small retention nuance honestly.",
    body: [
      {
        kind: "p",
        html: "Instead of one silent request, the page can now start an audit and ask the server how it&rsquo;s going: which steps are running, which are done. The audit itself is the exact same pipeline &mdash; the code was moved, not copied, and the existing automated tests pass unchanged against it, which is the proof the two paths cannot drift. What the progress job holds is step states and, once finished, the same report the old endpoint would have returned &mdash; in server memory only, never on disk or in the database, deleted the moment the page collects it or after ten minutes.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Hardened",
            html: "<strong>No identity, no guessing, no oracle.</strong> Progress jobs carry no account or address &mdash; like remediation, an unguessable token returned once is the only key, stored only as a cryptographic hash and compared in constant time. Asking about a wrong job and asking with a wrong key are deliberately indistinguishable. The store is capacity-capped, every job has a hard timeout, and results are handed over exactly once.",
          },
          {
            badge: "Note",
            html: "<strong>Progress is observed, never invented.</strong> Each step&rsquo;s state flips only when the pipeline actually reports it, and there is no percentage anywhere &mdash; the slow steps (the two veraPDF engine passes) expose none, and showing one would be fiction. An automated test pins that rule.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.99.1",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: two lines of wording on the waiting screen. Nothing received, sent, stored, or scored differently.",
    body: [
      {
        kind: "p",
        html: "The waiting screen&rsquo;s two veraPDF lines now say &ldquo;pass 1 of 2&rdquo; and &ldquo;pass 2 of 2, both run together.&rdquo; The second half of that phrase is the honest part: the two passes run at the same time and the page hears nothing until both finish, so numbering alone would imply step-by-step progress the page cannot actually see.",
      },
    ],
  },
  {
    version: "v1.99.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: what the page shows while an audit is running. Nothing new is received, sent, or stored; no scoring change.",
    body: [
      {
        kind: "p",
        html: "A real report of an audit that &ldquo;just spins&rdquo; turned out to be a healthy 26-second run on a design-heavy PDF with no feedback on screen. The waiting screen now rotates through the actual checks being run, counts the seconds, and — after 15 and 60 seconds — explains truthfully why some documents take longer and that every step has a hard server-side timeout. The upload area also says up front that analysis can take up to a minute.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Honesty was the review.</strong> The server reports nothing until an audit finishes, so the rotating list deliberately cycles instead of claiming step-by-step progress it cannot know, and it never marks a step complete. Screen-reader users get the same facts on a calmer 15-second cadence rather than an announcement every two and a half seconds.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.98.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: the technical-details page and the audit page's technical section now share one body of text. Nothing about how the service runs, what it collects, or how long anything is kept changed.",
    body: [
      {
        kind: "p",
        html: "The standalone technical-details page used to be written separately from the technical section on the audit page, and separately-written twins drift &mdash; an earlier release (v1.95.2) had to correct that page after it was found still describing a scoring method retired weeks before. Both surfaces now render the same underlying content, so they can never disagree again, and an automated test enforces it. The pieces the standalone page alone used to carry &mdash; the worked scoring example, the WCAG 2.2 alignment explanation, and the tool license table &mdash; moved into the shared content, so readers of either surface get all of it.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>No new surface.</strong> This is a re-composition of pages already served, written by the maintainers in the repository &mdash; no new route, no new request, no new input handling, nothing new collected or stored.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.97.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: a second automated check on every PDF audit — the veraPDF engine already in use, run a second time against the industry&rsquo;s machine-testable WCAG rules. No new retention: the same single temporary copy, deleted in the same request.",
    body: [
      {
        kind: "p",
        html: "PDF reports gain an independent second opinion: the veraPDF checker that already validates the PDF/UA standard now also runs the machine-testable subset of the WCAG accessibility rules &mdash; the same subset professional checkers verify by machine, including text contrast, which this tool&rsquo;s own score deliberately does not compute. The rule file it checks against ships inside this application&rsquo;s own source code (fetched once from the veraPDF project, version-matched to the installed engine, and verified against the production server before being wired in). The result appears as its own panel; it never changes a score.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Hardened",
            html: "<strong>The new pass was reviewed as attack surface before shipping.</strong> It runs through the same guarded path as the existing check &mdash; application secrets stripped from the subprocess, a hard timeout, bounded output &mdash; and a document waiting in line is still never written to disk (an existing automated test caught the first draft weakening exactly that guarantee, and the design was fixed rather than the test). A tampered shared report stuffed with thousands of fake results displays at most twenty, saying how many were left out; the attack is replayed by an automated test.",
          },
          {
            badge: "Note",
            html: "<strong>Honesty rules carried over.</strong> A clean result reads &ldquo;No machine-detected failures&rdquo; &mdash; never &ldquo;Pass&rdquo; and never a conformance claim, because most accessibility criteria still need human judgment. If the check cannot run, the report says &ldquo;Did not run&rdquo;; reports from before this release simply don&rsquo;t show the section. An automated test pins that this second opinion can never move a score.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.96.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: this policy page itself — a full accuracy read plus presentation changes (policy v1.15). Nothing about how the service runs, what it collects, or how long anything is kept changed.",
    body: [
      {
        kind: "p",
        html: "This data-retention page was read end to end against the current system and reshaped for readability: the header now shows when the policy was last updated (checked automatically against &sect; 14&rsquo;s newest entry so the two can never disagree), the AI exclusion list in &sect; 4 names companies and model families rather than version numbers that go stale, the retention table in &sect; 7 is grouped into three color-coded tables with an at-a-glance duration chip per row, and this section now shows the most recent review expanded with the earlier history in one expandable list &mdash; every entry still on the page. Every retention figure, storage location, and wording pin (including the rules against overclaiming &ldquo;no personal data&rdquo;) carried over verbatim and is still enforced by the same automated tests.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Reviewed as attack surface anyway.</strong> The reshaped section renders the same repository-authored text through the same guarded path (a new child component receives entries only from the compiled data file &mdash; nothing user-supplied can reach it, and the automated check on the data file&rsquo;s contents is unchanged). No new route, no new request, nothing new collected or stored.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.95.2",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: corrections to one explanation page (the standalone technical-details tour). Nothing about how the service runs, what it collects, or how long anything is kept changed.",
    body: [
      {
        kind: "p",
        html: "The diagram-led technical-details page is written separately from the audit page&rsquo;s own technical section, and a full read-through found it had drifted further: its worked example of how the score is computed still described a calculation method retired in mid-July (v1.58.3) &mdash; under the current method, categories with nothing to check count in the document&rsquo;s favor rather than being dropped &mdash; and it did not mention that the score is capped by the worst finding. The example now demonstrates both, and several smaller descriptions (which checks appear on Word/Excel reports, how Office files are parsed, which PDF/UA standards the checker validates) were brought up to date.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Words only, again.</strong> Scores were always computed by the current method &mdash; only this page&rsquo;s <em>description</em> of the method was out of date. No code that processes documents changed, no score can move, nothing new is collected, and no retention period changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.95.1",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: a wording-accuracy pass across the explanation pages — nothing about how the service runs, what it collects, or how long anything is kept changed.",
    body: [
      {
        kind: "p",
        html: "After the five releases above, every page that <em>explains</em> the tool was re-read against what the tool now actually does: the front page, the full technical-details page, this data-retention policy, and the project README. Descriptions that had fallen behind were corrected &mdash; for example, the checker validates the newer PDF/UA-2 standard when a document declares it, and Word/Excel theme colors are now checked for contrast, but several pages still described the older behavior. Two long-standing description errors were also found and fixed: two scoring categories displayed each other&rsquo;s weights (the scoring itself was always right &mdash; the label on the card was wrong), and one section described a safety comparison in the remediation pipeline as checking three numbers when the code checks two.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Words only.</strong> No code that processes documents changed, no score can move, nothing new is collected, and no retention period changed. The stored-report format is untouched &mdash; one deliberately unchanged label in the machine-readable export is kept because outside consumers may match its exact text.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.95.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: deeper automated checks inside the Word and Excel analyzers — theme-based colors now checked for contrast, plus new counts of languages, floating objects, merged cells, and form fields. Nothing new is collected, no new way to reach the service, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "This release extends to Word and Excel the same discipline the last four releases applied to PDF. The headline change: colors that come from a document&rsquo;s <em>theme</em> &mdash; which is how most Office text is actually colored &mdash; are now resolved and checked for contrast, where before the checker could only read colors written out explicitly and stayed silent on the rest. Several new counts (languages used, floating objects, merged table cells, form fields, hidden sheets) are disclosed on the report so a human reviewer knows where to look. Every new reader of document internals was reviewed as a new attack surface before shipping.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Hardened",
            html: "<strong>Forged document internals hit validation walls.</strong> A document declaring kilobytes of junk as a &ldquo;language&rdquo; cannot push that junk into the report &mdash; only real language codes are collected; a spreadsheet declaring a million-entry color palette stops at a fixed cap; an out-of-range theme or palette reference is reported as unresolvable rather than guessed. Each attack is replayed by an automated test.",
          },
          {
            badge: "Fixed",
            html: "<strong>An independent adversarial review then found ten more weaknesses, all fixed before release.</strong> The most important protected documents from false accusations: an automatic Table of Contents could have been reported as a form control needing accessibility work, a corrupt color attribute could have fabricated a &ldquo;white text on white background&rdquo; failure, and a form field written the way Word actually writes them could have been missed entirely &mdash; producing a false &ldquo;no form controls&rdquo; claim. Each fix ships with an automated test that replays the mistake.",
          },
          {
            badge: "Note",
            html: "<strong>Honesty over silence, again.</strong> Where a color still cannot be resolved (inherited from a style, or set to automatic), the report says contrast could not be evaluated there &mdash; it never pretends the check ran. Two real-world test spreadsheets moved from &ldquo;could not check contrast&rdquo; to a checked, passing result; no document&rsquo;s score changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.94.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: three deeper automated checks inside the PDF analyzer, plus a deliberate adversarial (red-team) review of every change since the &ldquo;Did not run&rdquo; release — thirteen weaknesses found that way were fixed before this release shipped. Nothing new is collected, no new way to reach the service, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "The analyzer now catches three problems that can hide behind a good-looking page: text that renders fine but extracts as unpronounceable symbols (a font problem screen readers cannot work around), visible text painted outside the document&rsquo;s tag structure (a screen reader following the structure never meets it), and form fields the structure never points at. Before release, these and every other recent change were attacked on purpose &mdash; hostile documents, forged shared-report data, misleading edge cases &mdash; first by the developer&rsquo;s own adversarial pass and then by an independent automated review.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>The most important find protected YOU from a false accusation.</strong> A correctly tagged form written in a less common (but perfectly legal) internal layout could have been reported as &ldquo;every form field unreachable&rdquo; &mdash; a confirmed failure the document didn&rsquo;t deserve. The reader now understands every legal layout, and an automated test replays the tricky ones.",
          },
          {
            badge: "Hardened",
            html: "<strong>Hostile inputs hit hard limits.</strong> A document built to make the checker do enormous unnecessary work (an endless chain of tag-name mappings, footnote IDs megabytes long) and a forged shared report stuffed with thousands of fake checker results each now stop at a bounded cost, with tests that replay the attacks.",
          },
          {
            badge: "Fixed",
            html: "<strong>Honesty details.</strong> Advisory notes the report itself waves off can no longer flip a checklist row to &ldquo;issues found&rdquo; or change a fix-plan headline; older shared reports no longer show a green &ldquo;no issues detected&rdquo; for checks that did not exist when they were made; and when a list is shortened for safety, the report now says how many entries were left out instead of staying silent.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.93.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: a new collapsed section on report pages that regroups a report&rsquo;s existing findings under the PDF industry&rsquo;s 31-point checklist. Nothing new is collected, no new way to reach the service, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "Every PDF report now offers &ldquo;Your document against the Matterhorn checklist&rdquo;: the same findings the report already shows, regrouped under the 31 checkpoints of the PDF industry&rsquo;s standard test model (the checklist the front page explains). It is computed in the reader&rsquo;s browser from the report data the page already had &mdash; no new information is generated, requested, or stored, and reports shared before this release gain the section automatically because nothing about the stored data changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Worded so it cannot be mistaken for a second grade.</strong> The section never shows a tally (&ldquo;24 of 31&rdquo;), a percentage, or the word &ldquo;Pass&rdquo; &mdash; automated tests fail the build if any of those ever appear. Checkpoints no software can judge always say &ldquo;Needs human review&rdquo;, and when the veraPDF check did not run, the checkpoints it covers say &ldquo;Not machine-checked&rdquo; rather than looking clean.",
          },
          {
            badge: "Note",
            html: "<strong>Nothing is silently dropped.</strong> A veraPDF finding that does not fit under one checkpoint is listed in its own &ldquo;Other PDF/UA rules&rdquo; block, and every line shows the rule&rsquo;s own reference number and wording.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.92.0",
    meta: "Reviewed <strong>2026-08-26</strong> · scope: eight new automated checks inside the PDF analyzer, and a plain-language rewrite of the front page&rsquo;s checklist section. Nothing new is collected, no new way to reach the service, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "The analyzer now checks more of the PDF accessibility standard by itself: formulas without a spoken alternative, footnotes without linkable IDs, heading tags that mix two labeling conventions, language declarations that are not usable codes (&ldquo;english&rdquo; instead of &ldquo;en-US&rdquo;), tag-name mappings that go in circles or redefine standard names, embedded audio/video and scripts (disclosed for human review, never auto-failed), and document &ldquo;layers&rdquo; that could switch content without the reader acting. The front page&rsquo;s checklist section was also rewritten so a non-technical reader can follow it, and its coverage labels were updated to match the new checks.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Same inputs, more scrutiny.</strong> Every new check reads the same document structure the analyzer already parsed; nothing new is fetched, executed, or stored, and every new finding renders through the same escaping pipelines as existing ones. Lists of unrecognized tag names are capped in size so a hostile file cannot bloat a report.",
          },
          {
            badge: "Note",
            html: "<strong>Existing scores are untouched.</strong> Before release, every document in the reference collection was re-scored with the new checks in place: all 27 kept identical scores, grades, and verdicts. The new checks change results only for documents that actually carry the newly-detected problems.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.91.0",
    meta: "Reviewed <strong>2026-08-25</strong> · scope: two candor additions &mdash; PDF reports now say when the PDF/UA machine check did not run, and the front page lists the Matterhorn Protocol checkpoints with which layer checks each. Nothing new is collected, no new way to reach the service, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "Alongside its own analysis, this tool runs the open-source veraPDF validator on every PDF to check the machine-checkable rules of the PDF/UA standard. Until now, if that extra check could not run &mdash; the validator missing from the server, or briefly at capacity &mdash; its panel was simply left out of the report, and an absent panel can read as &ldquo;nothing to report&rdquo;. The report now says plainly: <em>&ldquo;PDF/UA-1 machine checks (veraPDF): Did not run&rdquo;</em>, that not run means not checked &mdash; never passed &mdash; and that the score is computed independently. The front page also gained the Matterhorn checklist: all 31 checkpoints of the PDF Association&rsquo;s test model for PDF accessibility, each labeled with what checks it here &mdash; this tool&rsquo;s own engine, the veraPDF pass, or human review for the checks no software anywhere can make.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Only fixed text was added.</strong> The new disclosure and the checklist render wording written in this repository &mdash; no uploaded document content and no visitor input appears in either. The one behavioral change is that a &ldquo;did not run&rdquo; marker is now included with PDF results instead of being left out; it carries no file paths or server details.",
          },
          {
            badge: "Note",
            html: "<strong>Overclaiming is guarded by automated tests.</strong> The checklist must never label a human-judgment checkpoint (flicker, color and contrast, article threads) as machine-checked, and checkpoints this tool does not check in-house stay attributed to veraPDF. A deploy-time probe now also confirms the validator is working on the server, using the already-public status page.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.90.0",
    meta: "Reviewed <strong>2026-08-25</strong> · scope: the status page&rsquo;s re-audit summary now counts public audits only. The change narrows what is published; nothing new is collected, no new way to reach the service, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "On its first live day the new re-audit summary was dominated by the automated fleet inventory, which re-scans the same unchanged documents on a schedule through the internal trusted-tool tier &mdash; so the &ldquo;typical score change&rdquo; read as zero and said nothing about the documents people actually fix. The summary now counts audits from the public tier only. Records whose tier is unknown (written before the tier was recorded) are excluded as well, so the figures build from when tier recording began rather than guessing &mdash; the same approach the trusted-tool volume figures have used since v1.86.0. The count of distinct documents checked is unchanged and still includes every tier.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>Narrower, not wider.</strong> The change removes rows from an aggregate; no new value reaches the published document or the page, and the selection rule is a fixed constant, not anything request-derived. Automated tests watch both directions: a trusted-tool run leaking into the summary would flip a published figure the tests check directly, and the distinct-document counts are pinned to keep including every tier.",
          },
          {
            badge: "Note",
            html: "<strong>The page says what it counts.</strong> The card&rsquo;s own caption states that the figures come from public uploads only and that counting began when the request tier was first recorded; the data-retention policy records the clarification in &sect; 14 (policy v1.14).",
          },
        ],
      },
    ],
  },
  {
    version: "v1.89.1",
    meta: "Reviewed <strong>2026-08-25</strong> · scope: one field on one What&rsquo;s New entry — the link to the status page navigated the wrong way and showed a &ldquo;page not found&rdquo; screen. No new way to reach the service, nothing new collected, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "The v1.89.0 update notice linked to the status page, but the link was missing the marker that tells the site to load that page as a full page rather than in-app — the status page is served directly by the server, not by the in-browser application, so the in-app route finds nothing and shows &ldquo;page not found&rdquo;. Typing the address directly always worked. Fixed within minutes of a visitor&rsquo;s report by adding the marker, and an automated test now checks every update notice that links to the status page carries it.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>The What&rsquo;s New link to the status page opens the status page again.</strong> A navigation defect only — no data was wrong, exposed, or at risk; the status page itself was serving correctly throughout.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.89.0",
    meta: "Reviewed <strong>2026-08-25</strong> · scope: two new families of aggregate figures on the public status page — distinct documents checked, and whether re-checked documents improve. Nothing new is collected or stored; no new way to reach the service; no retention period changed.",
    body: [
      {
        kind: "p",
        html: "The status page now answers a question its raw counts could not: do documents actually get fixed? It publishes how many <em>distinct</em> documents were checked per period, and — for the last 30 days — how many documents were checked more than once, how many of those improved, and the median score change. Every figure is computed inside the database from the usage records this policy already describes (&sect; 6, &sect; 8), by grouping on the stored file name; only counts and one median come out. The addition is recorded in &sect; 14 (policy v1.13).",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>No new exposure by construction, and proven by test.</strong> The grouping query can only return numbers &mdash; the file name is the grouping key and is never in its output; the content fingerprint is consumed by a distinct-count. An automated test plants a distinctive file name and two fingerprints, confirms the new figures counted them, and confirms neither value appears anywhere in the published document. The queries are parameterized throughout, and the web rendering receives nothing but numbers.",
          },
          {
            badge: "Note",
            html: "<strong>Small-sample withholding.</strong> When fewer than five documents were re-checked in the period, the rates and the median are withheld &mdash; over so few documents they would describe one visitor&rsquo;s documents rather than a usage pattern. The counts themselves remain published, like every other aggregate on the page.",
          },
          {
            badge: "Note",
            html: "<strong>Residual, accepted.</strong> The service has no accounts, so documents with the same file name &mdash; whoever uploaded them &mdash; are grouped together. Someone who already knows a document&rsquo;s exact file name could, during quiet traffic, infer that its score moved by watching the counts change. What that reveals is an accessibility score and nothing else; anyone who holds the file itself can already obtain the exact score by auditing it, and the page has always published score information at this granularity in its per-period grade distributions.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.88.5",
    meta: "Reviewed <strong>2026-08-25</strong> · scope: two read-only views added to the staff log-reading script, and a calmer start-of-day wait in its error-log follower. No new way to reach the service, no new information collected, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "The staff script that reads the daily activity files (v1.88.1) can now show the same records grouped by document: one line per file audited two or more times, with how many runs, how many distinct versions, and the first and last score &mdash; the fix-and-recheck cycle the activity record already contains, made visible. A second view lists every audit of one document, oldest first, found by part of its file name or by its content fingerprint. Both are re-arrangements of records staff could already read in full, over the same staff-only SSH access.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>No new exposure.</strong> The new views draw only on the existing daily files; nothing about what the site collects, keeps, or serves has changed. Automated tests pin what each view shows &mdash; including that failed audits are not counted in the grouped view.",
          },
          {
            badge: "UX",
            html: "<strong>Watching the error log before the day&rsquo;s first error now reads calmly.</strong> The follower says the day&rsquo;s file has not been created yet and waits for it, instead of surfacing a raw <code>cannot open</code> warning that looked like a failure.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.88.4",
    meta: "Reviewed <strong>2026-08-23</strong> · scope: one number in the staff log-reading script &mdash; its default view grew from the 50 most recent audits to the 500 most recent. No new way to reach the service, no new information collected, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "Run with no instructions, the staff script that reads the daily activity files (v1.88.1) now shows the 500 most recent audits rather than 50 &mdash; more history per look. It draws on the same files, over the same staff-only SSH access, as before; nothing about what the site collects, keeps, or serves has changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>No new exposure.</strong> The larger view reads only the files staff could already read in full, and the site itself serves nothing new. An automated test now holds the default to exactly 500, so the number cannot drift unnoticed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.88.3",
    meta: "Reviewed <strong>2026-08-23</strong> · scope: the staff log-reading script only &mdash; made easier to use for someone new to it. No new way to reach the service, no new information collected, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "The script staff use to read the daily activity files and the error log on the server (added in v1.88.1) now shows the most recent audits when run with no instructions, carries a built-in help page &mdash; including examples of how a date must be written &mdash; and accepts the words <em>today</em> and <em>yesterday</em>. It reads the same files, over the same staff-only SSH access, as before; nothing about what the site collects, keeps, or serves has changed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong>No new exposure.</strong> The files are still readable only by a staff member logged in to the server, and the site itself serves nothing new. The review checked that the script&rsquo;s new default view draws only on those same files.",
          },
          {
            badge: "Fixed",
            html: "<strong>A mistyped date now stops the script with one clear message.</strong> Previously it could print a second, misleading error and in one case report success. An automated test now holds it to exactly one message.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.88.2",
    meta: "Reviewed <strong>2026-08-23</strong> · scope: a retention defect found by the previous release&rsquo;s own self-report — finished remediation job rows were being kept longer than the policy says. Fixed; no new way to reach the service, no new data collected, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "The clean-up sweep&rsquo;s new summary line (v1.88.1) reported on its first run that one of its steps had been failing quietly: the step that deletes finished remediation job records after 30 days. A database rule tying each job&rsquo;s event history to the job record had blocked the deletion, so those records were never removed &mdash; the policy&rsquo;s 30-day window (&sect; 7) was being exceeded rather than cut short. This release removes that rule; the event history is kept for its own seven-year period, as the policy describes, and the job records now leave on schedule.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>Finished remediation job records now leave after 30 days, as &sect; 7 states.</strong> Previously none had ever been deleted; the oldest on the production server was 97 days old. Nothing about what a record holds changed, and the event history &mdash; the auditor&rsquo;s trail &mdash; is untouched.",
          },
          {
            badge: "Note",
            html: "<strong>Why it was invisible until now.</strong> The failure was recorded internally but never written anywhere a person would see. The previous release&rsquo;s one-line sweep report and error log surfaced it within a minute of deploying, which is what they were added for.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.88.1",
    meta: "Reviewed <strong>2026-08-23</strong> · scope: operator conveniences that followed the v1.88.0 review — a script for reading the log files over SSH, a one-line self-report from the retention sweep, and a database index. No new way to reach the service, no new data collected, no retention period changed.",
    body: [
      {
        kind: "p",
        html: "Housekeeping on the record-keeping itself. The administrators can now read the daily activity files and the error log with one command, the nightly and five-minute clean-up sweep says what it did in the server&rsquo;s own log, and the usage-metadata table gained an index so date-range questions no longer read the whole table.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "OPS",
            html: "<strong>A log-reading script, for administrators only.</strong> It reads the files already described in this policy (&sect; 7, &sect; 8) over the same SSH access the server has always required, and can lay them out as a table or copy them to the administrator&rsquo;s own clipboard. Nothing new is published by the site and no new credential exists.",
          },
          {
            badge: "Note",
            html: "<strong>No new attack surface; posture re-verified.</strong> The sweep&rsquo;s new summary lines carry counts and step names only; the index changes how quickly the table is read, not what it holds.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.88.0",
    meta: "Reviewed <strong>2026-08-22</strong> · scope: a new record of failed audits in the usage-metadata table, and a daily file of that table written on the server for auditors. No new way to reach the service; one new column; no retention period changed.",
    body: [
      {
        kind: "p",
        html: "Two additions for the people who review this service rather than use it. An audit the tool attempted and could not complete is now recorded like any other audit &mdash; same fields, no score or grade, and a one-word reason that is never the error text. And each night the server writes the previous day&rsquo;s usage-metadata rows to a file on its own disk, so a day can be reviewed without querying the database. The data-retention policy is at v1.12 to describe both.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "New",
            html: "<strong>Failed audits are recorded with a fixed reason.</strong> One column was added (<code>audit_log.reason</code>, migration 13) holding one of five codes: unreadable, timeout, fetch-failed, navigation-failed, internal. Error messages, which can embed a file name, an address or a library path, are never stored. Failure rows carry no content hash, so they can never satisfy the check that gates remediation behind a prior audit.",
          },
          {
            badge: "New",
            html: "<strong>A daily activity file, on the server only.</strong> One CSV per calendar day, derived from the usage-metadata table, kept for the same 365 days and deleted on the same schedule &mdash; there is no separate setting to drift. Nothing on the site serves these files; they are readable only by the service&rsquo;s own account on the server, and they are not part of the nightly backup. The writer quotes every field and neutralises spreadsheet formula injection, because a file name is user-chosen and the files are meant to be opened in Excel.",
          },
          {
            badge: "New",
            html: "<strong>An application error log, on the server only.</strong> The service now keeps a copy of its own error output &mdash; the error message and stack trace for each fault &mdash; as one file per day beside the activity files, for 30 days, so an unexpected error can be diagnosed quickly. It holds exactly what the process already wrote to its error stream: never the address of the person making a request, their browser identifier or a token; a file name, a page address, a library path or the address of a server the tool tried to reach can appear, and the policy says so. A day&rsquo;s file stops growing at a fixed size, so a malfunction cannot fill the disk.",
          },
          {
            badge: "Hardened",
            html: "<strong>Quieter, safer logs.</strong> Two expected conditions that used to log a full stack trace each time &mdash; a page audit whose address turns out to be a download, and an over-sized upload &mdash; now log one line. Neither line carries an address, a token, a browser identifier or a request body; a test fails the build if one ever does.",
          },
          {
            badge: "Note",
            html: "<strong>Data-retention policy updated to v1.12.</strong> Section 7 lists the activity files and their window; section 8 says what a failed-audit row holds; section 8a shows the new column; the file name remains the one field that can carry personal information, and the policy continues to say so rather than claim otherwise.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.87.1",
    meta: "Reviewed <strong>2026-08-21</strong> · scope: wording and links on the landing-page &ldquo;What&rsquo;s New&rdquo; notices. Nothing about what is collected, stored, or handled changed.",
    body: [
      {
        kind: "p",
        html: "The update notice on the home page mentioned this security log but did not link to it; it now does. A couple of older notices that mentioned the service&rsquo;s status page gained links to it as well. This is a navigation improvement only &mdash; no page, setting, stored record, or retention period changed, and the security log itself is unchanged content that the notice simply points to now.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "UX",
            html: "<strong>Update notices now link to the pages they mention.</strong> An update that refers to this security log, the data-retention policy, the changelog, or the status page now carries a working link to it rather than leaving the reader to find it. Nothing about the notices&rsquo; content changed beyond adding the links.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.87.0",
    meta: "Reviewed <strong>2026-08-21</strong> · scope: which network interface the service listens on. No change to what is collected, stored, or how requests are handled.",
    body: [
      {
        kind: "p",
        html: "The parts of the service that talk to the web server now accept connections only from the same machine, rather than from any network interface. The web server (nginx) already reaches them over the local loopback address, and no outside caller ever connects to them directly, so this removes an exposure without changing anything a visitor sees or does.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Hardened",
            html: "<strong>The service listens on loopback only, in production.</strong> Both of the service&rsquo;s own processes previously accepted connections on every network interface, with only the host firewall in front of them. They now bind to the local loopback address in production, so they are reachable only from the same machine &mdash; the web server proxies to them locally, and the automated fleet reaches the service through its public address, not the raw ports. Development is unchanged.",
          },
          {
            badge: "Note",
            html: "<strong>Confined to this service.</strong> The change touches only this application&rsquo;s own two processes; other applications sharing the same server are configured separately and were not altered. There was no change to the web-server configuration, to any shared credential, or to any other machine-wide setting.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.86.0",
    meta: "Reviewed <strong>2026-08-21</strong> · scope: a new status-page measure of trusted-tool request volume, plus the routine server maintenance carried out the same day. Nothing new is collected about people; no data-handling or retention period changed.",
    body: [
      {
        kind: "p",
        html: "The service now reports how much of its audit volume came through its own internal trusted-tool tier &mdash; the automated fleet inventory &mdash; versus the public. This lets the internal access credential be watched: after it is renewed, its usage can be confirmed to match the fleet and nothing else. The measure records a property of the shared credential, <strong>not</strong> who made a request.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "New",
            html: "<strong>Trusted-tool request volume on the status page.</strong> One column was added to the usage-metadata table recording which tier each audit came through (trusted-tool or public), and the public status page now shows the trusted-tool totals. It is a tier flag on the shared service credential &mdash; never an identity, and there is still nowhere in that table for document content or for who made a request. Rows recorded before the change carry no tier and are simply not counted, rather than being guessed at.",
          },
          {
            badge: "Note",
            html: "<strong>Data-retention policy updated to v1.11.</strong> Section 8a documents the new column and names the request tier among the things the table can hold; section 14 records the change. No new table, no document content, and no change to any retention period.",
          },
        ],
      },
      {
        kind: "h",
        text: "Server maintenance carried out the same day",
      },
      {
        kind: "p",
        html: "Alongside the change above, the server the service runs on received routine security maintenance. None of it changed how documents are checked, what is stored, or how long it is kept. It is recorded here to keep this log complete.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "OPS",
            html: "<strong>Internal access credential renewed.</strong> The service uses one internal token so its own trusted tools can request audits at a higher rate. That token was replaced with a fresh one. It is tied to no person or account, and grants only a higher request rate &mdash; never access to a stored document, nor any bypass of the service&rsquo;s other protections.",
          },
          {
            badge: "OPS",
            html: "<strong>Database and backup files restricted further.</strong> The database and its nightly backups were already limited to the account that runs the service; their permissions were tightened so no other account on the server can read them.",
          },
          {
            badge: "OPS",
            html: "<strong>Unused software removed, system patched.</strong> A print service that was installed but never used was removed, and the host operating system was brought to its current security-patch level.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.85.0",
    meta: "Reviewed <strong>2026-08-20</strong> · scope: the web framework this site is built on, and other third-party code it depends on. Nothing about how documents are checked, stored, or deleted changed.",
    body: [
      {
        kind: "p",
        html: "Software this site is built from &mdash; not written here, but relied on here &mdash; had published security flaws. They were fixed by updating to the current versions. No page, setting, stored record, or retention period changed, and no document was affected. This entry exists because the update closed one flaw that was genuinely reachable on the live site rather than only possible in theory.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>A framework feature this site never uses was switched on anyway.</strong> The web framework ships an internal address for loading page fragments. This site does not use that feature, but the address was still answering on the live server &mdash; and in the version being run, it was the route through which a set of published flaws could be reached, the most serious allowing an attacker to run code on the server. The framework has been updated to the version that fixes it.",
          },
          {
            badge: "Fixed",
            html: "<strong>One flaw could have shown one visitor another visitor&rsquo;s page data.</strong> The same framework version had a caching fault that could serve data prepared for one person to someone else. It is fixed by the same update. This was a fault in the framework&rsquo;s own caching, not in how this service stores reports; a shared report link has always been readable by anyone holding the link, and that is unchanged.",
          },
          {
            badge: "Fixed",
            html: "<strong>A developer tool with a serious flaw was removed from the build.</strong> A tool used only while writing the software carried a flaw allowing commands to be run on a developer&rsquo;s own computer. It was confirmed never to have been included in the live site, so no visitor was ever exposed; it has been updated regardless.",
          },
          {
            badge: "Note",
            html: "<strong>Two known issues remain, deliberately and on the record.</strong> One is in a component with no fixed version published yet, and is only used when the software downloads a browser for its own internal testing. The other affects a sign-in form component this service does not contain &mdash; sign-in was removed entirely in v1.68.0. Neither is reachable here. They are listed rather than hidden so the count in this log matches what an outside scanner would report.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.84.0",
    meta: "Reviewed <strong>2026-08-20</strong> · scope: how much of a site update the home page shows. Nothing is collected, stored, sent, or deleted differently.",
    body: [
      {
        kind: "p",
        html: "The notice at the top of the home page used to print a whole update &mdash; the most recent one ran to about ten lines &mdash; directly above the upload area, pushing the tool itself down the page. It now shows the opening few sentences and offers a link to read the rest. The <strong>What&rsquo;s New</strong> page is unchanged: it still carries every update word for word, and it is linked from the header and the footer of every page.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "UX",
            html: "<strong>Shorter notice, same words.</strong> The shortening happens when the page is drawn; the update text itself is written once, in full, by the maintainers and is not edited or rewritten anywhere. The cut is always at the end of a sentence, and the link to the full text appears only when there is more to read.",
          },
          {
            badge: "Note",
            html: "<strong>Nothing about this touches your documents or your data.</strong> The text being shortened is site copy written in the project&rsquo;s own source code before release. It is never anything you upload, anything read out of a document, or anything from your request &mdash; and this release adds no page, no setting, no stored information, and no outside service. The data-retention policy is unaffected and stays at v1.10.",
          },
          {
            badge: "Hardened",
            html: "<strong>Checked for the two ways this kind of change goes wrong.</strong> Shortening text can accidentally create markup out of a half-finished tag, or leave the notice empty; neither is possible here &mdash; the shortener only cuts a sentence off the end of the maintainers&rsquo; own text and always leaves at least one sentence, both pinned by tests. A display fault was also caught before release, in which two links could render touching each other with no space between.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.83.0",
    meta: "Reviewed <strong>2026-08-20</strong> · scope: accuracy fixes to what a PDF report says about links, reading order, and images. Nothing new is collected or sent; one more kind of document text appears in stored reports.",
    body: [
      {
        kind: "p",
        html: "A shared report was re-verified against its document by an independent method, and every count in it held up. What did not hold up was some of the report's <em>wording</em>: the text it showed for each link had been read from the line around the link rather than from the link itself, links that carry no tag at all (a real barrier — screen readers never reach them) went unmentioned outside the technical PDF/UA panel, the reading-order card counted problem pages without naming them, and the image advice would have told an author to describe boxes of text as pictures, which hides that text from screen readers. All four are corrected.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>Link text comes from the link's own tag.</strong> Vague links (&ldquo;here&rdquo;) are caught even when the surrounding sentence is descriptive, a link split across two lines is no longer judged by its first word, and each flagged link names its page. Links with no tag are now a finding in their own right, in the score, in the conformance verdict, and in the fix steps.",
          },
          {
            badge: "Note",
            html: "<strong>One more kind of document text in stored reports.</strong> To point an author at the right text box, a report now keeps a short excerpt (up to 80 characters) from each image-tagged box of text, alongside the link text, image descriptions, and heading text it already kept. Like those, it is text from the document itself and can therefore contain whatever the document contains; it is shown only through the same escaping every other document-derived string passes through. Data-retention policy v1.9 → v1.10 (§ 8a).",
          },
          {
            badge: "Hardened",
            html: "<strong>Proved on a real file, pinned by tests.</strong> The case that exposed the problem — a link whose rectangle also covers the start of the next sentence — is now a permanent test, along with the untagged-link census and the retag-not-describe guidance. Reports saved before this release are unchanged and behave exactly as they did; checking the document again produces the corrected report.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.82.1",
    meta: "Reviewed <strong>2026-08-18</strong> · scope: an analytics privacy correction. Less now leaves the browser; nothing new is collected.",
    body: [
      {
        kind: "p",
        html: "Since 2026-08-15 this site's analytics deliberately count <em>pages, not files</em>: visiting an individual repair job or shared report is reported to ICJIA's self-hosted analytics server as the base page address only. The report page for web-page audits, added in v1.82.0, was left out of that rule — for part of one day, each visit reported the report's individual address, and the analytics dashboard showed one-visit rows per report.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>Web-page audit reports now count only as <code>/page-report</code>.</strong> The address generalization covers the new page type, so a report's individual address no longer leaves the visitor's browser. What briefly leaked was the report's random identifier — the same one that appears in the shareable link; it names a stored report, not the person viewing it — and it was recorded only on ICJIA's own analytics server.",
          },
          {
            badge: "Hardened",
            html: "<strong>The gap cannot quietly reopen.</strong> An automated test now discovers every per-file page type in the site's own source and fails the build unless the analytics generalization covers it, so a future page type added without the rule is caught before release rather than noticed on the dashboard.",
          },
          {
            badge: "Note",
            html: "<strong>Rows already recorded.</strong> Analytics history is never rewritten, so the few individual addresses recorded during the gap remain in past date ranges of ICJIA's own dashboard; every visit after this release counts as the base route. Data-retention policy v1.8 → v1.9 (§ 8a and § 9 name the third generalized route; § 14 discloses the gap).",
          },
        ],
      },
    ],
  },
  {
    version: "v1.82.0",
    meta: "Reviewed <strong>2026-08-18</strong> · scope: a new report page for web-page audits. Nothing new is collected or sent.",
    body: [
      {
        kind: "p",
        html: "Reports about web pages (produced for the fleet accessibility service, which checks both documents and the web pages that link to them) are stored with a shareable link. Those links pointed at a page of this site that had never been built, so every one of them showed &ldquo;Page not found&rdquo; while the report itself sat safely in storage. The page now exists, and because the link format did not change, every previously shared link began working the moment this release deployed.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Old links work retroactively.</strong> Nothing needed regenerating: the stored reports and their addresses were always valid — only the page that displays them was missing. Links keep their original 365-day expiry, and an expired link says so rather than pretending the report never existed.",
          },
          {
            badge: "Hardened",
            html: "<strong>Displayed content is treated as untrusted.</strong> A page audit records the audited page's address, title, and the locations of problem elements — text that originates in someone else's website. The new report page renders all of it as inert text, and only ever turns an address into a clickable link when it is a plain http(s) URL. An automated test also fails the build if the link format and the page ever go out of step again.",
          },
          {
            badge: "Note",
            html: "<strong>Read-only addition.</strong> The page displays reports through the same public report-lookup endpoint that document reports already use. Nothing new is collected, stored, or transmitted, and no server route, parameter, or dependency was added.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.81.0",
    meta: "Reviewed <strong>2026-08-17</strong> · scope: a scoring-accuracy fix inside the document analyzer. Nothing new is collected or sent.",
    body: [
      {
        kind: "p",
        html: "A document could lose reading-order points for something no reader ever experiences: where in the drawing sequence its images were painted. Programs like Excel paint images last no matter where they belong on the page, so a correctly organized document with a logo at the top was marked down. The reading-order comparison now ignores images' paint position and judges only the order of the text — which is what a screen reader actually follows.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Same detection for real problems.</strong> Text that is genuinely tagged out of order is flagged exactly as before; only the meaningless image-paint signal was removed. The same reported document's other finding — table header cells missing their scope — was verified genuine and still stands.",
          },
          {
            badge: "Note",
            html: "<strong>Analysis-time change only.</strong> The fix lives in the read-only parser that examines an uploaded document. Nothing new is collected, stored, or transmitted; no route, parameter, or dependency was added. Previously saved reports keep their stored evaluation — a fresh audit of the same file picks up the corrected scoring.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.80.0",
    meta: "Reviewed <strong>2026-08-17</strong> · scope: making multi-file results visible, in the browser only. Nothing new is collected or sent.",
    body: [
      {
        kind: "p",
        html: "When several files were checked at once, each file's report was there — but the row for switching between them was so faint that a person who uploaded two files reported seeing only the first. The switcher is now a row of clearly visible report cards, one per file, each showing the file's grade and score. The upload area also now accepts the five files its label has always promised (the enforced limit was three).",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "UX",
            html: "<strong>Same results, actually findable.</strong> Nothing about the analysis changed — each file is still checked by the same server endpoint under the same limits; only the way finished reports are presented in the browser changed.",
          },
          {
            badge: "Note",
            html: "<strong>No new information is collected, stored, or transmitted.</strong> The change is entirely in the page's own display code. No route, parameter, or dependency was added, and rate limits and file-size caps are unchanged.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.79.0",
    meta: "Reviewed <strong>2026-08-17</strong> · scope: a scoring-accuracy fix inside the document analyzers. Nothing new is collected or sent.",
    body: [
      {
        kind: "p",
        html: "Two documents that Adobe's own preflight tools pass were being marked down here for “fonts not embedded.” Both flags were false alarms: in one file the un-embedded font is only ever used to draw single space characters (a space paints nothing and cannot be garbled); in the other, the flagged fonts are leftover bookkeeping from Acrobat's own repair process — no page actually uses them. The check now looks at what the document really displays: a font is only flagged when it is both un-embedded <em>and</em> used to show visible text, which is how Adobe's tools evaluate it.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Fewer false alarms, same protection.</strong> A font that genuinely displays text without being embedded is still flagged exactly as before. When the tool cannot tell how a font is used — including on reports saved before this release — it keeps the cautious old behavior and flags it.",
          },
          {
            badge: "Note",
            html: "<strong>Analysis-time change only.</strong> The fix lives in the two read-only parsers that examine an uploaded document. Nothing new is collected, stored, or transmitted; no route, parameter, or dependency was added. Previously saved reports keep their stored contents unchanged — a fresh audit of the same file is what picks up the corrected evaluation.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.78.1",
    meta: "Reviewed <strong>2026-08-16</strong> · scope: making saved audit answers agree with their report pages. Nothing new is collected or sent.",
    body: [
      {
        kind: "p",
        html: "When the same document is checked again — typically by an agency's automated document inventory — the tool answers from its saved copy instead of re-auditing. Those saved answers carried the score computed on the day the document was first audited, even though the scoring rules have been refined since, while the report link in the very same answer already showed the up-to-date number. An inventory could therefore print one score beside a report page saying another.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fix",
            html: "<strong>Saved answers are re-scored under the current rules before they are returned</strong> — the same re-scoring report pages have applied on read since v1.58.4 — so an inventory cell and the report it links to can no longer disagree.",
          },
          {
            badge: "Note",
            html: "<strong>Stored records are not rewritten.</strong> The saved report stays exactly as computed on its audit date; the corrected score is derived at answer time. Nothing new is collected, stored, or transmitted, and no route or parameter was added.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.78.0",
    meta: "Reviewed <strong>2026-08-16</strong> · scope: showing already-recorded document information beside the fix steps. Nothing new is collected or sent.",
    body: [
      {
        kind: "p",
        html: "Readers of an audit report may not know what program made the document or when it was created — information the audit has always recorded and shown in its technical section. The report's plain-language view now shows it up front: an “About this document” card lists everything the file records about itself (the program that made it, author, created and last-modified dates, page count, and so on), says <em>Not set</em> where the file is silent, and closes with a sentence naming which program the fix steps are written for and why. The detailed view's existing metadata panel carries the same closing sentence.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "UX",
            html: "<strong>Same information, more visible.</strong> Every field shown was already extracted, stored, and displayed by the audit; the new card re-presents it where the fix steps are read, so the steps' choice of program is explained rather than implied.",
          },
          {
            badge: "Note",
            html: "<strong>No new information is collected, stored, or transmitted.</strong> The card renders in the reader's own browser from the stored report. Records keep the same fields as before; nothing about retention changes.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.77.0",
    meta: "Reviewed <strong>2026-08-16</strong> · scope: fix-step instructions that adapt to the program a PDF was made with. Nothing new is collected or sent.",
    body: [
      {
        kind: "p",
        html: "The audit report's step-by-step fix instructions were written for Microsoft Word, but many agency documents — annual reports especially — are laid out in Adobe InDesign, whose menus are entirely different. The report now checks a piece of information the audit has always recorded and shown (the “Source Application” stored inside the PDF by the program that made it) and, when it names InDesign, shows InDesign instructions instead.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "New",
            html: "<strong>Instructions for InDesign-made PDFs.</strong> Each fix now carries the InDesign menu path, verified against Adobe's current documentation on 2026-08-16. If the stored information is missing or names any other program, the report shows exactly what it showed before.",
          },
          {
            badge: "Note",
            html: "<strong>No new information is collected, stored, or transmitted.</strong> The choice of instructions happens in the reader's own browser, using a field the audit already stored and already displayed. Records keep the same fields as before; nothing about retention changes.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.76.0",
    meta: "Reviewed <strong>2026-08-15</strong> · scope: what the page-view counter is told. Less is now sent; nothing new is collected anywhere.",
    body: [
      {
        kind: "p",
        html: "The self-hosted page-view counter added in v1.72.0 was being told more than it needs. Two reductions, both applied before anything leaves the visitor's browser:",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Hardened",
            html: "<strong>Web addresses are generalized before they are counted.</strong> Every repair job and every shared report has its own web address containing a long per-file code; the counter now records only the base page — <code>/remediate</code>, <code>/report</code> — so per-file addresses never reach the analytics server, and the dashboard counts how much each <em>feature</em> is used rather than accumulating one-visit rows per file.",
          },
          {
            badge: "Fixed",
            html: "<strong>Query strings are no longer sent at all.</strong> The stock counting script includes the page's full address in its report — on a repair-result page that full address contains the one-time download code for the repaired file. Both servers involved belong to ICJIA, but the analytics server has no business holding download codes; the reported address is now built from the page path alone, so no query string of any page can leave with the count.",
          },
        ],
      },
      {
        kind: "p",
        html: "The data-retention policy moved to <strong>v1.8</strong> to record this: § 14 has the dated entry, and §§ 8a and 9 now describe the generalized address. What is recorded per page view is otherwise unchanged, and audits themselves still do not pass through analytics at all.",
      },
    ],
  },
  {
    version: "v1.75.4",
    meta: "Reviewed <strong>2026-08-15</strong> · scope: the wording of the source-document advice. Nothing about what the tool does, collects, or stores changed.",
    body: [
      {
        kind: "p",
        html: "The card that recommends fixing the original document made a few promises stronger than the truth, and they were softened to match it. “The PDF inherits that structure automatically and no remediation is needed” now says a PDF <em>exported with tagging turned on</em> carries the structure with it, and that <strong>in most cases</strong> no further remediation is needed — with a reminder to re-check the exported PDF here to confirm. The tips about Microsoft Office's built-in accessibility checker no longer say it “finds and fixes most issues” (it finds many common ones and offers fixes — no automated checker covers most of the job, which is this tool's own standing caveat about itself). And a line claiming the “#1 cause” of PDFs needing repair, a statistic this tool does not measure, now calls it the classic cause instead.",
      },
    ],
  },
  {
    version: "v1.75.3",
    meta: "Reviewed <strong>2026-08-15</strong> · scope: the advice shown when an automatic repair fails. Nothing about what the tool does, collects, or stores changed.",
    body: [
      {
        kind: "p",
        html: "When the automatic repair can't improve a PDF, the page now says what accessibility practitioners consider the honest first answer: go back to the <strong>source document</strong> if it still exists — fix accessibility in Word (or PowerPoint, InDesign, Google Docs), re-export to PDF with tagging turned on, and re-check here. Repairing a finished PDF, with this tool or any other, is the last resort, and the page now says so in those words, with the step-by-step source-document guidance shown on this failure page too (it previously appeared only after a successful repair). One inaccuracy was corrected in the same pass: scanned documents were listed as a common reason repairs fail, but in fact they normally complete with a very low score rather than fail — the list now names the real reasons, including the safeguard that discards a repair attempt entirely rather than hand back a file that scored worse.",
      },
    ],
  },
  {
    version: "v1.75.2",
    meta: "Reviewed <strong>2026-08-15</strong> · scope: one word in the score notice. Nothing about what the tool does, collects, or stores changed.",
    body: [
      {
        kind: "p",
        html: "The amber notice under good-looking scores said “Even a <em>perfect</em> score is not a guarantee.” It appears for A and B grades alike, so “perfect” overstated its own trigger; it now says “Even a <strong>high</strong> score is not a guarantee” everywhere it appears — the report, the downloaded copy, the printout, and the landing-page announcement, which was corrected in place rather than re-shown to people who had already dismissed it. This entry is the on-the-record note of that in-place correction; dated entries below keep their original wording.",
      },
    ],
  },
  {
    version: "v1.75.1",
    meta: "Reviewed <strong>2026-08-15</strong> · scope: a display fix on two pages. Nothing about what the tool does, collects, or stores changed.",
    body: [
      {
        kind: "p",
        html: "On this page and the technical-details page, the “← Back” button was drawn on top of the small heading line beneath it — a layout slip introduced by a styling-framework upgrade earlier this year, reported by a reader with a screenshot. The spacing is now stated explicitly, the same gap is verified by an automated test on both pages so the upgrade path can't re-break it silently, and a sweep confirmed no other page uses the pattern that broke.",
      },
    ],
  },
  {
    version: "v1.75.0",
    meta: "Reviewed <strong>2026-08-15</strong> · scope: the fix steps and the repair results were made to tell the same story as the audit. Wording and reporting only — scoring, storage, and retention are unchanged.",
    body: [
      {
        kind: "p",
        html: "A user's fact sheet surfaced two honesty gaps. Its text was perfectly readable by screen readers — the only text-layer flag was three fonts not packed into the file, a minor finish item — yet the fix list showed the step written for scanned documents (“…a picture of text”), advice that was both alarming and wrong to follow. One check covers several different text problems, and the fix step now describes the one the audit actually found: embed the fonts, add the missing hidden tags, change the security setting that locks screen readers out, or run text recognition on a scan — whichever it saw.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>Repair results now account for every finding.</strong> After an automatic repair, each issue the audit flagged is listed with exactly one outcome — fixed, improved but not fully fixed, <strong>no change</strong>, got worse, or newly visible — with its before-and-after score. A finding the repair could not touch now says so in plain words instead of sitting silently in a list; previously the same item could even appear as both “fully fixed” and “still outstanding” at once.",
          },
          {
            badge: "Note",
            html: "Nothing about scoring changed. A document whose text genuinely cannot be read still receives the lowest possible score — the change is that a small finish item is no longer described as that catastrophe, and the audit report and the repair results now use the same plain-language names for each finding.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.74.1",
    meta: "Reviewed <strong>2026-08-14</strong> · scope: the not-a-guarantee notice was made more prominent. Presentation only — its words, and everything else, are unchanged.",
    body: [
      {
        kind: "p",
        html: "Feedback from use: readers were stopping at the green “ready to publish” line and missing the notice below it — and that notice carries the single most important caveat on the page: a high automated score is not the end of the accessibility work. So the notice now leads with a solid amber banner (dark text on amber, readable in both themes) and sits directly under the verdict line, <em>above</em> the progress meter, on both report views, the before/after cards, and the downloadable report — the reassuring parts of the page can no longer be reached without passing it. Not a word of it changed, and nothing about what the tool does, collects, or stores changed either.",
      },
    ],
  },
  {
    version: "v1.74.0",
    meta: "Reviewed <strong>2026-08-14</strong> · scope: links added to the printer-friendly action plan. No storage, retention, or behavior change beyond the printed page itself.",
    body: [
      {
        kind: "p",
        html: "The printer-friendly action plan now links every accessibility rule it cites to the exact page of the W3C standard that explains it — and because a link on paper can't be clicked, printing writes each web address out in full next to the rule, so a reader can type it in. The list of rules the tool never machine-checks links out the same way, and the page's footer names the address of the full standard.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Hardened",
            html: "<strong>Addresses from stored reports are checked before they print</strong> — on a shared report page, the rule addresses arrive from stored data, so each one is verified to be an ordinary web address before it is rendered; anything else is dropped rather than linked or printed. An automated test pins this.",
          },
          {
            badge: "Note",
            html: "The printed page stays completely self-contained: it runs no scripts and loads nothing from the network — a link on it is text until a reader chooses to follow it from their browser.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.73.2",
    meta: "Reviewed <strong>2026-08-14</strong> · scope: a truth pass over the pages that explain scoring. Wording only — the scoring itself did not change today.",
    body: [
      {
        kind: "p",
        html: "A reader asked whether the front page's claims were still accurate, and the check widened into every page that explains how scores work. The scoring engine was improved in early August so that a category that doesn't apply to a document (no tables, no images) counts in the document's favor instead of being dropped — but four explanatory pages still described the old dropped-and-rebalanced arithmetic. Those pages (the technical explainer, the scoring-rubric panel, the methodology note on every report, and the machine-readable summaries) now describe the arithmetic the engine actually performs, and say plainly that the old method was removed because it made simple documents look worse than they were.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong>The explanation now matches the engine</strong> — every page that describes scoring states the current rule: a check that doesn't apply counts as passing; only checks the tool genuinely could not run sit outside the score; and the score is capped by the worst open finding, with the letter grade following the score.",
          },
          {
            badge: "Note",
            html: "<strong>The front page's operational claims were verified against the code, and held</strong> — the repair pipeline and its no-lower-score guarantee, uploads processed in memory, repaired files deleted on first download or after 30 minutes with the deletion then verified, and a usage history that names no person. One tile was extended rather than corrected: the no-AI tile now also mentions the self-hosted page-view counter added in v1.72.0, so it cannot be read as denying it.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.73.1",
    meta: "Reviewed <strong>2026-08-14</strong> · scope: a follow-up to the notice below, plus a small wording pass. No storage or security control changed.",
    body: [
      {
        kind: "p",
        html: "A follow-up to the v1.73.0 notice described just below. That notice appears with high grades (A or B) — the reports most likely to be read as finished. This release completes the rule for every other grade: reports graded C, D, or F now carry a compact one-line reminder in the same place — <em>whatever the grade, automated checks are only part of the job; a person still has to review the document</em>. So no report, at any grade, is silent about the human half of accessibility. The same reminder rides the downloadable report file, and the share-by-email text now includes its one-line caveat at every grade rather than only high ones.",
      },
      {
        kind: "p",
        html: "Also on the record for completeness: a few phrases across the site and reports that described a good result as “strong” now say “high” (a high score, a high grade, a high mark). That rewording also reached the v1.73.0 entry just below — it was corrected before that version ever went live, so no visitor or auditor saw the earlier phrasing; this entry is the disclosure of that correction. Earlier dated entries in this history keep their original wording, as always. Nothing about what the tool does, collects, or stores changed in any way.",
      },
    ],
  },
  {
    version: "v1.73.0",
    meta: "Reviewed <strong>2026-08-14</strong> · scope: a new warning shown beside high scores. Nothing about audits, uploads, storage, or the database changed.",
    body: [
      {
        kind: "p",
        html: "Reports with a high grade (A or B) now show a prominent amber notice directly under the score: <strong>even a perfect score is not a guarantee</strong>. Automated checking can verify that accessibility structure is <em>present</em> — a title, a document language, tags, text descriptions on images, table headers — but it cannot judge whether any of it is right, and it cannot tell you the document actually works with a screen reader. Only a person can. The notice splits the work into the half software finished (which is what the score measures) and the half a person still has to do, says how many accessibility criteria were never machine-checked at all for that document, and points to the report's “Still worth checking by hand” checklist.",
      },
      {
        kind: "findings",
        items: [
          {
            badge: "New",
            html: "<strong>The warning follows the score wherever the score goes</strong> — both report views, the before/after cards on the automatic-fix page, the printer-friendly action plan, the downloadable report file, and the share-by-email text all carry it, and one shared rule decides when it appears, so the surfaces cannot fall out of step.",
          },
          {
            badge: "Note",
            html: "<strong>Deliberately no percentage</strong> — the notice never says “automated tools catch a third of issues”. A figure beside a letter grade tends to be read as the grade (a lesson this tool has already paid for), and a borrowed statistic would be someone else's number about someone else's tool. The only number shown is this audit's own count of criteria it never machine-checked, and an automated test keeps any percentage from appearing there.",
          },
          {
            badge: "Note",
            html: "No new information is collected and nothing new is stored — the notice is assembled entirely from the audit result the report already contains, and its text is written in this repository, never taken from the document or from any visitor.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.72.0",
    meta: "Reviewed <strong>2026-08-14</strong> · scope: the addition of page-view analytics — what the counter can see, where it reports, and what the browser is now allowed to talk to. Nothing about audits, uploads, or the database changed.",
    body: [
      {
        kind: "p",
        html: 'The site now counts page views with <a href="https://plausible.io/privacy-focused-web-analytics" target="_blank" rel="noopener noreferrer">Plausible</a>, an open-source, cookie-free analytics tool — self-hosted by ICJIA on its own server (<code>plausible.icjia.cloud</code>), so no commercial analytics provider, ad network, or tracker receives anything. This review covers the two things that change: what is recorded about a visit, and the one new network destination the browser is permitted.',
      },
      {
        kind: "findings",
        items: [
          {
            badge: "New",
            html: "<strong>What the counter records — and what it cannot do</strong> — per page view: the page address, where the visitor came from, browser and operating-system family, device type, and country/region. No cookie is set and no IP address or browser signature is stored; views within one day are linked by a code that is scrambled afresh every 24 hours, so the counter cannot recognize a returning visitor tomorrow and cannot follow anyone to another website. Nothing about an uploaded document is ever included — audits do not pass through analytics at all.",
          },
          {
            badge: "Hardened",
            html: "<strong>The browser's allow-list grew by exactly one name, and a test holds it there</strong> — the Content-Security-Policy, which previously let the site talk only to itself, now additionally allows the analytics server, in the two narrow permissions the counter needs (loading the script, and reporting a view). An automated test asserts this is the <em>only</em> outside address in the entire policy, so a second one cannot appear without a test failing. The protection against injected scripts is unchanged.",
          },
          {
            badge: "Note",
            html: 'The audit application never touches the data — the visitor\'s browser reports straight to the analytics server; nothing is routed through, stored on, or forwarded by this tool\'s own server. The <a href="/data-retention">data-retention policy</a> moves to v1.7 and documents the new store in §§ 7, 8, 8a and 9 — including re-marking § 8a\'s "no analytics" verification row as qualified rather than leaving it to overclaim.',
          },
        ],
      },
    ],
  },
  {
    version: "v1.71.0",
    meta: "Reviewed <strong>2026-08-13</strong> · scope: record-keeping about the service's own behaviour, after a false alarm. No new findings; nothing about what is stored, how it is used, or how long it is kept changed.",
    body: [
      {
        kind: "p",
        html: "<strong>The service was reported as being offline on August 12. It was not, and the reason it took so long to establish that has now been fixed.</strong> The tool had been running continuously for days, nothing had crashed, and it answered a real document check three minutes before anyone looked into it. What had actually happened is that a large automated run — the periodic check of documents across agency websites — was making requests far faster than the tool allows unidentified callers to, so the tool slowed it down, exactly as designed. From the other end that looks the same as a server that has stopped answering. The awkward part was that the tool kept no record of having slowed anything down, so the one fact that would have answered the question in seconds had to be pieced together from indirect evidence.",
      },
      {
        kind: "p",
        html: "<strong>The tool now writes a note to its own log whenever it slows a caller down, and says plainly when a caller's access key was not recognised.</strong> That second point is the one that mattered: a run using a wrong key and a run using no key at all behaved identically — both were quietly treated as anonymous and slowed — and now they are told apart and named. <strong>These notes deliberately record no information about who was calling.</strong> No network address, no access key, no browser identifier. This service keeps no record of the people who use it, and its speed limits are tracked only in memory and forgotten when it restarts; writing that information into a log file would put it on disk and contradict the retention rules described on this page. What gets written is the kind of request, the limit that applied, and whether a key was recognised — enough to explain a slowdown, and nothing about the person who experienced it.",
      },
      {
        kind: "p",
        html: "<strong>The service-status page now also reports whether the access key for trusted automated systems is in place.</strong> If that key is ever lost — a server restart in the wrong conditions is enough to lose it — every caller, including the agency's own document sweep, is silently limited to the slow lane, while every other indicator on the status page continues to look perfectly healthy. That state now shows on the status page and triggers the same automatic alert already used for other problems, so it is noticed rather than discovered weeks later. The page reports only whether the key is present or absent — never the key itself, nor any part of it. <strong>Nothing about what is stored, how it is used, or how long it is kept changed in this release</strong>, and no part of the service gained new exposure: no new address to visit, no new information to submit, and no change to the speed limits themselves.",
      },
    ],
  },
  {
    version: "v1.70.0",
    meta: "Reviewed <strong>2026-08-13</strong> · scope: one numeric raise to the file-size limit. No new findings; nothing about what is stored, how it is used, or how long it is kept changed.",
    body: [
      {
        kind: "p",
        html: "<strong>The largest file the tool will accept goes from 15 MB to 25 MB.</strong> A large audit of agency documents ran on August 12–13 and checked 1,966 PDFs. Six were turned away for being too big — and all six were ordinary published documents, including a budget-committee packet and an HR newsletter. The limit exists to protect the server's memory, not to judge documents, so it has been raised to let those through. Two very large reports (roughly 50 MB and 60 MB) are still refused on purpose: accepting files that size would risk the server running out of memory when two people upload at once, and a 60 MB document has an accessibility problem of its own worth fixing at the source.",
      },
      {
        kind: "p",
        html: "<strong>Nothing else about the service changed, and no part of it gained new exposure.</strong> The number of documents checked at the same time is unchanged (two), so the most memory the tool can use for uploads is still bounded — now 50 MB instead of 30 MB. Every other protection is exactly as it was: the checks on where a file may be fetched from, the limits on how many requests one caller may make, the guards against oversized or malformed documents, and the scheduled deletion of stored data. The same audit run also produced two findings that were referred elsewhere rather than changed here: eight files on an agency website are web pages saved with a <code>.pdf</code> name, which this tool correctly refuses to grade, and a slow run was traced to a missing access token rather than to any fault in the service.",
      },
    ],
  },
  {
    version: "v1.69.0",
    meta: "Reviewed <strong>2026-08-11</strong> · scope: the accuracy of the fix instructions shown on reports — a guidance-copy release, not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>A user followed a report's fix steps and couldn't find the menu items in Adobe Acrobat — because Adobe redesigned Acrobat's entire menu system in 2023, and parts of this tool still described the old one.</strong> Every Word and Acrobat instruction in every report was re-checked, word for word, against the vendors' current official documentation on 2026-08-11. Acrobat steps now show the current menu path first with the older “classic” path in parentheses wherever the two differ, so the instructions match the screen whichever version a reader has — important here, since machines across the agency run a mix of both.",
      },
      {
        kind: "p",
        html: "<strong>Every card of fix steps now also says what it was written for and who to call.</strong> Each card names the exact versions the steps were verified against (Microsoft 365 Word and Adobe Acrobat Pro version 26, August 2026), explains how to recognize which Acrobat interface you are looking at, and — when the menus still don't match — says to contact IDS at ICJIA to have the software brought current. <strong>Nothing about what is stored, how it is used, or how long it is kept changed in this release</strong>, and no part of the service gained new exposure: instruction text and one small note on the report pages are the whole of it.",
      },
    ],
  },
  {
    version: "v1.68.3",
    meta: "Reviewed <strong>2026-08-10</strong> · scope: the wording of the home-page announcement about sign-in — a copy change, not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>The home-page announcement said the sign-in system had been removed. It now also says the thing that matters more: it was never switched on.</strong> Sign-in code existed from the tool's first release, but the setting that would have required anyone to log in was off in every version ever published — the server treated every visitor as anonymous before it even looked for a login, and the space where an account holder's email address would have gone held a placeholder for everyone. Nobody ever needed an account here, and no audit was ever tied to one. That was checked release by release, against every published version, before the sentence was written.",
      },
      {
        kind: "p",
        html: "<strong>The wording is deliberately careful.</strong> The sign-in feature <em>was</em> built and shipped, so this record does not claim it was never written — only that it was never turned on, which is what the code history shows for every released version. It was deleted outright in v1.68.0 rather than left sitting unused in a tool this widely used, along with the columns that could have held an email address, IP address, or browser identifier. <strong>Nothing about what is stored, how it is used, or how long it is kept changed in this release</strong>, and no part of the service gained new exposure: one sentence of text on the home page is the whole of it.",
      },
    ],
  },
  {
    version: "v1.68.2",
    meta: "Reviewed <strong>2026-08-09</strong> · scope: every claim on this page, the README, and the technical pages re-checked against the code after the identifier removal — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>After removing sign-in and identifier storage, we re-verified this page line by line against the code — and fixed what the check found.</strong> The most visible correction: the header above said <em>Policy v1.4</em> while this very change log said v1.6; the header had simply not been updated, twice in a row. It now reads from the same version as § 14's newest entry, and an automated test keeps the two in agreement from now on.",
      },
      {
        kind: "p",
        html: "<strong>Other corrections, all wording:</strong> § 9 no longer lists sign-in cookies (there is no sign-in) and now describes the real remediation brake — a daily per-caller cap counted in server memory; § 11's example link now shows the access token a receipt requires; § 7 gains a row for the web server's own access log, the one identifier-bearing store whose retention (about 52 days, managed by the host) was not listed anywhere; and several technical descriptions were tightened to match the code exactly, down to which checks run in a separate helper process. One small code change accompanied the words: remediated files are now explicitly restricted to owner-only permissions, so a promise § 9 was already making is enforced rather than assumed. <strong>Nothing about what is stored, how it is used, or how long it is kept changed.</strong>",
      },
    ],
  },
  {
    version: "v1.68.1",
    meta: "Reviewed <strong>2026-08-09</strong> · scope: an emergency fix, found by our own verification pass within the hour.",
    body: [
      {
        kind: "p",
        html: "<strong>Shared-report links stopped working for about an hour after the v1.68.0 release, and this fix restored them.</strong> One database query still asked for the deleted email column; the database rightly refused, and every shared-report link answered with an error instead of the report. No data was lost and nothing was exposed — the links simply failed until this release.",
      },
      {
        kind: "p",
        html: "<strong>How it was caught matters:</strong> not by a visitor report, but by the verification pass this project runs on its own documentation — checking §&nbsp;8a's claim that every database statement had been enumerated turned up the one that hadn't. A new automated test now loads a shared report against the real, migrated database shape on every future change, so this exact failure cannot ship silently again.",
      },
    ],
  },
  {
    version: "v1.68.0",
    meta: "Reviewed <strong>2026-08-09</strong> · scope: the sign-in system removed, and identifier storage removed at the database level — the largest data-minimization change in the tool's history.",
    body: [
      {
        kind: "p",
        html: "<strong>The tool no longer has accounts, sign-in, or any way to know who you are.</strong> The optional email sign-in — login codes, sessions, the My History page — is gone entirely, and with it the only email the service could ever send. The tool is free and open: upload a document, read the report, leave. Nothing to register for, nothing to remember, nothing to be locked out of.",
      },
      {
        kind: "p",
        html: "<strong>And the database physically cannot store identifiers any more.</strong> This release did not just stop writing the email, IP-address, and browser columns — it <em>deleted the columns themselves</em>, along with every value they already held, and removed the sign-in tables outright. What each audit leaves behind is metadata — the file's name, its score and grade, the date, and a fingerprint of its bytes. Data <em>about</em> the file, never the file — and now, about nobody. An automated test asserts the columns are absent from the schema, so they cannot quietly return.",
      },
      {
        kind: "p",
        html: "<strong>What this deliberately does not claim:</strong> that the records hold nothing personal. A file <em>named after a person</em> stores that person's name, and a report someone chooses to share quotes short labels from inside the document. The caller's network address is still used for a moment, in server memory only, to limit request rates — written nowhere. The hosting layer's ordinary web-server logs exist outside the application, as on effectively every website (§&nbsp;8a). Backups made before this release keep the old shape for about five days until rotation replaces them. <strong>Recorded as v1.6 in the policy's own change log.</strong>",
      },
    ],
  },
  {
    version: "v1.67.1",
    meta: "Reviewed <strong>2026-08-09</strong> · scope: precise wording about what the retained records are, for federal and state auditors — not a security release, and nothing stored changed.",
    body: [
      {
        kind: "p",
        html: "<strong>The records this service keeps are now described as exactly what they are: metadata about the audit.</strong> A retained row says that a file with this name was checked on this date and received this grade. It is a record <em>about</em> the document, never a copy of any part of it — it says the file was checked, not what the file said. The status page's backup explanation and §&nbsp;7a of this policy now both use those words.",
      },
      {
        kind: "p",
        html: "<strong>And the policy is deliberately precise about personal detail, because auditors test claims.</strong> It would be shorter to say the records contain nothing personal — and it would be wrong: a sign-in email is personal, the routine connection log (IP address, browser) is personal, and a file name as uploaded can itself name a person. So the policy names those fields and their deletion schedule instead of waving them away, and this project's automated tests fail any page that claims the records are free of personal detail. What the records never hold is the document, or anything read from inside it. <strong>Nothing about what is stored, how it is used, or how long it is kept changed in this release — wording only</strong>, recorded as v1.5 in the policy's own change log.",
      },
    ],
  },
  {
    version: "v1.67.0",
    meta: "Reviewed <strong>2026-08-09</strong> · scope: reports now name every heading, so people can see exactly what to fix — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>Reports now show your document's heading outline with its actual text.</strong> Where a report used to say a Word document had “3 real heading(s)”, it now lists them — <em>Heading 1 “Annual Report”, Heading 2 “Introduction”</em>, and so on — and PDF reports, which showed only the pattern of heading levels, now show each heading's text beside its level. This exists for the person who has to do the fixing: “a heading level is skipped” is only actionable when you can see <em>which</em> heading it is.",
      },
      {
        kind: "p",
        html: "<strong>Word reports also list paragraphs that only look like headings.</strong> Text made bold and large reads as a heading to the eye but is invisible as one to a screen reader. Each such paragraph is now quoted on the report, so an author can go straight to it and apply a real Heading style rather than hunting through the document.",
      },
      {
        kind: "p",
        html: "<strong>The technical detail on each report card now starts open instead of hidden behind a toggle.</strong> Someone who chose the detailed view has already asked for depth, and the specifics — which image, which heading, which table — are the point of it. Each card's toggle still collapses the detail for anyone who prefers the summary. The new outline text is read from the document you upload and shown back to you on your own report, exactly like every other finding; <strong>no change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.66.0",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: an adversarial audit of the scoring itself, and the corrections it produced — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>The scoring was audited against a set of real documents whose faults we know, and the verdict was that it tells the truth.</strong> Every failure it reported and every clean result it gave was checked by hand against what is actually inside the files, and all of them held up. Two kinds of correction came out of the review, and both are about honesty rather than about catching more or fewer problems.",
      },
      {
        kind: "p",
        html: "<strong>First: style preferences no longer lower a document's grade.</strong> A few rules the tool scored — such as “a document should have exactly one top-level heading” — are style-guide advice, not requirements of the accessibility standard. A document meeting the standard could still lose its A to one of them. Those rules are now stated as advice on the report without affecting the score. Because of this, <strong>a document audited again today may score somewhat higher than an older shared report of the same file</strong> — the old link keeps the number it always had, and the difference is the removed style rules, not a change in what passes or fails the standard.",
      },
      {
        kind: "p",
        html: "<strong>Second: the report is more explicit about what automation cannot see.</strong> The list of things this tool never checks now includes five more parts of the standard (among them whether colours alone carry meaning, and whether passages in another language are marked for screen readers). And when every image in a document has been marked “decorative” — which hides them from screen readers entirely — the report now says so prominently and asks a person to confirm none of them actually carries information, instead of staying silent. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.65.1",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: colour added to the header status panel's marks — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>The header status panel's marks are now coloured</strong> — a green check for a part of the service that is up, a red cross for one that is down, grey for one that has not been checked yet. The colour is an addition, not a replacement: every state is still written out as a word, so the panel reads the same for anyone who cannot distinguish the colours. The colours used are the same ones already verified against the contrast standard in both the dark and light themes, and an unverified state deliberately stays grey rather than green — the panel never presents something unchecked as something known to be fine. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.65.0",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: the status light in the page header becomes a link with an accessible detail panel — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>The status light in the page header is now a button to the status page, and it can tell you what it knows.</strong> Hovering over it — or reaching it with the keyboard — shows a small panel naming each part of the service behind that light: the database, the three checking engines, the nightly backup, and disk space, each marked up or down in words, not colour alone. Clicking it goes to the full status page. The panel is honest about uncertainty: a part of the service that has not been checked yet says <em>not yet checked</em> rather than being presented as fine, because the one indicator visible on every page should never claim more than the service has actually verified.",
      },
      {
        kind: "p",
        html: "<strong>Checking the panel in both colour themes caught a real accessibility fault, which was fixed.</strong> The status wording in the header — the green “audit server online” itself — measured well below the required contrast against a light background. In a tool whose job is catching exactly this in other people's documents, that is not acceptable in its own header. The colours now meet the standard in both themes, verified by an automated check that measures them against every background they actually appear on, including while hovered. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.64.0",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: completing this section's own record — no change to the tool itself, and not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>This history is now complete.</strong> Twenty-seven releases had no entry here — almost all of them small follow-up corrections rather than significant changes — while the project's own change log carried every one. Each has now been written up in the same plain language as the rest of this section, from that release's change log. Nothing that was already published has been altered.",
      },
      {
        kind: "p",
        html: '<strong>Those entries say so.</strong> Every one of them is marked <em>"entry recorded 2026-08-08"</em>, and the note above this list explains why. The releases were reviewed at the time; this write-up of them was not, and a record that presents a reconstruction as though it had been written on the day is worth less to the auditor reading it than one that is honest about which of its entries came later.',
      },
      {
        kind: "p",
        html: "<strong>One of the new entries records something that did not work</strong> — a first attempt, on 7 August, at resolving a report that showed a letter grade and a number contradicting each other. It was replaced the same day. It is included because how a mistake in the scoring was found and corrected is part of the record, and leaving out the unsuccessful step would make that history read more smoothly than it deserves. An automated check now confirms that every release since v1.18.0 has an entry both here and in the project's technical documentation, so this section cannot fall behind again. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.63.2",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: how this page's own history is stored and rendered — no change to any record, and not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>This history is now stored as records rather than as hand-written page markup.</strong> Every entry below used to be its own block of layout code — the same card, the same heading, the same coloured label, copied and re-edited for each release, in a single file of more than three thousand lines. The wording of each entry is unchanged; only the way it is stored and displayed has changed. It was verified by rendering the page both the old way and the new way and comparing the text of all sixty-five entries character for character: identical.",
      },
      {
        kind: "p",
        html: "<strong>Why an auditor should care at all:</strong> a record that is expensive to add is a record that eventually gets skipped, and this section is the evidence of due diligence for every release. Adding an entry now takes a few lines instead of fifty. An automated check also now refuses to let a release ship unless this section has an entry for it, so the gap cannot be left open by oversight — and separate checks confirm these records contain only text and formatting, never anything that could run in your browser. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.63.1",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: the status light in the page header, and one dead link on a printout — not a security release.",
    body: [
      {
        kind: "p",
        html: '<strong>The status light in the header now tells you the same thing the status page does.</strong> It was only checking whether the service was running at all, so it could show a confident green "online" while the status page was reporting a real problem — an overdue backup, a checking engine that had stopped answering. It now turns amber and says <em>degraded — see status</em>, and naming what is wrong is a click away. It deliberately does not ask the status page itself: that page is deliberately cheap to check and rate-limited so the external uptime monitor is never crowded out, and a light on every page in every open tab would have crowded it out.',
      },
      {
        kind: "p",
        html: "<strong>The printer-friendly steps for an auto-remediated file no longer print a link that goes nowhere.</strong> The printout carried the address of the remediation job it came from — but that page expires, and by then the file has already been fixed, so the link led nowhere useful. It has been removed from that printout. Reports, which stay available for a year, still print their address. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.63.0",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: a printable fix plan, and one contradiction about whether a file could be published — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>Every report now has a printer-friendly version of its fix steps.</strong> The button opens a clean page in a new tab, listing each fix in full — both how to correct it in the original Word or PowerPoint file and how to correct it in Adobe Acrobat — so it can be printed, saved as a PDF, or handed to whoever actually edits the document. That page is built entirely inside your own browser from the report already on screen: nothing is sent anywhere to produce it, and the page itself loads nothing from the internet.",
      },
      {
        kind: "p",
        html: "<strong>The audit report and the auto-remediation result no longer disagree</strong> about whether a file is ready to publish. They were using two different rules, so one file could be called ready on one page and not ready on the other. Both now use the same rule, and when a file's results cannot be re-read the tool says so rather than assuming the file is fine. Reports also always open in the visual, step-by-step view, and the control for switching to the detailed view is far easier to find. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.62.0",
    meta: "Reviewed <strong>2026-08-08</strong> · entry recorded 2026-08-08 · scope: two controls that were being missed on screen — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>The control for choosing how to read a report is now unmistakably a control.</strong> It had been two small labels in a strip above the report, and it was missed — including by the person who asked for it. Someone looking for the plain-language, step-by-step plan could not find the button that shows it, and reported the plan as having been removed. It had not been. The chooser now runs the full width of the page, asks its question out loud, and says in a sentence what each option actually gives you. The option you are currently reading is marked with the word <em>Showing</em> rather than by colour alone, because colour is not available to every reader — a requirement this tool checks other people's documents against, and should not fail itself.",
      },
      {
        kind: "p",
        html: "<strong>After an automatic repair, whatever is still outstanding is now shown by default.</strong> It used to sit behind a closed panel, so the only thing visible after a successful repair was a green result and a one-line count. That is exactly the moment someone is most likely to decide a file is finished, and a count reads as a footnote beside a success message. The detail is still collapsible; it simply starts open whenever anything remains. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.61.1",
    meta: "Reviewed <strong>2026-08-08</strong> · scope: one fewer thing stored on your device — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>Every report now opens in the visual, step-by-step view</strong>, for everyone, every time. The choice between the visual and detailed views used to be remembered on your device, which meant anyone who looked at the detailed view once saw it for every report afterwards — and because the step-by-step fix list only appears in the visual view, people reported that the plan had vanished. That preference is no longer stored anywhere, and the old value is deleted from your browser the next time you open a report. The toggle still works; it simply applies to the report in front of you rather than to every report you will ever open. <strong>No change to what data is collected, how it is used, or how long it is kept — this removes one of the few things the tool kept on your device.</strong>",
      },
    ],
  },
  {
    version: "v1.61.0",
    meta: "Reviewed <strong>2026-08-08</strong> · entry recorded 2026-08-08 · scope: the home page settling as it loads, and the length and colour of the announcement — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>The home page no longer jumps as it finishes loading.</strong> The announcement at the top used to appear only after the page had already drawn, pushing the heading and the upload area down. It is now sent complete by the server. One consequence is worth stating plainly here, of all places — the alternative fix would have required storing a small marker in your browser so the server could know you had already dismissed an announcement. That was rejected. This tool lists every piece of information it keeps on your device, and adding another one to remove a flicker is not a trade worth making.",
      },
      {
        kind: "p",
        html: "<strong>Announcements are now capped at four or five sentences.</strong> Two had grown to the length of a memo and dominated the page they sit above. Shorter is also less disruptive for anyone who has already dismissed them. The announcement was also given its own background shade so it reads as distinct from the page without competing with the report below it; the text contrast was measured at 11.9:1 in the dark theme and 9.2:1 in the light one, well above the 4.5:1 standard. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.60.1",
    meta: "Reviewed <strong>2026-08-08</strong> · entry recorded 2026-08-08 · scope: one number on the public status page shown in the wrong unit — not a security release.",
    body: [
      {
        kind: "p",
        html: '<strong>The status page reported free disk space in five-digit megabytes</strong> — <em>"61112.6 MB free of 78284.0 MB"</em> for what is really a 76 GB volume. Accurate, unreadable, and on the one page written specifically for people who do not think in megabytes. It now reads <em>"78% (59.7 GB free of 76.4 GB)"</em>. As before, the page reports a percentage and a size and never a location on disk. Found by looking at the live page rather than by an automated check, because nothing had ever fed that formatter a number that large; three checks now cover it. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.60.0",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: three items carried over from the 2026-08-05 operational review, including one accessibility failure in this tool itself.",
    body: [
      {
        kind: "p",
        html: "<strong>The service now watches its own free disk space.</strong> A full disk would break uploads and the nightly backup at the same time, silently, while every other check on the status page stayed green — the first symptom would otherwise be a failed restore months later. Free space is now reported on the status page and the service flags itself as needing attention below 10%, where the external monitoring already watches. It is deliberately a warning and never an outage: the tool can still check documents on a nearly-full disk, and raising an alarm about an outage that has not happened is how alarms come to be ignored. <strong>No location on disk is ever published</strong> — an automated check asserts the published figures contain no file path at all.",
      },
      {
        kind: "p",
        html: '<strong>The server now gives up restarting a process that cannot stay running.</strong> Previously a failed deployment would have been restarted for ever: a silent loop burning processor time and filling the log disk, while the monitoring showed the service as "online" in the gaps between crashes. A process that cannot stay up for twenty seconds, ten times in a row, is now marked as failed and left down — visible failure being far better than invisible failure. A written procedure for rotating the server\'s log files was added at the same time.',
      },
      {
        kind: "p",
        html: "<strong>An accessibility failure in this tool was found and fixed.</strong> The colours used for grades and severity ratings are tuned for the dark theme, where they are comfortably readable. On the light theme the same colours measured between 1.9:1 and 3.8:1 against their backgrounds — <em>every one of them below the 4.5:1 minimum this tool checks other people's documents against</em>. There are now two sets of colours, one per theme, each verified against all three background shades it is actually painted on. A separate re-check also found a link whose spoken name did not match its visible words, which would have prevented someone using voice control from activating it. It was the site's only remaining accessibility failure; an independent audit of the site now scores 100 for accessibility. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.59.2",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: making the human-review statement unconditional, and rewriting the status page for the people who actually open it.",
    body: [
      {
        kind: "p",
        html: '<strong>Every report now carries the human-review statement, whatever the score.</strong> It had appeared only when there was something to list — which meant a badly failing document, the case that most needs a person to look at it, could receive no such statement at all. Every report now opens that section with a standing line: <em>no automated audit, this one included, can tell you a document is accessible; it can only tell you where it definitely is not.</em> A document that still has problems is additionally told that working through the list is not the finish line, because a completed list is a stronger pull toward "done" than a perfect score ever is.',
      },
      {
        kind: "p",
        html: "<strong>The status page now describes each of its checking programs in plain language.</strong> The people who open a status page are rarely engineers; they are usually managers arriving sceptical — <em>what is this thing, and is it really doing what you say it is?</em> Each entry now says what the program is, who maintains it, what it does here specifically, and what its running does and does not prove. In particular veraPDF is maintained by an independent organisation, which is what stops this tool marking its own homework. The page also states the moment it was generated, and the one genuinely cached figure on it now says when its reading was taken rather than implying it is live. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.59.1",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: a checklist added the day before reached only one of the two ways of reading a report.",
    body: [
      {
        kind: "p",
        html: '<strong>The "still worth checking by hand" list now appears however you read a report.</strong> It had been added to the step-by-step view only, while the wording elsewhere on the page had already been changed to point at it — so in the detailed view it pointed at something that was not there. On a document with no problems that view showed nothing at all beneath the score, and a reader\'s honest reaction was to ask where the findings had gone. The list now appears on all three surfaces that display a report, and an automated check pins each one, because this is the second time in two releases that something shipped into one view and not the other. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.59.0",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: what a person still has to check when the automated result is perfect.",
    body: [
      {
        kind: "p",
        html: '<strong>Every report now lists what still needs a human eye — including reports that scored 100.</strong> A perfect document previously produced an empty list of fixes and a short green panel, which left its author with the obvious question: <em>so what should I still look at?</em> The honest answer is that these checks confirm accessibility structure <em>exists</em>; almost none of them can judge whether it is <em>correct</em>. A picture described as "image" passes. A heading that describes the wrong section passes. That gap is invisible on a clean report unless the report names it.',
      },
      {
        kind: "p",
        html: "Every check that <strong>passed</strong> now contributes an entry saying what was actually established and what judgment only a person can make — phrased as something to go and do, not as a restatement of the check. Checks that failed are deliberately absent, since those are already the list of fixes. Below that, the accessibility criteria this tool does not evaluate at all are listed by name with links to the published standard, described plainly as unexamined rather than as passed. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.58.4",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: an older shared link disagreeing with a fresh check of the same file — the last correction in that day's scoring work.",
    body: [
      {
        kind: "p",
        html: "<strong>A report shared earlier now shows the same score as checking the file again today.</strong> Found by testing the previous release on the live service: a shared link to a Word file showed 71 while re-uploading the identical document gave 79 — precisely the disagreement that recalculating on open exists to prevent. The recalculation had only been able to move a score <em>down</em>, so it could pick up the corrections that lowered scores but was structurally unable to pick up the one that <em>raised</em> simple documents. Saved reports keep everything the calculation needs, so the score is now fully re-derived when a stored report is opened.",
      },
      {
        kind: "p",
        html: "The stored records themselves are still never rewritten — they are an agency's evidence of what was computed on the day. The recalculation happens when a report is displayed. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.58.3",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: documents being marked down for being simple.",
    body: [
      {
        kind: "p",
        html: "<strong>A document is no longer penalised for being short.</strong> Checks that do not apply now count as passing and stay in the calculation, instead of being removed from it — a document with no tables does not have a table problem, it has no tables. Reported from real use: a one-page public notice and a longer meeting agenda, both missing a document title and nothing else in common, scored 71 and 79 — <em>the notice worse, despite having fewer problems</em>, because only three of its ten checks applied at all and its single fault therefore counted for more than half its score. Both now score 79.",
      },
      {
        kind: "p",
        html: 'Two limits were kept deliberately, and both were confirmed by test rather than by argument. A check the tool could not evaluate is still left out rather than assumed to have passed — "no tables were found" and "contrast could not be determined" mean different things, and scoring the second as a pass would be an unverified claim. And a scanned document still scores zero, because its checks come back empty for the opposite reason: a screen reader gets nothing from it at all. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.58.2",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: the score and the letter grade contradicting each other on the page.",
    body: [
      {
        kind: "p",
        html: "<strong>The score and the letter grade agree again.</strong> The previous day's change had capped the <em>letter</em> at a document's worst problem while leaving the number alone, so a report could show a <strong>D</strong> directly above <strong>80 out of 100</strong> — wrong on its face against the scale this tool publishes, where 90 and above is an A, 80 a B, 70 a C, 60 a D and anything lower an F. It was reported twice, in the plainest possible terms: <em>\"a 'D' is not 80\"</em>, then <em>\"80 and above is a B. Not a C, and certainly not a D.\"</em>",
      },
      {
        kind: "p",
        html: "The intermediate attempt (v1.58.1) tried to solve this by relabelling the number rather than changing it; a reader read the relabelled figure as a percentage grade within minutes. <strong>Any figure out of 100 beside a letter grade is read as the grade</strong>, whatever it is called. So the number itself now carries the limit — a minor problem holds a document at 89, a moderate one at 79, a critical one at 69 — and the letter is worked out from that number exactly as it always was. Those ceilings are derived from the published bands rather than written down separately, so they cannot drift apart from them. Every contradiction the first attempt fixed stays fixed: across the 31-document reference set the distribution of letters is identical. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.58.1",
    meta: "Reviewed <strong>2026-08-07</strong> · entry recorded 2026-08-08 · scope: a first, unsuccessful attempt at the contradiction corrected later the same day by v1.58.2.",
    body: [
      {
        kind: "p",
        html: '<strong>This release tried to resolve a report showing a D above 80 out of 100 by relabelling the number rather than changing it.</strong> The letter was the verdict; the number was moved into a panel called "Fix progress" with a sentence reconciling the two. It did not work — a reader read "81 of 100" as a percentage grade within minutes of it going out — and it was replaced the same day by v1.58.2, which changed the number itself.',
      },
      {
        kind: "p",
        html: "It is recorded here rather than omitted because an unsuccessful attempt is part of the honest history of how the scoring was corrected, and because the lesson it produced is the one that finally settled the design: a figure out of 100 sitting beside a letter grade will be read as the grade no matter what it is labelled. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.58.0",
    meta: "Reviewed <strong>2026-08-07</strong> · scope: two places where the tool contradicted itself in front of the people it is written for — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>Documents are no longer penalized for being simple.</strong> A check that does not apply to a document — table markup in a document with no tables, alt text in one with no images — now counts as passing, rather than being removed from the calculation. Removing them meant a short, simple document had almost nothing to average against, so a single problem counted for far more: a one-page public notice and a longer meeting agenda with the identical missing-title problem scored 71 and 79, the notice worse even though it had fewer problems. Both now score 79. Two things deliberately did not change: a check the tool could not evaluate is still left out rather than assumed to have passed, and a scanned document still scores zero, because a screen reader can read nothing from it at all.",
      },
      {
        kind: "p",
        html: "<strong>Scores are now capped by the worst problem found in a document.</strong> A reader noticed that two reports with the same missing-title problem carried different grades, and they were right. The score had been an average across the checks that applied, so the same single fault counted for more in a short document with little to check and less in a longer one with more — and a few perfect checks could outweigh one serious failure. Two files missing both a title and a language declaration were scored better than a file missing only the title. A document's score can no longer rise above what its worst unresolved problem allows: a minor item holds it at 89, a moderate problem at 79, a critical problem at 69. The letter still comes from the same scale it always has — 90 and above is an A, 80 a B, 70 a C, 60 a D, below that an F — so the number and the letter always agree. Scores can only move down under this rule, never up, and a document with a critical problem can no longer read as close to publishable. Where a score is being held at its ceiling, the report names the problem holding it there, and reports shared before this change show the corrected score when reopened, so an older link and a fresh audit of the same file no longer disagree.",
      },
      {
        kind: "p",
        html: "<strong>The status page now explains why anything is backed up</strong> when the tool promises your file is never stored — a fair question someone asked out loud. Your document is never saved; the service's own record that a document was checked is, and that record is what the nightly backup copies. Section 7a of this policy draws the same distinction, and both places state plainly what personal detail those records do contain — a sign-in email address, the routine connection log every web server keeps, and the file name as uploaded — rather than claiming there is none. Three pieces of stale or wrong wording were also corrected, including a severity level advertised on the home page that this tool has never actually used. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.57.0",
    meta: "Reviewed <strong>2026-08-07</strong> · scope: follow-through on the same day's whole-application review — not a security release.",
    body: [
      {
        kind: "p",
        html: 'Three gaps in the project\'s own safety net were closed: automated checks now verify that the report pages are wired to their data correctly, that the display code still matches what the audit engine actually produces, and that the "Evidence &amp; technical detail" link moves keyboard focus to the section it scrolls to — a real accessibility fix in the report itself. The public status page also now states plainly when the tool cannot audit at all, rather than showing the same wording it uses when one optional feature is unavailable. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.56.0",
    meta: "Reviewed <strong>2026-08-07</strong> · scope: whole-application adversarial review — UX, security, documentation, operations, code health, and test coverage.",
    body: [
      {
        kind: "p",
        html: 'Six independent reviews examined the whole tool with deliberately hostile eyes. Two robustness defects were found and fixed: a deliberately malformed shared report could make its own report page fail to load (only that one link was ever affected — no other report, and no stored data, could be reached or altered this way), and a section of the remediation results page filtered for an issue level that does not exist, so lower-priority findings were never listed. The report\'s headline was also corrected: because the letter grade is a weighted average while the publish-or-not verdict counts blocking issues, a document could be described as "Excellent" and "not ready to publish" in the same sentence; the blocking issue now leads. Wording throughout the fix steps was made plainer, and the guidance no longer implies the free Adobe Reader can perform fixes that require Acrobat Pro. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.55.0",
    meta: "Reviewed <strong>2026-08-07</strong> · scope: the public status page's presentation — not a security release.",
    body: [
      {
        kind: "p",
        html: "The status page's browser view now presents its sections as collapsible cards with an always-visible health summary on top, so a first-time visitor sees the essentials at a glance rather than a wall of tables. Presentation only: the page publishes exactly the same aggregate operational numbers as before (service health, engine availability, anonymous document counts and grades, backup recency), still contains no names, no filenames, and no content from anyone's documents, and still runs no scripts in your browser. What monitoring services read is byte-for-byte unchanged. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.54.1",
    meta: "Reviewed <strong>2026-08-07</strong> · scope: the remediation results page — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The download for an auto-remediated file now appears inside the "After Remediation" card, beneath the grade and its explanation, and carries a plain-language readiness banner: unless the remediated file grades an A, the banner states that issues remain and should be fixed before publishing. Presentation only — the remediation pipeline, the one-time download token, and the file-retention windows are all unchanged. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.54.0",
    meta: "Reviewed <strong>2026-08-07</strong> · scope: the redesigned report presentation — not a security release.",
    body: [
      {
        kind: "p",
        html: "Audit reports now open in a visual, plain-language layout, with the complete technical report available through a Visual/Detailed toggle on every report. This is a presentation change only: the audit itself, what it examines, and what the service stores are all unchanged, and previously shared reports simply display in the new layout. The view preference was kept on your own device (in your browser's local storage), never sent to the server — as of v1.61.1 it is not stored at all, and every report opens in the visual view (see that entry above). Every fact shown in the classic report remains visible in the new one, and the redesigned interface itself was contrast-checked against WCAG AA during development. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.53.0",
    meta: "Reviewed <strong>2026-08-05</strong> · scope: readability of the technical material on this page and the technical-details page — not a security release.",
    body: [
      {
        kind: "p",
        html: "Several technical blocks on this page — the database schemas in § 6, the pipeline flows in §§ 2–3, the auditor queries in § 11, and their counterparts on the technical pages — had been reduced to single horizontally-scrolling lines by an interaction between the project's code formatter and the markup that displayed them. All now render as proper multi-line, color-coded code blocks, keyboard-scrollable for assistive-technology users. While restoring the § 6 schema it was also re-checked against the actual database definition and brought back in sync (the displayed copy had drifted: it omitted the <code>original_filename</code> column added in v1.48.0). The technical-details page additionally gained four new detailed blocks, including a worked example of how category weights are redistributed when a category doesn't apply. Display only — no query, retention period, or behavior changed. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.52.0",
    meta: "Reviewed <strong>2026-08-05</strong> · scope: the service now flags an overdue nightly backup — a monitoring improvement.",
    body: [
      {
        kind: "p",
        html: 'The status page has shown the last successful backup since v1.50.0; as of this release the service also <strong>raises its own attention flag when that backup becomes overdue</strong> for a nightly schedule (about thirty hours old) — the same "degraded" marker used when an optional checking engine is down, which the external uptime monitoring already watches. In plain terms: if the nightly backup silently stops, a person now gets told, instead of discovering it on the day a restore is needed. Two boundaries were kept deliberately: a server where backups have <em>never</em> run still does not raise the flag (a brand-new deployment must not alarm before its first scheduled run), and an overdue backup can never make the service report itself as fully down — audits continue working regardless. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.51.1",
    meta: "Reviewed <strong>2026-08-05</strong> · scope: documentation wording about backups — not a security release.",
    body: [
      {
        kind: "p",
        html: "The standing documentation — the project README and this page — now states the backup arrangement plainly and in general terms: the database is backed up nightly, only the five newest snapshots are kept, and they live on this server in a dedicated directory beside — but outside — the application, unreachable from the web. The one place that previously printed the exact directory location on this page now describes it generally instead; the precise paths remain in the operator runbook in the repository, where the person restoring a backup needs them. No behavior changed: the backups themselves, their schedule, their rotation, and everything § 7 and § 8a state about them are exactly as in v1.49.0–v1.51.0. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.51.0",
    meta: "Reviewed <strong>2026-08-05</strong> · scope: shared reports are now deleted after their link expires — a data-retention improvement.",
    body: [
      {
        kind: "p",
        html: "A shared report's link has always stopped working 365 days after it was created — but the stored report itself was kept indefinitely, which this policy disclosed (§ 7). The cleanup sweep now <strong>permanently deletes the stored report roughly 30 days after its link expires</strong>, so nothing shared outlives its usefulness by more than a month. The 30-day gap is deliberate: while the record still exists, a visitor clicking an expired link is told plainly that it expired; after deletion, the address behaves as if it never existed. Since a saved report is the one place that can quote short strings from inside a document (§ 8a), this is a privacy improvement, not only housekeeping.",
      },
      {
        kind: "p",
        html: "The same release fixes a latent coupling: the sweep that enforces every retention period on this page used to pause entirely if the optional remediation feature was switched off — a configuration that never occurred in production, but under which deletion schedules would have silently stopped. The sweep now runs unconditionally, and an automated test holds it to that with the feature disabled. <strong>This release only deletes data sooner — nothing new is collected, and every other retention period is unchanged.</strong>",
      },
    ],
  },
  {
    version: "v1.50.0",
    meta: "Reviewed <strong>2026-08-05</strong> · scope: the public status page now shows the last successful backup — reviewed for what it discloses.",
    body: [
      {
        kind: "p",
        html: "The status page gains one row: when the nightly database backup last completed, how old that is, its size, and how many usage-log records it contains. The row appears only for a backup that passed its integrity check, and it discloses nothing else — in particular, never a server file location, which the same automated privacy checks that guard the rest of the page now also enforce for this row. A server where backups have not yet run says so in plain words rather than raising the service's alarm state, so turning the feature on cannot cause a false outage alert. The backups themselves now live beside the application's code folder on the server — easier to find, still outside the code checkout and unreachable from the web. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.49.0",
    meta: "Audited <strong>2026-08-05</strong> · scope: nightly database backups, plus an independent line-by-line verification of § 8's storage claims, published as § 8a.",
    body: [
      {
        kind: "p",
        html: "<strong>The database is now backed up nightly.</strong> The backup uses SQLite's own online-backup mechanism — safe to run while the service is writing, where a naive file copy could produce a silently incomplete snapshot. Every snapshot is integrity-checked before it is kept, refused outright if the source is missing or is not this application's database, and stored in a directory outside the application on the same server. Only the <strong>five newest snapshots are retained</strong>; older ones are deleted automatically. The restore procedure is scripted, verifies the snapshot before touching anything, sets the current database aside rather than deleting it — and was rehearsed end-to-end the day it was written. The hosting provider's own whole-server backups run separately, covering loss of the server itself.",
      },
      {
        kind: "p",
        html: "<strong>Section 8's claims were verified line by line</strong> against the source code: every database table, every statement that writes to one, every file the server can create, and everything its logs and email can contain. The evidence — with the code quoted — is published as § 8a, so the claims no longer rest on trust. The verification found one statement that claimed too much, and it has been corrected rather than quietly reworded: a report you choose to <em>share</em> quotes short strings from inside your document (image alt text, link labels and destinations, bookmark titles, the document's own metadata fields) in its findings, because naming a problem requires showing it. A plain audit — upload, read, close — stores none of those strings, and page text, images, form values, and file bytes are never stored anywhere.",
      },
      {
        kind: "p",
        html: "<strong>The backup adds no new kind of data — it is a copy of exactly the database documented in §§ 7–8a, kept on the same server, with a shorter life than anything inside it.</strong>",
      },
    ],
  },
  {
    version: "v1.48.1",
    meta: "Reviewed <strong>2026-08-05</strong> · scope: corrections to this policy and the explanatory pages — not a security release.",
    body: [
      {
        kind: "p",
        html: "Every explanatory page — this policy, the technical and scoring explanations, and the project documentation — was checked line by line against the source code, and everything found inaccurate was corrected. The corrections that matter for a reader of this policy: it now states plainly that the usage log records the caller's IP address and browser identification with each entry (it always has; § 8 previously implied otherwise), that usage-log entries are deleted after 365 days rather than kept indefinitely (§ 7 — the automatic deletion has existed since tool v1.20.1), and that refused uploads are recorded (§§ 2, 7, 8). The audit entries above for v1.43.0 through v1.48.0 were added in the same pass; this register had fallen six releases behind. The full list of corrections is in this policy's own change log (§ 14, policy v1.2).",
      },
      {
        kind: "p",
        html: "One correction was visible on reports: the legend explaining severity colors described a score of 90–99 as meeting accessibility standards, while the scoring itself reserves that description for a perfect 100. The legend now matches the scorer. <strong>No change to what data is collected, how it is used, or how long it is kept — only to how accurately these pages describe it.</strong>",
      },
    ],
  },
  {
    version: "v1.48.0",
    meta: "Audited <strong>2026-08-05</strong> · scope: a full red/blue team audit of the entire application, plus a live check of the production web server — a standalone comprehensive review, not a per-release one.",
    body: [
      {
        kind: "p",
        html: "The whole tool was re-examined end to end: how files are received and refused, sign-in, the checking engines, the database, rate limits, what the service publishes about itself, and the web-server configuration in front of the application. The attack half of the review — poisoned archives, oversized files, forged web addresses, a dozen ways of trying to make the server fetch its own internal resources — was run against an isolated copy of the service, so no production data or statistics were touched; the live site received only read-only checks. Every attack was turned away. <strong>Nothing critical or serious was found. Two low-severity issues were identified and fixed the same day.</strong>",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong> Refused uploads no longer store the file name exactly as sent</strong> — When the tool refuses a file it keeps a note of the attempt, including the file name it was offered under. That name was being stored exactly as the sender supplied it — any length, any characters. Only an administrator can see those notes, and the screens that display them already refuse to treat stored text as anything but text, so this was not exploitable — but it left a single safeguard doing all the work. File names are now cleaned and length-limited <em>before</em> they are stored, on every path that writes them, so no future change can quietly reopen the gap.",
          },
          {
            badge: "Fixed",
            html: "<strong> Line breaks can no longer hide inside stored file names</strong> — The cleaning rule that strips unusual characters from file names treated line breaks as ordinary spacing, so a name containing them passed through — and this affected normal, accepted uploads too, not just refused ones. A file name is a single line by definition, and anything that later prints these records one per line would have inherited the break. All spacing characters are now collapsed to a plain space before the rule runs.",
          },
          {
            badge: "Hardened",
            html: "<strong> The production web server's protective headers were tightened</strong> — Three gaps were found in the web server that sits in front of the application (not in the application itself), and all three were fixed and verified on the live site the same day: browsers are now told to always use the encrypted connection on every page, not only on API responses; a duplicated, conflicting anti-embedding header was reduced to one clean value; and the protective headers now appear on error pages as well as successful ones.",
          },
        ],
      },
      {
        kind: "p",
        html: "<strong>No change to what data is collected, how it is used, or how long it is kept</strong> — file names are simply cleaned more strictly before storage. Everything else examined — sign-in and its fail-safe behavior, the randomness behind codes and links, database query construction, how helper programs are launched, the guard against fetching internal addresses, and the encryption settings — was confirmed sound with no change needed. The full technical write-up, including the complete list of what was checked and found sound, is in the project's README security section.",
      },
    ],
  },
  {
    version: "v1.47.0",
    meta: "Reviewed <strong>2026-08-05</strong> · scope: clearer labels on the public status page — not a security release.",
    body: [
      {
        kind: "p",
        html: 'Two different columns on the public status page were both labeled "other" and meant opposite things — one counted documents that were audited normally but whose file type could not be told from their web address, the other counted uploads that were refused outright. A reader pointed out that the page appeared to contradict itself. The first is now labeled "Unrecognized extension", the second "Other file types", and a short section explains the difference. The counts themselves are unchanged, and the page still publishes only totals — no file names, no email addresses, nothing identifying anyone. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.46.0",
    meta: "Reviewed <strong>2026-08-04</strong> · scope: the public status page now counts refused uploads — this adds one new kind of record to the usage log.",
    body: [
      {
        kind: "p",
        html: "When someone offers the tool a file it cannot check — an old-format Word document, an image, a spreadsheet export — the tool previously kept no record of the attempt at all. It now records that a refusal happened, the file name the upload was offered under, and when. The file itself is never accepted, so <strong>no file content is ever stored</strong> — and, deliberately, no content fingerprint is recorded either, so a refused file can never be mistaken for an audited one by the safeguard that gates the remediation feature. The status page publishes only the resulting totals, grouped by file type.",
      },
      {
        kind: "p",
        html: "<strong>This adds one item to what is collected: the name and time of a refused upload.</strong> These records are kept for the same 365-day period as the rest of the usage log and are visible only to an administrator; how data is used, and every other retention period, is unchanged.",
      },
    ],
  },
  {
    version: "v1.45.0",
    meta: "Reviewed <strong>2026-08-04</strong> · scope: clearer refusal messages for old Office formats and CSV files — not a security release.",
    body: [
      {
        kind: "p",
        html: "Old-format Office files (.doc, .xls, .ppt, .rtf) are now refused with an explanation of why they cannot be checked and how to convert them, instead of a generic list of accepted formats; CSV files are told there is nothing to check and that this is not a fault. To give the right message even when a file has been renamed, the tool now recognizes these formats by their content — reading only a small, fixed-size portion of the file's beginning, deliberately without parsing the file itself, so a hostile file gains nothing. No new format is accepted, refused files are still never stored, and no response the server gives changed shape — only the wording. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.44.0",
    meta: "Reviewed <strong>2026-08-04</strong> · scope: letter-grade totals on the public status page — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The public status page now shows how audited documents have scored, as counts of letter grades over three time windows. These are the same kind of anonymous totals the page already published: no file names, email addresses, or anything identifying a person or document participates — only counts. Because a figure like "62% scored F" invites being quoted as a statistic about all government documents, which it is not — people tend to check documents they already suspect have problems — the page prints that caveat <em>above</em> the numbers, and an automated test keeps it there. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.43.0",
    meta: "Reviewed <strong>2026-08-04</strong> · scope: two browser conveniences — not a security release.",
    body: [
      {
        kind: "p",
        html: "The status page gained a link back to the audit tool, and the tool now asks for confirmation before you leave the page while an audit is still running, so work in progress is not lost to a stray click. The confirmation uses the browser's own built-in dialog — no custom pop-up to get wrong for screen-reader users. Both changes live entirely in the visitor's browser; nothing new is sent to or stored on the server. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.42.1",
    meta: "Reviewed <strong>2026-08-03</strong> · entry recorded 2026-08-08 · scope: the wording of in-site links to the status page — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>Links to the status page now state which version of it they want</strong> — the readable page for people, the raw data for monitoring systems. Nothing a visitor sees has changed; browsers were already being given the readable page automatically. The point is that the intent is now written down in the link itself rather than inferred, so a future change to how that choice is made cannot silently hand an automated monitor a human-readable page and blind its alerting. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.42.0",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: presentation of the public status page — not a security release.",
    body: [
      {
        kind: "p",
        html: "The public status page is now legible in an ordinary browser: the same information, laid out as a colour-coded outline rather than one unbroken block of text. <strong>What it publishes has not changed</strong> — still only totals and yes/no answers, with no file names, no email addresses, and nothing identifying anyone who has used the service. The checks that enforce that were left in place and still pass. Two details of note: the page runs no scripts at all, so there is nothing on it that could execute in a visitor's browser; and everything it displays is escaped before rendering, so no value drawn from the system can be interpreted as page markup. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.41.2",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: an internal deployment script — not a security release.",
    body: [
      {
        kind: "p",
        html: "The deployment script updates itself as part of each deployment, but continued running the previous version of its own later steps — so a correction made to it did not take effect until the following deployment. It now restarts itself after updating, ensuring each deployment runs the code it just retrieved. This concerns only the deployment process; the application and its data are unaffected. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.41.1",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: an internal deployment script — not a security release.",
    body: [
      {
        kind: "p",
        html: "The automatic checks introduced in the previous release ran a moment too early and reported the service as unavailable when it was in fact starting normally. They now wait for the service to respond before checking. This affected only the report printed during deployment; the service itself was healthy throughout, which was confirmed independently at the time. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.41.0",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: navigation and an accessibility fix — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The header now carries a "Status" link and no longer carries an "Analyze" link — clicking the site title clears your results and starts a new file, which it already did. Because that title is now the only way to start over, it was also fixed to work with a keyboard: previously it responded only to a mouse click, which made it unusable for anyone navigating by keyboard or screen reader. On a tool that audits other people\'s documents for exactly this kind of problem, that was worth correcting promptly.',
      },
      {
        kind: "p",
        html: "This release also adds automatic checks that run after each deployment, confirming the service answers correctly and that its search-engine instructions file is being served. That file is currently <em>not</em> being served in production due to a web-server configuration issue unrelated to this application's code; the pages that most need to stay out of search results carry a separate instruction in their response headers, which is working. The configuration fix is queued. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.40.3",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: uptime-monitoring reliability — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The two addresses an external monitoring service uses to confirm this site is running did not respond to one of the two standard ways of asking. A monitor set up that way would have reported the service as down while it was working normally — a false alarm that, if repeated, teaches people to ignore real ones. Both addresses now answer either form of request, and they report the true result rather than a canned "everything is fine". These addresses return only whether the service is up; they are the same ones described in the entries below. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.40.2",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: where one link appears — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The "Scoring" link, which opens an explanation of how documents are graded, moved from the top of the page to the footer alongside the other reference links. The explanation itself is unchanged. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.40.1",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: one remaining third-party update — <strong>a security release</strong>.",
    body: [
      {
        kind: "p",
        html: "Applies the last outstanding fix left over from the previous release, in a tool used only while developing the application — never on the live server. One advisory remains open and cannot be acted on yet: it concerns a form component in the interface library this site uses, and its authors have not published a fix. It does not affect this application, which does not use the component in question. It will be applied as soon as a fix exists. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.40.0",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: third-party software updates — <strong>a security release</strong>.",
    body: [
      {
        kind: "p",
        html: "Like all modern software, this application is built on top of open-source components maintained by others. When a flaw is found in one of those components, a security advisory is published and the component's authors release a fix. This release applies every outstanding fix — around 25 advisories in total, several rated high severity.",
      },
      {
        kind: "p",
        html: "Every one of these was in a supporting component used to build and package the application rather than in the code that reads your documents, and we have no indication any was ever exploited here. They are applied because keeping dependencies current is basic maintenance, not because a problem was observed.",
      },
      {
        kind: "p",
        html: "One component that <em>is</em> used to read your documents was updated: the XML reader behind Word, PowerPoint and Excel checks. Because a subtle change there could shift scores without producing any visible error, four sample documents were audited on both the old and new versions and the results compared — they were identical. The status page also gained a Chicago-local timestamp alongside the existing UTC one. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.39.3",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: how often one number on the status page refreshes — not a security release.",
    body: [
      {
        kind: "p",
        html: "The counts on the public status page are now recalculated every few seconds rather than once a minute, so a document that has just been audited appears in the totals almost immediately. This changes only how current those totals are. It does not change what is counted, and the page still publishes nothing beyond totals — no file names, no email addresses, and nothing identifying anyone who has used the service. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.39.2",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: navigation links only — not a security release.",
    body: [
      {
        kind: "p",
        html: 'Adds a "What\'s New" link to the site header and footer, pointing at the archive of past announcements introduced in the previous release. That archive was previously reachable only from the notice banner on the home page, which can be dismissed permanently — so the list of past updates vanished exactly when someone would want it. These are ordinary navigation links to a page showing notices already published on the home page. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.39.1",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: a broken link and a new archive page — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The link to the new status page, added in the previous release, produced a "page not found" error when clicked from the home-page banner, though the page itself worked normally when its address was typed directly. That is fixed. This release also adds a page listing every past announcement, since the banner shows only the most recent one and can be dismissed. That archive displays the same notices already shown on the home page and reads nothing from your documents. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.39.0",
    meta: "Reviewed <strong>2026-08-03</strong> · scope: a new public status page — reviewed specifically for what it discloses.",
    body: [
      {
        kind: "p",
        html: "This release adds a status page at <code>/status</code> that anyone can visit without logging in. Because it is public, the central question for this review was what it reveals. As first shipped it published only <strong>totals and yes/no answers</strong>: whether the service is running, whether each checking engine is working, how long the server has been up, and how many documents have been audited in the last day, the last month, and in total — split by file type. Later releases added further anonymous totals: letter-grade counts (v1.44.0) and refused-upload counts (v1.46.0) — see those entries. Then as now, the page publishes no file name, email address, IP address, browser identifier, or document fingerprint, and nothing that identifies who used the service or what they checked.",
      },
      {
        kind: "p",
        html: "That guarantee is enforced by an automated test rather than by review alone. The test loads the database with a deliberately distinctive file name, email address and IP address, builds the real status page, and fails the build if any of them — or any server file path, or any email address at all — appears anywhere in the output. The file-type breakdown is counted inside the database itself, so file names are never handed to the code that builds the page. A related check pins the list of published fields, so a future change cannot add a new one without a deliberate decision.",
      },
      {
        kind: "p",
        html: 'Two figures were considered and deliberately left out. <strong>Report-sharing counts</strong> were rejected because sharing cannot actually be observed: the system records that a report was created, never whether its link was sent to anyone, so any number published under the word "shared" would claim more than the software can know. <strong>Web-page audit counts</strong> were left out because the distinction between a document and a web page raises more questions than it answers for a general reader. Two further points of note: the page is excluded from search engines by two independent mechanisms, and when a checking engine fails, the page reports a fixed short label rather than the underlying error message, because those messages routinely contain server file paths. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.38.2",
    meta: "Reviewed <strong>2026-07-26</strong> · scope: completes the v1.38.1 report-ordering fix for a second technical panel — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The previous release moved one technical panel below the list of issues that must be fixed, but there are two, and the other one was missed: a "PDF/UA-1 signals" card that appeared at the very top of the report, immediately under the score and above the critical issues. Both now sit below the issues. The distinction matters because these signals are easy to mistake for a passing grade: they report structural facts about the file — whether it carries accessibility tags, whether its fonts are embedded — and cannot judge whether an image description is meaningful or whether the document reads in a sensible order, which is what the accessibility grade measures. A document can therefore satisfy every one of these structural markers and still be unusable for someone with a disability. When critical issues remain, the card now says that plainly instead of leaving the reader to infer it. This is a presentation change only — no scores, grades, or verdicts changed, and no new information is read from your documents. <strong>No change to what data is collected or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.38.1",
    meta: "Reviewed <strong>2026-07-26</strong> · scope: the order in which report sections are presented — not a security release.",
    body: [
      {
        kind: "p",
        html: 'A report can carry two different verdicts that mean different things, and they were shown in a misleading order. The technical PDF/UA-1 check (which examines whether a PDF\'s tagging is formally well-formed) was displayed above the list of accessibility issues that actually have to be fixed before publishing — and that technical check can report "Pass" on a document that still has critical problems, because it answers a narrower question than the accessibility grade does. Someone reading their report could see a green result first and reasonably conclude they were finished. The critical issues and their fix steps now appear directly beneath the score, above the technical panel; and when the technical check passes while critical issues remain, it now says so in plain language rather than showing a bare green tick. This is a presentation change only — no scores, grades, or verdicts changed, and no new information is read from your documents. <strong>No change to what data is collected or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.38.0",
    meta: "Audited <strong>2026-07-26</strong> · scope: a fresh-eyes review of the audit algorithms themselves, plus the security posture of the PDF/UA checker added in v1.37.0 — <strong>this one is a security release</strong>.",
    body: [
      {
        kind: "p",
        html: 'This review looked at the audit engine with fresh eyes and found three ways a document could be judged wrongly — all of them in the direction of being too generous, which is the more damaging direction for a compliance tool. The most serious: a PDF could carry an <em>empty</em> set of accessibility tags — the shelf was there, but nothing was on it — and the tool would report it as a properly tagged document with no detected WCAG failures. The identical file with the empty shelf removed was correctly failed. In other words, a document could be made to "pass" by adding tagging that did nothing. Empty tagging is now treated exactly like no tagging, because that is what it means for someone using a screen reader.',
      },
      {
        kind: "p",
        html: 'The second: images that were never tagged at all used to be skipped rather than counted against a document, even though they are <em>worse</em> for a screen-reader user than a tagged image with a missing description — an untagged image is invisible to the reader entirely. A document with ten such images could score 100 while a document with a single missing description scored 98 and was marked as failing. Untagged images now count. The third was narrower: a particular way of storing the tag structure made a real, complete set of tags look empty to part of the tool, which then reported a false "flat structure" problem.',
      },
      {
        kind: "p",
        html: "On the security side, three findings were fixed. A specially crafted PDF — only a few hundred bytes — could send the analyzer into a loop that consumed the server's attention entirely, making the site unresponsive for everyone until it was restarted; the file-size limit was no protection, because the file did not need to be large. The PDF/UA checker introduced in v1.37.0 was also being given a copy of the server's own passwords and keys, which it has no need for and which every other external tool the site uses had already been shielded from; and it could be started an unlimited number of times at once, so a burst of uploads could exhaust the server's memory. It is now limited to two at a time. Finally, when that checker failed it was reporting the server's own internal file paths back to the browser; it now reports a plain message and keeps the detail in the server log.",
      },
      {
        kind: "p",
        html: "<strong>What this means for you:</strong> re-auditing a document may now give a different score than it did before this release — in every case that changed, because the tool now catches a real barrier it used to miss. Reports you saved earlier keep the score they were given at the time, so an old saved report and a fresh audit of the same file can disagree; the fresh one is correct. Of the 23 reference documents used to check the engine, 19 were completely unaffected. <strong>No change to what data is collected or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.37.5",
    meta: "Reviewed <strong>2026-07-23</strong> · entry recorded 2026-08-08 · scope: attribution and reachability of one label on the PDF conformance panel — no change to scoring.",
    body: [
      {
        kind: "p",
        html: "<strong>A borrowed phrase on the conformance panel now credits its author, and can be read by everyone.</strong> The reference had been placed in a hover tooltip, which requires holding a mouse still for about a second, never appears on a touchscreen, and is not announced to screen readers — so for most people it simply did not exist, and a borrowed phrase read as an uncredited one. It is now a proper button that reveals a footnote on the page crediting Douglas Adams and <em>The Hitchhiker's Guide to the Galaxy</em> (1979). <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.37.4",
    meta: "Reviewed <strong>2026-07-23</strong> · entry recorded 2026-08-08 · scope: the wording of the PDF conformance verdict — no change to scoring.",
    body: [
      {
        kind: "p",
        html: '<strong>The PDF conformance panel no longer leads with the word "Fail."</strong> A document that does not meet the formal PDF/UA-1 file standard now reads <em>"Additional checks could be addressed"</em>. This is not softening a real result: the accessibility grade is the measure that reflects what a person using the document actually experiences, and a formal file-format gap is a punch list rather than an alarm. The specific rules that did not pass remain one click away, unchanged. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.37.3",
    meta: "Reviewed <strong>2026-07-23</strong> · entry recorded 2026-08-08 · scope: explaining how a strong accessibility grade can sit beside a formal conformance failure — no change to scoring.",
    body: [
      {
        kind: "p",
        html: '<strong>The conformance panel now explains why a good grade and a formal "fail" can appear on the same report.</strong> They answer different questions: the grade measures human impact and is graded, while PDF/UA-1 is a binary check of formal file conformance — which is why Adobe Acrobat, PAC and veraPDF can each disagree with the grade and with one another. The panel now says so, in place, rather than leaving a reader to reconcile two apparently contradictory verdicts on their own.',
      },
      {
        kind: "p",
        html: "<strong>One piece of repair advice was also withdrawn as actively harmful.</strong> A hint about embedded fonts had suggested re-creating the PDF through a print-to-PDF route, which flattens a tagged document and destroys the accessibility structure inside it — trading a cosmetic conformance point for a real accessibility loss. It now points to repairs that preserve the structure, and warns against the other route explicitly. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.37.2",
    meta: "Reviewed <strong>2026-07-23</strong> · entry recorded 2026-08-08 · scope: a count on the PDF conformance panel that overstated the work — no change to scoring.",
    body: [
      {
        kind: "p",
        html: '<strong>The conformance panel no longer headlines a number that reads as thousands of separate problems.</strong> The underlying validator reports one failure for every <em>occurrence</em>, so a document could be described as having "6,941 rule failures" when it really had a handful of distinct issues repeated across many objects. The panel now leads with the number of distinct issues to fix, keeps the occurrence total as quiet context, and explains the difference in one line. Where a small number of issues genuinely accounts for most of the occurrences, it says so — and where the spread is flat, it does not pretend otherwise. A related fault was fixed at the same time: the stored list of failures was being shortened before it was sorted, so the most frequent issues could be the ones omitted. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.37.1",
    meta: "Reviewed <strong>2026-07-22</strong> · entry recorded 2026-08-08 · scope: making the PDF conformance verdict actionable — no change to scoring.",
    body: [
      {
        kind: "p",
        html: "<strong>Each failed conformance checkpoint now carries a short repair instruction</strong> rather than only a diagnosis, so the panel tells a document author what to do about it. A summary line was also added covering the six structural essentials of PDF/UA-1 — tagging, marked content, embedded fonts, language, title and the format identifier — which are determined from the document itself and are therefore shown on every PDF report regardless of which optional checking programs are available. It is presented as separate from the accessibility grade, because it is a structural checklist rather than a measure of human impact. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.37.0",
    meta: "Reviewed <strong>2026-07-22</strong> · scope: a new PDF/UA-1 conformance verdict shown on audit results — not a security release.",
    body: [
      {
        kind: "p",
        html: 'Audit results now show a PDF/UA-1 (ISO 14289-1) machine-check verdict from veraPDF — the open-source validator — alongside the accessibility grade. It was reviewed before shipping: veraPDF reads a short-lived temporary copy of your PDF (its own copy, created and deleted within the same request, exactly like the existing qpdf copy — nothing new is retained), it cannot stall the page (a 30-second cap; if it can\'t finish it simply reports "could not validate"), and the verdict is shown for information only — it does not change your accessibility grade. No user data is stored beyond what a saved report already keeps. <strong>No change to what data is collected or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.36.3",
    meta: "Reviewed <strong>2026-07-22</strong> · scope: extends the v1.36.2 PDF image fix to lists and tables, from the same reported document — not a security release.",
    body: [
      {
        kind: "p",
        html: 'The same "phantom tag" problem fixed for images in v1.36.2 also affected lists and tables: a design tool had left behind dozens of empty list and table tags that are not part of the document a screen reader reads, and the audit was reporting them as broken ("incomplete") structure and lowering the score. The tool now ignores these disconnected tags for lists and tables as well, so the reported document is scored on its real content only. This changes only how existing information in the file is interpreted — no new information is read from your documents. <strong>No change to what data is collected or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.36.2",
    meta: "Reviewed <strong>2026-07-22</strong> · scope: a single accuracy fix to PDF image detection, prompted by a document a user reported — not a security release.",
    body: [
      {
        kind: "p",
        html: 'Some PDFs — often those exported from design tools like Adobe InDesign — carry leftover "phantom" image tags that are not part of the document a screen reader actually reads. The audit was counting those phantom tags as real images and reporting them as missing a description, which unfairly lowered the score of otherwise well-built documents. The tool now ignores image tags that are not connected to the live document structure, and correctly recognizes when every image on a page is deliberately marked as decorative and therefore needs no description. This changes only how existing information in the file is interpreted — no new information is read from your documents. <strong>No change to what data is collected or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.36.1",
    meta: "Reviewed <strong>2026-07-19</strong> · entry recorded 2026-08-08 · scope: four accuracy corrections found by checking a real accessible form.",
    body: [
      {
        kind: "p",
        html: "<strong>Four scoring inaccuracies were corrected, all found by auditing a genuinely accessible form that this tool was marking down unfairly.</strong> A category of form built with Adobe's designer tools was being refused a verdict altogether, even though it ships a complete conventional version that is exactly what a reader sees; those are now checked normally. A related fault meant the document's declared language and title settings were being read as internal reference codes rather than as their values, producing a false penalty. A structural measure about reading order was scoring routine, correct forms as though they had a critical fault, and has been reduced to a moderate one — the measure genuinely cannot tell which of two orderings is the correct one. And tables that associate their headings using one of the two methods the standard permits were losing points for not using the other; both are now accepted, as the formal conformance check and independent tools already did.",
      },
      {
        kind: "p",
        html: "The reference set of documents was re-run in full: all 22 previously checked documents produced identical results, and the form that prompted the work went from a withheld verdict to a clean one. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.36.0",
    meta: "Audited <strong>2026-07-19</strong> · scope: a dedicated accuracy review of the audit algorithms themselves — how the tool judges PDF, Word, PowerPoint, and Excel files — followed by fixes for every issue it confirmed.",
    body: [
      {
        kind: "p",
        html: 'v1.36.0 makes the audit\'s judgments more trustworthy in both directions. The review found places where the tool accused documents of accessibility failures they did not have — for example, white text on dark table headers (a correct, accessible design) was being reported as an extreme color-contrast violation because the tool didn\'t look up the header\'s background color, and slide decks that record their language on every line of text were told they had "no language declared". Those false alarms are fixed: the tool now only asserts a confirmed WCAG failure when it actually resolved the evidence from the file, and says "not assessed — review manually" when it could not.',
      },
      {
        kind: "p",
        html: "The review also closed the reverse problem — a serious barrier that used to pass silently: a PDF whose (older-style) security settings forbid screen readers from reading it at all could previously receive a perfect score. Such files are now failed with a clear explanation and fix. The tool additionally reads more of each document than before (Word headers, footers and footnotes, legacy link and image formats, Excel chart sheets), so fewer barriers can hide in unread corners. <strong>No change to what data is collected or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.35.0",
    meta: "Audited <strong>2026-07-19</strong> · scope: a new automated status-check address used for uptime monitoring — not a security release.",
    body: [
      {
        kind: "p",
        html: 'v1.35.0 adds a single public status-check address that reports whether both halves of the service — the website itself and the analysis engine behind it — are running, so an external monitoring service can alert the team the moment either goes down. The check was reviewed before shipping: it reveals only "running or not" for each half and how long the analysis engine has been up — no user data, no file names, and nothing about any audit anyone has run. It was also designed so that deliberately overloading the status check cannot trick the monitoring service into reporting a false outage. <strong>No change to what data is collected or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.34.0",
    meta: "Audited <strong>2026-07-12</strong> · scope: five preventive hardening measures covering file uploads, sign-out, and auto-remediation status pages, alongside an internal code reorganization and a new automated test/quality pipeline.",
    body: [
      {
        kind: "p",
        html: "This release adds five defensive improvements identified during a routine internal review of the whole application. <strong>None of them close a hole that was ever actually used against the tool — think of it as adding a second lock to a door that already had one, not replacing a broken lock.</strong> The same review also reorganized how the audit engine's code is packaged internally (no change to what it checks, how it scores, or what data it collects) and added an automated pipeline that runs the full test suite, a code-style check, and a type-correctness check on every change pushed to the repository — so future changes are checked automatically going forward, not only when someone remembers to run the tests by hand.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Hardened",
            html: "<strong> Stricter limits on compressed Word, PowerPoint, and Excel files</strong> — These files are compressed bundles of smaller pieces. The tool now checks, before it opens any of those pieces, how many there are and how large they would add up to be once uncompressed, and refuses a bundle that crosses a safe ceiling. This closes a gap the per-piece checks already in place (added when Word, PowerPoint, and Excel auditing first shipped) didn't cover on their own: a bundle made of an extreme number of small pieces, or one whose pieces add up to an extreme total.",
          },
          {
            badge: "Hardened",
            html: "<strong> Refusal of a risky, never-legitimately-used document feature</strong> — Word, PowerPoint, and Excel files are built internally from a markup language that has a handful of advanced features no ordinary document ever needs, but that a booby-trapped file could misuse to make the reading process balloon in memory or reach outside the file. The tool now recognizes this specific feature on sight and treats that piece of the file as empty rather than processing it. Genuine Word, PowerPoint, and Excel exports never use it, so no ordinary file is affected.",
          },
          {
            badge: "Hardened",
            html: "<strong> Signing out now fully ends your session on the server, not just in your browser</strong> — Previously, clicking sign-out cleared your browser's copy of your sign-in credential, but if a copy of that credential had ever been captured some other way, it would technically have remained usable until it expired on its own. The server now keeps a short record of every sign-out and immediately rejects that exact credential if it is ever presented again, so sign-out is final the moment you click it. (Sessions that began before this change shipped aren't covered by this new check, but they still expire on their own normal schedule, same as always.)",
          },
          {
            badge: "Hardened",
            html: "<strong> Auto-remediation status pages now require your job's private link</strong> — When you start an auto-remediation job without signing in, checking that job's progress or its completion receipt now requires the same private, single-use address you were given when the job started. Anyone without it is told the job doesn't exist, rather than being able to check on it by guessing or reusing an identifier.",
          },
          {
            badge: "Hardened",
            html: "<strong> Safer, more reliable database upgrades</strong> — Every update to the tool that changes the internal database's structure is now numbered and recorded, so the server always knows exactly which structural updates a given installation has already received and applies only the ones it's missing, in order, automatically — including on the existing production database. This replaces a less formal check-before-change approach and removes a way a future update could have been skipped or mistakenly reapplied.",
          },
        ],
      },
      {
        kind: "p",
        html: "<strong>No change to what data is collected or how long it is kept.</strong> Files are still processed in memory and discarded in seconds, exactly as before. The full technical write-up is in the project's README security section.",
      },
    ],
  },
  {
    version: "v1.33.0",
    meta: "Audited <strong>2026-07-03</strong> · scope: the new PowerPoint (.pptx) and Excel (.xlsx) audit features — a fresh, independent three-team red/blue review of everything a malicious Office file could try to do to the server.",
    body: [
      {
        kind: "p",
        html: "v1.33.0 extends the tool to audit PowerPoint and Excel files, not just PDF and Word. Because these are also user-supplied files the server has to open and parse, this release got the same treatment as the earlier Word rollout: three independent reviews — covering server overload, hidden malicious content, and ways the scoring or access rules could be tricked — deliberately tried to break it with poisoned, oversized, and malformed files. <strong>Everything the reviews found was fixed and covered by a new automated test before this release shipped.</strong>",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong> Tighter limits on how much work a booby-trapped slide deck or spreadsheet can force</strong> — A PowerPoint or Excel file can bury thousands of objects several layers deep, or pair a small file with a few oversized embedded pictures, to make the server do far more work than the file's size suggests. The tool now counts that work — shapes, text, and cells at every nesting depth, and the running byte size of embedded pictures — and stops as soon as a safe limit is crossed, instead of after the damage is already done.",
          },
          {
            badge: "Hardened",
            html: "<strong> PowerPoint and Excel files are now analyzed in a separate, cancellable process</strong> — Previously, a pathological file could tie up the same in-process worker used for everything else; if analysis ran past its time limit, the work kept running in the background instead of truly stopping. Word, PowerPoint, and Excel files are now analyzed in their own short-lived process that the server can immediately and completely cancel the moment the time limit is reached.",
          },
          {
            badge: "Fixed",
            html: "<strong> Uploaded-file processing can no longer see the server's own passwords and keys</strong> — Every helper program the server hands an uploaded file to (for PowerPoint/Excel/Word analysis, for PDF repair, and for auto-remediation) now runs with the server's login secrets, API keys, and mail credentials stripped from its environment — so even a fully compromised helper process has nothing worth stealing.",
          },
        ],
      },
      {
        kind: "p",
        html: "<strong>No change to what data is collected or how long it is kept.</strong> PowerPoint and Excel files are processed in memory and discarded in seconds, exactly like PDF and Word; nothing new is stored or transmitted. The full technical write-up is in the project's README security section.",
      },
    ],
  },
  {
    version: "v1.32.1",
    meta: "Reviewed <strong>2026-07-02</strong> · entry recorded 2026-08-08 · scope: the automatic repair page interfering with its own progress reporting.",
    body: [
      {
        kind: "p",
        html: '<strong>The automatic repair page no longer blocks itself on longer jobs.</strong> While a repair was running, the page asked the service for progress four times a second. On any job longer than about twenty-five seconds that was enough to exhaust the ordinary limit on how often one visitor may contact the service, so the page reported "too many requests" even though the repair itself was completing normally on the server. Progress checks are now counted against their own separate, much higher allowance — that particular request is a single quick lookup — and the page asks once a second, backs off if anything goes wrong, and clears its own error message as soon as it recovers. The general limit protecting the rest of the service is unchanged, and was confirmed by live test to still apply exactly as before. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.32.0",
    meta: "Audited <strong>2026-07-02</strong> · scope: a follow-up red/blue team review of a round of internal code-quality changes, plus a hardening of the website's defenses against malicious scripts.",
    body: [
      {
        kind: "p",
        html: "This release reorganized how the tool is built internally (no change to what it checks or how it scores). Because that touched the pages that display a saved, shareable report, an independent review went back over them. It found — and this release <strong>fixes</strong> — a way that someone could craft a booby-trapped shareable report link so that a \"helpful link\" on it ran a hidden script in the viewer's browser. That has been closed at three levels: the link address is now checked when the report is saved and again when it is shown, and — the bigger, permanent safety net — the website now tells the browser to <strong>refuse any script that wasn't part of the original page</strong>, so this whole category of attack is blocked even if a new bug were introduced later.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: '<strong> Malicious "helpful links" on shared reports</strong> — A shareable report link could be hand-crafted so that a link on it, once clicked, ran a hidden script instead of opening a web page. Link addresses on saved reports are now verified to be ordinary web (http/https) addresses both when the report is saved and when it is displayed, so a disguised script address is dropped.',
          },
          {
            badge: "Fixed",
            html: "<strong> Deliberately broken report links no longer knock out the page</strong> — A hand-crafted, malformed report link could make the shared-report page fail to load. The page now handles missing or malformed pieces gracefully instead of erroring.",
          },
          {
            badge: "Hardened",
            html: "<strong> The browser now blocks any un-approved script</strong> — The website's Content-Security-Policy was tightened so the browser will only run the scripts that are genuinely part of each page (each one carries a fresh, one-time stamp). Any injected or inline script — the main tool of this kind of attack — is refused outright, regardless of any future bug.",
          },
        ],
      },
      {
        kind: "p",
        html: "<strong>No change to what data is collected or how long it is kept.</strong> These are display-and-safety changes only; uploaded files are still processed in memory and discarded in seconds. The full technical write-up is in the project's README security section.",
      },
    ],
  },
  {
    version: "v1.31.1",
    meta: "Reviewed <strong>2026-07-01</strong> · entry recorded 2026-08-08 · scope: controls left behind in a downloaded report that could not do anything.",
    body: [
      {
        kind: "p",
        html: '<strong>A downloaded report no longer shows buttons that do nothing.</strong> The download is a fixed snapshot with every section already opened, so the controls it had captured — show/hide switches, an expand chevron, a "click a row" hint — were visible but inert. They are now removed from the download while everything they would have revealed stays fully visible. The live page keeps them. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.31.0",
    meta: "Reviewed <strong>2026-07-01</strong> · entry recorded 2026-08-08 · scope: making the downloadable report identical to the one on screen.",
    body: [
      {
        kind: "p",
        html: "<strong>The downloadable report is now exactly what you saw on screen.</strong> It had been separately assembled, and had drifted: different wording, and missing the method notes, the disclaimer, and the per-category detail. It is now taken directly from the report in front of you, with every collapsed section opened first and the page's styling included so the file stands alone. This matters because these downloads are what gets sent back to a document's author when a file fails — a download that disagrees with the page it came from is worse than no download. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.30.3",
    meta: "Reviewed <strong>2026-07-01</strong> · entry recorded 2026-08-08 · scope: the same correction applied to the two remaining download formats.",
    body: [
      {
        kind: "p",
        html: '<strong>The plain-text and Markdown downloads now separate scored checks from those that did not apply</strong>, exactly as the web page, the shared report and the HTML download already did — with the reason given, and the distinction between "not applicable" and "not assessed" preserved. All four ways of reading a result now present it identically. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>',
      },
    ],
  },
  {
    version: "v1.30.2",
    meta: "Reviewed <strong>2026-07-01</strong> · entry recorded 2026-08-08 · scope: a downloadable report that disagreed with the page it came from.",
    body: [
      {
        kind: "p",
        html: "<strong>The downloadable report listed checks that did not apply as though they were results.</strong> The web page and the shared report separated the checks that were scored from those that did not apply — showing the reason for each — while the download put everything in one table and showed detailed findings for all of it. On a Word document, which commonly has several inapplicable checks, a result showing five scored checks on screen could show ten rows in the download. The download now mirrors the page. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.30.1",
    meta: "Reviewed <strong>2026-07-01</strong> · entry recorded 2026-08-08 · scope: documentation catching up with Word support — no code paths changed.",
    body: [
      {
        kind: "p",
        html: "<strong>The explanatory pages and diagrams now describe Word as well as PDF.</strong> Word checking had shipped in the previous release while the technical explanation, the description on the home page and the scoring guide still described a PDF-only tool — including how the two formats are examined by different means, and which checks apply to Word and which do not. The processing diagram was redrawn to show both paths. No checking behaviour changed. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.30.0",
    meta: "Audited <strong>2026-07-01</strong> · scope: the new Microsoft Word (.docx) audit feature — a fresh, independent red/blue team review of everything a malicious Word file could try to do to the server.",
    body: [
      {
        kind: "p",
        html: "This release adds the ability to audit Word (.docx) files, not just PDFs. Because a Word file is really a compressed bundle the server has to open and read, three independent reviews deliberately tried to break it — by feeding it poisoned, oversized, or malformed files. The good news up front: <strong>the most serious risk (tricking the tool into showing malicious content to another person) was already fully blocked</strong>, because the tool escapes every piece of text taken from an uploaded document before it is ever displayed. Everything the review found was a way to overload the server, and <strong>all of it was fixed before this release</strong>.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: '<strong> Protection against "zip-bomb" Word files</strong> — A tiny Word file can be crafted to expand into gigabytes when opened, to exhaust the server\'s memory. The tool now measures each part as it opens it and stops immediately if it grows past a safe limit, so a booby-trapped file is rejected instead of crashing the service.',
          },
          {
            badge: "Fixed",
            html: '<strong> Word files now share the same workload limits as PDFs</strong> — Word audits run through the same "two at a time" queue and the same hard time limit that PDF audits already used, so no single upload (or flood of uploads) can starve the server of resources.',
          },
          {
            badge: "Fixed",
            html: "<strong> Stricter handling of downloaded reports and error messages</strong> — The downloadable HTML report now escapes every value it shows (including scores and grades), and the audit-by-web-address feature no longer includes raw internal error text in its response.",
          },
        ],
      },
      {
        kind: "p",
        html: "<strong>No change to what data is collected or how long it is kept.</strong> Word files are processed in memory and discarded in seconds, exactly like PDFs; nothing new is stored or transmitted. The full technical write-up is in the project's README security section.",
      },
    ],
  },
  {
    version: "v1.29.0",
    meta: "<strong>2026-06-27</strong> · scope: how often the tool will accept automated audit requests, and an optional access key for a trusted partner system. Reviewed for security; no change to what data is collected or how long it is kept.",
    body: [
      {
        kind: "p",
        html: "v1.29.0 tightens the limit on how many audits an anonymous visitor can request per hour — back down from a temporary increase used during a large internal audit campaign — so the public tool can't be hammered with thousands of automated requests an hour. A trusted ICJIA system can present a secret access key to get a higher limit and to check ICJIA pages that live on non-Illinois web addresses.",
      },
      {
        kind: "p",
        html: "<strong>No data is collected, stored, transmitted, or retained any differently</strong>; no retention window changed. The access key only raises rate limits and widens which web addresses can be checked — it never lets anyone reach internal or private systems (those stay blocked for everyone), and it is held only as a server environment secret, never in the database or in any report.",
      },
    ],
  },
  {
    version: "v1.28.1",
    meta: "<strong>2026-06-10</strong> · scope: a small fix to make a loading spinner icon appear. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: "v1.28.1 restores a loading-spinner icon that was failing to load on the auto-remediation screen. <strong>No data is collected, stored, transmitted, or retained any differently</strong>; no retention window, endpoint, or permission changed.",
      },
    ],
  },
  {
    version: "v1.28.0",
    meta: "<strong>2026-06-10</strong> · scope: front-end performance and a change to one export format. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: "v1.28.0 replaces the Microsoft Word download with a plain-text download and makes the explanatory diagrams load faster, by removing two large code libraries from the website. <strong>No data is collected, stored, transmitted, or retained any differently</strong>; no retention window, endpoint, or permission changed. Your audited files are still held in memory only and discarded in seconds.",
      },
    ],
  },
  {
    version: "v1.27.0",
    meta: "Audited <strong>2026-06-10</strong> · scope: a full, independent red-team security review of the entire application — the website, the server, the audit pipeline, and the optional auto-remediation pipeline.",
    body: [
      {
        kind: "p",
        html: "A comprehensive adversarial security audit was performed across the whole application. It found <strong>no critical issue and no way for one user to reach another user's data</strong>: the high-impact vulnerability classes (database injection, command injection, file-path escape, cross-site scripting, and login bypass) were each tested and verified clean. The items found were hardening against denial-of-service and against future misconfiguration, and <strong>all of them were fixed in this release</strong>.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Fixed",
            html: "<strong> Stronger protection against server-side request abuse</strong> — The feature that checks a web page's accessibility now strictly confirms, on every request the page makes, that it is only reaching approved public addresses — never an internal or cloud-metadata address. Verified to still load legitimate state-government pages normally.",
          },
          {
            badge: "Fixed",
            html: "<strong> Hard time limits on document processing</strong> — The audit and remediation steps now have enforced time limits and will cleanly stop a document that is deliberately crafted to run forever, so one upload can't degrade the service for everyone.",
          },
          {
            badge: "API",
            html: "<strong> Additional safe-by-default protections</strong> — Stricter browser security headers on the website, a fail-safe refusal to start if the login secret is ever misconfigured, removal of the sharer's email from public share links, and several smaller defensive fixes. No code path that stores, transmits, or retains your data changed; no retention window, endpoint, or permission changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.26.1",
    meta: "Audited <strong>2026-06-10</strong> · scope: follow-up fixes to v1.26.0 — the auto-remediation intake, one title-quality check, and a missing interface icon. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: "v1.26.1 lets auto-remediation accept documents with minor, repairable file defects (previously these failed immediately, even though they are exactly the files remediation is for), flags machine-generated download filenames used as document titles so they are not mistaken for real titles, and restores the loading spinner icon. No security-relevant behavior changed.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong> Remediation accepts repairable files</strong> — A document with a small file defect is repaired during intake instead of being rejected, matching how the audit itself reads such files since v1.26.0.",
          },
          {
            badge: "Note",
            html: '<strong> Filename titles are called out</strong> — A title like "Report-210525T15080148" (a download filename) now earns partial credit with a note to write a real title; short legitimate titles like "COVID-19" are unaffected. Some documents\' Title &amp; Language score may move slightly.',
          },
          {
            badge: "API",
            html: "<strong> No new data and no new attack surface</strong> — The remediation change reads a status code and a file the tool already wrote inside the job's own working folder; the icon fix bundles an image set at build time. No endpoint, retention window, or permission changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.26.0",
    meta: "Audited <strong>2026-06-10</strong> · scope: accuracy fixes across the PDF analysis engine — how the document file is read, how tables, forms, lists, and titles are judged, and when the report may claim a confirmed WCAG failure. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: 'v1.26.0 corrects cases where the audit reported things that were not true about a document. The most important: a PDF with a minor, repairable file defect (common in older or re-saved documents) was scored as if it had no accessibility tagging at all — the identical document could score 100 or 42 depending on that one defect. The release also stops several false alarms, closes a detection gap, and re-verifies every "How to fix" instruction against Adobe\'s current documentation. An independent code review was completed before release.',
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong> Slightly damaged files are now read correctly</strong> — A document with a small, automatically repairable file defect is no longer falsely reported as untagged. Some previously low scores on tagged documents will rise to reflect their real structure.",
          },
          {
            badge: "Note",
            html: '<strong> False alarms removed</strong> — A multiple-choice (radio button) question no longer counts as several unlabeled form fields; tables with merged cells are no longer flagged as irregular; one-word document titles ("Budget2024") are no longer treated as missing; lists without a separate bullet label are no longer failed; and a table nested inside another is no longer counted twice.',
          },
          {
            badge: "Note",
            html: '<strong> "Confirmed failure" now means measured, not guessed</strong> — The conformance verdict only claims a reading-order failure when the tool actually measured the tag order against the visual order, and only claims a missing title when the document truly has none.',
          },
          {
            badge: "API",
            html: "<strong> No new data and no new attack surface</strong> — Every fix reads output the analysis tools already produced for the same document. No code path that stores, transmits, or retains data changed; no endpoint, retention window, or permission changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.25.0",
    meta: "Audited <strong>2026-06-05</strong> · scope: PDF/UA + artifact + font detection fixes, link and reading-order scoring calibration, and a new PDF/UA-1 conformance-signals panel. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: "v1.25.0 corrects how the audit reads three signals it had been reporting incorrectly (the PDF/UA identifier, artifact tagging, and embedded Type3 fonts), softens two score rules to match WCAG and PAC (a visible web address used as link text is no longer treated as a failure; an essentially-correct reading order is no longer docked for a tiny measurement difference), and adds a panel summarizing the document's PDF/UA-1 signals. No security-relevant behavior changed.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: '<strong> More accurate findings</strong> — The report no longer claims a PDF/UA-tagged file "has no PDF/UA identifier" or "no artifact tags," and it no longer flags embedded Type3 fonts as missing. These were wording/display errors; document scores were not affected by them.',
          },
          {
            badge: "Note",
            html: "<strong> Two score rules relaxed</strong> — A link whose visible text is a full web address now counts as acceptable (it tells the reader where it goes), and a document whose reading order is essentially correct is no longer docked for a 1–2% measurement difference. Some documents score slightly higher.",
          },
          {
            badge: "API",
            html: "<strong> No new data and no new attack surface</strong> — The fixes read data the analyzers already produced; the new PDF/UA-1 panel displays values already computed during the audit. No code path, endpoint, retention window, or data-handling behavior changed.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.24.2",
    meta: "Reviewed <strong>2026-06-05</strong> · entry recorded 2026-08-08 · scope: a table scoring rule that penalised documents for something the standard does not require.",
    body: [
      {
        kind: "p",
        html: "<strong>A table without a caption is no longer marked down.</strong> A caption is good practice, but no accessibility success criterion requires one — and a fully conformant simple table without one was being capped at 95. Those points are now awarded unconditionally and a missing caption is raised as an optional suggestion. Combined with the header correction in the previous release, a simple table built correctly now scores 100. Scores can move slightly upward on documents containing uncaptioned tables. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.24.1",
    meta: "Reviewed <strong>2026-06-05</strong> · entry recorded 2026-08-08 · scope: three reporting and scoring inaccuracies reported by a user.",
    body: [
      {
        kind: "p",
        html: '<strong>Three inaccuracies in what reports said about tables and headings were corrected, all reported by someone using the tool.</strong> A table nested inside another table\'s cell was being counted as a separate table, so reports showed more tables and more rows than the document actually had. Headings were being listed in the order they happened to be stored rather than in reading order, so a heading added later could appear at the end of the outline — which also carried a hidden scoring fault, since an out-of-order list could trigger a false "heading levels skipped" penalty.',
      },
      {
        kind: "p",
        html: "<strong>And a table could score below 100 while passing every check.</strong> The standard permits two methods of associating a table's headings with its data, and only one of them was being credited; a table built correctly using the other was losing points it had earned. Both are now accepted, which is what the formal conformance check and independent tools already did. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.24.0",
    meta: "Audited <strong>2026-06-03</strong> · scope: WCAG 2.2 re-anchor, IITAA 2.1 citations, announcement banner, and a new /wcag-2-2 page. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: 'v1.24.0 re-anchors the displayed standard to WCAG 2.2 Level AA, a superset of the WCAG 2.1 AA that IITAA 2.1 (§E205.4) and ADA Title II require. No automated check changed and no score weight changed; the new 2.2 criteria are interactive/manual and are shown as "not assessed — manual review" (only for documents with interactive form fields). The audit can be reverted to WCAG 2.1 by an administrator via the WCAG_VERSION environment setting. No security-relevant behavior changed.',
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: '<strong> WCAG 2.2 Level AA is now the displayed standard</strong> — The audit labels, conformance verdict, exports, and UI copy all reference WCAG 2.2 AA (a strict superset of WCAG 2.1 AA). New 2.2 criteria are shown as "not assessed — manual review" rather than pass or fail. WCAG 2.1 AA remains the legal minimum under IITAA 2.1 §E205.4 and ADA Title II; WCAG 2.2 is the newer, stricter version.',
          },
          {
            badge: "Note",
            html: '<strong> IITAA 2.1 cited throughout</strong> — Illinois IITAA 2.1 is now cited alongside WCAG and ADA Title II across the homepage, footer, conformance box, exports, and meta. This page\'s §1 description and the compliance-explainer in §10 have been updated to include "IITAA 2.1".',
          },
          {
            badge: "API",
            html: "<strong> No new data and no new attack surface</strong> — All changes are presentational. No code path, endpoint, or data-handling behavior changed; every defensive control from prior releases remains in force. The WCAG_VERSION env flag controls text and criteria display only.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.23.0",
    meta: "Reviewed <strong>2026-06-03</strong> · entry recorded 2026-08-08 · scope: making every report state which document it describes — not a security release.",
    body: [
      {
        kind: "p",
        html: "<strong>Every report now names the file it describes, in full, across the top.</strong> A report that is saved, printed or forwarded on could previously be mistaken for one about a different document — the filename appeared only in smaller text beside the score. It now leads the page as a banner, wrapping rather than being cut short, and carries the same prominence into every downloadable form: the web page, the printable version, the Word version and the plain-text version all lead with the file's name. This is a provenance improvement rather than a security one: an accessibility report is a record about a specific document, and a record that cannot be tied confidently to its subject is of limited use to whoever receives it. <strong>No change to what data is collected, how it is used, or how long it is kept.</strong>",
      },
    ],
  },
  {
    version: "v1.22.3",
    meta: "Audited <strong>2026-05-22</strong> · scope: a scoring-engine cleanup — a more honest summary, a rounding fix, and removal of dead code. No security review was required; nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: "v1.22.3 refines how the audit is scored and explained. It does not change what the audit collects, where it is stored, or how long it is kept. No new endpoints, no authentication change, no retention change, no new attack surface.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: '<strong> A more honest plain-language summary</strong> — The summary shown with the score now takes the WCAG conformance verdict into account. Previously a document could be summarised as "strong" while the verdict box separately reported a failure; a confirmed failure is now reflected in the summary as well.',
          },
          {
            badge: "Note",
            html: "<strong> A category one item short can no longer look perfect</strong> — Category scores for alt text, links, and form fields are now rounded down. A document missing one item out of many — for example one image without alternative text — can no longer round up to a flawless score; it now scores just below 100, so the report never implies a category is issue-free when it is not.",
          },
          {
            badge: "API",
            html: "<strong> Dead code removed; no new attack surface</strong> — About 170 lines of unreachable scoring code were deleted. This release is internal computation only — no code path, endpoint, or data-handling behaviour changed, and every defensive control from prior releases remains in force.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.22.2",
    meta: "Audited <strong>2026-05-22</strong> · scope: one verdict-box heading string and a documentation correction. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: "v1.22.2 reworks the wording shown in the conformance verdict box when a document does not pass, and corrects stale test counts in the project README. It does not change what the audit checks, what data is collected, where it is stored, or how long it is kept. No new endpoints, no authentication change, no retention change, no new attack surface.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: '<strong> Clearer next-step wording on a failing document</strong> — When a document does not pass, the verdict box heading now says it needs "additional manual remediation" — a plain signal that automated tooling has done what it can and the remaining fixes are hands-on (Adobe Acrobat\'s Accessibility Checker, or correcting the source document and re-exporting).',
          },
          {
            badge: "API",
            html: "<strong> No new data and no new attack surface</strong> — This release is a copy and documentation change only. No code path, endpoint, or data-handling behavior changed; every defensive control from prior releases remains in force.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.22.1",
    meta: "Audited <strong>2026-05-22</strong> · scope: a wording and presentation change to the conformance verdict box. No security review was required — nothing about data handling changed.",
    body: [
      {
        kind: "p",
        html: "v1.22.1 changes how the v1.22.0 <strong>WCAG conformance verdict</strong> is <em>displayed</em>. It does not change what the audit checks, what data is collected, where it is stored, or how long it is kept. No new endpoints, no authentication change, no retention change.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "Note",
            html: "<strong> Clearer, less alarming verdict wording</strong> — When a document scores well (an A or B grade) but still has a flagged accessibility issue, the verdict box now explains plainly that WCAG is judged one criterion at a time — a single gap is still worth fixing, but a strong grade still means the document is in good shape. The box is shown in green for strong documents and red for weak ones; every flagged issue is still listed in full, whatever the color.",
          },
          {
            badge: "New",
            html: "<strong> Links to the official standards</strong> — The verdict box now links directly to the published WCAG 2.1, Illinois IITAA, and ADA Title II standards, so a reader can check the rules the audit measures against at their source.",
          },
          {
            badge: "API",
            html: "<strong> No new data and no new attack surface</strong> — This release is presentation only. The verdict is still computed from information the audit already produced, the downloadable reports are unchanged, and no new information is sent or stored anywhere. Every defensive control from prior releases remains in force.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.22.0",
    meta: "Audited <strong>2026-05-21</strong> · scope: a scoring-methodology release — a new WCAG conformance verdict, recalibrated category weights, and clearer labels. Reviewed with an adversarial scoring audit, not a red/blue-team security review.",
    body: [
      {
        kind: "p",
        html: "v1.22.0 changes how the audit is <em>scored and explained</em> — it does not change what data is collected, where it is stored, or how long it is kept. No new endpoints, no authentication change, no retention change. The headline addition is a plain pass/fail <strong>WCAG 2.1 conformance verdict</strong> shown alongside the 0–100 score, because a high score is not the same thing as passing WCAG. One correctness bug found during the review was fixed before this release was tagged.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "New",
            html: '<strong> WCAG conformance verdict</strong> — Every audit now states plainly whether the document has confirmed failures against <strong>WCAG 2.1 Level AA</strong> — the standard the Illinois IITAA and the federal ADA Title II rule require. The verdict is separate from the 0–100 score and never claims a document is "conformant"; when the automated checks find nothing it says so, and still asks for manual review. Each cited rule links to the official W3C explanation.',
          },
          {
            badge: "Fix",
            html: '<strong> No false verdicts on unreadable files</strong> — The review found that a damaged or password-protected PDF could be handed a fabricated "fails WCAG" verdict because the analyzer had not actually been able to read it. That is now fixed: an unreadable file honestly reports that no verdict could be determined.',
            note: "This was a correctness defect in brand-new code, caught and fixed before tagging — no released version ever shipped it.",
          },
          {
            badge: "Note",
            html: "<strong> Scores shifted — by design</strong> — Category weights and some labels were recalibrated to match WCAG conformance levels more honestly. As a result, a score produced by v1.22.0 is not directly comparable to a score from an earlier version. An audit campaign that spans this upgrade will see numbers move; that movement reflects the improved methodology, not a change in the documents.",
          },
          {
            badge: "API",
            html: "<strong> No security regressions</strong> — Every defensive control from prior releases remains in force. No schema migration. The conformance verdict is computed from data the audit already produced; the report exports gained a verdict section but send no new data anywhere.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.21.1",
    meta: "Audited <strong>2026-05-19</strong> · scope: shared-report UI parity with the real-time audit page, plus an elevated analyze rate limit for the duration of the in-flight ICJIA fleet audit campaign.",
    body: [
      {
        kind: "p",
        html: "This is a small <strong>follow-up release</strong> to v1.21.0, not a security change. v1.21.0 simplified the live audit page by removing the Adobe Acrobat parity panel, but the same panel was left in place on the shared-report page (<code>/report/:id</code>) — so two auditors looking at the same content via different URLs ended up seeing two different summaries. This release fixes that inconsistency. It also bumps the per-caller hourly analyze rate limit to support an in-flight fleet audit pass.",
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "UX",
            html: "<strong> Consistency</strong> — Shared and saved report pages now show exactly what the live audit page shows. No more Acrobat parity panel on <code>/report/:id</code>.",
            note: "<strong>What was wrong:</strong> v1.21.0 removed the 32-rule Adobe Acrobat parity card from the live audit page in favor of a single WCAG-anchored Strict score, but the same card kept rendering on the shared-report page. Auditors comparing notes off a shared link saw a presentation that didn't match the live audit, which could read as a deliberate difference in scoring. <br /> <strong>What this release does:</strong> the parity-card block was removed from the shared-report template. The underlying <em>data</em> is still saved in the database (so historic API consumers that already parse it keep working), but it's no longer rendered on the page. No schema change. The per-finding \"How to Fix in Adobe Acrobat\" remediation guidance inside each category card is kept — that's per-finding remediation advice, not a separate scoring profile, and it appears on the live audit page too.",
          },
          {
            badge: "OPS",
            html: "<strong> Elevated analyze rate limit for the audit campaign</strong> — The per-caller hourly analyze rate limit was raised from <strong>35/hour</strong> to <strong>5000/hour</strong> for the duration of the in-flight ICJIA fleet audit campaign. The ~5000-PDF inventory is being re-audited across multiple passes over several days as content is remediated and re-checked, not a single one-shot pass. The elevated limit will stay in place for the duration of the campaign and revert to a tighter number once it concludes.",
            note: "<strong>Why this is OK:</strong> the per-caller analyze limit is a fair-use throttle. The actual abuse mitigations live on the remediation side — the 100/day remediation cap per caller, the 60-minute audit-gate <code>sha256(bytes)</code> hash check, the SSRF allowlist, the upload size cap, and the auth gate are all unchanged. The audit pipeline does not write user-supplied content to durable storage beyond the lightweight <code>audit_log</code> row (no PDF bytes; just metadata).",
          },
          {
            badge: "API",
            html: "<strong> No security regressions</strong> — Every other defensive control from v1.20.1 and v1.21.0 remains in force. No schema migration. No change to the authentication layer, the SSRF allowlist, the audit-gate hash check, the daily remediation cap, the retention windows, or the URL-fetch posture.",
            note: "The two changes in this release are a 5-line UI deletion on the shared-report template and a single numeric raise on one rate-limit constant. No other code paths were touched.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.21.0",
    meta: "Audited <strong>2026-05-19</strong> · scope: simplification release. Retired the dual Strict/Practical scoring toggle in favor of a single canonical Strict score; promoted veraPDF PDF/UA-1 verdict on the remediation result page.",
    body: [
      {
        kind: "p",
        html: 'This release is a <strong>UI simplification</strong>, not a security change. Auditors and agency staff consistently reported that the audit page was hard to read because it showed two scoring profiles at once — "Strict" and "Practical" — and asked users to choose between them. That cognitive load got in the way of the actual accessibility findings. After review, the team retired Practical and kept Strict, which is the WCAG 2.1 AA + IITAA §E205.4-anchored score that maps directly to Illinois accessibility law. The PDF/UA technical conformance signal that Practical tried to summarize is now surfaced more authoritatively on the remediation page via a dedicated <em>veraPDF</em> Pass/Fail check.',
      },
      { kind: "h", text: "What changed for an auditor reading this page" },
      {
        kind: "findings",
        items: [
          {
            badge: "UX",
            html: '<strong> Simplified</strong> — The audit results page shows one score, anchored to WCAG and IITAA. No more "view by Strict / view by Practical" toggle. The grade you see is the legally-relevant grade.',
            note: '<strong>What was wrong:</strong> showing two profiles created an implicit "which one is correct?" question for the reader. The Strict view is what Illinois IITAA and the ADA point to; the Practical view layered a separate PDF/UA-flavored weighting on top, which was useful for tool reconciliation but not for publication decisions. <br /> <strong>What this release does:</strong> the audit page now shows only the Strict / WCAG-anchored score. The underlying scoring engine is unchanged — same nine categories, same weights, same WCAG-anchored thresholds. Just less noise on the page.',
          },
          {
            badge: "UX",
            html: "<strong> Promoted</strong> — The remediation result page now surfaces a clear <em>PDF/UA-1: Pass / Fail / Not run</em> badge right next to the post-remediation score.",
            note: '<strong>What was wrong:</strong> the veraPDF conformance verdict (an open-source check against the published PDF/UA-1 / ISO 14289-1 standard) was already running as part of every remediation, but it was buried in a section labeled "Compliance disclaimer" further down the result page. Auditors needing the PDF/UA verdict had to scroll. <br /> <strong>What this release does:</strong> a compact Pass/Fail badge appears immediately below the score; the detailed section below was renamed to "PDF/UA-1 conformance check" so its purpose is obvious; the badge jumps to that section for the full rule failure list when failures exist. When veraPDF isn\'t installed on the server, the badge clearly reads <em>"check not run"</em> rather than pretending the check ran successfully.',
          },
          {
            badge: "API",
            html: "<strong> Compatibility</strong> — Historical reports and external automation keep working without changes.",
            note: "<strong>What was wrong:</strong> a hard removal of the Practical profile would have broken the fleet-CSV integration shipped in v1.20.0, which lists both Strict and Practical columns per audited PDF. <br /> <strong>What this release does:</strong> the <code>scoreProfiles.remediation</code> field and the <code>practical</code> key in the <code>/api/audit-url</code> response are kept as <strong>aliases of Strict</strong> — same number, same grade. External CSV consumers see both columns populated with the Strict score and don't need updates. The alias will be removed in a future release once we've confirmed no consumer depends on the values differing.",
          },
          {
            badge: "API",
            html: "<strong> No security regressions</strong> — All SSRF, rate-limit, audit-gate, daily-cap, and retention controls from v1.20.1 remain in force. The cleanup pass still purges remediation files, jobs, and audit-log rows on schedule.",
            note: "The simplification is a UI and scoring-presentation change. It does not modify the upload pipeline, the authentication layer, the rate limiters, the audit-gate hash check, the daily cap, the SSRF protections, or the retention windows.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.20.1",
    meta: "Audited <strong>2026-05-18</strong> · scope: post-feature red/blue team review of the v1.20.0 fleet-integration surface",
    body: [
      {
        kind: "p",
        html: "This is a dedicated security release that follows the team's standing practice: <strong>every feature ships through a fresh red/blue team review before tagging</strong>. The v1.20.0 release introduced the fleet-audit-by-URL endpoint; this review examined that new surface plus the related existing endpoints, found seven issues worth flagging, and fixed all of them before this release was tagged. The purpose of this entry is to document those findings so an auditor can see (a) what was looked at, (b) what was discovered, (c) what was done about it, and (d) how the team's iterative-review pattern works.",
      },
      { kind: "h", text: "Findings & what was done" },
      {
        kind: "findings",
        items: [
          {
            badge: "P1",
            html: "<strong> Fixed</strong> — A DNS-based trick could have let an attacker reach the server's own internal network through our URL audit endpoint.",
            note: "<strong>What was wrong:</strong> when someone submitted a URL for audit, the tool checked whether the <em>hostname</em> matched the allowlist of approved ICJIA domains before fetching it. If an attacker could control DNS for any subdomain of an approved domain — for example, by compromising a partner agency that operates a subdomain — they could point that hostname at the server's loopback address (127.0.0.1) and trick us into fetching our own internal services on their behalf.<br /> <strong>How it was fixed:</strong> the tool now resolves the hostname's IP address itself, before fetching, and refuses to connect to any IP in private, loopback, link-local, or multicast ranges. The check repeats on every redirect hop so a redirector planted on an approved host can't chain us into a private address either. The fix covers both IPv4 and IPv6.",
          },
          {
            badge: "P1",
            html: "<strong> Fixed</strong> — Redirects from approved hosts to private addresses were silently followed.",
            note: "<strong>What was wrong:</strong> when the URL audit endpoint encountered an HTTP redirect, it followed the chain up to 20 hops without re-checking each hop against the allowlist. An attacker who could place content on an approved host could redirect us through to an internal address.<br /> <strong>How it was fixed:</strong> redirects are now handled manually with the full allowlist and DNS-IP check on every hop, capped at three redirects total.",
          },
          {
            badge: "P1",
            html: "<strong> Fixed</strong> — The bulk-inventory endpoint had no allowlist check at all.",
            note: "<strong>What was wrong:</strong> caught during the security review while migrating the other URL-fetch endpoints. The bulk-inventory endpoint accepts a list of PDF URLs and fetches each one. It had its own private fetcher with no allowlist — an authorized user could submit a list containing internal addresses and the tool would fetch them. Latent since the endpoint shipped, not previously discovered.<br /> <strong>How it was fixed:</strong> the bulk endpoint now uses the same allowlist-plus-private-IP-block plumbing as the other URL endpoints.",
          },
          {
            badge: "P2",
            html: "<strong> Fixed</strong> — In no-login deployments, one user could unlock remediation for content audited by a different user.",
            note: '<strong>What was wrong:</strong> when the tool is run without requiring login, every user is treated as the same "anonymous" identity. The new <em>audit-before-remediation</em> check (added in this release — see "Added" below) would have matched any anonymous user\'s audit against any other anonymous user\'s remediation attempt.<br /> <strong>How it was fixed:</strong> in no-login mode, the identity now includes the user\'s IP address. The production deployment requires login, so this issue never affected real users.',
          },
          {
            badge: "P2",
            html: "<strong> Fixed</strong> — The audit-history table grew without limit.",
            note: "<strong>What was wrong:</strong> the canonical audit-history table had no retention policy. An attacker repeatedly auditing unique files could slowly fill the database.<br /> <strong>How it was fixed:</strong> records older than 365 days are now purged by the periodic cleanup sweep, matching the share-link retention window.",
          },
          {
            badge: "P2",
            html: "<strong> Fixed</strong> — A narrow race window let two simultaneous remediation requests both pass the daily limit.",
            note: '<strong>What was wrong:</strong> the daily-limit check and the actual job-creation were two separate steps. Two perfectly-simultaneous requests at the cap boundary could both see "you\'re under the limit" and both proceed.<br /> <strong>How it was fixed:</strong> the limit check is now repeated as part of the same atomic database transaction that creates the job, so the cap can no longer be exceeded by even one.',
          },
          {
            badge: "P3",
            html: "<strong> Verified clean</strong> — Browser cookie security flags.",
            note: "<strong>What was checked:</strong> the login session cookie is set with the protective flags (HttpOnly, Secure, SameSite-Strict) that prevent it from being read by client-side scripts, transmitted over plain HTTP, or sent with cross-site requests.<br /> <strong>Result:</strong> all three flags are correctly set in production. No change needed; recorded in this audit trail for completeness.",
          },
        ],
      },
      { kind: "h", text: "Also added in this release — driven by the same security thinking" },
      {
        kind: "bullets",
        items: [
          {
            html: "<strong>Audit required before remediation.</strong> Every request to remediate a PDF must be preceded by an audit of the same content within the previous 60 minutes. Any audit path counts — direct upload, URL audit, or fleet bulk. This prevents automated abuse where someone bypasses the audit pipeline and floods the remediation worker directly.",
          },
          {
            html: "<strong>Daily remediation cap.</strong> Up to 100 remediations per caller per 24 hours. Sized so a normal agency workflow (~50 PDFs in a busy day) is unaffected, but a flood of thousands is blocked.",
          },
          {
            html: "<strong>Unified audit record.</strong> Every audit endpoint now writes a row to the canonical audit-history table with the content fingerprint (SHA-256 hash of the file's bytes). Required so the audit-before-remediation gate works uniformly across all audit paths. The hash is just a fingerprint — it doesn't expose the PDF's contents and can't be reversed back into the document.",
          },
        ],
      },
      { kind: "h", text: "Methodology — for the auditor record" },
      {
        kind: "p",
        html: "The team follows a deliberate practice: <strong>every feature ships through a fresh red/blue team review before tagging</strong>. The review examines the newly-introduced surface from a sophisticated-adversary perspective, looks for attack patterns like DNS rebinding, race conditions, identity collapse, and slow-burn denial-of-service, and either fixes findings in the same release window or documents them for future work. This release (v1.20.1) is the security-followup to v1.20.0, which added the fleet-audit-by-URL feature. The pattern repeats with every feature release — earlier entries in this audit history list the findings from prior reviews.",
      },
      {
        kind: "p",
        html: "For a manager reading this page: the intent here is transparency. The tool is built and reviewed iteratively, and this page is the auditor-readable trail of what was reviewed, what was found, what was fixed, and what was deliberately accepted with mitigation. The technical equivalent (with full code references) lives in <code>README.md § Security</code> for engineers and security reviewers who need that level of detail.",
      },
    ],
  },
  {
    version: "v1.20.0",
    meta: "Audited <strong>2026-05-18</strong> · scope: download filename dialog, PDF export, accessibility polish",
    body: [
      {
        kind: "p",
        html: "A feature release with two material auditor-facing changes: remediated PDFs can now be downloaded under the <em>exact</em> original filename (critical for CMS file replacement, where existing links resolve by name), and the audit report can be saved as a PDF using the browser's own print dialog. No new data is collected, retained, or transmitted. The retention policy described elsewhere on this page is unchanged.",
      },
      { kind: "h", text: "Findings & changes" },
      {
        kind: "findings",
        items: [
          {
            badge: "P3",
            html: "<strong> Changed</strong> — Remediated PDF download now defaults to the user's exact original filename.",
            note: '<strong>What changed:</strong> when a user remediates a PDF and clicks Download, the file is now saved under the same filename they uploaded — including any spaces, unicode, or punctuation. The download dialog presents three options with "Keep original filename" pre-selected and badged Recommended. The other two ("Add a _remediated suffix" or "Use a different filename") are opt-in.<br /> <strong>Why:</strong> the most common workflow for remediating an agency PDF is to replace the file in the CMS in place — every existing link on the website, in old emails, in shared documents, keeps working as long as the filename matches. The previous behavior automatically appended <em>_remediated</em> to the filename, which broke this workflow.<br /> <strong>Safeguards:</strong> the "use a different filename" path explicitly warns the user that the change will break existing links and requires a second click of the Download button to confirm. There is no path traversal risk — the custom filename is treated only as a display name for the browser\'s save dialog and is capped, encoded, and forced to <code>.pdf</code> before being sent in the response header. The actual file on disk is always located by job ID, never by user-supplied filename.',
          },
          {
            badge: "P3",
            html: "<strong> Added</strong> — Audit reports can now be saved as PDF via the browser's print dialog.",
            note: "<strong>What changed:</strong> the audit report page and the shared-report page each gained a \"PDF (browser print)\" button. Clicking it opens the browser's own print dialog, where the user picks \"Save as PDF\" as the destination. The page applies a print stylesheet that hides interactive controls, switches to black-on-white text, expands collapsed technical sections, and arranges page breaks cleanly.<br /> <strong>What this does <em>not</em> change:</strong> no new server-side rendering happens — the PDF is created entirely by the user's own browser, on the user's own machine. No PDF content is transmitted to or stored on our server as part of this feature. The chosen filename is whatever the user types in the browser's save dialog and is not visible to us.",
          },
          {
            badge: "P3",
            html: "<strong> Fixed</strong> — Accessibility polish on the remediation result page.",
            note: "<strong>What changed:</strong> the result page was showing layout shift after content loaded (a known accessibility annoyance for users on slow connections or with reduced-motion preferences), and result sections were appearing partway through the progress animation rather than after it. Both fixed.<br /> <strong>Visible improvement:</strong> Lighthouse performance score on the result page rose from 84 to 96 on desktop. No retention or privacy implications.",
          },
        ],
      },
      { kind: "h", text: "Operational improvements" },
      {
        kind: "bullets",
        items: [
          {
            html: "New <code>AGENTS.md</code> at the repository root documents the load-bearing conventions for AI coding agents (Claude Code, Codex, Cursor, etc.) so engineers using those tools to extend the code base get oriented in one read. Not user-facing; reduces the chance of a misconfigured agent committing the wrong thing.",
          },
          {
            html: 'The "Technical Details" expandable on the main results page now includes the same four pipeline diagrams already on the standalone <a href="/technical-details">Technical Details</a> page.',
          },
        ],
      },
    ],
  },
  {
    version: "v1.19.0",
    meta: "Audited <strong>2026-05-18</strong> · scope: fleet integration + accessibility polish + retention-policy change",
    body: [
      {
        kind: "p",
        html: "This release adds the fleet inventory integration (one HTTP call per PDF returns strict + practical grades plus a year-long shareable report link), expands the URL allowlist to cover all <code>*.illinois.gov</code> state-agency subdomains, bumps the shared-report retention window from 15 days to 365 days, and fixes seven accessibility rule violations across the public policy + technical-details pages. The most material policy change for an auditor reading this page is the retention bump — see the first finding below.",
      },
      { kind: "h", text: "Findings & changes" },
      {
        kind: "findings",
        items: [
          {
            badge: "P2",
            html: "<strong> Accepted</strong> — Shared-report retention window extended from 15 days to 365 days.",
            note: "<strong>What changed:</strong> when someone creates a shareable audit-report link (either from the web UI's \"Create Shareable Link\" button or via the new fleet audit-by-URL automation), the resulting link now stays valid for one year instead of 15 days. This applies to the metadata record only — no PDF content is stored alongside it. After 365 days the row becomes eligible for the periodic cleanup sweep and the URL stops working.<br /> <strong>Why:</strong> auditors and managers reviewing fleet-inventory reports (which list every PDF across ICJIA's sites) need report links that survive between quarterly review cycles. A 15-day TTL caused most links to break before the next review even happened.<br /> <strong>Storage cost:</strong> the row holds scores, category findings, and timestamps — no PDF bytes. A 100-PDF fleet at roughly 50 KB per record grows the database by about 5 MB per year. The tradeoff was evaluated and accepted in favor of usability.",
          },
          {
            badge: "P2",
            html: "<strong> Accepted</strong> — URL allowlist expanded so the fleet automation can audit PDFs across the full Illinois state-agency footprint.",
            note: "<strong>What changed:</strong> the audit-by-URL endpoint previously accepted only a handful of explicit ICJIA subdomains. It now also accepts: <code>illinois.gov</code> (every state-agency subdomain), <code>icjia.cloud</code>, <code>icjia.app</code>, and <code>ilheals.com</code> (each including all subdomains).<br /> <strong>Why:</strong> the ICJIA fleet audit lists PDFs across every site the agency operates and every partner agency. The previous narrow allowlist couldn't cover that fleet.<br /> <strong>What it doesn't change:</strong> all of the existing protections still apply — the server still blocks private / local / loopback addresses (no SSRF into internal networks), still rejects oversized files (100 MB cap), still requires the fetched bytes to begin with the <code>%PDF-</code> header, and still rejects look-alike domains (a URL like <code>illinois.gov.evil.com</code> does <em>not</em> match the allowlist). The threat profile is the same as a person pasting any one of these URLs into the web interface.",
          },
          {
            badge: "P3",
            html: "<strong> Fixed</strong> — Seven accessibility rule violations on the public policy and technical-details pages.",
            note: "<strong>What was wrong:</strong> a full axe + Lighthouse audit found that the diagram boxes on these pages couldn't be reached via keyboard, that an inline link in this audit history section was distinguishable only by color (a barrier for colorblind readers), and that several scrollable code blocks couldn't be scrolled without a mouse.<br /> <strong>How it was fixed:</strong> each scrollable region is now keyboard-focusable, the inline link is now underlined, and the diagram boxes' redundant ARIA labels were replaced with proper structural markup. Both pages now score a perfect 100 / 100 on both axe (no violations) and Lighthouse's accessibility audit.",
          },
          {
            badge: "P3",
            html: "<strong> Fixed</strong> — The new fleet endpoint reported the strict score in both the strict and practical slots of its response.",
            note: '<strong>What was wrong:</strong> the new <code>/api/audit-url</code> endpoint had a key-name mismatch with the underlying scoring engine — what the engine internally calls "remediation" the user interface labels "practical." The endpoint looked for the wrong name, found nothing, and fell back to the strict score, so the practical column in the fleet output would have shown the strict number instead of the practical one.<br /> <strong>How it was fixed:</strong> caught in the local smoke-test step before any caller integrated against the endpoint, so no production fleet report ever published the wrong number. The name mapping is now correct (verified against three test PDFs whose strict and practical scores genuinely differ).',
          },
        ],
      },
    ],
  },
  {
    version: "v1.18.1",
    meta: "Audited <strong>2026-05-18</strong> · scope: veraPDF integration correctness + remediation result-page UX",
    body: [
      {
        kind: "p",
        html: "A patch release with four operational fixes against the v1.18.0 remediation feature. None of these findings expose private data or change the file-retention guarantees described elsewhere on this page. One finding is security-adjacent: an auditor who consulted the PDF/UA-1 compliance card on the remediation result page would have seen a silently wrong verdict in any deployment running a recent veraPDF version. Note: at the time of the fix, this feature flag was still off in production, so no real audit was shown the wrong verdict.",
      },
      { kind: "h", text: "Findings" },
      {
        kind: "findings",
        items: [
          {
            badge: "P1",
            html: '<strong> Fixed</strong> — PDF/UA-1 compliance verdict was always shown as "not compliant," regardless of the actual PDF.',
            note: '<strong>What was wrong:</strong> the tool calls a third-party validator (veraPDF) to report whether the remediated PDF technically conforms to the PDF/UA-1 accessibility standard. The newest version of that validator changed the shape of its result data slightly (it now returns a list of profile results rather than a single one). The tool was reading the result in the old shape, so the verdict was always missing, and the missing verdict was treated as "not compliant." Any auditor looking at the compliance card on the result page would have been shown an incorrect technical verdict.<br /> <strong>How it was fixed:</strong> the tool now handles both the new and old result shapes correctly. Verified against a live install of the latest veraPDF version. No production deployment had this feature enabled yet at the time of the fix, so no real audit was actually shown the wrong verdict.',
          },
          {
            badge: "P2",
            html: "<strong> Fixed</strong> — A second veraPDF shape change could have caused a crash inside the validation routine.",
            note: '<strong>What was wrong:</strong> in the same shape change that broke the verdict, veraPDF also moved its rule-by-rule detail list. A defensive fallback in the tool would have tried to read the new "count of failed rules" as if it were a list, which would have crashed the validation routine on certain inputs.<br /> <strong>How it was fixed:</strong> the unsafe fallback was removed and the read order was updated to prefer the new location first. No crashes were observed in production — this was caught during the same review as the P1 above.',
          },
          {
            badge: "P3",
            html: "<strong> Fixed</strong> — Failure count under-reported on heavily-non-compliant PDFs.",
            note: "<strong>What was wrong:</strong> the tool reported a compliance-failure total based on the top 20 issues it displayed, rather than veraPDF's own total. On a deeply non-compliant PDF the displayed total would have been lower than reality.<br /> <strong>How it was fixed:</strong> the tool now uses veraPDF's own total when available. Older veraPDF versions still use the \"sum the displayed list\" fallback.",
          },
          {
            badge: "P3",
            html: '<strong> Fixed</strong> — The "Fix steps" links on the remediation result page were dead.',
            note: '<strong>What was wrong:</strong> clicking "Fix steps" next to an outstanding issue on the result page did nothing. The link tried to jump to a card that exists on the audit page but not the result page.<br /> <strong>How it was fixed:</strong> each issue row now opens an inline accordion showing the detailed findings and numbered Adobe Acrobat fix steps right there on the result page — no navigation needed. Same content as the audit-page cards. Not a privacy or security issue, but a real usability problem for an auditor following up on outstanding items.',
          },
        ],
      },
      { kind: "h", text: "Operational improvements" },
      {
        kind: "bullets",
        items: [
          {
            html: "The Ubuntu deploy script (<code>rebuild.sh</code>) now auto-detects an installed veraPDF and, when it isn't installed, prints copy-paste install instructions including the persistence command so the path survives a server reboot. Reduces drift between development and production installs.",
          },
        ],
      },
    ],
  },
  {
    version: "v1.18.0",
    meta: "Audited <strong>2026-05-18</strong> · scope: PDF auto-remediation feature (entire new surface)",
    body: [
      {
        kind: "p",
        html: "The remediation pipeline was the first major surface added to this tool. The pre-release red/blue team review covered the public API endpoints, the worker, the frontend, the cleanup sweep, the database schema, and the file lifecycle. The 15-row threat-model checklist documented in <code>docs/archive/pdf-remediation-integration-plan.md</code> (§ Security) was the basis of the review.",
      },
      { kind: "h", text: "Findings" },
      {
        kind: "findings",
        items: [
          {
            badge: "P1",
            html: "<strong> Fixed</strong> — Memory exhaustion via large output downloads.",
            note: "<strong>What was wrong:</strong> the download endpoint loaded the entire remediated PDF (up to 50 MB) into the API process's memory before sending it to the user's browser. Under several simultaneous downloads, this could exceed the API process's 512 MB memory cap and crash it. <br /> <strong>How it was fixed:</strong> switched to streaming the file in small chunks (<code>createReadStream + stream.pipe(res)</code>). Memory usage is now constant regardless of output size.",
          },
          {
            badge: "P1",
            html: "<strong> Fixed</strong> — Race condition allowed concurrent double-download.",
            note: '<strong>What was wrong:</strong> the download token was supposed to be single-use, but two near-simultaneous requests with the same token could both pass the validation check and both retrieve the file before either completed. This violated the "single-use" privacy guarantee.<br /> <strong>How it was fixed:</strong> the job is marked <code>status=\'expired\'</code> <em>before</em> the file is sent, so any concurrent second request immediately sees the expired status and receives a "410 Gone" response.',
          },
          {
            badge: "P2",
            html: "<strong> Mitigated</strong> — Auth-bypass when login is not required (dev/internal mode).",
            note: '<strong>What was found:</strong> when the tool runs with the "require login" flag turned off (typical for internal development), the per-job email check on the status, download, and receipt endpoints is bypassed. Anyone who knows a job\'s UUID could read its data.<br /> <strong>How it was handled:</strong> job UUIDs use 122 bits of cryptographic randomness — guessing one is computationally impractical. Production deployments run with login required, which closes the gap entirely. This limitation is documented in the integration plan as the known posture; it does not affect the production deployment.',
          },
          {
            badge: "P2",
            html: "<strong> Accepted</strong> — Legacy scoring data computed but unused.",
            note: "<strong>What was found:</strong> the Adobe Acrobat parity score (a 32-rule check) is still calculated on the server even though the user interface no longer displays it. Costs about 50 milliseconds per audit.<br /> <strong>How it was handled:</strong> intentionally kept for data-shape stability so existing tests and audit-log entries continue to work. May be removed in a future release if the cost ever matters. Not a privacy or security issue — just dead code.",
          },
          {
            badge: "P3",
            html: "<strong> Accepted</strong> — Conservative PDF validation rejects borderline files.",
            note: "<strong>What was found:</strong> the <code>qpdf --check</code> validator flags some technically-valid PDF outputs as \"warnings,\" which the tool treats as failures.<br /> <strong>How it was handled:</strong> accepted by design. Better to reject a borderline file (the user is told the remediation didn't work, can try a different path) than to serve a file that <em>might</em> be damaged and contaminate the user's records. Privacy and integrity over feature completion.",
          },
        ],
      },
      { kind: "h", text: "Pre-launch items still open" },
      {
        kind: "bullets",
        items: [
          {
            html: "External penetration test on the remediation surface (planned before public-announce; budget tracked in Phase 4 roadmap).",
          },
          {
            html: "Full automated test coverage for the remediation pipeline (<code>remediation.test.ts</code>, <code>remediation-privacy.test.ts</code>, <code>remediation-receipt.test.ts</code>). Tracked in Phase 4.",
          },
          {
            html: "File the upstream OpenDataLoader object-streams bug with reproducer PDFs (the qpdf preprocessing workaround is in place in the meantime).",
          },
        ],
      },
    ],
  },
  {
    version: "v1.17.0 and earlier",
    meta: "Pre-formatted-audit era",
    body: [
      {
        kind: "p",
        html: 'Security reviews for releases prior to v1.18.0 were not yet captured in this format. Earlier releases focused on the synchronous audit pipeline (added in v1.0) and authentication flow (Personal Access Tokens added in v1.16, analyze-by-URL added in v1.17). Review history for those releases is available via the <a href="https://github.com/ICJIA/file-accessibility-audit/commits/main" target="_blank" rel="noopener noreferrer">commit history on GitHub</a>. Going forward — beginning with v1.18.0 — every release will have a corresponding entry in this section before tagging.',
      },
    ],
  },
];
