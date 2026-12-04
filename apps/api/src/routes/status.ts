// GET /api/status — public service-status document.
//
// The Nitro tier re-serves this at https://audit.icjia.app/status; see
// apps/web/server/routes/status.ts. All the work (and all the privacy
// rules) live in services/status.ts — this file is only wiring.

import path from "node:path";
import express from "express";
import { pendingAuditWrites } from "../services/auditLog.js";
import { createCheckCountMark } from "../services/checkCountMark.js";
import { statusLimiter, privilegedWindowStatus } from "../middleware/rateLimiter.js";
import db, { schemaAhead } from "../db/sqlite.js";
import { analyzePDF } from "../services/pdfAnalyzer.js";
import { buildSelfTestPdf, createSelfTest } from "../services/selfTest.js";
import { REMEDIATION } from "#config";
import {
  createStatusService,
  defaultBackupStatusFile,
  defaultDataDir,
  defaultProbes,
  payloadIsCoreFailure,
  readApiVersion,
  type StatusDb,
} from "../services/status.js";

const router = express.Router();

// Process start, captured at import. The status service reports the API
// process's uptime because that is the process that performs audits.
const STARTED_AT_MS = Date.now();

// Exported so /api/health can report the SAME verdict from the same cached
// state, rather than answering the weaker "is this process alive" question or
// paying /status's rate limit to ask properly.
/** The service's own test document, through the real analysis path. Not an
 *  upload: no caller, no audit_log row, no count. Started by index.ts. */
const SELF_TEST_PDF = buildSelfTestPdf();
export const selfTest = createSelfTest(() => analyzePDF(SELF_TEST_PDF, "self-test.pdf"));

export const service = createStatusService({
  now: () => Date.now(),
  db: db as unknown as StatusDb,
  probes: defaultProbes,
  version: readApiVersion(),
  startedAtMs: STARTED_AT_MS,
  remediationEnabled: REMEDIATION.ENABLED,
  backupStatusFile: defaultBackupStatusFile(),
  // The API's own data directory — where uploaded files are briefly written
  // and the SQLite database lives. Measuring the volume that actually matters
  // to this service, rather than the process cwd, which can differ under PM2.
  diskPath: defaultDataDir(),
  privilegedWindow: () => privilegedWindowStatus(),
  pendingWrites: () => pendingAuditWrites(),
  schemaAhead: () => schemaAhead,
  selfTestFailing: () => selfTest.failing(),
  // Not in the test suite, whose databases come and go beside one data folder.
  countMark: process.env.VITEST
    ? undefined
    : createCheckCountMark(path.join(defaultDataDir(), "check-count.json")),
});

router.get("/status", statusLimiter, async (_req, res) => {
  try {
    const payload = await service.getStatus();

    // Belt and braces alongside robots.txt: that file is advisory and only
    // consulted by well-behaved crawlers, whereas this header is honoured
    // even when the URL is reached directly.
    res.set("X-Robots-Tag", "noindex, nofollow");
    res.set("Cache-Control", "no-store");

    // Core failure (database or qpdf) means the service cannot audit at all,
    // so a monitor should treat it as an outage. Optional engines being down
    // is a degradation and stays 200 — see the design spec.
    res.status(payloadIsCoreFailure(payload) ? 503 : 200).json(payload);
  } catch (err) {
    // getStatus is written not to throw; this is the last line of defence.
    // The generic body keeps internals (and paths) out of the response.
    console.error("[status] failed to build payload:", err);
    res.set("X-Robots-Tag", "noindex, nofollow");
    res.status(503).json({ status: "down", database: "down" });
  }
});

export default router;
