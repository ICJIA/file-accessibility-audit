<template>
  <div class="mx-auto max-w-3xl">
    <p class="pk-label text-[var(--text-secondary)]">About</p>
    <h1 class="pk-page-title mt-2">Report an issue</h1>
    <p class="mt-5 text-base leading-relaxed text-[var(--text-secondary)]">
      Something wrong with the site, or with what a report says? Tell us here. It is emailed to the
      people who run this tool. It asks for no name and no email address, so there is no reply.
    </p>
    <FeedbackForm kind="issue" />
  </div>
</template>

<script setup lang="ts">
useHead({
  title: "Report an issue — Accessibility Audit",
  meta: [
    { name: "description", content: "Report a problem with the document accessibility checker." },
  ],
});
</script>
