/**
 * audit.config.ts — Single source of truth for ALL configurable constants.
 *
 * ============================================================================
 * EVERY magic number, threshold, weight, limit, and display constant in this
 * project lives here. The API imports this directly. The frontend references it
 * via shared types. The design documents (docs/archive/00-master-design.md) describe
 * the "why" — this file defines the "what".
 *
 * RULES:
 * 1. If you add a new constant anywhere in the codebase, put it here first.
 * 2. Never hardcode a configurable value in a service, route, or component.
 * 3. Secrets (API_PRIVILEGED_TOKEN) stay in .env — this file is committed.
 * 4. After changing a value, run `pnpm --filter api test:scoring` to verify
 *    scoring still produces expected results against test fixtures.
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// BRANDING
// ---------------------------------------------------------------------------
// All organization-specific branding lives here. Override these values to
// white-label the tool for a different organization. The defaults are ICJIA.
//
// SAFE TO CHANGE: Yes — all values are purely cosmetic or used in URLs.
// After changing, also update these static files manually:
//   - apps/web/public/site.webmanifest  (name, short_name)
//   - apps/web/public/llms.txt          (title, organization, URLs)
//   - apps/web/public/llms-full.txt     (title, organization, URLs)
//   - og-image.svg → regenerate og-image.png
//   - apps/cli/package.json             (package name, if forking)
// ---------------------------------------------------------------------------

export const BRANDING = {
  /** Application name displayed in headers, page titles, exports, and emails. */
  APP_NAME: "ICJIA File Accessibility Audit",

  /** Short app name (for PWA manifest, browser tabs when space is limited). */
  APP_SHORT_NAME: "ICJIA Accessibility Audit",

  /** Organization name shown in Schema.org, meta tags, and export footers. */
  ORG_NAME: "Illinois Criminal Justice Information Authority",

  /** Organization website URL (used in Schema.org identity and JSON-LD author). */
  ORG_URL: "https://icjia.illinois.gov",

  /** FAQs / documentation URL shown in the navbar. Set to '' to hide the link. */
  FAQS_URL: "https://accessibility.icjia.app",

  /** GitHub repository URL shown in the footer. Set to '' to hide the link. */
  GITHUB_URL: "https://github.com/ICJIA/file-accessibility-audit",

  /**
   * URL for the Illinois Information Technology Accessibility Act
   * (IITAA) reference. Shown in the post-remediation compliance
   * disclaimer so users can read the standard our outputs aim to
   * support. Update if the State of Illinois reorganizes the canonical
   * page. Empty string hides the link.
   */
  IITAA_URL: "https://doit.illinois.gov/initiatives/accessibility/iitaa.html",

  /**
   * URL for the veraPDF homepage. Shown in the post-remediation
   * compliance disclaimer so users can learn what veraPDF is and why
   * we use it (open-source PDF/UA-1 / PDF/UA-2 validator backed by
   * the PDF Association and Dual Lab). Empty string hides the link.
   */
  VERAPDF_URL: "https://verapdf.org/",

  /** Default color mode for the UI. Users can toggle between light and dark via the nav.
   *  Set to 'dark' for a dark-first experience, or 'light' if your agency's branding
   *  requires a light default. Users can always switch modes via the toggle in the nav bar.
   *  SAFE TO CHANGE: 'light' | 'dark' */
  DEFAULT_COLOR_MODE: "dark" as "light" | "dark",
} as const;

// ---------------------------------------------------------------------------
// ANALYTICS (self-hosted Plausible)
// ---------------------------------------------------------------------------
// Privacy-friendly, cookie-free page-view counting via ICJIA's own Plausible
// instance (self-hosted on a DigitalOcean droplet, not the commercial
// plausible.io service): https://plausible.io/privacy-focused-web-analytics
//
// The snippet runs in the VISITOR'S BROWSER and reports page views straight to
// PLAUSIBLE_HOST; the audit application's server never receives or forwards
// that data, and nothing about an uploaded document is ever included.
//
// TWO CONSUMERS read these values, so they cannot drift apart:
//   - apps/web/nuxt.config.ts injects the <script defer data-domain=…> tag
//     into every page head.
//   - apps/web/server/utils/csp.ts allows PLAUSIBLE_HOST in BOTH script-src
//     (the script itself) and connect-src (the page-view POST to /api/event).
//     Missing either directive breaks it silently: without script-src the
//     script never loads; without connect-src it loads but every event is
//     refused by the browser. Pinned by csp.test.ts.
// ---------------------------------------------------------------------------

export const ANALYTICS = {
  /**
   * Origin of the self-hosted Plausible instance. Builds the script URL
   * (`${PLAUSIBLE_HOST}/js/script.js`) and is allowed by the production CSP
   * in script-src + connect-src.
   *
   * SAFE TO CHANGE: Yes — update if the instance moves. Setting it to ""
   * removes the snippet and its CSP allowances entirely (analytics off).
   */
  PLAUSIBLE_HOST: "https://plausible.icjia.cloud" as string,

  /**
   * The `data-domain` the snippet reports under. Must equal BOTH the
   * production hostname (DEPLOY.PRODUCTION_URL's host — enforced by
   * plausibleAnalytics.test.ts) and the site name configured in the Plausible
   * dashboard, or the instance silently discards every event.
   *
   * SAFE TO CHANGE: Only together with DEPLOY.PRODUCTION_URL and the
   * Plausible dashboard's site settings.
   */
  PLAUSIBLE_DOMAIN: "audit.icjia.app",
} as const;

// ---------------------------------------------------------------------------
// WCAG STANDARD VERSION
// ---------------------------------------------------------------------------
// The operative reference standard the whole app displays and links to.
//
// We report against WCAG 2.1 Level AA — the standard IITAA 2.1 (§E205.4) and
// the ADA Title II rule actually name. 2.2 is a strict superset, optional and
// forward-looking under IITAA today; auditing to it would be stricter than the
// Illinois legal minimum. The automated checks are the same either way — every
// machine-checkable criterion carried forward from 2.1 into 2.2. The criteria
// 2.2 adds are interactive/manual and are surfaced as "not assessed", never as
// automated failures. So the version setting changes what the reports NAME and
// link to, not what is measured.
//
// OPT-IN PATH: set WCAG_VERSION=2.2 in the environment (PM2 env block or
// /etc/environment), then:
//   - API: restart only (tsx re-reads this file at startup — no rebuild). The
//     conformance verdict (labels, links, and the 2.2 "not assessed" additions)
//     switches immediately.
//   - Web: rebuild + restart. Nuxt bakes runtimeConfig.public at `nuxt build`
//     time (same as REMEDIATION.ENABLED), so the front end picks up 2.2 only
//     after `pnpm build` and a restart — not on a bare env change.
// A normal redeploy (which rebuilds the web app) does both at once.
// Unset the variable to return to the 2.1 default, by the same two steps.
//
// SAFE TO CHANGE: VERSION via env only ("2.1" | "2.2"). Keep URLs accurate —
// a wrong citation is a credibility problem.
// ---------------------------------------------------------------------------

export const WCAG = {
  /** Operative version. Defaults to "2.1"; set WCAG_VERSION=2.2 to opt in. */
  // 2.1 IS THE BAR (user decision, 2026-08-31). ADA Title II and the Illinois
  // IITAA both name WCAG 2.1 Level AA, the grade has measured only 2.1 since
  // v1.130, and 2.1 is the version this agency's readers actually hear. The
  // tool still recognises 2.2 — it is a strict superset, and /wcag-2-2
  // documents what it adds — but the standard the reports NAME is now the one
  // the law names. Set WCAG_VERSION=2.2 to display the newer version instead.
  VERSION: (process.env.WCAG_VERSION === "2.2" ? "2.2" : "2.1") as "2.1" | "2.2",
  LEVEL: "AA" as const,
  /** "Understanding" page base URL, version-keyed. Carried-forward criteria
   *  keep identical slugs across 2.1 and 2.2. */
  UNDERSTANDING_BASE: {
    "2.1": "https://www.w3.org/WAI/WCAG21/Understanding/",
    "2.2": "https://www.w3.org/WAI/WCAG22/Understanding/",
  },
  /** Quick-reference base, version-keyed. */
  QUICKREF: {
    "2.1": "https://www.w3.org/WAI/WCAG21/quickref/",
    "2.2": "https://www.w3.org/WAI/WCAG22/quickref/",
  },
} as const;

// ---------------------------------------------------------------------------
// WCAG 2.2 NEW A/AA SUCCESS CRITERIA
// ---------------------------------------------------------------------------
// The six new Level A/AA success criteria introduced in WCAG 2.2 (the three
// AAA additions are described in the /wcag-2-2 page copy but not used by the
// conformance gate). `pdfFormRelevant` marks the ones that can apply to an
// interactive PDF FORM; these are the ones the gate surfaces as "not assessed"
// when a document has form fields (balanced-strict).
//
// SAFE TO CHANGE: Criteria data is locked to the published WCAG 2.2 spec — only
// update if W3C errata change a criterion number, name, level, or slug. Do not
// remove an entry to silence a false positive (the gate already lists these as
// "not assessed", never as failures). Add a future "2.3" set as a new constant
// rather than mutating this one.
// ---------------------------------------------------------------------------
export const WCAG_22_NEW_AA = [
  {
    sc: "2.4.11",
    name: "Focus Not Obscured (Minimum)",
    level: "AA",
    slug: "focus-not-obscured-minimum",
    pdfFormRelevant: false,
  },
  {
    sc: "2.5.7",
    name: "Dragging Movements",
    level: "AA",
    slug: "dragging-movements",
    pdfFormRelevant: false,
  },
  {
    sc: "2.5.8",
    name: "Target Size (Minimum)",
    level: "AA",
    slug: "target-size-minimum",
    pdfFormRelevant: true,
  },
  {
    sc: "3.2.6",
    name: "Consistent Help",
    level: "A",
    slug: "consistent-help",
    pdfFormRelevant: false,
  },
  {
    sc: "3.3.7",
    name: "Redundant Entry",
    level: "A",
    slug: "redundant-entry",
    pdfFormRelevant: true,
  },
  {
    sc: "3.3.8",
    name: "Accessible Authentication (Minimum)",
    level: "AA",
    slug: "accessible-authentication-minimum",
    // A PDF form is not an authentication process — 3.3.8 is about logging
    // in (cognitive function tests). Listing it on every form document sent
    // readers to a criterion with nothing to check (corrected 2026-09-02).
    pdfFormRelevant: false,
  },
] as const;

// ---------------------------------------------------------------------------
// LANDING-PAGE ANNOUNCEMENTS
// ---------------------------------------------------------------------------
// A reusable slot for "what's new" on the landing page. To announce a future
// improvement, PREPEND a new entry (index 0 is rendered). Dismissal is
// permanent per `id` (stored client-side); bump the `id` to re-show.
//
// THE BANNER RULE (owner's instruction, 2026-11-24): the landing-page banner
// shows TWO SENTENCES AT MOST. Every new entry therefore carries two texts:
//
//   summary — what the banner shows. At most two short sentences and at most
//             40 words (aim for 35 or fewer). Date-neutral: never "today" or
//             "this week", because the banner stays up long after the day it
//             was written. Plain language, no version numbers.
//   text    — the full story, shown whole on the /announcements archive.
//
// `textLinks` (optional) turns words of either text into a link to a page of
// this site: the first place each phrase appears.
//
// AnnouncementBanner.test.ts fails the build when the newest entry's banner
// text breaks the rule. An older entry without a `summary` falls back to the
// first ANNOUNCEMENT_BANNER_SENTENCES sentences of its `text` (see below), so
// the two-sentence limit holds either way.
// ---------------------------------------------------------------------------

/**
 * How many sentences of an announcement's full `text` the landing-page banner
 * shows when the entry has no hand-written `summary` — and the most sentences
 * a hand-written `summary` may have.
 *
 * The banner is the first thing on the page; at four sentences (~130 words)
 * it filled the whole first screen of a phone and pushed the tool itself
 * down. The cut is always at a SENTENCE boundary: a half-sentence reads as a
 * rendering bug, and the archive is one click away.
 *
 * SAFE TO CHANGE: With care — the owner's rule is two sentences at most, so
 * 1 or 2 only. The /announcements archive always shows every entry in full
 * and is unaffected. A single very long sentence still shows in full, because
 * there is no earlier boundary to cut at — which is why new entries write a
 * `summary` instead of relying on the cut.
 */
export const ANNOUNCEMENT_BANNER_SENTENCES = 2;

/**
 * The most words the newest entry's banner text may have (its `summary`, or
 * the cut opening of its `text` when it has none). Enforced by
 * AnnouncementBanner.test.ts.
 *
 * SAFE TO CHANGE: Downward only — the banner must stay short.
 */
export const ANNOUNCEMENT_BANNER_MAX_WORDS = 40;

export const ANNOUNCEMENTS = [
  {
    id: "hidden-pages-2026-12-23",
    badge: "Scoring",
    summary:
      "Three checks are more accurate, so a few files will score differently. The report now finds whole PDF pages that a screen reader skips without a word.",
    text: "Three checks are more accurate, so a few files will score differently. The report now finds whole PDF pages that a screen reader skips without a word. In a PDF, page numbers and footers are marked as decoration, and sometimes a whole page of text is marked that way by mistake; the report now names those pages. It also notices when a document is written in another alphabet than the language it declares, such as Chinese or Russian text declared as English. And in Excel, white headings are no longer called unreadable when a conditional formatting rule puts a dark color behind them. We compared about 1,400 real documents before and after: four scored differently or had a new problem named, all for hidden pages.",
    linkText: "How each check works",
    linkTo: "/technical-details",
    linkExternal: false,
    date: "December 23, 2026",
  },
  {
    id: "match-report-2026-12-23",
    badge: "New",
    summary:
      "Did someone send you a file and its report? A new page shows whether the report was made for that exact file, and nothing is uploaded.",
    text: "Did someone send you a file and its report? A new page shows whether the report was made for that exact file, and nothing is uploaded. Choose the document and its Text or HTML report, and the page says “Same file” or “Different file”. It is in the About menu, under “Match a report to its file”. Three more things changed. If you check several files at once, you can now download all the reports in one ZIP file. If you fix a file and save it under a new name, the new report offers to show what changed since the last one. And the steps for fixing Word, PowerPoint and Excel files now say what to do on a Mac. Scores do not change.",
    linkText: "Match a report to its file",
    linkTo: "/match-report",
    linkExternal: false,
    date: "December 23, 2026",
  },
  {
    id: "file-fingerprint-2026-12-23",
    badge: "New",
    summary:
      "Every report now shows a file fingerprint: a short code for the exact file that was checked. It shows whether a file and its report belong together.",
    text: "Every report now shows a file fingerprint: a short code for the exact file that was checked. It shows whether a file and its report belong together. The fingerprint is under the file name, and it is in every download. If someone sends you a file and its report, check the file here and compare the two codes. If they are the same, the report was made for that file. Renaming or emailing a file does not change its fingerprint, but saving it again does, so check the final version of your file and download the report after that. Scores do not change. The fingerprint cannot be turned back into the file.",
    linkText: "What we keep, and for how long",
    linkTo: "/data-retention",
    linkExternal: false,
    date: "December 23, 2026",
  },
  {
    id: "download-beside-grade-2026-12-23",
    badge: "New",
    summary:
      "The download is now right beside your grade, so it is easy to keep the report with your file. Text or HTML is suggested, and every format works.",
    text: "The download is now right beside your grade, so it is easy to keep the report with your file. Text or HTML is suggested, and every format works. You may be asked for both, the file and its report, when you submit a file to be published on the web. Three checks also changed. In Word and PowerPoint, a passage correctly marked as being in another language no longer counts against the document. In Excel, words given a hard-to-read color inside a cell are now found, even when the rest of the cell is easy to read. In PDF files, text that has lost its tags is no longer counted as tagged, because a screen reader may skip it. If a document you checked before gets a different grade now, the document has not changed: the check has.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    linkExternal: false,
    date: "December 23, 2026",
  },
  {
    id: "scoring-only-2026-12-23",
    badge: "Changed",
    summary:
      "This tool now does one thing: it checks a file and tells you what to fix. The automatic PDF repair is gone, and several fix steps are clearer.",
    text: "This tool now does one thing: it checks a file and tells you what to fix. The automatic PDF repair is gone, and several fix steps are clearer. The repair often made no difference, and the best place to fix a document is the file it was made from. Scores do not change. If your document has a title that is really a file name, the report now shows you that title and asks you to replace it. The step about words that are really pictures no longer says you can skip it. The printed action plan starts with the fixes and leaves out what is already done. And if your connection drops just as a check finishes, the page can now ask for the result again.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    linkExternal: false,
    date: "December 23, 2026",
  },
  {
    id: "pictures-of-pages-2026-12-22",
    badge: "Changed",
    summary:
      "Scanned pages placed in a Word file, and presentations saved as pictures of their slides, are now recognized as pictures of words. Those files get a lower grade now.",
    text: "Scanned pages placed in a Word file, and presentations saved as pictures of their slides, are now recognized as pictures of words. Those files get a lower grade now. A screen reader cannot read the words in a picture, and a short description cannot stand in for a whole page. PDF files have been checked this way for some time. Photographs, maps and charts in a document that has its own text are not affected, and neither is a full-slide photograph with a title. In Word, the report also points out text lined up in columns with the Tab key or the space bar, because it may be a table a screen reader cannot follow. That note does not change the grade. If a document you checked before gets a lower grade now, the document has not changed: the check has.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    linkExternal: false,
    date: "December 22, 2026",
  },
  {
    id: "hidden-content-2026-12-21",
    badge: "Fixed",
    summary:
      "Word, PowerPoint and Excel files are no longer marked down for hidden content. Word files are no longer marked down for bold list items or large print.",
    text: "Word, PowerPoint and Excel files are no longer marked down for hidden content. Word files are no longer marked down for bold list items or large print. A picture, a table or a note that the author has hidden is not shown to anyone and is not read by a screen reader, so it is now left out of the check, and the report says so. If you show it again, check the file again. In Word, bold items in a real list and bold sentences in a large-print document are no longer mistaken for headings typed by hand. A title typed in large bold text over its own section is still reported, because a screen reader does not announce it as a heading. If a document you checked before gets a higher grade now, the document has not changed: the check has.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    linkExternal: false,
    date: "December 21, 2026",
  },
  {
    id: "scoring-gaps-2026-12-21",
    badge: "Changed",
    summary:
      "Three kinds of problem that used to pass are now found: PDF tables without headers, lists typed by hand, and pale text in Word. Some grades may go down.",
    text: "Three kinds of problem that used to pass are now found: PDF tables without headers, lists typed by hand, and pale text in Word. Some grades may go down. In a PDF, one table with headers no longer makes up for others that have none: every table counts. In Word and PowerPoint, a list typed with the Tab key, or with marks such as a large dot, a square, a dash or a tick, is now recognized as typed, so a screen reader does not announce it as a list. In Word, text that is too pale because of its style is now caught, and the report says how to change the style, which fixes every place it is used. If a document you checked before gets a lower grade now, the document has not changed: the check has.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    linkExternal: false,
    date: "December 21, 2026",
  },
  {
    id: "review-fixes-2026-12-21",
    badge: "Fixed",
    summary:
      "A report printed or saved as a PDF from the dark theme is now readable, with every fix named. For a PDF with no tags, adding the tags is now the first fix.",
    text: "A report printed or saved as a PDF from the dark theme is now readable, with every fix named. For a PDF with no tags, adding the tags is now the first fix. The headings, the file name and the counts used to print in white on white paper, and the names of the fixes were missing. Adding tags comes first because the other fixes are made on them. When you choose several files, one that cannot be checked, or is over 25 MB, is now named before anything starts, and the others carry on. A line in the technical report that says something is right no longer carries a cross. An empty file is called empty. A shared link that no longer works now shows a way back. And one visitor who sends many files at once can no longer keep others waiting for a place. No grade changes.",
    linkText: "See the security reviews",
    linkTo: "/security",
    linkExternal: false,
    date: "December 21, 2026",
  },
  {
    id: "security-record-2026-12-18",
    badge: "Changed",
    summary:
      "The security record is easier to read: the 42 security reviews and fixes are listed first, and every other release follows. The home page describes the tool in plainer words.",
    text: "The security record is easier to read: the 42 security reviews and fixes are listed first, and every other release follows. The home page describes the tool in plainer words. The data policy now shows the newest security entry and links to the full record, so that page is about a third of its former size; no entry was removed or reworded. On the home page, the optional PDF repair is described as a first step, because most files still need a person to finish them. On a report, the PDF/UA line now gives the number of rules first.",
    linkText: "See the security reviews",
    linkTo: "/security",
    linkExternal: false,
    date: "December 18, 2026",
  },
  {
    id: "plain-report-2026-12-17",
    badge: "Changed",
    summary:
      "Reports are easier to read. A document with nothing to fix now says it passed the automated checks and that a person still needs to check it, instead of “ready to publish”.",
    text: "Reports are easier to read. A document with nothing to fix now says it passed the automated checks and that a person still needs to check it, instead of “ready to publish”. The two ways to read a report are called Simple and Technical, and the button for saving one says Download. The Simple view counts in fixes only; the WCAG criteria are in the technical report. A required fix that is small is marked “Minor”, and the report now says that Minor means smaller, not optional. Word and Excel reports no longer say there are no form fields when there are. Advice about checks the tool did not make now fits the kind of file. The printed steps and the personal checklist now list the WCAG 2.2 criteria that apply, which are not part of the grade. No grade changes.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    linkExternal: false,
    date: "December 17, 2026",
  },
  {
    id: "report-tour-2026-12-17",
    badge: "New",
    summary:
      "Every report now has a guided tour, and so does the sample report. A few short stops show how to read it, from the grade to what a person still has to check.",
    text: "Every report now has a guided tour, and so does the sample report. A few short stops show how to read it, from the grade to what a person still has to check. After checking a file, choose “Take a tour of this report” near the top: the tour runs on your own results, and a part your report does not have is left out. It never starts by itself, works from the keyboard, and can be left at any point. Also new: “Copy link to this report”, near the top, saves your report and copies a link you can send. Nothing is saved until you press it. And the technical details now list what this service does not trust.",
    textLinks: [{ phrase: "sample report", to: "/sample-report" }],
    linkText: "Take the tour",
    linkTo: "/sample-report?tour=start",
    linkExternal: false,
    date: "December 17, 2026",
  },
  {
    id: "pptx-empty-text-box-2026-12-08",
    badge: "Changed",
    summary:
      "On a PowerPoint slide, an empty text box with a fill or an outline now counts as an object with no description. The report says where it is and how to fix it.",
    text: "On a PowerPoint slide, an empty text box with a fill or an outline now counts as an object with no description. The report says where it is and how to fix it. People who see the slide see a box; a screen reader finds an object with no text and no description. The fix is usually to delete the box, to type in it, or to mark it as decorative. An empty text box with no fill and no outline paints nothing and is still left out. Excel has worked this way since December 7. A deck checked again may grade differently, and the report says why.",
    linkText: "Check a document",
    linkTo: "/",
    linkExternal: false,
    wcagRefs: [{ sc: "1.1.1", name: "Non-text Content", slug: "non-text-content" }],
    date: "December 8, 2026",
  },
  {
    id: "excel-hidden-and-boxes-2026-12-07",
    badge: "Changed",
    summary:
      "Two Excel rules changed. Text in a hidden row or column no longer counts against contrast, and an empty text box with a fill or an outline now always counts.",
    text: "Two Excel rules changed. Text in a hidden row or column no longer counts against contrast, and an empty text box with a fill or an outline now always counts. The first: text in a hidden row or column is shown to nobody, so there is nothing whose contrast a person could judge. Hiding the unused parts of a form is now a fix the checker accepts, as it always has for a hidden sheet. The second: an empty text box used to be counted or not according to a mark inside the file that nobody can see, so two forms that look alike could get different grades. A box that draws a fill or an outline now counts, like the rectangle it looks like; one that draws nothing is still left out. A workbook checked again may grade differently, and the report says why.",
    linkText: "Check a document",
    linkTo: "/",
    linkExternal: false,
    wcagRefs: [
      { sc: "1.4.3", name: "Contrast (Minimum)", slug: "contrast-minimum" },
      { sc: "1.1.1", name: "Non-text Content", slug: "non-text-content" },
    ],
    date: "December 7, 2026",
  },
  {
    id: "excel-forms-2026-12-07",
    badge: "New",
    summary:
      "An Excel report now says where text that is too faint to read is: the sheet and the cells. An empty text box left for people to type in is now called one, with the right fix.",
    text: "An Excel report now says where text that is too faint to read is: the sheet and the cells. An empty text box left for people to type in is now called one, with the right fix. Both came from a real budget form. It had cells of white text on a white fill, to blank out parts of the form not in use: people who see the sheet see nothing there, and a screen reader reads every cell aloud. The report used to give only a count; it now names each sheet, the first cells, how many there are and the two colours. The form also had an empty text box under each label for the applicant to type in. The report used to call each one a drawn shape and suggest marking it decorative. It now says what it is and that a cell should take its place, because a person moving through the cells with a keyboard does not reach a floating box. No grade changes.",
    linkText: "Check a document",
    linkTo: "/",
    linkExternal: false,
    wcagRefs: [
      { sc: "1.4.3", name: "Contrast (Minimum)", slug: "contrast-minimum" },
      { sc: "1.1.1", name: "Non-text Content", slug: "non-text-content" },
    ],
    date: "December 7, 2026",
  },
  {
    id: "fresh-visit-2026-12-07",
    badge: "Fixed",
    summary:
      "Every visit now starts with an empty page. A report from an earlier visit is no longer shown again when a closed tab is reopened.",
    text: "Every visit now starts with an empty page. A report from an earlier visit is no longer shown again when a closed tab is reopened. The page keeps the report you are looking at in your own browser, in that one tab, so that a reload does not lose it. A browser gives that back to a tab it reopens, so a report you had finished with could appear again later, in your browser only. Nobody else could see it. The page now removes it when the tab has been away from this site for more than one minute: one report or a whole batch. A reload, or a short look at the Status page, still keeps your report.",
    linkText: "What your browser keeps",
    linkTo: "/data-retention#stored",
    linkExternal: false,
    wcagRefs: [],
    date: "December 7, 2026",
  },
  {
    id: "full-review-2026-12-04",
    badge: "Fixed",
    summary:
      "Seven independent reviews tried to break this service, and what they found is fixed. Some documents a screen reader cannot use were being graded A; a document checked again may now grade lower, and the report says why.",
    text: 'On December 4 this service was reviewed from seven sides at once: its grading, its security, its privacy promises, its own website, its tests, and the way it is run. The reviewers were asked to find what is wrong, not to confirm that it works. Grading: a PDF could be graded A although a screen reader could read almost none of it — when all its text was marked as decoration, when its tags had been cut loose by a later save, or when it was a scan with each page labelled as a figure. Each of these is now caught. Image descriptions that Office writes by itself ("A picture containing text. Description automatically generated") no longer count as descriptions, and neither do placeholders such as "x" or a camera\'s file name. A document with nothing in it is now refused instead of graded. In our test set of real documents, 22 changed score and 12 changed grade; a re-checked document may read lower than before, and the report names the reason. One rule was relaxed: a single letterhead line above the first heading of a Word document is not an unmarked heading. Privacy: while checking a PDF, one of the tools was leaving pieces of it in a shared folder on the server, where they stayed if the check was cut short. They now go to a private folder that is emptied after every check. The data policy has been corrected where it said more than was true. Security: one visitor could keep everyone else waiting; each visitor\'s documents are now checked one at a time, so that cannot happen. The site itself: colours that were too faint in light mode, pages that scrolled sideways on a phone, and three links that no longer worked are fixed.',
    linkText: "Security review log",
    linkTo: "/data-retention#security-audits",
    linkExternal: false,
    wcagRefs: [
      { sc: "1.1.1", name: "Non-text Content", slug: "non-text-content" },
      { sc: "1.3.1", name: "Info and Relationships", slug: "info-and-relationships" },
      { sc: "1.4.3", name: "Contrast (Minimum)", slug: "contrast-minimum" },
      { sc: "1.4.10", name: "Reflow", slug: "reflow" },
    ],
    date: "December 4, 2026",
  },
  {
    id: "office-places-2026-12-03",
    badge: "New",
    summary:
      "Word, PowerPoint and Excel reports now show where each image, table and link that needs fixing is.",
    text: "A report on a Word, PowerPoint or Excel file used to say, for example, that 4 images are missing alt text, and leave you to find them. It now lists each one the way the program shows it: in PowerPoint, the slide and the picture's name (\"Slide 4 · Picture 3\"); in Excel, the sheet and the cell it sits at, and a table by its name and cells; in Word, the heading it sits under, or \"in the header\", and the picture's name. The same goes for tables with no header row and links with no text. The names are the ones in the program's Selection Pane (Home → Arrange → Selection Pane). No document's score changed. Also new: the sample report is up to date, and every part of a report was checked again with an automated accessibility test in both light and dark modes, with five small fixes.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    linkExternal: false,
    wcagRefs: [
      { sc: "1.1.1", name: "Non-text Content", slug: "non-text-content" },
      { sc: "1.3.1", name: "Info and Relationships", slug: "info-and-relationships" },
      { sc: "4.1.2", name: "Name, Role, Value", slug: "name-role-value" },
    ],
    date: "December 3, 2026",
  },
  {
    id: "fixes-and-tweaks-2026-12-03",
    badge: "Fixed",
    summary:
      "Two ways a picture could slip past the image check are closed, and several smaller things are tidied up.",
    text: "A small icon, under 50 pixels, was skipped as a spacer even when the document drew it large on the page; it is now counted as a picture that needs a description, while a one-colour pixel stretched into a background band still is not. A rare numbering clash between a page and content embedded in it could make a picture look as if it were in the tags when it was not; that is fixed too. Neither changed the score of any of our test documents. Also fixed: the numbers on the Can I trust this? page show their commas (1,018, not 1018); the printable checklist ignores damaged entries in very old saved reports instead of doing nothing; a report of a document with thousands of faulty tables names the first 25 of each kind and counts the rest, so it can always be produced; and the tests no longer write into the development copy of the database.",
    linkText: "Security review log",
    linkTo: "/data-retention#security-audits",
    linkExternal: false,
    wcagRefs: [{ sc: "1.1.1", name: "Non-text Content", slug: "non-text-content" }],
    date: "December 3, 2026",
  },
  {
    id: "tables-placed-2026-12-03",
    badge: "New",
    summary:
      "A PDF report now shows where each table with a problem is: its page, which table it is, and which rows need fixing.",
    text: "A PDF report used to say only that, for example, Table 3 has no header cells, or that its rows span different numbers of columns, and you had to count the document's tables, then the rows. It now gives the table's page, which table it is counting in reading order, and its size; for rows of uneven width it names each row that differs from the rest, with its page. This works alongside the places already shown for header cells and images. No document's score changed.",
    linkText: "Check a document",
    linkTo: "/",
    linkExternal: false,
    wcagRefs: [{ sc: "1.3.1", name: "Info and Relationships", slug: "info-and-relationships" }],
    date: "December 3, 2026",
  },
  {
    id: "images-placed-2026-12-03",
    badge: "New",
    summary:
      "A PDF report now shows where each image that needs a description is: its page, and where on the page.",
    text: "A PDF report used to say only that, for example, Image 7 has no description, and you had to open every image's settings to find Image 7. It now gives each one's page, which picture it is on that page counting from the top, and where on the page it sits, with a small drawing of the page. Pictures tagged as part of a paragraph or a table cell, with no description, are now counted too: a screen reader reaches them and has nothing to read. Four of our test reports lost image points for this, and no overall grade changed. Also new: a printable checklist of the checks only a person can make, with a box to tick for each and a place to sign; a long PDF now shows which page is being read while you wait; and the image findings are written in plain words.",
    linkText: "Check a document",
    linkTo: "/",
    linkExternal: false,
    wcagRefs: [{ sc: "1.1.1", name: "Non-text Content", slug: "non-text-content" }],
    date: "December 3, 2026",
  },
  {
    id: "recheck-now-first-2026-12-02",
    badge: "Clearer",
    summary:
      "When you check a document again, the new grade is now shown first, on the left, and the earlier one beside it.",
    text: "Checking a fixed document again shows how it compares with the earlier check. The earlier grade used to come first, on the left, so a reader going left to right saw the old grade and took it for the result. Now the grade for the document as it is now comes first, and the earlier one is beside it; the table of checks lists Now before Earlier in the same way. Also fixed: the See all 255 link under the trap documents on the home page opened the Can I trust this? page without opening the list of trap documents. It now opens the list. No document's score changed.",
    linkText: "Check a document",
    linkTo: "/",
    linkExternal: false,
    wcagRefs: [],
    date: "December 2, 2026",
  },
  {
    id: "dependency-release-2026-12-02",
    badge: "Security",
    text: "A security update of third-party software. On December 2, 22 warnings were published about software this tool is built with, and all 22 are fixed in this release. Most concern a tool that is used only while the site is being built, and never sees a file you upload. One concerns the program that reads Word, PowerPoint and Excel files; it was updated, and all 135 of our test documents in those formats score exactly as they did before. Nothing about how your files are checked or handled has changed, and no score changes.",
    linkText: "Security review log",
    linkTo: "/data-retention#security-audits",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "December 2, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "table-cell-location-2026-12-01",
    badge: "New",
    summary:
      "When a table's header cell needs fixing, the report now shows exactly where: the page, row and column, with a small map.",
    text: "A PDF report used to say that a header cell in a table had no direction (Scope), and not which one. In a long table that meant opening every cell. The report now has a box called Where to fix it, above the steps: the page, the table, the row and the column, the cell's own words, what to set its Scope to when its position settles that, and a small drawing of the table with the cell marked. The fix steps, the printed plan and the exported reports name the same cell. Tables are numbered in the order you read them; before, the number could point to a different table. If some cells in the table are already set, the steps no longer send you back to Word, because exporting again would undo them. No document's score changed. A saved report can now quote these header cells, and the data-retention policy says so.",
    linkText: "Check a document",
    linkTo: "/",
    linkExternal: false,
    wcagRefs: [{ sc: "1.3.1", name: "Info and Relationships", slug: "info-and-relationships" }],
    date: "December 1, 2026",
  },
  {
    id: "live-check-count-2026-12-01",
    badge: "New",
    summary:
      "The count of documents checked on the home page is now live and matches the status page.",
    text: "The number of documents checked is now read live from the same place on the home page, the status page and the Can I trust this? page, with the time it was read. If it cannot be read, the page says so instead of showing an older number. The same document checked again counts again. Records are still deleted after 365 days; the total keeps no file name and no fingerprint. The data-retention policy has been updated to say this. The About this tool page also has a button that checks for the latest update.",
    linkText: "See the status page",
    linkTo: "/status?html",
    /** A server route, not a Vue page: a full-page load. */
    linkExternal: true,
    wcagRefs: [],
    date: "December 1, 2026",
  },
  {
    id: "feedback-reply-address-2026-11-30",
    badge: "New",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "You can now report an issue or request a feature from the About menu. Leave an email address only if you want a response.",
    text: "The forms for reporting an issue and requesting a feature now have a place for your email address. It is optional, and is there only if you want a response. When the forms were added they did not ask for one. If you give an address it is sent with your message to the people who run this tool, and used only to answer you. This service does not store it or write it to a log, and it is not saved in your browser with the rest of what you typed. The email provider that carries the message keeps its copy for 30 days. You still see everything that will be sent before you send it. The data-retention policy has been updated to say this.",
    linkText: "Report an issue",
    linkTo: "/report-issue",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 30, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "about-menu-feedback-2026-11-30",
    badge: "New",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "You can now report an issue or request a feature from the new About menu. The forms ask for no name and no email address.",
    text: "The header has a new About menu. From it you can read about this tool, report an issue, request a feature and open the status page, which has moved there from the top row. If a newer version is released while you have a page open, the menu says so and lets you reload when you are ready. It asks first if you have an audit or a report open. The two forms send an email to the people who run this tool. They ask for no name and no email address, so there is no reply. Before anything is sent you see the words that will go, and you can leave out the technical details, such as your browser and screen size. Your document, its name and its report are never added. Until now this service sent no email, so the data-retention policy has been updated to say what this email holds, who carries it and how long they keep it. Before release the feature was reviewed, and then attacked on purpose, by separate security reviewers, and the defects found were fixed. The email itself says that an unidentified visitor wrote it.",
    linkText: "Report an issue",
    linkTo: "/report-issue",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 30, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "verapdf-1-30-4-2026-11-30",
    badge: "Updated",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "veraPDF, the independent program that checks every PDF against PDF/UA and WCAG, has been updated to its current version. Grades are not affected.",
    text: "veraPDF, the independent program that gives a second opinion on every PDF report, has been updated on this server from version 1.30.1 to 1.30.4. The newer versions include security fixes for how documents are read, and corrections to some of its checks. Before the update, both versions were run on 110 PDFs and the results compared: the PDF/UA results were identical for 108 of them and the WCAG machine checks for 109. One older test file that used to pass the WCAG machine checks now fails one of them. We examined it and the new version is right: a required entry is missing from the file, and the older version did not notice. If a PDF you checked before now shows a new veraPDF finding, this may be why. Grades are not affected, because veraPDF's result is shown beside the grade and is never part of it.",
    linkText: "View the status page",
    linkTo: "/status?html",
    /** /status is a server route, so a full page load. */
    linkExternal: true,
    wcagRefs: [],
    date: "November 30, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "retention-and-security-review-2026-11-30",
    badge: "Reviewed",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "The data-retention policy was checked line by line against the software, and the whole service was put through a security review. Every finding is fixed, and both reviews are written up in full.",
    text: "Two reviews were carried out together. The first checked every statement in the data-retention policy against what the software actually does. It found four limits the software did not strictly keep, and each now holds: a repaired PDF that was never downloaded could stay on the server up to 35 minutes instead of 30, and is now deleted at 30; a finished report nobody collected could stay in memory past its 10 minutes on a quiet server, and a timer now removes it; two kinds of safety copy of the database had no time limit, and are now deleted after 5 days; and a record deleted on schedule left traces inside the database file, which is now overwritten. Less is stored than before: the note kept when a repair step fails is shorter and no longer carries server folder paths, and an address is stored without any sign-in details written into it. The policy also now lists four things it had left out — the hosting provider's whole-disk backups of the server (taken daily, each kept 7 days), the service's process log, the database's safety copies, and the two small preferences this site keeps in your own browser — and corrects several descriptions that had gone out of date. The second review attacked the service the way an outsider would. It found ways to make the service unavailable for everyone: uploads sent very slowly could hold every place in the queue, large requests could fill the server's memory before any limit counted them, and a small file built for the purpose could make an analysis tool use gigabytes of memory or disk. All are closed, each with a test that fails if the problem comes back. No stored data was exposed by any of them, and nothing about how documents are scored has changed. The policy's change log and the security page list every finding beside its fix.",
    linkText: "Read what changed in the policy",
    linkTo: "/data-retention#change-log",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 30, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "report-accessibility-2026-11-26",
    badge: "Fixed",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "Reports are easier to move around with a screen reader, and every part of a report is readable in light mode.",
    text: "An accessibility checker found places where this tool's own reports fell short, and they are fixed. The verdict at the top of a report, the WCAG verdict box, each step of the fix plan and each item to check by hand are now real headings, so a screen reader can jump straight to them. The download buttons under a report now have spoken names that start with the words on them, so voice control finds them. In light mode, the Detailed view showed some scores, grade words and severity labels in colours too pale to read on a white background; they now use darker colours. Every report — PDF, Word, PowerPoint and Excel, in both views and both themes — was rechecked afterwards with no problems found. Nothing about how documents are scored has changed.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 26, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "upload-only-2026-11-25",
    badge: "Changed",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "This tool checks uploaded files only. The box for checking a document by its link has been removed.",
    text: "This tool checks uploaded files only. For a short time today the home page had a box for checking a document by pasting its link, and for part of that time it accepted a link to any public website. We removed it the same day. A box that accepts any web address gives people a way to try to misuse the server, and uploading a file does the same job without that risk. If you have a link to a document, download it to your computer or phone and drop it in the upload box. Before the box was removed, the feature was reviewed by a separate security reviewer. The review found no serious problem and ten smaller ones, and all ten were fixed before the decision to remove it. Several of those fixes protect other parts of the tool and have been kept. The full record is on the Security page.",
    linkText: "Read the security reviews",
    linkTo: "/security",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 25, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "security-page-2026-11-25",
    badge: "New",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "A new Security page lists every security review of this tool, with each finding beside its fix.",
    text: "There is a new Security page, linked at the bottom of every page. It lists every security review of this tool, newest first, with each finding beside the fix that closed it. The newest review is shown open, and you can open any earlier one.",
    linkText: "Read the security reviews",
    linkTo: "/security",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 25, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "live-numbers-data-policy-2026-11-25",
    badge: "New",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "The home page now shows how many documents this tool has checked and how it is tested. A Data policy link is at the top of every page.",
    text: "The home page now shows three numbers under What This Tool Does: how many documents this tool has checked so far, how many tests the software runs on itself before every release, and how many trap documents (files built to fool the checker) it judges correctly. The first number is live. A Data policy link is now at the top of every page, so it is easy to find out what happens to a file you upload. FAQs moved to the end of the top menu because it opens a different site. Also from today: report colors read like a traffic light (red, yellow, green), a Start over button sits above every report, and the summary you can copy into an AI assistant lists every issue.",
    linkText: "Read the data policy",
    linkTo: "/data-retention",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 25, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "severity-colours-start-over-2026-11-25",
    badge: "Improved",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "Report colors now read like a traffic light: red for critical, yellow for moderate and minor, green for nothing to fix. A Start over button sits above every report.",
    text: "Report colors now read like a traffic light. Critical issues are red, moderate issues are gold, minor issues are a paler yellow, and a category with nothing to fix is green. Minor issues used to be blue, which did not fit the pattern. A Start over button now sits above every report, so there is a clear way to go back and check another file. We also fixed a display problem for people who use the light theme: on shared reports and the sample report, some colors were hard to read against the white background. Also new today: the summary you can copy into an AI assistant lists every issue in the report, not only the most serious ones, and says what passed and what this tool could not check.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 25, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "ai-text-every-issue-2026-11-25",
    badge: "Improved",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "The summary you can copy into an AI assistant now lists every issue in the report, not only the most serious ones. It also says what passed and what this tool could not check.",
    text: "The summary you can copy into an AI assistant (For Use with AI Assistants, at the end of a report) now lists every issue the report found. Before, it counted only Critical and Moderate categories, and a Minor category could be left out. It now lists the failing categories from most to least serious, then any category that lost points without failing WCAG 2.1, then the categories that lost no points, and finally what this tool could not check, such as color contrast in a PDF. It also asks the assistant to say what it was able to see in your file, because many assistants can read a document's text but not its tags. One more change: in Where the points went, a category with nothing to fix is now drawn in green. It was grey, which looked as if it had not been scored.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 25, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "new-look-verdict-first-2026-11-25",
    badge: "New",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "The site has a new look. Reports now open with the answer — whether the file is ready to publish and how many fixes it needs — then the fix list.",
    text: "The site has a new look, and the report has been rearranged so the most important things come first. A report now opens with the answer in large type — for example, Not ready to publish — and one plain sentence saying how many fixes are needed. The list of what to fix comes next, in order, with a Show how button on each step. Beside it, Where the points went shows each category's score, the ones with something to fix first, each linked to its fix. After the fixes there is one section for the checks only a person can do, and the reference material — best practices, details about the document, the technical report — is folded into rows you can open. Nothing about scoring changed: the same file gets the same grade as before. Also new: on a phone the links at the top fold into a Menu button, a Technical link joins the top of every page, links inside text are now underlined so they do not rely on color, and several pieces of text that were hard to read in light mode have been fixed.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 25, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "whole-app-review-2026-11-24",
    badge: "New",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "You can now check up to 25 files at once, and see what changed when you re-check a fixed file. A sample report shows what you get before you upload anything.",
    text: "A review of the whole site, and what came out of it. New: you can check up to 25 files at once and download a summary of the batch as a spreadsheet (CSV); (checking a document by its link was also added here, and was removed on November 25); when you upload a fixed file again under the same name, the report shows what changed, check by check; and a sample report shows what you get before you upload anything. Fixed: an interrupted download of a repaired PDF can now be tried again, because the file is deleted when the download finishes rather than when it starts; repairing one file from a batch can no longer carry another file's title; a password-protected PDF is now reported as password-protected in every case; and the repair page now tells screen-reader users what is happening at each step. Easier to use: this banner is now two sentences at most, the page has a skip link, printed reports no longer include the site's header and footer, and the count on each report now says exactly how many scored checks passed. For people who automate: every error from the service now carries a stable code, the service describes itself at /api/openapi.json, and the command-line checker can gate a build on a score. No document's score changed.",
    linkText: "See a sample report",
    linkTo: "/sample-report",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 24, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "todays-review-summary-2026-11-18",
    badge: "Improved",
    /** What the landing-page banner shows — two sentences at most, see THE
     *  BANNER RULE above. The full story is `text`, shown on /announcements. */
    summary:
      "Fix steps were checked again against Microsoft's and Adobe's help pages, and scoring is stricter where it was too generous. Automatic repair now asks for the document's title and language.",
    text: "Today's review, in one place: every fix step was checked again against Microsoft's and Adobe's own help pages, and the wrong ones are corrected. Scoring is stricter where it was too generous: hiding pictures no longer raises a PDF's grade, two Excel checks that never checked anything no longer count, and findings based on how text looks are marked \"Likely, please verify\". Automatic repair now asks for the document's title and language, and every finding from a full security review is fixed. Separately, the web-page check, a service for automated tools through the privileged API rather than part of this site, had stopped working for about a week and is fixed. Each change is described in full in the updates below.",
    // No link of its own: it pointed at /announcements, which the banner's
    // "Read the full update" and "See all updates" links already reach.
    linkText: "",
    linkTo: "",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 18, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "scoring-honesty-2026-11-18",
    badge: "Scoring",
    text: 'Three scoring changes. A PDF that hides all its pictures as decoration, in a document whose tags hold no content, no longer scores better than one left untagged; the report explains why. Two Excel checks that gave full marks without checking anything (sheet names, and data kept in plain cells) are now reported but not counted. And problems the checker finds from how text looks, such as bold lines that look like headings, are now marked "Likely, please verify" so a person can confirm them. A few scores change; most do not.',
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 18, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "repair-title-and-grade-notes-2026-11-18",
    badge: "Improved",
    text: 'Three changes from today\'s review. Automatic repair now asks for the document\'s title and language and writes them into the repaired PDF, because a missing title or language is the most common problem we see, and it throws away any repair that makes even one part of the report worse. A B grade now reads "Almost there" instead of "Good", because every B still has at least one problem to fix before publishing. And each report says, under the grade, what that kind of file\'s grade includes: color contrast is checked in Word, PowerPoint and Excel files, but not in PDFs. No score changes.',
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 18, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "security-review-2026-11-18",
    badge: "Security",
    text: "A full security review of the tool, done the way an attacker would try to break it. It found no way to take over the server, see anyone else's files, or plant harmful content in a report. It did find ways someone could slow the service down or briefly interrupt it, for example with a specially built file. Those are fixed. Nothing about how your files are checked or handled has changed, and no score changes.",
    linkText: "Security review log",
    linkTo: "/data-retention#security-audits",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 18, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "review-2026-11-18",
    badge: "Fixed",
    text: "Today's review of the tool. Every menu path in the fix steps was checked again against Microsoft's and Adobe's own help pages, and the wrong ones are corrected: Excel was told to use a language setting it does not have, and PowerPoint's advice on reading order would have made a slide's title read last instead of first. A few Acrobat steps gave only the older Acrobat's menus. The note on each set of steps now covers PowerPoint and Excel and says where a Mac differs. The data retention policy was also checked against the software and brought up to date: it now says that a saved report can quote slide titles, sheet names and heading text, and how long a file can wait in the queue for automatic repair. Nothing new is collected or kept, and no score or grade changes.",
    linkText: "Read the policy's change log",
    linkTo: "/data-retention#change-log",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 18, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "report-marks-2026-11-17",
    badge: "Fixed",
    text: 'A correction to the report you can download as a web page. It chose the tick or cross beside each line by looking for words such as "found" or "all", so some lines describing real problems were shown with a green tick. It now marks every line the same way the report on screen does. On screen, a line counting the headings a document does have is no longer shown with a cross. No score or grade changes.',
    linkText: "",
    linkTo: "",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 17, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "powerpoint-shades-2026-11-16",
    badge: "Scoring",
    text: 'In PowerPoint, text in a lighter or darker shade of a color, or sitting on a background in one, is now checked for contrast. PowerPoint lets you pick shades such as "Darker 25%" of a theme color, and the checker used to skip that text because it would not guess at the color. The shade can be calculated exactly enough to judge, and the result was compared with the shades PowerPoint itself shows. Some presentations will now report contrast problems that were always there: in our test set, one slide with red text on a dark navy background is now flagged. That presentation\'s letter grade did not change, and no other real document changed. Text on a picture or a gradient is still left for you to check by eye, and the report says how much.',
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 16, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "dependency-release-2026-11-16",
    badge: "Security",
    text: "A routine update of third-party software. It closes the one remaining warning from our regular check, which concerned a tool used only while the software is being developed on a developer's own computer. The public site does not run that tool and was never affected. Nothing about how your files are checked or handled has changed, and no score changes.",
    linkText: "Security review log",
    linkTo: "/data-retention#security-audits",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 16, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "pdf-fix-steps-for-the-right-program-2026-11-16",
    badge: "Fixed",
    text: "Two corrections to the fix steps a PDF report gives. First, a PDF can have a title and still be set to show its file name, so the file name is what a screen reader announces. The checker found this correctly, but the report then told you to give the document a title and set its language, both already done, and suggested a fix that would have changed nothing. It now gives the one setting that fixes it. Second, reports on PDFs gave instructions for Microsoft Word even when the PDF records that it was made from PowerPoint or Excel; they now give that program's steps. No score changes because of either.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 16, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "see-through-panels-and-word-bold-starts-2026-11-16",
    badge: "Scoring",
    text: "Two changes to what the checker measures. First, in PowerPoint, text sitting on a see-through panel is now checked for contrast. Designers often put text on a lightly tinted box, and the checker used to skip that text because the box is partly transparent. Where the box sits on one plain color, the color a reader actually sees can be worked out exactly, so the text is checked against it; a link on a tinted panel on a real flyer turned out to be too faint to read comfortably, and is now reported. Where the box sits on a picture or a gradient, the text is still left for you to check by eye, and the report says how much. Second, in Word, a sentence that begins with a few bold words is no longer mistaken for a heading made by hand. The whole line has to be bold, the same correction PowerPoint received earlier today. In our test set no real document's score or letter grade changed.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 16, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "powerpoint-headings-and-unchecked-contrast-2026-11-16",
    badge: "Fixed",
    text: "Three corrections to PowerPoint reports, found by checking one flyer by hand. First, on a slide with no title the checker looks for a heading typed into an ordinary text box, and it was accepting any text box with a few bold words in it. A bullet that begins in bold could be called a heading, and two of them could fail a presentation. The whole line must now be set as a heading, and where a slide has several candidates the largest is the one named. Second, the color contrast check now says how much text it could not check. Text on a see-through panel, a picture or a gradient cannot be judged automatically, and the report used to say everything it checked had passed without mentioning what it skipped. It now counts the skipped text, in PowerPoint and in Excel, and asks you to check it by eye. Third, a PowerPoint file has a title in its properties, which is required, and each slide can have its own title, which is recommended. The report called both simply the title; each finding now says which one it means. In our test set no score and no letter grade changed.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 16, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "wrapped-and-bold-headings-2026-11-12",
    badge: "Fixed",
    text: "Two mistakes in how the checker finds headings in a PDF are fixed. First, a title that ran onto two or three lines was counted as two or three separate section headings, so a one-page flyer with a title and no sections was told it had unmarked sections and failed for them. A heading that wraps is now counted once. Second, the checker looks for section headings that are set in bold at the same size as the text around them, which is how Word sets headings in most reports, and it had never actually found any: it was checking which text was bold before the fonts had loaded. That is repaired, so some reports will now show section headings that are marked as ordinary paragraphs, correctly. In our test set seven reports are affected; three lose a few points and none changes its letter grade. Bold names, bulleted lists and table labels are not treated as headings. Separately, when a PDF has pictures without descriptions, the report now tells real pictures apart from drawn shapes such as background boxes, and says that a decorative shape should be marked decorative rather than described.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 12, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "unmarked-outline-2026-11-12",
    badge: "Scoring",
    text: "A handful of real headings no longer covers for a document whose sections are otherwise unmarked. Until now, once a document had even one real heading, lines that only look like headings (larger or bold text, not marked as headings) could cost a limited number of points, however many there were. Two long reports whose only real headings were on the cover, with about seventy section titles unmarked, scored better on headings than a short memo with no headings at all. When unmarked section titles outnumber the real headings ten to one, and there are at least ten of them, the headings score is now critical, the same as when no heading is marked. This applies to PDF, Word and PowerPoint alike. In our test set it changes the score of those two reports and no others, and neither changes its letter grade.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 12, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "review-fixes-2026-11-12",
    badge: "Fixed",
    text: "A top-to-bottom review of this tool found places where it could mislead you, and they are fixed. A report no longer says a document “passes” or is “ready to publish” when the same report lists a WCAG 2.1 requirement the document does not meet, on screen or in any download. Word, PowerPoint and Excel files are checked more accurately: a data table placed inside a layout table, an embedded object, and a file made only of scanned pages are no longer missed, while highlighted text, hidden slides, linked text boxes and unused page headers no longer lower a grade wrongly. A drawn shape with no words in it, such as an arrow or a circle, now needs a description or the “Mark as decorative” box in all three programs, where before only Word asked for it. Some grades will change, correctly. A PDF that mixes typed pages with scanned ones now names the pages that look like scans. Behind the scenes, a share link can only be made from a result this service produced, so a result left open in a browser tab from before this update needs the audit run again before it can be shared. Automatic-fix jobs now wait in a short line so heavy use cannot slow the service for everyone, the files from a fix job that fails are deleted on the same schedule as a successful one, and the page says before you click that a fixed PDF can be downloaded once.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 12, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "dependency-security-update-2026-11-12",
    badge: "Security",
    text: "The software this site is built on has been updated to close newly published security warnings: 35 of the 36 found in this month’s review. None of them was a way to stop the service or to read anything from it. One could be seen on the live site and did no harm: a web address written in an unusual way could be answered without one instruction the site normally sends to search engines, on a single page, while the site’s security settings were sent every time. The program that reads Word, PowerPoint and Excel files was among those updated, so every test document was graded again to confirm that no grade changed. The one warning left open concerns a tool used only while the site is being built, has no fix published yet, and is not part of the live site. Nothing about how your documents are checked, stored, or deleted has changed.",
    linkText: "Read the security review log",
    linkTo: "/data-retention#security-audits",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "November 12, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "dependency-security-update-2026-10-26",
    badge: "Security",
    text: "The software this site is built on has been updated to close newly published security flaws. One of them was reachable on the live site: a single specially built request could make the checking service stop until it restarted itself. That is fixed, and a new self-check now sends that exact request before every release. The flaws were in third-party code the service depends on rather than in the accessibility checks themselves, so nothing about how your documents are checked, stored, or deleted has changed. The full technical account is in the security log, and the plain-language version is in section 10 of the data-retention policy.",
    linkText: "Read the security review log",
    linkTo: "/data-retention#security-audits",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 26, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "image-census-2026-10-26",
    badge: "Scoring",
    text: "Pictures in a PDF are now checked one by one. A picture saved with a drop shadow can arrive as a picture plus a separate shadow image inside one described figure, and the shadow was wrongly reported as an untagged picture, enough to lower a grade by a letter. Each picture is now judged by where it actually sits in the document’s structure. That works in both directions: pictures a screen reader can never reach, such as a cover page saved as one big image with no tags, are no longer hidden in documents that have more tagged figures than pictures, so a few documents now score lower, correctly.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 26, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "powerpoint-text-colour-2026-10-06",
    badge: "Scoring",
    text: "PowerPoint text is now checked for contrast in the colour PowerPoint shows it in: most text takes its colour and size from the deck’s design rather than setting its own, and that text was never checked before. Across the real decks in our test set, about half of all text is now checked, up from about 7%; links are judged in the colour PowerPoint draws links in, and highlighted text against its highlight. A colour shaded lighter or darker, or made see-through, is left unchecked rather than guessed at. Separately, a picture “described” only by a label such as “Table (page 30)”, which automatic tagging tools write, now counts as undescribed, so some grades will go down, correctly.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 6, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "producer-shaped-2026-10-06",
    badge: "Scoring",
    text: "A picture whose only “description” is its file name or a placeholder word now counts as undescribed. Some programs write these automatically when the author leaves the description blank: Google Slides and some scripting tools use the file name (“chart.png”), and others write “Picture” or “image 1”. PowerPoint slides are now read the way PowerPoint shows them. Text on a slide that takes its background from the slide master is checked for contrast, and bullets typed by hand where the layout turns bullets off are caught. These came from building test documents the way real programs write them, so some grades will go down, correctly.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 6, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "office-encodings-2026-10-06",
    badge: "Scoring",
    text: "Word, PowerPoint and Excel files are now read the same way whichever program wrote them. A new check writes one document 81 different but equally valid ways and requires the same grade every time. Its first run found seven misreadings, all now fixed. Among them: line breaks in a picture’s description were kept as codes; files saved in the UTF-16 text format were turned away; text marked “not bold” was read as bold, which could invent a typed heading in a Word file or pass faint grey text in a workbook; and a slide hidden with “false” was judged anyway. No grade on any file in the test set changed.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 6, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "pdf-tables-drawn-2026-10-06",
    badge: "Scoring",
    text: "PDF tables are now judged by what they show on the page, as Word tables already are. A table with no header cells and nothing drawn \u2014 no lines, no shading \u2014 is a grid used only to line things up, and is no longer accused of a missing header row; a table drawn with lines still needs its header cells. Reports now also point out table headers that say nothing: a header row that is marked but empty, or an Excel table still headed \u201cColumn1, Column2\u201d. Those notes do not change the grade.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 6, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "word-tables-drawn-2026-10-06",
    badge: "Scoring",
    text: "Word tables are now judged by what they show on the page. A grid with its borders switched off \u2014 how Google Docs and LibreOffice save an invisible table \u2014 or one carrying a table style that draws nothing is a layout grid, not a data table, so it is no longer accused of a missing header row. A data table drawn with lines around each cell, instead of around the whole table, is now checked like any other and needs its header row marked. These came from a new round of test documents for tables, written before any fix.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 6, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "untagged-headings-text-language-2026-10-06",
    badge: "Scoring",
    text: "PDF section titles that look like headings but are tagged as plain text now cost what they always cost in a Word file \u2014 two annual reports that tag only three of their headings had been told \u201cNo issues found\u201d. The check ignores cover pages, letterheads, pull quotes and captions, which look like headings and are not. A language marked on the text itself now counts in Word as it already did in PowerPoint, so a file fixed exactly as this report advises \u2014 select all the text, then set its proofing language \u2014 is no longer told it has no language; in both, the language must cover most of the text. PowerPoint also gets the best-practice check Word has for tables used only to line things up.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 6, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "cross-format-parity-smaller-2026-10-05",
    badge: "Scoring",
    text: "The last small grading differences between file formats are closed. Light-colored text typed onto an Excel spreadsheet\u2019s plain grid is now checked for contrast, as the same text in a Word document always was, and a Word or PowerPoint file whose declared language does not match its text \u2014 a Spanish notice labeled English, for example \u2014 is now flagged, as PDF files already were. A table used only to line things up on a slide is no longer graded as a data table, a damaged file is no longer reported as having no title, and the same share of described images now earns the same score whatever program made the file. A logo in a Word document\u2019s page header still needs a description or a decorative mark, and the report now says where it is and how to mark it.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 5, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "cross-format-parity-2026-10-05",
    badge: "Scoring",
    text: "Three more problems now cost the same whichever program made the file. A list typed by hand instead of made with the Bullets or Numbering buttons no longer drops a Word or PowerPoint file to D \u2014 every word is still there and in order \u2014 so it now costs what an unmarked table does (a C at most). A PowerPoint deck whose section headings are all typed into text boxes, with no slide titles anywhere, now costs what the same headings cost in Word or a PDF. And Word, PowerPoint and Excel titles now get the check PDF titles always had: a title that is a file name or a program\u2019s default \u2014 including PowerPoint\u2019s own \u201cPowerPoint Presentation\u201d \u2014 does not identify the document and costs half the title points.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 5, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "one-title-line-2026-10-05",
    badge: "Scoring",
    text: "A Word memo or notice with one bold title line is no longer graded down for missing headings. One line that looks like a heading is the document\u2019s title; two or more are sections that need real heading styles \u2014 the rule PDF reports have followed since September. Word was taking 70 points for that single title line, so a one-page memo could grade D in Word and A as a PDF, and PowerPoint took a smaller deduction for a lone typed title. All three formats now agree, and a document with two or more unmarked section headings is still flagged.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 5, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "table-header-row-2026-10-05",
    badge: "Scoring",
    text: "A Word table with its Header Row box ticked is no longer reported as having no header row. That box — Table Design → Header Row, ticked by default — is how Microsoft tells authors to mark a table’s header row, and Microsoft’s own accessibility checker accepts it; this tool accepted only Repeat Header Rows, so a correctly built meeting agenda graded D. A table whose header row really is unmarked now costs the same in every format: it used to cap a Word or PowerPoint file at D, a PDF at C, and an Excel workbook at B, and now caps all four at C. Some Word and PowerPoint grades move up, and an Excel workbook with an unmarked table can move from B to C. The advice for PDFs exported from Word is corrected too: Word’s built-in Save as PDF does not write the header directions (Scope) that two-way tables need, so the report no longer suggests that re-exporting will add them.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "October 5, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "server-load-on-status-2026-09-08",
    badge: "New",
    text: "The service status page now shows how hard the server is working. If a document is taking longer than you expect, you can see whether the machine is simply busy \u2014 a large report uses every processor it can get for a minute or so, and the page says plainly that busy is not the same as broken. It shows processor use, memory, and free disk space together, and it publishes numbers only: nothing about the hardware, nothing about any file, and nothing about anyone using the tool.",
    linkText: "Service status",
    linkTo: "/status?html",
    /** /status is a Nitro server route, NOT a Nuxt page \u2014 a router link
     *  would 404, so this is always a full page load. `?html` is explicit
     *  rather than relying on Accept negotiation, mirroring `?json` (the
     *  monitor URL); monitorRouteMethods.test.ts pins both halves. */
    linkExternal: true,
    wcagRefs: [],
    date: "September 8, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "accuses-only-what-it-sees-2026-09-02",
    badge: "Scoring",
    text: "Two accusations are now made only on evidence \u2014 some PDF scores will move up. A PDF with no heading tags is failed for it only when the checker can see section headings painted on the page (larger or bold lines sitting over body text), never on page count alone. And a title is failed as a bare file name only when it really is one: a real title with a download timestamp or underscores glued on names the document and is reported for review instead. A text box exported as a picture is no longer counted as a missing description.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    wcagRefs: [],
    date: "September 2, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "fix-time-estimates-2026-09-01",
    badge: "New",
    text: "Your action plan now says how long each fix should take. Most document fixes are minutes of clicking, not an afternoon — a missing title is about two minutes in Word, nine hand-typed bullets about three — so each step now carries an estimate computed from your own document's counts, and the plan totals them when every step has one (for a typical short document: under 15 minutes). The numbers cover only the mechanical part; judgment work like writing good alt text is labelled, never timed, and a step with no defensible number simply shows none. The printable plan carries the same estimates, so the sheet beside your keyboard answers \u201ccan I do this now?\u201d",
    linkText: "Release notes",
    linkTo: "https://github.com/ICJIA/file-accessibility-audit/blob/main/CHANGELOG.md",
    /** External document — a full page load, never a router link. */
    linkExternal: true,
    wcagRefs: [],
    date: "September 1, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "title-nobody-hears-2026-09-01",
    badge: "Scoring",
    text: "A title nobody hears now counts as half a title \u2014 some PDF scores will move. A PDF can have a perfectly good title and still tell every PDF viewer to show the filename instead; that is what an unset \u201cshow document title\u201d preference does, and for someone using a screen reader the result is the same as having no title at all. The W3C\u2019s own accessibility technique for PDF titles is to switch that preference on, and it is a two-click fix in Acrobat (Document Properties \u2192 Initial View \u2192 Show: Document Title). Until now the report mentioned it as a best practice and charged nothing; a title that is set but hidden now earns half of the title\u2019s points instead of all of them, and the finding tells you exactly where the switch is. Most well-made documents already have it right \u2014 in our reference corpus, 43 of the 47 titled documents did. The same review also fixed accusations in the other direction: a white slide title sitting on a dark banner is no longer misread as white-on-white, a lone typed \u201c1.\u201d is no longer treated as a broken list, and titles stored only in a PDF\u2019s newer metadata block are finally read at all.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "September 1, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "light-mode-contrast-2026-08-31",
    badge: "Fixed",
    text: "Light mode had never been tested, and it was hard to read. This app opens in dark mode, so every automatic check it runs on itself had only ever looked at the dark version \u2014 including the checks behind the claim that both were fine. Switching the default and re-testing found 136 places where text was too faint against its background, most of them on the data-retention page, and one on this page at roughly a quarter of the required contrast. All are fixed, and every page now passes in both appearances. Publishing the number rather than quietly correcting it seemed the only consistent thing to do, given that faint text is one of the things this tool checks other people's documents for.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
  },
  {
    id: "counted-in-your-score-2026-08-31",
    badge: "Fixed",
    text: "The best-practices list no longer says \u201cnot applicable\u201d about something that already cost you points. A reader spotted an annual report with no headings at all showing five \u201cnot applicable\u201d labels about headings \u2014 while the same report scored that document\u2019s heading structure zero and named the rule it broke. That label was the wrong fix, and it was withdrawn the same afternoon: rows about something already graded are now simply gone from the list. Best practices shows only what is genuinely extra credit \u2014 work worth doing that no rule requires \u2014 so nothing in it repeats a point already made in your action plan.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    wcagRefs: [],
    date: "August 31, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "audit-survives-leaving-2026-08-31",
    badge: "Improved",
    text: "Your audit no longer disappears if you click away. Opening the status page, reloading, or following a link while a document was being checked used to cancel it and make you upload the file all over again. It does not any more: the check runs on our server rather than in your browser, and this page now remembers which one is yours, so coming back picks it up where it left off \u2014 and if it finished while you were gone, the report is simply waiting. A report you have already read is kept the same way for the rest of your visit. Because of that, the warning about leaving mid-audit now appears only when leaving really would lose something, such as a batch of several files. Everything remembered is kept in your own browser, cleared when you close the tab, and never sent anywhere; the data-retention page lists exactly what it is.",
    linkText: "What your browser keeps (data retention, \u00a7 8)",
    linkTo: "/data-retention#stored",
    wcagRefs: [],
    date: "August 31, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "deductions-name-the-rule-2026-08-31",
    badge: "Changed",
    text: "Three checks stopped taking points for things this tool could not tie to the law. The biggest affects Word, PowerPoint and Excel files with vague link text: a document with two \u201cclick here\u201d links used to lose its entire Link Quality score and be capped at a D, even though the rule behind it, WCAG 2.4.4, lets the sentence around a link supply its purpose \u2014 something no automated check can judge. Vague link text is still reported in full, with the links listed, but it no longer changes your grade. A link with no text at all does still count, because a link with no text has no name for a screen reader to announce, and WCAG 4.1.2 requires one. A PowerPoint slide whose title is not the first thing read on the slide is likewise now reported rather than counted. If one of these applies to your document, it may score higher than it did before.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    // STANDING RULE (user, 2026-08-31): copy that names a criterion must let
    // the reader reach the rule. Announcements render as plain text, so the
    // references travel beside the text as data and both surfaces link them.
    wcagRefs: [
      { sc: "2.4.4", name: "Link Purpose (In Context)", slug: "link-purpose-in-context" },
      { sc: "4.1.2", name: "Name, Role, Value", slug: "name-role-value" },
    ],
    date: "August 31, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "wcag-21-named-everywhere-2026-08-31",
    badge: "Changed",
    text: "Reports now name WCAG 2.1 everywhere. That is the version ADA Title II and the Illinois IITAA both require, and the only version that has moved a grade here since the legal-only scoring change — but some labels and links still said 2.1's successor, so a report could state one standard and link to another. WCAG 2.2 still exists and What's new in WCAG 2.2 still explains what it adds; nothing it adds is counted. Two smaller additions: the font check now lists every font in the document and whether it is embedded, rather than only saying whether they all are; and every practice the checker could not examine now carries an icon explaining why it was not checked and what would settle it, beginning with the fact that nothing is wrong with your document.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    wcagRefs: [],
    date: "August 31, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "empty-headings-scored-2026-08-31",
    badge: "Changed",
    text: "Word documents now lose points for heading styles applied to blank lines. A heading style on an empty line puts a section in the outline that has no content in it, so someone moving through the document by heading lands on silence — it is counted as a WCAG 1.3.1 failure, with its own fix step. The same defect in a PDF is still reported without being counted, because there the evidence is an estimate rather than a certainty, and the report says so on the row. Every practice that could not be checked now carries an information icon explaining why, and each explanation begins by saying that nothing is wrong with your document. Alongside these, an audit of every claim the reports make about the standards corrected the ADA Title II compliance dates everywhere they appeared: the Department of Justice extended them in April 2026, to April 26, 2027 for entities serving 50,000 people or more and April 26, 2028 for smaller ones and special districts.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    // STANDING RULE (user, 2026-08-31): whenever copy names a WCAG success
    // criterion, the reader must be able to reach the rule itself. An
    // announcement's `text` renders as plain text, so the reference travels
    // beside it as data and both surfaces render it as a link.
    wcagRefs: [{ sc: "1.3.1", name: "Info and Relationships", slug: "info-and-relationships" }],
    date: "August 31, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "best-practices-section-2026-08-30",
    badge: "New",
    text: "Reports now include a Best practices section between the action plan and Above and beyond, in every view: the visual report, the detailed report, a shared report, and the printout. It lists every non-scored best practice for your file's format — 38 in all, across PDF, Word, PowerPoint, and Excel — and for each one shows whether your document meets it, the evidence found in your document itself, both ways to fix it, and a link to learn more. None of it touches your score: a row that says work is worth doing is never a failure. Three new test documents prove the point rather than just claim it — a PDF, a Word document, and an Excel workbook that each pass WCAG 2.1 completely, score 100/A, and still carry real best-practice work for the new section to report. Above and beyond now shows only what veraPDF itself found, and six advisory findings for Word and Excel documents that were rendering under the wrong heading now render under the right one.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 30, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "legal-only-scoring-2026-08-29",
    badge: "Changed",
    text: "Scores now measure WCAG 2.1 — and nothing else. Every check in the scoring engine was audited against one rule: a deduction must correspond to a failing WCAG 2.1 A/AA criterion the report can name, or it may not touch your grade. Fifteen checks that measured best practices rather than the law — bookmarks, reading-order heuristics, heading-level conventions, link wording, slide titles, sheet names, and more — now appear as clearly labelled advisories that never affect the score, while confirmed legal failures gained explicit citations they were missing (untagged content, missing headings in long documents, wrong or unusable language declarations, filename-as-title). Most documents will score the same or higher on re-analysis; none score lower. A new automated gate re-verifies the rule on every change: every point lost must name the law it broke.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "earned-required-chips-2026-08-29",
    badge: "Changed",
    text: "The action plan's labels now match the verdict's arithmetic. A report could say '3 criteria failing' while showing five fix steps, every one stamped 'Required by WCAG 2.1' — confusing, and for some steps wrong: bookmarks on a long document and the reading-order signal raise your score and genuinely help readers, but they are not WCAG 2.1 criterion failures. Now the REQUIRED label is earned — it appears only on steps whose category actually produced a failing criterion — the rest say RECOMMENDED, and the plan's opening line does the math for you: '3 of the 5 clear WCAG 2.1 criterion failures; the other 2 are recommended.' The summary also now guarantees in writing that nothing beyond WCAG 2.1 A/AA is counted — not the criteria WCAG 2.2 added, not PDF/UA — and tests enforce it.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "verapdf-fix-routes-2026-08-29",
    badge: "New",
    text: "Every PDF/UA rule veraPDF flags on your document now carries its own 'How to fix' — collapsed until you want it, and written both ways: how to prevent the issue in the source file (Word or InDesign) before you export, and how to repair it in the finished PDF with Acrobat. So if you choose to go beyond what WCAG 2.1 requires, each item gives you a place to start on whichever side of the export you work. Advice appears only for rules we can speak to confidently — an unfamiliar rule shows veraPDF's words alone, because wrong advice under the referee's verdict would be worse than none.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "wcag21-named-and-verapdf-in-full-2026-08-29",
    badge: "Changed",
    text: "Reports now name the standard precisely: every required item says 'Required by WCAG 2.1' — the standard Illinois (IITAA) and federal law (ADA Title II) actually name — instead of the vaguer 'required by law', and everything optional is labelled a PDF/UA best practice. The action plan's 'Above and beyond' section now carries veraPDF's complete verdict for your document: every failing PDF/UA rule with its ISO clause and occurrence count, plainly marked as not affecting your grade. A same-day review of the new scoring also fixed one genuine blind spot before any file hit it: a one-row table with a leading header cell was being read as a two-axis crosstab and docked for a missing direction — it now correctly passes, and a trap document pins it forever.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "law-verdict-first-2026-08-29",
    badge: "Changed",
    text: "Every report now opens by answering the compliance question directly: what the law requires, and whether this document meets it. WCAG 2.1 AA, ADA Title II and the Illinois IITAA get the headline; PDF/UA — the PDF industry's own standard, which is good practice and not law — sits underneath as a footnote, clearly marked as not counted in your score. We also audited every deduction the score is made of and removed two that no law requires: font embedding and nested tables. Both are still reported; neither affects your grade any more. Seven documents in our own test set scored slightly higher as a result, and none changed letter grade.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "law-vs-pdfua-split-2026-08-29",
    badge: "Changed",
    text: "Your grade now measures only what the law requires. Reports are split into two clearly labelled parts: what Illinois and federal law require (WCAG 2.1 AA, ADA Title II, IITAA) — which is what the score is made of — and, separately, what would additionally meet PDF/UA, the PDF industry's own standard, marked as not counted in your score. The clearest example is table header directions: where a table's headers run along a single edge, the relationship is already determinable and the law is satisfied, so a missing direction no longer costs you points; where headers run along two edges, it genuinely cannot be worked out, and that stays a real WCAG failure. Some documents will score slightly higher than before, for a defensible reason.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "language-and-indirect-values-2026-08-29",
    badge: "Fixed",
    text: "Two fixes and one new check, all found in documents published as accessible examples. First: a table's header directions and cell spans can be stored as references to shared values rather than written out in place — legal, and how Word often writes them. This checker read the reference instead of the value, which made correctly built tables look like they were missing header directions and had ragged columns. Both are fixed. Second, and new: a document can declare the wrong language. One reference syllabus written in English declared itself French, because a single French sentence in the Word source became the language of the whole PDF on export. Every conformance checker passes that file — the tag is present and correctly formed — but a screen reader reads the entire English document with French pronunciation. Reports now say so when the declared language plainly contradicts the text.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "verapdf-cosign-2026-08-29",
    badge: "New",
    text: "Reports now show you when the finding is not ours. veraPDF — the PDF industry's own validator, published by the PDF Association and not written here — runs beside this checker on every PDF report. Where it independently failed the same point, its exact words, its ISO clause, and its failed-check count now appear right beside the fix, in both the visual plan and the detailed report. And where veraPDF is stricter than this checker — it flags something we do not score — the report says that too, plainly marked as not counted in your score. Silence is never dressed up as agreement: when veraPDF did not run, or did not flag a point, nothing is shown.",
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "scope-both-fix-2026-08-29",
    badge: "Fixed",
    text: 'A real bug, found in reference documents published by the state\'s own IT agency — and their files were right. When a table has labels across the top AND down the side, the corner cell that labels both directions is marked with a third value the standard provides, "Both". This checker only recognised the other two, so a correctly built table was reported as missing header directions and its document was marked down. Fixed: all three values are now accepted, the fix-it advice now teaches the corner-cell case instead of steering around it, and a new trap document locks the behavior so it cannot come back. One document re-graded 89 to 100; nothing else moved.',
    linkText: "How this app is tested",
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "office-traps-and-twin-rule-2026-08-29",
    badge: "Verified",
    text: "The trap battery now covers all four formats this checker grades. Fifteen new trap documents were hand-built in Word, PowerPoint, and Excel's own file formats — bold text posing as headings, pictures whose alt panel was never opened, header rows never marked, slides with no titles, sheets still named 'Sheet1' — beside matching corrected copies of the same files that must pass clean. All 115 traps then in the battery held, and a new rule is enforced on every flawed/corrected pair: the broken version may never outscore the corrected one. Every control's exact score is also now pinned in the public ledger — 151 documents whose grades cannot move without a person approving the change.",
    linkText: "See the trap documents",
    /** Deep-links the trap-inventory modal — real hash navigation for :target. */
    linkTo: "/trust#all-traps",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "accuracy-gates-2026-08-29",
    badge: "Verified",
    text: "Three new gates now stand between every code change and this site, built to guarantee the accuracy of your report. The golden score ledger: every control document's exact score and per-category verdict is pinned, and no grade can move unless a person approves the movement in review. The re-save test: every trap document rewritten by a different tool must grade identically, digit for digit — byte layout can never change a grade. And live-site sentinels: after each deploy, known trap documents are uploaded to this very site, where the disguised scan must still score 0 and the perfect document must still score 100. The Can I trust this? page now lists every way this app is tested before anything ships.",
    linkText: "How this app is tested",
    /** Deep-links into the testing modal — linkExternal for the same reason
     *  as the trap-inventory link: :target needs a real hash navigation. */
    linkTo: "/trust#all-tests",
    linkExternal: true,
    date: "August 29, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "hundred-trap-documents-2026-08-28",
    badge: "Verified",
    text: "The battery of trap documents built to fool this checker has doubled again: one hundred of them, every designed answer returned correctly. The second fifty are modeled on what Canva, InDesign, and Word actually export — flat untagged posters, decorative-shape swarms, custom naming soup, titles that are pictures of words, 'Print to PDF'. The Can I trust this? page (now the first link in the menu) lists all one hundred with what each one tries and how it was judged, and the whole battery re-runs before any change ships — a broken promise stops the release.",
    linkText: "See the trap documents",
    /** Deep-links into the trap-inventory modal. linkExternal on purpose:
     *  the modal opens via CSS :target, which only re-evaluates on a REAL
     *  hash navigation — the router's pushState does not reliably trigger
     *  it. A plain <a> full-page load does, in every browser. */
    linkTo: "/trust#all-traps",
    linkExternal: true,
    date: "August 28, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "can-i-trust-this-2026-08-28",
    badge: "New page",
    text: "A fair question deserves its own page: Can I trust this? The new link at the top and bottom of every screen answers it in plain English — the laws this checker serves (Title II of the ADA, the Illinois IITAA, and the WCAG rulebook both point to), the independent referee program that co-signs every report, the battery of trap documents built specifically to fool the checker (now 50 of them — all judged correctly), the working sessions with internal and external accessibility specialists, and the grade disputes the checker lost in public and fixed the same day. Every number on the page is pulled from the live system, under a big dated stamp so you can see exactly how fresh it is.",
    linkText: "Can I trust this?",
    /** In-app route since v1.119.0 — an ordinary router link. */
    linkTo: "/trust",
    linkExternal: false,
    date: "August 28, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "synthetic-trap-corpus-2026-08-28",
    badge: "Verified",
    text: "How do we know this checker actually works? Fair question — running it on real documents only proves it agrees with itself. So we built eighteen small trap documents designed to fool it, each constructed so the correct answer is known in advance: a document with a perfect title that is secretly one big photograph, a picture description made only of blank spaces, internal structure that loops back on itself, headings that are really whole paragraphs, a form with no labels beside an identical one with proper labels, the leftovers design tools like Canva and InDesign leave behind, and text carrying hostile computer code to prove it stays harmless. The checker passed all eighteen then in the battery — after it caught the first of its own bugs, which is exactly what it is for: a description of only blank spaces was counted as a real description. That is fixed; a check now asks what a person would hear, not whether the field has something in it. No real document in our test set had the defect, so no existing score changes. The battery is rebuilt from scratch on every run and anyone can re-run it.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "August 28, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "detached-tag-leftovers-2026-08-28",
    badge: "Fixed",
    text: "If a report marked images as missing a description and you could not find those images, this was why — and your score may now be higher. The remediator of a document told us that two pictures we flagged simply were not in it. That was correct: the document has four pictures and every one already had a description. The two we complained about were leftovers from a page that had been rebuilt — a scrap of an older version left inside the file, on no page, connected to nothing, and unreachable by a screen reader. We had been counting them as real content. That report scores 100 out of 100; we had given it 79. Leftovers like this are completely ordinary — design and layout programs leave them behind whenever a page is remade after being prepared for accessibility — so nothing about the submitted document needed fixing. We now follow the path back to the top of a document to decide whether a piece is really part of it, rather than trusting a single step.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "August 28, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "heading-quality-scored-2026-08-28",
    badge: "Scoring",
    text: "Headings are now judged on what they say, not just how they are numbered — some reports will score lower. Someone asked us to prove that a report's findings were right, so we read the document itself instead of trusting our own tool. They were right, but one finding was far too kind: it noted that the headings “skipped levels” and marked the file down gently, when in truth 19 of its 96 headings contained no words at all, 14 were whole paragraphs marked as headings, and 29 stopped in the middle of a word — things like “Population d”. Headings are how most screen-reader users move around a long document, so an outline like that leaves them landing on silence and half-sentences. We were already showing those broken headings on screen and giving them no weight. Now they count. We also retired a piece of advice that pointed the wrong way: a document was told its lists were missing the part that holds each item's text and to go and add them, when all 43 were already there, spelled with one letter in the wrong case. That is a one-line fix, not hours of rebuilding, and the report now says so.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "August 28, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "long-documents-timeout-2026-08-28",
    badge: "Fixed",
    text: "Long documents are no longer refused for being \u201Ctoo complex\u201D. If you audit big reports \u2014 annual reports, budget books, anything over a hundred pages \u2014 you may have seen the tool give up and tell you the file was too complex to check in the time allowed. That was our fault, not your document's. The tool was starting several checking programs at the same moment on one small server, and they crowded each other out until one was cut off while it was waiting rather than working; a 246-page annual report that our own reader gets through in under two seconds was being turned away. The checks now run in order, the heaviest one runs a single pass at a time, and big documents get up to two minutes instead of one. The waiting screen says so, and if an audit does run out of time the message now tells you the truth \u2014 that it is usually about timing, and that trying again is normally enough. The same crowding was behind the \u201Cserver offline\u201D and \u201Cdegraded\u201D notices some of you saw at the top of the page: the server was fine, and that warning now clears itself.",
    linkText: "Service status",
    /** `?html` asks the Nitro route for the human view; a bare /status is
     *  reserved for uptime monitors. NOT an in-app page, so linkExternal. */
    linkTo: "/status?html",
    linkExternal: true,
    date: "August 28, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "table-scope-guidance-2026-08-27",
    badge: "Clearer",
    text: "Table findings now tell you which way your headers point. A header cell can be marked correctly and still not say whether it labels the column beneath it or the row beside it — and the report used to ask you to set that without saying which value to use where. It now gives the rule: cells along the top label what is beneath them, cells down the left label what is across from them, and the empty corner cell needs nothing. In Word you rarely need to do it by hand — tick the Header Row box and Word writes it for you. We have also explained something that confuses people regularly: your accessibility expert may say a file is fully compliant while this report says something is missing, and both can be right, because the PDF standard and the web guidelines set different bars here. Doing it satisfies both.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "August 27, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "reading-order-forms-2026-08-27",
    badge: "Fixed",
    text: "If you audit forms, your score may go up. Someone told us a score was wrong, and it was: a form built by the State's own accessibility team was marked down for reading order, and its author said the document was fine. They were right. The check compared the order a document is tagged in against the order it is painted in — useful for ordinary documents, but meaningless for a form, because forms paint their field labels last no matter how carefully they are tagged, so the better the form was built the worse it scored. Reports now say plainly that reading order cannot be judged automatically in a form, and show you how to check it yourself. Low-scoring cards also stop putting a red cross beside plain facts and beside the report's own notes.",
    linkText: "How scoring works",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "August 27, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "text-turned-into-pictures-2026-08-27",
    badge: "New check",
    text: "Reports now tell you when words in your document may not really be words. Lettering can end up baked into artwork — as part of a pasted logo or letterhead, or because text carried an effect like a drop shadow or a glow that gets flattened when the PDF is made. It still looks perfect on screen, but a screen reader has nothing to read, nobody can search it, and it can blur when zoomed. We found this on a real board agenda whose letterhead had quietly stopped being text, so the agency's own name was invisible to a screen reader. Both the plain-language step and the detailed report now point it out, explain which of the two causes you are looking at (only one of them is repairable), and show you how to check in ten seconds: try to select the words — if they will not highlight, they are artwork.",
    linkText: "What gets checked",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "August 27, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "automation-coverage-2026-08-27",
    badge: "Important",
    text: "Every report now says plainly what this tool can and cannot check. It finds some accessibility problems — not all of them: checkers like this one, including the ones built into Adobe Acrobat and Microsoft Word, catch only about 30–40% of the problems in a document, and the rest can only be found by a person opening the file and looking. So a good score means the document passed the checks a computer can run; it does not mean the document is accessible. That now appears on every report at every grade, not just high-scoring ones, with the studies behind those figures linked so you can read them yourself. Nothing about the checks or the scores changed — this is about being straight on what a score can and cannot tell you.",
    linkText: "What gets checked",
    linkTo: "/technical-details",
    /** In-app route — an ordinary router link. */
    linkExternal: false,
    date: "August 27, 2026",
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "waiting-experience-2026-08-26",
    badge: "Improved",
    text: "Big documents no longer look stuck while they're being checked. Complex, design-heavy PDFs can genuinely take up to a minute — the two veraPDF engine passes are thorough — and the waiting screen used to show one frozen line the whole time. It now walks through the actual checks being run, counts the seconds, and explains what's taking long and why, and the upload area says up front that analysis isn't instant. Nothing about the checks themselves changed — same audits, same scores, just an honest view of the work while it happens.",
    linkText: "What gets checked",
    linkTo: "/#matterhorn",
    /** Same-page anchor on the landing page — an ordinary router link. */
    linkExternal: false,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "wcag-second-opinion-2026-08-26",
    badge: "New",
    text: "Every PDF report now includes a WCAG second opinion. The veraPDF checker that already validates the PDF/UA standard on every PDF audit now also runs the industry's machine-testable WCAG 2.2 rules — the same subset professional checkers like PAC verify by machine, including text contrast, which this tool's score deliberately doesn't compute. It appears as its own panel on PDF reports: it can flag extra things worth fixing, it plainly says \"Did not run\" if it ever can't run, and it never changes your score or grade — every previously checked document keeps its exact result.",
    linkText: "See what's machine-checked",
    linkTo: "/#matterhorn",
    /** Same-page anchor on the landing page — an ordinary router link. */
    linkExternal: false,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "office-theme-contrast-2026-08-26",
    badge: "Improved",
    text: "Word and Excel checking just got meaningfully deeper. Colors that come from a document's theme — which is how most Office text is actually colored — are now resolved and checked for contrast, where the checker previously stayed silent on anything not written out explicitly; the same goes for Excel's legacy color palette. Reports also now disclose what a human reviewer should look at: languages used in the document, floating objects whose reading position isn't guaranteed, merged table cells, form fields, and hidden sheets. As with the last release, every change was adversarially reviewed before shipping — ten weaknesses found that way, including a table of contents miscounted as a form control, were fixed first — and every previously checked document keeps its exact score.",
    linkText: "See what's machine-checked",
    linkTo: "/#matterhorn",
    /** Same-page anchor on the landing page — an ordinary router link. */
    linkExternal: false,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "score-integrity-redblue-2026-08-26",
    badge: "Improved",
    text: "The PDF checker now sees through three ways a document can look fine while failing its readers: text that displays correctly but extracts as unpronounceable symbols, visible text painted outside the document's reading structure, and form fields that structure never points at — each now scored and explained with the right fix steps. The Matterhorn checklist also moved up the front page as a collapsible section, so you don't have to scroll past everything to find it. Before release, every recent change was deliberately attacked — hostile files, forged data, misleading edge cases — and thirteen weaknesses found that way were fixed first, including one that could have wrongly accused a correctly built form. As always, every previously checked document keeps its exact score; only documents that actually have these problems are affected.",
    linkText: "See the Matterhorn checklist",
    linkTo: "/#matterhorn",
    /** Same-page anchor on the landing page — an ordinary router link. */
    linkExternal: false,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "matterhorn-report-panel-2026-08-26",
    badge: "New",
    text: "PDF reports now include \"Your document against the Matterhorn checklist\" — a collapsible section showing how your document's findings land on each of the 31 checkpoints of the PDF industry's standard test model, the same checklist explained on the front page. Each checkpoint says, in words, whether issues were found, nothing was machine-detected, human review is needed, or the check did not run — never a tally or a pass/fail stamp, because this view adds nothing to your score and takes nothing from it. It is another way of reading the findings your report already contains, useful when working with remediation vendors who follow the PAC checker or the Matterhorn Protocol. Reports you shared earlier show the new section automatically.",
    linkText: "How the checklist works",
    linkTo: "/#matterhorn",
    /** Same-page anchor on the landing page — an ordinary router link. */
    linkExternal: false,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "matterhorn-pass-plain-language-2026-08-26",
    badge: "Improved",
    text: 'The PDF checker now catches more on its own: formulas without a spoken alternative, footnotes screen readers cannot link to their references, heading labels that mix two conventions, language settings that are not usable codes (like "english" instead of "en-US"), and embedded audio, video, scripts, or switchable layers — each either fixed into the score or flagged for human review, never silently skipped. Every previously checked document keeps its exact score; the new checks only affect documents that actually have these problems. The Matterhorn checklist on this page was also rewritten in plain language, answering why it has that name, what the veraPDF second-opinion checker is, and — plainly — that none of this changes how your score is calculated.',
    linkText: "See the Matterhorn checklist",
    linkTo: "/#matterhorn",
    /** Same-page anchor on the landing page — an ordinary router link. */
    linkExternal: false,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "matterhorn-checklist-verapdf-disclosure-2026-08-25",
    badge: "New",
    text: 'The front page now shows the Matterhorn checklist — all 31 checkpoints of the PDF Association\'s test model for PDF accessibility, the same one professional checkers are built on — and which layer of this tool checks each one: our own audit engine, the open-source veraPDF validator that runs alongside every PDF audit, or human review for the checks no software can make. PDF reports also became more candid about that validator. If it ever cannot run, the report now says "Did not run" in its PDF/UA panel instead of leaving the panel out, because a missing check should never look like a passing one. Nothing about scoring changed, and nothing new is collected or stored.',
    linkText: "See the Matterhorn checklist",
    linkTo: "/#matterhorn",
    /** Same-page anchor on the landing page — an ordinary router link. */
    linkExternal: false,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 25, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "status-progress-public-only-2026-08-25",
    badge: "Improved",
    text: 'The status page\'s new "do documents improve?" figures now count public audits only. The automated fleet inventory re-scans the same unchanged documents on a schedule through an internal tier, and those runs were drowning out the picture of documents people actually fix — the typical score change read as zero because most re-checks were fleet re-scans of files that had not changed. Fleet runs are no longer counted there, and neither are older records written before the request tier was recorded, so the figures build from that date. The count of distinct documents checked is unchanged and still includes everything. The data-retention policy (now v1.14) records the clarification in its change log.',
    linkText: "See the status page",
    linkTo: "/status?html",
    /** REQUIRED: /status is a server route, not a Vue page. See the v1.39.1 note below. */
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 25, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "status-shows-document-progress-2026-08-25",
    badge: "New",
    text: "The status page now shows whether documents improve. Two new figures are published there: how many distinct documents were checked (not just how many checks ran), and — for the last 30 days — how many documents were checked more than once, how many of those improved, and the typical score change among re-checked documents. Every figure is a count or a median computed from the usage records the data-retention policy already describes; no file name, content fingerprint, or individual score is shown. When fewer than five documents qualify, the rates and the median are withheld rather than describe a single visitor's documents, and the counts remain published like every other figure on the page. The data-retention policy (now v1.13) records the addition in its change log, and the release was security-reviewed before publishing, with the review recorded in the security log.",
    linkText: "See the status page",
    linkTo: "/status?html",
    /** REQUIRED: /status is a server route, not a Vue page. See the v1.39.1 note below. */
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 25, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "activity-export-and-failed-audits-2026-08-22",
    badge: "Improved",
    text: "The service now keeps a daily record of what it did, on its own server, for the people who audit it. Each night the previous day's usage records — which documents and pages were checked, with what result — are written to one file, kept for the same 365 days as the records themselves and then deleted. Audits that could not be completed are now recorded too, with a one-word reason and never the error text. The service also keeps its own error log for 30 days so a fault can be diagnosed quickly. These records hold the same fields the usage record always has — nothing about who made a request — and nothing is downloadable from this site; the data-retention policy (now v1.12) describes exactly what they hold.",
    linkText: "Read the data-retention policy",
    linkTo: "/data-retention",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 22, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "framework-security-update-2026-08-20",
    badge: "Security",
    text: "The software this site is built on has been updated to close published security flaws. These were in third-party code the service depends on rather than in the accessibility checks themselves, so nothing about how your documents are checked, stored, or deleted has changed — and no document was affected. One of the flaws was reachable on the live site rather than only possible in theory, which is why this update was made promptly and is recorded here. The full technical account is in the security log, and the plain-language version is in section 10 of the data-retention policy.",
    linkText: "Read the security review log",
    linkTo: "/data-retention#security-audits",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 20, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "banner-shows-opening-sentences-2026-08-20",
    badge: "Improved",
    text: "Long updates in this notice are now shortened. This box used to print an entire update — sometimes a dozen lines — directly above the upload area, which pushed the tool itself down the page. It now shows the opening few sentences and offers a link to read the rest. Nothing is lost: the What's New page still carries every update in full, word for word, and it is linked from the header and the footer of every page. Updates short enough to fit are shown whole, with no link.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 20, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "link-text-from-tags-2026-08-20",
    badge: "Improved",
    text: "PDF reports describe links and images more accurately. A link's text is now read from the link itself rather than from the line of text around it, so a vague link such as “here” is caught even when the rest of the sentence is descriptive — and a link split across two lines is no longer flagged by its first word. Links that have no tag at all (common for links inside Word text boxes — screen readers simply never reach them) are reported as a finding of their own, with the page number. The reading-order check names the pages that read out of sequence. And when an “image” missing alt text is really a box of text — a sidebar, a timeline, a chart title — the report now says so and tells you to change its tag instead of describing it, because alt text on a box of text would hide the text from screen readers. Saved reports keep their original wording until the document is checked again.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 20, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "page-report-links-work-2026-08-18",
    badge: "New",
    text: "Web-page audit reports have their own report page now. Alongside documents, this service also audits web pages (for example, the pages that link to a PDF) and hands back a shareable report link — but those links opened a “Page not found” error, because the report page itself had never been built. It exists now: score and grade, every issue found with the exact elements affected and how to fix each one, plus the checks that still need a human eye. Links shared before today work too — including ones generated months ago — with nothing to re-run.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 18, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "reading-order-ignores-image-paint-2026-08-17",
    badge: "Improved",
    text: "The reading-order check is fairer to documents with images. Programs like Excel and Word draw a page's images last, no matter where the image belongs on the page — and the check was counting that drawing order against otherwise perfectly organized documents (a logo at the top of the page, for example). The comparison now judges only the order of the text, which is what a screen reader actually reads; genuinely out-of-order text is still flagged exactly as before. Saved reports keep their original evaluation until the document is checked again — if a past report docked reading-order points and the document has images, re-running the audit shows the corrected result.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 17, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "batch-scoreboard-five-files-2026-08-17",
    badge: "Improved",
    text: "Checking several files at once is easier to follow. You can now upload up to five files together (the limit was three), and when they finish, each file gets its own clearly visible report card at the top of the page — grade, score, and filename — so switching between reports is one click. Previously the row for switching files was easy to miss, and some visitors thought only their first file had been checked. Nothing about the checks themselves changed.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 17, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "font-embedding-usage-census-2026-08-17",
    badge: "Improved",
    text: "The font-embedding check now agrees with Adobe's preflight tools. Some documents were losing points for “fonts not embedded” when the flagged fonts never actually display any text — one common case is a font used only to draw the spaces between words, another is leftover font entries that Acrobat's own repair process leaves behind without any page using them. Neither can affect how a document looks or reads aloud, so neither is flagged anymore. A font that genuinely displays text without being embedded is still flagged exactly as before. Saved reports keep their original evaluation until the document is checked again, so if a past report flagged fonts, re-running the audit is the way to see the corrected result.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 17, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "cached-scores-current-model-2026-08-16",
    badge: "Improved",
    text: "Scores from saved audit results now always match their report page. When a document that was audited before is checked again — usually by an automated inventory — the tool answers from its saved copy, and that answer used to carry the score computed on the day of the first audit, even though scoring has been refined since. Those saved answers are now re-scored under the current rules before they're returned, exactly as report pages already do, so a score in an inventory or spreadsheet and the report it links to can no longer disagree. If an older exported list still shows a different number, the report page's score is the one to trust — re-running the check refreshes the list.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 16, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "about-document-and-indesign-2026-08-16",
    badge: "New",
    text: "Fix instructions now match the program your PDF was made with — and every report shows what that program was. If a PDF records that it was laid out in Adobe InDesign, as many annual reports are, the action plan now gives real InDesign steps instead of Word menus, verified against Adobe's current documentation. A new “About this document” card above the plan shows everything the file records about itself — the program that made it, the author, when it was created and last changed, the page count — with “Not set” where the file is silent. The card ends with a plain sentence naming which program the fix steps are written for and why.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 16, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "indesign-fix-steps-2026-08-16",
    badge: "New",
    text: "Fix instructions now match the program your PDF was made with. Many documents — annual reports especially — are laid out in Adobe InDesign rather than Word, and until now the report's “fix the source document” steps assumed Word menus. When a PDF records that it came from InDesign, its action plan now walks through the real InDesign workflow — tagged export, heading styles, image descriptions, reading order — verified against Adobe's current documentation. Everything else, and every older report, reads exactly as before.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 16, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "remediation-results-match-findings-2026-08-15",
    badge: "Improved",
    text: "After an automatic repair, the results now account for every issue the audit found: each one is marked fixed, improved, or — stated plainly — no change, with its before-and-after score, so nothing the repair couldn't touch quietly disappears. Fix steps also now describe the problem that was actually found: a document whose only text issue is unembedded fonts is told to embed the fonts, not to run scanned-document recovery on perfectly readable text. And the audit report and the repair results use the same plain-language name for each finding, so the two pages can be read side by side.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 15, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "score-not-a-guarantee-2026-08-14",
    badge: "Improved",
    text: "Reports with a high score now say, right under the grade, what accessibility professionals keep having to explain: even a high score is not a guarantee. Automated checks can confirm accessibility structure is present — they cannot tell you the document truly works with a screen reader, because that is a judgment only a person can make. The new notice shows the two halves of the job side by side — the half software finished, and the half that always needs a person — along with how many accessibility criteria were never machine-checked at all for your document. It appears wherever the score does: on the report, the printout, the downloaded file, and the shared link. Lower grades carry a one-line version of the same reminder, so a person is in the loop at every grade.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 14, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "privacy-friendly-analytics-2026-08-14",
    badge: "Privacy",
    text: "The site now counts page views with Plausible, a privacy-friendly, open-source analytics tool that ICJIA runs on its own server — no commercial analytics provider, no ad network, no tracker. It sets no cookie and stores no IP address, and it cannot recognize you tomorrow or follow you to another site: visits are linked only within a single day, by a code that is scrambled every 24 hours. It sees which pages are visited — never anything about the documents you check, because audits don't pass through it at all. Exactly what is recorded, where it lives, and for how long is documented in the data-retention policy, now at v1.7.",
    linkText: "Read the data-retention policy",
    linkTo: "/data-retention",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 14, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "fix-steps-verified-2026-08-11",
    badge: "Improved",
    text: "Every fix step in every report has been re-checked, word for word, against the current versions of Microsoft Word and Adobe Acrobat (verified August 2026). Adobe redesigned Acrobat's entire menu system in 2023, so each Acrobat step now shows the current path first with the older “classic” path in parentheses — whichever version you're on, the step matches your screen. Each card of fix steps also names the exact app versions it was written for and tells you how to recognize which Acrobat you have. And if a menu item still doesn't match what you see, the card says who to contact — IDS at ICJIA — to get your software brought current.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 11, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    // `-r2` re-shows this announcement to anyone who dismissed the first
    // wording: it stated the sign-in system was removed without saying it had
    // never been switched on, which understates the guarantee.
    id: "no-accounts-no-identifiers-2026-08-09-r2",
    badge: "Privacy",
    text: "The sign-in system has been removed — and it was never actually in use: login was never switched on, so nobody ever needed an account and no audit was ever tied to one. With the tool now in wide use, that unused machinery was deleted outright rather than left sitting in the code — it stays free and open, with nothing to register for. The service also no longer stores who uses it: the database columns for email address, IP address, and browser identifier were deleted, along with the data they held. What an audit leaves behind is metadata about the file — its name, score, grade, and date — never the file, and now about nobody. The full accounting is in the data-retention policy, at v1.6.",
    linkText: "Read the data-retention policy",
    linkTo: "/data-retention",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 9, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "heading-outlines-2026-08-09",
    badge: "New",
    text: "Reports now show your document's full heading outline — every heading with its actual text, for both PDF and Word files. Word reports also list any paragraphs that only look like headings (bold, large text) so you can restyle them with real Heading styles. And the technical detail on each report card starts open in the detailed view, so the specifics — which image, which heading, which table — are visible without extra clicks. Each card's toggle still collapses the detail if you prefer the summary.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 9, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "scoring-calibration-2026-08-08",
    badge: "Improved",
    text: "Scores are now calibrated strictly to the accessibility standard: style-guide advice (like “use exactly one top-level heading”) still appears on your report, but no longer lowers your grade. If you re-audit a document, its score may be a little higher than an older shared link of the same file — nothing changed about what passes or fails the standard. Reports are also more upfront about limits: they now list more of what no automated tool can check, and they warn you when every image in a document is marked decorative, since screen readers skip those silently.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 8, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "printable-action-steps-2026-08-08",
    badge: "New",
    text: "Every report now has a big \u201cPrinter-friendly action steps\u201d button. It opens a clean page in a new tab with your fixes written out in full \u2014 each one showing both how to fix it in the original Word or PowerPoint file and how to fix it in Adobe Acrobat, so whoever ends up doing the work has what they need. Print it, or save it as a PDF, and work from it beside the document instead of keeping this page open. The same button appears after auto-remediation, where it lists what the automatic fixes could not repair. Reports also always open in the visual step-by-step view now, and the Visual/Detailed chooser above every report is much easier to find.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 8, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "manual-review-checklist-2026-08-07",
    badge: "New",
    text: "Every report now ends with a checklist of what a person still needs to check by hand — including reports that score 100. Automated checks can confirm that accessibility structure is present, but not that it is right: a picture described as \u201cimage\u201d passes the alt-text check and tells a screen reader nothing. So each check your document passed now comes with the one judgment the tool could not make. Nothing in that list is a failure — it is the difference between a document that is structured correctly and one that actually reads well.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 7, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "how-scores-are-calculated-2026-08-07",
    badge: "Important",
    text: "How scores and grades are calculated has changed, and many documents will score differently than before. A document is no longer punished for being simple: checks that do not apply to it — table markup in a document with no tables — now count as passing rather than being dropped. A document's score can no longer rise above what its worst unresolved problem allows: a minor item holds it at 89, a moderate problem at 79, a critical problem at 69. The letter still comes from the same scale it always has (90 an A, 80 a B, 70 a C, 60 a D), so the number and the letter always agree. Reports you shared before today show their corrected score when reopened.",
    linkText: "How scores are calculated",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 7, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "clearer-report-headline-2026-08-07",
    badge: "Improved",
    text: 'The report headline is clearer. Because the letter grade is a weighted average while the publish-or-not verdict counts blocking issues, a document could previously be described as "Excellent" and "not ready to publish" in the same sentence. Now, when something blocks publication, that leads: "Not ready to publish — 2 critical issues." The fix steps also read more plainly — jargon like "structure tags" and "OCR" is explained where it appears, and the Acrobat instructions now say plainly that they need Acrobat Pro, not the free Reader. Two categories that genuinely cannot be fixed inside a PDF now say so instead of pointing you back to a source file you may not have.',
    linkText: "See what the audit checks",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 7, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "visual-report-view-2026-08-07",
    badge: "New",
    text: "Audit reports now open in a visual, plain-language view: your grade front and center, a color-coded severity summary, and a numbered action plan that walks through fixes one step at a time — written for document authors, not developers, with instructions for Word, PowerPoint, Excel, and Acrobat. Nothing was removed: the Visual/Detailed toggle at the top right of any report switches to the complete technical report, and your choice sticks on your device. Downloaded HTML reports and printouts carry the same new layout with every detail expanded.",
    linkText: "How the audit works",
    linkTo: "/technical-details",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 7, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "shared-report-deletion-2026-08-05",
    badge: "Privacy",
    text: "Shared report links have always stopped working after one year. Starting today, the stored report itself is also deleted: the service's cleanup sweep now permanently removes a shared report's data about 30 days after its link expires, so nothing you shared outlives its usefulness by more than a month. The data-retention policy (v1.4) states the exact lifecycle, and its § 8a explains precisely what a shared report contains.",
    linkText: "Read the data-retention policy",
    linkTo: "/data-retention",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 5, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "storage-verification-and-backups-2026-08-05",
    badge: "Transparency",
    text: "The data-retention policy now includes a dated, line-by-line verification of what is and isn't stored — every database table and every write path checked against the public source code, with the evidence published as its own section (§ 8a). The verification also tightened one statement rather than quietly rewording it: a report you choose to share can quote short strings from your document (such as image alt text and link labels) inside its findings; a plain audit stores none of that. Separately, the service's usage records are now backed up nightly on the server, integrity-checked, keeping only the five newest snapshots — and the status page now shows when the last backup completed.",
    linkText: "Read the storage verification (§ 8a)",
    linkTo: "/data-retention",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 5, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "security-audit-2026-08-05",
    badge: "Security",
    text: "The whole tool has had a fresh independent security review — attack surface, sign-in, file handling, the checking engines, and what the service publishes about itself. Nothing critical or high-severity was found. Two low-severity issues were identified and fixed the same day, both about how an uploaded file's name is stored internally; neither exposed any document you have uploaded, and no report or stored data was affected. The full write-up, including what was checked and found sound, is in the project's public security log. The data-retention policy itself was reviewed end-to-end the same day and brought fully current (policy v1.2): it now states plainly what the usage log records and that entries are deleted after 365 days.",
    linkText: "Read the data-retention and security notes",
    linkTo: "/data-retention",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 5, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "status-format-split-and-clearer-labels-2026-08-05",
    badge: "Improved",
    text: "The status page now shows what kinds of file were audited — PDF, Word, PowerPoint and Excel — alongside the scores. It also clears up a genuinely confusing label: two different columns were both called “other” and meant opposite things. One now reads “Unrecognized extension”, meaning the document was checked normally and we simply could not tell its file type from its web address, and the other reads “Other file types”, meaning the upload was refused and could not be checked at all.",
    linkText: "View the status page",
    linkTo: "/status?html",
    /** REQUIRED: /status is a server route, not a Vue page. See the v1.39.1 note below. */
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 5, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "status-refused-uploads-2026-08-04",
    badge: "New",
    text: "The status page now also shows what people bring that the tool cannot check at all — the older Office formats and CSV data files — over the last 30 days and since the tool launched. It sits below the grade distribution and is counted entirely separately from it, because a file that was refused was never assessed: it has no score, so including it among the graded documents would misrepresent both numbers. One thing to read carefully: these are attempts rather than documents, so the same file uploaded twice counts twice.",
    linkText: "View the status page",
    linkTo: "/status?html",
    /** REQUIRED: /status is a server route, not a Vue page. See the v1.39.1 note below. */
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 4, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "legacy-office-and-csv-guidance-2026-08-04",
    badge: "Improved",
    text: "Uploading an older Office file — .doc, .xls, .ppt or .rtf — now gets you a real answer instead of a list of what the tool accepts. These formats cannot store the headings, alt text and table information an accessibility check looks for, which is why Word and Excel disable their own accessibility checkers for them too. The tool now names the format, gives the Save As steps, and is clear that converting brings your content across but not accessibility structure — so expect to still add headings and alt text afterwards. It also recognizes an old file that has simply been renamed with a newer extension. Spreadsheet exports (.csv and .tsv) get a different explanation on purpose: there is nothing in a CSV for this tool to check, and that is not a fault. For raw data CSV is often the right format, and its accessibility depends on the page that links it rather than on the file itself.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 4, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "status-grade-distribution-2026-08-04",
    badge: "New",
    text: "The status page now shows how documents checked here have actually scored — how many earned an A, a B, and so on — over the last 24 hours, the last 30 days, and since the tool launched. It is a quick way to see how common serious accessibility problems really are. One caveat matters enough that it is printed on the page itself: these are files visitors chose to upload, often because they already suspected something was wrong, and the same file may be uploaded more than once. So the figures describe what people bring here to check, not the overall state of any organization’s documents.",
    linkText: "View the status page",
    linkTo: "/status?html",
    /** REQUIRED: /status is a server route, not a Vue page. See the v1.39.1 note below. */
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 4, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "leave-warning-and-status-backlink-2026-08-04",
    badge: "Improved",
    text: "If you click a link while a document is still being checked, the page now asks first — leaving cancels the check and discards the report. You will only see this while a check is actually running; ordinary clicks are unaffected. The status page also has a link back to the audit tool now, so it is no longer a dead end, and the “Status” link in the header opens in this tab instead of a new one.",
    linkText: "View the status page",
    linkTo: "/status?html",
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 4, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "status-page-readable-2026-08-03",
    badge: "Improved",
    text: "The status page at /status is now readable without any browser add-on. It shows the same information as before, laid out as a colour-coded, collapsible outline instead of a single block of unformatted text, with a link to view the raw data if you prefer it. Nothing about what is published has changed — still only totals and yes/no answers, with no file names, no email addresses, and nothing identifying anyone who has used the service.",
    linkText: "View the status page",
    linkTo: "/status?html",
    /** REQUIRED: /status is a server route, not a Vue page. See the v1.39.1 note below. */
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 3, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "navbar-status-and-reset-2026-08-03",
    badge: "Improved",
    text: "The top of the page is simpler. There is now a “Status” link showing whether the audit service and each of its checking engines are running, and the “Analyze” link has been removed — click the site title on the left to clear your results and start a new file. The title works with the keyboard as well as the mouse, which the old version did not.",
    linkText: "View the status page",
    linkTo: "/status?html",
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 3, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    /**
     * id bumped from `public-status-page-2026-08-03` in v1.39.1. The original
     * shipped with a broken link (see linkExternal below), so everyone who
     * clicked it got a 404 — and anyone who dismissed the banner would never
     * have seen a corrected version. Changing the id re-shows it once.
     */
    id: "public-status-page-2026-08-03-r2",
    badge: "New",
    text: "There is now a status page at /status showing whether the audit service is running, whether each of its checking engines is working, and how many documents have been audited — broken down by PDF, Word, PowerPoint and Excel. It is plain data, updated continuously, for anyone who wants to confirm the tool is healthy or see how much it is being used. It contains only totals: no file names, no email addresses, and nothing identifying anyone who has used the service. Past updates like this one are now kept under “What’s New” in the header and footer, so dismissing this notice no longer loses them.",
    linkText: "View the status page",
    linkTo: "/status?html",
    /**
     * REQUIRED here. /status is a Nitro SERVER route, not a Vue page, so the
     * Vue router has no match for it: a normal NuxtLink navigates client-side
     * and renders the SPA "Page not found: /status" screen without ever
     * reaching the server. `external` forces a real document navigation.
     * Set this for any linkTo that is a server route.
     */
    linkExternal: true,
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "August 3, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "pdfua-not-a-wcag-pass-2026-07-26",
    badge: "Improved",
    text: "Both PDF/UA panels now sit below the issues you need to fix, and neither can be mistaken for a clean bill of health. The \u201cPDF/UA-1 signals\u201d card used to appear at the very top of your report, right under the score \u2014 above the critical issues. PDF/UA-1 essentials are structural markers (is the file tagged? are the fonts embedded?); they cannot tell whether your alt text is meaningful or your reading order makes sense, which is what the accessibility grade measures. So a document can meet every PDF/UA-1 essential and still have critical issues that block publishing \u2014 and when that is the case, the card now says so directly.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "report-order-criticals-first-2026-07-26",
    badge: "Improved",
    text: 'Your report now leads with what actually blocks publishing. The critical issues and their fix steps appear directly under your score, above the technical PDF/UA-1 (veraPDF) panel — which is informational. That panel can show a green "Pass" on a document that still has critical WCAG issues to fix, because the two checks answer different questions: PDF/UA-1 verifies the file\'s formal tagging, while your WCAG grade is what decides whether people can actually use the document. When both are true, the panel now says so in plain language instead of just showing a green tick.',
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "audit-integrity-2026-07-26",
    badge: "Improved",
    text: "Accuracy and integrity fixes to how documents are judged — every one of them catching a real barrier the audit used to miss. A PDF carrying an EMPTY set of accessibility tags (the structure was there, but nothing was inside it) was being reported as properly tagged with no detected failures; it is now treated exactly like an untagged file, because that is what it means for someone using a screen reader. Images that were never tagged at all — invisible to a screen reader, and worse than an image with a missing description — now count against the score instead of being skipped. Re-auditing a document may therefore give a different score than before: reports you saved earlier keep the score they were given at the time, and the fresh audit is the correct one.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 26, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "pdfua-verdict-2026-07-22",
    badge: "New",
    text: "Audit results now include a PDF/UA-1 (ISO 14289-1) machine-check verdict from veraPDF — a Pass/Fail badge with the exact technical checkpoints that failed, shown alongside your accessibility grade. It's the automatable equivalent of the checks in Adobe/PAC-style PDF/UA tools, covering the machine-verifiable requirements (full conformance still needs a human to confirm alt-text quality and reading order).",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 22, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "phantom-tags-accuracy-2026-07-22",
    badge: "Improved",
    text: "PDF scoring accuracy fix: some PDFs — often those exported from design tools like Adobe InDesign — carry leftover 'phantom' tags (images, lists, and tables) that aren't part of the document a screen reader actually reads. The audit was counting those as real content — flagging images as missing descriptions, lists as 'incomplete structure', and tables as broken — and unfairly lowering the score. The tool now ignores tags that aren't connected to the live document structure, and recognizes when a page's images are deliberately marked as decorative (and need no description), so well-built documents are no longer penalized.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 22, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "accuracy-fixes-2026-07-19",
    badge: "Improved",
    text: "Major accuracy upgrade across all four formats: the audit now catches PDFs whose security settings block screen readers outright (they used to pass), checks real background colors before judging contrast (no more false alarms on white-on-dark headers or designed slide layouts), reads Excel link text from the linked cells, recognizes custom Word heading styles and per-run slide languages, audits Word headers/footers/footnotes and Excel chart sheets, and reports 'needs manual review' instead of guessing whenever the evidence can't be resolved from the file.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 19, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "pptx-xlsx-support-2026-07",
    badge: "New",
    text: "Now supporting Microsoft PowerPoint (.pptx) and Excel (.xlsx) files — upload a presentation or workbook for the same WCAG 2.1 AA accessibility audit as PDFs and Word documents, with findings and fix guidance tailored to each app.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 2, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
  {
    id: "docx-support-2026-07",
    badge: "New",
    text: "Now supporting Microsoft Word (.docx) files — upload a Word document for the same WCAG 2.1 AA accessibility audit as PDFs, with findings and fix guidance tailored to Word.",
    linkText: "",
    linkTo: "",
    /** Shown under the text so visitors can see the tool is actively maintained. */
    date: "July 1, 2026",
    /** Only shown while the app is on this WCAG version (null = always). */
    requiresWcagVersion: null as "2.1" | "2.2" | null,
  },
] as const;

// ---------------------------------------------------------------------------
// DEPLOYMENT
// ---------------------------------------------------------------------------

export const DEPLOY = {
  /**
   * The canonical production URL for this application.
   *
   * Used in:
   * - Shared report URLs returned by POST /api/reports
   * - CORS origin validation (production mode)
   * - nginx server_name directive
   *
   * SAFE TO CHANGE: Yes — update when migrating to a new domain.
   * ALSO UPDATE: nginx config, DNS A record, Let's Encrypt cert.
   */
  PRODUCTION_URL: "https://audit.icjia.app",

  /**
   * Development frontend URL (Nuxt dev server).
   * Used for CORS origin in development mode.
   *
   * SAFE TO CHANGE: Yes — if you change the Nuxt dev port, update this.
   */
  DEV_FRONTEND_URL: "http://localhost:5102",

  /** API server port (development and production) */
  API_PORT: 5103,

  /** Frontend server port (Nuxt dev / production) */
  WEB_PORT: 5102,

  /**
   * The network interface the app processes bind to IN PRODUCTION. Loopback by
   * default, so the ports are reachable only from the same host — nginx
   * proxies to 127.0.0.1, and no legitimate caller reaches the raw ports from
   * off-host (the fleet uses https://audit.icjia.app). This closes the
   * 2026-08-20 audit finding that the app listened on 0.0.0.0 behind only the
   * host firewall. Development always binds 127.0.0.1 (see resolveBindHost).
   *
   * The API reads this directly; the web (Nitro) reads it as the HOST env var
   * set in ecosystem.config.cjs — both must agree, pinned by a test.
   *
   * SAFE TO CHANGE: Set to "0.0.0.0" ONLY for a containerized deploy where the
   * reverse proxy runs on a different host/interface. On the current
   * single-droplet + nginx setup, keep it loopback.
   */
  BIND_HOST: "127.0.0.1",

  /**
   * The IANA time zone used wherever the service renders an instant for a
   * human reader — /status's *_chicago fields and the daily activity export's
   * file boundaries and timestamp_chicago column. The database stays UTC.
   *
   * A zone east of UTC would make the activity export's first written day
   * start before the usage log's purge boundary (the purge is on a UTC
   * instant; the export buckets local days and skips only the cutoff day) —
   * if you move this east, skip two days instead of one in exportWindow or
   * accept a partial first file.
   *
   * SAFE TO CHANGE: Yes, to the zone the service's readers live in. Changing
   * it after activity files exist re-cuts future days on the new zone; the
   * existing files keep their old boundaries (see docs/activity-export.md).
   */
  LOCAL_TIME_ZONE: "America/Chicago",

  /**
   * The `client_max_body_size` that nginx's `location /api/` block MUST carry,
   * in megabytes.
   *
   * THIS VALUE LIVES OUTSIDE THIS REPOSITORY. nginx is configured through
   * Forge, so nothing here can enforce it at runtime — this constant records
   * the contract, and deployLimits.test.ts fails the build if the caps below
   * ever outgrow it. Changing the number here does NOT change the server.
   *
   * Why it is not derived from ANALYSIS.MAX_FILE_SIZE_MB: the binding
   * constraint is REMEDIATION.MAX_FILE_SIZE_MB (50), which is deliberately
   * DOUBLE the 25 MB audit cap because remediation handles annual reports and
   * multi-section dossiers. Sizing the proxy to the audit cap alone silently
   * breaks remediation for every file between the two.
   *
   * That is not hypothetical. On 2026-08-13 this location block was narrowed
   * to 35 MB on the reasoning that 25 MB uploads + headroom was all that was
   * needed. Remediation uploads between 35 and 50 MB immediately began failing
   * with a 413 from nginx, before the request reached the app — invisible to
   * every test, because no test can see the proxy. Restored to 60 MB the same
   * day; this constant and its test exist so the reasoning cannot be repeated.
   *
   * SAFE TO CHANGE: Only together with the real nginx config. Raise nginx
   * FIRST, then this constant — never the other way round.
   */
  NGINX_CLIENT_MAX_BODY_SIZE_MB: 60,

  /**
   * Slack between the largest accepted upload and the proxy limit, covering
   * multipart boundaries, headers, and transfer encoding — the request is
   * always somewhat larger than the file inside it.
   *
   * SAFE TO CHANGE: Yes, upward. Lowering it below ~2 MB risks rejecting a
   * file that is legally sized but whose envelope pushes it over.
   */
  UPLOAD_HEADROOM_MB: 10,

  /**
   * The `proxy_read_timeout` that nginx's `location /api/` block MUST carry,
   * in seconds.
   *
   * THIS VALUE LIVES OUTSIDE THIS REPOSITORY, exactly like
   * NGINX_CLIENT_MAX_BODY_SIZE_MB above: nginx is configured through Forge, so
   * nothing here can enforce it. This constant records the contract, and
   * deployLimits.test.ts fails the build if the audit's own budget ever
   * outgrows it.
   *
   * Found in production on 2026-08-28, while verifying the v1.109.0 timeout
   * fix. The app had just been raised to allow a long document up to two
   * minutes; the proxy still carried `proxy_read_timeout 60s`. A 246-page
   * annual report the server audits in ~60-70s came back as an nginx HTML
   * `504 Gateway Time-out` — one the application never saw, never logged, and
   * left no failed-audit row for, because nginx hung up on a request the app
   * was still legitimately working on. Precisely the 2026-08-13 shape: a limit
   * in front of the app, invisible to every test.
   *
   * The browser's audit page is NOT affected — it creates a job and polls, so
   * each request is short. The exposed callers are the synchronous ones:
   * /api/analyze (the fallback path) and /api/audit-url, which the fleet
   * scanner uses on documents of exactly this size.
   *
   * 180s covers the worst case the app permits: since v1.109.0 qpdf and pdfjs
   * run in sequence, so their budgets ADD — QPDF_TIMEOUT_MS (30s) +
   * PDFJS_TIMEOUT_MS (120s) = 150s — plus headroom for the upload and the
   * response, which are outside that budget.
   *
   * SAFE TO CHANGE: Only together with the real nginx config. Raise nginx
   * FIRST, then this constant — never the other way round.
   */
  NGINX_PROXY_READ_TIMEOUT_S: 180,

  /**
   * Slack between the longest audit the app permits and the proxy's patience,
   * covering the upload itself and the response write — neither of which is
   * inside the analysis budget.
   *
   * SAFE TO CHANGE: Yes, upward.
   */
  PROXY_TIMEOUT_HEADROOM_S: 30,
} as const;

// ---------------------------------------------------------------------------
// PUBLIST (CLI publication-list audit)
// ---------------------------------------------------------------------------
// Settings for `a11y-audit publist` (apps/cli/src/commands/publist.ts and
// apps/cli/src/lib/graphql.ts), which fetches ICJIA's publication list over
// GraphQL, audits each file, and copies the generated HTML report into the
// web app's public/ directory so it's servable at /publist.
//
// SAFE TO CHANGE: Yes for all three values — none are scoring- or security-
// sensitive. Update GRAPHQL_ENDPOINT if the agency API moves; update
// WEB_PUBLIC_DIR if apps/cli or apps/web ever change location relative to
// each other.
// ---------------------------------------------------------------------------

export const PUBLIST = {
  /** ICJIA publications GraphQL API endpoint, queried by fetchPublications(). */
  GRAPHQL_ENDPOINT: "https://agency.icjia-api.cloud/graphql",

  /**
   * Publications fetched per GraphQL page. fetchPublications() pages through
   * the full result set, stopping once a page returns fewer than this many
   * rows.
   */
  PAGE_SIZE: 500,

  /**
   * Path to apps/web/public, relative to apps/cli/ (where publist's output
   * CSV/HTML files are written). Used to copy the generated publist.html
   * report so it's servable at /publist. Non-fatal if the path doesn't
   * resolve (e.g. a checkout without apps/web present).
   */
  WEB_PUBLIC_DIR: "../web/public",
} as const;

// ---------------------------------------------------------------------------
// SCORING WEIGHTS
// ---------------------------------------------------------------------------
// These weights control how much each accessibility category contributes to
// the overall score. They MUST sum to exactly 1.0.
//
// The weights reflect WCAG 2.1 priority: text extractability is the most
// fundamental requirement (a scanned PDF is completely inaccessible), followed
// by structural elements (title, headings, alt text) that affect the majority
// of assistive technology users.
//
// SAFE TO CHANGE: Yes — but with care. Changing weights changes every
// document's score. After changing, re-run `pnpm --filter api test:scoring`
// and update the .expected.json fixtures if the new weights are intentional.
//
// DO NOT CHANGE the keys — they are used as category IDs throughout the
// codebase and in stored audit log data. Renaming a key is a breaking change.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// SCORING PROFILES / GRADE / SEVERITY / WCAG MAP — moved to packages/shared
// ---------------------------------------------------------------------------
// These are pure, browser-safe data consumed by the web UI as well as the
// API scorer, so they live in @file-audit/shared (packages/shared/src/
// scoring.ts). Re-exported here so every existing `#config` import keeps
// working unchanged. Edit them THERE.
// ---------------------------------------------------------------------------
export {
  SCORING_PROFILES,
  SCORING_WEIGHTS,
  GRADE_THRESHOLDS,
  SEVERITY_THRESHOLDS,
  WCAG_CATEGORY_MAP,
} from "@file-audit/shared";

// ---------------------------------------------------------------------------
// DOCX (WORD) ANALYSIS
// ---------------------------------------------------------------------------
// Config for the Microsoft Word (.docx) accessibility checker, which runs
// alongside the PDF pipeline. A .docx is a ZIP of OOXML XML parsed in pure JS
// (jszip + fast-xml-parser, no external binary), so once extracted it reuses
// the PDF pipeline's scoring aggregation, grade/severity thresholds, WCAG map,
// conformance-verdict shape, and the entire report UI.
// ---------------------------------------------------------------------------

export const DOCX = {
  /**
   * Feature flag. When false, the API rejects .docx uploads/URLs (cleanly
   * falling back to PDF-only) and the frontend drops .docx from the dropzone
   * and its copy. Lets you keep the rock-solid PDF path and turn Word auditing
   * off with no code change. Default is ENABLED (on). PDF auditing is entirely
   * unaffected either way.
   *
   * Reads from env: set DOCX_ENABLED=false to disable. Both API and web read
   * the same value at startup; the web app exposes it via
   * runtimeConfig.public.docxEnabled.
   *
   * SAFE TO CHANGE: Yes — flip via env var (shell, or PM2's ecosystem.config
   * env block). Don't hardcode `false` here unless you want it off everywhere.
   */
  ENABLED: process.env.DOCX_ENABLED !== "false",

  /** Canonical MIME type for .docx (WordprocessingML). */
  MIME_TYPE: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",

  /**
   * Max UNCOMPRESSED bytes for any single part read out of the .docx ZIP
   * (document.xml, styles.xml, etc.). The 25 MB upload cap only limits the
   * COMPRESSED size — a decompression ("zip") bomb can inflate a <1 MB upload
   * to multiple GB and OOM the process. The reader checks the ZIP's declared
   * uncompressed size AND streams with a hard byte cap (declared size can be
   * forged), aborting past this limit. 30 MB covers even very large real
   * documents; a part bigger than this is not a legitimate Word file.
   *
   * SAFE TO CHANGE: Yes — lower for tighter memory, raise only with headroom.
   * fast-xml-parser's object tree is ~20× the XML string, so 30 MB → ~660 MB
   * heap per analysis; keep MAX_CONCURRENT_ANALYSES × this within the RAM budget.
   */
  MAX_UNCOMPRESSED_BYTES: 30 * 1024 * 1024,

  /**
   * Max number of paragraphs (<w:p>) analyzed. A document that decompresses
   * within MAX_UNCOMPRESSED_BYTES but is millions of tiny elements still costs
   * CPU/heap in the extract passes; this bounds it. 100k paragraphs ≈ a
   * ~2000-page document — far beyond any real report. Over the cap → rejected.
   *
   * SAFE TO CHANGE: Yes.
   */
  MAX_PARAGRAPHS: 100_000,

  /**
   * Wall-clock timeout (ms) for a single DOCX analysis, mirroring the PDF
   * pipeline's PDFJS_TIMEOUT_MS. Backstops the async decompression phase; the
   * synchronous parse/extract is bounded by the size + paragraph caps above.
   * On timeout the route returns 504.
   *
   * SAFE TO CHANGE: Yes.
   */
  ANALYSIS_TIMEOUT_MS: 20_000,

  /**
   * DOCX category weights. Word maps onto the same category IDs as PDF, except:
   *   - reading_order / form_accessibility / bookmarks are N/A for Word,
   *   - color_contrast is machine-checkable for Word (explicit + theme colors),
   *   - list_structure is a Word-specific category (real lists vs manual bullets),
   *   - text_extractability auto-passes (Word is always text-based) so it carries
   *     only a small weight — it must not hand a structureless doc free points.
   *
   * Weights need not sum to 1 — the scorer renormalizes across the applicable
   * (non-null) categories, exactly as it does for PDF N/A categories.
   *
   * SAFE TO CHANGE: Yes — same rules as SCORING_PROFILES.strict.weights. Keys
   * MUST match category IDs. Run `pnpm --filter api test:scoring` afterwards.
   */
  SCORING_WEIGHTS: {
    text_extractability: 0.05,
    title_language: 0.18,
    heading_structure: 0.18,
    alt_text: 0.18,
    table_markup: 0.12,
    color_contrast: 0.12,
    list_structure: 0.09,
    link_quality: 0.08,
  },
} as const;

// ---------------------------------------------------------------------------
// PPTX (POWERPOINT) ANALYSIS
// ---------------------------------------------------------------------------
// Config for the PowerPoint (.pptx) accessibility checker (v1.33.0). Same
// posture as DOCX: a ZIP of OOXML parts parsed in pure JS on the shared
// services/ooxml.ts core; reuses the PDF pipeline's scoring aggregation,
// grade/severity thresholds, WCAG map, conformance-verdict shape, and the
// report UI.
// ---------------------------------------------------------------------------

export const PPTX = {
  /** Feature flag — set PPTX_ENABLED=false to reject .pptx and hide it in the
   *  web UI (runtimeConfig.public.pptxEnabled). SAFE TO CHANGE: via env var. */
  ENABLED: process.env.PPTX_ENABLED !== "false",

  /** Canonical MIME type for .pptx (PresentationML). */
  MIME_TYPE: "application/vnd.openxmlformats-officedocument.presentationml.presentation",

  /** Max UNCOMPRESSED bytes per ZIP part (zip-bomb guard) — same rationale
   *  and budget math as DOCX.MAX_UNCOMPRESSED_BYTES. SAFE TO CHANGE. */
  MAX_UNCOMPRESSED_BYTES: 30 * 1024 * 1024,

  /** Max slides analyzed; over the cap → rejected (CPU/heap bound, the
   *  MAX_PARAGRAPHS analogue). 2,000 slides is far beyond any real deck.
   *  SAFE TO CHANGE. */
  MAX_SLIDES: 2000,

  /** Max total shapes across all slides; over the cap → rejected.
   *  SAFE TO CHANGE. */
  MAX_SHAPES: 100_000,

  /** Max any-depth count of paragraphs (<a:p>) + text runs (<a:r>) across all
   *  slides; over the cap → rejected. A single shape can legally hold an
   *  unbounded txBody, and those text elements — not the shape containers —
   *  drive the per-run contrast walk and per-paragraph list walk, so
   *  MAX_SHAPES alone does not bound them. This is the MAX_PARAGRAPHS analogue
   *  for PowerPoint. SAFE TO CHANGE. */
  MAX_TEXT_ELEMENTS: 200_000,

  /** Wall-clock timeout (ms) per analysis; route maps timeout → 504.
   *  SAFE TO CHANGE. */
  ANALYSIS_TIMEOUT_MS: 20_000,

  /**
   * PPTX category weights. PowerPoint maps onto the shared category IDs,
   * except:
   *   - slide_titles is PowerPoint-specific (every slide needs a title);
   *   - reading_order is ACTIVE (title-first-in-shape-tree is machine-checkable)
   *     — it is permanently N/A for Word;
   *   - heading_structure / bookmarks are omitted (slide titles are the
   *     PowerPoint outline); form_accessibility is a not-assessed placeholder.
   * Weights renormalize across applicable categories, as for PDF/DOCX N/A.
   * SAFE TO CHANGE: same rules as DOCX.SCORING_WEIGHTS.
   */
  SCORING_WEIGHTS: {
    text_extractability: 0.05,
    title_language: 0.14,
    slide_titles: 0.18,
    alt_text: 0.18,
    reading_order: 0.1,
    table_markup: 0.1,
    color_contrast: 0.1,
    list_structure: 0.07,
    link_quality: 0.08,
  },
} as const;

// ---------------------------------------------------------------------------
// XLSX (EXCEL) ANALYSIS
// ---------------------------------------------------------------------------

export const XLSX = {
  /** Feature flag — set XLSX_ENABLED=false to reject .xlsx and hide it in the
   *  web UI (runtimeConfig.public.xlsxEnabled). SAFE TO CHANGE: via env var. */
  ENABLED: process.env.XLSX_ENABLED !== "false",

  /** Canonical MIME type for .xlsx (SpreadsheetML). */
  MIME_TYPE: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

  /** Max UNCOMPRESSED bytes per ZIP part (zip-bomb guard) — same rationale as
   *  DOCX.MAX_UNCOMPRESSED_BYTES. SAFE TO CHANGE. */
  MAX_UNCOMPRESSED_BYTES: 30 * 1024 * 1024,

  /** Max worksheets analyzed; over the cap → rejected. SAFE TO CHANGE. */
  MAX_SHEETS: 200,

  /** Max total used-range cells (worksheet XML is the volume driver — this is
   *  the MAX_PARAGRAPHS analogue). Checked against the ACTUAL parsed `<c>`
   *  cells (any depth, accumulated across sheets) — never the self-reported
   *  `<dimension ref>`, which is attacker-controlled (see countCellsAnyDepth's
   *  doc comment in xlsxService.ts). Over the cap → rejected. SAFE TO CHANGE. */
  MAX_CELLS: 1_000_000,

  /** Max total drawing objects (pictures/charts) across all sheets; over the
   *  cap → rejected. Otherwise unbounded — limited only by
   *  MAX_UNCOMPRESSED_BYTES × MAX_SHEETS. Mirrors PPTX.MAX_SHAPES's DoS
   *  rationale. SAFE TO CHANGE. */
  MAX_DRAWING_OBJECTS: 100_000,

  /** Max total hyperlinks across all sheets; over the cap → rejected. Same
   *  unbounded-growth rationale as MAX_DRAWING_OBJECTS. SAFE TO CHANGE. */
  MAX_HYPERLINKS: 100_000,

  /** Max total defined tables across all sheets; over the cap → rejected.
   *  Worse than plain array growth: each <.../table> rel triggers a table-PART
   *  read + parse (a fan-out READ amplifier), bounded only by the 30 MB
   *  rels-part cap (~300k rels/sheet) × MAX_SHEETS. Pre-counted before any
   *  table part is read (see collectSheetContent). 10k far exceeds any
   *  legitimate workbook while bounding the fan-out. SAFE TO CHANGE. */
  MAX_TABLES: 10_000,

  /** Max total distinct drawing PARTS (relationships) across all sheets;
   *  over the cap → rejected. A legitimate sheet has ~1 drawing rel (Excel
   *  packs every drawing on a sheet into one drawingN.xml). Same fan-out
   *  READ-amplifier class as MAX_TABLES: each `/drawing` rel triggers a
   *  drawing-PART read + parse BEFORE MAX_DRAWING_OBJECTS can even be
   *  checked against that part's content, bounded only by the 30 MB
   *  rels-part cap (~300k rels/sheet) × MAX_SHEETS. Pre-counted before any
   *  drawing part is read (see collectSheetContent) — mirrors MAX_TABLES'S
   *  pre-count-before-read pattern exactly.
   *  RB3-3 [pre-merge re-audit]: tightened from 10,000 -> 1,000. The review
   *  benchmarked ~729ms/rel for a large, object-sparse drawing part, so only
   *  ~28 such rels reach the 20s ANALYSIS_TIMEOUT_MS — the 10,000 cap never
   *  engaged for that shape; it was a count-only bound, not a cost bound.
   *  1,000 still comfortably exceeds any legitimate workbook (~1 rel/sheet
   *  × MAX_SHEETS=200) while shrinking the window; MAX_AUX_PART_BYTES below
   *  closes the rest of the gap on the SIZE dimension. SAFE TO CHANGE. */
  MAX_DRAWING_RELS: 1_000,

  /** Cumulative UNCOMPRESSED bytes actually read across every drawing +
   *  defined-table PART in a workbook (all sheets combined) — tracked in
   *  collectSheetContent's `counts.auxPartBytes` accumulator, checked right
   *  after each part is read, over the cap → rejected.
   *  RB3-3 [pre-merge re-audit]: closes a gap MAX_DRAWING_RELS/MAX_TABLES
   *  leave open even after being count-tightened: a HANDFUL of near-max-size
   *  (MAX_UNCOMPRESSED_BYTES, 30 MB), object-/row-sparse parts each pass the
   *  per-part cap individually and never approach the rel-COUNT cap, yet
   *  parsing each ~30 MB part still costs real wall-clock time (benchmarked
   *  ~729ms for one such drawing part) — few enough parts that the count cap
   *  doesn't engage before the 20s ANALYSIS_TIMEOUT_MS eventually would. This
   *  budget fails fast on the SIZE dimension instead, independent of count:
   *  ~1.6x one MAX_UNCOMPRESSED_BYTES part — room for one legitimate
   *  full-sized part plus incidental small ones, but not a second full-sized
   *  one. A legitimate workbook's drawing/table XML is KB-scale — nowhere
   *  close. SAFE TO CHANGE. */
  MAX_AUX_PART_BYTES: 48 * 1024 * 1024,

  /** Wall-clock timeout (ms) per analysis; route maps timeout → 504.
   *  SAFE TO CHANGE. */
  ANALYSIS_TIMEOUT_MS: 20_000,

  /**
   * XLSX category weights. Excel maps onto the shared category IDs, except:
   *   - sheet_names is Excel-specific (no default "Sheet1" names) and is
   *     REPORTED, NOT GRADED: weight 0 since 2026-11-18 (decision 3) — it
   *     never scored anything but a constant 100, which padded every
   *     workbook's average;
   *   - title_language scores on the title alone (Excel stores no document
   *     language — the gate lists 3.1.1 as not assessed);
   *   - table_markup carries the most weight: data as real table objects with
   *     header rows is THE Excel accessibility fundamental — and with no
   *     defined table it is NOT ASSESSED (2026-11-18), not a free 100;
   *   - heading_structure / reading_order / list_structure / bookmarks are
   *     omitted; form_accessibility is a not-assessed placeholder.
   * SAFE TO CHANGE: same rules as DOCX.SCORING_WEIGHTS.
   */
  SCORING_WEIGHTS: {
    text_extractability: 0.05,
    title_language: 0.12,
    sheet_names: 0,
    table_markup: 0.25,
    alt_text: 0.18,
    color_contrast: 0.12,
    link_quality: 0.1,
  },
} as const;

// ---------------------------------------------------------------------------
// OOXML (DOCX/PPTX/XLSX) SHARED ZIP-PACKAGE LIMITS
// ---------------------------------------------------------------------------
// Aggregate limits enforced once per package, right after JSZip.loadAsync and
// before any part is read — shared by the docx/pptx/xlsx extractors via
// assertZipWithinLimits() in services/ooxml.ts. The per-format
// MAX_UNCOMPRESSED_BYTES constants above bound any ONE part; they say nothing
// about the SUM across every part a package can legally contain (styles,
// dozens of slides/sheets, media, drawings, tables, rels, theme, core/app
// props). A zip built from many separately-legal-sized parts can still cost
// gigabytes of cumulative decompression across a single analysis, and a zip
// with an enormous number of tiny entries costs real CPU/memory just parsing
// JSZip's central directory, before any part is ever read. These two checks
// close both gaps and apply to every OOXML format uniformly.
//
// SAFE TO CHANGE: Yes for both values — pick values comfortably above any
// real-world Word/PowerPoint/Excel document; see each constant's note.
// ---------------------------------------------------------------------------

export const OOXML = {
  /**
   * Maximum number of entries (files + directories) in the ZIP central
   * directory. Real documents rarely exceed a few hundred parts even with
   * many embedded images; 10,000 leaves generous headroom while bounding a
   * "many tiny files" package designed to cost CPU/memory in JSZip's own
   * central-directory parse before any content is even read.
   *
   * SAFE TO CHANGE: Yes.
   */
  MAX_ZIP_ENTRIES: 10_000,

  /**
   * Maximum SUM of every entry's declared uncompressed size (bytes) across
   * the whole package. Checked once, right after JSZip.loadAsync, against
   * the ZIP central directory's declared sizes (cheap — no decompression
   * happens yet). Each per-format MAX_UNCOMPRESSED_BYTES (30 MB) already
   * bounds any single part; this bounds the total across ALL parts, so a
   * package built from many separately-legal-sized parts can't add up to
   * an unbounded decompression bill. 512 MB is ~17x one full-sized part —
   * comfortably above any legitimate Word/PowerPoint/Excel file (whose real
   * total is normally single-digit MB to tens of MB even with heavy
   * embedded media) while still bounding the aggregate.
   *
   * Declared sizes are attacker-controlled metadata (same caveat as
   * readCapped's fast-reject check in ooxml.ts) — this is a cheap
   * fast-fail, not the only guard; readCapped's streaming per-part cap
   * remains the authoritative defense against a forged declared size.
   *
   * SAFE TO CHANGE: Yes.
   */
  MAX_TOTAL_UNCOMPRESSED_BYTES: 512 * 1024 * 1024,
} as const;

// ---------------------------------------------------------------------------
// PDF ANALYSIS LIMITS
// ---------------------------------------------------------------------------
// Operational limits for the PDF analysis pipeline. These protect the server
// from resource exhaustion and define category-specific behavior thresholds.
//
// SAFE TO CHANGE: Yes for all values, but read the notes on each.
// ---------------------------------------------------------------------------

export const ANALYSIS = {
  /**
   * Maximum file upload size in megabytes.
   *
   * Enforced in three places (all must agree):
   * 1. multer `limits.fileSize` in uploadMiddleware.ts
   * 2. nginx `client_max_body_size` (set to this + 10MB headroom for headers)
   * 3. Frontend file picker validation (immediate user feedback)
   *
   * SAFE TO CHANGE: Yes — but increasing above 50MB on a 4GB droplet risks
   * OOM kills during concurrent uploads. If you increase this, also increase
   * the nginx `client_max_body_size` in the Forge nginx config.
   *
   * 2026-08-13: raised 15 -> 25. The first complete fleet audit since
   * 2026-07-02 graded 1,966 PDFs and hit this cap on six of them — legitimate
   * published agency documents (a 17.3 MB budget packet, a 20.9 MB HR
   * newsletter, two ILFVCC protocol documents) that the 15 MB cap refused with
   * HTTP 413. The measured boundary was exact: the largest successfully graded
   * file was 14.3 MB, the smallest rejection 17.3 MB.
   *
   * Why 25 and not 64: two of the six are 49.4 MB and 59.7 MB drone reports.
   * Admitting those means 2 x ~60 MB buffers under MAX_CONCURRENT_ANALYSES,
   * which is past the 50 MB this note already warns about on a 4 GB droplet.
   * 25 MB clears four of the six and keeps worst-case buffer memory at
   * 2 x 25 = 50 MB. The two outsized reports stay rejected on purpose — a
   * 60 MB PDF is its own accessibility problem, and raising a shared server
   * limit is the wrong lever for it.
   */
  MAX_FILE_SIZE_MB: 25,

  /**
   * QPDF subprocess timeout in milliseconds.
   * If QPDF hasn't finished parsing within this window, the process is killed
   * and the API returns HTTP 504.
   *
   * SAFE TO CHANGE: Yes — increase if legitimate complex PDFs are timing out.
   * Decrease if you want faster failure on adversarial inputs. 30s is a
   * reasonable default; most PDFs finish in under 5s.
   */
  QPDF_TIMEOUT_MS: 30_000,

  /**
   * Maximum stdout buffer for QPDF JSON output, in bytes.
   * QPDF's `--json` output can be very large for PDFs with deep structure
   * trees or many objects. If the output exceeds this, execFileSync throws.
   *
   * SAFE TO CHANGE: Yes — increase if you see "maxBuffer exceeded" errors
   * on legitimate PDFs. 50MB handles most documents; very complex government
   * reports with thousands of tagged elements may need more.
   */
  QPDF_MAX_BUFFER: 50 * 1024 * 1024,

  /**
   * Address-space limit for every qpdf process, in megabytes — enforced by
   * the operating system (packages/analyzer/src/limitedCommand.ts). A PDF
   * built from object streams that inflate a thousand to one made qpdf use
   * 3.3 GB from a 1.6 MB upload; with this limit it fails instead, and the
   * audit carries on with what pdf.js could read.
   *
   * Address space is larger than memory actually used (it counts shared
   * libraries and reserved-but-untouched ranges), so this sits well above
   * what qpdf needs for a legitimate 25 MB PDF. Linux only: macOS does not
   * support the limit and runs without it.
   *
   * SAFE TO CHANGE: Yes — raise it if a legitimate large PDF is reported as
   * unreadable by qpdf on the server while pdf.js reads it; lower it on a
   * small server. 0 turns the limit off.
   */
  QPDF_MAX_ADDRESS_SPACE_MB: 2048,

  /**
   * Longest single string an analysis result may carry, in characters. A
   * document's own title, author or keywords are quoted in its report; this
   * stops a file whose "title" is megabytes long from producing a report
   * megabytes long (packages/analyzer/src/resultLimits.ts). Longer strings
   * are cut and end in "…".
   *
   * SAFE TO CHANGE: Yes — the longest string across the reference documents
   * is under 1,000 characters.
   */
  MAX_RESULT_STRING_CHARS: 4000,

  /**
   * Largest whole analysis result an analysis process may hand back, in
   * bytes of JSON. Past it the audit ends as "needs more than the checker
   * allows" (504) instead of the result being loaded into the API process.
   *
   * SAFE TO CHANGE: Yes — the largest real report measured is about 0.3 MB.
   */
  MAX_RESULT_BYTES: 4 * 1024 * 1024,

  /**
   * Wall-clock cap for the pdfjs extraction pass, in milliseconds.
   * Unlike QPDF (a subprocess with its own timeout), pdfjs runs in-process,
   * so a pathological PDF — millions of operators, a huge page count — can
   * otherwise pin one of the MAX_CONCURRENT_ANALYSES slots indefinitely. On
   * timeout the analysis is abandoned (HTTP 504) and the slot is freed so a
   * single adversarial upload can't starve the queue.
   *
   * 120s since 2026-08-28 (was 60s), for breathing room on the long reports
   * this tool exists to check. Measured on the production droplet, a 246-page
   * annual report needs ~15s of pdfjs work idle and ~41s while a veraPDF pass
   * competes for the two cores — 60s left almost no margin on exactly the
   * documents that matter most. The overlay's "up to two minutes" copy is
   * pinned to this number by ProcessingOverlay.test.ts: move them together.
   *
   * SAFE TO CHANGE: Yes — raise if legitimate large documents time out;
   * lower for faster failure on adversarial inputs.
   */
  PDFJS_TIMEOUT_MS: 120_000,

  // -- The PDF analysis process (v1.183.0) ---------------------------------
  // A PDF is parsed in a child process of its own, killed when its time or
  // memory runs out (packages/analyzer/src/pdfRunner.ts, pdfWorker.ts).
  // Before that, pdf.js ran inside the API: a crafted 1.2 MB file held the
  // whole service at 100% CPU for minutes, because a timeout cannot fire on
  // the thread it is timing (red-team review 2026-11-25, finding 1).

  /**
   * Resident memory, in MB, above which a PDF analysis process is killed by
   * its own watchdog. A crafted 385 KB PDF reached 1,536 MB; real documents
   * measured on the production droplet stay far below this.
   *
   * SAFE TO CHANGE: Yes — but keep MAX_CONCURRENT_ANALYSES × this, plus the
   * API itself and the veraPDF JVMs, inside the droplet's RAM (4 GB: 2 × 900
   * leaves room). Raise it if real, very large PDFs are refused with
   * "needed more memory or time than the checker allows".
   */
  PDF_WORKER_MAX_RSS_MB: 900,

  /**
   * V8 heap ceiling for a PDF analysis process, in MB
   * (`--max-old-space-size`). Below PDF_WORKER_MAX_RSS_MB on purpose: the
   * heap is only part of what the process holds, and a heap that hits this
   * exits cleanly with its own error instead of being killed.
   * SAFE TO CHANGE: keep it below PDF_WORKER_MAX_RSS_MB.
   */
  PDF_WORKER_MAX_OLD_SPACE_MB: 768,

  /**
   * Added to QPDF_TIMEOUT_MS for the first phase of a PDF analysis process:
   * the time the process itself needs to start and load the engine before
   * qpdf's own clock is running. ~0.5 s idle; generous because a busy
   * two-core droplet starts processes slowly.
   * SAFE TO CHANGE: Yes.
   */
  PDF_WORKER_STARTUP_ALLOWANCE_MS: 15_000,

  /**
   * Added to PDFJS_TIMEOUT_MS before the parent kills the process: a file
   * that yields gets its clean "timed out" error from inside the process at
   * PDFJS_TIMEOUT_MS; one that never yields is killed this much later.
   * SAFE TO CHANGE: Yes — a few seconds.
   */
  PDF_WORKER_KILL_GRACE_MS: 5_000,

  /**
   * The same two memory ceilings for the Word / PowerPoint / Excel analysis
   * process (packages/analyzer/src/ooxmlRunner.ts), in MB. That process was
   * already killed at its time limit; until v1.183.0 nothing limited its
   * memory, and a crafted 45 KB .docx whose one part inflates to 29 MB was
   * measured at 1.0 to 1.6 GB (red-team review 2026-11-25) — two at once
   * could exhaust the server before either timed out.
   * SAFE TO CHANGE: the same rule as the PDF pair above.
   */
  OOXML_WORKER_MAX_RSS_MB: 900,
  OOXML_WORKER_MAX_OLD_SPACE_MB: 768,

  /**
   * Maximum number of PDFs being analyzed simultaneously.
   * Implemented as a semaphore in pdfAnalyzer.ts. Requests beyond this limit
   * wait in a queue (or return 503 if the queue is also full).
   *
   * SAFE TO CHANGE: Yes — but on a 4GB droplet, 2 is the safe maximum.
   * Each analysis can consume 50MB+ in memory (multer buffer + QPDF process).
   * Increase only if you upgrade the droplet's RAM.
   */
  MAX_CONCURRENT_ANALYSES: 2,

  /**
   * Maximum number of analyses allowed to WAIT for one of the
   * MAX_CONCURRENT_ANALYSES slots. A request arriving when this many are
   * already waiting is refused at once (HTTP 503) instead of joining the line.
   *
   * Why it exists (2026-11-12): the comment above always promised "503 if the
   * queue is also full", but no limit existed — only the 60-second wait. Every
   * waiter is already holding its upload in memory (up to MAX_FILE_SIZE_MB),
   * so one caller inside the rate limit could park a hundred 25 MB buffers and
   * push the API past its memory cap, dropping every in-flight audit.
   *
   * 10 waiters x 25 MB is 250 MB at the very worst, and with two slots and
   * typical audits of a few seconds the tenth waiter would be close to the
   * 60-second limit anyway.
   *
   * SAFE TO CHANGE: Yes — raise only together with the process memory cap in
   * ecosystem.config.cjs.
   */
  MAX_QUEUED_ANALYSES: 10,

  /**
   * How many of ONE caller's documents may wait in that line at once. A
   * caller already at this number is told so (HTTP 503, like any other
   * "busy") and the document is accepted when one of theirs finishes; a job
   * retries by itself (ANALYZE_JOB.BUSY_RETRY_TOTAL_MS).
   *
   * Why (2026-12-04): the line was first-in-first-out with no idea who was
   * asking, so one address could fill all MAX_QUEUED_ANALYSES places and
   * every other visitor was refused at once. Six leaves room for a batch
   * (the page keeps two files in flight) and for several people behind one
   * shared address, and four places for everyone else.
   *
   * The service token is not limited by this.
   *
   * SAFE TO CHANGE: Yes — keep it well under MAX_QUEUED_ANALYSES.
   */
  MAX_QUEUED_PER_CALLER: 6,

  /**
   * How many analyses ONE caller may have RUNNING at once. Further documents
   * from that caller wait their turn, even when a slot is free.
   *
   * Why (2026-12-04): a review built a 41 KB PDF that holds a slot for 60–100
   * seconds. The hourly limit counts requests, not the time they cost, so a
   * few of those from one address held both slots, and a second address's
   * upload waited a minute and was told the server was busy. With this at 1,
   * one caller can never hold every slot: replayed against the fix, the
   * second address was served while the first still had documents waiting.
   *
   * The cost: two people behind one shared address (an office network) who
   * upload at the same moment are checked one after the other, not side by
   * side. Typical documents take a few seconds. It also slows a batch: the
   * page sends two files at a time (BATCH concurrency in apps/web), and the
   * second now waits for the first, so a 25-file batch takes about as long
   * as its files do one after another, where before two ran side by side.
   * (An earlier version of this comment said the page sends one at a time.
   * It does not.)
   *
   * The service token is not limited by this.
   *
   * SAFE TO CHANGE: Yes — but at MAX_CONCURRENT_ANALYSES one caller can again
   * hold every slot.
   */
  MAX_RUNNING_PER_CALLER: 1,

  /**
   * How far back a caller's analysis time is remembered, for deciding whose
   * turn is next: the free slot goes to the waiting caller that has used the
   * least analysis time in this window. In memory only.
   *
   * SAFE TO CHANGE: Yes.
   */
  CALLER_USAGE_WINDOW_MS: 10 * 60 * 1000,

  /**
   * How often the service checks a small document of its own through the
   * real analysis path (apps/api services/selfTest.ts). Two failures in a
   * row put `self_test` in `degraded` on /status; one success clears it.
   * The document is built in memory, holds one invented line, and is not
   * recorded or counted.
   *
   * SAFE TO CHANGE: Yes. Each run uses one analysis slot for about a second.
   */
  SELF_TEST_EVERY_MS: 15 * 60 * 1000,

  /**
   * The `Retry-After` value, in seconds, sent with every 503 that means "the
   * analysis line is full" (or a page-audit slot is busy). Without the header
   * an automated client can only guess; the fleet client honours it in full.
   *
   * SAFE TO CHANGE: Yes. A typical analysis takes a few seconds, so a slot
   * usually frees well inside this.
   */
  BUSY_RETRY_AFTER_S: 10,

  /**
   * Minimum page count to require bookmarks/outlines.
   * Documents with fewer pages than this score N/A on the Bookmarks category
   * instead of being penalized for missing bookmarks.
   *
   * SAFE TO CHANGE: Yes — WCAG doesn't specify an exact threshold. 10 is
   * conservative. Some organizations use 4 or 5 pages.
   */
  BOOKMARKS_PAGE_THRESHOLD: 10,

  /**
   * Reading order: fraction of out-of-order MCIDs that triggers a score
   * reduction. If more than this fraction of content items are out of
   * sequence relative to the page content stream, the reading order score
   * drops from 100 to 50.
   *
   * SAFE TO CHANGE: Yes — increase to be more lenient (e.g., 0.30 = allow
   * 30% out-of-order before penalizing), decrease to be stricter.
   */
  READING_ORDER_DISORDER_THRESHOLD: 0.2,
} as const;

// ---------------------------------------------------------------------------
// RATE LIMITS
// ---------------------------------------------------------------------------
// Per-endpoint rate limiting via express-rate-limit. Each limiter has a
// `max` (requests allowed) and `windowMs` (time window in milliseconds).
//
// Limiters key by IP (held in memory only, never stored — see
// rateLimiter.ts); the privileged tier shares one bucket.
//
// SAFE TO CHANGE: Yes for all values. Increase `max` if legitimate users
// are hitting limits; decrease if you see abuse. The in-memory store resets
// on server restart — this is fine for single-instance deployment.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// PRIVILEGED API TOKEN (rate-limit tier + allowlist bypass)
// ---------------------------------------------------------------------------
// A single static bearer token, supplied at runtime via the
// API_PRIVILEGED_TOKEN environment variable (PM2 env / Forge / /etc/environment
// — never committed). A request carrying `Authorization: Bearer <token>` that
// matches it is promoted from the strict anonymous tier to the privileged one:
//
//   1. Rate limits   — the generous `privileged` numbers below instead of the
//                      strict `anon` numbers.
//   2. URL allowlist — the caller may audit ANY public URL, not just the
//                      ICJIA / illinois.gov allowlist (applied in the route
//                      handlers — see apps/api/src/routes/analyze-url.ts,
//                      audit-url.ts, audit-url-page.ts).
//
// It is a SERVICE credential for the fleet integration — the tool has no
// user accounts or sign-in (v1.68.0). It grants ONLY those two things and
// never bypasses the private/reserved-IP SSRF block, the size caps, or the
// concurrency semaphores — a leaked token cannot reach internal services.
//
// Empty/unset → feature off → every request gets the strict tier (fail-safe).
// The match is a constant-time compare in rateLimiter.ts (isPrivilegedRequest),
// which reads process.env directly at request time.
// ---------------------------------------------------------------------------

/**
 * Report an issue / Request a feature (routes/feedback.ts). The key,
 * the sender and the recipients are environment variables, never config.
 *
 * SAFE TO CHANGE: Yes. Keep the two limits low: this is a public form that
 * sends email. MAX is in characters; the pages enforce the same numbers.
 */
export const FEEDBACK = {
  MAX: { title: 150, description: 6000, expected: 3000, details: 3000, replyTo: 254 },
  /** A form sent sooner than this after it opened was not typed by a person. */
  MIN_ELAPSED_MS: 3_000,
  /** Reports sent, over rolling windows (services/feedbackLimits.ts). The
   *  per-address and per-network limits are what keep one person from using up
   *  everybody's. A report is one email per recipient. */
  PER_ADDRESS_PER_DAY: 3,
  /** One IPv6 /48, which a single customer may hold whole. */
  PER_NETWORK_PER_DAY: 6,
  TOTAL_PER_HOUR: 8,
  TOTAL_PER_DAY: 20,
  /** Calls to the mail service, accepted or not. A refused call is given back
   *  above and never here. */
  CALLS_PER_HOUR: 30,
  CALLS_PER_DAY: 60,
  /** No calls for this long after the mail service says 401, 403 or 429. */
  PAUSE_MS: 60_000,
  /** The largest request body /api/feedback reads, in bytes. */
  BODY_LIMIT_BYTES: 64 * 1024,
  HOUR_MS: 60 * 60 * 1000,
  DAY_MS: 24 * 60 * 60 * 1000,
  SEND_TIMEOUT_MS: 10_000,
} as const;

export const RATE_LIMITS = {
  /** POST /api/feedback — keyed by IP. Every attempt counts, sent or not. */
  feedback: { max: 10, windowMs: 60 * 60 * 1000 }, // 10 per hour

  /**
   * The four audit endpoints — /api/analyze, /api/analyze-url,
   * /api/audit-url, /api/audit-url-page. Two-tier (see the privileged-token
   * note above):
   *
   *   anon       — no/invalid token. Keyed by IP. The abuse ceiling for the
   *                public tool. Sized to admit one pass of a known automated
   *                client (icjia-drone-app, ~320 files from a single IP) with
   *                retry headroom, while blocking the "thousands of requests
   *                an hour" abuse case.
   *   privileged — valid Bearer token. Single shared 'privileged' bucket.
   *                Sized for the ICJIA fleet-audit pipeline (~5000 PDFs /
   *                ~657 pages re-audited across passes).
   *
   * The true resource ceiling is MAX_CONCURRENT_ANALYSES /
   * MAX_CONCURRENT_PAGE_AUDITS (= 2 each), so the privileged tier can be
   * generous without risking the droplet.
   *
   * SAFE TO CHANGE: Yes.
   */
  analyze: {
    windowMs: 60 * 60 * 1000, // 1 hour
    anon: 500, // 500 / hour / IP  (no token)
    privileged: 5000, // 5000 / hour      (with token)
    // v1.167.0: a PRIVILEGED request answered from a stored report (the
    // /audit-url and /audit-url-page dedup branches) is refunded, so only
    // real analyses draw on the 5000. See markServedFromStore in
    // apps/api/src/middleware/rateLimiter.ts.
  },

  /**
   * POST /api/audit-url-page — on top of `analyze` above. A page audit that
   * is not answered from a stored report starts a headless browser against
   * someone else's site, so it has a smaller allowance of its own
   * (2026-12-04: at 500 an hour one address could aim 500 browser loads an
   * hour at any approved site). The fleet's token keeps the larger number;
   * its requests answered from a stored report are refunded as before.
   *
   * Since 2026-12-23 the route refuses a request without the service token
   * (requireServiceToken in audit-url-page.ts), so `anon` is a second lock: it
   * would apply only if that check were ever removed.
   *
   * SAFE TO CHANGE: Yes.
   */
  pageAudit: {
    windowMs: 60 * 60 * 1000,
    anon: 30, // 30 / hour / IP  (no token)
    privileged: 5000,
  },

  /** POST /api/reports — keyed by IP (anonymous mode).
   *  Prevents a single source from filling the shared_reports table. */
  reports: { max: 10, windowMs: 60 * 60 * 1000 }, // 10 per hour
  /** POST /api/bulk-from-inventory — one unauthenticated request fans out
   *  into up to 100 server-side fetches and analyses. Keyed by IP; its own
   *  budget rather than the share-link limiter's (2026-09-02). */
  bulk: { max: 3, windowMs: 60 * 60 * 1000 }, // 3 per hour

  /**
   * All routes — catch-all burst guard against request floods. Two-tier,
   * same token check as `analyze`:
   *   anon       — 100/min/IP  (reverted from the fleet campaign's 1000/min,
   *                which had been applied to everyone).
   *   privileged — 1000/min, so a token-authenticated fleet run isn't
   *                throttled per-minute before the hourly `analyze` tier
   *                matters (icjia.illinois.gov has ~657 pages; the page-audit
   *                burst previously hit 100/min → 499 HTTP 429s, which is why
   *                the privileged tier exists).
   *
   * EXEMPTION: GET /api/remediate/:jobId/status is skipped here (see
   * isRemediationStatusRequest in rateLimiter.ts) and governed by
   * `remediationStatus` below instead — the remediation progress page
   * polls it, and that polling must not drain the budget shared with
   * real endpoints (it did in v1.32.0: a >25 s job hit this cap and the
   * UI showed "Too many requests" mid-remediation).
   */
  global: {
    windowMs: 60 * 1000, // 1 minute
    anon: 100, // 100 / min / IP   (no token)
    privileged: 1000, // 1000 / min      (with token)
  },

  /**
   * GET /api/remediate/:jobId/status — the remediation progress poll,
   * exempt from `global` (see above) and capped here per IP instead.
   * The endpoint is a single prepared-statement SELECT by primary key,
   * so the guard only needs to stop request floods, not meter usage.
   *
   * Sizing: the client polls at 1 s (60/min/job, backing off on 429);
   * 600/min admits ~10 concurrent jobs/tabs from one office IP before
   * throttling. The client treats a 429 here as silent backoff, never
   * a job failure.
   *
   * SAFE TO CHANGE: Yes. Keep max ≥ 300 (asserted in rateLimiter.test.ts)
   * so a handful of parallel jobs can't reintroduce the v1.32.0 bug.
   */
  remediationStatus: { max: 600, windowMs: 60 * 1000 }, // 600 / min / IP

  /**
   * GET /api/analyze-job/:id — the audit progress poll. Exempt from `global`
   * for the same reason as the remediation poll (review 2026-11-12): two
   * people behind one office NAT polling at the same time drained the shared
   * 100/min budget, 429'd each other and lost healthy audits. The endpoint is
   * an in-memory Map lookup gated by the job's own bearer token, so this
   * guard only has to stop floods.
   *
   * SAFE TO CHANGE: Yes. Keep max ≥ 300 (asserted in rateLimiter.test.ts).
   */
  analyzeJobStatus: { max: 600, windowMs: 60 * 1000 }, // 600 / min / IP

  /**
   * GET /api/status — the public service-status document, exempt from
   * `global` (see above) and capped here per IP instead.
   *
   * Why it needs its own bucket: /status is served to the browser via the
   * Nitro tier, whose loopback proxy shares the API's single 127.0.0.1
   * rate bucket. Left under `global`, ordinary site traffic could exhaust
   * that bucket and make the status page — the thing you consult when the
   * site looks unwell — fail exactly when it matters.
   *
   * Sizing: responses are served from cache almost always (see STATUS
   * below), so the cost per request is a JSON serialization. 120/min/IP
   * leaves enormous headroom over any uptime monitor's poll rate while
   * still stopping a flood.
   *
   * SAFE TO CHANGE: Yes.
   */
  status: { max: 120, windowMs: 60 * 1000 }, // 120 / min / IP
} as const;

// ---------------------------------------------------------------------------
// SHARED REPORTS (Phase 2)
// ---------------------------------------------------------------------------

export const SHARED_REPORTS = {
  /**
   * Number of days before a shared report link expires.
   * After this, GET /api/reports/:id returns 410 ("link has expired") while
   * the row still exists, and 404 once the cleanup sweep has physically
   * deleted it (see PURGE_GRACE_DAYS below — v1.51.0; before that, expired
   * rows were never deleted and the table grew without bound).
   *
   * SAFE TO CHANGE: Yes. Longer = more useful for recipients but more
   * database storage. 365 days is sized for the auditor / fleet-inventory
   * use case: ICJIA's fleet audit lists every PDF across all sites, runs
   * on a multi-month cadence, and the resulting CSV / HTML report needs
   * to stay valid for at least a year so reviewers can click through to
   * the full audit details for any flagged file.
   */
  EXPIRY_DAYS: 365,

  /**
   * Days AFTER expiry before a shared report row is physically deleted by
   * the cleanup sweep (total lifetime = EXPIRY_DAYS + PURGE_GRACE_DAYS,
   * ~395 days by default).
   *
   * The grace window exists for the read gate's UX: while the row exists,
   * an expired link answers 410 "This report link has expired" — telling
   * the visitor their link was once real. Purging at the moment of expiry
   * would collapse every expired link straight to a bare 404. Thirty days
   * covers the realistic window in which someone clicks a just-expired
   * link; after that the distinction stops earning its storage.
   *
   * Rows can carry up to MAX_PAYLOAD_BYTES of report_json each (including
   * document-derived strings — see data-retention § 8a), so this purge is
   * both the growth bound and a privacy property; the public policy states
   * the two-stage lifecycle in § 7.
   *
   * SAFE TO CHANGE: Yes. 0 = delete at expiry (every expired link becomes
   * 404 immediately). Coordinate with the data-retention page § 7 row.
   */
  PURGE_GRACE_DAYS: 30,

  /**
   * How many saved reports of ONE document are kept. When a document is
   * checked again by a newer version of the engine (the fleet's re-runs after
   * a release do this for every document), a new report is stored beside the
   * old one. Without a limit every release added the whole fleet again: on
   * 2026-12-04 the table held 18,610 reports for 9,563 documents, 770 MB of
   * report text, and one document had 19.
   *
   * A document's reports from its newest KEEP_PER_DOCUMENT ENGINE VERSIONS
   * are kept; reports from older versions are deleted by the retention
   * sweep. (Counted by version, not by row: a caller cannot make up a
   * version, so nobody can push a report out by adding rows. A report stored
   * before versions were recorded, 2026-11-12, counts as a version of its
   * own; nothing can add one of those any more.) A link to a deleted one answers
   * "report not found", so an inventory made three or more engine versions
   * ago may hold links that no longer open; its newest two always do. The
   * owner chose two on 2026-12-04.
   *
   * Counted per stored fingerprint: a document's content hash, or a web
   * page's address. A report someone saved by hand from the site ("seal:"
   * fingerprints) is one of a kind and is never counted or removed by this.
   *
   * SAFE TO CHANGE: Yes. A larger number keeps more; it never brings a
   * deleted report back.
   */
  KEEP_PER_DOCUMENT: 2,

  /**
   * The most superseded reports one sweep deletes. Deleting overwrites each
   * row with zeros, and the database is busy while it does: the first sweeps
   * after this rule arrived had about 4,000 reports (270 MB) to remove.
   *
   * SAFE TO CHANGE: Yes.
   */
  SUPERSEDED_BATCH: 300,

  /**
   * Number of days before audit_log rows are eligible for cleanup.
   *
   * audit_log is the canonical "this content has been audited" record
   * (v1.20.1+). Every audit path writes a row. Without retention,
   * audit_log grows unbounded — a slow-burn DoS vector that the
   * v1.20.1 red/blue review flagged as P2.3. 365 days matches the
   * shared-report retention so audit-related records age out
   * together.
   *
   * Rows store only metadata (hash, score, grade,
   * timestamp) — no PDF content — so retention is cheap. A 100-PDF
   * fleet at ~200 bytes per row adds ~7 MB per year of audits.
   *
   * SAFE TO CHANGE: Yes. Longer = better forensic trail; shorter =
   * less DB storage. Coordinate with managers if you alter this.
   */
  AUDIT_LOG_RETENTION_DAYS: 365,

  /**
   * Maximum size of the report JSON payload in bytes.
   * Enforced via express.json({ limit: ... }) on the reports route.
   * Prevents oversized payloads from inflating the SQLite database.
   *
   * SAFE TO CHANGE: Yes — 1MB accommodates reports with many findings.
   * Increase only if legitimate reports are being rejected (unlikely).
   */
  MAX_PAYLOAD_BYTES: 1 * 1024 * 1024, // 1MB
} as const;

// ---------------------------------------------------------------------------
// DAILY ACTIVITY EXPORT (v1.88.0)
// ---------------------------------------------------------------------------
// One CSV per complete local calendar day, derived from audit_log by the
// retention sweep (services/activityExport.ts). Design:
// docs/superpowers/specs/2026-08-22-activity-export-design.md

export const ACTIVITY_EXPORT = {
  /**
   * Directory, AT THE REPOSITORY ROOT, where the daily files are written —
   * `<checkout>/logs/activity-YYYY-MM-DD.csv`, so they are one `ls` from the
   * application root (services/dataDir.ts: activityLogDir(); the
   * ACTIVITY_LOG_DIR env var overrides the whole path for tests and
   * containerised deploys). Already git-ignored; rebuild.sh never `git clean`s,
   * so deploys leave it alone. Nothing serves it.
   *
   * SAFE TO CHANGE: Yes. Existing files are not moved; delete the old
   * directory by hand after changing this.
   */
  DIR_NAME: "logs",

  /**
   * File name prefix: `<prefix>YYYY-MM-DD.csv`. Pruning deletes ONLY names of
   * exactly this shape, so nothing a human drops into the directory is ever
   * touched.
   *
   * SAFE TO CHANGE: Yes, but files written under the old prefix will never
   * be pruned — rename them by hand.
   */
  FILE_PREFIX: "activity-",

  /**
   * Minutes after local midnight before the previous day counts as complete
   * and is written. Rows are insert-only with server-set timestamps, so the
   * only thing this guards is a request that straddles midnight.
   *
   * Retention is deliberately NOT a setting here: the files reuse
   * SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS so a file exists exactly when its
   * rows do. SAFE TO CHANGE: Yes.
   */
  GRACE_MINUTES: 5,

  /**
   * The application error log (v1.88.0): `<prefix>YYYY-MM-DD.log` in the same
   * directory — a tee of everything the API process writes to stderr, so an
   * unexpected error can be diagnosed from logs/ without PM2. Same pruning
   * mechanism as the activity files: exact shape only.
   */
  ERROR_FILE_PREFIX: "errors-",

  /**
   * Days of error-log files to keep. Diagnostics, not the auditor record — the
   * activity CSV keeps each failure's one-word reason for the usage log's 365
   * days. 30 covers "the site misbehaved last week" with room to spare.
   * Coordinate with the data-retention page § 7 row (pinned by
   * activityLogsPolicyConformance.test.ts). SAFE TO CHANGE: Yes.
   */
  ERROR_LOG_RETENTION_DAYS: 30,

  /**
   * Bytes after which a day's error-log file stops growing (one final notice
   * is written). A crash loop writing the same stack thousands of times must
   * not be what fills the disk; stderr (PM2, with its own rotation) still gets
   * every line. SAFE TO CHANGE: Yes.
   */
  ERROR_LOG_MAX_BYTES_PER_DAY: 50 * 1024 * 1024,
} as const;

// ---------------------------------------------------------------------------
// PUBLIC STATUS ENDPOINT
// ---------------------------------------------------------------------------
// Backing config for the public status document at https://audit.icjia.app/status
// (Nitro route -> GET /api/status on Express). Design:
// docs/superpowers/specs/2026-08-03-public-status-endpoint-design.md
//
// The endpoint is PUBLIC and unauthenticated. Everything it reports is either
// an aggregate COUNT(*) or a boolean about a local engine — never a filename,
// email, IP address, or filesystem path. See statusPrivacy.test.ts, which
// fails the build if identifying data reaches the payload.

export const STATUS = {
  /**
   * How long the database aggregates (document counts, last-audit time,
   * remediation job counts) stay cached, in ms.
   *
   * These are pure SQL — a COUNT(*) over a few thousand rows is sub-
   * millisecond — so this is NOT a cost control. It exists only to coalesce
   * a burst of simultaneous requests into one set of queries.
   *
   * Lowered from 60s in v1.39.3. At a minute, auditing a document and then
   * checking /status showed the count unchanged, which reads as the page
   * being broken rather than merely cached. The freshness is worth far more
   * than the handful of scans it saves, and a flood is already bounded by
   * this endpoint's own 120/min per-IP limiter (RATE_LIMITS.status).
   *
   * Kept SEPARATE from ENGINE_PROBE_TTL_MS below, which is the one that
   * genuinely matters: those probes spawn processes including a veraPDF JVM.
   * Do not conflate the two.
   *
   * SAFE TO CHANGE: Yes.
   */
  AGGREGATE_TTL_MS: 1000, // 1 second (2026-12-01: the home page shows this count live)

  /**
   * How long engine probe results (qpdf / veraPDF / Chromium) stay cached,
   * in ms.
   *
   * DO NOT lower this to match an uptime monitor's poll interval. Each cache
   * miss spawns processes — including a veraPDF JVM, which costs seconds of
   * CPU and hundreds of MB of transient RSS. /status is the monitor target,
   * and UptimeRobot's default poll is 5 minutes: with a 1-minute TTL, every
   * single check would miss the cache and start a JVM, roughly 288 times a
   * day, purely to answer monitoring traffic.
   *
   * At 10 minutes, probe cost is bounded by the TTL rather than by how often
   * anyone asks — polling twice as fast costs nothing extra. The payload
   * reports engines.checked_at so a reader can see how stale a passing result
   * is.
   *
   * SAFE TO CHANGE: Yes, but raise rather than lower unless you have measured
   * the JVM cost on the target droplet.
   */
  ENGINE_PROBE_TTL_MS: 10 * 60 * 1000, // 10 minutes

  /**
   * How long a FAILED engine probe stays cached, in ms. Much shorter than
   * ENGINE_PROBE_TTL_MS, and deliberately so.
   *
   * WHY (2026-08-28): a failed probe used to be cached for the same 10
   * minutes as a passing one. A 246-page report saturated the two-core
   * droplet for ~40 seconds, the veraPDF probe timed out along with
   * everything else, and /status then reported veraPDF "down (timed out)"
   * for the remaining ten minutes — while veraPDF was in fact answering
   * `--version` in 2.4 seconds. Visitors saw a degraded badge that would not
   * clear, for a server that was fine. A stale failure is worse than a stale
   * success: it accuses.
   *
   * Applies ONLY to failures that can clear on their own (`timeout`,
   * `error`). A `not_configured` / `not_executable` engine keeps the full
   * TTL — that state needs a deploy to change, and re-probing it every
   * minute would spend a JVM start per minute for as long as it is broken.
   * Worst case here is one probe per minute per transiently-failing engine,
   * itself capped by PROBE_TIMEOUT_MS.
   *
   * SAFE TO CHANGE: Yes.
   */
  ENGINE_PROBE_FAILURE_TTL_MS: 60 * 1000, // 1 minute

  /**
   * Per-probe timeout in ms. A probe that exceeds it is reported as
   * { ok: false, reason: "timeout" } and never delays the response —
   * reporting a broken engine is the feature, not an error condition.
   *
   * veraPDF is a JVM: cold start on a small droplet can exceed 5s, so this
   * is deliberately more generous than a typical subprocess timeout.
   *
   * SAFE TO CHANGE: Yes.
   */
  PROBE_TIMEOUT_MS: 10 * 1000,

  /**
   * audit_log.event_type values that count as "a document was audited".
   *
   * DO NOT add 'audit-url-page' here. That event is a *web page* audit and
   * stores a URL in the filename column (audit-url-page.ts), so counting it
   * would both inflate the figure and corrupt the by-format split. Auth
   * events (login / logout / otp_request) are likewise excluded.
   *
   * SAFE TO CHANGE: Only when a genuinely new document-audit path is added.
   */
  DOCUMENT_EVENT_TYPES: ["analyze", "analyze-url", "audit-url", "bulk-from-inventory"],

  /**
   * audit_log.event_type values for web-page audits.
   *
   * Deliberately NOT surfaced in the payload: the document-versus-page
   * distinction is inscrutable to the non-technical reader this endpoint is
   * written for, and raises more questions than it answers. Defined here so
   * the counting helper stays symmetric and exposing it later is a one-line
   * change. statusPrivacy.test.ts asserts the key is currently absent.
   */
  PAGE_EVENT_TYPES: ["audit-url-page"],

  /**
   * audit_log.event_type values for an upload that was REFUSED — a legacy
   * Office binary, a CSV, or anything else the tool cannot audit.
   *
   * DO NOT add this to DOCUMENT_EVENT_TYPES. A refusal is not an audit: it has
   * no score and no grade, so counting it would both inflate
   * documents_audited and dump every refusal into the grade distribution's
   * 'ungraded' bucket, making that number meaningless. The separation is what
   * lets both figures stay honest.
   *
   * Rejection rows are written with content_hash NULL, deliberately. The
   * remediation audit-gate (hasRecentAudit in services/auditLog.ts) matches on
   * content_hash with NO event_type filter, so a hash on a refusal row
   * would make "this content was refused" satisfy a check that means "this
   * content was audited". NULL can never match, which closes that by
   * construction rather than by remembering to filter.
   *
   * SAFE TO CHANGE: Only alongside the counting helpers in services/status.ts.
   */
  REJECTION_EVENT_TYPES: ["rejected-upload"],

  /**
   * audit_log.event_type values for an audit the tool ATTEMPTED and could not
   * complete (v1.88.0): one "-failed" twin per DOCUMENT_EVENT_TYPES and
   * PAGE_EVENT_TYPES entry, pinned by failureEventTypes.test.ts.
   *
   * DO NOT add these to DOCUMENT_EVENT_TYPES or PAGE_EVENT_TYPES. A failed
   * audit has no score and no grade, so counting it would inflate
   * documents_audited and dump rows into the grade distribution's 'ungraded'
   * bucket — the same reasoning as REJECTION_EVENT_TYPES. Every counting
   * helper in services/status.ts is an allow-list, so these rows are
   * excluded by construction; status.test.ts pins that anyway.
   *
   * Failure rows are written with content_hash NULL (recordAuditFailure), so
   * a failure can never satisfy the remediation audit-gate — identical to the
   * rejection reasoning above. Their one-word `reason` column is a closed set
   * (services/auditFailure.ts), never error text.
   *
   * SAFE TO CHANGE: Only alongside recordAuditFailure's FailureEventBase type.
   */
  FAILURE_EVENT_TYPES: [
    "analyze-failed",
    "analyze-url-failed",
    "audit-url-failed",
    "audit-url-page-failed",
    "bulk-from-inventory-failed",
  ],

  /**
   * Hours after which the last successful backup is reported as "stale" on
   * /status. The backup job runs nightly, so a healthy reading is always
   * under 24; 30 gives a missed run several hours to be unambiguous (and
   * absorbs DST shifts) before the page says "older than expected".
   *
   * A stale backup joins the /status `degraded` list (v1.52.0), so the
   * uptime monitor's existing keyword alert fires when the nightly job
   * dies. A server where backups have NEVER run reports "unavailable"
   * instead — deliberately not "stale" and deliberately outside the
   * degraded list, so a fresh deployment cannot page anyone before its
   * first scheduled run has happened.
   *
   * SAFE TO CHANGE: Yes. Match it to the backup cadence: roughly
   * (interval between runs) + a few hours of slack.
   */
  BACKUP_STALE_AFTER_HOURS: 30,

  /**
   * Percentage of free disk space below which /status reports the service as
   * degraded.
   *
   * WHY THIS EXISTS: a full disk breaks uploads AND the nightly backup at the
   * same time, silently, while every other check on /status stays green — the
   * audit path holds files in memory and the backup writes elsewhere, so
   * neither reports a disk problem as its own failure. Without this probe the
   * first symptom is a failed restore months later.
   *
   * A DEGRADED reading is deliberately not a 503: the service can still audit
   * with a nearly-full disk, and paging someone about an outage that has not
   * happened yet is how alerts get ignored. It joins `degraded` exactly like a
   * stale backup does, which is what the existing UptimeRobot keyword alert
   * already watches.
   *
   * SAFE TO CHANGE: Yes. 10% of a 50 GB volume is 5 GB — comfortably more than
   * a snapshot plus a day of logs, which is the margin this needs to buy.
   * Raise it on a small volume, where 10% may be smaller than one backup.
   */
  DISK_LOW_FREE_PCT: 10,

  /**
   * Per-core 1-minute load average above which the /status card colours CPU
   * amber and calls the machine busy.
   *
   * PRESENTATION ONLY. Unlike DISK_LOW_FREE_PCT above, this threshold does
   * NOT feed `degraded`, does not change the HTTP status, and must never be
   * wired into either. A load average is a count of runnable processes, so on
   * a two-core box one ordinary 246-page audit pushes it past 1.0 for the ~40
   * seconds the audit takes — see ENGINE_PROBE_FAILURE_TTL_MS, which exists
   * because that exact saturation once made the page accuse veraPDF of being
   * down for ten minutes. Alerting on this would page someone during normal
   * successful use, and an alert that cries wolf gets muted — at which point
   * it stops catching the dead nightly backup it was built for.
   *
   * 1.0 is the meaningful line: below it, everything runnable fits the cores.
   *
   * SAFE TO CHANGE: Yes — it only moves a dot from green to amber.
   */
  LOAD_BUSY_PER_CORE: 1.0,

  /**
   * Percentage of RAM in use above which the /status card colours memory
   * amber.
   *
   * PRESENTATION ONLY — the same rule as LOAD_BUSY_PER_CORE: it never
   * degrades the service.
   *
   * Measured against MemAvailable, not MemFree, so the page cache is not
   * counted against the machine. That distinction is the whole reason this
   * number can be as high as 85: a healthy Linux box reports most of its RAM
   * as non-free and almost all of it as available.
   *
   * SAFE TO CHANGE: Yes.
   */
  MEMORY_TIGHT_USED_PCT: 85,

  /**
   * Small-sample floor for the document_progress_30d statistics on /status.
   *
   * The progress block reports rates and a median over documents that were
   * audited more than once in the last 30 days. Below this many qualifying
   * documents the derived figures are suppressed (median_lift is null in the
   * JSON; the HTML card shows an em dash): a "median" of one document is not
   * a statistic, it is a description of somebody's afternoon. Raw counts are
   * always published — they are ordinary aggregates like every other number
   * on the page.
   *
   * SAFE TO CHANGE: Yes. Raise it for stricter suppression; 2 is the lowest
   * value at which "median" means anything at all.
   */
  PROGRESS_MIN_DOCS: 5,
} as const;

// ---------------------------------------------------------------------------
// BATCH UPLOAD (Phase 2)
// ---------------------------------------------------------------------------

export const BATCH = {
  /**
   * The most files one batch may hold — THE one number. The drop zone
   * enforces it, the copy under the drop zone quotes it ("up to 25 files"),
   * and both read it from here (apps/web: runtimeConfig.public.batchMaxFiles,
   * with this constant as the fallback). It was 3 here while the drop zone
   * hard-coded 5: a dead value in the single source of truth.
   *
   * WHY 25 FITS (checked 2026-11-24 against RATE_LIMITS below):
   *   - Each file is ONE request against RATE_LIMITS.analyze (500 / hour /
   *     IP for a caller with no token). A full batch is 25 of the 500 — 5% —
   *     so twenty full batches fit in an hour from one address, which leaves
   *     room for an agency whose staff all share one outbound IP.
   *   - RATE_LIMITS.global is 100 requests / minute / IP. A batch sends at
   *     most 25 uploads in a minute; the progress polls (one a second per
   *     file in flight) are exempt from `global` and have their own
   *     600 / minute cap, of which two files in flight use 120.
   *   - The server runs 2 analyses at a time (MAX_CONCURRENT_ANALYSES), so
   *     the page sends at most 2 files at once and waits on each. A 429 or
   *     503 is not a failed file: the page waits for the server's
   *     Retry-After and tries that file again (apps/web utils/batchRun.ts).
   *   - Memory: the page frees each File as soon as its audit finishes, and
   *     the server holds at most the 2 uploads in flight.
   *
   * SAFE TO CHANGE: Yes — but more files = a longer wait (a design-heavy PDF
   * can take 30 seconds or more; 25 of them, two at a time, several
   * minutes). Keep MAX_FILES × (expected retries) well under
   * RATE_LIMITS.analyze.anon, or the tail of a batch will sit in
   * rate-limit waits.
   */
  MAX_FILES: 25,
} as const;

// ---------------------------------------------------------------------------
// SCHEDULED CHECKS (Phase 3)
// ---------------------------------------------------------------------------

export const SCHEDULED_CHECKS = {
  /**
   * Maximum number of active scheduled checks across the entire instance.
   * Prevents runaway resource usage from the cron job that fetches URLs.
   *
   * SAFE TO CHANGE: Yes — increase if the tool needs to monitor more URLs.
   * Each check fetches a PDF and runs the full analysis pipeline, so the
   * cron job's runtime scales linearly with this number.
   */
  MAX_ACTIVE: 50,

  /**
   * How many consecutive HTTP failures (404, 410, timeout) before a
   * scheduled check is automatically marked inactive.
   *
   * SAFE TO CHANGE: Yes. Higher = more tolerant of temporary outages.
   * 3 means a URL must fail 3 weeks in a row (for weekly checks) before
   * being deactivated.
   */
  FAILURE_THRESHOLD: 3,

  /**
   * HTTP fetch timeout for downloading remote PDFs, in milliseconds.
   * Prevents slow-loris or unresponsive servers from tying up resources.
   *
   * SAFE TO CHANGE: Yes. 30 seconds is generous for most PDF downloads.
   */
  FETCH_TIMEOUT_MS: 30_000,
} as const;

// ---------------------------------------------------------------------------
// URL FETCH (server-side document download for the URL audit endpoints)
// ---------------------------------------------------------------------------

export const URL_FETCH = {
  /**
   * Overall wall-clock deadline for one server-side document fetch
   * (services/safeFetch.ts), in milliseconds — DNS + connect + every redirect
   * hop + the whole body. The per-request 30 s timeout is an IDLE timeout: it
   * restarts on every byte, so a host trickling one byte every 29 s could
   * hold a fetch (and its memory) open indefinitely (review 2026-11-12).
   * This is the bound that cannot be reset.
   *
   * SAFE TO CHANGE: Yes. 60 s downloads the 25 MB cap at ~3.3 Mbit/s; raise
   * it if legitimate slow hosts time out, lower it for a tighter bound.
   */
  TOTAL_TIMEOUT_MS: 60_000,

  /**
   * The approved list: the only hosts the URL endpoints (/api/analyze-url,
   * /api/audit-url, /api/audit-url-page, /api/bulk-from-inventory) fetch from
   * for a caller without the service token. Each entry matches the host
   * exactly OR any subdomain of it. Operators can extend it per deployment,
   * with no code change, via the ANALYZE_URL_ALLOWED_HOSTS environment
   * variable.
   *
   * For one day (v1.180.0 – v1.181.3, 2026-11-25) /api/analyze-url also
   * fetched from any other public host, within limits. The owner withdrew
   * that the same day: the site takes uploaded files, not links. Do not
   * reopen it without asking.
   *
   * The web app reads this list too: a link that arrives as `?prefill=` (how
   * ICJIA's other tools hand a document over) is run only when its host is
   * here.
   *
   * Keep it conservative. SAFE TO CHANGE: add a host you operate or trust.
   */
  APPROVED_HOSTS: [
    // Illinois state government — covers every *.illinois.gov agency
    // hosting PDFs (huge fleet surface).
    "illinois.gov",
    // ICJIA owned/operated domains
    "icjia.cloud",
    "icjia.app",
    "icjia-api.cloud",
    // Partner / program domains
    "ilheals.com",
    // Specific subdomains kept for documentation; the bare-domain
    // entries above already cover them. Listed so operators reading
    // the source can see what's known-good without grepping logs.
    "icjia.illinois.gov",
    "dvfr.icjia-api.cloud",
    "i2i.icjia-api.cloud",
    "vpp.icjia-api.cloud",
    "infonet.icjia-api.cloud",
  ] as readonly string[],
} as const;

// ---------------------------------------------------------------------------
// FILENAME SANITIZATION
// ---------------------------------------------------------------------------

export const FILENAME = {
  /**
   * Maximum length for stored filenames (in the audit log and reports).
   * Longer filenames are truncated.
   *
   * SAFE TO CHANGE: Yes — 255 matches most filesystem limits.
   */
  MAX_LENGTH: 255,

  /**
   * Regex for allowed characters in stored filenames.
   * Characters NOT matching this pattern are replaced with underscores.
   * This prevents stored XSS when filenames are rendered in the admin UI.
   *
   * DO NOT CHANGE to allow angle brackets (< >), quotes, or ampersands
   * without also implementing HTML entity encoding in all UI templates
   * that render filenames.
   */
  ALLOWED_CHARS: /[a-zA-Z0-9._\-\s]/g,
} as const;

// ---------------------------------------------------------------------------
// UI CONSTANTS
// ---------------------------------------------------------------------------
// Display values used by the Nuxt frontend. The API does not use these
// directly, but they are defined here so there is one place to update
// the app name or color palette.
// ---------------------------------------------------------------------------

export const UI = {
  /**
   * Dark mode color palette (used as CSS variable defaults in :root).
   * Light mode overrides are defined in apps/web/app/assets/css/main.css
   * under the html.light selector. The default mode is set by
   * BRANDING.DEFAULT_COLOR_MODE above.
   *
   * SAFE TO CHANGE: Yes — these are CSS hex colors. Update to match
   * your agency's brand guidelines if needed.
   */
  COLORS: {
    background: "#0a0a0a",
    surface: "#111111",
    border: "#222222",
    text: "#f5f5f5",
  },

  /**
   * Number of items per page in paginated views (audit log, my-history).
   *
   * SAFE TO CHANGE: Yes — purely a UX preference.
   */
  DEFAULT_PAGE_SIZE: 20,

  /**
   * Maximum page size a client can request via ?limit= query parameter.
   * Prevents clients from requesting the entire table in one query.
   *
   * SAFE TO CHANGE: Yes — but keep it reasonable (100–200 max).
   */
  MAX_PAGE_SIZE: 100,
} as const;

// ---------------------------------------------------------------------------
// PDF AUTO-REMEDIATION (v1 — basic OpenDataLoader + qpdf preprocessing)
// ---------------------------------------------------------------------------
// Tunables for the "Remediate this PDF" feature. v1 ships basic ODL only;
// hybrid mode and AI alt text are on the roadmap (see
// docs/archive/pdf-remediation-integration-plan.md).
//
// The privacy posture is the load-bearing decision here: PDFs are NOT cached
// between audit and remediation. The user re-uploads to remediate. Inputs are
// deleted between pipeline stages; outputs are deleted on first download or
// after OUTPUT_TTL_MS, whichever comes first.

// ---------------------------------------------------------------------------
// JSON AND TEXT REQUEST BODIES (red/blue review, 2026-11-30)
// ---------------------------------------------------------------------------
export const REQUEST_BODY = {
  /**
   * The most JSON, in bytes, read for a route that does not carry a whole
   * report or inventory. 16 addresses holding unfinished 1 MB bodies could
   * take the API past its memory limit (red team, 2026-11-30).
   *
   * SAFE TO CHANGE: Yes. /api/reports and /api/bulk-from-inventory keep
   * BULK_INVENTORY.JSON_BODY_LIMIT_BYTES.
   */
  SMALL_JSON_BYTES: 64 * 1024,

  /**
   * How many of those larger bodies may be ARRIVING at once: from one caller,
   * and from everybody. Released as soon as the body is in.
   *
   * SAFE TO CHANGE: With care — MAX_LARGE_ARRIVING times the largest body
   * (5 MB) is memory the API must have to spare.
   */
  MAX_LARGE_ARRIVING_PER_CALLER: 4,
  MAX_LARGE_ARRIVING: 20,

  /**
   * A place above is given up when nothing arrives for LARGE_IDLE_MS, or when,
   * after LARGE_GRACE_MS, the body is slower on average than
   * LARGE_MIN_BYTES_PER_SECOND (408). Otherwise five callers could hold all 20
   * places for DEADLINE_MS at a time with a byte now and then.
   *
   * SAFE TO CHANGE: With care — the floor is far below any real connection.
   */
  LARGE_IDLE_MS: 5_000,
  LARGE_GRACE_MS: 8_000,
  LARGE_MIN_BYTES_PER_SECOND: 4_096,

  /**
   * A JSON or text request body must have fully arrived within this long, in
   * milliseconds, or the request is cut off. These bodies are at most 1 MB
   * (5 MB for a bulk inventory); file uploads have their own limits
   * (UPLOAD_GUARD below).
   *
   * SAFE TO CHANGE: Yes — with the global rate limit, this bounds how much
   * unfinished body one address can make the service hold.
   */
  DEADLINE_MS: 30_000,

  /**
   * How long a client may take to send its request HEADERS, in milliseconds
   * (Node's `server.headersTimeout`; the default is 60 s).
   *
   * SAFE TO CHANGE: Yes.
   */
  HEADERS_TIMEOUT_MS: 20_000,
} as const;

// ---------------------------------------------------------------------------
// UPLOADS WHILE THE BODY IS ARRIVING (red/blue review, 2026-11-30)
// ---------------------------------------------------------------------------
// Read by apps/api/src/middleware/uploadGuard.ts, mounted on every route that
// takes a file. See that file for the attack these two numbers stop.
// ---------------------------------------------------------------------------
export const UPLOAD_GUARD = {
  /**
   * How many uploads from one address may be ARRIVING at the same moment.
   * Counted only until the body has fully arrived — seconds, for a real
   * upload — so it does not limit how many audits an office can have running.
   *
   * SAFE TO CHANGE: Yes — but keep it well under the analyzer's line
   * (ANALYSIS.MAX_CONCURRENT_ANALYSES + MAX_QUEUED_ANALYSES = 12), or one
   * address can hold the whole line again. The web page's batch upload sends
   * files one or two at a time.
   */
  MAX_RECEIVING_PER_CALLER: 4,

  /**
   * An upload that delivers no bytes at all for this long is cancelled, in
   * milliseconds. A slow connection is fine — only a silent one is cut off.
   *
   * SAFE TO CHANGE: Yes — shorter frees a stalled place sooner; too short
   * cuts off a phone on a bad signal.
   */
  BODY_IDLE_TIMEOUT_MS: 20_000,

  /**
   * After this long, an upload must be arriving at MIN_BYTES_PER_SECOND or
   * faster on average, or it is cancelled. Catches the upload that is never
   * silent but never finishes — one byte every few seconds.
   *
   * SAFE TO CHANGE: Yes.
   */
  RATE_GRACE_MS: 20_000,

  /**
   * The slowest average rate an upload may arrive at, in bytes per second.
   * 16 KB/s is about an eighth of a megabit: a 25 MB file at exactly this
   * rate takes 26 minutes, so no real connection is turned away.
   *
   * SAFE TO CHANGE: Yes — raise it to free slow uploads' places sooner.
   */
  MIN_BYTES_PER_SECOND: 16 * 1024,

  /**
   * The most upload bytes that may be ARRIVING at once, all callers and all
   * upload routes together. Uploads are held in memory; without a total,
   * sixteen unfinished 50 MB remediation uploads took the API past its
   * 768 MB restart limit. Past this, a new upload is answered 503 before
   * its body is read.
   *
   * SAFE TO CHANGE: Yes — keep this plus the analyzer's waiting line
   * (12 × ANALYSIS.MAX_FILE_SIZE_MB) plus the process's own ~250 MB under
   * the PM2 memory limit in ecosystem.config.cjs.
   */
  MAX_RECEIVING_BYTES: 150 * 1024 * 1024,

  /**
   * The share of that total ONE address may hold. Without it a single
   * caller's four allowed uploads could declare enough between them to fill
   * the whole total, and every other visitor would be answered 503.
   *
   * SAFE TO CHANGE: Yes — keep it at or above REMEDIATION.MAX_FILE_SIZE_MB
   * (one remediation upload must fit) and well under MAX_RECEIVING_BYTES.
   */
  MAX_RECEIVING_BYTES_PER_CALLER: 60 * 1024 * 1024,

  /**
   * How many bytes of uploaded documents the API may HOLD at once, from the
   * moment a document has arrived until its analysis ends, across
   * /api/analyze and /api/analyze-job together (services/heldDocuments.ts).
   * A document that would go over is answered 503 + Retry-After and not kept.
   *
   * Why (2026-12-04): the two routes each limited how many documents they
   * held (12 and 16) but not how large they were, and a job kept its file
   * while it waited for a busy line. 28 files of 25 MB from one address took
   * the process from 103 MB to 801 MB — past the PM2 limit, which restarts
   * the API and drops every audit in progress.
   *
   * 250 MB here, plus MAX_RECEIVING_BYTES still arriving (150 MB), plus the
   * process's own ~250 MB, stays under the 768 MB limit.
   *
   * SAFE TO CHANGE: Yes — together with the PM2 memory limit in
   * ecosystem.config.cjs, never without it.
   */
  MAX_HELD_BYTES: 250 * 1024 * 1024,

  /**
   * The share of that ONE caller may hold: three full-size documents. The
   * page keeps two files of a batch in flight, so a visitor holds two. The
   * service token is not limited by this (it counts toward the total).
   *
   * SAFE TO CHANGE: Yes — keep it at or above ANALYSIS.MAX_FILE_SIZE_MB.
   */
  MAX_HELD_BYTES_PER_CALLER: 75 * 1024 * 1024,
} as const;

// ---------------------------------------------------------------------------
// WHAT A BROWSER TAB KEEPS
// ---------------------------------------------------------------------------
// What a visitor's own browser tab keeps between page loads (the current
// report, a finished batch — apps/web/app/utils/auditSession.ts and its
// neighbours). Nothing here concerns the server.
// ---------------------------------------------------------------------------
export const BROWSER_SESSION = {
  /**
   * How long a tab may be away from this site and still find its report when
   * it comes back. A reload or a short look at the Status page is inside it;
   * a tab that was closed and reopened later is not, and starts empty.
   *
   * Why (owner, 2026-12-07): a browser keeps a closed tab's session storage so
   * it can reopen the tab, so a report from an earlier visit came back. "I
   * want every visit to start fresh."
   *
   * SAFE TO CHANGE: Yes, but it is a decision — visitFreshness.test.ts writes
   * the number out a second time. Longer shows old reports for longer;
   * shorter loses the report of someone who reads the Status page and
   * returns. apps/web/app/utils/visitFreshness.ts has the whole rule.
   */
  AWAY_LIMIT_MS: 60 * 1000,
} as const;

// ---------------------------------------------------------------------------
// IN-PROGRESS AUDIT JOBS
// ---------------------------------------------------------------------------
// The progress-model audit (POST /api/analyze-job) keeps a job in the API's
// process memory while it runs. These two numbers live here, rather than
// beside the job store, because the BROWSER needs them too: since v1.147.0 a
// tab that navigates away mid-audit stores the job's id and token and resumes
// polling when it comes back, and it must not offer to resume a job the
// server has already swept. Two copies of this number would drift, and the
// drift would show as a resume that 404s.
// ---------------------------------------------------------------------------
export const ANALYZE_JOB = {
  /**
   * How long a job — running or finished-but-uncollected — stays in memory.
   *
   * SAFE TO CHANGE: Yes, within reason. It bounds how long a visitor may
   * wander off and still find their audit waiting. Raising it holds finished
   * results in server memory longer (they are deleted COLLECT_GRACE_MS after a
   * page collects them); lowering it below the hard timeout would sweep jobs that
   * are still legitimately running.
   */
  TTL_MS: 10 * 60 * 1000,

  /**
   * How long a result stays in memory after it was first handed over, so the
   * page can ask again when that response was lost on the way (2026-12-23).
   * It used to be deleted as it was sent: one dropped response, and the page
   * said "Job not found" about an audit that had succeeded. Asking again does
   * not extend it, and it never outlives TTL_MS.
   *
   * SAFE TO CHANGE: With care — the data-retention policy (§ 2) states one
   * minute. The page retries for about that long, so shorter helps nobody.
   */
  COLLECT_GRACE_MS: 60 * 1000,

  /**
   * How long a job may RUN before it is abandoned as stuck.
   *
   * DO NOT CHANGE without measuring: a 246-page report has taken ~60 s on the
   * production box, and the qpdf pipe stall of 2026-08-28 showed the tail is
   * long. This is the backstop, not the expected duration.
   */
  HARD_TIMEOUT_MS: 5 * 60 * 1000,

  /**
   * Maximum jobs that may be IN PROGRESS at once — uploads being received
   * plus audits not yet finished. Each of those holds its file in memory (up
   * to ANALYSIS.MAX_FILE_SIZE_MB), so this, not the 100-job store size, is
   * what bounds memory: finished-but-uncollected jobs hold only their result.
   * A request over the limit is refused (503 + Retry-After) BEFORE its body
   * is read; the place is reserved at that moment, so a burst of simultaneous
   * uploads cannot all slip past the check (review 2026-11-12).
   *
   * SAFE TO CHANGE: Yes — worst-case memory is this × MAX_FILE_SIZE_MB.
   */
  MAX_UNFINISHED_JOBS: 16,

  /**
   * How many of those places ONE caller may have (services/jobShare.ts). One
   * more is answered 429 + Retry-After before its body is read. The page
   * sends two files of a batch at a time, so a visitor uses two.
   *
   * Why (2026-12-21): one address could hold all 16 with a small slow PDF,
   * inside every rate limit, and other visitors were turned away.
   *
   * SAFE TO CHANGE: Yes. It is what one caller can have in the analysis line
   * (ANALYSIS.MAX_RUNNING_PER_CALLER + MAX_QUEUED_PER_CALLER), so a job never
   * waits outside the line because of its own caller. Keep it under half of
   * MAX_UNFINISHED_JOBS. The service token is not limited by it.
   */
  MAX_UNFINISHED_JOBS_PER_CALLER: 7,

  /**
   * How long a JOB keeps retrying when the analysis line is full
   * (ANALYSIS.MAX_QUEUED_ANALYSES), in milliseconds, before it gives up with
   * the "server busy" error. The synchronous endpoints answer 503 at once so
   * the caller can retry; a job's caller is only polling, so the job retries
   * for it, with backoff. Keep well under HARD_TIMEOUT_MS.
   *
   * SAFE TO CHANGE: Yes.
   */
  BUSY_RETRY_TOTAL_MS: 2 * 60 * 1000,
} as const;

export const REMEDIATION = {
  /**
   * Feature flag: automatic repair of PDFs. OFF (owner's decision,
   * 2026-12-23): this tool scores files, it does not repair them. When false,
   * the API's repair routes answer 404 and the site neither offers nor
   * describes a repair. The PDF/UA check (veraPDF) does not depend on it.
   *
   * This line is the only switch. It used to read REMEDIATION_ENABLED from the
   * server's environment, where a line nobody remembered kept the feature on.
   * That variable is no longer read.
   *
   * SAFE TO CHANGE: It is a decision — remediationOff.test.ts pins it. Needs a
   * rebuild, because the web app reads it at build time
   * (runtimeConfig.public.remediationEnabled).
   */
  ENABLED: false as boolean,

  /**
   * Maximum file size for PDFs submitted to remediation, in megabytes.
   * Larger than ANALYSIS.MAX_FILE_SIZE_MB because remediation handles
   * documents the audit may have flagged as needing structure work
   * (annual reports, multi-section dossiers). The Juvenile fixture in the
   * spike was 7MB / 246 pages.
   *
   * SAFE TO CHANGE: Yes — keep ≤ nginx client_max_body_size minus headroom.
   * Increasing past 100MB risks JVM OOM on a 4GB droplet.
   */
  MAX_FILE_SIZE_MB: 50,

  /**
   * Maximum page count accepted for remediation. Pathological PDFs with
   * thousands of pages are rejected pre-pipeline (not the audit pipeline's
   * concern; this is specifically for the remediation worker).
   *
   * SAFE TO CHANGE: Yes — 500 covers all realistic ICJIA reports including
   * the 246-page Juvenile fixture. Lower if you want faster failure.
   */
  MAX_PAGE_COUNT: 500,

  /**
   * Wall-clock timeout for the remediation worker, in milliseconds.
   * The JVM child is killed if the whole pipeline takes longer than this.
   * Typical reports finish in 0.4–2s; the 246-page Juvenile took 37s in
   * basic mode. 5 minutes is generous and catches runaway/stuck cases.
   *
   * SAFE TO CHANGE: Yes — lower for stricter resource use, higher only
   * if you regularly hit the cap on legitimate documents.
   *
   * Enforced (v1.27.0) as: (1) a `timeout` on every pipeline subprocess
   * (qpdf normalize, qpdf --check, veraPDF), and (2) a master self-timer in
   * the worker that SIGKILLs its entire process group — worker + the
   * OpenDataLoader JVM + any qpdf child — when this budget elapses.
   */
  WORKER_TIMEOUT_MS: 300_000,

  /**
   * Wall-clock timeout for the optional veraPDF conformance check, in ms.
   * Separate from WORKER_TIMEOUT_MS so the (informational, non-blocking)
   * veraPDF JVM can be bounded more tightly than the whole pipeline. On
   * timeout the check is recorded as unavailable and remediation proceeds.
   *
   * SAFE TO CHANGE: Yes — raise if legitimate large outputs time out.
   */
  VERAPDF_TIMEOUT_MS: 120_000,

  /**
   * Shorter wall-clock timeout for the veraPDF check on the synchronous AUDIT
   * path (runVeraPdfOnBuffer), so an interactive audit isn't stalled by a
   * pathological tagged PDF. The background remediation job keeps the longer
   * VERAPDF_TIMEOUT_MS. On timeout the verdict degrades to "could not validate".
   *
   * 45s since 2026-08-28 (was 30s). One PDF/UA pass over a 246-page annual
   * report measured 25.3s on an IDLE production droplet, and a real audit runs
   * it while pdfjs works alongside — so 30s was losing the verdict on exactly
   * the documents whose conformance is most worth reporting. With the passes
   * now serialized (VERAPDF_MAX_CONCURRENT: 1) the worst-case veraPDF stretch
   * is 45 + 45 = 90s, inside the two minutes the overlay promises.
   */
  VERAPDF_AUDIT_TIMEOUT_MS: 45_000,

  /**
   * Maximum veraPDF JVMs running at once across the whole process.
   *
   * WHY THIS EXISTS: routes/analyze.ts runs veraPDF via `Promise.all`
   * alongside analyzeDocument, and only analyzeDocument takes the analysis
   * semaphore — so before this cap existed, every in-flight upload spawned
   * its own JVM with no bound. ANALYSIS.MAX_CONCURRENT_ANALYSES is 2 because
   * a 4GB droplet can afford two ~50MB analyses; a JVM is several times that,
   * and the analyze rate limiter (500/hour/IP) bounds RATE, not CONCURRENCY.
   *
   * WHY 1 (2026-08-28): every PDF audit starts a PDF/UA pass and a WCAG pass,
   * and at 2 they ran SIMULTANEOUSLY. Measured on the production droplet, one
   * pass over a 246-page report costs 785 MB RSS and 191% CPU — two of them is
   * ~1.5 GB and four cores' worth of demand on a 2-vCPU / 3.9 GB box already
   * in swap. The audit's own qpdf pass was starved past QPDF_TIMEOUT_MS and
   * the upload failed with "this file is too complex" (it was not), while the
   * health endpoint could not answer either, so visitors saw "audit server
   * offline" with nothing actually down. At 1 the passes serialize: half the
   * peak memory, each pass gets the cores to itself, and the second verdict
   * waits out the first inside VERAPDF_QUEUE_TIMEOUT_MS.
   *
   * The cost is real but small: two SIMULTANEOUS uploads now queue for the one
   * JVM slot, and a pass that waits longer than VERAPDF_QUEUE_TIMEOUT_MS
   * degrades to an honest "Did not run" instead of failing the audit.
   *
   * SAFE TO CHANGE: Yes — but raise it only alongside MAX_CONCURRENT_ANALYSES
   * and the RAM budget, on a box with cores to spare. Pinned by
   * veraPdfJvmBudget.test.ts, which carries the measurements.
   */
  VERAPDF_MAX_CONCURRENT: 1,

  /**
   * How long a veraPDF check waits for a concurrency slot before giving up.
   * On expiry the verdict degrades to `available: false` (the PDF/UA panel is
   * simply hidden) rather than failing the audit — the check is supplementary,
   * so it must never take the whole upload down with it.
   *
   * MUST stay comfortably above VERAPDF_AUDIT_TIMEOUT_MS: with the passes
   * serialized, an audit's WCAG pass waits out its own UA pass, so a queue
   * budget below one pass's budget would drop the second verdict by
   * construction. 90s against a 45s pass. Pinned by veraPdfJvmBudget.test.ts.
   *
   * SAFE TO CHANGE: Yes.
   */
  VERAPDF_QUEUE_TIMEOUT_MS: 90_000,

  /**
   * Run veraPDF's machine-testable WCAG 2.2 validation profile alongside the
   * PDF/UA check on every PDF audit (v1.97.0) — the analog of PAC 2024's
   * separate WCAG module, as an independent second opinion. The profile XML
   * is vendored at apps/api/resources/verapdf/WCAG-2-2-Machine.xml,
   * version-matched to the installed 1.30.x engine (provenance in the README
   * beside it). Cost: a second JVM per PDF audit, bounded by the same
   * VERAPDF_MAX_CONCURRENT slots — under saturation the WCAG check degrades
   * to "Did not run" before the PDF/UA check does.
   *
   * Reads from env: VERAPDF_WCAG_ENABLED. Set to the string "false" to turn
   * the second check off (the report section disappears entirely — stored
   * reports made while it was on keep their recorded verdict).
   *
   * SAFE TO CHANGE: Yes — it is a kill switch; scoring never depends on it.
   */
  VERAPDF_WCAG_ENABLED: process.env.VERAPDF_WCAG_ENABLED !== "false",

  /**
   * JVM max heap size for the OpenDataLoader child process.
   * Passed via JAVA_TOOL_OPTIONS=-Xmx<value>m. Caps memory a single
   * remediation can consume regardless of input pathology.
   *
   * SAFE TO CHANGE: Yes — raise if you see "OutOfMemoryError" in worker
   * logs on legitimate documents. Lower to be more frugal. 768MB handled
   * every spike fixture comfortably; 512MB is the safe lower bound.
   */
  JVM_HEAP_MB: 768,

  /**
   * Maximum remediation jobs a single caller can start in a rolling
   * 24-hour window. Enforced at POST /api/remediate after the
   * audit-gate check (v1.20.1+). Since v1.68.0 the count lives in
   * process memory keyed by the caller's IP (used transiently, never
   * stored anywhere), so it resets on API restart — acceptable for an
   * abuse brake. Prevents the "thousands of automated remediations"
   * abuse case while leaving plenty of headroom for a legitimate
   * agency clearing a backlog of ~50 PDFs.
   *
   * Sizing rationale: ICJIA's typical agency fleet runs into the
   * tens of PDFs; an unusually large day is ~50. 100 covers a 2×
   * burst without forcing legit users to coordinate. 3000 attempted
   * by an attacker would take 30 days at the cap — meaningful
   * friction without breaking real workflows.
   *
   * SAFE TO CHANGE: Yes — raise if a real fleet workload trips it,
   * lower if abuse surfaces.
   */
  MAX_JOBS_PER_DAY_PER_CALLER: 100,

  /**
   * Maximum remediation workers running at once, across ALL callers
   * (review 2026-11-12). Each worker is a detached node process plus an
   * OpenDataLoader JVM (-Xmx JVM_HEAP_MB) and then a veraPDF JVM; before this
   * cap one caller could start dozens at once on a 4 GB box. Jobs over the
   * cap wait in a queue (below) and are started as slots free up. The count
   * is derived from the remediation_jobs rows, not process memory, so it
   * stays right across an API restart (workers are detached and survive one).
   *
   * SAFE TO CHANGE: Yes — raise only with the RAM to back it
   * (≈ JVM_HEAP_MB + ~300 MB per worker).
   */
  MAX_CONCURRENT_JOBS: 2,

  /**
   * Maximum jobs WAITING for a worker slot. Past this, POST /api/remediate
   * answers 503 with Retry-After instead of queueing. Each queued job holds
   * its uploaded PDF on disk (≤ MAX_FILE_SIZE_MB) until it runs.
   *
   * SAFE TO CHANGE: Yes.
   */
  MAX_QUEUED_JOBS: 10,

  /**
   * How long a job may wait in the queue before the sweep fails it and
   * deletes its uploaded file, in milliseconds. Keep
   * MAX_QUEUE_WAIT_MS + the 10-minute stuck-worker window + CLEANUP_INTERVAL_MS
   * under OUTPUT_TTL_MS: no document bytes may outlive that published bound.
   *
   * SAFE TO CHANGE: Yes, within the constraint above.
   */
  MAX_QUEUE_WAIT_MS: 10 * 60_000,

  /**
   * Maximum remediation jobs ONE caller may have queued or running at the
   * same time. Without it a single caller with a dozen slow PDFs takes both
   * worker slots and the whole queue, and everyone else gets 503. Over the
   * limit the caller gets 429 and is told to wait for one to finish. Counted
   * in process memory by the same per-caller key the rate limiters use (IPv6
   * by /64) — never written to the database — and released when a job
   * reaches a terminal state.
   *
   * SAFE TO CHANGE: Yes. Keep ≤ MAX_CONCURRENT_JOBS + MAX_QUEUED_JOBS.
   */
  MAX_ACTIVE_JOBS_PER_CALLER: 2,

  /**
   * The "you must audit this PDF before remediating it" window, in
   * milliseconds. Enforced at POST /api/remediate (v1.20.1+) by
   * looking for a recent audit_log row matching the same content_hash
   * regardless of caller (v1.68.0: the gate is content-bound; no caller
   * identity exists). Any audit path counts: browser upload via
   * /api/analyze, URL audit via /api/analyze-url or /api/audit-url,
   * fleet bulk via /api/bulk-from-inventory. 60 minutes is the
   * sweet spot — long enough for a slow user to read results before
   * clicking remediate; short enough that direct curl-bypass
   * attempts need to re-audit each time.
   *
   * SAFE TO CHANGE: Yes — longer is friendlier to natural workflow;
   * shorter is tighter against abuse. 60 min is conservative.
   */
  AUDIT_REQUIRED_WINDOW_MS: 60 * 60_000,

  /**
   * How long the remediated output PDF lives on disk after the job
   * completes successfully, in milliseconds. Cleanup deletes the file
   * when this TTL expires, even if the user never downloads. First
   * successful download also deletes the file regardless of TTL.
   *
   * SAFE TO CHANGE: Yes — shorter is better for privacy; longer if users
   * complain about lost downloads. 30 minutes is the privacy-vs-UX
   * default.
   */
  OUTPUT_TTL_MS: 30 * 60_000,

  /**
   * How long the `remediation_jobs` row is kept after job completion,
   * in days. The row never contains PDF content — only metadata — so
   * retention is cheap. Used for short-term operational visibility
   * ("my recent remediations").
   *
   * SAFE TO CHANGE: Yes — independent of EVENT_LOG_RETENTION_DAYS below.
   */
  JOB_ROW_RETENTION_DAYS: 30,

  /**
   * How long lifecycle audit events are kept, in days. These rows are
   * the auditor-facing record: timestamps for every step of the
   * pipeline including post-deletion fs.stat verification. They contain
   * no PDF content, so long retention is safe.
   *
   * SAFE TO CHANGE: Yes — matches your agency's records-retention
   * policy. 7 years (~2555 days) is a common default for state-agency
   * compliance.
   */
  EVENT_LOG_RETENTION_DAYS: 7 * 365,

  /**
   * How often the cleanup sweep runs, in milliseconds. The sweep:
   *  1. Deletes output files past OUTPUT_TTL_MS.
   *  2. Marks jobs stuck in `running` >10 min as failed.
   *  3. Removes orphan files (no matching DB row).
   *  4. Purges `remediation_jobs` rows past JOB_ROW_RETENTION_DAYS.
   *  5. Purges `remediation_events` rows past EVENT_LOG_RETENTION_DAYS.
   *
   * SAFE TO CHANGE: Yes — shorter means more frequent disk hygiene at
   * the cost of CPU. 5 minutes is a reasonable default.
   */
  CLEANUP_INTERVAL_MS: 5 * 60_000,

  /**
   * Largest file any step of a remediation job may write, in megabytes
   * (red/blue review 2026-11-30). qpdf is held to it by the operating system
   * while it writes; OpenDataLoader's output is checked the moment it
   * exists. A 1 MB upload built from compressed object streams used to
   * normalize to a 1 GB file, and a 50 MB one would have filled the disk.
   *
   * SAFE TO CHANGE: Yes — keep it several times MAX_FILE_SIZE_MB: turning
   * off object streams legitimately makes a PDF larger.
   */
  MAX_WORKING_FILE_MB: 400,

  /**
   * V8 heap limit for the remediation worker process itself (the Node
   * process, not the Java tools it starts), in megabytes.
   *
   * SAFE TO CHANGE: Yes.
   */
  WORKER_HEAP_MB: 512,

  /**
   * How often the service checks for a repaired PDF that has reached
   * OUTPUT_TTL_MS, in milliseconds — a small check of its own, separate from
   * the full sweep above (data-retention review 2026-11-30).
   *
   * The full sweep used to be the only thing that enforced the limit, so a
   * file could stay on disk for OUTPUT_TTL_MS plus up to one whole
   * CLEANUP_INTERVAL_MS — 35 minutes against a published 30. Each check now
   * deletes every output due to expire before the NEXT check, so a file is
   * deleted at its limit or up to this long before it, never after.
   *
   * SAFE TO CHANGE: Yes — shorter is more exact at the cost of one small
   * indexed query per check; the download window is shorter than
   * OUTPUT_TTL_MS by at most this much.
   */
  EXPIRY_CHECK_INTERVAL_MS: 30_000,

  /**
   * Storage location for output PDFs (resolved relative to apps/api/).
   * Each job's output lives at `${OUTPUT_DIR}/<jobId>.pdf`; the worker's
   * scratch dir is `${OUTPUT_DIR}/<jobId>/work/` and is removed at the
   * end of the job.
   *
   * SAFE TO CHANGE: Yes — but make sure the path is gitignored, has 0700
   * mode in production, and has enough free disk for your throughput.
   */
  //
  // Beside the DATABASE when DB_PATH is set (2026-12-04). The test suite gives
  // each run a database of its own through DB_PATH, but the output folder was
  // fixed, relative to the working directory — so a test run beside a live
  // development server swept the live server's job folders as "orphans" (a
  // review lost a repaired file that way, twelve minutes into its thirty).
  // Production sets no DB_PATH, so nothing moves there.
  OUTPUT_DIR:
    process.env.REMEDIATION_OUTPUT_DIR ||
    (process.env.DB_PATH && /[\\/]/.test(process.env.DB_PATH)
      ? `${process.env.DB_PATH.replace(/[\\/][^\\/]*$/, "")}/remediation`
      : "./data/remediation"),

  /**
   * Optional explicit path to the Java binary. If null, the worker uses
   * `java` from PATH. Set this on macOS dev boxes where brew's openjdk
   * isn't symlinked into /usr/bin (e.g., "/opt/homebrew/opt/openjdk@17/bin/java").
   * On Ubuntu/DigitalOcean with `apt install openjdk-17-jre-headless`,
   * leave null — `java` is already on PATH.
   *
   * Reads from env: REMEDIATION_JAVA_PATH overrides this. For macOS
   * local dev:
   *   REMEDIATION_JAVA_PATH=/opt/homebrew/opt/openjdk@17/bin/java
   *
   * SAFE TO CHANGE: Yes.
   */
  JAVA_PATH: (process.env.REMEDIATION_JAVA_PATH || null) as string | null,

  /**
   * Optional path to the veraPDF CLI binary. veraPDF
   * (https://verapdf.org/) is the open-source PDF/UA-1 / PDF/UA-2
   * validator maintained by the PDF Association + Dual Lab. When set,
   * the worker runs `verapdf --flavour ua1 --format json <output>` on
   * the remediated PDF and records the verdict in remediation_jobs +
   * remediation_events. The UI surfaces the result in the
   * compliance-disclaimer card on the result page.
   *
   * On Ubuntu/DigitalOcean: install from
   *   https://software.verapdf.org/rel/verapdf-installer.zip
   * (Unzip, run ./verapdf-install verapdf-auto-install.xml,
   *  set VERAPDF_PATH to the installed `verapdf` shell script.)
   *
   * On macOS: brew has no veraPDF formula; download the same installer
   * and run it. Typical path:
   *   /Applications/verapdf/verapdf
   *
   * Reads from env: REMEDIATION_VERAPDF_PATH. If null/missing, the
   * worker skips veraPDF (event recorded as 'verapdf_unavailable')
   * and the UI shows a "veraPDF not run" notice.
   *
   * SAFE TO CHANGE: Yes.
   */
  VERAPDF_PATH: (process.env.REMEDIATION_VERAPDF_PATH || null) as string | null,
} as const;

// ---------------------------------------------------------------------------
// API process shutdown (SIGTERM / SIGINT)
// ---------------------------------------------------------------------------
export const SHUTDOWN = {
  /**
   * How long the API waits, after a stop signal, for requests and audits that
   * are already running to finish before it exits anyway, in milliseconds.
   * While it waits it accepts no new work: new requests get 503 with
   * `Retry-After`.
   *
   * SAFE TO CHANGE: Yes — but `kill_timeout` for file-audit-api in
   * ecosystem.config.cjs must stay ABOVE DRAIN_DEADLINE_MS +
   * FORCE_EXIT_GRACE_MS, or PM2 kills the process before it has finished
   * (ecosystemConfig.test.ts fails when the two disagree). A longer deadline
   * loses fewer in-flight audits on a deploy and makes a restart slower by up
   * to the same amount.
   */
  DRAIN_DEADLINE_MS: 30_000,

  /**
   * Extra time allowed after the deadline for the last steps (closing page-audit
   * browsers and the database) before the process is ended outright, in
   * milliseconds.
   *
   * SAFE TO CHANGE: Yes — see DRAIN_DEADLINE_MS for the PM2 pairing.
   */
  FORCE_EXIT_GRACE_MS: 5_000,

  /**
   * The `Retry-After` value, in seconds, sent with the 503 a request receives
   * while the process is shutting down. A restart is normally back within a
   * few seconds.
   *
   * SAFE TO CHANGE: Yes.
   */
  RETRY_AFTER_S: 15,
} as const;

// ---------------------------------------------------------------------------
// Short-lived temp copies of documents (qpdf and veraPDF read from a file)
// ---------------------------------------------------------------------------
export const TEMP_FILES = {
  /**
   * A temp copy older than this is deleted by the retention sweep, in
   * milliseconds. Each copy is normally deleted the moment its tool has
   * finished (seconds); this bound covers the cases where that never ran —
   * the process was killed mid-audit.
   *
   * SAFE TO CHANGE: Yes — but keep it well above the longest time a tool may
   * legitimately hold a copy (ANALYSIS.QPDF_TIMEOUT_MS and
   * REMEDIATION.VERAPDF_QUEUE_TIMEOUT_MS + VERAPDF_AUDIT_TIMEOUT_MS), or the
   * sweep could delete a file that is still being read.
   */
  MAX_AGE_MS: 15 * 60_000,

  /**
   * At startup, temp copies older than this are deleted at once, in
   * milliseconds. Not zero on purpose: remediation workers are separate
   * processes that survive an API restart and use the same directory, so a
   * copy written in the last few seconds may belong to one that is still
   * running. Anything that young and abandoned is removed by the sweep once
   * it passes MAX_AGE_MS.
   *
   * SAFE TO CHANGE: Yes. Keep it above a few seconds.
   */
  BOOT_PURGE_MIN_AGE_MS: 60_000,
} as const;

// ---------------------------------------------------------------------------
// POST /api/bulk-from-inventory limits
// ---------------------------------------------------------------------------
export const BULK_INVENTORY = {
  /**
   * Largest NDJSON inventory accepted, in bytes. Reached only when the
   * inventory is sent as `text/plain` (the body parser accepts 5 MB of text);
   * a JSON request body is capped at JSON_BODY_LIMIT_BYTES first.
   *
   * SAFE TO CHANGE: Yes. It is also the text/plain body-parser limit
   * (apps/api/src/middleware/bodyParsers.ts reads it).
   */
  MAX_INVENTORY_BYTES: 5 * 1024 * 1024,

  /**
   * Largest JSON request body the API accepts, in bytes — every JSON
   * endpoint, not only this one (apps/api/src/middleware/bodyParsers.ts reads
   * it). It lives here because the bulk endpoint is the one whose callers run
   * into it: an inventory sent inside a JSON body stops at this size, and the
   * 413 that answers it says so and points at text/plain.
   *
   * SAFE TO CHANGE: Yes — but a shared report is posted back as JSON
   * (POST /api/reports), so do not lower it below the size of a large report;
   * and nginx's `client_max_body_size` must allow it.
   */
  JSON_BODY_LIMIT_BYTES: 1024 * 1024,

  /**
   * Most inventory entries audited in one request. Entries are fetched and
   * analyzed one after another, so this bounds how long one request can run.
   *
   * SAFE TO CHANGE: Yes.
   */
  MAX_FILES_PER_REQUEST: 100,

  /**
   * Per-file fetch timeout, in milliseconds.
   *
   * SAFE TO CHANGE: Yes.
   */
  FETCH_TIMEOUT_MS: 30_000,
} as const;
