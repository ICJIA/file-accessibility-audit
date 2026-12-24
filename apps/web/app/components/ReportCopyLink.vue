<template>
  <!-- One press near the top of the report: save it, and copy its link (owner,
       2026-12-17 — the Share block at the foot of the page was being missed).
       Still a press: a link exists only because the report is stored on the
       server, and nothing is stored until somebody asks. The sentence beside
       the button says so BEFORE the press. -->
  <div
    class="print-hide w-full flex flex-wrap items-center gap-x-3 gap-y-2"
    data-testid="copy-link-top"
    data-export-exclude
  >
    <button
      type="button"
      class="pk-btn"
      :aria-disabled="sharing"
      aria-describedby="copy-link-note"
      @click="!sharing && $emit('copy')"
    >
      {{ sharing ? "Saving…" : "Copy link to this report" }}
    </button>
    <p id="copy-link-note" class="min-w-0 max-w-md text-sm text-[var(--text-secondary)]">
      Saves this report. Anyone with the link can read it for {{ expiryDays }} days.
    </p>
    <!-- Always in the page, so that what is put in it is announced. -->
    <p role="status" data-testid="copy-link-status" class="w-full text-sm font-semibold">
      <span v-if="error" class="text-[var(--status-error)]">{{ error }}</span>
      <template v-else-if="url">
        <span :class="copied ? 'text-[var(--status-success)]' : 'text-[var(--text-heading)]'">{{
          copied
            ? "Link copied. Paste it where you need it."
            : "Link ready. Press again to copy it."
        }}</span>
      </template>
    </p>
    <!-- The link itself, as in the Share block at the foot of the page. -->
    <input
      v-if="url"
      type="text"
      readonly
      aria-label="Link to this report"
      data-testid="copy-link-url"
      :value="url"
      class="w-full min-w-0 bg-[var(--surface-body)] border border-[var(--border-input)] px-3 py-2 text-sm text-[var(--text-secondary)] font-mono"
      @focus="($event.target as HTMLInputElement).select()"
    />
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** The link, once this report has one. */
  url: string | null;
  sharing: boolean;
  /** The link has reached the clipboard. */
  copied: boolean;
  /** Shown here only when the press was on this button. */
  error: string | null;
  expiryDays: number;
}>();
defineEmits<{ copy: [] }>();
</script>
