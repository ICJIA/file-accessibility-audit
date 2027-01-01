<template>
  <!-- A column: the box takes the height the messages above it leave. With
       height 100% it was pushed out over the announcement below by exactly
       the height of an error message or file list (owner, 2026-12-24). -->
  <div ref="rootRef" class="flex flex-col">
    <!-- Validation error (shown even without staged files) -->
    <!-- role="alert": the message appears in response to a drop or a file
         choice, with no page change — without it a screen-reader user is
         told nothing about why the file was not accepted. -->
    <div
      v-if="validationError && stagedFiles.length === 0"
      role="alert"
      class="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3"
    >
      <p class="text-xs text-[var(--status-error)]">{{ validationError }}</p>
    </div>

    <!-- Files left out of a mixed selection, and why. They used to vanish:
         drop a PDF, a .doc and a .zip and only the PDF appeared, with no
         word about the other two. A POLITE live region — it is information
         about a selection that otherwise worked, not an error to interrupt
         with — and always in the DOM so the announcement is reliable. -->
    <div role="status" aria-live="polite" data-testid="skipped-files">
      <div
        v-if="skippedFiles.length"
        class="mb-4 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] px-4 py-3 text-left"
      >
        <p class="text-xs font-medium text-[var(--text-heading)]">
          {{ skippedFiles.length === 1 ? "1 file was" : `${skippedFiles.length} files were` }}
          left out:
        </p>
        <ul class="mt-1 space-y-0.5 text-xs text-[var(--text-secondary)]">
          <li v-for="s in skippedFiles" :key="s.name" class="break-words">
            <span class="font-medium">{{ s.name }}</span> — {{ s.reason }}
          </li>
        </ul>
      </div>
    </div>

    <!-- Staged file list (shown when multiple files selected but not yet submitted) -->
    <div v-if="stagedFiles.length > 0" class="mb-4">
      <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4">
        <div class="flex items-center justify-between mb-3">
          <p class="text-sm font-medium text-[var(--text-heading)]">
            {{ stagedFiles.length }} {{ stagedFiles.length === 1 ? "file" : "files" }} selected
          </p>
          <button
            type="button"
            class="text-xs text-[var(--text-muted)] hover:text-[var(--status-error)] transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
            @click="clearStaged"
          >
            Clear all
          </button>
        </div>
        <!-- Scrolls inside the card once the list is long: a full batch is
             BATCH.MAX_FILES rows, and the Analyze button must stay in reach.
             tabindex + label so a keyboard user can scroll it (WCAG 2.1.1). -->
        <ul
          class="space-y-2 max-h-72 overflow-y-auto pr-1"
          tabindex="0"
          aria-label="Files selected"
          data-testid="staged-files"
        >
          <li
            v-for="(f, i) in stagedFiles"
            :key="i"
            class="flex items-center justify-between rounded-lg bg-[var(--surface-deep)] px-3 py-2 text-sm"
          >
            <span class="text-[var(--text-secondary)] truncate mr-3">{{ f.name }}</span>
            <div class="flex items-center gap-2 flex-shrink-0">
              <span class="text-xs text-[var(--text-muted)]">{{ formatSize(f.size) }}</span>
              <!-- Named for the file it removes: a list of buttons that all
                   say "Remove file" tells a screen-reader user nothing about
                   which row each one belongs to. `title` alone is not a
                   dependable accessible name. -->
              <button
                type="button"
                class="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--status-error)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
                :aria-label="`Remove ${f.name}`"
                :title="`Remove ${f.name}`"
                data-testid="remove-staged"
                @click="removeStaged(i)"
              >
                <svg
                  class="w-4 h-4"
                  aria-hidden="true"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </li>
        </ul>
        <div v-if="validationError" role="alert" class="mt-3 text-xs text-[var(--status-error)]">
          {{ validationError }}
        </div>
        <div class="mt-3 flex gap-2 justify-center">
          <button
            type="button"
            class="px-4 py-2 rounded-lg bg-[var(--brand)] hover:bg-cobalt-600 text-white text-sm font-medium transition-colors"
            @click="submitStaged"
          >
            Analyze {{ stagedFiles.length }} {{ stagedFiles.length === 1 ? "File" : "Files" }}
          </button>
          <button
            type="button"
            class="px-4 py-2 rounded-lg border border-[var(--border-input)] text-[var(--text-secondary)] text-sm hover:bg-[var(--surface-hover)] transition-colors"
            @click="openPicker"
          >
            Add More
          </button>
        </div>
      </div>
    </div>

    <!-- The upload box is a real <button> (accessibility check, 2026-09-16).
         It was a <div> with a click handler: a mouse could open the file
         picker, but Tab skipped the box, no key opened the picker, and a
         screen reader met three paragraphs with no role and no name — WCAG
         2.1.1 and 4.1.2, Level A, on the control every visit starts with.
         A native button is a Tab stop, opens the picker on Enter and on
         Space, and takes its spoken name from the words it shows. A button
         may hold only phrasing content, so the old <div>s and <p>s are
         <span>s carrying the same display; nothing on screen moves. The
         file input below stays display:none, so this is the ONE tab stop.
         The focus ring is the app's own (--link, 2px, offset 2px), measured
         against the page surface in both themes by accessibility.test.ts. -->
    <button
      type="button"
      data-testid="dropzone"
      class="flex flex-col justify-end w-full grow shrink-0 min-h-[22rem] border-4 border-dashed transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
      :class="
        dragging
          ? 'border-green-400 bg-green-400/5 scale-[1.01]'
          : 'border-[var(--text-heading)] hover:bg-[var(--surface-hover)] bg-transparent'
      "
      @dragover.prevent
      @dragenter.prevent="onDragEnter"
      @dragleave.prevent="onDragLeave"
      @drop.prevent="handleDrop"
      @click="openPicker"
    >
      <span class="block text-left space-y-6 p-6 sm:p-8">
        <span
          class="w-16 h-16 bg-[var(--brand)] text-[var(--brand-ink)] flex items-center justify-center"
          aria-hidden="true"
        >
          <svg
            class="w-9 h-9"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="1.5"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12l-3-3m0 0l-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
            />
          </svg>
        </span>

        <span class="block">
          <span
            class="block pk-display text-3xl sm:text-4xl"
            :class="dragging ? 'text-green-400' : 'text-[var(--text-heading)]'"
          >
            {{ dragging ? dropLabelActive : dropLabelIdle }}
          </span>
          <!-- The hidden words complete the spoken name — "…or click to browse
               for files to audit — up to (the limit) files, max 25 MB each" — while the
               visible label still opens it, so speech input can say what it
               sees (WCAG 2.5.3). -->
          <span class="block text-sm text-[var(--text-secondary)] mt-3">
            or click to browse<span class="sr-only"> for files to audit</span> — up to
            {{ MAX_FILES }} files, max 25 MB each
          </span>
          <!-- v1.99.0 (user request): set the timing expectation up front —
               a design-heavy PDF measured ~26 s in production, and a silent
               wait that long reads as "stuck". -->
          <span
            class="block text-xs text-[var(--text-muted)] mt-2"
            data-testid="dropzone-timing-note"
          >
            Analysis isn't instant — most files finish in seconds, but large or design-heavy
            documents can take up to two minutes while the full check suite runs.
          </span>
        </span>
      </span>
    </button>

    <input
      ref="fileInput"
      type="file"
      :accept="acceptAttr"
      multiple
      class="hidden"
      @change="handleFileInput"
    />
  </div>
</template>

<script setup lang="ts">
import {
  uploadAcceptAttr,
  uploadExtensions,
  uploadNoun,
  uploadNounWithExts,
  unsupportedFormatHint,
} from "~/utils/uploadFormats";
import { BATCH } from "../../../../audit.config";

const MAX_SIZE = 25 * 1024 * 1024;

const config = useRuntimeConfig();
// ONE number, from audit.config.ts BATCH.MAX_FILES (via runtimeConfig, with
// the constant itself as the fallback). The limit and the copy that quotes
// it both read this, so they cannot drift — they did once (copy said 5,
// limit was 3: "Maximum 3 files allowed" under a label promising five), and
// then the config said 3 while this file hard-coded 5.
// dropZoneLimits.test.ts pins both sides to the constant.
const MAX_FILES = (() => {
  const n = Number(config.public.batchMaxFiles);
  return Number.isInteger(n) && n > 0 ? n : BATCH.MAX_FILES;
})();
// Word / PowerPoint / Excel support can each be turned off server-side
// (DOCX_ENABLED / PPTX_ENABLED / XLSX_ENABLED = "false"); mirror that in the
// dropzone so we never invite a file the API will reject.
const uploadFlags = computed(() => ({
  docx: config.public.docxEnabled !== false,
  pptx: config.public.pptxEnabled !== false,
  xlsx: config.public.xlsxEnabled !== false,
}));
const acceptAttr = computed(() => uploadAcceptAttr(uploadFlags.value));
const fileNoun = computed(() => uploadNoun(uploadFlags.value));
const dropLabelIdle = computed(() => `Drop ${fileNoun.value} files here`);
const dropLabelActive = computed(() => `Drop your ${fileNoun.value} files here`);

const emit = defineEmits<{
  "file-selected": [file: File];
  "files-selected": [files: File[]];
}>();

const rootRef = ref<HTMLElement | null>(null);
const dragging = ref(false);
const dragCounter = ref(0);
const fileInput = ref<HTMLInputElement | null>(null);
const stagedFiles = ref<File[]>([]);
const validationError = ref("");
// Files from the last selection that were not accepted, with the reason.
const skippedFiles = ref<Array<{ name: string; reason: string }>>([]);

// Prevent browser from opening dropped files anywhere on the page
onMounted(() => {
  const prevent = (e: DragEvent) => e.preventDefault();
  document.addEventListener("dragover", prevent);
  document.addEventListener("drop", prevent);
  onUnmounted(() => {
    document.removeEventListener("dragover", prevent);
    document.removeEventListener("drop", prevent);
  });
});

function onDragEnter() {
  dragCounter.value++;
  dragging.value = true;
}

function onDragLeave() {
  dragCounter.value--;
  if (dragCounter.value <= 0) {
    dragCounter.value = 0;
    dragging.value = false;
  }
}

function openPicker() {
  fileInput.value?.click();
}

function handleDrop(e: DragEvent) {
  dragCounter.value = 0;
  dragging.value = false;
  const files = Array.from(e.dataTransfer?.files || []);
  processFiles(files);
}

function handleFileInput(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  processFiles(files);
  input.value = ""; // Reset so same files can be re-selected
}

function processFiles(files: File[]) {
  validationError.value = "";
  skippedFiles.value = [];

  const exts = uploadExtensions(uploadFlags.value);
  const isSupported = (f: File) => exts.some((ext) => f.name.toLowerCase().endsWith(ext));
  const supported = files.filter(isSupported);
  // One file over the limit no longer turns away the rest (2026-12-21).
  const accepted = supported.filter((f) => f.size <= MAX_SIZE);
  if (accepted.length > 0 && accepted.length < files.length) {
    // A MIXED selection: the supported files carry on, and the rest are
    // named with the reason — the same specific advice a lone unsupported
    // file gets (convert a .doc; a CSV cannot be checked), or the plain
    // list of what can be.
    skippedFiles.value = files
      .filter((f) => !accepted.includes(f))
      .map((f) => ({
        name: f.name,
        reason: isSupported(f)
          ? "Larger than the 25 MB limit."
          : unsupportedFormatHint(f.name) ||
            `Not a supported file type. This tool checks ${uploadNounWithExts(uploadFlags.value)} files.`,
      }));
  }
  if (supported.length === 0) {
    // A legacy binary Office file (.doc/.xls/.ppt/.rtf) or a CSV gets
    // specific, actionable copy instead of the generic unsupported-formats
    // list — the two say different things, because converting a .doc is the
    // right advice and converting a CSV is not.
    const hint = files.map((f) => unsupportedFormatHint(f.name)).find(Boolean);
    validationError.value = hint || `Please select ${uploadNounWithExts(uploadFlags.value)} files`;
    return;
  }

  if (accepted.length === 0) {
    validationError.value = `${supported.map((f) => f.name).join(", ")} exceed${supported.length === 1 ? "s" : ""} the 25 MB limit`;
    return;
  }

  const combined = [...stagedFiles.value, ...accepted];
  if (combined.length > MAX_FILES) {
    validationError.value = `Maximum ${MAX_FILES} files allowed (you have ${combined.length})`;
    return;
  }

  // Single file with nothing staged → emit immediately (original behavior).
  // Not when a file was left out: starting replaces this box, and the notice
  // that names the other file with it (2026-12-21).
  if (accepted.length === 1 && stagedFiles.value.length === 0 && skippedFiles.value.length === 0) {
    // Non-null: the length check above guarantees index 0 exists.
    emit("file-selected", accepted[0]!);
    return;
  }

  // Multiple files or adding to existing staged → stage them
  stagedFiles.value = combined;
}

// Removing a row removes the button that was pressed. Focus goes to the row
// that took its place, or to the upload box when none is left; the browser
// would drop it to the top of the page (WCAG 2.4.3, 2027-01-01).
async function focusAfterRemoval(index: number) {
  await nextTick();
  const buttons = rootRef.value?.querySelectorAll<HTMLElement>('[data-testid="remove-staged"]');
  const next = buttons?.[Math.min(index, buttons.length - 1)];
  (next ?? rootRef.value?.querySelector<HTMLElement>('[data-testid="dropzone"]'))?.focus();
}

function removeStaged(index: number) {
  stagedFiles.value.splice(index, 1);
  validationError.value = "";
  void focusAfterRemoval(index);
}

function clearStaged() {
  stagedFiles.value = [];
  validationError.value = "";
  skippedFiles.value = [];
  void focusAfterRemoval(0);
}

function submitStaged() {
  if (stagedFiles.value.length === 0) return;
  if (stagedFiles.value.length === 1) {
    // Non-null: the length check above guarantees index 0 exists.
    emit("file-selected", stagedFiles.value[0]!);
  } else {
    emit("files-selected", [...stagedFiles.value]);
  }
  stagedFiles.value = [];
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
</script>
