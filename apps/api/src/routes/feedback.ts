// GET  /api/feedback — can reports be emailed? ({ ready })
// POST /api/feedback — send one (services/feedback.ts).
//
// A public form that sends email is an abuse target, so: the recipients are
// fixed; a page on another site cannot post it from a visitor's browser
// (Origin and JSON — a script can name any origin, so this is not the limit
// on volume); a hidden field and a minimum time turn simple bots away; every
// field has a size limit; and there are limits per address and for everybody
// together. The shared limits protect the mailbox; somebody with many
// addresses can still use them up, and people are then asked to try later.
import { Router, type IRouter, type Request, type RequestHandler, type Response } from "express";
import { DEPLOY } from "#config";
import { feedbackLimiter, ipKey } from "../middleware/rateLimiter.js";
import { feedbackConfig, parseFeedback, sendFeedback } from "../services/feedback.js";
import {
  createFeedbackLimits,
  timesFile,
  type FeedbackLimits,
} from "../services/feedbackLimits.js";
import { sendApiError } from "../services/apiError.js";

const router: IRouter = Router();

let limits: FeedbackLimits | null = null;
const currentLimits = (): FeedbackLimits => (limits ??= createFeedbackLimits(timesFile()));

/** Test seam: start again with nothing sent and no file. */
export function resetFeedbackLimits(next: FeedbackLimits = createFeedbackLimits(null)): void {
  limits = next;
}

/** Before any limiter counts: a page on another site can make a visitor's
 *  browser ask, and that must not use up the visitor's own attempts. */
const fromOwnPage: RequestHandler = (req, res, next) => {
  res.set("Cache-Control", "no-store");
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
  next();
};

router.get("/feedback", (_req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  res.json({ ready: feedbackConfig() !== null });
});

async function handlePost(req: Request, res: Response): Promise<void> {
  const config = feedbackConfig();
  if (!config) {
    res.set("Retry-After", "3600");
    sendApiError(res, 503, { error: "Reports by email are not set up on this server." });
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
  const place = currentLimits().take(ipKey(req), Date.now());
  if ("waitMs" in place) {
    // Whole hours: the exact moment would only help somebody waiting for it.
    res.set("Retry-After", String(Math.max(1, Math.ceil(place.waitMs / 3_600_000)) * 3600));
    sendApiError(res, 429, {
      error: "No more reports can be sent just now. Please try again later.",
    });
    return;
  }
  const sent = await sendFeedback(config, parsed.message);
  if (!sent.ok) {
    // Only these say the message was certainly not sent. Anything else (a
    // timeout, 408, 409, a 5xx) keeps the place, because it may have gone.
    // A 422 gives the place back only when nothing the visitor chose could have
    // caused it: a reply address the mail service dislikes must not be a way
    // to call it again and again.
    const ours = sent.status === 422 && parsed.message.replyTo === "";
    if (sent.status === 401 || sent.status === 403 || ours) place.release();
    if (sent.status === 401 || sent.status === 403 || sent.status === 429) {
      currentLimits().pause(Date.now());
    }
    // The status only: never the text, the address or Resend's answer.
    console.error(`[feedback] Resend did not accept a report (status ${sent.status ?? "none"})`);
    sendApiError(res, 502, { error: "The report could not be sent just now." });
    return;
  }
  res.json({ ok: true });
}

router.post("/feedback", fromOwnPage, feedbackLimiter, (req, res, next) => {
  // Express 4 does not catch a rejected handler: without this the request
  // would never be answered.
  handlePost(req, res).catch(next);
});

export default router;
