<!-- apps/web/app/pages/trust.vue
     "Can I trust this?" (v1.119.0) — the manager-facing brief as a real page
     of the app, wearing the site's own header nav and footer. v1.118.0 served
     it as a static /trust.html; making it a route keeps navigation, theme,
     and responsiveness consistent with everything else.

     The BODY is generated: `pnpm build-brief` fills the template in
     docs/brief/ with live numbers (production /status, git, package.json) and
     writes app/data/trustBody.ts — the same fill that produces the emailable
     standalone twins, so the page can never tell a different story than the
     document being emailed around (pinned by trustPage.test.ts).

     v-html is safe here for the same reason as Section10AuditEntry: the
     string is repo-authored template plus machine-formatted numbers — nothing
     user-supplied or request-derived ever reaches it. -->
<script setup lang="ts">
import { computed, nextTick, onBeforeMount, onMounted, ref, watch } from "vue";
import { TRUST_BODY } from "~/data/trustBody";
import { fillLive, liveText } from "~/utils/liveNumbers";

// The counts are the live ones from /status, never the ones recorded when the
// page was generated. Filled once for the render; after that only the figures
// themselves are rewritten, so a dialog or a place in the page is not lost.
const { reading } = useLiveCounts();
const root = ref<HTMLElement | null>(null);
// The text as it was rendered, kept once the page is in the browser.
const rendered = ref<string | null>(null);
const body = computed(() => rendered.value ?? fillLive(TRUST_BODY, reading.value.counts));
onBeforeMount(() => {
  rendered.value = body.value;
});

/** The trap and test lists open by CSS `:target` (#all-traps, #all-tests).
 *  Followed from another page — the homepage "See all 255" link, the What's
 *  New links — the browser had resolved the hash before this body was in
 *  place, so `:target` matched nothing and the reader landed on the top of
 *  the page with no list open (a typed or bookmarked URL happened to work).
 *  Navigating again to the same URL is a fragment navigation: no reload, no
 *  new history entry, and `:target` is worked out against the body as it now
 *  is. */
onMounted(async () => {
  await nextTick();
  const id = decodeURIComponent(window.location.hash.slice(1));
  if (!id) return;
  const el = root.value?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`);
  if (el && !el.matches(":target")) window.location.replace(window.location.href);
});
watch(reading, (now) => {
  for (const el of root.value?.querySelectorAll<HTMLElement>("[data-live]") ?? []) {
    el.textContent = liveText(el.dataset.live ?? "", now.counts);
  }
});

const DESCRIPTION =
  "How this document accessibility checker is verified: independent validators, trap documents, public disputes, and live numbers anyone can check.";

useHead({
  title: "Can I trust this? — Accessibility Audit",
  meta: [
    { name: "description", content: DESCRIPTION },
    // Page-specific og/twitter overrides of the site-wide defaults, so a
    // shared link previews as THIS page's argument rather than the app's.
    { property: "og:title", content: "Can I trust this? — ICJIA Accessibility Audit" },
    { property: "og:description", content: DESCRIPTION },
    { property: "og:url", content: "https://audit.icjia.app/trust" },
    { name: "twitter:title", content: "Can I trust this? — ICJIA Accessibility Audit" },
    { name: "twitter:description", content: DESCRIPTION },
  ],
  link: [{ rel: "canonical", href: "https://audit.icjia.app/trust" }],
});

/** The trap-inventory modal's Close, made to keep its promise: a reader who
 *  arrived from within the site (the What's New link is a FULL-PAGE
 *  navigation into /trust#all-traps, so the homepage is the previous history
 *  entry; an in-page open pushed one too) goes BACK to the page they were
 *  on. A reader who landed here directly — an emailed link straight into the
 *  modal, referrer elsewhere or empty — has nowhere sensible to go back to,
 *  so the anchor's own href takes over: close the overlay, stay on this
 *  page. Delegated from the container because the body is v-html (inline
 *  onclick would also be dead on arrival: the site's CSP is nonce-based with
 *  no unsafe-inline, so handlers must live in the app bundle — this one).
 *  The standalone brief carries the same logic as a real <script>, which
 *  build-brief strips from this app body. */
function onTrustBodyClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  const closeLink = target?.closest?.("a.tm-close");
  if (closeLink && document.referrer.startsWith(window.location.origin)) {
    e.preventDefault();
    window.history.back();
  }
}
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html — repo-authored generated body, see header comment -->
  <div ref="root" class="trust-page -mx-3 sm:-mx-6" @click="onTrustBodyClick" v-html="body"></div>
  <!-- Outside the generated body on purpose: the body is also emailed as a
       standalone file, where a link into this site's pages has no place. -->
  <aside
    class="mx-auto mt-10 max-w-4xl border-t-4 border-[var(--text-heading)] pt-5"
    data-testid="trust-security-link"
    aria-label="Security reviews"
  >
    <p class="pk-label text-[var(--text-secondary)]">Security</p>
    <p class="mt-2 text-base leading-relaxed text-[var(--text-secondary)]">
      Accuracy is one half of trust; security is the other. Every release is reviewed, and the
      larger changes are attacked on purpose before they go out.
      <NuxtLink
        to="/security"
        class="font-bold underline text-[var(--link)] hover:text-[var(--link-hover)]"
        >Read every security review, with each finding beside its fix</NuxtLink
      >.
    </p>
  </aside>
</template>

<style>
/* The brief's poster styles, adapted to live INSIDE the app layout: the page
   background and fonts come from the app (no external font loads); the
   palette below mirrors the standalone brief in docs/brief/, which is the
   other output of the same generator. Un-scoped on purpose — the body arrives
   via v-html, which scoped styles cannot reach. Everything is namespaced
   under .trust-page so nothing leaks into the rest of the app. */
.trust-page {
  --tp-panel: var(--surface-card);
  --tp-line: var(--border);
  --tp-text: var(--text-heading);
  --tp-muted: var(--text-muted);
  --tp-good: #34d399;
  --tp-bad: #f87171;
  --tp-ext: #fbbf24;
  --tp-act: #67e8f9;
  --tp-good-dim: rgba(52, 211, 153, 0.12);
  --tp-bad-dim: rgba(248, 113, 113, 0.12);
  --tp-ext-dim: rgba(251, 191, 36, 0.12);
  --tp-act-dim: rgba(103, 232, 249, 0.1);
  line-height: 1.5;
}

/* LIGHT MODE (2026-08-31). The structural colours above map to the app's own
   theme variables and follow it correctly. The four ACCENTS did not: they are
   the brief's palette, chosen for its near-black ground, and on the light
   surface they measured 1.38 to 2.65 against a 4.5 requirement — 128 contrast
   failures on this page alone, every one invisible until someone used the
   theme toggle. Same hues, darkened until each clears AA on the lightest
   surface the content sits on (#f9fafb). The -dim tints stay as they are:
   they are backgrounds, and a 10-12% wash reads as near-white either way. */
/* LIGHT MODE, part two (2026-08-31): the trap/test modals.
   Everything inside these overlays follows the theme — .trapm cards are
   var(--panel), the text is var(--muted) and var(--text) — but the overlay
   itself and its sticky header were the only two hardcoded colours in the
   whole trust palette: rgba(6,8,10,.96) and .97. In light mode that produced
   a modal split down the middle, a near-black sheet full of white cards.

   Only the in-app twin gets this. The standalone brief at
   docs/brief/checker-brief.html is a self-contained document with its own
   dark :root and no theme to follow, so the template keeps the dark values
   and this override lives here — the same split the .trust-page twin exists
   for. Values match the app's own light surfaces, at the same opacities. */
html.light .trust-page .trapmodal:target {
  background: rgba(249, 250, 251, 0.96);
}

html.light .trust-page .tm-head {
  background: rgba(249, 250, 251, 0.97);
}

html.light .trust-page {
  /* Darkened AGAINST THEIR OWN TINT, not against the page. Every chip and
     label here sits on a 12% wash of its own colour (#e7faf3, #feeeee,
     #fff7e5, #edfcfe), and some — the verdict captions — are drawn at 85%
     opacity on top of that. Computed against the page background instead,
     the first attempt landed at 4.33-4.44 and read as passing: the same
     compositing mistake that hid three failing pills on the status page. */
  --tp-good: #196549;
  --tp-bad: #8b3f3f;
  --tp-ext: #705510;
  --tp-act: #2c626a;
}
.trust-page .wrap {
  max-width: 100%;
  margin: 0 auto;
  padding: 0 12px;
}
.trust-page .display {
  font-weight: 900;
  line-height: 1.05;
  text-wrap: balance;
  color: var(--tp-text);
}
.trust-page .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}
.trust-page section {
  padding: 44px 0;
  border-top: 1px solid var(--tp-line);
}
.trust-page section:first-of-type {
  border-top: none;
}
.trust-page .kicker {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--tp-muted);
  margin-bottom: 14px;
}
.trust-page .kicker b {
  color: var(--tp-act);
}
.trust-page h2.display {
  font-size: clamp(26px, 4.2vw, 40px);
  margin-bottom: 14px;
}
.trust-page .lede {
  font-size: clamp(16px, 2vw, 19px);
  color: var(--tp-muted);
  max-width: 64ch;
}
.trust-page .lede strong {
  color: var(--tp-text);
}
.trust-page .hero {
  padding: 40px 0 44px;
}
.trust-page .hero h1 {
  font-size: clamp(34px, 6vw, 62px);
  margin: 10px 0 18px;
  font-weight: 900;
  line-height: 1.05;
  text-wrap: balance;
}
.trust-page .hero h1 .good {
  color: var(--tp-good);
}
.trust-page .hero .sub {
  font-size: clamp(17px, 2.2vw, 21px);
  color: var(--tp-muted);
  max-width: 56ch;
}
.trust-page .stamp {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  margin-top: 30px;
  border: 2px solid var(--tp-ext);
  background: var(--tp-ext-dim);
  border-radius: 14px;
  padding: 14px 20px;
}
.trust-page .stamp .lbl {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--tp-ext);
  max-width: 30ch;
  line-height: 1.4;
}
.trust-page .stamp .date {
  font-weight: 900;
  font-size: clamp(24px, 3.8vw, 36px);
  color: var(--tp-ext);
  white-space: nowrap;
  margin-left: auto;
}
.trust-page .statrow {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(215px, 1fr));
  gap: 12px;
  margin-top: 34px;
}
.trust-page .stat {
  container-type: inline-size;
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 22px 20px;
}
.trust-page .stat .n {
  font-weight: 900;
  /* Sized against THIS CARD, not the viewport (2026-08-31) — see the same
     note in the brief template. A figure pinned to fit "39 / 39" ran to the
     edge of its card once the corpus reached 144 / 144. */
  font-size: clamp(24px, 17cqi, 38px);
  line-height: 1;
  white-space: nowrap;
  letter-spacing: -0.01em;
  text-align: center;
}
.trust-page .stat .n.good {
  color: var(--tp-good);
}
.trust-page .stat .n.ext {
  color: var(--tp-ext);
}
.trust-page .stat .n.act {
  color: var(--tp-act);
}
.trust-page .stat .l {
  margin-top: 10px;
  font-size: 14px;
  color: var(--tp-muted);
  font-weight: 600;
}
.trust-page .pipe {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 12px;
  margin-top: 30px;
}
.trust-page .pipe .node {
  flex: 1 1 200px;
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 18px;
}
.trust-page .pipe .arrow {
  align-self: center;
  color: var(--tp-muted);
  font-size: 24px;
}
.trust-page .node .tag {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 4px 10px;
  border-radius: 999px;
  margin-bottom: 12px;
}
.trust-page .tag.ours {
  background: var(--tp-act-dim);
  color: var(--tp-act);
  border: 1px solid var(--tp-act);
}
.trust-page .tag.theirs {
  background: var(--tp-ext-dim);
  color: var(--tp-ext);
  border: 1px solid var(--tp-ext);
}
.trust-page .tag.rule {
  background: var(--tp-good-dim);
  color: var(--tp-good);
  border: 1px solid var(--tp-good);
}
.trust-page .node h3 {
  font-size: 18px;
  margin-bottom: 6px;
  color: var(--tp-text);
  font-weight: 700;
}
.trust-page .node h3 a {
  color: inherit;
}
.trust-page .node p {
  font-size: 14px;
  color: var(--tp-muted);
}
.trust-page .verdicts {
  display: flex;
  flex-direction: column;
  gap: 10px;
  justify-content: center;
}
.trust-page .verdicts .v {
  border-radius: 10px;
  padding: 10px 14px;
  font-weight: 700;
  font-size: 14px;
}
.trust-page .verdicts .v small {
  display: block;
  font-weight: 400;
  font-size: 12px;
  margin-top: 3px;
  opacity: 0.85;
  line-height: 1.35;
}
.trust-page .v.a {
  background: var(--tp-act-dim);
  border: 1px solid var(--tp-act);
  color: var(--tp-act);
}
.trust-page .v.b {
  background: var(--tp-ext-dim);
  border: 1px solid var(--tp-ext);
  color: var(--tp-ext);
}
.trust-page .agree {
  margin-top: 20px;
  font-size: 15.5px;
  color: var(--tp-muted);
}
.trust-page .agree strong {
  color: var(--tp-text);
}
/* why so many versions (the evolution section) */
.trust-page .why {
  margin-top: 24px;
  border: 2px solid var(--tp-act);
  background: var(--tp-act-dim);
  border-radius: 14px;
  padding: 24px 26px;
}
.trust-page .why h3 {
  font-size: clamp(20px, 2.8vw, 28px);
  line-height: 1.15;
  margin-bottom: 12px;
  color: var(--tp-text);
  font-weight: 800;
  text-wrap: balance;
}
.trust-page .why p {
  font-size: clamp(16px, 1.9vw, 18px);
  color: var(--tp-text);
  max-width: 68ch;
}
.trust-page .why p + p {
  margin-top: 10px;
}
.trust-page .whygrid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 12px;
  margin-top: 14px;
}
.trust-page .whyc {
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 20px;
}
.trust-page .whyc h4 {
  font-size: 17px;
  font-weight: 800;
  line-height: 1.3;
  margin-bottom: 6px;
  color: var(--tp-text);
}
.trust-page .whyc p {
  font-size: 14.5px;
  color: var(--tp-muted);
}
.trust-page .m31 {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 7px 16px;
  margin-top: 18px;
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 18px 20px;
}
.trust-page .m31 span {
  font-size: 12.5px;
  color: var(--tp-muted);
  line-height: 1.35;
}
.trust-page .m31 b {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--tp-act);
  margin-right: 7px;
  font-weight: 600;
  font-size: 11.5px;
}
.trust-page .traps {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  margin-top: 28px;
}
.trust-page .trap {
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.trust-page .trap .name {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: var(--tp-muted);
}
.trust-page .trap .what {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--tp-text);
}
.trust-page .chip {
  align-self: flex-start;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 4px 11px;
  border-radius: 999px;
}
.trust-page .chip.held {
  background: var(--tp-good-dim);
  color: var(--tp-good);
  border: 1px solid var(--tp-good);
}
.trust-page .chip.caught {
  background: var(--tp-bad-dim);
  color: var(--tp-bad);
  border: 1px solid var(--tp-bad);
}
.trust-page .trap.more {
  justify-content: center;
  align-items: center;
  border-style: dashed;
}
.trust-page .trap.more .what {
  color: var(--tp-muted);
  text-align: center;
  font-weight: 600;
}
.trust-page .buglist {
  margin: 12px 0 0;
  padding-left: 18px;
  display: grid;
  gap: 9px;
}
.trust-page .bugrow {
  line-height: 1.55;
}
.trust-page .bugrow .mono {
  font-family: ui-monospace, monospace;
  font-size: 0.85em;
  opacity: 0.7;
  margin-left: 6px;
}
.trust-page .bugcard {
  margin-top: 24px;
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-left: 4px solid var(--tp-bad);
  border-right: 4px solid var(--tp-good);
  border-radius: 14px;
  padding: 20px 22px;
}
.trust-page .bugcard h3 {
  font-size: clamp(18px, 2.2vw, 22px);
  margin-bottom: 8px;
  color: var(--tp-text);
  font-weight: 800;
}
.trust-page .bugcard h3 .bad {
  color: var(--tp-bad);
}
.trust-page .bugcard h3 .good {
  color: var(--tp-good);
}
.trust-page .bugcard p {
  color: var(--tp-muted);
  max-width: 70ch;
  font-size: 14.5px;
}
.trust-page .disputes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
  margin-top: 28px;
}
.trust-page .dis {
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 20px;
}
.trust-page .dis .who {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--tp-muted);
  margin-bottom: 10px;
}
.trust-page .dis .grade {
  font-weight: 900;
  font-size: 30px;
  margin: 6px 0 10px;
}
.trust-page .grade .from {
  color: var(--tp-bad);
}
.trust-page .grade .to {
  color: var(--tp-good);
}
.trust-page .grade .arrow {
  color: var(--tp-muted);
  font-size: 22px;
  font-weight: 400;
}
.trust-page .grade .right {
  color: var(--tp-good);
  font-size: 24px;
}
.trust-page .dis p {
  font-size: 14px;
  color: var(--tp-muted);
}
.trust-page .versus {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
  margin-top: 30px;
}
.trust-page .versus .dis h3 {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin: 14px 0 6px;
}
.trust-page .versus .dis h3.pro {
  color: var(--tp-good);
}
.trust-page .versus .dis h3.con {
  color: var(--tp-muted);
}
.trust-page .versus .dis ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.trust-page .versus .dis li {
  font-size: 14px;
  color: var(--tp-muted);
  padding-left: 14px;
  position: relative;
}
.trust-page .versus .dis li::before {
  content: "\2022";
  position: absolute;
  left: 0;
  color: var(--tp-line);
}
.trust-page .versus .dis .whoV {
  font-size: 17px;
  font-weight: 800;
  color: var(--tp-text);
}
.trust-page .loopflow .lg {
  font-family: "Archivo Black", "Public Sans", sans-serif;
  font-size: 36px;
  line-height: 1;
  margin-bottom: 10px;
}
.trust-page .loopflow .lg.bad {
  color: var(--tp-bad);
}
.trust-page .loopflow .lg.good {
  color: var(--tp-good);
}
.trust-page .loopflow .lg.act {
  color: var(--tp-act);
}
.trust-page .check ul {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.trust-page .check li {
  font-size: 13.5px;
  color: var(--tp-muted);
  padding-left: 16px;
  position: relative;
}
.trust-page .check li::before {
  content: "\2713";
  position: absolute;
  left: 0;
  color: var(--tp-good);
  font-weight: 700;
}
.trust-page .trapall {
  color: var(--tp-act);
  font-weight: 700;
  text-decoration: underline;
  text-decoration-color: var(--tp-act);
}
.trust-page .chip.clean {
  background: var(--tp-act-dim);
  color: var(--tp-act);
  border: 1px solid var(--tp-act);
}
.trust-page .trapmodal {
  display: none;
}
.trust-page .trapmodal:target {
  display: block;
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(6, 8, 10, 0.96);
  overflow: auto;
}
.trust-page .tm-inner {
  max-width: 1040px;
  margin: 0 auto;
  padding: 24px 20px 80px;
}
.trust-page .tm-head {
  display: flex;
  align-items: flex-start;
  gap: 18px;
  justify-content: space-between;
  position: sticky;
  top: 0;
  background: rgba(6, 8, 10, 0.97);
  padding: 12px 0 14px;
  border-bottom: 1px solid var(--tp-line);
}
.trust-page .tm-title {
  font-family: "Archivo Black", "Public Sans", sans-serif;
  font-size: clamp(22px, 3.4vw, 32px);
}
.trust-page .tm-sub {
  color: var(--tp-muted);
  font-size: 14px;
  margin-top: 6px;
  max-width: 75ch;
}
.trust-page .tm-close {
  white-space: nowrap;
  font-weight: 800;
  color: #07130c;
  border: 1px solid var(--tp-good);
  border-radius: 999px;
  padding: 10px 20px;
  text-decoration: none;
  background: var(--tp-good);
  font-size: 15px;
}
.trust-page .tm-close:hover {
  filter: brightness(1.12);
}
.trust-page .tm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  margin-top: 18px;
}
.trust-page .trapm {
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trust-page .trapm .name {
  font-family: "IBM Plex Mono", monospace;
  font-size: 12px;
  color: var(--tp-muted);
}
.trust-page .trapm .what {
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.3;
}
.trust-page .trapm .chip {
  margin-top: auto;
  align-self: flex-start;
}
.trust-page .stat .statlink {
  display: inline-block;
  margin-top: 12px;
  font-size: 13px;
  font-weight: 700;
  color: var(--tp-act);
  text-decoration: underline;
  text-decoration-color: var(--tp-act);
}
.trust-page .chip.rel {
  background: var(--tp-ext-dim);
  color: var(--tp-ext);
  border: 1px solid var(--tp-ext);
}
.trust-page .objection-h {
  line-height: 1.22;
}
.trust-page .timeline {
  margin-top: 30px;
  display: flex;
  flex-direction: column;
}
.trust-page .tl {
  display: grid;
  grid-template-columns: 100px 16px 1fr;
  gap: 0 16px;
  align-items: start;
}
.trust-page .tl .ver {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  color: var(--tp-act);
  font-weight: 600;
  padding-top: 2px;
  text-align: right;
}
.trust-page .tl .rail {
  position: relative;
  display: flex;
  justify-content: center;
}
.trust-page .tl .rail::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--tp-line);
}
.trust-page .tl .dot {
  position: relative;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--tp-good);
  margin-top: 5px;
  border: 2px solid var(--surface-card);
}
.trust-page .tl:nth-child(odd) .dot {
  background: var(--tp-act);
}
.trust-page .tl .body {
  padding: 0 0 24px;
}
.trust-page .tl .body b {
  font-size: 16px;
  color: var(--tp-text);
}
.trust-page .tl .body span {
  display: block;
  color: var(--tp-muted);
  font-size: 14px;
  margin-top: 2px;
  max-width: 66ch;
}
.trust-page .checks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 12px;
  margin-top: 28px;
}
.trust-page .check {
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 14px;
  padding: 20px;
}
.trust-page .check .big {
  font-weight: 900;
  font-size: 19px;
  color: var(--tp-good);
  margin-bottom: 8px;
}
.trust-page .check p {
  font-size: 14px;
  color: var(--tp-muted);
}
.trust-page .finalline {
  margin-top: 34px;
  font-size: clamp(19px, 2.8vw, 26px);
}
.trust-page .finalline .good {
  color: var(--tp-good);
}
.trust-page a {
  color: var(--tp-act);
}
/* Only the three newest steps show; the older ones are in a closed
   <details> (2026-12-04). Twin of .tl-more in checker-brief.template.html. */
.trust-page .tl-more > summary {
  margin: 0 0 26px 132px;
  display: inline-block;
  cursor: pointer;
  font-weight: 700;
  font-size: 15px;
  color: var(--tp-act);
  border: 1px solid var(--tp-act);
  padding: 9px 18px;
  list-style: none;
}
.trust-page .tl-more > summary::-webkit-details-marker {
  display: none;
}
.trust-page .tl-more > summary::before {
  content: "+";
  display: inline-block;
  width: 1.1em;
}
.trust-page .tl-more[open] > summary::before {
  content: "\2212";
}
.trust-page .tl-more > summary:hover {
  text-decoration: underline;
}
.trust-page .tl-more > summary:focus-visible {
  outline: 3px solid var(--tp-act);
  outline-offset: 3px;
}
@media (max-width: 560px) {
  .trust-page .tl {
    grid-template-columns: 64px 14px 1fr;
  }
  .trust-page .tl .ver {
    font-size: 11px;
  }
  .trust-page .tl-more > summary {
    margin-left: 94px;
  }
}

/* ── Plakat look (2026-11) ────────────────────────────────────────────────
   Shape, weight and scale only, to match the rest of the app: poster-scale
   heavy headings set tight, heavy rules between sections, and figures that
   stand on a rule instead of sitting in a card. The four accent colours and
   their light-mode values above are measured and are left alone. The body
   arrives via v-html, so this is done here in CSS, not in the markup. */
.trust-page .display,
.trust-page .hero h1 {
  font-weight: 800;
  letter-spacing: -0.05em;
  line-height: 0.94;
}
.trust-page .hero h1 {
  font-size: clamp(44px, 8.4vw, 92px);
}
.trust-page h2.display {
  font-size: clamp(32px, 5.4vw, 56px);
  margin-bottom: 18px;
}
.trust-page section {
  border-top: 4px solid var(--tp-text);
}
.trust-page .stamp {
  border-width: 4px;
}
.trust-page .stat {
  background: transparent;
  border: 0;
  border-top: 4px solid var(--tp-text);
  padding: 14px 0 0;
}
.trust-page .stat .n {
  font-family: inherit;
  font-weight: 800;
  font-size: clamp(28px, 17cqi, 56px);
  letter-spacing: -0.05em;
  text-align: left;
}
/* Full strength: at the original 85% these captions measured 4.46:1 on their
   tint in light mode once the node behind them lost its panel. */
.trust-page .verdicts .v small {
  opacity: 1;
}
.trust-page .pipe .node {
  background: transparent;
  border: 0;
  border-top: 4px solid var(--tp-text);
  padding: 14px 0 0;
}
</style>
