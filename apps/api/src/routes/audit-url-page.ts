import { Router, Request, Response, type IRouter, type NextFunction } from "express";
import { forLog } from "../services/logSanitize.js";
import { engineVersion } from "../services/engineVersion.js";
import crypto from "node:crypto";
import {
  analyzeLimiter,
  pageAuditLimiter,
  isPrivilegedRequest,
  markServedFromStore,
} from "../middleware/rateLimiter.js";
import { recordAudit, recordAuditFailure, storedUrlLabel } from "../services/auditLog.js";
import { DEPLOY, SHARED_REPORTS } from "#config";
import db from "../db/sqlite.js";
import { isAllowedPort, isAllowedUrl } from "../services/urlPolicy.js";

/** The privileged page audit skips the host allowlist, never the port rule. */
function isPublicPortUrl(raw: string): boolean {
  try {
    return isAllowedPort(new URL(raw));
  } catch {
    return false;
  }
}
import { auditPage, type PageAuditResult } from "../services/pageAuditor.js";
import { sanitizeStoredReport } from "../services/reportSanitize.js";
import { classifyAuditFailure } from "../services/auditFailure.js";
import { setBusyRetryAfter } from "../services/busy.js";
import { sendApiError } from "../services/apiError.js";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// POST /api/audit-url-page
// ---------------------------------------------------------------------------
// Companion to /api/audit-url, for HTML pages instead of PDFs. Used by
// filecap's fleet audit pipeline: each PDF in the inventory carries one or
// more pageUrls in its references[] (the pages a manager would visit to
// click to the file), and the manager asks "is THAT page itself
// accessible?" — this endpoint is the answer.
//
// Renders the URL in headless Chromium, runs axe-core against the rendered
// DOM, persists a shareable shared_reports row, returns a fleet-CSV-
// friendly summary with the same { score, grade, reportUrl } shape the
// PDF endpoint emits.
//
// Body: { url: string, force?: boolean }
// Auth: the service token (API_PRIVILEGED_TOKEN), since 2026-12-23 — see
// requireServiceToken below. Not a user account: the tool has none.
//
// Hash-based dedup keyed by sha256(url) — same URL won't re-render while
// an unexpired report exists. Pass force=true to bypass.
//
// Response shape:
//   {
//     url:           "https://icjia.illinois.gov/news/meetings/...",
//     pageTitle:     "ICJIA — Authority Board Meeting · April 9, 2026",
//     audited:       "2026-05-19T17:32:11.000Z",
//     axe: {
//       score:          87,
//       grade:          "B",
//       violationCount: 5,
//       bySeverity:     { critical: 0, serious: 2, moderate: 2, minor: 1 },
//       violations:     [ { id, impact, description, helpUrl, tags, nodeCount, nodes } … ],
//       incomplete:     [ { id, impact, description, helpUrl, tags, nodeCount, nodes } … ]
//     },
//     reportId:        "<32 hex chars>",
//     reportUrl:       "https://audit.icjia.app/page-report/<id>",
//     reportExpiresAt: "2027-05-19T17:32:11.000Z",
//     cached:          false
//   }
// ---------------------------------------------------------------------------

interface DedupRow {
  id: string;
  report_json: string;
  expires_at: string;
}

function getReportBaseUrl(): string {
  const isProduction = process.env.NODE_ENV === "production";
  return isProduction ? DEPLOY.PRODUCTION_URL : DEPLOY.DEV_FRONTEND_URL;
}

function buildPageReportUrl(id: string): string {
  return `${getReportBaseUrl()}/page-report/${id}`;
}

/**
 * The page's identity for the stored-report lookup: the address as a browser
 * would request it, without the part after `#` (never sent to the server),
 * with the query's parameters in a fixed order. `…/about#a`, `…/about#b` and
 * `…/about` are one page; `?b=2&a=1` and `?a=1&b=2` are one page. A query is
 * otherwise kept: `?id=7` and `?id=8` are different pages.
 */
export function pageIdentity(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    u.searchParams.sort();
    return u.href;
  } catch {
    return url;
  }
}

const sha256 = (s: string): string => crypto.createHash("sha256").update(s).digest("hex");

/**
 * This route is for the service token only (2026-12-23). It opens a live page,
 * scripts included, in a browser on this server, and that browser runs without
 * Chromium's own sandbox (services/pageAuditor.ts). Open to everyone, it let
 * anybody choose any page of any approved site for it to run. Nothing on this
 * site calls it; the fleet audit does, and holds the token. No token set on
 * the server = the route is off. Refused before the address is looked at, so
 * the answer is the same for every address.
 */
function requireServiceToken(req: Request, res: Response, next: NextFunction): void {
  if (isPrivilegedRequest(req)) {
    next();
    return;
  }
  sendApiError(res, 403, {
    error: "Page audits need the service token.",
    details:
      "This endpoint is used by ICJIA's own inventory tools. Documents can be checked without a token.",
  });
}

router.post(
  "/audit-url-page",
  analyzeLimiter,
  requireServiceToken,
  // Each new page audit starts a browser, so it has an allowance of its own
  // (RATE_LIMITS.pageAudit).
  pageAuditLimiter,
  async (req: Request, res: Response) => {
    try {
      const url = req.body?.url;
      if (typeof url !== "string" || url.length === 0) {
        res.status(400).json({ error: "Missing required field: url" });
        return;
      }
      // `force` is for the service token only (red/blue review 2026-11-30):
      // each forced call stores another report for a year.
      const force =
        isPrivilegedRequest(req) &&
        (req.body?.force === true || req.body?.force === "true" || req.query?.force === "true");

      // Privileged (API_PRIVILEGED_TOKEN) callers may audit any public page;
      // anonymous callers are restricted to the ICJIA / illinois.gov allowlist.
      // The Chromium interceptor's private/reserved-IP block runs on every
      // request regardless, so internal targets stay unreachable either way.
      const privileged = isPrivilegedRequest(req);
      const check = isAllowedUrl(url);
      if (!privileged && !check.ok) {
        res
          .status(400)
          .json({ error: "URL not allowed", details: check.reason, code: "URL_NOT_ALLOWED" });
        return;
      }

      // Page audits dedup by sha256(url) rather than sha256(content) — the
      // page bytes change every render (timestamps, CSRF tokens, etc.) but
      // the page identity is stable. Same identity + unexpired → reuse the
      // cached report. Content-hash only (v1.68.0): with sign-in gone every
      // caller shared one identity anyway.
      // (2026-12-04) The hash was of the address exactly as typed, so adding
      // `#x` — or reordering the query — made a "new" page each time: a new
      // browser load and another stored report. Reports stored before then
      // are still found by the old hash.
      const contentHash = sha256(pageIdentity(url));
      const legacyHash = sha256(url);

      if (!force) {
        const existing = db
          .prepare<[string, string, string]>(
            `SELECT id, report_json, expires_at
               FROM shared_reports
              WHERE content_hash IN (?, ?)
                AND expires_at > ?
              ORDER BY created_at DESC
              LIMIT 1`,
          )
          .get(contentHash, legacyHash, new Date().toISOString()) as DedupRow | undefined;

        if (existing) {
          const cached = JSON.parse(existing.report_json) as PageAuditResult;
          // Answered from the store, no analysis: refunded from the privileged
          // hourly budget (see markServedFromStore in rateLimiter.ts).
          markServedFromStore(req, res);
          res.json({
            url: cached.url,
            pageTitle: cached.pageTitle,
            audited: cached.audited,
            axe: {
              score: cached.score,
              grade: cached.grade,
              violationCount: cached.violationCount,
              bySeverity: cached.bySeverity,
              violations: cached.violations ?? [],
              incomplete: (cached as any).incomplete ?? [],
            },
            reportId: existing.id,
            reportUrl: buildPageReportUrl(existing.id),
            reportExpiresAt: existing.expires_at,
            cached: true,
          });
          return;
        }
      }

      // Fresh audit + persist. isAllowedUrl is passed through to the
      // Chromium request interceptor so document navigations (including any
      // redirect hops) are re-validated against the allowlist, and every
      // request is checked for private/reserved-IP targets (SSRF block).
      let result: PageAuditResult;
      try {
        result = await auditPage(
          url,
          privileged ? (u) => isPublicPortUrl(u) : (u) => isAllowedUrl(u).ok,
        );
      } catch (err: any) {
        if (err?.status === 503) {
          setBusyRetryAfter(res);
          res.status(503).json({
            error: "Server busy",
            details: "Too many page audits are in progress. Please retry shortly.",
          });
          return;
        }
        // v1.88.0: record the failed page audit (null = capacity, recorded nowhere).
        const failure = classifyAuditFailure(err);
        if (failure) {
          recordAuditFailure({
            eventType: "audit-url-page",
            privileged,
            filename: url,
            reason: failure,
          });
        }
        // Log the detail server-side only — never echo raw err.message to
        // the client (it can leak library internals / paths, e.g. a
        // Chromium profile path or an internal stack fragment). Mirrors
        // audit-url.ts's generic-500 pattern; `msg` is still used below to
        // classify the failure, just never returned verbatim.
        //
        // v1.88.0: a classified navigation failure or timeout is an EXPECTED
        // condition — a fleet page URL that turns out to be a download, a slow
        // host — and used to fill the error log with identical stack traces
        // (315 on 2026-08-19). One line, no stack. Anything else keeps the
        // full error.
        const msg = err?.message ?? String(err);
        if (failure === "navigation-failed" || failure === "timeout") {
          console.warn(`[audit-url-page] page audit failed (${failure}): ${forLog(msg)}`);
        } else {
          console.error("audit-url-page: page audit failed:", err);
        }
        if (/timeout|Timeout|net::ERR_/i.test(msg)) {
          res.status(504).json({
            error: "Page navigation timed out",
            details:
              "The page took too long to load or render. Try again, or verify the URL is reachable.",
          });
          return;
        }
        res.status(502).json({
          error: "Page audit failed",
          details:
            "The page could not be rendered or audited. It may be blocking automated access or returning an unexpected error.",
        });
        return;
      }

      // From here on the address is the one that may be STORED and shown: no
      // sign-in details, no fragment. Set on the result itself, so the saved
      // report, the usage row and the reply all carry the same cleaned address.
      result.url = storedUrlLabel(result.url);

      const id = crypto.randomBytes(16).toString("hex");
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + SHARED_REPORTS.EXPIRY_DAYS);
      const reportExpiresAt = expiresAt.toISOString();

      // RB3-5 [pre-merge re-audit]: reports.ts / bulk-from-inventory.ts run
      // every stored report through sanitizeStoredReport() before their
      // shared_reports insert (strips unsafe helpLinks[].url / neutralizes
      // conformance finding urls anywhere in the payload — a stored-XSS
      // guard on the public /report/:id and /page-report/:id pages). This
      // insert skipped that call. No-op today (PageAuditResult carries
      // neither helpLinks nor conformance), but keeps the store-boundary
      // invariant enforced consistently at every insert site. Falls back to
      // the unsanitized result on the
      // (structurally-shouldn't-happen-for-internal-output) failure case,
      // mirroring bulk-from-inventory.ts's insert — result comes from this
      // route's own auditPage() call, not raw client JSON, so there's
      // nothing here for reports.ts's stricter reject-and-400 to guard
      // against.
      const sanitized = sanitizeStoredReport(result);
      const reportToStore = sanitized.ok ? sanitized.report : result;

      db.prepare(
        // engine_version (2026-12-04): the retention sweep keeps a page's
        // reports from its two newest versions. A page report used to carry
        // none, and an un-versioned report counts as a version of its own —
        // so several requests for one page arriving together, each missing
        // the stored report and each storing a new one, could have pushed an
        // older report out. With the version recorded they are one version.
        `INSERT INTO shared_reports (id, filename, report_json, content_hash, expires_at, engine_version)
           VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        // For page audits we put the URL in the `filename` column. The
        // shared_reports table is intentionally generic; the column name
        // is historical (it predates the page-audit route). Stored without
        // any sign-in details or fragment the address carried.
        storedUrlLabel(result.url),
        JSON.stringify(reportToStore),
        contentHash,
        reportExpiresAt,
        engineVersion(),
      );

      // Audit-log metadata for the remediation-gate / usage accounting.
      recordAudit({
        // Tier recorded so /status can report privileged (fleet) volume.
        privileged,
        eventType: "audit-url-page",
        filename: result.url,
        score: result.score,
        grade: result.grade,
        contentHash,
      });

      res.json({
        url: result.url,
        pageTitle: result.pageTitle,
        audited: result.audited,
        axe: {
          score: result.score,
          grade: result.grade,
          violationCount: result.violationCount,
          bySeverity: result.bySeverity,
          violations: result.violations,
          incomplete: result.incomplete,
        },
        reportId: id,
        reportUrl: buildPageReportUrl(id),
        reportExpiresAt,
        cached: false,
      });
    } catch (err: any) {
      // Log the detail server-side only — never echo raw err.message to the
      // client (it can leak library internals / paths). Mirrors
      // audit-url.ts's generic-500 pattern.
      console.error("audit-url-page error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
