<template>
  <div class="mx-auto max-w-3xl">
    <p class="pk-label text-[var(--text-secondary)]">About</p>
    <h1 class="pk-page-title mt-2">About this tool</h1>
    <div class="mt-5 space-y-4 text-base leading-relaxed text-[var(--text-secondary)]">
      <p>
        This tool checks PDF, Word, PowerPoint and Excel files for accessibility. It gives each file
        a grade measured against WCAG 2.1 Level AA, the standard that ADA Title II and the Illinois
        IITAA both require, and lists what to fix and how.
      </p>
      <p>
        It is made and run by the {{ config.public.orgName }}. It is free and needs no account.
        Files are checked on our own server, without AI, and are not kept.
      </p>
      <p>
        No automatic check can judge everything. Every report says what a person still needs to look
        at.
      </p>
    </div>

    <h2 class="mt-10 text-2xl font-extrabold">Version</h2>
    <p class="mt-3 text-base text-[var(--text-secondary)]" data-testid="about-version">
      You are using version {{ config.public.appVersion }}.
    </p>
    <UpdateCheck />

    <h2 class="mt-10 text-2xl font-extrabold">If someone sent you a report</h2>
    <p class="mt-3 text-base text-[var(--text-secondary)]">
      <NuxtLink to="/match-report" :class="link">Match a report to its file</NuxtLink> shows whether
      the report was made for the exact file you have.
    </p>

    <h2 class="mt-10 text-2xl font-extrabold">Tell us something</h2>
    <ul class="mt-3 list-disc space-y-2 pl-6 text-base">
      <li><NuxtLink to="/report-issue" :class="link">Report an issue</NuxtLink></li>
      <li><NuxtLink to="/request-feature" :class="link">Request a feature</NuxtLink></li>
    </ul>

    <h2 class="mt-10 text-2xl font-extrabold">Learn more</h2>
    <ul class="mt-3 list-disc space-y-2 pl-6 text-base">
      <li><NuxtLink to="/trust" :class="link">Can I trust this?</NuxtLink></li>
      <li><NuxtLink to="/technical-details" :class="link">How checking works</NuxtLink></li>
      <li>
        <NuxtLink to="/data-retention" :prefetch="false" :class="link"
          >What happens to your file</NuxtLink
        >
      </li>
      <li><NuxtLink to="/security" :prefetch="false" :class="link">Security reviews</NuxtLink></li>
      <!-- /status is a server route: a plain <a>, never a NuxtLink. -->
      <li><a href="/status?html" :class="link">Service status</a></li>
      <li v-if="config.public.githubUrl">
        <a :href="config.public.githubUrl" :class="link">Source code on GitHub (MIT license)</a>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { pageTitle } from "~/utils/pageTitle";
const config = useRuntimeConfig();
const link = "underline text-[var(--link)] hover:text-[var(--link-hover)]";

useHead({
  title: pageTitle("About"),
  meta: [
    {
      name: "description",
      content: "What this document accessibility checker does, who runs it, and how to reach them.",
    },
  ],
  link: [{ rel: "canonical", href: `${config.public.siteUrl}/about` }],
});
</script>
