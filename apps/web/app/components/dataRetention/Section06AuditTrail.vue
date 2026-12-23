<template>
  <!-- 6. Audit trail -->
  <section id="audit-trail" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      6. Records of earlier repairs
    </h2>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      Until the PDF repair was removed (§ 3), every repair job wrote a series of timestamped events
      to the server's SQLite database file (<code class="text-xs font-mono"
        >apps/api/data/audit.db</code
      >, table <code class="text-xs font-mono">remediation_events</code>). The same database also
      holds the lighter-weight audit log (<code class="text-xs font-mono">audit_log</code> table)
      for plain audit requests — its schema is shown in § 8a. The two repair tables are below.
      Nothing writes to them any more; their rows are only read by an inspector and deleted at the
      limits in § 7. An event row names its job by <code class="text-xs font-mono">job_id</code> but
      is not tied to the job row by a database constraint: events are kept for the full retention
      period, long after the job row itself is removed (see § 7).
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border-subtle)] px-4 py-3 font-mono text-xs text-[var(--text-muted)] overflow-x-auto"
      tabindex="0"
    >
<span class="text-sky-300">CREATE TABLE</span> remediation_events (
  id          <span class="text-purple-300">INTEGER</span> <span class="text-sky-300">PRIMARY KEY AUTOINCREMENT</span>,
  job_id      <span class="text-purple-300">TEXT</span> <span class="text-sky-300">NOT NULL</span>,
  event       <span class="text-purple-300">TEXT</span> <span class="text-sky-300">NOT NULL</span>,
  occurred_at <span class="text-purple-300">INTEGER</span> <span class="text-sky-300">NOT NULL</span>,   <span class="text-[var(--text-muted)]">-- milliseconds since Unix epoch</span>
  details     <span class="text-purple-300">TEXT</span>                <span class="text-[var(--text-muted)]">-- JSON, content-free metadata only</span>
);                                   <span class="text-[var(--text-muted)]">-- no FOREIGN KEY: events are kept after their job row is purged</span>
<span class="text-sky-300">CREATE INDEX</span> idx_remediation_events_job   <span class="text-sky-300">ON</span> remediation_events(job_id, occurred_at);
<span class="text-sky-300">CREATE INDEX</span> idx_remediation_events_event <span class="text-sky-300">ON</span> remediation_events(event);

<span class="text-sky-300">CREATE TABLE</span> remediation_jobs (
  id                   <span class="text-purple-300">TEXT</span> <span class="text-sky-300">PRIMARY KEY</span>,   <span class="text-[var(--text-muted)]">-- UUIDv4</span>
  input_filename       <span class="text-purple-300">TEXT</span> <span class="text-sky-300">NOT NULL</span>,      <span class="text-[var(--text-muted)]">-- sanitized</span>
  original_filename    <span class="text-purple-300">TEXT</span>,               <span class="text-[var(--text-muted)]">-- as offered, length-clamped only</span>
  content_hash         <span class="text-purple-300">TEXT</span>,               <span class="text-[var(--text-muted)]">-- SHA-256 of input bytes</span>
  page_count           <span class="text-purple-300">INTEGER</span>,
  status               <span class="text-purple-300">TEXT</span> <span class="text-sky-300">NOT NULL</span>
    <span class="text-sky-300">CHECK</span> (status <span class="text-sky-300">IN</span> ('pending','running','complete','failed','expired')),
  step                 <span class="text-purple-300">TEXT</span>,
  progress_pct         <span class="text-purple-300">INTEGER</span> <span class="text-sky-300">DEFAULT</span> 0,
  input_score          <span class="text-purple-300">REAL</span>,               <span class="text-[var(--text-muted)]">-- pre-flight audit score</span>
  output_score         <span class="text-purple-300">REAL</span>,               <span class="text-[var(--text-muted)]">-- post-remediation audit score</span>
  output_valid         <span class="text-purple-300">INTEGER</span>,            <span class="text-[var(--text-muted)]">-- 1 = qpdf --check passed</span>
  output_path          <span class="text-purple-300">TEXT</span>,               <span class="text-[var(--text-muted)]">-- absolute path, only while complete</span>
  download_token_hash  <span class="text-purple-300">TEXT</span>,               <span class="text-[var(--text-muted)]">-- SHA-256 of raw token</span>
  failure_reason       <span class="text-purple-300">TEXT</span>,
  input_audit_json     <span class="text-purple-300">TEXT</span>,               <span class="text-[var(--text-muted)]">-- full pre-flight report</span>
  output_audit_json    <span class="text-purple-300">TEXT</span>,               <span class="text-[var(--text-muted)]">-- full post-remediation report</span>
  verapdf_available    <span class="text-purple-300">INTEGER</span>,
  verapdf_passed       <span class="text-purple-300">INTEGER</span>,
  verapdf_summary_json <span class="text-purple-300">TEXT</span>,
  created_at           <span class="text-purple-300">INTEGER</span> <span class="text-sky-300">NOT NULL</span>,
  completed_at         <span class="text-purple-300">INTEGER</span>,
  expires_at           <span class="text-purple-300">INTEGER</span> <span class="text-sky-300">NOT NULL</span>,
  started_at           <span class="text-purple-300">INTEGER</span>,            <span class="text-[var(--text-muted)]">-- when the job left the waiting line (v1.168.0)</span>
  worker_pid           <span class="text-purple-300">INTEGER</span>             <span class="text-[var(--text-muted)]">-- server process number of the worker, so it can be stopped (v1.168.0)</span>
);</pre>
    <p class="text-sm text-[var(--text-secondary)] mt-4 mb-3 leading-relaxed">
      <strong>The closed set of event types</strong> recorded per job was:
    </p>
    <!-- One column on a narrow screen: in two, "intermediate_deleted" needs
         169px in a 113px cell and the page scrolled sideways at 320px and at
         400% zoom (WCAG 1.4.10). A name that still cannot fit may break. -->
    <div
      data-testid="event-types"
      class="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1 text-xs text-[var(--text-muted)] font-mono mb-3 [&>span]:min-w-0 [&>span]:[overflow-wrap:anywhere]"
    >
      <span>received</span>
      <span>processing_started</span>
      <span>normalize_complete</span>
      <span>input_deleted</span>
      <span>tagging_complete</span>
      <span>intermediate_deleted</span>
      <span>validation_passed</span>
      <span>validation_failed</span>
      <span>verapdf_passed</span>
      <span>verapdf_failed</span>
      <span>verapdf_error</span>
      <span>verapdf_unavailable</span>
      <span>metadata_applied</span>
      <span>output_ready</span>
      <span>downloaded</span>
      <span>output_deleted</span>
      <span class="text-emerald-400">verified_absent</span>
      <span>verify_failed</span>
      <span>expired</span>
      <span>error</span>
    </div>

    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      <strong
        >The <code class="text-xs font-mono">verified_absent</code> event is the one that proves a
        deletion.</strong
      >
      It was recorded only after the server had called
      <code class="text-xs font-mono">fs.unlink()</code> followed by
      <code class="text-xs font-mono">fs.stat()</code> on the deleted path, and received an
      <code class="text-xs font-mono">ENOENT</code>
      (no-such-entity) response — definitively confirming the file no longer exists on the
      filesystem. If
      <code class="text-xs font-mono">fs.stat()</code> returned any other result (file still
      present, permission error, etc.), a <code class="text-xs font-mono">verify_failed</code> event
      was recorded instead.
    </p>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      File paths in event payloads are stored as
      <strong>SHA-256 hashes</strong>, not raw strings, so the records cannot reveal the server's
      folders. An <code class="text-xs font-mono">error</code> event also carries a short
      description of what failed, in the failing tool's own words. Since tool v1.184.0 that
      description is cut at 300 characters and any server path in it is reduced to the file's own
      name (<code class="text-xs font-mono">input.pdf</code>). Before that, a failed command's
      message was stored as written, and it named the server's working folder for the job — never
      the name of anyone's file, which is not used on disk. Events recorded earlier keep the text
      they were written with. (<code class="text-xs font-mono">metadata_applied</code>, added in
      tool v1.174.0, was missing from the list above until 2026-11-30.)
    </p>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      A sample event payload (the
      <code class="text-xs font-mono">details</code> JSON for a
      <code class="text-xs font-mono">verified_absent</code> event):
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border-subtle)] px-4 py-3 font-mono text-xs text-[var(--text-muted)] overflow-x-auto"
      tabindex="0"
    >
{
  "path_hash": "a3f5e7d2c4b6a8e9f1c3d5b7a9e1c3d5b7a9e1c3d5b7a9e1c3d5b7a9e1c3d5b7"
}</pre>
    <p class="text-sm text-[var(--text-secondary)] mt-4 leading-relaxed">
      Rows are deleted only by the periodic cleanup sweep, once they are older than the retention
      period (see § 7). A job that finished without a
      <code class="text-xs font-mono">verified_absent</code>
      event is visible to any auditor running the query in § 11.
    </p>
  </section>
</template>

<script setup lang="ts">
// Static content: 6. Records of earlier repairs. No reactive state.
</script>
