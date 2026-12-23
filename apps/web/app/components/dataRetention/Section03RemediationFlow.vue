<template>
  <!-- 3. PDF repair, removed -->
  <section id="remediation-flow" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      3. PDF repair (removed on 2026-12-23)
    </h2>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      From tool v1.18.0 this service could also repair a PDF: a visitor could send a file, and the
      server returned a copy with accessibility tags added. It was switched off in tool v1.203.0 and
      its code was removed in v1.208.0. The tool now only checks documents. No page offers a repair,
      and the server has no address that accepts a file for one.
    </p>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      <strong>No file from a repair is kept.</strong> A repaired PDF was deleted when its download
      finished or at its 30-minute limit, whichever came first, and the working copies were deleted
      during the job. The cleanup sweep still deletes any folder of an old repair job it finds on
      the server (§ 7).
    </p>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      <strong>Two kinds of record remain</strong>, and they are deleted at the limits published
      while the feature ran:
    </p>
    <ul class="text-sm text-[var(--text-secondary)] space-y-2 list-disc list-inside ml-2">
      <li>
        A row for each repair job, with the file's name, its fingerprint and the reports made before
        and after the repair: 30 days after the job ended.
      </li>
      <li>
        The dated list of steps of each job, which shows when each file was deleted: 7 years. The
        file's name is taken out of that list when the job's own row is deleted. § 6 describes these
        records and § 11 shows how to read them.
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// Static content: 3. PDF repair, removed. No reactive state; the page's own script setup
// (TOOL_VERSION etc.) lives in pages/data-retention.vue.
</script>
