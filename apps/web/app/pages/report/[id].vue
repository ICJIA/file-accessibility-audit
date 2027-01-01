<template>
  <div class="min-h-screen bg-[var(--surface-body)] text-[var(--text-primary)]">
    <main class="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-10">
      <!-- Loading -->
      <div v-if="pending" class="text-center py-20" role="status">
        <div
          aria-hidden="true"
          class="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"
        />
        <p class="text-[var(--text-muted)]">Loading report...</p>
      </div>

      <!-- Error -->
      <div v-else-if="error || unreadable" class="text-center py-20">
        <div
          class="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-4"
        >
          <span class="text-3xl" aria-hidden="true">!</span>
        </div>
        <!-- <h1>, not <h2>: in this state it is the only heading on the page,
             and a page whose outline starts at level 2 has no top. -->
        <h1 class="text-xl font-semibold text-[var(--status-error)] mb-2">Report Not Available</h1>
        <p class="text-[var(--text-muted)] text-sm">{{ errorMessage }}</p>
        <p class="text-[var(--text-muted)] text-sm mt-2">
          If someone sent you this link, ask them for a new one.
        </p>
        <p class="mt-6">
          <NuxtLink to="/" class="pk-btn pk-btn-brand">Go to the home page</NuxtLink>
        </p>
      </div>

      <!-- Report -->
      <div v-else-if="data">
        <!-- Report content — the exact subtree the HTML export snapshots, so
             the download is identical to this shared view. -->
        <div data-report-content>
          <!-- Prominent filename banner — leaves no doubt which file this
             shared report (and its PDF print) refers to -->
          <ReportFileBanner
            v-if="viewMode !== 'visual'"
            :filename="data.report.filename"
            :page-count="data.report.pageCount"
            :is-scanned="data.report.isScanned"
            :file-type="data.report.fileType"
            :content-hash="data.report.contentHash"
            class="mb-6"
          />
          <!-- Header -->
          <div class="text-center mb-8">
            <!-- The theme button stays a small right-aligned control; the
                 view chooser is now full width below it. -->
            <!-- data-export-exclude: this row sits inside data-report-content,
                 so without it the HTML download carried a theme button that
                 could do nothing in a file with no script. -->
            <div data-export-exclude class="flex justify-end items-center gap-2 mb-4">
              <button
                type="button"
                class="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                :aria-label="
                  shownScheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
                "
                @click="toggleColorMode"
              >
                <svg
                  v-if="shownScheme === 'dark'"
                  class="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="2"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
                  />
                </svg>
                <svg
                  v-else
                  class="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="2"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
                  />
                </svg>
              </button>
            </div>
            <div v-if="viewMode !== 'visual'" class="mb-6">
              <ReportViewToggle :model-value="viewMode" @update:model-value="switchView" />
            </div>
            <h1 class="text-xl sm:text-2xl font-bold mb-1">
              {{ appName.replace("Audit", "Report") }}
            </h1>
            <p class="text-sm text-[var(--text-secondary)] mt-2">
              <a
                :href="auditUrl"
                class="text-[var(--link)] hover:text-[var(--link-hover)] underline transition-colors"
                >{{ appName }}</a
              >
            </p>
            <p class="text-sm text-[var(--text-secondary)] mt-2">
              <!-- The API (GET /api/reports/:id) never returns who shared a
                 report — the sharer's email is PII and is intentionally
                 dropped server-side (see apps/api/src/routes/reports.ts) —
                 so this has always rendered as "Shared on" unconditionally. -->
              Shared on {{ formatDate(data.createdAt) }}
            </p>
            <p class="text-xs text-[var(--text-muted)] mt-1">
              Shareable links expire after 365 days
            </p>
          </div>

          <!-- VISUAL VIEW -->
          <ReportVisualView
            v-if="viewMode === 'visual'"
            tour
            :result="data.report"
            :analyzed-at="data.createdAt"
            :verapdf-url="String(config.public.verapdfUrl ?? '')"
          >
            <!-- In the Visual view the banner heads the summary column, beside
                 the grade block; the Detailed view keeps it above. -->
            <template #download><ReportDownloadTop :result="data.report" /></template>
            <template #actions>
              <div data-export-exclude>
                <ReportViewToggle
                  compact
                  :model-value="viewMode"
                  @update:model-value="switchView"
                />
              </div>
            </template>
            <template #banner>
              <ReportFileBanner
                compact
                :filename="data.report.filename"
                :page-count="data.report.pageCount"
                :is-scanned="data.report.isScanned"
                :file-type="data.report.fileType"
                :content-hash="data.report.contentHash"
              />
            </template>
          </ReportVisualView>

          <!-- DETAILED VIEW -->
          <div v-else class="mx-auto max-w-4xl">
            <!-- Score Hero -->
            <div
              class="text-center mb-8 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-4 sm:p-8"
            >
              <ScoreCard
                :result="data.report"
                :show-filename="false"
                :show-pdf-ua-signals="false"
                :link-manual-review="true"
                :heading-level="2"
              />
            </div>
            <ReportDownloadTop :result="data.report" class="mb-8" />

            <!-- BLOCKING information first. The PDF/UA panel below can show a
             green "Pass" on a document that still has Critical WCAG failures
             — they answer different questions, and only these decide whether
             the document is publishable. Ordered above the informational
             panels so a reader (especially a non-technical one) cannot read a
             machine-check pass as "done" before ever seeing what blocks
             publication. Do not move these below PdfUaVerdict; the ordering
             is pinned by app/__tests__/reportSectionOrder.test.ts. -->
            <ReportActionBanner
              v-if="data?.report?.categories"
              :categories="data.report.categories"
              :conformance="data.report.conformance"
              :file-type="data.report.fileType"
              class="mb-4"
            />

            <IssuesSummary
              v-if="data?.report?.categories"
              :categories="data.report.categories"
              class="mb-8"
            />

            <!-- Best practices — reported, never scored. Mirrors the Visual
                 view's reading order: obligations, then the optional work,
                 then what only a person can judge. Deliberately NOT in
                 ReportContent: TechnicalReport embeds that inside
                 ReportVisualView, so a section placed there would render
                 twice on one page in the Visual view. -->
            <BestPracticesSection
              v-if="data?.report?.categories"
              :result="data.report"
              :analyzed-at="data.createdAt"
              class="mb-8"
            />

            <!-- IssuesSummary is v-if="rows.length", so a document with no
                 findings rendered nothing at all here — leaving "where are the
                 findings?" as the reader's honest reaction. This answers it:
                 there are none, and here is what a person still has to judge. -->
            <ManualReviewCard
              v-if="data?.report?.categories"
              :categories="data.report.categories"
              :conformance="data.report.conformance"
              :file-type="data.report.fileType"
              :wcag-verdict="data.report.wcagVerdict"
              class="mb-8 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 sm:p-6"
            />

            <!-- Same printable plan the Visual view offers. Someone reading the
                 detailed report is just as likely to be the person who has to go
                 and make the fixes. -->
            <PrintPlanButton :result="data.report" :analyzed-at="data.createdAt" class="mb-8" />

            <!-- PDF/UA-1 signals (ISO 14289-1) — INFORMATIONAL. Lifted out of
             ScoreCard (which rendered it at the very top of the report, above
             the blocking issues) so conformance-flavoured markers can no longer
             be mistaken for a clean bill of health. Grouped here with the
             veraPDF verdict: both are PDF/UA, both are secondary to the WCAG
             issues above. -->
            <PdfUaSignalsCard
              v-if="data.report?.pdfUa"
              :signals="data.report.pdfUa"
              :categories="data.report?.categories"
              class="max-w-2xl mx-auto mb-6"
            />

            <!-- PDF/UA-1 machine-check verdict (veraPDF) — INFORMATIONAL, and
             deliberately below the blocking issues above: a "Pass" here does
             not mean the document is publishable, only that the formal
             machine-checkable PDF/UA-1 rules were met. Rendered for EVERY
             stored PDF report (v1.91.0): when the stored report carries no
             verdict — veraPDF didn't run, or the report predates the field —
             the component shows an explicit "did not run" disclosure instead
             of silently hiding. Absence must never read as a pass. -->
            <PdfUaVerdict
              v-if="data.report?.fileType === 'pdf'"
              :verdict="data.report.pdfUaVerdict ?? null"
              :grade="data.report?.grade"
              :categories="data.report?.categories"
              :verapdf-url="String(config.public.verapdfUrl ?? '')"
              class="mb-6"
            />
            <!-- v1.97.0: veraPDF's WCAG 2.2 second opinion; renders nothing
                 when the field is absent (pre-v1.97.0 stored reports). -->
            <WcagMachineChecks
              v-if="data.report?.fileType === 'pdf'"
              :verdict="data.report.wcagVerdict"
              :verapdf-url="String(config.public.verapdfUrl ?? '')"
              class="mb-6"
            />

            <!-- The report's findings regrouped under the Matterhorn
             Protocol's 31 checkpoints (v1.93.0). Collapsed by default;
             self-hides for non-PDF reports and category-less page-audit
             rows. Never a second score. -->
            <MatterhornReportPanel v-if="data.report" :result="data.report" class="mb-6" />

            <!-- Scanned warning -->
            <div
              v-if="data.report.isScanned"
              class="mb-6 rounded-xl bg-orange-500/10 border border-orange-500/30 p-4"
            >
              <p class="text-[var(--status-warning-orange)] font-medium text-sm">
                This PDF appears to be a scanned image. Screen readers cannot access its content.
                OCR and full remediation are required.
              </p>
            </div>

            <!-- Warnings -->
            <div
              v-if="data.report.warnings?.length"
              class="mb-6 rounded-xl bg-yellow-500/10 border border-yellow-500/20 p-4"
            >
              <p
                v-for="w in data.report.warnings"
                :key="w"
                class="text-[var(--status-warning-yellow)] text-sm"
              >
                {{ w }}
              </p>
            </div>

            <MethodologyCard :file-type="data.report.fileType" />

            <ReportContent :result="data.report" :analyzed-at="data.createdAt" />
          </div>
        </div>
        <!-- /report content -->

        <!-- Downloads + CTA -->
        <div
          id="export-section"
          class="print-hide scroll-mt-6 mt-8 text-center rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-6"
        >
          <div class="flex flex-col items-center gap-3">
            <p class="text-xs text-[var(--text-secondary)] uppercase tracking-wide font-medium">
              Download Report
            </p>
            <ReportDownloadBar :result="data.report" variant="compact" />
            <p class="text-xs text-[var(--text-muted)]">
              Text, HTML, and Markdown for reading; PDF via your browser's print dialog; JSON for
              LLMs.
            </p>
          </div>
          <div class="mt-4 pt-4 border-t border-[var(--border-subtle)]">
            <p class="text-sm text-[var(--text-muted)] mb-3">Want to audit your own document?</p>
            <a
              :href="auditUrl"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--brand)] hover:bg-cobalt-600 text-white text-sm font-semibold transition-colors"
            >
              <svg
                class="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
                />
              </svg>
              Audit Your Document
            </a>
          </div>
        </div>

        <!-- Footer -->
        <div class="mt-6 pt-6 border-t border-[var(--border)] text-center">
          <p class="text-xs text-[var(--text-muted)]">
            Report generated by
            <a
              :href="auditUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="text-[var(--link)] hover:text-[var(--link-hover)] underline"
              >{{ appName }}</a
            >
            — {{ formatDate(data.createdAt) }}
          </p>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import ReportActionBanner from "~/components/ReportActionBanner.vue";
import IssuesSummary from "~/components/IssuesSummary.vue";
import ReportFileBanner from "~/components/ReportFileBanner.vue";
import MethodologyCard from "~/components/MethodologyCard.vue";
import ReportDownloadBar from "~/components/ReportDownloadBar.vue";
import ReportDownloadTop from "~/components/ReportDownloadTop.vue";
import ReportVisualView from "~/components/ReportVisualView.vue";
import MatterhornReportPanel from "~/components/MatterhornReportPanel.vue";
import ReportViewToggle from "~/components/ReportViewToggle.vue";
import type { AnalysisResult } from "@file-audit/shared";
import {
  REPORT_UNREADABLE_MESSAGE,
  sharedReportDate,
  sharedReportErrorMessage,
  sharedReportErrorStatus,
  sharedReportHead,
  storedTimeToIso,
} from "~/utils/sharedReportHead";
import { isDocumentReport, isPageReport } from "~/utils/storedReportShape";
import { useTokenColors } from "~/composables/useTokenColors";

definePageMeta({ layout: false });

const route = useRoute();
const id = route.params.id as string;
const config = useRuntimeConfig();
const auditUrl = config.public.siteUrl as string;
const appName = config.public.appName as string;
const colorMode = useColorMode();
// What the theme button SHOWS. On a hydrating render this is the server's
// default theme, then the reader's saved theme once mounted: read straight
// from colorMode it showed the wrong icon and label to a reader on the
// non-default theme (the same fix as layouts/default.vue).
const { scheme: shownScheme } = useTokenColors();
const { mode: viewMode, setMode: setViewMode } = useReportView();
// Switching view replaces the control that was just pressed (the Visual view
// carries its own compact switch in the report hero), so put keyboard focus
// back on the pressed option of whichever switch is now on the page.
async function switchView(mode: Parameters<typeof setViewMode>[0]) {
  setViewMode(mode);
  await nextTick();
  document.querySelector<HTMLElement>('[data-view-toggle] button[aria-pressed="true"]')?.focus();
}

function toggleColorMode() {
  colorMode.preference = colorMode.value === "dark" ? "light" : "dark";
}

// Mirrors the res.json() shape built in apps/api/src/routes/reports.ts (GET
// /api/reports/:id) — a plain Express handler proxied through, not a Nitro
// server route, so Nuxt can't infer this from the URL. `report` is whatever
// was originally POSTed (see sanitizeStoredReport), which in practice is
// always an AnalysisResult; `sharedBy` is never sent (PII — see that route).
interface SharedReportResponse {
  report: AnalysisResult;
  createdAt: string;
  expiresAt: string;
}

const {
  data: fetched,
  pending,
  error,
} = await useFetch<SharedReportResponse>(
  // Encoded: the id comes from the address bar, and an unencoded "../" in it
  // would make this request a different API path.
  `/api/reports/${encodeURIComponent(String(id))}`,
);

// A stored row can hold a web-page audit (it belongs to /page-report/) or,
// if it was saved before v1.168.0, JSON of any shape. Neither is handed to the
// report components: the first rendered "undefined pages ·", the second threw
// in the middle of the render and the reader got a 500 page with the raw
// exception. Checked once, here, before anything is drawn.
const storedKind = computed<"document" | "page" | "unreadable" | null>(() => {
  const stored: unknown = fetched.value?.report;
  if (!fetched.value) return null;
  if (isDocumentReport(stored)) return "document";
  return isPageReport(stored) ? "page" : "unreadable";
});
// A web-page report opened under /report/ goes to the page that can show it.
if (storedKind.value === "page") {
  await navigateTo(`/page-report/${encodeURIComponent(String(id))}`, {
    redirectCode: 302,
    replace: true,
  });
}
const unreadable = computed(() => storedKind.value !== null && storedKind.value !== "document");
// What the template renders: the fetched report only when it is a document
// report. In every other case it is null and the "not available" state shows.
// The two timestamps are made unambiguous on the way in (storedTimeToIso):
// every component below that reads them then agrees with the server.
const data = computed(() =>
  storedKind.value === "document" && fetched.value
    ? {
        ...fetched.value,
        createdAt: storedTimeToIso(fetched.value.createdAt),
        expiresAt: storedTimeToIso(fetched.value.expiresAt),
      }
    : null,
);

// This page is server-rendered (the fetch above is awaited in setup), so a
// report that does not exist or has expired can and should answer with the
// real status instead of "200 OK" around an error message. Server only: on
// the client there is no response left to set a status on.
if (import.meta.server) {
  const httpStatus = sharedReportErrorStatus(error.value);
  const event = httpStatus ? useRequestEvent() : undefined;
  if (httpStatus && event) setResponseStatus(event, httpStatus);
  // A report that cannot be shown is "not found" to whoever asked for it.
  if (!httpStatus && unreadable.value) {
    const e = useRequestEvent();
    if (e) setResponseStatus(e, 404);
  }
}

// The filename is user-supplied. It is sanitised when the report is stored,
// and it reaches the document only as text through useHead, which escapes it.
const headTitle = computed(() => {
  const name = data.value?.report?.filename;
  if (name) return `Accessibility report: ${name}`;
  return error.value || unreadable.value ? "Report not available" : "Accessibility report";
});
useHead(() => sharedReportHead(headTitle.value, `${auditUrl}/report/${encodeURIComponent(id)}`));

const errorMessage = computed(() =>
  error.value ? sharedReportErrorMessage(error.value) : REPORT_UNREADABLE_MESSAGE,
);

// UTC (and labelled as UTC) for the server render and the first browser
// render; the reader's own time zone once the page has mounted. See
// sharedReportDate for why.
const hydrated = ref(false);
onMounted(() => {
  hydrated.value = true;
});
function formatDate(dateStr: string): string {
  return sharedReportDate(dateStr, hydrated.value);
}
</script>
