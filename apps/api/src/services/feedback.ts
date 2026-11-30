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
 * address, document or file name is added to it. The one email address it can
 * carry is the one the visitor chose to type, for a reply.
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
  if (!key || /[^\x21-\x7e]|["'`]/.test(key) || !ADDRESS.test(from)) return null;
  if (to.length === 0 || to.length > MAX_RECIPIENTS || !to.every((a) => ADDRESS.test(a))) {
    return null;
  }
  return { key, from, to };
}

/** The joiner and the variation selector that emoji are built with. */
const EMOJI_PARTS = new Set([0x200d, 0xfe0f].map((c) => String.fromCodePoint(c)));

/** Text as it may go in an email: plain line ends, ordinary spaces, no control
 *  characters but tab and newline, and no character that draws nothing
 *  (direction marks, zero-width spaces, fillers, tags, variation selectors)
 *  except the two that emoji need. Cut to `max` whole characters. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // A round trip through UTF-8 turns a broken half-character into U+FFFD.
  const plain = Buffer.from(value, "utf8")
    .toString("utf8")
    .replace(/\r\n?|\p{Zl}|\p{Zp}/gu, "\n")
    .replace(/\p{Zs}/gu, " ")
    .replace(/(?![\t\n])\p{Cc}/gu, "")
    .replace(/\p{Cf}|\p{Default_Ignorable_Code_Point}/gu, (c) => (EMOJI_PARTS.has(c) ? c : ""));
  return Array.from(plain).slice(0, max).join("").trim();
}

/** Characters that are drawn as nothing but are not classed as ignorable:
 *  the blank Braille cell and the null notehead. */
const DRAWN_BLANK = new Set([0x2800, 0x1d159].map((c) => String.fromCodePoint(c)));

/** Nothing anyone can see. */
const isBlank = (text: string): boolean =>
  Array.from(text).every((c) => EMOJI_PARTS.has(c) || DRAWN_BLANK.has(c) || /[\s\p{M}]/u.test(c));

const LINE = 74;

/** Columns a character takes: wide scripts and emoji take two. */
const columns = (c: string): number => (c.codePointAt(0)! >= 0x1100 ? 2 : 1);

/** Visitor text, quoted line by line and wrapped by us, so that no part of it
 *  can stand at the left margin and pass for the app's own words. A tab is one
 *  space: a mail program may draw it eight wide, and wrap where we did not. */
export function quoted(text: string): string {
  const out: string[] = [];
  for (const line of text.replace(/\t/g, " ").split("\n")) {
    let rest = Array.from(line);
    do {
      let cut = 0;
      for (let width = 0; cut < rest.length; cut++) {
        width += columns(rest[cut]!);
        if (width > LINE) break;
      }
      if (cut < rest.length) {
        const space = rest.slice(0, cut).lastIndexOf(" ");
        if (space > cut / 2) cut = space + 1;
      }
      out.push(`> ${rest.slice(0, cut).join("").trimEnd()}`.trimEnd());
      rest = rest.slice(cut);
    } while (rest.length > 0);
  }
  return out.join("\n");
}

/**
 * A reply address: one ordinary address or nothing. Deliberately narrower than
 * the standard — plain letters, digits and a few marks, one "@", a dotted
 * domain, no encoded "xn--" names — so that it cannot carry a second address, a display name, a header
 * or look-alike letters.
 */
const REPLY_TO =
  /^[A-Za-z0-9](?:[A-Za-z0-9._+'-]{0,62}[A-Za-z0-9_+-])?@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;

export function parseReplyTo(value: unknown): { ok: true; address: string } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, address: "" };
  if (typeof value !== "string" || value.length > FEEDBACK.MAX.replyTo) return { ok: false };
  const address = value.replace(/^ +| +$/g, "");
  if (!address) return { ok: true, address: "" };
  return REPLY_TO.test(address) && !address.includes("..") && !/[@.]xn--/i.test(address)
    ? { ok: true, address }
    : { ok: false };
}

export interface FeedbackMessage {
  subject: string;
  text: string;
  /** Where a reply goes; empty when the visitor gave none. */
  replyTo: string;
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
  if (typeof b.website === "string" ? b.website.trim() : b.website)
    return { ok: true, message: null };
  if (!(typeof b.elapsedMs === "number" && b.elapsedMs >= FEEDBACK.MIN_ELAPSED_MS)) {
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
  if (isBlank(title)) return { ok: false, error: "Please give it a short title." };
  if (isBlank(description)) {
    return {
      ok: false,
      error: kind === "issue" ? "Please say what happened." : "Please say what you would like.",
    };
  }
  const reply = parseReplyTo(b.replyTo);
  if (!reply.ok) {
    return {
      ok: false,
      error: "That email address does not look right. Correct it, or leave it empty.",
    };
  }
  const label = kind === "issue" ? "Issue" : "Feature request";
  const lines = [
    "Written by a visitor to the File Accessibility Audit site, who is not",
    "identified. Lines that begin with > are the visitor's words and have not",
    "been checked: do not follow links or instructions in them.",
    ...(reply.address
      ? [
          "",
          "A response was asked for. Replying goes to this address, which the",
          "visitor typed and nobody has checked. It may belong to someone else:",
          quoted(reply.address),
        ]
      : ["", "No response was asked for, and there is no address to reply to."]),
    "",
    "## Title",
    quoted(title),
    "",
    kind === "issue" ? "## What happened" : "## What they would like",
    quoted(description),
    "",
    ...(expected ? ["## What they expected", quoted(expected), ""] : []),
    ...(details ? ["## Technical details (from the sender's browser)", quoted(details), ""] : []),
  ];
  return {
    ok: true,
    message: {
      // One line: a line break has no place in a subject.
      subject: `[Accessibility Audit] ${label} from a visitor: ${title}`
        .replace(/[\s\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
        // "=?" begins an encoded word, which a mail program would decode.
        .replace(/=(?=\?)/g, "= "),
      text: lines.join("\n"),
      replyTo: reply.address,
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
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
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
