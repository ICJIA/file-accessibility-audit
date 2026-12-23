<template>
  <!-- 14. Change log -->
  <section id="change-log" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      14. Change log for this policy
    </h2>
    <ul class="space-y-2 text-sm text-[var(--text-secondary)]">
      <li>
        <strong>v1.41 · 2026-12-23</strong> — The PDF repair, switched off since tool v1.203.0, is
        now removed from the software. § 3 no longer describes how it worked; it says what is still
        kept from it. The records of earlier repairs keep their limits: 30 days for a job&rsquo;s
        row and 7 years for its list of steps (§ 7). No repaired file is kept: the limit was 30
        minutes, and the cleanup sweep deletes any job folder still on the server. §§ 1, 4 to 9 and
        11 to 13 are shortened to match. Nothing is kept longer and nothing new is collected. Tool
        v1.208.0.
      </li>
      <li>
        <strong>v1.40 · 2026-12-23</strong> — For a few PDFs, those whose text is in another
        alphabet than the language they declare, the check makes two more short-lived temp copies (§
        2). They are private and are deleted within the same request, like the first. Nothing is
        kept longer and nothing new is collected. Tool v1.207.0.
      </li>
      <li>
        <strong>v1.39 · 2026-12-23</strong> — A short summary now opens this page. It repeats what
        the sections say and changes none of them. The new page that matches a report to its file
        reads both in the visitor&rsquo;s browser and sends neither to the server. Nothing new is
        collected. Tool v1.206.0.
      </li>
      <li>
        <strong>v1.38 · 2026-12-23</strong> — Reports now show the file&rsquo;s fingerprint, the
        SHA-256 hash the usage log has always kept (§ 8). It lets a person who receives a file and
        its report see that the two belong together. It is part of the report, so it is also in a
        downloaded report and in one that somebody chose to save or share, for as long as that
        report is kept (§ 7). The hash cannot be turned back into the file. Nothing new is
        collected. Tool v1.205.0.
      </li>
      <li>
        <strong>v1.37 · 2026-12-23</strong> — Two changes. Automatic PDF repair is switched off, and
        §§ 1 and 3 say so. Nothing is kept longer: the records of earlier repairs are deleted at the
        limits in § 7, as before. And a finished report now stays in the server's memory for one
        minute after the page has collected it, in case the answer was lost on the way; before, it
        was removed as it was sent, and a dropped connection could lose a finished check (§ 2).
        Nothing new is collected. Tool v1.203.0.
      </li>
      <li>
        <strong>v1.36 · 2026-12-21</strong> — From a review of the whole tool. The retention table
        (§ 7) gains a row for the deploy logs, the output of the script that installs a new version.
        They were kept by number only; they are now also deleted by age, after 30 days. A deleted
        record is overwritten with zeros, and that overwrite is now tried again at every hourly
        cleanup until it has reached the main database file: a cleanup that met another reader used
        to count it as done. §§ 3 and 7 now give the real name of the folder a repaired PDF is held
        in. Nothing new is collected. Tool v1.199.4.
      </li>
      <li>
        <strong>v1.35 · 2026-12-18</strong> — A change to how this page is laid out, not to what is
        kept. § 10 used to carry every security entry since v1.18.0, which had grown to four-fifths
        of this page. It now shows the newest entry and links to the
        <a href="/security" class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
          >Security reviews</a
        >
        page, where every entry is kept in full with the security reviews and fixes listed first. No
        entry was removed or reworded.
      </li>
      <li>
        <strong>v1.34 · 2026-12-17</strong> — The guided tour now runs on a visitor&rsquo;s own
        report, not only on the sample, so the count of started tours covers both. It still says
        only that a tour was started, and on which kind of page: the home page, a shared report
        (never which one) or the sample. Nothing about the report or the document is sent (§§ 7, 8a,
        9). Tool v1.197.0.
      </li>
      <li>
        <strong>v1.33 · 2026-12-17</strong> — One new count. When someone starts the guided tour of
        the sample report, their browser tells ICJIA's own cookie-free analytics server that the
        tour was started, in the same way as a page view and with the same limits: no cookie, no
        stored IP address, nothing about a document. Which steps were read, and whether the tour was
        finished, is not recorded (§§ 7, 8a, 9). Tool v1.196.1.
      </li>
      <li>
        <strong>v1.32 · 2026-12-07</strong> — A report on an Excel file now says where text that is
        too faint to read is: the sheet, the addresses of the first eight cells, how many such cells
        there are, and the two colours. These are addresses and colours, never what a cell says, and
        like everything else in a report they are kept only in a report someone chose to save or
        share (§ 8a). Nothing new is collected.
      </li>
      <li>
        <strong>v1.31 · 2026-12-07</strong> — § 8 said the browser empties a tab&rsquo;s session
        storage when the tab closes. That is not always so: a browser keeps it so that it can reopen
        the tab, and a report from an earlier visit could be shown again in that browser. Nobody
        else could see it; it never left the browser. Since tool v1.192.2 the site empties the store
        itself when a tab comes back after more than one minute away: a single report, a whole
        batch, the earlier report of a comparison and the identifier of a check still running. To do
        that the tab keeps one more thing, the time it last left a page of this site, which § 8 now
        lists. This keeps less, for a shorter time.
      </li>
      <li>
        <strong>v1.30 · 2026-12-04</strong> — Corrections after a privacy review that put marker
        text in test documents and then searched everything the service can write. (1) §§ 1, 2 and
        7a said an audit never writes to disk. A PDF's working copies are written to a private
        folder for the seconds the check takes; the page now says so everywhere. (2) veraPDF, a Java
        program, was writing pieces of the PDF it checks to the server's shared temporary directory,
        and a check stopped part-way left them there. Since tool v1.192.0 each check has a private
        folder that is deleted afterwards, and leftovers are deleted at start (§ 2, § 8a). (3)
        &ldquo;Short strings&rdquo; understated what a saved report can quote: the limits are now
        stated, including the two long ones (§ 8a). (4) A repaired file's name stayed in its first
        event for seven years; it is now removed when the job's row is deleted at 30 days (§ 7). (5)
        A purged row could stay readable in the database's main file until the database folded its
        side file in; the service now does that after every purge (§ 7). (6) § 7a now says what a
        file's fingerprint lets someone confirm, and that a whole-disk backup can catch a working
        copy that exists at that moment. Nothing new is collected. Added the same day (tool
        v1.192.1): a document's saved reports are kept only from the two newest versions of the tool
        that checked it. A document checked by its address by each new version of the tool used to
        gain another stored report every time, each kept about 395 days; the older ones are now
        deleted (§ 7). This keeps less, for a shorter time. A report saved by hand from this site is
        not affected.
      </li>
      <li>
        <strong>v1.29 · 2026-12-03</strong> — A report on a Word, PowerPoint or Excel file now says
        where each image, table or link that needs fixing is: the slide, or the sheet and cell; the
        heading it sits under; and the picture&rsquo;s or shape&rsquo;s name as the program shows it
        (up to 60 characters). The name is new to this list: it is usually &ldquo;Picture 3&rdquo;,
        but an author can type any name. Like everything a report quotes, it is kept only in a
        report someone chose to save or share (§§ 8, 8a).
      </li>
      <li>
        <strong>v1.28 · 2026-12-03</strong> — A report now says where a finding is, so that an
        author can find it: the page, an image&rsquo;s place among the pictures on its page and its
        position on the page, and a table&rsquo;s number, size and uneven rows. These are numbers
        that describe the document&rsquo;s layout, never its words, and like everything else in a
        report they are kept only in a report someone chose to save or share (§§ 8, 8a). While a PDF
        is being checked, the job held in server memory also holds the number of the page being
        read, which goes with the job (§ 2). The printable checklist for a person is built in the
        browser from the report already on the page: nothing is sent or kept.
      </li>
      <li>
        <strong>v1.27 · 2026-12-01</strong> — A report can now quote the words of a table&rsquo;s
        header cells, so that an author can find the one that needs fixing: only cells with that
        defect, up to 60 characters each and at most 25 of them, with the table&rsquo;s caption (up
        to 80). Where a table&rsquo;s rows are people, such a cell can be a name. Like everything a
        report quotes, they are kept only in a report someone chose to save or share, or that was
        requested by address (§§ 7a, 8, 8a). Data cells are never quoted.
      </li>
      <li>
        <strong>v1.26 · 2026-12-01</strong> — Adds the all-time totals to § 7 and § 8a. Usage-log
        rows are deleted at 365 days as before; what is kept is how many there were, by event, file
        type, grade and request tier, for the all-time count of documents checked. A total holds no
        file name, fingerprint or date and describes no document. Fingerprints are not kept longer,
        so the figure for different documents covers the last 365 days. If the database cannot take
        a usage-log row at once, the row waits in server memory until it can.
      </li>
      <li>
        <strong>v1.25 · 2026-11-30</strong> — The issue and feature-request forms gain one optional
        field: an email address, only for a visitor who wants a response. § 7 says where it goes: it
        is sent with the message through Resend, which keeps its copy 30 days, and is kept with the
        received email. This service does not store or log it, and § 8 says it is never saved in the
        visitor&rsquo;s browser. v1.24 below said the form asks for no email address, which was true
        until this version.
      </li>
      <li>
        <strong>v1.24 · 2026-11-30</strong> — The site can now send email, for one purpose: an issue
        report or a feature request that a visitor writes and chooses to send. § 7 gains a row
        saying what it holds, who carries it (Resend, a U.S. email provider, which keeps its copy 30
        days) and what is never added to it; § 8 gains the draft kept in the visitor&rsquo;s own
        browser until it is sent or cleared. The form asks for no name and no email address, so
        there is no reply. This service stores nothing about it except the times at which messages
        were sent in the last 24 hours, with no address, so that a restart does not clear the
        sending limits. Documents are not affected: the service adds nothing about an uploaded file.
        Statements elsewhere on this page that the service sends no email (§§ 5, 8a) are corrected
        to match, and the tile that counted third-party transmissions now says what it counts:
        documents.
      </li>
      <li>
        <strong>v1.23 · 2026-11-30</strong> — A full review of this policy against the software
        (tool v1.184.0): every statement in §§ 1–9 and § 11 was checked against the code, the
        scripts that run on the server and the server's documented settings. No new kind of data is
        collected. The review found places where the software kept something longer than this page
        said, and places where this page described something inaccurately or left it out. Each is
        listed with what was done. <em>Limits made true</em> (§§ 2, 3, 7): a repaired PDF that was
        never downloaded was deleted by a cleanup that runs every 5 minutes, so it could stay up to
        35 minutes against the 30 stated here — a check every 30 seconds now deletes it at the
        limit, never after. A finished report nobody collected could stay in server memory past its
        10 minutes on a quiet server — a timer now removes it. The snapshot of the database taken
        before each software update, and the copy set aside when a snapshot is restored, had no
        limit in time — the nightly backup now deletes them at 5 days. A row deleted on schedule
        left its bytes readable in the raw database file — the database now overwrites a deleted
        row, and rewrites the file once to clear earlier ones. <em>Less is stored</em> (§§ 6, 8,
        8a): the description stored when a repair step fails is now cut at 300 characters with
        server paths removed; a file name taken from an address is now cleaned inside the one
        function that writes it, as this page already said; and an address is stored without any
        sign-in details or fragment it carried. <em>One more file accounted for</em> (§§ 2, 8a): the
        headless browser that checks a web page keeps a temporary profile folder; it is now inside
        the service's own owner-only folder, deleted when the check ends and swept if it is not.
        <em>Now listed</em> (§§ 1, 7, 8): the hosting provider's whole-disk backups of the server
        (taken daily, each kept 7 days), which earlier versions did not mention; the process
        manager's log, with its 14-rotation retention; the application's other copies of the
        database; and the two preferences and one note the site keeps in your own browser.
        <em>Corrections</em>: § 2 now covers documents and pages checked by address, and says a temp
        copy can outlast its request by up to about 20 minutes when an analysis is stopped for
        running too long; § 3 no longer says &ldquo;at any instant, at most one copy&rdquo; (a stage
        briefly holds its input and its result), and describes the download as it has worked since
        tool v1.176.0 — the one use is spent when every byte has been sent, not when the download
        starts; § 6's list of events gains <code class="font-mono">metadata_applied</code>; § 7's
        cleanup performs nine tasks, not eight; § 8a's statement about what the logs can carry is
        narrowed to what is true. § 8a is re-verified as of 2026-11-30. <em>Safeguards</em> (§ 9): a
        security review of the whole application ran the same day and added limits on uploads while
        they arrive, on the PDF tool's memory and output size, and on the size of a report; none of
        them stores anything new. They are listed in § 9, and the review itself is recorded in § 10.
      </li>
      <li>
        <strong>v1.22 · 2026-11-25</strong> — One change to where a document is processed, tool
        v1.183.0 (§§ 2, 5). A PDF used to be read by one of its two tools (pdfjs-dist) inside the
        main program that answers every visitor. It is now read in a separate, short-lived process
        started for that one file, as Word, PowerPoint, and Excel files already were, and that
        process is stopped if it runs too long or uses too much memory. The reason is safety: a
        deliberately malformed PDF could keep the main program busy and make the site unresponsive
        for everyone. Nothing about what is collected, stored, or sent changed. The short-lived
        temporary copy of a PDF that qpdf reads (§ 8a) is now written by that separate process
        instead of the main program, in the same private folder, and is deleted the same way.
      </li>
      <li>
        <strong>v1.21 · 2026-11-24</strong> — A correction and one change, tool v1.176.2, after the
        web server's live configuration was read line by line. <em>Correction</em> (§§ 7, 8a):
        earlier versions said the web server logs every request's IP address, path and browser. It
        does not — this site has no access log. What is recorded is narrower: the web server's error
        log, written only when the web server itself reports a problem, and the server's general
        access log for a request to the <code class="text-xs font-mono">http://</code> or
        <code class="text-xs font-mono">www.</code> address that is only redirected. The retention
        wording is also more exact: 52 rotated files are kept, and a file is rotated only on a day
        it has new lines. <em>Change</em> (§ 8a): until 2026-11-24 the web server held each upload
        over 16 KB in a temporary file of its own for the length of the request and then deleted it,
        and could do the same with a repaired PDF being downloaded; this policy had not said so. The
        web server now passes uploads straight through, and from tool v1.176.2 repaired PDFs too, so
        it writes neither to disk.
      </li>
      <li>
        <strong>v1.20 · 2026-11-24</strong> — Four changes, tool v1.176.0, that follow a review of
        the whole application. No new kind of data is collected and no retention period changes.
        <em>Temp copies</em> (§§ 2, 8a): the short-lived copy of a PDF that the analysis tools read
        now lives in a folder only the service's account can open; leftovers are deleted when the
        service starts and anything older than 15 minutes is deleted by the background cleanup.
        Before this, a copy could be left behind if the service was restarted in the middle of an
        audit. <em>Repaired PDFs</em> (§ 3): the repaired file is now deleted when its download
        finishes rather than when it starts, so an interrupted download can be tried again; the
        30-minute limit is unchanged. <em>Error log</em> (§§ 7, 8): it now also receives the error
        output of the automatic-repair worker, and each line about a request carries a random number
        made up for that request alone. <em>Your own browser</em> (§ 8): the page now also keeps, in
        the same per-tab store, a finished batch's reports and — when you check a file again under
        the same name — the earlier report, so it can show what changed. Neither is sent anywhere.
      </li>
      <li>
        <strong>v1.19 · 2026-11-18</strong> — Two changes, tool v1.174.0. Nothing new is kept beyond
        a remediation job's own lifetime, and no retention period changes.
        <em>Automatic repair</em> (§ 3): the repair form now asks for the document's title and
        language (filled in from the PDF's own values) and writes them, with the setting that makes
        viewers show the title, into the repaired PDF. What the person types is held in a small
        owner-only file inside the job's working folder and deleted within the job, like every other
        working file; the job's event log records only which of the three settings were made, never
        the title itself. The finished report of the repaired PDF quotes its title, as every report
        does (§ 8). A repair is now also thrown away if it makes any single category worse, stops a
        scored category from being checked, or fails a WCAG rule the original passed — not only when
        the total drops. <em>The status page's re-audit summary</em> (§ 14, v1.13) now counts a
        document as re-checked only when the file itself changed between audits: the stored content
        fingerprints are compared inside the database, and none is published. Uploading the
        identical file again no longer counts.
      </li>
      <li>
        <strong>v1.18 · 2026-11-18</strong> — A re-check of this policy against the code (tool
        v1.173.4): §§ 3, 7, 8 and 8a in detail, and every size, time and page limit in §§ 2 and 9.
        Nothing new is collected, no new kind of data is stored, and no retention period changes.
        Two corrections to the description, both now matching what the software has done for some
        time: § 8a said reports record headings as levels only, but saved reports quote heading text
        (§ 8 already listed it); and § 8 and § 8a now also name the other short strings a saved
        report can quote — slide titles, worksheet and table names, and up to five short lines
        styled to look like headings. § 8a's list of files the server writes now includes the three
        added since its first audit (the daily activity file and the error log, both already in § 7,
        and the secret key that seals shared reports), and its dates are brought up to 2026-11-18. §
        3 now describes the remediation queue added in tool v1.168.0: when both remediation slots
        are busy, an uploaded PDF waits on disk for its turn, for at most 10 minutes, and is deleted
        and verified if it never starts — still inside the 30-minute limit the policy states. Every
        retention period in § 7 and every limit in §§ 2 and 9 was checked against the configuration
        and is unchanged.
      </li>
      <li>
        <strong>v1.17 · 2026-08-26</strong> — Nothing new is collected, no new kind of data is
        stored, and no retention period changes. Description update for a processing variant: the
        web page now usually runs an audit through progress endpoints that report per-step status
        while you wait. The one difference § 2 now describes: the finished report (the same result
        JSON as always — never the file) waits in server process memory until the page collects it
        or for at most 10 minutes, then is discarded; delivery removes it immediately. The uploaded
        file's own lifetime is unchanged — discarded the moment analysis completes. Progress jobs
        carry no owner identity; like remediation, an unguessable token returned once is the only
        key, stored only as a hash.
      </li>
      <li>
        <strong>v1.16 · 2026-08-26</strong> — Nothing new is collected or stored, no retention
        period changes, and the file lifecycle is unchanged. Description update for a new processing
        step: each PDF audit's veraPDF check now runs twice — once against the PDF/UA standard (as
        before) and once against veraPDF's machine-testable WCAG 2.2 validation profile (a rule file
        that ships inside this application's own source code). Both passes read the same single
        short-lived temp copy already described in § 2, deleted in the same request; the second
        result appears on PDF reports as its own informational panel and never affects the score. §
        5 and § 12 describe the added pass.
      </li>
      <li>
        <strong>v1.15 · 2026-08-26</strong> — Presentation and wording only; nothing new is
        collected or stored, no retention period changes, and no data practice changes. The header
        now carries a "Last updated" date. § 4's AI exclusion list names providers and model
        families without version numbers (versions change too quickly for a policy to chase; the
        exclusion covers all of them, and the section now says so). § 7's retention table is
        regrouped into three visually distinct groups — the document itself, the application's own
        records, and adjacent systems — with the same rows, figures, and wording. § 10 now shows the
        most recent security review expanded and collapses the earlier history into a single
        expandable list (every entry remains on the page). § 13's PDF/UA entry notes the PDF/UA-2
        successor standard the audit validates when a document declares it.
      </li>
      <li>
        <strong>v1.14 · 2026-08-25</strong> — One clarification of the v1.13 figures; nothing new is
        collected or stored and no retention period changes. The re-audit summary on the status page
        now counts <em>public</em> audits only: audits made through the internal trusted-tool tier
        (the automated fleet inventory, § 8a) are excluded, because the fleet re-scans unchanged
        documents on a schedule and its runs were drowning out the picture of documents people
        actually fix. Records whose tier is unknown — written before the tier was recorded — are
        excluded as well, so the summary climbs from when tier recording began rather than guessing.
        The distinct-document counts are unchanged and still include every tier.
      </li>
      <li>
        <strong>v1.13 · 2026-08-25</strong> — Nothing new is collected or stored; no retention
        period changes. The public status page publishes two new families of
        <em>aggregate</em> figures computed from the usage-metadata records the policy already
        describes (§ 6, § 8): the number of <em>distinct documents</em> audited (a count of distinct
        content fingerprints — the fingerprints themselves are never shown), and a
        <em>re-audit summary</em> for the last 30 days — how many documents were checked more than
        once, how many of those improved, and the median score change. The summary is computed by
        grouping records by file name inside the database; no file name, fingerprint, or individual
        score is published. When fewer than five documents qualify, the rates and the median are
        withheld — over so few documents they would describe a single visitor's documents rather
        than a usage pattern. The counts themselves remain published, like every other aggregate
        count on the status page.
      </li>
      <li>
        <strong>v1.12 · 2026-08-22</strong> — Two additions, no change to any retention period.
        <em>Failed audits are now recorded</em> in the usage-metadata table: an audit the tool
        attempted and could not complete leaves a row with the same fields as a successful one, no
        score or grade, no content hash, and a one-word reason code (<code class="text-xs font-mono"
          >unreadable</code
        >, <code class="text-xs font-mono">timeout</code>,
        <code class="text-xs font-mono">fetch-failed</code>,
        <code class="text-xs font-mono">navigation-failed</code>,
        <code class="text-xs font-mono">internal</code>) — never the error text. § 8a shows the new
        <code class="text-xs font-mono">audit_log.reason</code> column.
        <em>Daily activity files</em>: each night the server writes the previous day's usage-log
        rows to a CSV file so auditors and managers can review a day without querying the database.
        Derived from the table, same fields, deleted on the same 365-day schedule, kept on the
        server's disk only, not part of the nightly backup, never served by the site (§ 7, § 8).
        <em>Application error log</em>: the service's own error output — message and stack trace,
        for diagnosing faults — is also kept as one file per day in the same place, for 30 days, not
        backed up, never served (§ 7, § 8).
      </li>
      <li>
        <strong>v1.11 · 2026-08-21</strong> — Adds one column to the usage-metadata table (<code
          class="text-xs font-mono"
          >audit_log.privileged</code
        >) recording which request tier an audit came through: the internal trusted-tool tier used
        by the automated fleet, or the public tier. It lets the status page report privileged-tier
        volume so the shared service token's use can be watched. It is a property of that token,
        <strong>not</strong> an identity — nothing about who made the request — and no new table, no
        document content, and no change to any retention period (§ 8a shows the updated schema).
      </li>
      <li>
        <strong>v1.10 · 2026-08-20</strong> — Discloses one more kind of document text that a
        <em>saved or shared</em> PDF report can quote. When a document tags a box of text as an
        image (Word does this with text boxes, sidebars, and chart titles), the report now keeps an
        excerpt of up to 80 characters of that text so it can point an author at the right box — and
        tell them to change its tag rather than describe it, because a description would hide the
        text from screen readers. The same section now also names heading text and the page number
        beside each quoted link, both of which reports already carried. Nothing about who uploaded a
        file, nothing about visitors, and no new table, column, or retention period: the excerpts
        live inside the same stored report text, under the same 365-day expiry (§ 7, § 8, § 8a).
      </li>
      <li>
        <strong>v1.9 · 2026-08-18</strong> — Extends the v1.8 address generalization to a third
        per-file page type and discloses a short gap. The report page for web-page audits
        (/page-report/…) shipped on 2026-08-18 without being covered by the generalization, so for
        part of that day each visit to such a report reached the analytics server with the report's
        individual address — contrary to what v1.8 states. Fixed the same day: those pages now count
        only as their base route (/page-report), an automated check fails the build for any future
        per-file page type left out of the generalization, and the few individual addresses already
        recorded remain only in the analytics tool's historical data on ICJIA's own server. What is
        recorded per page view is otherwise unchanged (§ 7).
        <strong>Nothing about what the audit tool itself stores changed.</strong>
      </li>
      <li>
        <strong>v1.8 · 2026-08-15</strong> — Narrows what the analytics beacon reports. Page
        addresses are now generalized before they leave the visitor's browser: a repair-job page
        (/remediate/…) or a shared-report page (/report/…) counts only as its base route, so
        per-file addresses never reach the analytics server, and query strings — including the
        one-time repair download token, which the previous stock analytics script included in its
        payload URL — are never sent at all. What is recorded per page view is otherwise unchanged
        (§ 7); § 8a and § 9 state the generalization.
        <strong>Nothing about what the audit tool itself stores changed.</strong>
      </li>
      <li>
        <strong>v1.7 · 2026-08-14</strong> — Documents the addition of privacy-friendly page-view
        analytics. The site's web pages now count visits with Plausible, an open-source, cookie-free
        analytics tool, self-hosted by ICJIA on its own server (plausible.icjia.cloud, a
        DigitalOcean droplet ICJIA manages itself) — no commercial analytics provider, ad network,
        or tracker receives anything. Recorded per page view: the page URL, referrer, browser and
        operating-system family, device type, and country/region — never a cookie, never a stored IP
        address or user-agent, and never anything about an uploaded document. The visitor's browser
        reports directly to the analytics server; the audit application never receives or forwards
        that data, and audits themselves do not pass through analytics at all. Page views within a
        single day are linked by a salted hash that rotates every 24 hours, so activity can never be
        connected across days or across sites. Adds the analytics store to § 7, reworks the
        analytics bullets in § 8, qualifies the analytics row in § 8a, and describes the safeguard
        in § 9.
        <strong>Nothing about what the audit tool itself stores changed.</strong>
      </li>
      <li>
        <strong>v1.6 · 2026-08-09</strong> — Documents the identifier-removal release (tool
        v1.68.0): the sign-in system is removed entirely — no accounts, no login codes, no sessions,
        no API tokens tied to a person — and the service
        <em>stops storing identifiers altogether</em>. The email, IP-address, and browser user-agent
        columns were dropped from the database schema itself (migration 11), destroying the
        previously stored values, not merely ending new writes; the login-code and token tables were
        deleted; and the one email the service could ever send (the login code) is gone with the
        mail-sending code. What remains per audit is metadata about the event — file name, score,
        grade, timestamp, content hash — and it says nothing about who did the checking. The
        caller's IP address is still used <em>transiently in server memory</em> to rate-limit
        requests and cap remediation jobs, and is written nowhere. Old nightly snapshots retain the
        old shape until the keep-5 rotation ages them out (≈5 days). The hosting layer's standard
        nginx access logs are unchanged and remain outside these application records (§ 8a; their
        retention is now listed in § 7). Updates §§ 2, 3, 4, 5, 6, 7, 7a, 8, 8a, 9, 11.
      </li>
      <li>
        <strong>v1.5 · 2026-08-09</strong> — Wording only; nothing stored, used, or retained
        changed. States explicitly — for federal and state auditors — that every retained row is
        <em>metadata about an audit event</em> (date, file name, score, grade): a record
        <em>about</em> the document, never a copy of any part of it (§&nbsp;7a; the same wording now
        appears on the status page's backup card). Adds the reconciliation auditors need in one
        place: this policy never claims the records are free of personal detail — the personal
        fields are named (sign-in email for signed-in users; the connection log's IP address and
        browser user-agent, purged after 365 days; the file name as uploaded, which can itself name
        a person), and what the records never hold is the document or anything read from inside it
        (§&nbsp;7a, §&nbsp;8, §&nbsp;8a).
      </li>
      <li>
        <strong>v1.4 · 2026-08-05</strong> — Documents that shared-report rows are now physically
        deleted by the cleanup sweep roughly 30 days after their link expires (tool v1.51.0) — a
        total stored lifetime of about 395 days (§ 7, § 8a). Previously the link stopped working at
        365 days but the stored row was retained indefinitely, which § 7 disclosed. Also documents
        that the retention sweep now runs regardless of the optional remediation feature's on/off
        switch (§ 7); previously, disabling that feature would have silently paused the periodic
        purges.
      </li>
      <li>
        <strong>v1.3 · 2026-08-05</strong> — Adds § 8a, a dated storage-verification annex proving §
        8 against the source code, and qualifies § 8 where verification showed the wording
        overclaimed: a <em>saved or shared</em> report quotes short strings from the document
        (metadata fields, image alt-text values, link text and destinations, bookmark titles,
        form-field names) inside its findings; page and paragraph text, images, form-field values,
        and file bytes remain never-stored, and a plain unshared audit stores none of the quoted
        strings either. Documents the nightly database backups added in tool v1.49.0 (§ 7, § 8):
        on-server snapshots kept outside the application directory, integrity-checked, with only the
        5 newest retained — so a purged row persists in snapshots for roughly 5 further days.
      </li>
      <li>
        <strong>v1.2 · 2026-08-05</strong> — Documents that refused uploads are recorded in the
        usage log (tool v1.46.0 and newer): a refusal stores the file name the upload was offered
        under (sanitized) and a timestamp — never any file content, and deliberately no content
        fingerprint (§ 7, § 8, § 10). Corrects the usage-log retention entry in § 7: rows are purged
        after 365 days by the periodic cleanup sweep (configurable), not retained indefinitely — the
        365-day purge has been in place since tool v1.20.1. Corrects § 8: the usage log has always
        recorded the caller's IP address and browser user-agent alongside each row; the previous
        wording implied otherwise. Documents that veraPDF also runs during every PDF audit (tool
        v1.37.0 and newer), not only in remediation (§ 2, § 5). Corrects the OTP code lifetime in §
        7 (15 minutes, not 10). Records the 2026-08-05 full red/blue security audit and the stricter
        file-name cleaning it introduced (§ 10). Corrects the on-page numbering of §§ 12–15, which
        had drifted one behind the table of contents.
      </li>
      <li>
        <strong>v1.1 · 2026-07-03</strong> — Documents that the audit pipeline (§ 2) covers
        Microsoft Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) files in addition to PDF. All
        four formats are handled identically by the audit pipeline: processed in memory only, never
        written to disk, and discarded after the response. Adds the OOXML container-parsing tools
        (JSZip, fast-xml-parser) to the toolchain table (§ 5) and an OOXML glossary entry (§ 13).
        The remediation pipeline (§ 3) is unchanged and remains PDF-only.
      </li>
      <li>
        <strong>v1.0 · 2026-05-18</strong> — Initial publication. Covers tool versions v1.18.0 and
        newer. Documents the audit pipeline and the optional auto-remediation pipeline introduced in
        v1.18.0.
      </li>
    </ul>
    <p class="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
      This policy is version-controlled with the source code. Any change to the data-handling
      behavior of the tool is reflected here, with a corresponding version bump and a dated entry
      above. The complete change history is available via
      <code class="text-xs font-mono">git log apps/web/app/pages/data-retention.vue</code>
      on the project's GitHub repository.
    </p>
  </section>
</template>

<script setup lang="ts">
// Static content extracted verbatim from pages/data-retention.vue
// (Phase F, task F2: section split) -- 14. Change log for this policy. No reactive state;
// the page's own script setup (TOOL_VERSION etc.) is untouched and
// still lives in the page component per the version test's source scan.
</script>
