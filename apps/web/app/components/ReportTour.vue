<template>
  <div class="contents">
    <button
      ref="opener"
      type="button"
      class="pk-btn"
      data-testid="report-tour-start"
      @click="begin"
    >
      <slot>Show me around</slot>
    </button>

    <Teleport v-if="tour.open.value && frame" to="body">
      <!-- One element dims the page and frames the section: the frame is placed
           on the page itself, so it scrolls with what it frames, and its very
           wide shadow is the dimming. Nothing in the report is touched. -->
      <div
        class="report-tour-frame print-hide"
        data-testid="report-tour-frame"
        aria-hidden="true"
        :style="frame"
      />
    </Teleport>

    <UPopover
      :open="tour.open.value"
      modal
      :reference="tour.reference.value"
      :content="content"
      :ui="{ content: 'report-tour-content print-hide' }"
      @update:open="(open: boolean) => !open && close()"
    >
      <template #content>
        <!-- Keyed by step: each stop is a new element that takes focus, so a
             screen reader reads its title, its place in the tour and its text
             once, with no live region repeating them. -->
        <div
          v-if="step"
          :key="step.id"
          ref="card"
          role="group"
          tabindex="-1"
          class="report-tour-card"
          data-testid="report-tour-card"
          aria-labelledby="report-tour-title report-tour-count"
          aria-describedby="report-tour-body"
          @keydown.shift.tab.self.prevent="toLastButton"
        >
          <div class="flex items-center justify-between gap-4">
            <h2 id="report-tour-title" class="report-tour-title">{{ step.title }}</h2>
            <p id="report-tour-count" class="report-tour-count">
              <span class="sr-only">Stop {{ tour.index.value + 1 }} of {{ tour.total.value }}</span>
              <span aria-hidden="true">{{ tour.index.value + 1 }} / {{ tour.total.value }}</span>
            </p>
          </div>
          <p id="report-tour-body" class="report-tour-body">{{ step.body }}</p>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button type="button" class="report-tour-btn" @click="close">Skip tour</button>
            <div class="ml-auto flex gap-2">
              <button
                v-if="tour.hasPrev.value"
                type="button"
                class="report-tour-btn report-tour-btn-back"
                @click="tour.prev()"
              >
                <span aria-hidden="true">←</span> Back
              </button>
              <button
                type="button"
                class="report-tour-btn report-tour-btn-next"
                @click="tour.hasNext.value ? tour.next() : finish()"
              >
                <template v-if="tour.hasNext.value"
                  >Next <span aria-hidden="true">→</span></template
                >
                <template v-else>Finish</template>
              </button>
            </div>
          </div>
        </div>
      </template>
    </UPopover>
  </div>
</template>

<script setup lang="ts">
/**
 * The guided tour of the report on this page, the reader's own or the sample.
 * It starts from its own button, and on the sample page also from a link that
 * asks for it (`autostart` + TOUR_HREF) — never by itself.
 *
 * Nuxt UI's useTour keeps the steps and the popover keeps the card beside the
 * section, holds focus inside it and closes on Escape or a click outside. The
 * look follows the tours on drafter.dev and markdown.icjia.cloud.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { useTour } from "@nuxt/ui/composables/useTour";
import { countTourStart } from "~/utils/analyticsEvent";
import { scrollBehavior } from "~/utils/motion";
import { REPORT_TOUR_STEPS, TOUR_QUERY, type ReportTourStep } from "~/utils/reportTour";

const props = defineProps<{
  /** Start when the address asks for it. The sample page only. */
  autostart?: boolean;
}>();

/** Space kept between the framed section and the top of the window. */
const TOP_GAP = 24;
/** How far the frame stands off the section. */
const FRAME_GAP = 8;

const opener = ref<HTMLButtonElement | null>(null);
const card = ref<HTMLElement | null>(null);
const frame = ref<Record<string, string> | null>(null);
const wide = ref(true);
const steps = shallowRef<Array<ReportTourStep & { target: () => Element | object | null }>>([]);

/** The part of the report a stop frames, at this width. */
const sectionOf = (s: ReportTourStep) =>
  document.querySelector<HTMLElement>((!wide.value && s.narrowSelector) || s.selector);
const current = () => (step.value ? sectionOf(step.value) : null);

// Under 1024px the report is one column and a section fills the screen, so the
// card sits at the bottom of the window instead of beside the section.
const windowBottom = {
  getBoundingClientRect() {
    const x = document.documentElement.clientWidth / 2;
    const y = window.innerHeight;
    return { x, y, top: y, bottom: y, left: x, right: x, width: 0, height: 0, toJSON: () => ({}) };
  },
};

// Scrolling is done here: useTour's own glides even under reduced motion.
const tour = useTour(steps as any, { scrollIntoView: false });
const step = computed(() => tour.current.value as ReportTourStep | undefined);

/** Room a card under its section needs: the tallest card, its gaps and a margin. */
const CARD_ROOM = 290;
/** The card sits at the bottom of the window: always on a narrow screen, and on
 *  a wide one when the section is too tall to leave room under it. A real
 *  report's answer is taller than the sample's, and the card fell off the
 *  screen. */
const docked = (s?: ReportTourStep) =>
  !wide.value ||
  (s?.side === "bottom" &&
    (sectionOf(s)?.offsetHeight ?? 0) + TOP_GAP + CARD_ROOM > window.innerHeight);

const content = computed(() => ({
  side: docked(step.value) ? ("top" as const) : step.value?.side,
  align:
    docked(step.value) || step.value?.side === "bottom" ? ("center" as const) : ("start" as const),
  sideOffset: docked(step.value) ? 12 : 20,
  collisionPadding: 12,
  onOpenAutoFocus: (e: Event) => {
    e.preventDefault();
    card.value?.focus({ preventScroll: true });
  },
  // close() and finish() say where focus goes.
  onCloseAutoFocus: (e: Event) => {
    e.preventDefault();
    const to = focusAfter;
    focusAfter = null;
    if (!to) return;
    if (to !== opener.value && !to.hasAttribute("tabindex")) to.tabIndex = -1;
    to.focus({ preventScroll: to !== opener.value });
  },
}));
let focusAfter: HTMLElement | null = null;

function placeFrame() {
  const el = tour.open.value ? current() : null;
  if (!el) {
    frame.value = null;
    return;
  }
  const r = el.getBoundingClientRect();
  // Never past the window's edge: on a phone a section is as wide as the page.
  const left = Math.max(r.left - FRAME_GAP, 4);
  const right = Math.min(r.right + FRAME_GAP, document.documentElement.clientWidth - 4);
  frame.value = {
    top: `${r.top + window.scrollY - FRAME_GAP}px`,
    left: `${left + window.scrollX}px`,
    width: `${right - left}px`,
    height: `${r.height + FRAME_GAP * 2}px`,
  };
}

function begin() {
  // A stop whose section is not in this report is left out, not shown empty.
  steps.value = REPORT_TOUR_STEPS.filter((s) => sectionOf(s)).map((s) => ({
    ...s,
    target: () => (docked(s) ? windowBottom : sectionOf(s)),
  }));
  if (!steps.value.length) return;
  tour.start(0);
  countTourStart();
}

/** Shift+Tab from a new card goes round to its last button, as Tab goes to its
 *  first. The popover's own focus trap only goes round from the first one. */
function toLastButton() {
  const buttons = card.value?.querySelectorAll("button");
  buttons?.[buttons.length - 1]?.focus();
}

/** Left early: stay at the section on screen, and let the keyboard go on from it. */
function close() {
  focusAfter = current() ?? opener.value;
  tour.finish();
}

/** Seen to the end: back to the top, beside "Check your own document". */
function finish() {
  focusAfter = opener.value;
  tour.finish();
}

watch([tour.open, tour.index], async ([open]) => {
  if (!open) {
    frame.value = null;
    return;
  }
  await nextTick();
  placeFrame();
  const el = current();
  if (el) {
    window.scrollTo({
      top: Math.max(el.getBoundingClientRect().top + window.scrollY - TOP_GAP, 0),
      behavior: scrollBehavior(),
    });
  }
  // Zoomed in, the card scrolls inside its box: each stop starts at its title.
  const box = card.value?.closest('[role="dialog"]');
  if (box) box.scrollTop = 0;
  card.value?.focus({ preventScroll: true });
});

// The popover names its dialog after its trigger button. This one has no trigger
// (it is opened from outside), so the name is set here: without it a screen
// reader announces a dialog and nothing more.
watch(card, (el) =>
  el?.closest('[role="dialog"]')?.setAttribute("aria-labelledby", "report-tour-title"),
);

let media: MediaQueryList | null = null;
let resized: ResizeObserver | null = null;
const onMedia = () => {
  wide.value = media?.matches ?? true;
};
onMounted(() => {
  media = window.matchMedia?.("(min-width: 1024px)") ?? null;
  media?.addEventListener("change", onMedia);
  onMedia();
  // Opening a step, a late font or a turned phone moves the section.
  if (typeof ResizeObserver !== "undefined") {
    resized = new ResizeObserver(placeFrame);
    resized.observe(document.body);
  }
  const url = new URL(window.location.href);
  if (props.autostart && url.searchParams.get(TOUR_QUERY) === "start") {
    // Taken out of the address, so a reload or a shared link does not start it.
    url.searchParams.delete(TOUR_QUERY);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    void nextTick(begin);
  }
});
onBeforeUnmount(() => {
  media?.removeEventListener("change", onMedia);
  resized?.disconnect();
});
</script>

<!-- Not scoped: the card and the frame are drawn at the end of the body. The
     round corners need !important to win over the square ones in main.css. -->
<style>
.report-tour-frame {
  position: absolute;
  z-index: 60;
  pointer-events: none;
  border: 4px solid #e5b04a;
  border-radius: 12px !important;
  box-shadow:
    0 0 24px 6px rgb(229 176 74 / 0.75),
    0 0 90px 20px rgb(229 176 74 / 0.4),
    0 0 0 300vmax rgb(0 0 0 / 0.6);
  /* Three pulses, then still: nothing moves for longer than five seconds
     (WCAG 2.2.2). main.css stops it outright under reduced motion. */
  animation: report-tour-pulse 1.2s ease-in-out 3;
}
@keyframes report-tour-pulse {
  50% {
    border-color: #f2cb7a;
    box-shadow:
      0 0 32px 10px rgb(242 203 122 / 0.9),
      0 0 120px 30px rgb(242 203 122 / 0.5),
      0 0 0 300vmax rgb(0 0 0 / 0.6);
  }
}
.report-tour-content {
  z-index: 70;
  width: 440px;
  max-width: var(--reka-popover-content-available-width, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  overflow-y: auto;
  padding: 0;
  /* The frame's gold, in both themes: in the page's own surface color the card
     was lost against the dimmed page and had to be looked for at every stop. */
  --tour-ink: #1a1405;
  background: #ffd978;
  border: 2px solid var(--tour-ink);
  border-radius: 12px !important;
  box-shadow:
    0 2px 6px rgb(0 0 0 / 0.18),
    0 24px 64px rgb(0 0 0 / 0.5);
  --tw-ring-shadow: 0 0 #0000;
}
.report-tour-card {
  padding: 20px 24px;
  outline: none;
}
.report-tour-title {
  margin: 0;
  font-size: 1.125rem;
  line-height: 1.5rem;
  font-weight: 700;
  color: var(--tour-ink);
}
.report-tour-count {
  flex-shrink: 0;
  margin: 0;
  padding: 4px 12px;
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--tour-ink) 13%, transparent);
  color: var(--tour-ink);
  font-size: 0.8125rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.report-tour-body {
  margin: 14px 0 20px;
  font-size: 1rem;
  line-height: 1.6;
  color: var(--tour-ink);
}
.report-tour-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 6px !important;
  background: transparent;
  color: var(--tour-ink);
  font-size: 0.9375rem;
  font-weight: 700;
  cursor: pointer;
}
.report-tour-btn:hover,
.report-tour-btn-back {
  background: color-mix(in srgb, var(--tour-ink) 13%, transparent);
}
.report-tour-btn-back:hover {
  background: color-mix(in srgb, var(--tour-ink) 22%, transparent);
}
.report-tour-btn-next {
  background: var(--tour-ink);
  color: #fff;
}
.report-tour-btn-next:hover {
  background: #453611;
}
.report-tour-btn:focus-visible {
  outline: 2px solid var(--tour-ink);
  outline-offset: 2px;
}
</style>
