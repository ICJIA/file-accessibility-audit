<script setup lang="ts">
import { pageTitle } from "~/utils/pageTitle";
// Public page — like everything else on this tool. There are no accounts
// and no sign-in anywhere (v1.68.0); agency staff, auditors, lawyers,
// records-retention officers, and the general public read this directly.
import { useRouter } from "vue-router";
import { onMounted, ref } from "vue";

definePageMeta({ middleware: [] });

const router = useRouter();
// When opened in a new tab from the footer link, browser history is
// empty — the back button has no useful destination. Detect that and
// link home instead.
const hasHistory = ref(false);
onMounted(() => {
  hasHistory.value = typeof window !== "undefined" && window.history.length > 1;
});

function goBack(): void {
  if (hasHistory.value) {
    router.back();
  } else {
    void router.push("/");
  }
}

const runtimeConfig = useRuntimeConfig();

useHead({
  title: pageTitle("Data retention policy"),
  meta: [
    {
      name: "description",
      content:
        "Auditor-ready data retention policy: how uploaded files (PDF, Word, PowerPoint, Excel) are stored, processed, and deleted; AI usage statement; lifecycle audit trail; retention periods; contact information.",
    },
  ],
  link: [
    {
      rel: "canonical",
      href: `${runtimeConfig.public.siteUrl}/data-retention`,
    },
  ],
});

const remediationEnabled = Boolean(useRuntimeConfig().public.remediationEnabled);
const POLICY_VERSION = "1.40";
const POLICY_EFFECTIVE = "2026-08-09";
// Must equal the date on § 14's newest entry — dataRetentionVersion.test.ts
// holds both this and POLICY_VERSION to that entry.
const POLICY_UPDATED = "2026-12-23";
// The last full review of this policy against the code (§ 8a carries the
// same date; dataRetentionReview2026_11_30.test.ts holds the two together).
const POLICY_REVIEWED = "2026-11-30";
const TOOL_VERSION = runtimeConfig.public.appVersion;

// Mermaid diagram sources. Deliberately simple — flowchart TD only,
// short labels, no subgraphs, no HTML in labels, no special chars.
// Reliability over richness.
</script>

<template>
  <div class="reading-page max-w-4xl mx-auto px-4 py-10 space-y-10">
    <!-- Back navigation (works whether user opened in a new tab from
         the footer, navigated here directly, or arrived via a shared
         link). When history exists we use it; otherwise we land them
         on the home page. -->
    <!-- mb-6, not -mb-4: under Tailwind v4, space-y-* sets this element's
         own margin-bottom via a zero-specificity :where(), so a negative
         margin class replaces it (pulling the header over the button)
         instead of collapsing against the next sibling as in v3. Pinned by
         backNavSpacing.test.ts. -->
    <nav class="mb-6">
      <button
        type="button"
        class="inline-flex items-center gap-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
        @click="goBack"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
          />
        </svg>
        <span>{{ hasHistory ? "Back" : "Back to home" }}</span>
      </button>
    </nav>

    <!-- Header -->
    <header class="pk-rule pt-6">
      <p class="pk-label text-[var(--text-muted)] mb-4">Policy · v{{ POLICY_VERSION }}</p>
      <h1 class="pk-page-title text-[var(--text-heading)]">Data Retention Policy</h1>
      <p class="mt-4 text-sm text-[var(--text-muted)]">
        Last updated <strong class="text-[var(--text-secondary)]">{{ POLICY_UPDATED }}</strong> ·
        Last reviewed against the code
        <strong class="text-[var(--text-secondary)]">{{ POLICY_REVIEWED }}</strong> · Effective
        <strong>{{ POLICY_EFFECTIVE }}</strong> · Applies to tool version
        <strong>{{ TOOL_VERSION }}</strong> and newer · This document is part of the open-source
        project source code and is version-controlled at
        <code class="text-xs font-mono">apps/web/app/pages/data-retention.vue</code>.
      </p>
      <p class="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
        This policy describes how the ICJIA File Accessibility Audit tool ingests, processes,
        retains, and deletes uploaded files — PDF, Word (.docx), PowerPoint (.pptx), and Excel
        (.xlsx) documents — and related metadata. It is intended for managers, records-retention
        officers, accessibility auditors, legal counsel, and other stakeholders who need a complete
        and accurate account of the tool's data handling. Technical details are included verbatim —
        vague language has been avoided in favor of precision.
      </p>
    </header>

    <!-- The whole policy in half a page (2026-12-23). A summary only: every
         line must say what the section it names says. -->
    <section
      aria-labelledby="policy-summary"
      data-testid="policy-summary"
      class="rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] p-6"
    >
      <h2 id="policy-summary" class="text-xl font-bold text-[var(--text-heading)]">
        The short version
      </h2>
      <ul
        class="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-[var(--text-secondary)]"
      >
        <li>
          <strong>Your file is not kept.</strong> It is checked on our own server and removed when
          the check ends (§ 2).
        </li>
        <li><strong>No AI is used,</strong> and your file is not sent to anyone (§ 4).</li>
        <li>
          <strong>There are no accounts,</strong> and the record of a check does not say who made it
          (§§ 8 and 9).
        </li>
        <li>
          <strong>We keep a short record of each check for a year:</strong> the file’s name, score,
          grade, fingerprint and the time (§§ 7 and 8). A file named after a person keeps that
          person’s name in the record.
        </li>
        <li>
          <strong
            >A report made on this site is saved on the server only if someone makes a link to
            it.</strong
          >
          A saved report quotes short pieces of the document, anyone with the link can read it, and
          the link works for a year (§§ 7 and 8).
        </li>
      </ul>
      <p class="mt-3 text-sm text-[var(--text-secondary)]">
        How long each record is kept is in the table in § 7. The rest of this page is the full
        policy, and it is the one that counts.
      </p>
    </section>

    <!-- AT-A-GLANCE: No AI banner -->
    <section
      class="rounded-2xl border-2 border-red-700/50 bg-gradient-to-br from-red-950/30 to-red-950/10 p-6 sm:p-8 text-center"
    >
      <div
        class="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-red-700/60 bg-red-950/40 mb-4"
      >
        <svg
          class="w-8 h-8 sm:w-10 sm:h-10 text-red-300"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M18.364 18.364A9 9 0 0 0 5.636 5.636m12.728 12.728A9 9 0 0 1 5.636 5.636m12.728 12.728L5.636 5.636"
          />
        </svg>
      </div>
      <!-- The banner's headline is its heading: this section had none, and
           the styled <p> was flagged by axe DevTools (p-as-heading). -->
      <h2
        class="text-2xl sm:text-4xl font-black uppercase tracking-[0.15em] text-red-300 leading-tight mb-3"
      >
        No AI is used.
      </h2>
      <p
        class="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto"
      >
        Your file is <strong>never</strong> sent to <strong>ChatGPT</strong>,
        <strong>Claude</strong>, <strong>Gemini</strong>, <strong>Copilot</strong>, or any other
        artificial-intelligence service — from any provider, in any version. No machine-learning
        model is loaded on this server. The tool uses rule-based, deterministic, open-source
        software exclusively. See § 4 below for the complete exclusion list.
      </p>
    </section>

    <!-- Infographic stats grid -->
    <section>
      <h2 class="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 text-center">
        Key facts at a glance
      </h2>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4">
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            0
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">
            Files retained after processing
          </p>
        </div>
        <div
          v-if="remediationEnabled"
          class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4"
        >
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            ≤30 min
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">
            Maximum remediation-output retention
          </p>
        </div>
        <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4">
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            0
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">AI services contacted</p>
        </div>
        <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4">
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            0
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">
            Documents sent to third parties
          </p>
        </div>
        <div
          v-if="remediationEnabled"
          class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4"
        >
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            100%
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">
            Of repaired files: deletion checked on disk (fs.stat)
          </p>
        </div>
        <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4">
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            7 yr
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">
            Remediation audit-trail retention (configurable)
          </p>
        </div>
        <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4">
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            100%
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">Open-source toolchain</p>
        </div>
        <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4">
          <div class="text-3xl sm:text-4xl font-black text-[var(--accent-green)] leading-none mb-2">
            6
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-tight">
            Open-source tools (qpdf · pdfjs · JSZip · fast-xml-parser · ODL · veraPDF)
          </p>
        </div>
      </div>
    </section>

    <!-- Table of contents -->
    <section class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 sm:p-6">
      <h2 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">
        Contents
      </h2>
      <ol class="space-y-1 text-sm text-[var(--text-secondary)]">
        <li>
          <a href="#scope" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >1. Scope &amp; applicable systems</a
          >
        </li>
        <li>
          <a href="#audit-flow" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >2. Audit pipeline — how files are handled when you click "Audit"</a
          >
        </li>
        <li>
          <a href="#remediation-flow" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >3. Remediation pipeline (optional) — how a PDF is handled during a repair</a
          >
        </li>
        <li>
          <a href="#ai" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >4. AI usage statement (none)</a
          >
        </li>
        <li>
          <a href="#tools" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >5. The open-source toolchain (qpdf · pdfjs · JSZip · fast-xml-parser · OpenDataLoader ·
            veraPDF)</a
          >
        </li>
        <li>
          <a href="#audit-trail" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >6. Lifecycle audit trail (the auditor's evidence)</a
          >
        </li>
        <li>
          <a href="#retention-table" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >7. Retention periods by data category</a
          >
        </li>
        <li>
          <a href="#backups-explained" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >7a. Why anything is backed up when documents aren't stored</a
          >
        </li>
        <li>
          <a href="#stored" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >8. What is and isn't stored</a
          >
        </li>
        <li>
          <a href="#storage-verification" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >8a. Storage verification — the evidence for § 8 (re-verified 2026-11-30)</a
          >
        </li>
        <li>
          <a href="#safeguards" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >9. Security &amp; technical safeguards</a
          >
        </li>
        <li>
          <a href="#security-audits" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >10. Security audit history (newest entry; the full record is on its own page)</a
          >
        </li>
        <li>
          <a href="#inspect" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >11. Right to inspect &amp; verify</a
          >
        </li>
        <li>
          <a href="#standards" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >12. Standards &amp; compliance alignment</a
          >
        </li>
        <li>
          <a href="#glossary" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >13. Glossary of technical terms</a
          >
        </li>
        <li>
          <a href="#change-log" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >14. Change log for this policy</a
          >
        </li>
        <li>
          <a href="#contact" class="text-[var(--link)] hover:text-[var(--link-hover)]"
            >15. Contact &amp; questions</a
          >
        </li>
      </ol>
    </section>

    <DataRetentionSection01Scope />

    <DataRetentionSection02AuditFlow />

    <DataRetentionSection03RemediationFlow />

    <DataRetentionSection04Ai />

    <DataRetentionSection05Tools />

    <DataRetentionSection06AuditTrail />

    <DataRetentionSection07RetentionTable />

    <DataRetentionSection08Stored />

    <DataRetentionSection08aStorageVerification />

    <DataRetentionSection09Safeguards />

    <DataRetentionSection10SecurityAudits />

    <DataRetentionSection11Inspect />

    <DataRetentionSection12Standards />

    <DataRetentionSection13Glossary />

    <DataRetentionSection14ChangeLog />

    <!-- Related documents (linked source-of-truth references) -->
    <section class="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 sm:p-6">
      <h2 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-4">
        Related documents & source code
      </h2>
      <p class="text-sm text-[var(--text-secondary)] mb-4 leading-relaxed">
        Every claim in this policy is verifiable against publicly-available source code and
        documentation. Audit it yourself:
      </p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="https://github.com/ICJIA/file-accessibility-audit"
          target="_blank"
          rel="noopener noreferrer"
          class="rounded-lg border border-[var(--border)] bg-[var(--surface-deep)] p-4 hover:border-blue-700/40 transition-colors"
        >
          <div class="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Source code
          </div>
          <div class="text-sm font-semibold text-[var(--text-heading)]">
            github.com/ICJIA/file-accessibility-audit
          </div>
          <p class="text-xs text-[var(--text-muted)] mt-1">
            The complete TypeScript / Vue source for the API, web UI, and remediation worker. All
            claims here are verifiable against this repository.
          </p>
        </a>
        <a
          href="https://github.com/ICJIA/file-accessibility-audit/blob/main/CHANGELOG.md"
          target="_blank"
          rel="noopener noreferrer"
          class="rounded-lg border border-[var(--border)] bg-[var(--surface-deep)] p-4 hover:border-blue-700/40 transition-colors"
        >
          <div class="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Changelog
          </div>
          <div class="text-sm font-semibold text-[var(--text-heading)]">CHANGELOG.md</div>
          <p class="text-xs text-[var(--text-muted)] mt-1">
            Version history of every behavior change, including the introduction of the
            auto-remediation feature in v1.18.0.
          </p>
        </a>
        <a
          href="https://github.com/ICJIA/file-accessibility-audit/blob/main/README.md"
          target="_blank"
          rel="noopener noreferrer"
          class="rounded-lg border border-[var(--border)] bg-[var(--surface-deep)] p-4 hover:border-blue-700/40 transition-colors"
        >
          <div class="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Project README
          </div>
          <div class="text-sm font-semibold text-[var(--text-heading)]">README.md</div>
          <p class="text-xs text-[var(--text-muted)] mt-1">
            Feature overview, quick-start instructions, and the per-release security-audit log.
          </p>
        </a>
        <a
          href="https://github.com/ICJIA/file-accessibility-audit/blob/main/docs/archive/pdf-remediation-integration-plan.md"
          target="_blank"
          rel="noopener noreferrer"
          class="rounded-lg border border-[var(--border)] bg-[var(--surface-deep)] p-4 hover:border-blue-700/40 transition-colors"
        >
          <div class="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Integration plan
          </div>
          <div class="text-sm font-semibold text-[var(--text-heading)]">
            pdf-remediation-integration-plan.md
          </div>
          <p class="text-xs text-[var(--text-muted)] mt-1">
            Full architectural spec for the auto-remediation feature including threat model and the
            per-event audit-trail design.
          </p>
        </a>
        <a
          href="https://github.com/ICJIA/file-accessibility-audit/blob/main/docs/archive/spike-remediation-results.md"
          target="_blank"
          rel="noopener noreferrer"
          class="rounded-lg border border-[var(--border)] bg-[var(--surface-deep)] p-4 hover:border-blue-700/40 transition-colors"
        >
          <div class="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Feasibility spike
          </div>
          <div class="text-sm font-semibold text-[var(--text-heading)]">
            spike-remediation-results.md
          </div>
          <p class="text-xs text-[var(--text-muted)] mt-1">
            Results from testing OpenDataLoader against 12 representative ICJIA-style PDFs.
            Documents the rationale for the qpdf preprocessing step.
          </p>
        </a>
        <a
          href="https://github.com/ICJIA/file-accessibility-audit/blob/main/docs/archive/pdf-remediation-alt-text-walkthrough-spec.md"
          target="_blank"
          rel="noopener noreferrer"
          class="rounded-lg border border-[var(--border)] bg-[var(--surface-deep)] p-4 hover:border-blue-700/40 transition-colors"
        >
          <div class="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Alt-text walkthrough spec
          </div>
          <div class="text-sm font-semibold text-[var(--text-heading)]">
            pdf-remediation-alt-text-walkthrough-spec.md
          </div>
          <p class="text-xs text-[var(--text-muted)] mt-1">
            Design spec for the planned Phase 1 follow-on feature (interactive, AI-free alt-text
            authoring).
          </p>
        </a>
      </div>
    </section>

    <DataRetentionSection15Contact />
  </div>
</template>
