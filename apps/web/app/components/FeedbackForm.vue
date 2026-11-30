<!-- Report an issue / Request a feature. One form, two pages.
     Nothing is sent until Send is pressed, and the words sent are the ones
     "What will be sent" shows. An email address is optional, only for a reply; it is
     never kept in the browser with the draft. -->
<template>
  <div>
    <div v-if="sent" data-testid="feedback-sent" class="mt-8">
      <h2 ref="sentHeading" tabindex="-1" class="text-2xl font-extrabold">Sent. Thank you.</h2>
      <p class="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
        It went to the people who run this tool.
        {{
          replied
            ? "If they can respond, they will write to the address you gave."
            : "You did not leave an email address, so there will be no reply."
        }}
      </p>
      <button type="button" class="pk-btn mt-5" @click="again">Send another</button>
    </div>

    <form v-else class="mt-8 space-y-6" novalidate @submit.prevent="submit">
      <p
        v-if="ready === false"
        data-testid="feedback-off"
        class="border-l-4 border-[var(--brand)] pl-4"
      >
        Email is not set up on this server, so this form cannot send. You can still fill it in and
        copy the text.
      </p>
      <p class="text-sm text-[var(--text-secondary)]">
        Please leave out names and anything private. Fields marked “required” must be filled in.
      </p>

      <div>
        <label :for="ids.title" class="block font-bold">Short title (required)</label>
        <input
          :id="ids.title"
          ref="titleEl"
          v-model="draft.title"
          type="text"
          class="fb-field"
          autocomplete="off"
          required
          :maxlength="FEEDBACK_MAX.title"
          :readonly="sending"
          :aria-invalid="errors.title ? 'true' : undefined"
          :aria-describedby="errors.title ? ids.titleError : undefined"
        />
        <p v-if="errors.title" :id="ids.titleError" class="fb-error">{{ errors.title }}</p>
      </div>

      <div>
        <label :for="ids.description" class="block font-bold">{{
          kind === "issue" ? "What happened? (required)" : "What would you like? (required)"
        }}</label>
        <textarea
          :id="ids.description"
          ref="descriptionEl"
          v-model="draft.description"
          rows="7"
          class="fb-field"
          required
          :maxlength="FEEDBACK_MAX.description"
          :readonly="sending"
          :aria-invalid="errors.description ? 'true' : undefined"
          :aria-describedby="errors.description ? ids.descriptionError : undefined"
        />
        <p v-if="errors.description" :id="ids.descriptionError" class="fb-error">
          {{ errors.description }}
        </p>
      </div>

      <div v-if="kind === 'issue'">
        <label :for="ids.expected" class="block font-bold">What did you expect? (optional)</label>
        <textarea
          :id="ids.expected"
          v-model="draft.expected"
          rows="4"
          class="fb-field"
          :maxlength="FEEDBACK_MAX.expected"
          :readonly="sending"
        />
      </div>

      <div>
        <label :for="ids.replyTo" class="block font-bold">Your email address (optional)</label>
        <p :id="ids.replyToHint" class="text-sm text-[var(--text-secondary)]">
          Only if you want a response. It is sent with your message and used for nothing else. This
          site does not save it in your browser.
        </p>
        <input
          :id="ids.replyTo"
          ref="replyToEl"
          v-model="replyTo"
          type="email"
          class="fb-field"
          autocomplete="email"
          :maxlength="FEEDBACK_MAX.replyTo"
          :readonly="sending"
          :aria-invalid="errors.replyTo ? 'true' : undefined"
          :aria-describedby="
            errors.replyTo ? `${ids.replyToHint} ${ids.replyToError}` : ids.replyToHint
          "
        />
        <p v-if="errors.replyTo" :id="ids.replyToError" class="fb-error">{{ errors.replyTo }}</p>
      </div>

      <div class="fb-trap" aria-hidden="true">
        <label :for="ids.website">Leave this empty</label>
        <input
          :id="ids.website"
          v-model="website"
          type="text"
          tabindex="-1"
          autocomplete="off"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore
          data-form-type="other"
        />
      </div>

      <div>
        <label class="inline-flex min-h-11 items-center gap-3 font-bold">
          <input
            v-model="draft.includeDetails"
            type="checkbox"
            class="h-5 w-5"
            :disabled="sending"
          />
          Include technical details
        </label>
        <p class="text-sm text-[var(--text-secondary)]">
          Site version, server engines, browser, system, screen, and the kind of page you came from.
          Never your document, its name, your report or your IP address.
        </p>
      </div>

      <div>
        <h2 :id="ids.preview" class="text-lg font-extrabold">What will be sent</h2>
        <pre
          class="fb-preview"
          tabindex="0"
          role="region"
          :aria-labelledby="ids.preview"
          data-testid="feedback-preview"
          >{{ preview }}</pre>
      </div>

      <div class="flex flex-wrap gap-3">
        <button
          v-if="ready !== false"
          type="submit"
          class="pk-btn pk-btn-brand"
          :aria-disabled="sending ? 'true' : undefined"
        >
          {{ sending ? "Sending…" : "Send" }}
        </button>
        <button type="button" class="pk-btn" @click="copy">Copy the text</button>
        <button v-if="typed" type="button" class="pk-btn" @click="clear">Clear</button>
      </div>
      <p v-if="typed" class="text-sm text-[var(--text-secondary)]">
        This site keeps what you typed in your browser until you send it or clear it, except your
        email address, which it does not keep.
      </p>
      <p role="alert" data-testid="feedback-problem" :class="problem ? 'fb-error' : ''">
        {{ problem }}
      </p>
      <p role="status" data-testid="feedback-notice">{{ notice }}</p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from "vue";
import {
  FEEDBACK_MAX,
  browserName,
  clearDraft,
  detailsText,
  emptyDraft,
  feedbackText,
  loadDraft,
  platformName,
  saveDraft,
  storageKey,
  type FeedbackKind,
} from "~/utils/feedback";

const props = defineProps<{ kind: FeedbackKind }>();

const uid = useId();
const ids = {
  title: `${uid}-title`,
  titleError: `${uid}-title-error`,
  description: `${uid}-description`,
  descriptionError: `${uid}-description-error`,
  expected: `${uid}-expected`,
  replyTo: `${uid}-reply`,
  replyToHint: `${uid}-reply-hint`,
  replyToError: `${uid}-reply-error`,
  website: `${uid}-blank`,
  preview: `${uid}-preview`,
};

const config = useRuntimeConfig();
const fromPage = useState<string>("feedback-from", () => "");

const draft = reactive(emptyDraft());
const details = ref("");
/** null until the server has answered. */
const ready = ref<boolean | null>(null);
/** Never part of the draft: an address is not kept in the browser. */
const replyTo = ref("");
/** Whether the message just sent carried an address. */
const replied = ref(false);
const website = ref("");
const sending = ref(false);
const sent = ref(false);
const problem = ref("");
const notice = ref("");
const errors = reactive({ title: "", description: "", replyTo: "" });
const titleEl = ref<HTMLInputElement | null>(null);
const descriptionEl = ref<HTMLTextAreaElement | null>(null);
const replyToEl = ref<HTMLInputElement | null>(null);
const sentHeading = ref<HTMLElement | null>(null);
let openedAt = 0;

const typed = computed(() =>
  Boolean(draft.title || draft.description || draft.expected || replyTo.value),
);
const preview = computed(() => feedbackText(props.kind, draft, details.value, replyTo.value));

async function getJson(url: string): Promise<Record<string, any> | null> {
  try {
    const res = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } });
    return (await res.json()) as Record<string, any>;
  } catch {
    return null;
  }
}

function readDetails(status: Record<string, any> | null): string {
  const ua = navigator.userAgent;
  const engines = ["qpdf", "verapdf", "chromium"]
    .map((name) => {
      const e = status?.engines?.[name];
      return e ? `${name} ${e.version ?? ""} ${e.ok ? "ok" : "not ok"}`.replace(/\s+/g, " ") : "";
    })
    .filter(Boolean)
    .join(", ");
  const media = (q: string) => window.matchMedia?.(q).matches ?? false;
  return detailsText({
    appVersion: String(config.public.appVersion ?? ""),
    liveVersion: String(status?.version ?? "not known"),
    serverStatus: [status?.status ?? "not known", ...(status?.degraded ?? [])].join(" "),
    engines,
    fromPage: fromPage.value || "not known",
    browser: `${browserName(ua)} (${ua})`,
    platform: platformName(ua),
    screen: `${screen.width} x ${screen.height} at ${Math.round(window.devicePixelRatio * 100) / 100}x`,
    window: `${window.innerWidth} x ${window.innerHeight}`,
    theme: document.documentElement.classList.contains("light") ? "light" : "dark",
    language: navigator.language,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    preferences: [
      media("(prefers-reduced-motion: reduce)") ? "reduced motion" : "",
      media("(forced-colors: active)") ? "forced colors" : "",
      media("(prefers-contrast: more)") ? "more contrast" : "",
    ]
      .filter(Boolean)
      .join(", "),
  });
}

onMounted(async () => {
  openedAt = performance.now();
  Object.assign(draft, loadDraft(props.kind));
  details.value = readDetails(null);
  const [feedback, status] = await Promise.all([
    getJson("/api/feedback"),
    getJson("/status?format=json"),
  ]);
  // Unknown is not "off": with no answer the button stays, and says so if it fails.
  if (typeof feedback?.ready === "boolean") ready.value = feedback.ready;
  details.value = readDetails(status);
});

// Sent or cleared in another tab: gone here too, or one keystroke would store
// the whole text again.
function onStorage(e: StorageEvent) {
  if (e.key === storageKey(props.kind) && e.newValue === null && !sending.value) emptyWords();
}
onMounted(() => window.addEventListener("storage", onStorage));
onBeforeUnmount(() => window.removeEventListener("storage", onStorage));

watch(replyTo, () => {
  errors.replyTo = "";
  notice.value = "";
});

watch(draft, (value) => {
  if (!sent.value) saveDraft(props.kind, { ...value });
  notice.value = "";
  if (value.title.trim()) errors.title = "";
  if (value.description.trim()) errors.description = "";
});

async function submit() {
  if (sending.value || ready.value === false) return;
  problem.value = "";
  notice.value = "";
  errors.title = draft.title.trim() ? "" : "Enter a short title.";
  errors.description = draft.description.trim()
    ? ""
    : props.kind === "issue"
      ? "Say what happened."
      : "Say what you would like.";
  // The browser's own idea of an address; the server checks it again.
  errors.replyTo =
    replyTo.value.trim() && replyToEl.value?.validity?.valid === false
      ? "Enter an address such as name@example.org, or leave this empty."
      : "";
  if (errors.title || errors.description || errors.replyTo) {
    await nextTick();
    (errors.title
      ? titleEl.value
      : errors.description
        ? descriptionEl.value
        : replyToEl.value
    )?.focus();
    return;
  }
  sending.value = true;
  let failure = "";
  try {
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: props.kind,
        title: draft.title,
        description: draft.description,
        expected: draft.expected,
        details: draft.includeDetails ? details.value : "",
        replyTo: replyTo.value.trim(),
        website: website.value,
        elapsedMs: Math.round(performance.now() - openedAt),
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      failure = body?.error ?? "The report could not be sent just now.";
    }
  } catch {
    failure = "The server could not be reached.";
  }
  sending.value = false;
  if (failure) {
    problem.value = `${failure} Your text is still here, and you can copy it.`;
    return;
  }
  replied.value = replyTo.value.trim() !== "";
  replyTo.value = "";
  sent.value = true;
  clearDraft(props.kind);
  await nextTick();
  sentHeading.value?.focus();
}

async function copy() {
  // Emptied first, so that a second "Copied." is announced again.
  notice.value = "";
  await nextTick();
  try {
    await navigator.clipboard.writeText(preview.value);
    notice.value = "Copied.";
  } catch {
    notice.value = "Could not copy. Select the text above and copy it yourself.";
  }
}

/** Empties the words, and leaves the technical-details choice as it was. */
function emptyWords() {
  Object.assign(draft, emptyDraft(), { includeDetails: draft.includeDetails });
}

async function clear() {
  if (sending.value) return;
  clearDraft(props.kind);
  emptyWords();
  replyTo.value = "";
  errors.replyTo = "";
  problem.value = "";
  await nextTick();
  titleEl.value?.focus();
}

async function again() {
  emptyWords();
  await nextTick();
  sent.value = false;
  problem.value = "";
  openedAt = performance.now();
  await nextTick();
  titleEl.value?.focus();
}
</script>

<style scoped>
.fb-field {
  display: block;
  width: 100%;
  margin-top: 0.5rem;
  padding: 0.75rem;
  border: 2px solid var(--text-heading);
  background: var(--surface-body);
  color: var(--text-heading);
  font-size: 1rem;
  line-height: 1.5;
}
.fb-field:focus-visible,
.fb-preview:focus-visible {
  outline: 3px solid var(--link);
  outline-offset: 2px;
}
.fb-error {
  margin-top: 0.375rem;
  font-weight: 700;
  color: var(--status-error);
}
.fb-preview {
  margin-top: 0.5rem;
  max-height: 22rem;
  overflow: auto;
  padding: 1rem;
  border: 2px solid var(--border-alt);
  color: var(--text-secondary);
  font-size: 0.875rem;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.fb-trap {
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
</style>
