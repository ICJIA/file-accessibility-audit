<template>
  <!-- The site's own error page. Without this file Nuxt serves its stock page:
       a title ending "| Nuxt", no landmarks, no heading structure and no way
       back to the site. This one is the ordinary layout (skip link, header,
       <main>, footer) around one <h1>, a plain sentence and links that work.

       The response's status code is the error's own (Nuxt sets it during the
       server render), so a missing page is a real 404. -->
  <div class="min-h-screen bg-[var(--surface-body)] text-[var(--text-primary)]">
    <NuxtLayout>
      <div class="mx-auto max-w-3xl py-6 sm:py-12" data-testid="error-page">
        <p class="pk-label text-[var(--text-secondary)]">Error {{ view.status }}</p>
        <h1 class="pk-page-title mt-2">{{ view.heading }}</h1>
        <p class="mt-5 text-base leading-relaxed text-[var(--text-secondary)]">
          {{ view.message }}
        </p>
        <p class="mt-8">
          <!-- A real link, so it works before (and without) script; the
               handler also clears the error state so the app carries on. -->
          <a
            href="/"
            class="pk-btn pk-btn-brand"
            style="text-decoration: none"
            @click.prevent="goHome"
            >Go to the home page</a
          >
        </p>
        <h2 class="mt-10 text-2xl font-extrabold">Other places to go</h2>
        <ul class="mt-3 list-disc space-y-2 pl-6 text-base">
          <li><a href="/sample-report" :class="link">See a sample report</a></li>
          <li><a href="/trust" :class="link">Can I trust this?</a></li>
          <li><a href="/about" :class="link">About this tool</a></li>
          <li><a href="/report-issue" :class="link">Report an issue</a></li>
        </ul>
      </div>
    </NuxtLayout>
  </div>
</template>

<script setup lang="ts">
import { errorPageView } from "~/utils/errorPage";
import { pageTitle } from "~/utils/pageTitle";

const props = defineProps<{
  error?: { statusCode?: number; status?: number } | null;
}>();

const link = "underline text-[var(--link)] hover:text-[var(--link-hover)]";
const view = computed(() => errorPageView(props.error?.statusCode ?? props.error?.status));

useHead(() => ({
  title: pageTitle(view.value.heading),
  meta: [{ name: "robots", content: "noindex" }],
}));

function goHome() {
  // Leaves the error state and loads the home page.
  void clearError({ redirect: "/" });
}
</script>
