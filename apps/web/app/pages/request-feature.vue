<template>
  <div class="mx-auto max-w-3xl">
    <p class="pk-label text-[var(--text-secondary)]">About</p>
    <h1 class="pk-page-title mt-2">Request a feature</h1>
    <p class="mt-5 text-base leading-relaxed text-[var(--text-secondary)]">
      Something this tool should do? Tell us here. It is emailed to the people who run this tool. It
      asks for no name and no email address, so there is no reply.
    </p>
    <FeedbackForm kind="feature" />
  </div>
</template>

<script setup lang="ts">
useHead({
  title: "Request a feature — Accessibility Audit",
  meta: [
    {
      name: "description",
      content: "Ask for a new feature in the document accessibility checker.",
    },
  ],
});
</script>
