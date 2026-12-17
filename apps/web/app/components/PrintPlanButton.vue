<template>
  <div v-if="hasSomethingToPrint" class="w-full flex flex-col gap-3" data-export-exclude>
    <!-- A card with a heading, not a heading-shaped button (axe DevTools
         heading-markup, 2026-11-26): the title is an h3 holding the button,
         and the button's ::after stretches over the whole card so all of it
         stays clickable. The blurb describes the button. Two cards since
         2026-12-03: the action steps, and the personal checklist. -->
    <div
      v-for="card in cards"
      :key="card.testid"
      class="group relative flex w-full items-center gap-4 border-2 border-[var(--text-heading)] bg-transparent px-5 py-4 text-left transition-colors hover:bg-[var(--surface-hover)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--link)]"
    >
      <span
        class="shrink-0 flex h-12 w-12 items-center justify-center bg-[var(--text-heading)] text-[var(--surface-body)]"
        aria-hidden="true"
      >
        <svg
          v-if="card.icon === 'print'"
          class="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M6 9V3h12v6" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" rx="1" />
        </svg>
        <svg
          v-else
          class="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="3" y="4" width="5" height="5" rx="0.5" />
          <path d="M4.5 6.5l1 1 2-2" />
          <path d="M11 6.5h10" />
          <rect x="3" y="14" width="5" height="5" rx="0.5" />
          <path d="M11 16.5h10" />
        </svg>
      </span>
      <div class="min-w-0">
        <h3 class="m-0 text-base font-bold tracking-normal text-[var(--text-heading)]">
          <button
            type="button"
            :data-testid="card.testid"
            class="text-left cursor-pointer after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            :aria-describedby="card.blurbId"
            @click="card.open"
          >
            {{ card.title }}
          </button>
        </h3>
        <span
          :id="card.blurbId"
          class="mt-0.5 block text-sm text-[var(--text-secondary)] leading-snug"
        >
          {{ card.blurb }}
        </span>
      </div>
      <span
        class="ml-auto shrink-0 text-xs font-semibold uppercase tracking-wider text-[var(--text-heading)]"
        aria-hidden="true"
        >Open ↗</span
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import { buildPrintablePlan, openPrintablePlan } from "~/utils/printablePlan";
import { buildHandChecklist } from "~/utils/handChecklist";
import { beyondWcag21 } from "~/utils/beyondWcag21";
import { manualChecks, withVeraContrast } from "~/utils/manualReview";
import { buildActionPlan, publicationVerdict } from "~/utils/actionPlan";
import { useWcag } from "~/composables/useWcag";
import { fileTypeLabel } from "~/utils/reportBanner";
import { emptyPlanSentence, publicationStatus } from "~/utils/publicationStatus";
import { evaluateBestPractices, bestPracticeBacklog } from "~/utils/bestPractices";

const wcag = useWcag();

// The workflow this tool serves is: drop a file, get a grade, get fixes. That
// last step meant keeping a browser tab open while working in Word or
// Acrobat. The fix steps are exactly the part someone needs NEXT TO the
// document rather than behind it — so they get a page to print, save as PDF,
// or hand to whoever actually edits the file.
//
// Big and unmissable on purpose: the small right-aligned view toggle taught us
// that a control non-technical readers need cannot be a hint.
// withDefaults, not a bare optional: Vue casts an ABSENT Boolean prop to
// false, so `includeBestPractices === false` would have been true on every
// page that does not pass it — the shared report's printout lost its best
// practices while the remediation page (which passes false) looked fine.
// Caught by printablePlan.test "renders when best practices are the only
// thing left to print".
const props = withDefaults(
  defineProps<{
    result: {
      filename?: string;
      grade?: string | null;
      overallScore?: number | null;
      fileType?: string | null;
      /** Read by the best-practices catalog (bestPractices/types.ts) to size
       *  page-count-gated practices such as whether bookmarks are expected. */
      pageCount?: number;
      categories?: Array<{
        id?: string;
        label?: string;
        score?: number | null;
        severity?: string | null;
        /** Widened 2026-08-30: the best-practices catalog reads each
         *  category's findings — without this the catalog has no input and
         *  evaluateBestPractices returns nothing. The full CategoryResult is
         *  already passed at runtime; this only makes the type honest. */
        findings?: string[];
      }>;
      conformance?: {
        /** Read by the publish verdict: "fail" / "incomplete" block a pass. */
        status?: string;
        notAssessed?: Array<{ sc: string; name: string; level: string; url?: string }>;
        /** Failing criteria — a plan step cites the ones for its own
         *  category instead of the category map's full related list. */
        failures?: Array<{ sc?: string; name?: string; category?: string }>;
      } | null;
      /** Stored PDF document info; `creator` picks the InDesign-aware source
       *  steps. Absent on OOXML reports and old stored PDFs. */
      pdfMetadata?: { creator?: string | null } | null;
    } | null;
    /** Overrides for the remediation page, which is printing a different thing:
     *  what is STILL wrong after the automatic fixes ran. */
    heading?: string;
    intro?: string;
    /** Print the source URL in the header. Off for remediation: that job page
     *  expires, and it is not somewhere the reader should return to — the file
     *  has already been remediated, and the page cannot show the original
     *  audit either. A dead link on a printout is worse than no link. */
    showUrl?: boolean;
    /** The shared row's createdAt on /report/[id]; absent for a live analysis. */
    analyzedAt?: string | null;
    /** The remediation page prints "What still needs fixing" — a best-practice
     *  row reading "Already done" under that heading would read as an unfixed
     *  defect, so it opts out. Default true. */
    includeBestPractices?: boolean;
  }>(),
  // Every optional prop needs an explicit default once withDefaults is in
  // play, or vue/require-default-prop warns on the ones that lack one.
  { includeBestPractices: true, heading: undefined, intro: undefined, analyzedAt: undefined },
);

const categories = computed(() => props.result?.categories ?? []);
const steps = computed(() =>
  buildActionPlan(
    categories.value,
    props.result?.fileType,
    props.result?.pdfMetadata?.creator,
    props.result?.conformance,
  ),
);
// The shared publish decision: with no steps, the printout may only say the
// document passed when this agrees.
const pubStatus = computed(() => publicationStatus(categories.value, props.result?.conformance));
const checks = computed(() => manualChecks(categories.value, props.result?.fileType));
// veraPDF's contrast rule can see what the 1.4.3 "not assessed" row cannot;
// the printout says so exactly as the on-screen card does (2026-09-02).
const notAssessed = computed(() =>
  withVeraContrast(
    props.result?.conformance?.notAssessed ?? [],
    (props.result as { wcagVerdict?: Parameters<typeof withVeraContrast>[1] } | null)
      ?.wcagVerdict ?? null,
  ),
);
// Printed under their own heading, and in no count (utils/beyondWcag21.ts).
const beyond21 = computed(() => beyondWcag21(props.result?.conformance));
// evaluateBestPractices narrows `unknown` itself and never throws (a
// page-audit row, a null result, or a forged stored report all resolve to
// an empty list) — see bestPractices/types.ts's own doctrine comment.
const bestPractices = computed(() =>
  props.includeBestPractices === false
    ? []
    : evaluateBestPractices(props.result, undefined, { analyzedAt: props.analyzedAt }),
);

// A document whose only remaining items are best practices must still
// print — otherwise a page-audit row with nothing but optional best
// practices would show no button at all.
const hasSomethingToPrint = computed(
  () =>
    steps.value.length > 0 ||
    checks.value.length > 0 ||
    notAssessed.value.length > 0 ||
    bestPractices.value.length > 0,
);

const blurbId = useId();
const checklistBlurbId = useId();

// The checks only a person can make, as a page to tick and sign (2026-12-03).
const checklistCount = computed(() => checks.value.length + notAssessed.value.length);
function openChecklist(): void {
  openPrintablePlan(
    buildHandChecklist({
      filename: props.result?.filename || "document",
      fileTypeLabel: props.result?.fileType ? fileTypeLabel(props.result.fileType) : null,
      manualChecks: checks.value,
      notAssessed: notAssessed.value,
      beyond21: beyond21.value,
      reportUrl:
        props.showUrl !== false && typeof window !== "undefined" ? window.location.href : null,
    }),
  );
}

const cards = computed(() => [
  {
    testid: "print-plan",
    icon: "print",
    title: "Printer-friendly action steps",
    blurb: blurb.value,
    blurbId,
    open: openPlan,
  },
  ...(checklistCount.value > 0
    ? [
        {
          testid: "print-checklist",
          icon: "list",
          title: "Personal checklist",
          blurb: `Opens in a new tab: the ${checklistCount.value} check${checklistCount.value === 1 ? "" : "s"} only a person can make on this document, each with a box to tick, room for notes, and a place to sign. Print it, or tick it on screen first.`,
          blurbId: checklistBlurbId,
          open: openChecklist,
        },
      ]
    : []),
]);
const blurb = computed(() => {
  const n = steps.value.length;
  // Countless on purpose: the catalog's row count is a constant per format
  // and would count rows the printout labels "Does not apply".
  const bpBit =
    bestPractices.value.length > 0
      ? " It also lists the best practices for this file type, each with its own status — none affect the grade."
      : "";
  if (n === 0)
    return `Opens in a new tab: the checks a person still needs to make.${bpBit} Print or save as PDF.`;
  // Only a PDF has two routes (the source document, or Acrobat). A Word,
  // PowerPoint or Excel file IS the source document — its plan has no Acrobat
  // steps, so promising them sent people looking for a section that is not
  // there (2026-11-12).
  const ft = props.result?.fileType;
  const where =
    ft === "docx" || ft === "pptx" || ft === "xlsx"
      ? `for ${fileTypeLabel(ft)}`
      : "for both the source document and Acrobat";
  return (
    `Opens in a new tab: ${n} fix${n === 1 ? "" : "es"} with step-by-step instructions ${where}, ` +
    `plus the checks only a person can make.${bpBit} Print or save as PDF.`
  );
});

function openPlan(): void {
  openPrintablePlan(
    buildPrintablePlan({
      filename: props.result?.filename || "document",
      grade: props.result?.grade ?? null,
      score: props.result?.overallScore ?? null,
      verdict: categories.value.length
        ? publicationVerdict(categories.value, props.result?.conformance).text
        : null,
      steps: steps.value,
      emptyPlanText: pubStatus.value.mayClaimPass ? null : emptyPlanSentence(pubStatus.value),
      bestPractices: bestPractices.value,
      bestPracticeBacklog:
        props.includeBestPractices === false
          ? undefined
          : bestPracticeBacklog(props.result, undefined, { analyzedAt: props.analyzedAt }),
      manualChecks: checks.value,
      notAssessed: notAssessed.value,
      beyond21: beyond21.value,
      reportUrl:
        props.showUrl !== false && typeof window !== "undefined" ? window.location.href : null,
      heading: props.heading,
      intro: props.intro,
      // Real links to the W3C rules: clickable in the tab, and the print
      // stylesheet writes each address out in full for typing from paper.
      understandingUrl: wcag.understandingUrl,
      wcagQuickref: wcag.quickref,
      wcagLabel: wcag.label,
    }),
  );
}
</script>
