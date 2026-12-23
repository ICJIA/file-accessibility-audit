<!-- /match-report — does this report belong to this file? (2026-12-23)
     For the person who RECEIVES a file and its report. Both are read in the
     browser and nothing is sent (utils/matchReport.ts). -->
<template>
  <div class="mx-auto max-w-3xl">
    <p class="pk-label text-[var(--text-secondary)]">Tools</p>
    <h1 class="pk-page-title mt-2">Match a report to its file</h1>
    <p class="mt-5 text-base leading-relaxed text-[var(--text-secondary)]">
      Someone sent you a document and its accessibility report. Choose both to see whether the
      report was made for that exact file. Both are read in your browser: nothing is uploaded or
      saved.
    </p>

    <div class="mt-8 grid gap-6 sm:grid-cols-2">
      <div v-for="box in boxes" :key="box.key">
        <label :for="box.id" class="block text-base font-bold text-[var(--text-heading)]">
          {{ box.label }}
        </label>
        <p :id="`${box.id}-hint`" class="mt-1 text-sm text-[var(--text-secondary)]">
          {{ box.hint }}
        </p>
        <input
          :id="box.id"
          type="file"
          :accept="box.accept"
          :data-testid="box.id"
          :aria-describedby="`${box.id}-hint ${box.id}-state`"
          :aria-invalid="box.error ? 'true' : undefined"
          class="mt-2 block w-full rounded-lg border border-[var(--border-input)] p-3 text-sm text-[var(--text-secondary)] file:mr-3 file:rounded-lg file:border file:border-[var(--border-input)] file:bg-[var(--surface-body)] file:px-3 file:py-1.5 file:text-sm file:text-[var(--text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
          @change="box.choose"
        />
        <div :id="`${box.id}-state`" class="mt-2 text-sm">
          <p v-if="box.error" class="text-[var(--status-error)]" :data-testid="`${box.id}-error`">
            {{ box.error }}
          </p>
          <p v-else-if="box.hash" class="text-[var(--text-secondary)]">
            Fingerprint: <span class="font-mono">{{ short(box.hash) }}</span>
          </p>
        </div>
      </div>
    </div>

    <!-- In the page from the start, so a screen reader announces what arrives. -->
    <div role="status" aria-live="polite" class="mt-8" data-testid="match-status">
      <p v-if="busy" class="text-base text-[var(--text-secondary)]">Reading…</p>
      <p v-else-if="spokenError" class="sr-only">{{ spokenError }}</p>
      <div
        v-else-if="verdict"
        class="border-l-4 bg-[var(--surface-card)] p-5"
        :class="
          verdict === 'same' ? 'border-[var(--accent-green)]' : 'border-[var(--status-error)]'
        "
        data-testid="match-verdict"
      >
        <template v-if="verdict === 'same'">
          <p class="text-xl font-extrabold text-[var(--text-heading)]">Same file</p>
          <p class="mt-2 text-base text-[var(--text-secondary)]">
            This report was made for “{{ doc.name }}”, exactly as it is now.
          </p>
        </template>
        <template v-else>
          <p class="text-xl font-extrabold text-[var(--text-heading)]">Different file</p>
          <p class="mt-2 text-base text-[var(--text-secondary)]">
            This report was not made for “{{ doc.name }}” as it is now. Either the file was changed
            or saved again after it was checked, or the report is about another file. Ask for a new
            report, or check the file yourself.
          </p>
        </template>
      </div>
    </div>

    <h2 class="mt-10 text-2xl font-extrabold">What this does not tell you</h2>
    <p class="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
      It shows which file was checked. It does not show whether the report was edited afterwards. To
      be sure of the grade,
      <NuxtLink to="/" class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
        >check the file here</NuxtLink
      >
      and go by the report you get.
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive } from "vue";
import { pageTitle } from "~/utils/pageTitle";
import { shortFingerprint } from "~/utils/fileFingerprint";
import {
  MATCH_MAX_REPORT_BYTES,
  fingerprintInReport,
  fingerprintsMatch,
  hashFile,
  looksLikeReport,
} from "~/utils/matchReport";

const MAX_DOCUMENT_BYTES = 200_000_000;

interface Chosen {
  name: string;
  hash: string | null;
  error: string;
  busy: boolean;
  /** Bumped by every choice: a slow read of an earlier one is dropped. */
  turn: number;
}
const empty = (): Chosen => ({ name: "", hash: null, error: "", busy: false, turn: 0 });
const doc = reactive(empty());
const report = reactive(empty());

const short = (hash: string) =>
  shortFingerprint({ contentHash: hash.padEnd(64, "0") }) ?? hash.slice(0, 16);

const busy = computed(() => doc.busy || report.busy);
const spokenError = computed(() => [doc.error, report.error].filter(Boolean).join(" "));
const verdict = computed(() =>
  doc.hash && report.hash
    ? fingerprintsMatch(doc.hash, report.hash)
      ? "same"
      : "different"
    : null,
);

async function choose(
  e: Event,
  slot: Chosen,
  read: (file: File) => Promise<{ hash: string } | { error: string }>,
) {
  const file = (e.target as HTMLInputElement).files?.[0];
  const turn = ++slot.turn;
  slot.hash = null;
  slot.error = "";
  slot.busy = false;
  slot.name = file?.name ?? "";
  if (!file) return;
  slot.busy = true;
  let outcome: { hash: string } | { error: string };
  try {
    outcome = await read(file);
  } catch {
    outcome = { error: "That file could not be read. Choose it again." };
  }
  if (turn !== slot.turn) return;
  slot.busy = false;
  if ("hash" in outcome) slot.hash = outcome.hash;
  else slot.error = outcome.error;
}

const readDocument = async (file: File) => {
  if (looksLikeReport(file.name)) {
    return { error: "That looks like a report. Choose the document itself here." };
  }
  if (file.size > MAX_DOCUMENT_BYTES) return { error: "That file is too large to read here." };
  return { hash: await hashFile(file) };
};

const readReport = async (file: File) => {
  if (/\.(docx|pptx|xlsx)$/i.test(file.name)) {
    return { error: "That looks like the document. Choose its downloaded report here." };
  }
  if (file.size > MATCH_MAX_REPORT_BYTES) {
    return { error: "That file is too large to be a report from this tool." };
  }
  const found = fingerprintInReport(await file.text());
  return found.ok ? { hash: found.hash } : { error: found.message };
};

const boxes = computed(() => [
  {
    key: "document",
    id: "match-document",
    label: "1. The document",
    hint: "PDF, Word, PowerPoint or Excel",
    accept: ".pdf,.docx,.pptx,.xlsx",
    hash: doc.hash,
    error: doc.error,
    choose: (e: Event) => choose(e, doc, readDocument),
  },
  {
    key: "report",
    id: "match-report",
    label: "2. Its report",
    hint: "The Text, HTML, Markdown or JSON download",
    accept: ".txt,.html,.htm,.md,.json,.pdf",
    hash: report.hash,
    error: report.error,
    choose: (e: Event) => choose(e, report, readReport),
  },
]);

const siteUrl = useRuntimeConfig().public.siteUrl;
useHead({
  title: pageTitle("Match a report to its file"),
  meta: [
    {
      name: "description",
      content:
        "Check whether a downloaded accessibility report was made for the exact file you were sent. Both are read in your browser.",
    },
  ],
  link: [{ rel: "canonical", href: `${siteUrl}/match-report` }],
});
</script>
