<template>
  <!-- 11. Right to inspect -->
  <section id="inspect" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      11. Right to inspect &amp; verify
    </h2>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      Authorized agency staff — including managers, records-retention officers, and accessibility
      auditors — can inspect the service's records by querying the SQLite database directly. These
      queries read the records of earlier PDF repairs (§ 3), while they are still kept:
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border-subtle)] px-4 py-3 font-mono text-xs text-[var(--text-secondary)] overflow-x-auto"
      tabindex="0"
    >
<span class="text-[var(--text-muted)]">-- All repairs in a date range (jobs carry no user identity)</span>
<span class="text-sky-300">SELECT</span> id, input_filename, status, input_score, output_score,
       datetime(created_at/1000,   'unixepoch', 'localtime') <span class="text-sky-300">AS</span> started,
       datetime(completed_at/1000, 'unixepoch', 'localtime') <span class="text-sky-300">AS</span> finished
<span class="text-sky-300">FROM</span> remediation_jobs
<span class="text-sky-300">WHERE</span> created_at <span class="text-sky-300">BETWEEN</span> ? <span class="text-sky-300">AND</span> ?
<span class="text-sky-300">ORDER BY</span> created_at <span class="text-sky-300">DESC</span>;

<span class="text-[var(--text-muted)]">-- Full lifecycle of a specific job</span>
<span class="text-sky-300">SELECT</span> event, datetime(occurred_at/1000, 'unixepoch', 'localtime') <span class="text-sky-300">AS</span> at, details
<span class="text-sky-300">FROM</span> remediation_events
<span class="text-sky-300">WHERE</span> job_id = ?
<span class="text-sky-300">ORDER BY</span> occurred_at;

<span class="text-[var(--text-muted)]">-- Sentinel: any deletion that wasn't verified absent</span>
<span class="text-sky-300">SELECT</span> job_id, occurred_at
<span class="text-sky-300">FROM</span> remediation_events
<span class="text-sky-300">WHERE</span> event = <span class="text-purple-300">'output_deleted'</span>
  <span class="text-sky-300">AND NOT EXISTS</span> (
    <span class="text-sky-300">SELECT</span> 1 <span class="text-sky-300">FROM</span> remediation_events e2
    <span class="text-sky-300">WHERE</span> e2.job_id = remediation_events.job_id
      <span class="text-sky-300">AND</span> e2.event = <span class="text-purple-300">'verified_absent'</span>
      <span class="text-sky-300">AND</span> e2.occurred_at &gt;= remediation_events.occurred_at
  );
<span class="text-emerald-300">-- This query should return ZERO ROWS.</span></pre>
    <p class="text-sm text-[var(--text-secondary)] mt-4 leading-relaxed">
      Whether a particular file was ever checked can be answered the same way, from its fingerprint:
      <code class="text-xs font-mono">audit_log.content_hash</code> holds the SHA-256 of every file
      checked since v1.18.0, for as long as the row is kept (§ 7).
    </p>
  </section>
</template>

<script setup lang="ts">
// Static content: 11. Right to inspect & verify. No reactive state.
</script>
