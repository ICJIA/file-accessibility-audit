import { Router, Request, Response, type IRouter } from "express";
import { ANALYSIS } from "#config";
import { analyzeLimiter, isPrivilegedRequest, slotCaller } from "../middleware/rateLimiter.js";
import { uploadGuardFor } from "../middleware/uploadGuard.js";
import { uploadMiddleware } from "../middleware/uploadMiddleware.js";
import { performAudit, mapAnalyzeError } from "../services/analyzeCore.js";
import { sealReport } from "../services/reportSeal.js";
import { setBusyRetryAfter } from "../services/busy.js";
import { requireUploadCapacity, UPLOAD_BUSY_BODY } from "../services/uploadSlots.js";
import { holdDocument } from "../services/heldDocuments.js";

const router: IRouter = Router();

// Limits while an upload is still arriving (middleware/uploadGuard.ts).
const uploadGuard = uploadGuardFor(ANALYSIS.MAX_FILE_SIZE_MB * 1024 * 1024);

// POST /api/analyze
router.post(
  "/analyze",
  analyzeLimiter,
  // First: per-caller limit on uploads still arriving, and the stalled-body
  // cut-off (middleware/uploadGuard.ts).
  uploadGuard,
  // Before the body is read: a saturated server answers 503 without first
  // buffering the upload (services/uploadSlots.ts).
  requireUploadCapacity,
  uploadMiddleware.single("file"),
  async (req: Request, res: Response) => {
    // Which rate-limit tier this upload came through, recorded on the audit
    // row so /status can report privileged (fleet) volume vs public volume.
    // Declared before the try so the catch block's rejection log sees it too.
    const privileged = isPrivilegedRequest(req);
    let releaseHeld: (() => void) | null = null;
    try {
      const file = req.file;

      if (!file) {
        res.status(400).json({ error: "No file uploaded" });
        return;
      }

      // The memory this document occupies until its analysis ends
      // (services/heldDocuments.ts). Over budget: busy, and nothing is kept.
      releaseHeld = holdDocument(slotCaller(req), file.buffer.length);
      if (!releaseHeld) {
        setBusyRetryAfter(res);
        res.status(503).json(UPLOAD_BUSY_BODY);
        return;
      }

      // v1.100.0: the pipeline + audit_log recording moved verbatim into
      // services/analyzeCore.ts so this synchronous route and the job-model
      // progress endpoints (routes/analyzeJob.ts) can never drift. No hooks
      // here — this path behaves exactly as before.
      const result = await performAudit(file.buffer, file.originalname, privileged, undefined, {
        caller: slotCaller(req),
      });
      // Sealed so POST /api/reports can tell this server's verdict from a
      // hand-written one (services/reportSeal.ts). Last step: the seal covers
      // the veraPDF verdicts performAudit attached.
      res.json(sealReport(result));
    } catch (err: any) {
      console.error("Analysis error:", err);
      const mapped = mapAnalyzeError(err, req.file, privileged);
      // Busy (the analysis line is full): tell the caller when to come back.
      if (mapped.status === 503) setBusyRetryAfter(res);
      res.status(mapped.status).json(mapped.body);
    } finally {
      releaseHeld?.();
    }
  },
);

export default router;
