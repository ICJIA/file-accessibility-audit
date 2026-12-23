<template>
  <div class="mx-auto max-w-3xl">
    <p class="pk-label text-[var(--text-secondary)]">About</p>
    <h1 class="pk-page-title mt-2">Report an issue</h1>
    <p class="mt-5 text-base leading-relaxed text-[var(--text-secondary)]">
      Something wrong with the site, or with what a report says? Tell us here. Your message is
      emailed to the people who run this tool. You do not need to give your name. An email address
      is optional: leave one only if you want a response.
    </p>
    <FeedbackForm kind="issue" />
  </div>
</template>

<script setup lang="ts">
import { pageTitle } from "~/utils/pageTitle";
useHead({
  title: pageTitle("Report an issue"),
  meta: [
    { name: "description", content: "Report a problem with the document accessibility checker." },
  ],
  link: [{ rel: "canonical", href: `${useRuntimeConfig().public.siteUrl}/report-issue` }],
});
</script>
