<template>
  <div class="mx-auto max-w-3xl">
    <p class="pk-label text-[var(--text-secondary)]">About</p>
    <h1 class="pk-page-title mt-2">Request a feature</h1>
    <p class="mt-5 text-base leading-relaxed text-[var(--text-secondary)]">
      Something this tool should do? Tell us here. Your message is emailed to the people who run
      this tool. You do not need to give your name. An email address is optional: leave one only if
      you want a response.
    </p>
    <FeedbackForm kind="feature" />
  </div>
</template>

<script setup lang="ts">
import { pageTitle } from "~/utils/pageTitle";
useHead({
  title: pageTitle("Request a feature"),
  meta: [
    {
      name: "description",
      content: "Ask for a new feature in the document accessibility checker.",
    },
  ],
  link: [{ rel: "canonical", href: `${useRuntimeConfig().public.siteUrl}/request-feature` }],
});
</script>
