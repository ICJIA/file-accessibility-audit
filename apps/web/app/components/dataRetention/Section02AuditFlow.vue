<template>
  <!-- 2. Audit pipeline -->
  <section id="audit-flow" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      2. Audit pipeline (always available)
    </h2>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      When a user uploads a file — PDF, Word, PowerPoint, or Excel — for auditing, it is held in the
      server's memory while it is checked. A Word, PowerPoint or Excel file is never written to
      disk. A PDF is also written to disk for a few seconds, because the tools that read it need a
      file: those working copies sit in a folder that only the service's own account can open and
      are deleted in the same request (described under the diagram). Earlier versions of this
      paragraph said no copy was written to disk at any point; for a PDF that was not so.
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border-subtle)] px-4 py-3 font-mono text-xs text-[var(--text-muted)] overflow-x-auto"
      tabindex="0"
    >
Client → HTTPS upload (multipart/form-data)
  │
  ▼
[multer.memoryStorage()] — buffer in API process memory
  │
  ▼
[validate file]
  - Content-based type check: PDF ('%PDF-' signature) or a ZIP package
    confirmed as Word / PowerPoint / Excel (OOXML) — never the filename
    or declared MIME type
  - File size limit: 25 MB (configurable; rejected if exceeded)
  │
  ▼
[analyzeDocument(buffer, filename)] — detects format, dispatches:
  ├── PDF → a dedicated, short-lived child Node.js process (buffer
  │     handed over a local, in-memory channel; killed if analysis
  │     runs past its timeout or its memory limit)
  │     • qpdf subprocess: structure tree, language, outlines, tables
  │     • pdfjs (Node.js library): text, metadata, page order
  │
  └── Word / PowerPoint / Excel → a dedicated, short-lived child
        Node.js process (buffer handed over a local, in-memory channel;
        killed if analysis runs past its timeout)
        • JSZip: unzips the OOXML container
        • fast-xml-parser: parses the XML parts
  │
  ▼
[scorer] — WCAG-aligned categories, weighted overall score
  │
  ▼
HTTP response → client (typically &lt; 10 seconds total)
  │
  ▼
Node.js garbage collector reclaims the buffer
(nothing of the file is kept: a PDF's working copies
 were deleted earlier in this same request)</pre>

    <div class="mt-4">
      <DiagramFigure
        name="audit-pipeline"
        title="Audit pipeline — visual flow"
        desc="Flowchart of the audit pipeline. The uploaded file — PDF, Word, PowerPoint, or Excel — is held in memory and validated by its content, not its filename. A PDF is analyzed by qpdf (via a short-lived temp copy, deleted in the same request) and by pdfjs reading the buffer directly; a Word, PowerPoint, or Excel file is unzipped and parsed by JSZip and fast-xml-parser inside a dedicated, short-lived child process with no disk access. Results are scored across WCAG-aligned categories, and the memory buffer is discarded after the response is sent."
      />
    </div>

    <p class="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
      Once the HTTP response has been sent, the in-memory buffer is unreferenced and
      garbage-collected by the Node.js runtime in the next collection cycle. For a PDF, the qpdf
      analyzer (a command-line tool that needs a file path) works from a short-lived, randomly named
      temp copy that is deleted within the same request, even when analysis fails. For a PDF whose
      text is in another alphabet than its declared language, qpdf runs once more: it reads one more
      temp copy and writes an unpacked one beside it, which is searched for the languages the file
      declares. Both are deleted at once, in the same way (tool v1.207.0). When veraPDF (the PDF/UA
      validator) is configured, a PDF audit also writes its own short-lived, randomly named temp
      copy — separate from qpdf's, but following the same pattern and lifecycle — so veraPDF can
      produce the PDF/UA machine-check verdict (PDF/UA-1, or PDF/UA-2 when the document declares
      it), and that copy is likewise deleted within the same request, even when the check fails. All
      of these copies are written to one folder that only the service's own account can open.
      veraPDF is a Java program, and while it reads a PDF it also writes pieces of that PDF to
      scratch files of its own. Since tool v1.192.0 those go into a folder made for that one check,
      inside the same private folder, and the folder is deleted when the check ends, however it
      ends. Before v1.192.0 nothing told the program where to put them, so they went to the server's
      shared temporary directory, where other accounts on the server could read them and where a
      check that was stopped part-way left them until the server was restarted. A review found this
      on 2026-12-04 by putting marker text in test PDFs and searching the server for it; the live
      server held eight small leftover files. The service now deletes any such leftover when it
      starts. If the service is stopped in the middle of an audit — a restart during a deploy, for
      example — or an analysis is stopped because it ran past its time or memory limit, the copy
      that was in use can be left behind; the service deletes any such leftover when it next starts,
      and the cleanup that runs in the background every 5 minutes deletes any temp copy older than
      15 minutes, so a leftover is gone within about 20 minutes. For a Word, PowerPoint, or Excel
      file, analysis runs inside a dedicated child Node.js process — spawned fresh for that request
      and terminated immediately afterward — which unzips and parses the in-memory buffer directly
      with JSZip and fast-xml-parser (see § 5); no temporary file is ever created for these formats.
      Since v1.100.0 the web page usually drives an audit through a progress variant of this same
      pipeline (it shows per-step status while you wait, and since tool v1.189.0, for a PDF, the
      number of the page being read — page numbers only); the one retention difference is that the
      finished report — the same result the synchronous path returns, never the file — waits in
      server process memory until the page collects it, for at most 10 minutes. After the page has
      collected it, it stays one more minute, so the page can ask again if the answer was lost on
      the way, and is then removed (tool v1.203.0; before, it was removed as it was sent). The
      10-minute limit does not depend on anyone visiting (since tool v1.184.0 a timer enforces that
      limit even when the site has no other visitors; before, an uncollected report was dropped the
      next time anyone used the service). The uploaded file's own lifetime is unchanged. In every
      case, the uploaded content is not kept on disk, in a cache, in a log file, or in any other
      location once the request has ended. One limit to that: a copy of the server's whole disk
      taken in the seconds a PDF's working copy exists would include it (§ 7). The only thing a
      browser-upload audit produces is metadata in the
      <code class="text-xs font-mono">audit_log</code> table — described in § 8 — data about the
      file, never the file, and nothing about the caller (event type, filename, score, grade,
      timestamp, and SHA-256 hash of the file's bytes; the schema has no email, IP-address, or
      browser column — tool v1.68.0). Since tool v1.46.0 a <em>refused</em> upload also writes one
      row: the file name it was offered under (sanitized) and a timestamp, with no content hash,
      score, or grade — the file is never accepted, so there is nothing to hash or score.
    </p>
    <p class="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
      <strong>Documents and web pages checked by address.</strong> The site itself takes uploads
      only. ICJIA's own inventory tools can also ask the service to check a document, or a web page,
      at an address on the service's approved list of sites. A document fetched that way is
      downloaded into server memory and from there handled exactly as an upload is — the same child
      process, the same short-lived temp copies, nothing else on disk. A web page is opened in a
      headless browser on this server. While it runs, the browser keeps a temporary profile folder —
      its own cache of the page being checked — in the same owner-only folder as the temp copies;
      the folder is deleted when the check ends, and swept like the temp copies if the check is cut
      short (tool v1.184.0; before that the folder was made in the server's shared temporary
      directory, where a browser stopped mid-check could leave it behind). What these requests store
      is listed in § 8 and § 8a: the same metadata row, with the address as its name — kept without
      any sign-in details or fragment the address carried — and a saved report.
    </p>
    <p class="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
      <strong>Encrypted PDFs are rejected.</strong> A password-protected PDF cannot be analyzed
      without the password; the tool returns a clear error before any analysis is attempted, and the
      file is discarded immediately. The same applies to formats the tool recognizes but cannot
      audit: legacy binary Office files (.doc, .xls, .ppt, .rtf) and CSV/TSV exports are refused
      with a specific explanation — detected from the file's content, so a renamed file gets the
      right message — and the file is never accepted.
    </p>
  </section>
</template>

<script setup lang="ts">
// Static content extracted verbatim from pages/data-retention.vue
// (Phase F, task F2: section split) -- 2. Audit pipeline. No reactive state;
// the page's own script setup (TOOL_VERSION etc.) is untouched and
// still lives in the page component per the version test's source scan.
</script>
