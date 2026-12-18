<template>
  <!-- 10. Security audits -->
  <section id="security-audits" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      10. Security audit history (red/blue team reviews)
    </h2>

    <!-- Plain-language explainer for non-technical readers -->
    <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 sm:p-6 mb-5">
      <h3 class="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">
        What is a red/blue team audit, in plain language?
      </h3>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
        Imagine the tool is a bank vault. <strong>The red team</strong> plays the role of someone
        trying to break in — looking for unlocked doors, weak walls, or ways to trick the guards.
        They aren't actually attackers; they're security-minded reviewers who deliberately think
        like attackers. <strong>The blue team</strong> plays the defenders — documenting every lock,
        alarm, and procedure that's supposed to keep the vault safe.
      </p>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
        A red/blue team audit is when both teams sit down together — often the same person playing
        both roles — and systematically work through everything that could go wrong:
        <em
          >"What if someone uploads a poisoned file?" "What if two people try to download the same
          thing at once?" "What if the server runs out of memory mid-job?"</em
        >
        For each scenario, they identify whether existing protections are adequate, what could fail,
        and how to fix it.
      </p>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
        The output is a list of <strong>findings</strong>, each rated by how serious it
        <em>would be</em> if it were left unfixed — and each listed here beside the fix that closed
        it:
      </p>
      <ul class="space-y-1.5 text-sm text-[var(--text-secondary)] list-disc list-inside ml-2 mb-3">
        <li>
          <strong>P0 — critical:</strong> a problem that would expose users if it were released. It
          is fixed before the release goes out, so the public site never runs with it.
        </li>
        <li>
          <strong>P1 — serious:</strong> a weakness someone could exploit. It is fixed in the
          release that reports it, and the entry says how.
        </li>
        <li>
          <strong>P2 — moderate:</strong> a concern that other protections already contain. It is
          fixed, or — where a fix is not possible — the protection that contains it is named in the
          entry.
        </li>
        <li>
          <strong>P3 — minor:</strong> a small or theoretical risk. The entry says how it was closed
          or what keeps it harmless.
        </li>
      </ul>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed">
        <strong>Why this matters for compliance:</strong> ADA Title II, Illinois IITAA 2.1, and most
        state-agency procurement standards require a "reasonable" level of security. A documented
        red/blue team audit before each release is concrete evidence of due diligence — it
        demonstrates that the development team didn't just hope nothing would go wrong, they
        systematically checked. For an external auditor, this section IS the documentation of that
        diligence.
      </p>
    </div>

    <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-4" data-testid="s10-summary">
      Every release since v1.18.0 has an entry: {{ total }} so far. Most releases are small, and
      their entry is a short note of what changed. {{ reviewCount }} are security reviews or
      security fixes, each listing what was found beside the fix that closed it. The newest entry is
      shown below. The whole record is on its own page:
      <NuxtLink
        to="/security"
        class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
        data-testid="s10-full-record"
        >Security reviews: all {{ total }} entries</NuxtLink
      >.
    </p>
    <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
      <strong>On dates.</strong> Some entries are marked <em>"entry recorded 2026-08-08"</em>. Those
      releases were reviewed at the time, but this plain-language write-up of them was reconstructed
      later from the project's own change log — 27 releases, mostly small follow-up corrections, had
      been left out of this section. The distinction is marked rather than smoothed over: a record
      that quietly backdates itself is worth less than one that says which of its entries were
      written after the fact. An automated check now prevents a release from shipping without an
      entry here, so the gap cannot reopen.
    </p>

    <!-- Only the newest entry is drawn here (2026-12-18). The earlier ones used
         to sit in one fold on this page as well: 82,000 of the policy's
         101,000 words, sent to every reader of a policy about data retention.
         They are on /security, drawn from the same data by the same card. -->
    <Section10AuditEntry :entry="newest" />
  </section>
</template>

<script setup lang="ts">
// 10. Security audit history.
//
// The entries live as data in ~/data/securityAudits.ts and the card markup in
// Section10AuditEntry.vue, imported explicitly (plain-vitest mounts have no
// Nuxt auto-import). This section shows the newest entry and links to
// /security, which shows all of them; securityPage.test.ts counts them there.
//
// ON THE v-html (in the child): the strings are authored in the repository by
// the maintainers and compiled into the bundle. Nothing user-supplied,
// request-derived, or read from the database reaches these components — this
// one takes no props and makes no requests, and the child receives entries
// only from the compiled data file. securityAudits.test.ts pins that, by
// asserting the data file contains only inline formatting tags and no
// script/handler/URL-bearing attribute. If an entry ever needs to include
// something a user typed, escape it at the source; do not relax the check.
import { SECURITY_AUDIT_ENTRIES } from "~/data/securityAudits";
import { isSecurityReview } from "~/utils/securityLog";
import Section10AuditEntry from "./Section10AuditEntry.vue";

const newest = SECURITY_AUDIT_ENTRIES[0]!;
const total = SECURITY_AUDIT_ENTRIES.length;
const reviewCount = SECURITY_AUDIT_ENTRIES.filter(isSecurityReview).length;
</script>
