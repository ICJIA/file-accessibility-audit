<template>
  <!-- 8a. Storage verification (dated evidence annex for § 8) -->
  <section id="storage-verification" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      8a. Storage verification — the evidence for § 8
    </h2>

    <div class="rounded-xl border-2 border-blue-700/40 bg-blue-950/15 p-5 sm:p-6 mb-5">
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-2">
        <strong
          >Audited 2026-08-05, against the source code at tool v1.49.0; re-verified 2026-08-09
          against tool v1.68.0; re-verified 2026-11-18 against tool v1.173.4; re-verified 2026-11-30
          against tool v1.184.0</strong
        >
        after the identifier-removal release (accounts, sign-in, and every email / IP-address /
        user-agent column removed; migration 11 dropped the columns and their existing data from the
        live database). Section 8 above states what is and isn't stored. This section is the proof:
        a complete, dated inventory of every place the application can write data — every database
        table, every statement that inserts into one, every file the server creates, everything its
        process logs can contain — each verified by direct inspection of the code, with the code
        quoted. It exists so that a manager, records officer, or external auditor does not have to
        take § 8 on trust.
      </p>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed">
        <strong>Method.</strong> The entire database schema was read (<code
          class="text-xs font-mono"
          >apps/api/src/db/migrations.ts</code
        >
        — the only file whose migrations create tables); every
        <code class="text-xs font-mono">INSERT</code>/<code class="text-xs font-mono">UPDATE</code>
        in the server code was enumerated and traced to what flows into it; every filesystem write
        (<code class="text-xs font-mono">writeFile</code>,
        <code class="text-xs font-mono">createWriteStream</code>, temp files) was enumerated; the
        dependency list was checked for request loggers; and every
        <code class="text-xs font-mono">console.*</code> call that lands in the process log was
        reviewed. Anyone can repeat this: the repository is public, and the verification is a
        handful of <code class="text-xs font-mono">grep</code> commands over
        <code class="text-xs font-mono">apps/api/src</code>.
      </p>
    </div>

    <!-- The database -->
    <h3 class="text-lg font-semibold text-[var(--text-heading)] mb-2">
      The entire database, table by table
    </h3>
    <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
      The application has exactly <strong>five tables</strong>, all created by one file's numbered
      migrations. None has a BLOB (binary) column — a search of the whole server codebase finds no
      binary column type anywhere, so the database is <em>structurally incapable</em> of holding
      file bytes. There is also <strong>no identity anywhere</strong>: since tool v1.68.0 there are
      no accounts and no sign-in, and no table has a column for an email address, an IP address, or
      a browser user-agent — the columns were removed from the schema itself, not merely left
      unwritten. Re-checked 2026-11-18: the migrations added since (14 through 18) add one index and
      three operational columns — when a remediation job started, its worker's process number, and
      the audit-engine version a shared report was made with — and nothing that can hold document
      content or identify anyone. Re-checked 2026-11-30: no migration has been added since (the
      schema is at version 18); one database setting changed — a deleted row is now overwritten as
      it is deleted (§ 7). Re-checked 2026-12-01 (tool v1.187.1): migration 19 adds the fifth table,
      <code class="text-xs font-mono">audit_totals</code>, and the triggers that fill it: when a
      usage-log row is deleted, the database itself adds one to the total for its event, file type,
      grade and request tier. Its columns are those four and a number, so it can hold no file name,
      hash, date or identity. The statements are in
      <code class="text-xs font-mono">apps/api/src/db/lifetimeTotals.ts</code>, which that migration
      runs. Re-checked 2026-12-04 (tool v1.192.1): migration 20 adds no table and no column. It adds
      one index on saved reports (their fingerprint and the tool version that stored them), so that
      the service can find the reports a newer version has replaced without reading any report (§
      7).
    </p>
    <div
      class="overflow-x-auto mb-4"
      tabindex="0"
      role="region"
      aria-label="Every database table (scrollable table)"
    >
      <table class="w-full text-sm">
        <caption class="sr-only">
          Every database table: name, purpose, and which columns hold user-supplied data
        </caption>
        <thead>
          <tr class="text-left text-[var(--text-muted)] border-b border-[var(--border)]">
            <th scope="col" class="py-2 pr-4 font-medium">Table</th>
            <th scope="col" class="py-2 pr-4 font-medium">Purpose</th>
            <th scope="col" class="py-2 font-medium">User-supplied data it can hold</th>
          </tr>
        </thead>
        <tbody class="text-[var(--text-secondary)] text-xs">
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4 font-mono">audit_log</td>
            <td class="py-2.5 pr-4">
              Usage metadata (audits + refused uploads); gates remediation
            </td>
            <td class="py-2.5">
              filename (sanitized, 512-char clamp), content hash, request tier (trusted-tool vs
              public — a property of the shared service token, not an identity), and on a failed
              audit a one-word reason code (never error text)
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4 font-mono">audit_totals</td>
            <td class="py-2.5 pr-4">
              How many usage-log rows have been deleted, for the all-time count of documents checked
            </td>
            <td class="py-2.5">
              none — event type, file type (from a fixed list), grade, request tier and a number; no
              filename, hash or date
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4 font-mono">shared_reports</td>
            <td class="py-2.5 pr-4">Reports someone chose to share, or fleet/URL audit reports</td>
            <td class="py-2.5">
              filename (or audited URL), the report itself —
              <strong>see the nuance below</strong>
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4 font-mono">remediation_jobs</td>
            <td class="py-2.5 pr-4">Remediation job lifecycle (metadata only, 30-day rows)</td>
            <td class="py-2.5">
              filenames, content hash, before/after report JSON (same nuance below)
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4 font-mono">remediation_events</td>
            <td class="py-2.5 pr-4">Append-only auditor receipt per job (§ 6)</td>
            <td class="py-2.5">sanitized filename + byte size on the "received" event</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-2">
      The usage-metadata table's complete effective definition (baseline from
      <code class="text-xs font-mono">apps/api/src/db/migrations.ts</code>, plus migration 2's
      <code class="text-xs font-mono">content_hash</code>, minus the identity columns migration 11
      dropped, plus migration 12's <code class="text-xs font-mono">privileged</code> tier flag, plus
      migration 13's <code class="text-xs font-mono">reason</code> code) — note there is nowhere for
      document content, or for an identity, to go:
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border)] px-4 py-3 text-xs font-mono text-[var(--text-secondary)] overflow-x-auto mb-4"
      tabindex="0"
    >
CREATE TABLE audit_log (          -- shape after migration 13
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  filename TEXT,
  score INTEGER,
  grade TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  content_hash TEXT,
  privileged INTEGER,  -- request tier: 1 = trusted-tool (fleet), 0 = public,
                       -- NULL = row predates the column. A property of the
                       -- shared service token, never an identity.
  reason TEXT          -- failed audits only (v1.88.0): one of five fixed codes —
                       -- unreadable, timeout, fetch-failed, navigation-failed,
                       -- internal. NULL otherwise. Never error text.
);</pre>

    <!-- Files -->
    <h3 class="text-lg font-semibold text-[var(--text-heading)] mb-2">
      Uploaded files live and die in memory
    </h3>
    <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-2">
      The upload handler is configured with memory storage — there is no upload directory to write
      to. Verbatim, from
      <code class="text-xs font-mono">apps/api/src/middleware/uploadMiddleware.ts</code>:
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border)] px-4 py-3 text-xs font-mono text-[var(--text-secondary)] overflow-x-auto mb-3"
      tabindex="0"
    >
const storage = multer.memoryStorage();
...
export const uploadMiddleware = multer({
  storage,
  limits: uploadLimits,   // fileSize: ANALYSIS.MAX_FILE_SIZE_MB MB, files: 1</pre>
    <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-2">
      An exhaustive search for filesystem writes across the whole API (re-run 2026-11-30) finds
      <strong>every site accounted for</strong>: the database directory itself; the remediation
      pipeline's working files (§ 3 — deleted mid-job with deletion verified; since tool v1.174.0
      they include the title and language the person typed for the repaired PDF, and the qpdf
      instructions that write them, both deleted within the job); the short-lived analysis temp
      copies below; the cleanup sweep's own deletions; and three files added since the first audit,
      none of which holds document content — the daily activity file and the application error log
      (both tool v1.88.0, described with their retention in § 7), and, since tool v1.168.0, a
      one-time file holding the random secret key that seals shared reports (mode 0600, no user
      data). The 2026-11-30 re-run added one that earlier inventories had missed, because the
      browser writes it and not the application's own code: the temporary profile folder of the
      headless browser that checks a web page (§ 2) — now kept in the same owner-only folder as the
      temp copies below, and deleted when the check ends. It also confirmed that the
      automatic-repair worker's error output is appended to the application error log, as § 8 says.
      Tool v1.185.1 adds one more: a file of the times at which feedback emails were sent in the
      last 24 hours (numbers only, mode 0600, no address and no text; § 7). Tool v1.187.0 adds one
      more: a file holding the highest all-time count of documents checked this service has shown
      (one number, mode 0600; § 7). There is no
      <code class="text-xs font-mono">createWriteStream</code> anywhere in the server code (the
      backup script, which is not part of the server, uses one to write a snapshot — tool v1.192.0),
      no cache of any document, and no other write by the service's own code. One writer is not the
      service's own code: veraPDF and the repair converter are Java programs that write scratch
      files while they read a PDF. Since tool v1.192.0 each run is given a folder of its own inside
      the owner-only folder described next, deleted when the run ends and swept like the other temp
      copies; before that those files went to the server's shared temporary directory and were not
      in this inventory at all (§ 2). The two analysis tools that need a file path get a temp copy
      under a <em>random name</em> (the user's filename never appears on disk), deleted in a
      <code class="text-xs font-mono">finally</code> block so failure cannot leak it. Since
      2026-11-24 those copies live in one owner-only folder of their own, emptied of leftovers when
      the service starts and swept of anything older than 15 minutes, so a copy orphaned by a
      restart mid-audit cannot linger — from
      <code class="text-xs font-mono">packages/analyzer/src/qpdfService.ts</code> (veraPDF uses the
      identical pattern in
      <code class="text-xs font-mono">apps/api/src/services/veraPdfBuffer.ts</code>):
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border)] px-4 py-3 text-xs font-mono text-[var(--text-secondary)] overflow-x-auto mb-3"
      tabindex="0"
    >
const tmpPath = path.join(tmpDir, `${randomUUID()}.pdf`);
try {
  fs.writeFileSync(tmpPath, buffer, { mode: 0o600 });
  const stdout = execFileSync(QPDF_BIN, ["--json", tmpPath], { … });
  ...
} finally {
  try { fs.unlinkSync(tmpPath); } catch {}
}</pre>
    <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
      Word, PowerPoint, and Excel files never touch disk at all: the in-memory buffer crosses to a
      short-lived analysis child process over an inter-process channel (<code
        class="text-xs font-mono"
        >packages/analyzer/src/ooxmlRunner.ts</code
      >) — no temp file exists on that path to delete.
    </p>

    <!-- The nuance -->
    <h3 class="text-lg font-semibold text-[var(--text-heading)] mb-2">
      The one nuance: a shared report quotes small parts of your document
    </h3>
    <div class="rounded-xl border border-amber-700/40 bg-amber-950/15 p-5 sm:p-6 mb-4">
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
        A plain audit — upload, read the results, close the tab — stores only the metadata row shown
        above: filename, score, grade, hash. But when a report is
        <em>saved</em> (you click share, or a report is created by the URL/fleet audit paths, or a
        remediation job stores its before/after reports), the stored report includes the findings
        text — and <strong>findings can quote text copied from inside the document</strong>, because
        naming the problem requires showing it. Most of it is short and each kind has a limit, given
        below. Two limits are long: an item of the document's own metadata, an image's description
        or a link's wording is quoted at up to 4,000 characters, and up to 20 image descriptions are
        quoted for one document. Earlier versions of this page called all of it &ldquo;short
        strings&rdquo;; a review on 2026-12-04 stored a test report holding 78,000 characters of
        image descriptions. A link's destination is quoted as written in the document, including
        anything after a <code class="text-xs font-mono">?</code>. Specifically: the document's own
        metadata (title, author, subject, keywords, creator/producer), image alt-text values, link
        text and link destinations with their page numbers, the words of a table's header cells that
        need fixing (up to 60 characters each, at most 25 cells) and that table's caption (up to 80
        characters), heading text (an outline of up to 40 headings, each cut at 80 characters),
        slide titles, worksheet and table names, bookmark titles, form-field <em>names</em>, font
        names, up to five short lines (80 characters or fewer) that are styled to look like headings
        but are not marked as headings — so the report can name them — and — since v1.83.0 — an
        excerpt of up to 80 characters from each box of text the document tags as an image, so the
        report can point at the right box instead of telling an author to describe it. Since policy
        v1.28 a stored report also says <em>where</em> a finding is, as numbers only: the page; for
        an image that needs a description, its place among the pictures on that page and its
        position on the page (as fractions of the page&rsquo;s width and height); for a table, its
        number among the document&rsquo;s tables, its size, and which of its rows span a different
        number of columns. These describe the layout of the document, never its words. For a Word,
        PowerPoint or Excel file (since policy v1.29) the place is what the program shows: the
        slide, or the sheet and cell; the heading the item sits under (heading text, already quoted
        above); and the name of each picture or shape that needs fixing as it appears in the
        program&rsquo;s Selection Pane, up to 60 characters &mdash; usually &ldquo;Picture 3&rdquo;,
        but an author can rename an object, so it is listed here. For text in an Excel file that is
        too faint to read (since policy v1.32) it is the sheet, the addresses of up to eight of the
        cells, how many such cells the sheet has, and the two colours: addresses and colours, never
        what a cell says. For example, the alt-text check quotes each image's alt text so a reader
        can judge it (<code class="text-xs font-mono">packages/analyzer/src/scoring/pdf.ts</code>):
      </p>
      <pre
        class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border)] px-4 py-3 text-xs font-mono text-[var(--text-secondary)] overflow-x-auto mb-3"
        tabindex="0"
      >
findings.push(`  ${label}: "${fig.altText || "(empty alt)"}"`);
...
findings.push(`  "${link.text.trim()}" → ${link.url}`);</pre>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
        What is <strong>never</strong> in a stored report, verified against every finding the
        scorers can produce: page or paragraph text, images, form-field <em>values</em>, or any raw
        file bytes. (An earlier version of this sentence said headings are recorded as levels only;
        reports have quoted heading text since the heading outline was added, and § 8 listed it —
        corrected 2026-11-18.) Web-page audit reports store CSS selectors for failing elements,
        never page HTML (the code deliberately drops the HTML snippet field the underlying engine
        offers).
      </p>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed">
        A shared report is retrievable by its unguessable 128-bit random ID, its link stops working
        365 days after creation, the stored row itself is deleted by the cleanup sweep roughly 30
        days after that (§ 7, tool v1.51.0+), and remediation job rows carrying the same report JSON
        are purged after 30 days. If a document is sensitive enough that its alt text, link URLs,
        table header cells or bookmark titles are themselves confidential,
        <strong>audit it without sharing the report</strong> — the plain audit path stores none of
        this.
      </p>
    </div>

    <!-- Logs -->
    <h3 class="text-lg font-semibold text-[var(--text-heading)] mb-2">
      What the server's own logs can contain
    </h3>
    <ul class="space-y-2 text-sm text-[var(--text-secondary)] list-disc list-inside ml-2 mb-4">
      <li>
        <strong>No request logging exists in the application.</strong> The dependency list contains
        no request logger (no morgan, pino, winston, or bunyan), and no middleware writes
        per-request lines. The process log accumulates: startup banners, cleanup-sweep counts, and
        error stack traces. Every <code class="text-xs font-mono">console.*</code>
        call in the server was reviewed again on 2026-11-30: none writes an uploaded file's name,
        the caller's address, a token, or document content. A line the service writes can carry the
        path of the request — which may include a job or report identifier, never its token (tokens
        travel in the query string, which is not logged) — and, for a document or page checked by
        address, that address or the address of the server it led to (§ 8). An earlier wording here
        said no line carries an address; that was true of the caller's address and not of the
        address being checked — corrected 2026-11-30. These lines go to the application error log
        and to the process manager's log, each with the retention listed in § 7.
      </li>
      <li>
        <strong>Email has one use and fixed destinations</strong> — tool v1.68.0 removed the sign-in
        system and the mail-sending code it used. Since tool v1.185.0 the server can send one kind
        of email: an issue report or feature request that a visitor writes and sends (§ 7). It goes
        only to addresses set on the server. Nothing the visitor wrote is stored or logged.
      </li>
      <li>
        <strong>The web server keeps no access log for this site.</strong> The site runs behind
        nginx, and the live configuration was read on 2026-11-24: an ordinary request to
        <code class="text-xs font-mono">https://audit.icjia.app</code> is not recorded by it at all.
        Two things are recorded, both outside this application, with their retention listed in § 7.
        The web server's <em>error log</em> gets a line only when the web server itself reports a
        problem — the service not answering, or an upload over the size limit — and that line holds
        the caller's IP address, the time and the address requested. And a request that arrives at
        the <code class="text-xs font-mono">http://</code> or
        <code class="text-xs font-mono">www.</code> address, which is only redirected to the real
        one, is written to the server's general access log (IP address, timestamp, URL path, status,
        browser user-agent). Versions of this policy before v1.21 said every request was logged;
        that overstated what is kept.
      </li>
      <li>
        <strong>The web server does not write uploads or repaired files to disk.</strong> It can
        hold a <em>report</em> in a temporary file of its own for the moment it takes to send it, if
        the report is larger than its memory buffers; since 2026-12-04 it is set not to. A web
        server normally holds a large upload or download in a temporary file of its own while it
        passes it along. Since 2026-11-24 this one is set to pass an upload straight to the
        application, and since tool v1.176.2 the application tells it to pass a repaired PDF
        straight to the browser, so neither is written anywhere by the web server.
      </li>
    </ul>

    <!-- Verdict table -->
    <h3 class="text-lg font-semibold text-[var(--text-heading)] mb-2">Verdict on each § 8 claim</h3>
    <div
      class="overflow-x-auto mb-4"
      tabindex="0"
      role="region"
      aria-label="Verdict on each section 8 claim (scrollable table)"
    >
      <table class="w-full text-sm">
        <caption class="sr-only">
          Verification verdict for each claim in section 8, with the evidence that supports it
        </caption>
        <thead>
          <tr class="text-left text-[var(--text-muted)] border-b border-[var(--border)]">
            <th scope="col" class="py-2 pr-4 font-medium">Claim (§ 8)</th>
            <th scope="col" class="py-2 pr-4 font-medium">Verdict</th>
            <th scope="col" class="py-2 font-medium">Decisive evidence</th>
          </tr>
        </thead>
        <tbody class="text-[var(--text-secondary)] text-xs">
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">File content of audited documents is never stored</td>
            <td class="py-2.5 pr-4 text-emerald-300 font-semibold">Verified</td>
            <td class="py-2.5">
              uploads held in memory; no BLOB column; every filesystem write by the service
              accounted for (re-run 2026-11-30). On 2026-12-04 a review found one writer this had
              missed, the Java tools' scratch files; fixed in tool v1.192.0 (§ 2)
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">Remediation files deleted (download or 30-min limit)</td>
            <td class="py-2.5 pr-4 text-emerald-300 font-semibold">Verified</td>
            <td class="py-2.5">
              input deleted mid-job, before completion; every deletion re-checked and the check
              recorded (§ 6)
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">Extracted text from documents is never stored</td>
            <td class="py-2.5 pr-4 text-amber-300 font-semibold">Qualified 2026-08-05</td>
            <td class="py-2.5">
              true for page/paragraph text; a <em>shared</em> report quotes alt text, link
              text/URLs, bookmark titles, metadata — § 8 now says so
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">Images and form-field values are never stored</td>
            <td class="py-2.5 pr-4 text-emerald-300 font-semibold">Verified</td>
            <td class="py-2.5">
              no image bytes anywhere; form-field <em>names</em> can appear in findings, values
              never
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">No AI services, analytics, or trackers receive data</td>
            <td class="py-2.5 pr-4 text-amber-300 font-semibold">Qualified 2026-08-14</td>
            <td class="py-2.5">
              true for AI services and for everything read from an uploaded document — the server
              makes no such outbound call (§ 4). Since 2026-08-14 the web <em>pages</em> count
              visits with ICJIA's self-hosted, cookie-free Plausible (§ 7): the visitor's browser
              reports the page address (generalized since 2026-08-15 — per-file repair,
              shared-report, and web-page-audit report pages count only as their base routes, and
              query strings are never sent), and since tool v1.196.1 that the guided tour of a
              report was started (a shared report counts only as /report), directly to ICJIA's own
              analytics server — never audit data, never document content — and no commercial
              provider receives anything
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">
              No email, IP address, or user-agent is stored anywhere (§ 7a's claim)
            </td>
            <td class="py-2.5 pr-4 text-emerald-300 font-semibold">Verified 2026-11-18</td>
            <td class="py-2.5">
              true since tool v1.68.0 — migration 11 dropped the columns and their data; before that
              the usage log did store IP and user-agent (disclosed since policy v1.2, and still
              visible in snapshots until the keep-5 rotation ages them out, ≈5 days)
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">Filenames are sanitized before storage</td>
            <td class="py-2.5 pr-4 text-emerald-300 font-semibold">Verified</td>
            <td class="py-2.5">
              sanitizer lives inside the writer (cannot be bypassed by a new caller) + 512-char
              clamp; remediation rows additionally keep the original name, length-limited.
              Re-checked 2026-11-30: this held for refused and failed uploads, but the writer for a
              completed audit only cut the name to length and relied on its caller — and the
              link-audit callers passed the last part of the address through uncleaned. The cleaning
              now happens inside that writer as well (tool v1.184.0)
            </td>
          </tr>
          <tr class="border-b border-[var(--border)]/40">
            <td class="py-2.5 pr-4">Raw tokens are never stored</td>
            <td class="py-2.5 pr-4 text-emerald-300 font-semibold">Verified</td>
            <td class="py-2.5">
              download tokens SHA-256-hashed; raw values exist only in transit (login codes and
              API-token rows no longer exist at all — v1.68.0)
            </td>
          </tr>
          <tr>
            <td class="py-2.5 pr-4">The application sends no backup off the server</td>
            <td class="py-2.5 pr-4 text-amber-300 font-semibold">Qualified 2026-11-30</td>
            <td class="py-2.5">
              the application's nightly snapshots (v1.49.0) stay on-server, outside the application
              directory, only the 5 newest kept, and its other whole copies of the database are now
              deleted at 5 days (§ 7). Separately, the hosting provider backs up the server's whole
              disk daily into ICJIA's own account there, each backup kept 7 days; this row used to
              read &ldquo;no backups leave the server&rdquo;, which described the application and
              not the host — § 7 now lists both
            </td>
          </tr>
          <tr>
            <td class="py-2.5 pr-4">Every period in § 7 is a true maximum</td>
            <td class="py-2.5 pr-4 text-emerald-300 font-semibold">Corrected 2026-11-30</td>
            <td class="py-2.5">
              four were not, and are now (tool v1.184.0): a repaired PDF could stay up to 35 minutes
              against a stated 30 — a check every 30 seconds now deletes it at the limit; an
              uncollected report could stay in memory past 10 minutes on a quiet server — a timer
              now removes it; a pre-update snapshot or a set-aside copy of the database had no limit
              in time — now 5 days; and a purged row's bytes stayed in the database file — now
              overwritten. Each is pinned by a test that fails if the limit stops holding
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="text-sm text-[var(--text-muted)] leading-relaxed">
      <strong>Limitations.</strong> This verification is a statement about the code as of tool
      v1.184.0, re-verified 2026-11-30 (first audited 2026-08-05 at v1.49.0; re-verified 2026-08-09
      at v1.68.0 and 2026-11-18 at v1.173.4), not a permanent guarantee. It covers what the
      application and its scripts do. Three things are set on the server or at the hosting provider,
      outside this repository — the web server's logging (read from the live configuration on
      2026-11-24), the process manager's log rotation, and the host's whole-disk backups (daily,
      kept 7 days, as stated by the server's owner on 2026-11-30) — and are described from that
      configuration and the project's runbook; it is re-verified when data handling changes, and any
      change would appear in § 14's change log. The full technical evidence pack — every write site
      with file and line numbers — is preserved in the project repository's history for this
      release.
    </p>
  </section>
</template>

<script setup lang="ts">
// 8a. Storage verification — dated evidence annex for § 8, added 2026-08-05.
// Static content; no reactive state. Numbered "8a" deliberately: it belongs
// immediately after § 8, and renumbering §§ 9-15 (anchors, TOC, § references
// in the § 14 change-log entries) for a new section would churn the very
// cross-references corrected the same day.
</script>
