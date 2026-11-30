/**
 * Report an issue / Request a feature: turns what a visitor typed into one
 * plain-text email, sent through Resend's HTTP API to fixed addresses.
 *
 * Configured by environment variables, read on each request:
 *   RESEND_API_KEY  secret — sending access only
 *   REPORT_FROM     the sender, on the domain verified in Resend
 *                   (reports@mail.icjia.app)
 *   REPORT_TO       where reports go: one address, or several separated by
 *                   commas. Always these, never one from the form, and never
 *                   in the repository: it is public.
 * Without all three the feature is off: the pages offer Copy instead.
 *
 * PRIVACY: nothing is stored or logged here — not the text, not the address
 * it came from. The message carries what the sender was shown, and no IP
 * address, document, file name or email address is added to it.
 */
import { FEEDBACK } from "#config";

export type FeedbackKind = "issue" | "feature";

export interface FeedbackConfig {
  key: string;
  from: string;
  to: string[];
}

/** One plain address: nothing that could add a second recipient or a header. */
const ADDRESS = /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/;
/** Every recipient is an email against the daily allowance. */
const MAX_RECIPIENTS = 5;

/** Null when anything is missing or malformed: the feature is then off. */
export function feedbackConfig(env: NodeJS.ProcessEnv = process.env): FeedbackConfig | null {
  const key = env.RESEND_API_KEY?.trim() ?? "";
  const from = env.REPORT_FROM?.trim() ?? "";
  const to = [...new Set((env.REPORT_TO ?? "").split(",").map((a) => a.trim()))].filter(Boolean);
  if (!key || /[^\x21-\x7e]/.test(key) || !ADDRESS.test(from)) return null;
  if (to.length === 0 || to.length > MAX_RECIPIENTS || !to.every((a) => ADDRESS.test(a))) {
    return null;
  }
  return { key, from, to };
}

/** Text as it may go in an email: plain line ends, no control characters but
 *  tab and newline, no invisible direction overrides, cut to `max`. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // A round trip through UTF-8 turns a broken half-character into U+FFFD.
  const plain = Buffer.from(value, "utf8")
    .toString("utf8")
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F‎‏‪-‮⁦-⁩]/g, "");
  return Array.from(plain).slice(0, max).join("").trim();
}

export interface FeedbackMessage {
  subject: string;
  text: string;
}

export type ParsedFeedback =
  | { ok: true; message: FeedbackMessage }
  /** A bot filled the hidden field: answered as sent, and nothing is sent. */
  | { ok: true; message: null }
  | { ok: false; error: string };

export function parseFeedback(body: unknown): ParsedFeedback {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "That was not a report." };
  }
  const b = body as Record<string, unknown>;
  if (b.website) return { ok: true, message: null };
  if (!(Number(b.elapsedMs) >= FEEDBACK.MIN_ELAPSED_MS)) {
    return { ok: false, error: "That was sent too quickly. Please wait a moment and try again." };
  }
  if (b.kind !== "issue" && b.kind !== "feature") {
    return { ok: false, error: "That was not a report." };
  }
  const kind: FeedbackKind = b.kind;
  const title = cleanText(b.title, FEEDBACK.MAX.title).replace(/\s+/g, " ");
  const description = cleanText(b.description, FEEDBACK.MAX.description);
  const expected = kind === "issue" ? cleanText(b.expected, FEEDBACK.MAX.expected) : "";
  const details = cleanText(b.details, FEEDBACK.MAX.details);
  if (!title) return { ok: false, error: "Please give it a short title." };
  if (!description) {
    return {
      ok: false,
      error: kind === "issue" ? "Please say what happened." : "Please say what you would like.",
    };
  }
  const label = kind === "issue" ? "Issue" : "Feature request";
  const lines = [
    `${label}: ${title}`,
    "",
    kind === "issue" ? "## What happened" : "## What they would like",
    description,
    "",
    ...(expected ? ["## What they expected", expected, ""] : []),
    ...(details ? ["## Technical details", details, ""] : []),
    "Sent from the File Accessibility Audit site. No reply address is collected.",
  ];
  return {
    ok: true,
    message: {
      // One line: a line break has no place in a subject.
      subject: `[Accessibility Audit] ${label}: ${title}`.replace(/[\s\p{Cc}\p{Zl}\p{Zp}]+/gu, " "),
      text: lines.join("\n"),
    },
  };
}

/** True once Resend has accepted the message. Never throws, and never says
 *  why not: the answer may quote an address. */
export async function sendFeedback(
  config: FeedbackConfig,
  message: FeedbackMessage,
  send: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number | null }> {
  try {
    const res = await send("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `File Accessibility Audit <${config.from}>`,
        to: config.to,
        subject: message.subject,
        text: message.text,
      }),
      // The key must not follow a redirect to another host.
      redirect: "error",
      signal: AbortSignal.timeout(FEEDBACK.SEND_TIMEOUT_MS),
    });
    void res.body?.cancel().catch(() => {});
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: null };
  }
}
