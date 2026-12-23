<template>
  <!-- 9. Security safeguards -->
  <section id="safeguards" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      9. Security &amp; technical safeguards
    </h2>
    <ul class="space-y-2 text-sm text-[var(--text-secondary)] list-disc list-inside ml-2">
      <li>
        <strong>HTTPS / TLS 1.2+</strong> on all transport between client and server. The production
        deployment uses certificates issued by Let's Encrypt and renewed automatically.
      </li>
      <li>
        <strong>No cookies, no sessions</strong> — the tool has no accounts or sign-in (v1.68.0),
        and the API sets no cookie of any kind. The only credentials in the system are the per-job
        download token (returned once at job creation, stored only as a SHA-256 hash) and the
        optional fleet service token.
      </li>
      <li>
        <strong>Cookie-free, self-hosted page-view analytics</strong> — the site counts visits with
        <a
          href="https://plausible.io/privacy-focused-web-analytics"
          target="_blank"
          rel="noopener noreferrer"
          class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
          >Plausible, a privacy-first, open-source analytics tool</a
        >, running on ICJIA's own server (<code class="text-xs font-mono"
          >plausible.icjia.cloud</code
        >, a DigitalOcean droplet ICJIA manages itself) rather than at any commercial analytics
        provider. It sets no cookie and stores no IP address or browser user-agent; the visitor's
        browser reports the page address directly to that server — generalized since 2026-08-15 so
        that shared-report and web-page-audit report pages count only as their base routes (<code
          class="text-xs font-mono"
          >/report</code
        >, <code class="text-xs font-mono">/page-report</code>) and query strings are never sent —
        and nothing about an uploaded document is ever included. Besides page views it counts one
        thing: that someone started the guided tour of a report (tool v1.196.1+), with none of the
        steps they took in it. The browser's Content-Security-Policy allows that single external
        origin and no other (§ 7, § 8).
      </li>
      <li>
        <strong>Email that can go to one place only</strong>: issue reports and feature requests are
        sent by the server to addresses fixed in its settings, never to one a visitor supplies. A
        page on another website cannot send one from a visitor's browser. The number is limited: 10
        attempts an hour and 3 sent a day from one address, and 8 an hour and 20 a day from everyone
        together. The shared limits survive a restart; the per-address ones are held in memory only.
        The programs that open documents never receive the mail key.
      </li>
      <li>
        <strong>Content-based file-type validation</strong> on uploads: the file's actual bytes —
        never its filename or declared MIME type — must match a supported format. A PDF must begin
        with the five bytes <code class="text-xs font-mono">%PDF-</code>; a Word, PowerPoint, or
        Excel upload must be a well-formed ZIP (OOXML) package whose internal parts confirm which of
        the three it is. Anything else is rejected immediately.
      </li>
      <li><strong>File size cap</strong>: 25 MB (configurable).</li>
      <li>
        <strong>Unguessable identifiers</strong>: an audit in progress is read with a random token
        given once to the page that started it, and a saved report has a random 128-bit address.
      </li>
      <li>
        <strong>Time and memory limits</strong> on every program that opens a document. One that
        exceeds a limit is stopped, together with anything it started. At most 2 documents are
        analyzed at once.
      </li>
      <li>
        <strong>Rate limiting</strong> on upload endpoints to prevent abuse. Every request is
        counted before any of its content is held in memory (tool v1.184.0).
      </li>
      <li>
        <strong>Limits while an upload is arriving</strong> (tool v1.184.0): one network address may
        have at most 4 uploads arriving at once; an upload that sends nothing for 20 seconds, or
        arrives too slowly ever to finish, is cancelled; and at most 150 MB of upload may be
        arriving at one time across all visitors, of which one address may hold 60 MB. The address
        is used in server memory only, as for the other limits, and written nowhere.
      </li>
      <li>
        <strong>Operating-system limits on the PDF tool</strong> (tool v1.184.0): qpdf runs under a
        memory limit enforced by the server's operating system. A report cannot quote more than
        4,000 characters of a document in any one place or exceed 4 MB in all.
      </li>
      <li>
        <strong>Encrypted PDFs are rejected</strong> with a clear error before any analysis is
        attempted.
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// Static content extracted verbatim from pages/data-retention.vue
// (Phase F, task F2: section split) -- 9. Security & technical safeguards. No reactive state;
// the page's own script setup (TOOL_VERSION etc.) is untouched and
// still lives in the page component per the version test's source scan.
</script>
