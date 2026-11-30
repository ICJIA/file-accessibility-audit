// GET  /api/feedback — can reports be emailed? ({ ready })
// POST /api/feedback — send one (services/feedback.ts).
//
// A public form that sends email is an abuse target, so: the recipients are
// fixed; only this site's own page may post, as JSON; a hidden field and a
// minimum time turn bots away; every field has a size limit; and there is a
// limit per address and one for everybody together.
import { Router, type IRouter, type Request, type Response } from "express";
import { DEPLOY, FEEDBACK } from "#config";
import { feedbackLimiter } from "../middleware/rateLimiter.js";
import { feedbackConfig, parseFeedback, sendFeedback } from "../services/feedback.js";
import { sendApiError } from "../services/apiError.js";

const router: IRouter = Router();

/** Reports sent, or being sent, in the current window — everyone together. */
let windowStart = 0;
let sentInWindow = 0;

/** Test seam. */
export function resetFeedbackTotal(): void {
  windowStart = 0;
  sentInWindow = 0;
}

function takeFromTotal(now: number): boolean {
  if (now - windowStart >= FEEDBACK.TOTAL_WINDOW_MS) {
    windowStart = now;
    sentInWindow = 0;
  }
  if (sentInWindow >= FEEDBACK.TOTAL_MAX) return false;
  sentInWindow += 1;
  return true;
}

router.get("/feedback", (_req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  res.json({ ready: feedbackConfig() !== null });
});

router.post("/feedback", feedbackLimiter, async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const config = feedbackConfig();
  if (!config) {
    res.set("Retry-After", "3600");
    sendApiError(res, 503, { error: "Reports by email are not set up on this server." });
    return;
  }
  const site =
    process.env.NODE_ENV === "production" ? DEPLOY.PRODUCTION_URL : DEPLOY.DEV_FRONTEND_URL;
  // A browser always names the page it posts from.
  if (req.get("origin") !== site) {
    sendApiError(res, 403, { error: "Reports can be sent only from this site's own pages." });
    return;
  }
  if (!req.is("application/json")) {
    sendApiError(res, 415, { error: "That was not a report." });
    return;
  }
  const parsed = parseFeedback(req.body);
  if (!parsed.ok) {
    sendApiError(res, 400, { error: parsed.error });
    return;
  }
  if (parsed.message === null) {
    res.json({ ok: true });
    return;
  }
  if (!takeFromTotal(Date.now())) {
    console.warn("[feedback] total limit reached; a report was refused");
    res.set("Retry-After", String(Math.ceil(FEEDBACK.TOTAL_WINDOW_MS / 1000)));
    sendApiError(res, 429, {
      error: "Too many reports are arriving just now. Please try again later.",
    });
    return;
  }
  const sent = await sendFeedback(config, parsed.message);
  if (!sent.ok) {
    // The status only: never the text, the address or Resend's answer.
    console.error(`[feedback] Resend did not accept a report (status ${sent.status ?? "none"})`);
    sendApiError(res, 502, { error: "The report could not be sent just now." });
    return;
  }
  res.json({ ok: true });
});

export default router;
