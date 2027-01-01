/**
 * useReportExport — thin orchestrator (Task F5).
 *
 * The pure report-format builders that used to live in this 1,264-line file
 * now live in ~/utils/exportFormats/{markdown,json,text,html,aiAnalysis}.ts
 * (plus a shared.ts for the types/helpers used by more than one of them).
 * This file re-exports every symbol it used to export directly — `baseFilename`,
 * `ReportResult`, `buildMarkdown`, `buildJSON`, `buildText`, `buildHtml`,
 * `buildAiAnalysis` — as a facade, so existing imports (including
 * __tests__/useReportExport.test.ts, __tests__/reportExportBanner.test.ts,
 * __tests__/ai-analysis.test.ts, and ReportDownloadBar.vue) keep working
 * unchanged; only `useReportExport()` itself (the stateful composable) is
 * actually defined here.
 *
 * Also: file-saver is gone. Downloads go through the native
 * ~/utils/download.ts anchor-click helper instead.
 */
import { shallowRef } from "vue";
import { downloadBlob } from "~/utils/download";
import { escapeHtml } from "~/utils/escapeHtml";
import { buildMarkdown } from "~/utils/exportFormats/markdown";
import { buildJSON } from "~/utils/exportFormats/json";
import { buildText } from "~/utils/exportFormats/text";
import { buildHtml } from "~/utils/exportFormats/html";
import { buildAiAnalysis } from "~/utils/exportFormats/aiAnalysis";
import { batchReportEntries, buildBatchZip, type BatchReportFormat } from "~/utils/batchReports";
import type { BatchSummaryInput } from "~/utils/batchSummary";
import { baseFilename, type ReportResult, type BrandingInfo } from "~/utils/exportFormats/shared";

export { baseFilename, buildMarkdown, buildJSON, buildText, buildHtml, buildAiAnalysis };
export type { ReportResult };

/**
 * What to show when a share link could not be made (2026-11-12). The server's
 * own sentence is kept whenever it sent one; a 400 means the report itself
 * was refused — most often a result restored from an older session, which
 * carries no valid seal — and the only way forward is a fresh audit, so the
 * message always ends by saying so.
 */
export function shareErrorMessage(err: unknown): string {
  const e = err as {
    status?: number;
    statusCode?: number;
    data?: { error?: unknown } | null;
  } | null;
  const code = e?.status ?? e?.statusCode;
  const raw = e?.data && typeof e.data === "object" ? e.data.error : undefined;
  const server = typeof raw === "string" && raw.trim() ? raw.trim() : null;
  if (code === 400) {
    const base = server ?? "This report could not be verified.";
    return /run the audit again/i.test(base)
      ? base
      : `${base.replace(/[.\s]*$/, "")}. Run the audit again, then create the link.`;
  }
  if (server) return server;
  if (code === 413) {
    return "This report is too large to share as a link. Download it instead — the HTML or JSON download holds the full report.";
  }
  if (code === 429) {
    return "Too many share links were requested from this network. Wait a minute, then try again.";
  }
  return "The share link could not be created. Check your connection, then try again.";
}

/**
 * The app's CSS without its @font-face rules.
 *
 * The site serves its typeface from /_fonts/… on its own origin. Those
 * addresses are root-relative, so in a file opened from a disk or an email
 * they point at nothing: every one is a failed request (and a console error)
 * on each open. The export drops them and the font stack falls back to the
 * reader's system fonts, which is what the fallbacks in main.css are for.
 */
export function withoutFontFaces(css: string): string {
  return css.replace(/@font-face\s*\{[^{}]*\}\s*/g, "");
}

// ── Public composable ─────────────────────────────────────────────────────

export function useReportExport() {
  const config = useRuntimeConfig();
  // The module types `value` read-only; its own plugin writes it the same way.
  const colorMode = useColorMode() as { value: string };
  const branding: BrandingInfo = {
    appName: config.public.appName as string,
    siteUrl: config.public.siteUrl as string,
    wcagVersion: String(config.public.wcagVersion ?? "2.1"),
    wcagUnderstandingBase: String(
      config.public.wcagUnderstandingBase ?? "https://www.w3.org/WAI/WCAG22/Understanding/",
    ),
  };
  const sharing = ref(false);
  const shareUrl = ref<string | null>(null);
  const shareError = ref<string | null>(null);
  // The report the current link (or error) belongs to. A link is only ever
  // shown, copied or emailed together with THIS report's name and score —
  // never with whichever report happens to be on screen (2026-11-12).
  const sharedReport = shallowRef<ReportResult | null>(null);
  // Bumped by every new share request and every clear. A response that comes
  // back holding an older number was overtaken — the visitor switched to
  // another report, or reset — and is dropped.
  let shareSeq = 0;
  const aiCopied = ref(false);
  let aiCopyTimer: ReturnType<typeof setTimeout> | null = null;

  async function exportMarkdown(result: ReportResult) {
    const md = buildMarkdown(result, branding);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, `${baseFilename(result)}.md`);
  }

  async function exportJSON(result: ReportResult) {
    const json = buildJSON(result, branding);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    downloadBlob(blob, `${baseFilename(result)}.json`);
  }

  async function exportText(result: ReportResult) {
    const text = buildText(result, branding);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, `${baseFilename(result)}.txt`);
  }

  /** Every finished report of a batch, and the summary, as one ZIP file.
   *  Returns how many reports it holds. */
  async function exportBatchZip(
    items: BatchSummaryInput[],
    format: BatchReportFormat,
  ): Promise<number> {
    const entries = batchReportEntries(items, format, branding);
    if (entries.length === 0) throw new Error("no finished reports");
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(await buildBatchZip(entries), `accessibility-reports-${format}-${date}.zip`);
    return entries.length - 1;
  }

  // Gather every same-origin stylesheet's rules so the exported file renders
  // standalone (the app's Tailwind build + theme variables). Cross-origin
  // sheets can't be read and are skipped — the app ships no consequential ones.
  function collectAppCss(): string {
    let out = "";
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from(sheet.cssRules)) out += rule.cssText + "\n";
      } catch {
        /* cross-origin stylesheet — not readable; skip */
      }
    }
    return withoutFontFaces(out);
  }

  /**
   * Give the downloaded file ONE <h1>, the file's name, and no link that
   * leads nowhere.
   *
   *   - On the upload page the only <h1> is the site name in the header, which
   *     is not part of the report, so the file had no <h1> at all. The banner's
   *     file-name line (`data-report-filename`) becomes the <h1>; any other
   *     <h1> inside the report (the shared-report page has one) becomes a <p>
   *     that looks the same.
   *   - A same-page link ("Go to the fixes" → #action-plan) whose target is not
   *     in the file becomes plain text.
   */
  function fixOutline(clone: HTMLElement): void {
    const swap = (node: Element, tag: string) => {
      const next = document.createElement(tag);
      for (const attr of Array.from(node.attributes)) next.setAttribute(attr.name, attr.value);
      while (node.firstChild) next.appendChild(node.firstChild);
      node.replaceWith(next);
      return next;
    };
    const name = clone.querySelector("[data-report-filename]");
    if (name) {
      clone.querySelectorAll("h1").forEach((h) => swap(h, "p"));
      if (name.isConnected || clone.contains(name)) swap(name, "h1");
    }
    clone.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
      const id = (a.getAttribute("href") ?? "").slice(1);
      const target = id ? clone.querySelector(`[id="${id.replace(/["\\]/g, "\\$&")}"]`) : null;
      if (target) return;
      const text = swap(a, "span");
      text.removeAttribute("href");
      text.removeAttribute("target");
      text.removeAttribute("rel");
    });
  }

  /**
   * Make a cloned report honest as a STATIC file. The download ships no
   * script, so every control that needs one is dead weight a keyboard user
   * still has to Tab through, and a screen reader still announces as a
   * button. Nothing focusable may remain that does nothing:
   *
   *   - a <button> (or role="button") becomes plain text in a <span>, keeping
   *     its classes and children so it looks the same. The one exception is a
   *     button that only exists to carry a CSS tooltip (aria-describedby →
   *     role="tooltip", e.g. NaCell): focusing it still reveals the tooltip
   *     with no script, so it still does something and is kept;
   *   - disclosure state (aria-expanded / aria-controls / aria-pressed) is
   *     removed with the control that owned it — the content is simply there;
   *   - form controls are disabled, which also takes them out of the tab order;
   *   - a tabindex that made a non-control focusable is removed, except on a
   *     named scrolling box (role="region" or "group", or a list), which a
   *     keyboard still needs to reach in order to scroll it.
   *
   * Links and native <details>/<summary> are left alone: they work unaided.
   *
   * `live` is the on-page element the clone was taken from; it is read only
   * for the computed display / text-align a <button> gets from the browser
   * and a <span> would not.
   */
  function makeStatic(clone: HTMLElement, live: HTMLElement): void {
    const CONTROLS = 'button, [role="button"]';
    const liveControls = Array.from(live.querySelectorAll<HTMLElement>(CONTROLS));
    const cloneControls = Array.from(clone.querySelectorAll<HTMLElement>(CONTROLS));

    clone.querySelectorAll("[data-export-exclude]").forEach((n) => n.remove());
    clone.querySelectorAll("details").forEach((d) => (d.open = true));

    cloneControls.forEach((control, i) => {
      if (!clone.contains(control)) return; // went with an excluded subtree
      const carriesTooltip = (control.getAttribute("aria-describedby") ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .some(
          (id) =>
            clone.querySelector(`[id="${id.replace(/["\\]/g, "\\$&")}"]`)?.getAttribute("role") ===
            "tooltip",
        );
      if (control.tagName === "BUTTON" && carriesTooltip) return;

      const text = document.createElement("span");
      for (const attr of Array.from(control.attributes)) {
        if (
          /^(type|role|tabindex|disabled|name|value|form|autofocus|aria-expanded|aria-controls|aria-pressed|aria-haspopup|aria-disabled)$/.test(
            attr.name,
          )
        ) {
          continue;
        }
        text.setAttribute(attr.name, attr.value);
      }
      // An aria-label on a role-less <span> is ignored or misread; the
      // visible text is the content now.
      if ((control.textContent ?? "").trim()) text.removeAttribute("aria-label");
      const source = liveControls.length === cloneControls.length ? liveControls[i] : undefined;
      if (source && typeof getComputedStyle === "function") {
        const cs = getComputedStyle(source);
        if (cs.display) text.style.display = cs.display;
        if (cs.textAlign) text.style.textAlign = cs.textAlign;
      }
      while (control.firstChild) text.appendChild(control.firstChild);
      control.replaceWith(text);
    });

    clone.querySelectorAll("[aria-expanded], [aria-controls], [aria-pressed]").forEach((n) => {
      if (n.tagName === "SUMMARY") return;
      n.removeAttribute("aria-expanded");
      n.removeAttribute("aria-controls");
      n.removeAttribute("aria-pressed");
    });
    clone
      .querySelectorAll<HTMLElement>("input, select, textarea")
      .forEach((n) => n.setAttribute("disabled", ""));
    clone.querySelectorAll<HTMLElement>("[tabindex]").forEach((n) => {
      if (/^(A|BUTTON|SUMMARY|INPUT|SELECT|TEXTAREA)$/.test(n.tagName)) return;
      // A labelled scrolling region keeps its place in the tab order: with no
      // script it is still the only way a keyboard reaches what it scrolls.
      // (A box of that kind is a region, a group or a list, and has a name.)
      const role = n.getAttribute("role");
      const named = n.hasAttribute("aria-label") || n.hasAttribute("aria-labelledby");
      const box = role === "region" || role === "group" || (!role && /^(UL|OL)$/.test(n.tagName));
      if (named && box) return;
      n.removeAttribute("tabindex");
    });
  }

  /**
   * Snapshot the LIVE rendered report — the `[data-report-content]` subtree —
   * to a self-contained HTML file, so the download is identical to what's on
   * screen rather than a hand-built re-render that can drift. Everything is
   * expanded first (the file needs no interaction), interactive-only controls
   * (`[data-export-exclude]`) are dropped, every remaining control that would
   * be dead without script is turned into static text (makeStatic), and the
   * app's stylesheet + color mode are inlined so it renders anywhere. Returns
   * false (→ buildHtml fallback) when there is no live DOM (SSR /
   * programmatic use).
   *
   * WHY THE LIVE PAGE IS STILL CLICKED. Expanding on the clone alone is not
   * possible: the collapsed sections (IssuesSummary rows, the technical
   * report, the Basic/Advanced signal toggles) render their bodies with
   * `v-if`, so a collapsed body does not exist in the DOM to be cloned — only
   * the component can produce it. The clicks are therefore kept, and what is
   * guaranteed instead is that the page is put back: the restore runs in a
   * `finally` (a failure while building the file can no longer leave the page
   * expanded), it clicks back only a toggle that actually opened and is still
   * on the page (so a toggle that ignored the first click is not flipped the
   * wrong way by a second), and focus and scroll position are returned to
   * where the visitor had them.
   */
  async function snapshotReport(result: ReportResult): Promise<boolean> {
    if (typeof document === "undefined") return false;
    const el = document.querySelector<HTMLElement>("[data-report-content]");
    if (!el) return false;

    // Expand every collapsed section (IssuesSummary rows + the Basic/Advanced
    // signal toggles both expose state via aria-expanded="false") EXCEPT the
    // action plan's steps: that accordion is exclusive-open (opening one step
    // closes whichever was open), so clicking through the list would leave
    // every step collapsed except the last one clicked — and a static export
    // (no JS) could never re-expand the rest. Those bodies are instead forced
    // visible by the `.plan-step-body` CSS rule below, and the live page's
    // accordion state is left untouched (they're excluded from `toggles`, so
    // the restore at the end never scrambles them either).
    const toggles = Array.from(el.querySelectorAll<HTMLElement>('[aria-expanded="false"]')).filter(
      (t) => !(t.getAttribute("aria-controls") ?? "").startsWith("plan-step-"),
    );
    const focused = document.activeElement as HTMLElement | null;
    const scroll =
      typeof window !== "undefined" ? { x: window.scrollX, y: window.scrollY } : { x: 0, y: 0 };
    const nextPaint = () =>
      new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

    // The file is always made in the light theme (2027-01-01). It is the file
    // people submit and print, it has no scripts to change theme for paper, and
    // in the site's default dark theme it printed white on white. The page
    // itself has to change for a moment: some colors are written into the
    // elements, not the stylesheet. The reader's own choice is not touched.
    const shownTheme = colorMode.value;

    try {
      colorMode.value = "light";
      toggles.forEach((t) => t.click());
      // Let Vue flush the resulting v-if renders before we clone.
      await nextPaint();

      const clone = el.cloneNode(true) as HTMLElement;
      makeStatic(clone, el);
      fixOutline(clone);

      const css = collectAppCss();
      const doc = `<!DOCTYPE html>
<html lang="en" class="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accessibility Report — ${escapeHtml(result.filename)}</title>
<style>${css}</style>
<style>
  html { background: var(--surface-body, #ffffff); }
  body { margin: 0; padding: 32px 16px; background: var(--surface-body, #ffffff); color: var(--text-secondary, #262626); }
  /* A long address or reference with no space in it wraps instead of making
     the page scroll sideways (WCAG 1.4.10). */
  .report-export { max-width: 900px; margin: 0 auto; overflow-wrap: anywhere; }
  .report-export pre { white-space: pre-wrap; }
  [data-export-exclude] { display: none !important; }
  /* Exclusive-open action-plan accordion + the technical-report expander:
     the export is one static snapshot, so every plan step and the full
     technical report must always render regardless of whatever v-show
     inline style each carried at the moment of export (only the currently
     open step, or nothing, would otherwise show). */
  .plan-step-body, .tech-report-body { display: block !important; }
  /* The export is static (no JS). Controls that needed script are already
     plain text (makeStatic); the only buttons left carry a pure-CSS tooltip
     (NaCell), which still opens on hover and on keyboard focus. */
  .report-export button { cursor: default; }
</style>
</head>
<body>
<main class="report-export">${clone.outerHTML}</main>
</body>
</html>`;

      downloadBlob(
        new Blob([doc], { type: "text/html;charset=utf-8" }),
        `${baseFilename(result)}.html`,
      );
    } finally {
      colorMode.value = shownTheme;
      // Put the live page back exactly as it was — see the note above.
      for (const t of toggles) {
        if (t.isConnected && t.getAttribute("aria-expanded") === "true") t.click();
      }
      if (focused && focused.isConnected && document.activeElement !== focused) {
        focused.focus({ preventScroll: true });
      }
      if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
        await nextPaint();
        if (window.scrollX !== scroll.x || window.scrollY !== scroll.y) {
          window.scrollTo(scroll.x, scroll.y);
        }
      }
    }
    return true;
  }

  async function exportHtml(result: ReportResult) {
    if (await snapshotReport(result)) return;
    // Fallback for SSR / no live DOM: the hand-built HTML report.
    const html = buildHtml(result, branding);
    downloadBlob(
      new Blob([html], { type: "text/html;charset=utf-8" }),
      `${baseFilename(result)}.html`,
    );
  }

  /**
   * Trigger the browser's native print dialog so the user can save the
   * current report page as a PDF (Save as PDF is the default print
   * destination on macOS, Windows, and ChromeOS). The browser respects
   * the @media print rules in assets/css/main.css which hide site
   * chrome, switch to ink-on-paper colors, expand <details> sections,
   * scale mermaid SVGs, and avoid awkward page breaks. The user can
   * choose the filename in the print dialog.
   *
   * Browser print is the lightest possible PDF generator — it works
   * without adding puppeteer / playwright / pdfkit dependencies (~100 MB
   * combined) and produces output that's visually faithful to the
   * report page itself.
   */
  function exportPdfViaBrowserPrint(_result: ReportResult) {
    if (typeof window === "undefined") return;
    // Defer one frame so any UI close-handlers (e.g., dropdown closing
    // before print fires) settle before the modal blocks the page.
    requestAnimationFrame(() => {
      window.print();
    });
  }

  async function shareReport(result: ReportResult): Promise<string | null> {
    const seq = ++shareSeq;
    sharing.value = true;
    shareError.value = null;
    shareUrl.value = null;
    sharedReport.value = null;
    try {
      const response = await $fetch<{ id: string }>("/api/reports", {
        method: "POST",
        // The result goes back EXACTLY as the API issued it — same object, no
        // regrading, no trimming. It carries a `seal` over its score, grade,
        // findings and conformance verdict, and the server refuses a report
        // whose sealed fields were altered or whose seal is missing.
        body: { report: result },
        credentials: "include",
      });
      if (seq !== shareSeq) return null;
      const config = useRuntimeConfig();
      const url = `${config.public.siteUrl}/report/${response.id}`;
      sharedReport.value = result;
      shareUrl.value = url;
      return url;
    } catch (err: unknown) {
      if (seq !== shareSeq) return null;
      shareError.value = shareErrorMessage(err);
      return null;
    } finally {
      if (seq === shareSeq) sharing.value = false;
    }
  }

  function clearShare() {
    // Also disowns any request still in flight.
    shareSeq++;
    sharing.value = false;
    shareUrl.value = null;
    shareError.value = null;
    sharedReport.value = null;
  }

  function buildAiAnalysisText(result: ReportResult): string {
    return buildAiAnalysis(result, branding);
  }

  async function copyAiAnalysis(result: ReportResult): Promise<boolean> {
    const text = buildAiAnalysis(result, branding);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        return false;
      }
      aiCopied.value = true;
      if (aiCopyTimer) clearTimeout(aiCopyTimer);
      aiCopyTimer = setTimeout(() => {
        aiCopied.value = false;
      }, 2500);
      return true;
    } catch {
      return false;
    }
  }

  return {
    exportBatchZip,
    exportMarkdown,
    exportJSON,
    exportText,
    exportHtml,
    exportPdfViaBrowserPrint,
    shareReport,
    shareUrl,
    shareError,
    sharedReport,
    sharing,
    clearShare,
    copyAiAnalysis,
    aiCopied,
    buildAiAnalysisText,
  };
}
