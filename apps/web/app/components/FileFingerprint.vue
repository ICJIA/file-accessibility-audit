<template>
  <div
    v-if="hash"
    data-testid="file-fingerprint"
    class="px-4 sm:px-5 py-3 border-t border-[var(--border-subtle)] text-sm"
  >
    <p class="m-0 text-xs text-[var(--text-muted)]">{{ FINGERPRINT_LABEL }} (SHA-256)</p>
    <p class="m-0 font-mono text-[var(--text-secondary)] break-all">{{ hash }}</p>
    <p class="mt-1 mb-0 text-xs leading-relaxed text-[var(--text-muted)]">{{ FINGERPRINT_NOTE }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { FINGERPRINT_LABEL, FINGERPRINT_NOTE, fileHash } from "~/utils/fileFingerprint";

const props = defineProps<{ result: unknown }>();
const hash = computed(() => fileHash(props.result));
</script>
