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
import { Router, type IRouter, type Request, type Response } from "express";
import { DEPLOY, FEEDBACK } from "#config";
import { feedbackLimiter, ipKey } from "../middleware/rateLimiter.js";
import { feedbackConfig, parseFeedback, sendFeedback } from "../services/feedback.js";
import { sendApiError } from "../services/apiError.js";

const router: IRouter = Router();

/** Reports sent, or being sent, in the last 24 hours: when, and the
 *  rate-limit bucket. Process memory only, like every other bucket. */
interface Slot {
  at: number;
  who: string;
}
let slots: Slot[] = [];

/** Test seam. */
export function resetFeedbackTotal(): void {
  slots = [];
}

const oldest = (list: Slot[]): number => Math.min(...list.map((s) => s.at));

/** A place to send, or how long until there is one. The windows ROLL: no
 *  moment at which everything is free again. */
export function takeSlot(who: string, now: number): { slot: Slot } | { waitMs: number } {
  slots = slots.filter((s) => now - s.at < FEEDBACK.DAY_MS && s.at <= now);
  const mine = slots.filter((s) => s.who === who);
  const hour = slots.filter((s) => now - s.at < FEEDBACK.HOUR_MS);
  const waits: number[] = [];
  if (mine.length >= FEEDBACK.PER_ADDRESS_PER_DAY) waits.push(oldest(mine) + FEEDBACK.DAY_MS - now);
  if (slots.length >= FEEDBACK.TOTAL_PER_DAY) waits.push(oldest(slots) + FEEDBACK.DAY_MS - now);
  if (hour.length >= FEEDBACK.TOTAL_PER_HOUR) waits.push(oldest(hour) + FEEDBACK.HOUR_MS - now);
  if (waits.length > 0) return { waitMs: Math.max(...waits) };
  const slot = { at: now, who };
  slots.push(slot);
  return { slot };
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
  const place = takeSlot(ipKey(req), Date.now());
  if ("waitMs" in place) {
    console.warn("[feedback] a sending limit was reached; a report was refused");
    res.set("Retry-After", String(Math.max(1, Math.ceil(place.waitMs / 1000))));
    sendApiError(res, 429, {
      error: "No more reports can be sent just now. Please try again later.",
    });
    return;
  }
  const sent = await sendFeedback(config, parsed.message);
  if (!sent.ok) {
    // Definitely not sent: give the place back. A timeout or a 5xx keeps it,
    // because the message may have gone.
    if (sent.status !== null && sent.status >= 400 && sent.status < 500) {
      slots = slots.filter((s) => s !== place.slot);
    }
    // The status only: never the text, the address or Resend's answer.
    console.error(`[feedback] Resend did not accept a report (status ${sent.status ?? "none"})`);
    sendApiError(res, 502, { error: "The report could not be sent just now." });
    return;
  }
  res.json({ ok: true });
});

export default router;
