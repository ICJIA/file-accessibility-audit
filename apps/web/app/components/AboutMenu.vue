<!-- The About menu in the header. A disclosure: a button that shows a list of
     ordinary links, so Tab, Enter and a screen reader work with no menu roles
     to learn. Escape closes it and gives focus back. In the narrow-screen menu
     the list opens in place, under the button. -->
<template>
  <div ref="root" class="about-menu relative" @focusout="onFocusOut" @keydown.esc="onEscape">
    <button
      ref="button"
      type="button"
      data-testid="about-menu-button"
      class="about-menu-button inline-flex items-center gap-1 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-heading)] transition-colors whitespace-nowrap cursor-pointer"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="listId"
      @click="open = !open"
    >
      About
      <span v-if="updateReady" class="about-menu-dot" aria-hidden="true" />
      <span v-if="updateReady" class="sr-only">(update available)</span>
      <svg
        class="w-3 h-3"
        aria-hidden="true"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="3"
      >
        <path :d="open ? 'M4 16l8-8 8 8' : 'M4 8l8 8 8-8'" />
      </svg>
    </button>
    <ul v-show="open" :id="listId" class="about-menu-list" data-testid="about-menu-list">
      <li><NuxtLink to="/about" @click="go">About this tool</NuxtLink></li>
      <li><NuxtLink to="/match-report" @click="go">Match a report to its file</NuxtLink></li>
      <li><NuxtLink to="/report-issue" @click="go">Report an issue</NuxtLink></li>
      <li><NuxtLink to="/request-feature" @click="go">Request a feature</NuxtLink></li>
      <li v-if="updateReady" data-testid="about-menu-update">
        <!-- Reloading would cancel an audit that cannot be rejoined. A finished
             report, or an audit that could be rejoined on THIS version, is lost
             too: reload() asks first. -->
        <span v-if="auditInProgress" class="about-menu-note"
          >Version {{ liveVersion }} is available when your audit finishes</span
        >
        <button v-else type="button" @click="reload">
          Update available: reload for version {{ liveVersion }}
        </button>
      </li>
      <li>
        <!-- Plain <a>, NOT NuxtLink: /status is a Nitro SERVER route, and
             client-side navigation renders the SPA 404 (v1.39.1). Same tab,
             except while leaving would destroy a running audit. -->
        <a
          href="/status?html"
          :target="auditInProgress ? '_blank' : undefined"
          :rel="auditInProgress ? 'noopener noreferrer' : undefined"
        >
          Status<span v-if="auditInProgress" class="sr-only">
            (opens in a new tab so your audit keeps running)</span
          >
        </a>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import { UPDATE_WARNING, holdsWork } from "~/utils/feedback";

const auditInProgress = useAuditInProgress();
const { liveVersion, updateReady } = useLiveVersion();
const route = useRoute();

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const listId = `about-menu-${useId()}`;

watch(
  () => route.fullPath,
  () => (open.value = false),
);

function onEscape(e: KeyboardEvent) {
  if (!open.value) return;
  // The narrow-screen menu around this one stays open.
  e.stopPropagation();
  open.value = false;
  button.value?.focus();
}
function onFocusOut(e: FocusEvent) {
  const next = e.relatedTarget as Node | null;
  if (next && !root.value?.contains(next)) open.value = false;
}
function onPointer(e: Event) {
  if (!root.value?.contains(e.target as Node)) open.value = false;
}
function reload() {
  if (holdsWork() && !window.confirm(UPDATE_WARNING)) return;
  window.location.reload();
}
/** The link just used is hidden with the list; put focus on the page. */
async function go() {
  open.value = false;
  await nextTick();
  document.getElementById("main-content")?.focus({ preventScroll: true });
}
onMounted(() => document.addEventListener("pointerdown", onPointer));
onBeforeUnmount(() => document.removeEventListener("pointerdown", onPointer));
</script>

<style scoped>
.about-menu-dot {
  width: 0.5rem;
  height: 0.5rem;
  background: var(--link);
}
@media (forced-colors: active) {
  .about-menu-dot {
    forced-color-adjust: none;
    background: Highlight;
  }
}
.about-menu-list {
  position: absolute;
  right: 0;
  top: 100%;
  z-index: 50;
  width: 16rem;
  margin-top: 0.75rem;
  border: 2px solid var(--text-heading);
  background: var(--surface-body);
}
.about-menu-list li + li {
  border-top: 1px solid var(--border-alt);
}
.about-menu-list a,
.about-menu-list button,
.about-menu-note {
  display: block;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.75rem 1rem;
  text-align: left;
  font-size: 0.9375rem;
  line-height: 1.25rem;
  font-weight: 600;
  color: var(--text-heading);
}
.about-menu-list button {
  color: var(--link);
  cursor: pointer;
}
.about-menu-list a:hover,
.about-menu-list button:hover {
  background: var(--surface-hover);
}
.about-menu-button:focus-visible,
.about-menu-list a:focus-visible,
.about-menu-list button:focus-visible {
  outline: 2px solid var(--link);
  outline-offset: -2px;
}
@media (max-width: 767.98px) {
  .about-menu-button {
    width: 100%;
    justify-content: space-between;
    padding: 0.875rem 0;
    border-top: 2px solid var(--border-alt);
    font-size: 1.375rem;
    line-height: 1.5rem;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: var(--text-heading);
  }
  .about-menu-list {
    position: static;
    width: 100%;
    margin: 0 0 0.875rem;
  }
}
</style>
