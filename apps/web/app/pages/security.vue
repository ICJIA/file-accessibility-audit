<!-- /security — every security review of this tool, findings beside fixes.

     Added 2026-11-25 (owner request): the reviews already existed, as § 10 of
     the data-retention policy and as README § Security, but neither is where
     someone looks for "has this been attacked, and what happened". This page
     is the same record on its own address: the SAME entries
     (data/securityAudits.ts), drawn by the SAME card (Section10AuditEntry),
     so the two can never tell different stories.

     Layout: the newest entry is open; every earlier one is its own folded row
     carrying its version, its date and its scope. Since 2026-12-18 the rows
     are in two lists, security reviews and fixes first and every other
     release after them in one fold (utils/securityLog.ts says which is which
     and why): 323 rows in one run hid the forty that matter. Native
     <details>, so each opens without script, with the keyboard, and
     find-in-page still reaches the text of a row once it is opened. -->
<template>
  <div class="mx-auto max-w-4xl">
    <p class="pk-label text-[var(--text-secondary)]">Security</p>
    <h1 class="pk-page-title mt-2">Security reviews</h1>
    <p class="mt-5 text-base leading-relaxed text-[var(--text-secondary)]">
      Every release of this tool is reviewed for security before it goes out, and the larger changes
      are attacked on purpose: one reviewer tries to break the change (the red team) and another
      fixes what was found (the blue team). This page is the full record. Each review lists what was
      found beside the fix that closed it.
    </p>
    <p
      class="mt-3 text-base leading-relaxed text-[var(--text-secondary)]"
      data-testid="security-summary"
    >
      There are {{ entries.length }} entries, one for every release. Most releases are small, such
      as a change of wording or a correction to one check, and their entry is a short note of what
      changed. {{ reviewTotal }} entries are security reviews or security fixes, and they are listed
      first.
    </p>
    <p class="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
      For what happens to a file you upload, see the
      <NuxtLink
        to="/data-retention"
        :prefetch="false"
        class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
        >data policy</NuxtLink
      >. For how the checker's accuracy is tested, see
      <NuxtLink to="/trust" class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
        >Can I trust this?</NuxtLink
      >
    </p>

    <section class="mt-10" aria-labelledby="security-latest">
      <h2 id="security-latest" class="pk-label mb-3 text-[var(--text-secondary)]">
        Latest release<template v-if="newestDate"> · {{ newestDate }}</template>
      </h2>
      <Section10AuditEntry :entry="newest" data-testid="security-latest" />
    </section>

    <section class="mt-12" aria-labelledby="security-reviews">
      <h2 id="security-reviews" class="pk-label mb-2 text-[var(--text-secondary)]">
        Security reviews and fixes · {{ reviews.length }}
      </h2>
      <p class="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
        Releases where the service, or a new feature, was attacked on purpose; where a security
        problem was fixed; or where third-party software was updated to close a known problem.
        Newest first. Select one to open it.
      </p>
      <details
        v-for="entry in reviews"
        :key="entry.version"
        class="pk-note mb-2"
        data-testid="security-review"
      >
        <summary>
          <span class="min-w-0">
            <span class="font-bold text-[var(--text-heading)]">{{ entry.version }}</span>
            <span v-if="dateOf(entry)" class="ml-2 text-sm text-[var(--text-secondary)]">{{
              dateOf(entry)
            }}</span>
            <span class="block text-sm text-[var(--text-secondary)]">{{ scopeOf(entry) }}</span>
          </span>
        </summary>
        <div class="px-2 pb-2">
          <Section10AuditEntry :entry="entry" />
        </div>
      </details>
    </section>

    <section class="mt-12" aria-labelledby="security-other">
      <h2 id="security-other" class="pk-label mb-2 text-[var(--text-secondary)]">
        Every other release · {{ others.length }}
      </h2>
      <p class="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
        Each release gets an entry, including the ones that changed only wording, layout or how a
        document is graded. They are kept here in full, newest first.
      </p>
      <details class="pk-note" data-testid="security-other-group">
        <summary>
          <span class="font-bold text-[var(--text-heading)]"
            >Show the {{ others.length }} other entries</span
          >
        </summary>
        <div class="px-2 pb-2 pt-2">
          <details
            v-for="entry in others"
            :key="entry.version"
            class="pk-note mb-2"
            data-testid="security-other"
          >
            <summary>
              <span class="min-w-0">
                <span class="font-bold text-[var(--text-heading)]">{{ entry.version }}</span>
                <span v-if="dateOf(entry)" class="ml-2 text-sm text-[var(--text-secondary)]">{{
                  dateOf(entry)
                }}</span>
                <span class="block text-sm text-[var(--text-secondary)]">{{ scopeOf(entry) }}</span>
              </span>
            </summary>
            <div class="px-2 pb-2">
              <Section10AuditEntry :entry="entry" />
            </div>
          </details>
        </div>
      </details>
    </section>
  </div>
</template>

<script setup lang="ts">
import { pageTitle } from "~/utils/pageTitle";
import { SECURITY_AUDIT_ENTRIES, type SecurityAuditEntry } from "~/data/securityAudits";
import Section10AuditEntry from "~/components/dataRetention/Section10AuditEntry.vue";
import { isSecurityReview, reviewDate, reviewScope } from "~/utils/securityLog";

const entries = SECURITY_AUDIT_ENTRIES;
const newest = entries[0]!;
// The newest entry is shown open whatever kind it is; the two lists below hold
// the rest, so no entry appears twice and none is left out.
const earlier = entries.slice(1);
const reviews = earlier.filter(isSecurityReview);
const others = earlier.filter((e) => !isSecurityReview(e));
// Counted over every entry, the newest included, so it equals § 10's figure.
const reviewTotal = entries.filter(isSecurityReview).length;
const newestDate = reviewDate(newest.meta);
const dateOf = (e: SecurityAuditEntry) => reviewDate(e.meta);
const scopeOf = (e: SecurityAuditEntry) => reviewScope(e.meta);

const DESCRIPTION =
  "Every security review of this document accessibility checker: what each red-team and blue-team audit found, beside the fix that closed it.";

useHead({
  title: pageTitle("Security reviews"),
  meta: [{ name: "description", content: DESCRIPTION }],
  link: [{ rel: "canonical", href: `${useRuntimeConfig().public.siteUrl}/security` }],
});
</script>
