<template>
  <div class="flex flex-col items-center justify-center min-h-[50vh] space-y-6">
    <div class="relative" aria-hidden="true">
      <div
        class="w-16 h-16 border-4 border-[var(--border)] border-t-green-500 rounded-full animate-spin"
      />
    </div>

    <!-- A polite live region: the count changes as each file finishes, and a
         screen-reader user used to hear none of it. aria-atomic so the whole
         sentence is read ("Analyzing 4 files, 2 of 4 complete"), not just the
         digit that changed. -->
    <div
      class="text-center space-y-2"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="batch-status"
    >
      <h2
        ref="headingRef"
        tabindex="-1"
        data-testid="progress-heading"
        class="m-0 text-lg font-medium text-[var(--text-heading)] focus:outline-none"
      >
        Analyzing {{ items.length }} files
      </h2>
      <p class="text-sm text-[var(--text-muted)]">{{ doneCount }} of {{ items.length }} complete</p>
    </div>

    <!-- Scrolls inside itself once a batch is long (up to BATCH.MAX_FILES
         rows), so the Cancel button below stays in reach. role="group": a
         focusable element with a label but no role is announced as nothing
         in particular, and its label may not be read at all. -->
    <div
      class="w-full max-w-md space-y-2 max-h-[50vh] overflow-y-auto pr-1"
      tabindex="0"
      role="group"
      aria-label="Files in this batch"
    >
      <div
        v-for="item in items"
        :key="item.id"
        class="flex items-center gap-3 rounded-lg bg-[var(--surface-card)] border border-[var(--border)] px-4 py-2.5"
      >
        <!-- Status icon — decorative; the state is given in words by the
             label at the end of the row (visible for the states that need
             attention, screen-reader-only for the rest). -->
        <div class="flex-shrink-0 w-5 h-5 flex items-center justify-center" aria-hidden="true">
          <div
            v-if="item.status === 'processing'"
            class="w-4 h-4 border-2 border-[var(--border)] border-t-green-500 rounded-full animate-spin"
          />
          <svg
            v-else-if="item.status === 'done'"
            class="w-5 h-5 text-green-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <svg
            v-else-if="item.status === 'error'"
            class="w-5 h-5 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
            />
          </svg>
          <svg
            v-else-if="item.status === 'cancelled'"
            class="w-5 h-5 text-[var(--text-muted)]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
            />
          </svg>
          <div v-else class="w-3 h-3 rounded-full bg-[var(--border)]" />
        </div>

        <!-- Filename -->
        <span
          class="flex-1 text-sm truncate"
          :class="
            item.status === 'queued'
              ? 'text-[var(--text-muted)]'
              : item.status === 'cancelled'
                ? 'text-[var(--text-muted)] line-through'
                : 'text-[var(--text-secondary)]'
          "
        >
          {{ item.filename }}
        </span>

        <!-- Grade badge (when done) -->
        <span
          v-if="item.status === 'done' && item.result?.grade"
          class="flex-shrink-0 inline-flex w-6 h-6 rounded-full text-xs font-bold items-center justify-center"
          :style="{
            backgroundColor: withAlpha(gradeColor(item.result.grade), 12),
            color: gradeColor(item.result.grade),
          }"
          ><span class="sr-only">Done, grade{{ " " }}</span
          >{{ item.result.grade }}</span
        >
        <span v-else-if="item.status === 'done'" class="sr-only">Done</span>

        <!-- State in words. Error and in-progress used to be an icon alone. -->
        <span
          v-if="item.status === 'cancelled'"
          class="flex-shrink-0 text-xs text-[var(--text-muted)]"
          >Cancelled</span
        >
        <span
          v-else-if="item.status === 'error'"
          data-testid="batch-item-failed"
          class="flex-shrink-0 text-xs font-medium text-[var(--status-error)]"
          >Could not be analyzed</span
        >
        <!-- A busy server (429/503) is waited out, not failed — and said
             in words, so a long pause does not read as a stall. -->
        <span
          v-else-if="item.status === 'processing' && item.note"
          data-testid="batch-item-waiting"
          class="flex-shrink-0 max-w-[55%] text-right text-xs text-[var(--text-muted)]"
          >{{ item.note }}</span
        >
        <span
          v-else-if="item.status === 'processing'"
          class="flex-shrink-0 text-xs text-[var(--text-muted)]"
          >Analyzing…</span
        >
        <span v-else-if="item.status === 'queued'" class="sr-only">Waiting</span>
      </div>
    </div>

    <!-- Cancel button -->
    <UButton v-if="hasActive" variant="outline" color="neutral" size="sm" @click="$emit('cancel')">
      Cancel Remaining
    </UButton>
  </div>
</template>

<script setup lang="ts">
import { useTokenColors } from "~/composables/useTokenColors";
import { useFocusOnArrival } from "~/composables/useFocusOnArrival";
interface BatchItem {
  id: string;
  filename: string;
  // Nulled out once the item reaches a terminal state (mirrors index.vue's
  // BatchItem — see that file for why); never actually read here.
  file: File | null;
  status: "queued" | "processing" | "done" | "error" | "cancelled";
  result: any | null;
  error: any | null;
  /** Why this file is paused, when the server asked the page to wait. */
  note?: string | null;
}

const headingRef = useFocusOnArrival();

const props = defineProps<{
  items: BatchItem[];
}>();

defineEmits<{
  cancel: [];
}>();

const doneCount = computed(
  () =>
    props.items.filter(
      (i) => i.status === "done" || i.status === "error" || i.status === "cancelled",
    ).length,
);

const hasActive = computed(() =>
  props.items.some((i) => i.status === "queued" || i.status === "processing"),
);

// Theme-aware: the dark palette fails AA on the light theme. See useTokenColors.
const { gradeColor, withAlpha } = useTokenColors();
</script>
