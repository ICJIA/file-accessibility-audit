<template>
  <section
    aria-label="Download your report"
    data-testid="download-top"
    data-export-exclude
    class="@container print-hide border-l-4 border-[var(--brand)] bg-[var(--surface-card)] p-4 sm:p-6"
  >
    <div :class="$slots.link ? 'grid gap-6 @3xl:grid-cols-[3fr_2fr] @3xl:gap-10' : ''">
      <div>
        <!-- Beside the grade (owner request, 2026-12-23): agencies ask for the report
       together with the file, so people must be able to see the grade and take
       the report without looking for it. Every format is still in the Download
       Report section below, which "Other formats" goes to.
       data-export-exclude: controls have no place in a downloaded report. -->
        <p class="text-lg font-bold text-[var(--text-heading)]">Download your report</p>
        <p class="mt-1 mb-3 text-sm text-[var(--text-secondary)] leading-relaxed">
          Keep it with your file: you may be asked for both when you submit the file to be published
          on the web. <strong>HTML is the preferred format</strong>; any format works. The report is
          for this exact file: if you change the file, check it again and download a new report.
        </p>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
          <ReportDownloadBar :result="result" variant="suggested" />
          <a
            href="#export-section"
            class="text-sm font-semibold underline text-[var(--link)] hover:text-[var(--link-hover)]"
            >Other formats</a
          >
        </div>
      </div>
      <!-- The host's one-press link (ReportCopyLink), on pages that can make one. -->
      <div
        v-if="$slots.link"
        class="pt-6 border-t border-[var(--border)] @3xl:pt-0 @3xl:pl-10 @3xl:border-t-0 @3xl:border-l"
      >
        <p class="mb-3 text-lg font-bold text-[var(--text-heading)]">Share your report</p>
        <slot name="link" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import ReportDownloadBar from "~/components/ReportDownloadBar.vue";
import type { ReportResult } from "~/composables/useReportExport";

defineProps<{ result: ReportResult }>();
</script>
