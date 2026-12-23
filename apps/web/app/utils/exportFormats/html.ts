/**
 * Self-contained HTML report builder — moved verbatim out of
 * composables/useReportExport.ts (Task F5). Pure function: no DOM, no Vue,
 * no side effects (this is the SSR / no-live-DOM fallback; the live-DOM
 * snapshot path — snapshotReport() — stays in the composable since it reads
 * `document`).
 */
import {
  FINGERPRINT_LABEL,
  FINGERPRINT_NOTE,
  fileHash,
  shortFingerprint,
} from "~/utils/fileFingerprint";
import type { CellsToFix } from "~/utils/tableCells";
import type { ImagesToFix } from "~/utils/imagePlaces";
import type { TablesToFix } from "~/utils/tablePlaces";
import type { OfficeToFix } from "~/utils/officePlaces";
import { escapeHtml } from "~/utils/escapeHtml";
import { BEYOND_WCAG_21_LABEL, BEYOND_WCAG_21_NOTE, beyondWcag21 } from "~/utils/beyondWcag21";
import { naReasonFor } from "~/utils/modeDivergence";
import { BANNER_EYEBROW, bannerMetaLine, fileTypeLabel } from "~/utils/reportBanner";
import { buildActionPlan, publicationVerdict } from "~/utils/actionPlan";
import { FIX_STEPS_VERSION_NOTE } from "~/utils/fixStepVersions";
import { tallySeverity } from "~/utils/severityTally";
import { emptyPlanSentence, publicationStatus, verdictHeadline } from "~/utils/publicationStatus";
import { gradeColor, severityColor, safeHttpUrl } from "@file-audit/shared";
import {
  type ReportResult,
  type BrandingInfo,
  type ConformanceVerdict,
  gradeLabel,
  getScoreProfiles,
  standardsBasis,
  conformanceHeading,
  timestamp,
  profileLabel,
} from "./shared";
import { findingMark, type FindingTone } from "~/utils/findings";

// The export is a dark page, so these are main.css's dark-theme `--icon-*`
// values (plus the card's amber guidance arrow and a muted grey for signals).
const EXPORT_TONE_HEX: Record<FindingTone, string> = {
  pass: "#22c55e",
  fail: "#ef4444",
  na: "#eab308",
  info: "#60a5fa",
  guidance: "#fbbf24",
  plain: "#999",
};

// Renders the conformance verdict as a self-contained HTML block, mirroring
// the on-screen gate. Every WCAG criterion links to its W3C "Understanding"
// page.
function conformanceHtmlBlock(c: ConformanceVerdict, wcagVersion: string): string {
  const fail = c.status === "fail";
  const failuresHtml = c.failures.length
    ? `<ul style="font-size:13px;color:#ccc;margin:12px 0 0;padding-left:20px">${c.failures
        .map(
          (f) =>
            `<li style="margin-bottom:6px"><a href="${escapeHtml(safeHttpUrl(f.url) ?? "#")}" target="_blank" rel="noopener noreferrer" style="font-family:monospace;font-weight:700;color:#60a5fa">${escapeHtml(f.sc)} ${escapeHtml(f.name)}</a> <span style="color:#888">(Level ${escapeHtml(f.level)})</span>${(f as { likely?: boolean }).likely ? ' <span style="font-size:11px;font-weight:700;text-transform:uppercase;color:#d97706">Likely — please verify</span>' : ""} — ${escapeHtml(f.issue)}</li>`,
        )
        .join("")}</ul>`
    : "";
  const naHtml = c.notAssessed.length
    ? `<p style="font-size:13px;color:#888;margin:12px 0 0">Not evaluated automatically: ${c.notAssessed
        .map(
          (n) =>
            `<a href="${escapeHtml(safeHttpUrl(n.url) ?? "#")}" target="_blank" rel="noopener noreferrer" style="color:#60a5fa">${escapeHtml(n.sc)} ${escapeHtml(n.name)}</a>`,
        )
        .join(", ")}. These still require manual review.</p>`
    : "";
  const beyond21 = beyondWcag21(c);
  const beyondHtml = beyond21.length
    ? `<p style="font-size:13px;color:#888;margin:12px 0 0">${escapeHtml(BEYOND_WCAG_21_LABEL)}: ${beyond21
        .map(
          (n) =>
            `<a href="${escapeHtml(safeHttpUrl(n.url) ?? "#")}" target="_blank" rel="noopener noreferrer" style="color:#60a5fa">${escapeHtml(n.sc)} ${escapeHtml(n.name)}</a>`,
        )
        .join(", ")}. ${escapeHtml(BEYOND_WCAG_21_NOTE)}</p>`
    : "";
  return `<div style="background:${fail ? "#ef444415" : "#1a1a1a"};border:1px solid ${fail ? "#ef4444" : "#333"};border-radius:12px;padding:16px 20px;margin-bottom:24px">
    <p style="font-size:15px;font-weight:700;color:${fail ? "#ef4444" : "#aaa"};margin:0 0 8px">${fail ? "⚠ " : ""}${escapeHtml(conformanceHeading(c, wcagVersion))}</p>
    <p style="font-size:13px;color:#ccc;margin:0">${escapeHtml(c.headline)}</p>
    ${failuresHtml}
    ${naHtml}
    ${beyondHtml}
    <p style="font-size:12px;color:#777;margin:12px 0 0;padding-top:10px;border-top:1px solid #333">${escapeHtml(standardsBasis(wcagVersion))}</p>
  </div>`;
}

/** The exact cells to fix, above a step's routes. */
function whereList(where: CellsToFix | undefined): string {
  if (!where) return "";
  const items = where.cells.map(
    (c) =>
      `<li><strong style="color:#fff">${escapeHtml(c.place)}</strong>` +
      `${c.caption ? ` (table \u201c${escapeHtml(c.caption)}\u201d)` : ""}` +
      `${c.text ? `: \u201c${escapeHtml(c.text)}\u201d` : ""}. ${escapeHtml(c.action)}.</li>`,
  );
  if (where.more) items.push(`<li>${escapeHtml(where.more)}</li>`);
  return `<p style="font-size:13px;color:#fff;margin:8px 0 0"><strong>Where to fix it</strong></p><ul style="font-size:13px;color:#ddd;margin:4px 0 0;padding-left:18px">${items.join("")}</ul>`;
}

/** Word, PowerPoint, Excel: the items to fix, above a step's routes. */
function whereOfficeList(where: OfficeToFix | undefined): string {
  if (!where) return "";
  const items = where.items.map(
    (c) =>
      `<li><strong style="color:#fff">${escapeHtml(c.place)}</strong>. ${escapeHtml(c.action)}.</li>`,
  );
  if (where.more) items.push(`<li>${escapeHtml(where.more)}</li>`);
  return `<p style="font-size:13px;color:#fff;margin:8px 0 0"><strong>Where to find each ${escapeHtml(where.kind)}</strong></p><ul style="font-size:13px;color:#ddd;margin:4px 0 0;padding-left:18px">${items.join("")}</ul>`;
}

/** The tables to fix as a whole, above a step's routes. */
function whereTablesList(where: TablesToFix | undefined): string {
  if (!where) return "";
  const items = where.tables.map(
    (c) =>
      `<li><strong style="color:#fff">${escapeHtml(c.place)}</strong>. ${escapeHtml(c.detail)}. ${escapeHtml(c.action)}.</li>`,
  );
  if (where.more) items.push(`<li>${escapeHtml(where.more)}</li>`);
  return `<p style="font-size:13px;color:#fff;margin:8px 0 0"><strong>Where to find each table</strong></p><ul style="font-size:13px;color:#ddd;margin:4px 0 0;padding-left:18px">${items.join("")}</ul>`;
}

/** The exact images to fix, above a step's routes. */
function whereImagesList(where: ImagesToFix | undefined): string {
  if (!where) return "";
  const items = where.images.map(
    (c) =>
      `<li><strong style="color:#fff">${escapeHtml(c.place)}</strong>` +
      `${c.position ? `, ${escapeHtml(c.position)}` : ""}. ${escapeHtml(c.action)}.</li>`,
  );
  if (where.more) items.push(`<li>${escapeHtml(where.more)}</li>`);
  return `<p style="font-size:13px;color:#fff;margin:8px 0 0"><strong>Where to find each image</strong></p><ul style="font-size:13px;color:#ddd;margin:4px 0 0;padding-left:18px">${items.join("")}</ul>`;
}

export function buildHtml(result: ReportResult, branding: BrandingInfo): string {
  const hash = fileHash(result);
  const scoreProfiles = getScoreProfiles(result, branding.wcagVersion);
  // Shared grade/severity palette — same source the live pages use.
  const gc = (grade: string) => gradeColor(grade);
  const sc = (sev: string | null) => severityColor(sev);

  // Guard: URL page-audit rows in shared_reports have no categories[].
  const planCats = Array.isArray(result.categories) ? result.categories : [];

  // Mirror the live/shared Score Table exactly: scored categories in the main
  // body, then a "Not Included in Scoring" section listing the N/A ones and
  // distinguishing "Not assessed" from "Not applicable" (as the NaCell does).
  const scoredCats = planCats.filter((c) => c.score !== null);
  const naCats = planCats.filter((c) => c.score === null);

  const catRows = scoredCats
    .map((cat) => {
      const score = escapeHtml(String(cat.score));
      const sev = cat.severity || "N/A";
      // No per-category letter (2026-09-01): it gets read as the document's
      // grade. The score keeps the band colour; severity is the judgment.
      return `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid #222">${escapeHtml(cat.label)}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #222;text-align:center;font-family:monospace;color:${gc(cat.grade || "")}">${score}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #222;text-align:center"><span style="color:${sc(cat.severity)};background:${sc(cat.severity)}15;padding:2px 8px;border-radius:12px;font-size:12px">${escapeHtml(sev)}</span></td>
    </tr>`;
    })
    .join("\n");

  const naRows = naCats.length
    ? `<tr><td colspan="3" style="padding:8px 12px;border-top:1px solid #333;background:#161616;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888">Not Included in Scoring</td></tr>` +
      naCats
        .map((cat) => {
          const naLabel = cat.notAssessed ? "Not assessed" : "Not applicable";
          const reason = naReasonFor(cat, result.fileType);
          return `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid #222;color:#888">${escapeHtml(cat.label)}<div style="font-size:11px;color:#666;margin-top:2px">${escapeHtml(reason)}</div></td>
      <td style="padding:8px 12px;border-bottom:1px solid #222;text-align:center;color:#888;font-size:12px">${escapeHtml(naLabel)}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #222;text-align:center;color:#666">—</td>
    </tr>`;
        })
        .join("\n")
    : "";

  // Detailed findings only for scored categories — the live page shows fix
  // detail for scored categories, not the N/A ones (those carry their reason
  // inline in the table above).
  const detailSections = scoredCats
    .map((cat) => {
      const scoreStr = cat.score !== null ? escapeHtml(`${cat.score}/100`) : "N/A";

      const findingsHtml = cat.findings
        .map((f) => {
          // Same mark the live card draws (findingMark) — never a per-line
          // keyword guess, which put green ticks on real failures.
          const { icon, tone } = findingMark(f, cat.score);
          const color = EXPORT_TONE_HEX[tone];
          return `<div style="display:flex;gap:8px;margin-bottom:4px;font-size:14px;color:#ccc">
        <span style="color:${color};font-weight:bold;flex-shrink:0">${icon}</span>
        <span>${escapeHtml(f)}</span>
      </div>`;
        })
        .join("\n");

      const linksHtml = cat.helpLinks?.length
        ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #1a1a1a">
          <div style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px">Learn more</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${cat.helpLinks.map((l) => `<a href="${escapeHtml(safeHttpUrl(l.url) ?? "#")}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:#60a5fa;background:#3b82f610;padding:4px 10px;border-radius:6px;text-decoration:none">${escapeHtml(l.label)} ↗</a>`).join("\n")}
          </div>
        </div>`
        : "";

      const explanationHtml = cat.explanation
        ? `<div style="margin-bottom:12px;font-size:13px;color:#888;background:#0d0d0d;border:1px solid #1a1a1a;border-radius:8px;padding:10px 14px">
          <strong style="color:#aaa">What this checks:</strong> ${escapeHtml(cat.explanation)}
        </div>`
        : "";

      const sevBadge = cat.severity
        ? `<span style="color:${sc(cat.severity)};background:${sc(cat.severity)}15;padding:2px 10px;border-radius:12px;font-size:12px;margin-left:auto">${escapeHtml(cat.severity)}</span>`
        : "";

      return `<div style="background:#111;border:1px solid #222;border-radius:12px;padding:20px;margin-bottom:12px">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
        <h3 style="margin:0;font-size:16px;color:#fff">${escapeHtml(cat.label)}</h3>
        <span style="font-family:monospace;font-size:14px;color:${gc(cat.grade || "")}">${scoreStr}</span>
        ${sevBadge}
      </div>
      ${explanationHtml}
      ${findingsHtml}
      ${linksHtml}
    </div>`;
    })
    .join("\n");

  const warningsHtml = result.warnings?.length
    ? `<div style="background:#854d0e15;border:1px solid #854d0e30;border-radius:12px;padding:14px;margin-bottom:20px">
        ${result.warnings.map((w) => `<p style="color:#fbbf24;font-size:14px;margin:0">${escapeHtml(w)}</p>`).join("\n")}
      </div>`
    : "";

  const scannedHtml = result.isScanned
    ? `<div style="background:#f9731615;border:1px solid #f9731630;border-radius:12px;padding:14px;margin-bottom:20px">
        <p style="color:#fdba74;font-size:14px;font-weight:500;margin:0">This document appears to be a scanned image. Screen readers cannot access its content. OCR and full remediation are required.</p>
      </div>`
    : "";

  const scoreProfilesHtml =
    scoreProfiles.length > 1
      ? `<div style="background:#111;border:1px solid #222;border-radius:12px;padding:16px 20px;margin-bottom:24px">
          <h2 style="font-size:14px;color:#aaa;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.05em">Score Profiles</h2>
          <p style="font-size:13px;color:#888;margin:0 0 12px">Primary report view: ${escapeHtml(profileLabel("strict"))}</p>
          ${scoreProfiles
            .map(
              (
                profile,
              ) => `<div style="margin-bottom:10px;padding:10px 12px;border:1px solid #222;border-radius:10px;background:#0d0d0d">
                <div style="font-size:14px;font-weight:700;color:#fff">${escapeHtml(profile.label)} — <span style="color:${gc(profile.grade)}">${escapeHtml(String(profile.overallScore))}/100 (${escapeHtml(profile.grade)})</span></div>
                <div style="font-size:12px;color:#888;margin-top:4px">${escapeHtml(profile.description)}</div>
              </div>`,
            )
            .join("")}
        </div>`
      : "";

  const conformanceHtml = result.conformance
    ? conformanceHtmlBlock(result.conformance, branding.wcagVersion)
    : "";

  // Hero verdict, mirroring ReportGradeHero exactly: when something blocks
  // publication the blocker leads on its own and is coloured by severity, so a
  // downloaded report can never read "Excellent — not ready to publish" in
  // grade-green while the on-screen report says otherwise.
  const heroVerdict = (() => {
    if (!planCats.length) {
      return { label: gradeLabel(result.grade), color: gc(result.grade) };
    }
    const v = publicationVerdict(planCats, result.conformance);
    return v.tone === "critical"
      ? { label: v.text, color: sc("Critical") }
      : { label: verdictHeadline(gradeLabel(result.grade), v), color: gc(result.grade) };
  })();

  const tally = tallySeverity(planCats);
  const tile = (count: number, label: string, icon: string, color: string) =>
    `<div style="flex:1;border:1px solid ${count ? color + "40" : "#333"};background:${count ? color + "12" : "transparent"};border-radius:12px;padding:10px 12px;text-align:center">
      <div style="font-size:24px;font-weight:800;color:${count ? color : "#888"};line-height:1.2">${count}</div>
      <div style="font-size:10px;font-weight:600;color:${count ? color : "#888"}">${icon} ${label}</div>
    </div>`;
  const tilesHtml = `<div style="display:flex;gap:8px;max-width:520px;margin:0 auto 24px">
    ${tile(tally.critical, "CRITICAL", "⛔", "#ef4444")}
    ${tile(tally.moderate, "MODERATE", "⚠", "#eab308")}
    ${tile(tally.minor, "MINOR", "ⓘ", "#3b82f6")}
  </div>`;

  const tilesOrEmpty = planCats.length ? tilesHtml : "";

  const plan = buildActionPlan(
    planCats,
    result.fileType,
    result.pdfMetadata?.creator,
    result.conformance,
  );
  const pubStatus = publicationStatus(planCats, result.conformance);
  const planHtml = !planCats.length
    ? "" // page-audit shape: no plan section at all, never a false pass card
    : plan.length
      ? `<h2 style="font-size:18px;margin-bottom:4px">Your Action Plan</h2>
       <p style="font-size:12px;color:#888;margin:0 0 6px">Fix these in order, then re-upload to verify.</p>
       <p style="font-size:11px;color:#888;margin:0 0 12px">${escapeHtml(FIX_STEPS_VERSION_NOTE)}</p>
       <ol style="list-style:none;margin:0 0 30px;padding:0">
       ${plan
         .map((s) => {
           const routes = s.routes
             .map(
               (r) =>
                 `<p style="font-size:13px;color:#ccc;margin:6px 0 0"><strong style="color:${r.tool === "source" ? "#86efac" : "#fbbf24"}">${escapeHtml(r.label)}:</strong> ${r.steps.map(escapeHtml).join(" → ")}</p>`,
             )
             .join("");
           return `<li style="background:#111;border:1px solid ${s.severity === "Critical" ? "#ef444435" : "#222"};border-radius:10px;padding:12px 16px;margin-bottom:10px">
             <p style="margin:0;font-size:14px"><strong style="color:${sc(s.severity)}">${s.rank}.</strong> <strong style="color:#fff">${escapeHtml(s.title)}</strong>
             <span style="color:${sc(s.severity)};background:${sc(s.severity)}15;padding:1px 8px;border-radius:12px;font-size:11px;margin-left:6px">${escapeHtml(s.severity)}</span></p>
             <p style="font-size:12px;color:#999;margin:6px 0 0">${escapeHtml(s.why)}</p>
             ${whereList(s.where)}
             ${whereImagesList(s.whereImages)}
             ${whereTablesList(s.whereTables)}
             ${whereOfficeList(s.whereOffice)}
             ${routes}
           </li>`;
         })
         .join("\n")}
       </ol>`
      : pubStatus.mayClaimPass
        ? `<div style="background:#22c55e10;border:1px solid #22c55e30;border-radius:12px;padding:14px;margin-bottom:30px">
        <p style="color:#86efac;font-size:14px;font-weight:600;margin:0">✓ Nothing to fix — this document passes all automated checks.</p>
      </div>`
        : // No scored step, yet the gate does not allow a pass (a confirmed
          // failure in a category with no step, or no verdict at all).
          `<div style="background:#eab30810;border:1px solid #eab30840;border-radius:12px;padding:14px;margin-bottom:30px">
        <p style="color:#fde047;font-size:14px;font-weight:600;margin:0">${escapeHtml(emptyPlanSentence(pubStatus))}</p>
      </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accessibility Report — ${escapeHtml(result.filename)}</title>
<style>
  body { background:#0a0a0a; color:#f5f5f5; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; margin:0; padding:40px 20px; line-height:1.5; overflow-wrap:anywhere }
  .container { max-width:800px; margin:0 auto }
  a { color:#60a5fa }
  .file-banner { display:flex; align-items:flex-start; gap:14px; border:1px solid #333; border-radius:12px; padding:16px 20px; margin-bottom:28px }
  .file-banner .doc { font-size:28px; line-height:1.2 }
  .file-banner .eyebrow { font-size:11px; text-transform:uppercase; letter-spacing:0.08em; color:#888; margin:0 }
  .file-banner .fname { font-size:20px; font-weight:700; color:#fff; margin:2px 0; word-break:break-word }
  .file-banner .meta { font-size:13px; color:#888; margin:0 }
  .limit-band { max-width:640px; margin:0 auto 30px; text-align:left; border:1px solid rgba(245,158,11,.6); border-radius:12px; overflow:hidden }
  .lb-head { background:#fbbf24; color:#111; font-weight:800; font-size:15px; margin:0; padding:10px 20px }
  .limit-band .lb-b { font-size:13px; color:#ccc; margin:0; padding:12px 20px 16px; background:rgba(245,158,11,.07); line-height:1.55 }
  @media print { body { background:#fff; color:#000 } .container { max-width:100% }
    .file-banner { border-color:#bbb } .file-banner .fname { color:#000 } .file-banner .eyebrow, .file-banner .meta { color:#333 }
    .limit-band { border-color:#946300; background:#fff } .lb-head { color:#000 } .limit-band .lb-b { color:#333; background:#fff } }
</style>
</head>
<body>
<div class="container">

  <div class="file-banner">
    <span class="doc" aria-hidden="true">📄</span>
    <div style="min-width:0">
      <p class="eyebrow">${BANNER_EYEBROW}</p>
      <h1 class="fname">${escapeHtml(result.filename)}</h1>
      <p class="meta">${escapeHtml(bannerMetaLine(result.pageCount, result.fileType))}${result.isScanned ? " · Scanned" : ""}</p>
      ${hash ? `<p class="meta">${FINGERPRINT_LABEL}: ${shortFingerprint(result)}<br>SHA-256: ${hash}<br>${FINGERPRINT_NOTE}</p>` : ""}
    </div>
  </div>

  <p style="text-align:center;font-size:24px;font-weight:700;margin:0 0 4px">${fileTypeLabel(result.fileType)} Accessibility Report</p>
  <p style="text-align:center;font-size:13px;color:#888;margin-top:0">${timestamp()}</p>

  <div style="text-align:center;margin:30px 0">
    <div style="width:120px;height:120px;border-radius:50%;border:4px solid ${gc(result.grade)};background:${gc(result.grade)}15;display:inline-flex;align-items:center;justify-content:center">
      <span style="font-size:56px;font-weight:900;color:${gc(result.grade)}">${escapeHtml(result.grade)}</span>
    </div>
    <p style="font-size:24px;font-weight:bold;margin:12px 0 4px">${escapeHtml(String(result.overallScore))}<span style="font-size:16px;color:#888">/100</span></p>
    <p style="font-size:14px;color:${heroVerdict.color};font-weight:500;margin:0">${escapeHtml(heroVerdict.label)}</p>
  </div>

  <div class="limit-band">
    <p class="lb-head">&#9888; Automated checks cover a subset — a person checks the rest</p>
    <p class="lb-b">This score covers the machine-checkable share of accessibility — roughly 30&ndash;40% of issues in independent tests (the UK government&rsquo;s ten-tool study found the best checker caught 41% of planted barriers; Deque&rsquo;s own audit data, the most optimistic figure on record, reaches 57% of issue volume). No automated checker — this one, Adobe Acrobat&rsquo;s, PAC, Word&rsquo;s — can tell you the document works in a screen reader: whether the alt text describes each image, headings match their sections, and the reading order makes sense can only be confirmed by a person. If you have additional questions about file accessibility, contact your agency accessibility coordinator.</p>
  </div>
  ${tilesOrEmpty}

  ${conformanceHtml}
  ${scannedHtml}
  ${warningsHtml}
  ${planHtml}
  ${scoreProfilesHtml}

  <div style="background:#111;border:1px solid #222;border-radius:12px;padding:16px 20px;margin-bottom:24px">
    <h2 style="font-size:14px;color:#aaa;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.05em">Executive Summary</h2>
    <p style="font-size:14px;color:#ccc;margin:0">${escapeHtml(result.executiveSummary)}</p>
  </div>

  <h2 style="font-size:18px;margin-bottom:12px">Category Scores</h2>
  <table style="width:100%;border-collapse:collapse;background:#111;border:1px solid #222;border-radius:12px;overflow:hidden;margin-bottom:30px">
    <thead>
      <tr style="background:#222">
        <th style="padding:8px 12px;text-align:left;font-size:12px;color:#aaa;text-transform:uppercase">Category</th>
        <th style="padding:8px 12px;text-align:center;font-size:12px;color:#aaa;text-transform:uppercase">Score</th>
        <th style="padding:8px 12px;text-align:center;font-size:12px;color:#aaa;text-transform:uppercase">Severity</th>
      </tr>
    </thead>
    <tbody>
      ${catRows}${naRows}
    </tbody>
  </table>

  <h2 style="font-size:18px;margin-bottom:12px">Detailed Findings</h2>
  ${detailSections}

  <div style="margin-top:40px;padding-top:16px;border-top:1px solid #222;text-align:center">
    <p style="font-size:12px;color:#555">Report generated by <a href="${branding.siteUrl}" target="_blank" rel="noopener noreferrer" style="color:#60a5fa">${branding.appName}</a> — ${timestamp()}</p>
  </div>

</div>
</body>
</html>`;
}
