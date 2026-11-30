<!-- "Is this the newest version?", asked on purpose, on /about. A page left open
     over a deploy is the old version until it is reloaded. Found newer: the
     page reloads, asking first when that would close an audit or a report. -->
<template>
  <div>
    <button
      type="button"
      class="pk-btn mt-4"
      data-testid="update-check"
      :aria-disabled="state === 'checking' || state === 'reloading' ? 'true' : undefined"
      @click="check"
    >
      {{ label }}
    </button>
    <p role="status" data-testid="update-check-status" class="mt-2 text-sm">{{ message }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { UPDATE_WARNING, holdsWork, isNewerVersion } from "~/utils/feedback";

const TIMEOUT_MS = 8_000;

const auditInProgress = useAuditInProgress();
const { liveVersion, updateReady } = useLiveVersion();
const config = useRuntimeConfig();
const mine = String(config.public.appVersion ?? "");

type State = "idle" | "checking" | "latest" | "declined" | "reloading" | "failed";
const state = ref<State>("idle");
const message = ref("");

const label = computed(() => {
  if (state.value === "checking") return "Checking…";
  if (state.value === "reloading") return "Reloading…";
  if (updateReady.value) return `Update to version ${liveVersion.value}`;
  if (state.value === "latest") return "You have the latest update";
  if (state.value === "failed") return "Try again";
  return "Check for the latest update";
});

/** The version the server runs now, or null when it did not say. */
async function askServer(): Promise<string | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("/api/health", { cache: "no-store", signal: stop.signal });
    if (!res.ok) return null;
    const body = (await res.json()) as { version?: unknown } | null;
    const version = body?.version;
    return typeof version === "string" && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version)
      ? version
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function check() {
  if (state.value === "checking" || state.value === "reloading") return;
  state.value = "checking";
  // Emptied first, so that the same answer twice is announced twice.
  message.value = "";
  await nextTick();
  const version = await askServer();
  if (version === null) {
    state.value = "failed";
    message.value = "Could not check just now. Please try again in a moment.";
    return;
  }
  liveVersion.value = version;
  if (!isNewerVersion(version, mine)) {
    state.value = "latest";
    message.value = `You have the latest update, version ${mine}.`;
    return;
  }
  if ((auditInProgress.value || holdsWork()) && !window.confirm(UPDATE_WARNING)) {
    state.value = "declined";
    message.value = `Version ${version} is available. Nothing was changed.`;
    return;
  }
  state.value = "reloading";
  message.value = `Version ${version} found. Reloading this page.`;
  await nextTick();
  window.location.reload();
}
</script>
