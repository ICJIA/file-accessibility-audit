/**
 * A printable checklist of the checks only a person can make (2026-12-03).
 *
 * The report says, on every grade, that automation covers only part of
 * accessibility and lists what a person still has to look at. That list was
 * prose: nothing to tick, nowhere to say who looked or when. This is the same
 * list as a page to work through and keep: a box for each check, a line for
 * notes, and a place to sign. The boxes are real checkboxes, so they can be
 * ticked on screen before printing as well as with a pen afterwards.
 *
 * Built from the same data as the printable action steps (manual checks and
 * the criteria this tool does not evaluate), so the two never disagree.
 * Everything from the report is escaped: on a shared page it arrives from
 * stored JSON.
 */
import type { ManualCheck } from "~/utils/manualReview";
import { escapeHtml } from "~/utils/escapeHtml";
import {
  BEYOND_WCAG_21_LABEL,
  BEYOND_WCAG_21_NOTE,
  beyondWcag21,
  type BeyondWcag21Criterion,
} from "~/utils/beyondWcag21";

export interface HandChecklistOptions {
  filename: string;
  /** "PDF", "Word document" … for the heading line. */
  fileTypeLabel?: string | null;
  manualChecks?: Array<ManualCheck & { label: string }>;
  notAssessed?: Array<{ sc: string; name: string; level: string; reason?: unknown }>;
  /** The WCAG 2.2-only notes, from beyondWcag21(). In a list of their own,
   *  and in no count: they are not part of WCAG 2.1. */
  beyond21?: BeyondWcag21Criterion[];
  appName?: string;
  reportUrl?: string | null;
  generatedAt?: Date;
}

const STYLE = `
  * { box-sizing: border-box; }
  body { font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: #111; background: #fff;
    max-width: 46rem; margin: 2rem auto; padding: 0 1.25rem; }
  h1 { font-size: 1.6rem; margin: 0 0 .25rem; }
  h2 { font-size: 1.15rem; margin: 2rem 0 .5rem; padding-bottom: .25rem; border-bottom: 2px solid #111; }
  .sub { margin: 0; color: #333; }
  .meta { margin: .25rem 0 1rem; color: #555; font-size: .85rem; }
  .how { margin: 1rem 0; padding: .75rem 1rem; border: 1px solid #111; }
  ol { list-style: none; margin: 0; padding: 0; }
  li { padding: .75rem 0; border-bottom: 1px solid #bbb; break-inside: avoid; }
  label { display: flex; gap: .75rem; align-items: flex-start; cursor: pointer; }
  input[type=checkbox] { width: 1.25rem; height: 1.25rem; margin: .15rem 0 0; flex: none; accent-color: #111; }
  .what { font-weight: 700; }
  .look { display: block; margin-top: .15rem; }
  .why { display: block; margin-top: .15rem; color: #444; font-size: .9rem; }
  .notes { margin: .5rem 0 0 2rem; color: #555; font-size: .85rem; }
  .notes span { display: inline-block; width: 85%; border-bottom: 1px solid #888; height: 1.1rem; vertical-align: bottom; }
  .sign { margin-top: 2rem; display: grid; grid-template-columns: max-content 1fr; gap: 1.1rem .75rem; align-items: end; }
  .sign span:nth-child(even) { border-bottom: 1px solid #111; height: 1.5rem; }
  footer { margin-top: 2rem; font-size: .8rem; color: #555; }
  @media print {
    body { margin: 0 auto; }
    a { color: #111; }
    .noprint { display: none; }
  }
`;

const notes = `<p class="notes" aria-hidden="true">Notes: <span></span></p>`;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

export function buildHandChecklist(input: HandChecklistOptions): string {
  // Stored reports from before the seal (v1.168) can carry anything: keep
  // only entries that are what they claim to be (red/blue 2026-12-03).
  const o: HandChecklistOptions = {
    ...input,
    manualChecks: (Array.isArray(input.manualChecks) ? input.manualChecks : []).filter(
      (c) => c && typeof c === "object" && str(c.label) && str(c.confirm),
    ),
    notAssessed: (Array.isArray(input.notAssessed) ? input.notAssessed : []).filter(
      (c) => c && typeof c === "object" && str(c.sc) && str(c.name) && str(c.level),
    ),
  };
  const when = (o.generatedAt ?? new Date()).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const appName = o.appName ?? "ICJIA Accessibility Audit";
  let n = 0;
  const box = (id: string, inner: string) =>
    `<li><label for="${id}"><input type="checkbox" id="${id}"><span>${inner}</span></label>${notes}</li>`;

  const manual = (c: ManualCheck & { label: string }) =>
    box(
      `c${++n}`,
      `<span class="what">${escapeHtml(c.label)}</span>` +
        `<span class="look">${escapeHtml(c.confirm)}</span>` +
        `<span class="why">${
          c.tone === "caution"
            ? `Not checked automatically: ${escapeHtml(str(c.verified))}`
            : `What the automated check found: ${escapeHtml(str(c.verified))}`
        }</span>`,
    );
  // A "caution" check did not pass — it was left out of the scoring — so it
  // belongs with the things the tool did not check, never under "passed".
  const checks = (o.manualChecks ?? []).filter((c) => c.tone !== "caution").map(manual);
  const cautions = (o.manualChecks ?? []).filter((c) => c.tone === "caution").map(manual);
  const criterion = (c: { sc: string; name: string; level: string; reason?: unknown }) => {
    const reason = typeof c.reason === "string" ? c.reason : "";
    return box(
      `c${++n}`,
      `<span class="what">WCAG ${escapeHtml(c.sc)} ${escapeHtml(c.name)}${c.level ? ` (Level ${escapeHtml(c.level)})` : ""}</span>` +
        (reason ? `<span class="look">${escapeHtml(reason)}</span>` : ""),
    );
  };
  const criteria = (o.notAssessed ?? []).map(criterion);
  // After the others, so the boxes are numbered in the order they are read.
  const beyond = beyondWcag21({ notAssessedBeyond21: input.beyond21 }).map(criterion);
  const unchecked = [...cautions, ...criteria];

  const total = checks.length + unchecked.length;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Personal checklist — ${escapeHtml(o.filename)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>Checks only a person can make</h1>
<p class="sub">${escapeHtml(o.filename)}${o.fileTypeLabel ? ` · ${escapeHtml(o.fileTypeLabel)}` : ""}</p>
<p class="meta">From the report generated ${escapeHtml(when)} by ${escapeHtml(appName)}${
    o.reportUrl ? ` · <a href="${escapeHtml(o.reportUrl)}">${escapeHtml(o.reportUrl)}</a>` : ""
  }</p>
<div class="how">
<p class="sub"><strong>How to use this list.</strong> An automated check can only test part of
accessibility. These ${total} item${total === 1 ? "" : "s"} need a person: open the document, look at each one, and
tick the box when it is right. Write down anything you fix or anything you are unsure of. A box left empty is a
check still to do. Keep the signed page with the document's records.</p>
<p class="sub noprint" style="margin-top:.5rem">You can tick the boxes here before printing, or print the page and tick them by hand.</p>
</div>
${
  checks.length
    ? `<h2>Passed the automated check — confirm it is right</h2><ol>${checks.join("")}</ol>`
    : ""
}
${unchecked.length ? `<h2>Not checked by the tool at all</h2><ol>${unchecked.join("")}</ol>` : ""}
${
  beyond.length
    ? `<h2>${escapeHtml(BEYOND_WCAG_21_LABEL)}</h2><p class="sub">${escapeHtml(BEYOND_WCAG_21_NOTE)}</p><ol>${beyond.join("")}</ol>`
    : ""
}
${
  total === 0
    ? `<p>The report lists no checks for a person on this document. A person should still read it through once before it is published.</p>`
    : ""
}
<h2>Signed off</h2>
<div class="sign">
<span>Checked by</span><span></span>
<span>Date</span><span></span>
<span>Signature</span><span></span>
</div>
</main>
<footer>No automated audit can tell you a document is accessible — it can only tell you where it definitely
is not. This list is the part of the work that needs a person.</footer>
</body>
</html>`;
}
