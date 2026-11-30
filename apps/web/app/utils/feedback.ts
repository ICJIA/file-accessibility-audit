/**
 * Report an issue / Request a feature — the parts with no page in them.
 * The form shows `feedbackText` and sends those words and no others. The
 * server puts them under headings, quotes them, removes invisible characters
 * and adds a closing line that says nothing about the sender.
 */
export type FeedbackKind = "issue" | "feature";

export interface FeedbackDraft {
  title: string;
  description: string;
  expected: string;
  includeDetails: boolean;
}

export const emptyDraft = (): FeedbackDraft => ({
  title: "",
  description: "",
  expected: "",
  includeDetails: true,
});

/** Must equal FEEDBACK.MAX in audit.config.ts (feedback.test.ts). */
export const FEEDBACK_MAX = {
  title: 150,
  description: 6000,
  expected: 3000,
  details: 3000,
  replyTo: 254,
};

export const storageKey = (kind: FeedbackKind) => `fa:feedback-draft:${kind}:v1`;

/** Kept in this browser until sent or cleared. Storage may be unavailable. */
export function loadDraft(kind: FeedbackKind): FeedbackDraft {
  const draft = emptyDraft();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(kind)) ?? "null");
    if (saved && typeof saved === "object") {
      for (const k of ["title", "description", "expected"] as const) {
        if (typeof saved[k] === "string") draft[k] = saved[k].slice(0, FEEDBACK_MAX[k]);
      }
      if (typeof saved.includeDetails === "boolean") draft.includeDetails = saved.includeDetails;
    }
  } catch {
    // no storage, or not ours: start empty
  }
  return draft;
}

export function saveDraft(kind: FeedbackKind, draft: FeedbackDraft): void {
  try {
    // The opt-out is kept too: it must not come back on by itself.
    if (draft.title || draft.description || draft.expected || !draft.includeDetails) {
      localStorage.setItem(storageKey(kind), JSON.stringify(draft));
    } else {
      localStorage.removeItem(storageKey(kind));
    }
  } catch {
    // the form works without it
  }
}

export function clearDraft(kind: FeedbackKind): void {
  try {
    localStorage.removeItem(storageKey(kind));
  } catch {
    // nothing to clear
  }
}

export interface FeedbackEnvironment {
  appVersion: string;
  liveVersion: string;
  serverStatus: string;
  engines: string;
  fromPage: string;
  browser: string;
  platform: string;
  screen: string;
  window: string;
  theme: string;
  language: string;
  timeZone: string;
  preferences: string;
}

/** A readable name from a user-agent string. The full string goes along too. */
export function browserName(ua: string): string {
  for (const [name, re] of [
    ["Edge", /\bEdg(?:A|iOS)?\/([\d.]+)/],
    ["Opera", /\bOPR\/([\d.]+)/],
    ["Firefox", /\b(?:Firefox|FxiOS)\/([\d.]+)/],
    ["Chrome", /\b(?:Chrome|CriOS)\/([\d.]+)/],
    ["Safari", /\bVersion\/([\d.]+).*\bSafari\//],
  ] as const) {
    const m = re.exec(ua);
    if (m) return `${name} ${m[1]}`;
  }
  return "Unknown browser";
}

export function platformName(ua: string): string {
  if (/\b(iPhone|iPad|iPod)\b/.test(ua)) return "iOS / iPadOS";
  if (/\bAndroid\b/.test(ua)) return "Android";
  if (/\bWindows\b/.test(ua)) return "Windows";
  if (/\bCrOS\b/.test(ua)) return "ChromeOS";
  if (/\bMac OS X\b/.test(ua)) return "macOS";
  if (/\bLinux\b/.test(ua)) return "Linux";
  return "Unknown system";
}

/** The ROUTE, never the address: `/report/:id()` gives `/report/[id]`, so the
 *  identifier of somebody's report — which opens it — is not sent. */
export function routePattern(matchedPath: string | undefined): string {
  if (!matchedPath) return "";
  return matchedPath.replace(/:(\w+)(?:\([^)]*\))?[*+?]?/g, "[$1]").slice(0, 100) || "/";
}

export function detailsText(env: FeedbackEnvironment): string {
  const rows: [string, string][] = [
    ["Site version", env.appVersion],
    ["Server version", env.liveVersion],
    ["Server status", env.serverStatus],
    ["Engines", env.engines],
    ["Came from page", env.fromPage],
    ["Browser", env.browser],
    ["System", env.platform],
    ["Screen", env.screen],
    ["Window", env.window],
    ["Theme", env.theme],
    ["Language", env.language],
    ["Time zone", env.timeZone],
    ["Preferences", env.preferences],
  ];
  return rows
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v.replace(/\s+/g, " ").slice(0, 400)}`)
    .join("\n")
    .slice(0, FEEDBACK_MAX.details);
}

/** Everything that will be sent, as the form shows it and Copy copies it. */
export function feedbackText(
  kind: FeedbackKind,
  draft: FeedbackDraft,
  details: string,
  replyTo = "",
): string {
  const parts = [
    `${kind === "issue" ? "Issue" : "Feature request"}: ${draft.title.trim()}`,
    `${kind === "issue" ? "What happened" : "What they would like"}:\n${draft.description.trim()}`,
  ];
  if (kind === "issue" && draft.expected.trim()) {
    parts.push(`What they expected:\n${draft.expected.trim()}`);
  }
  if (replyTo.trim()) parts.push(`Reply to: ${replyTo.trim()}`);
  if (draft.includeDetails && details) parts.push(`Technical details:\n${details}`);
  return parts.join("\n\n");
}

/** True when `live` is a later x.y.z than `mine`. Anything unreadable: false. */
export function isNewerVersion(live: unknown, mine: unknown): boolean {
  const parse = (v: unknown) => {
    const m = typeof v === "string" ? /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(v) : null;
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const a = parse(live);
  const b = parse(mine);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
  return false;
}

/**
 * Does this tab hold an audit, a report, a batch or a comparison? A reload
 * onto a NEWER version drops every one of them (each is stored with the
 * version that made it, and refused by another — utils/auditSession.ts,
 * batchSession.ts, comparePrevious.ts), so the update notice must ask first.
 */
export function holdsWork(store?: Pick<Storage, "getItem">): boolean {
  try {
    const st = store ?? sessionStorage;
    return ["fa:audit-session:v1", "fa:batch-session:v1", "fa:audit-previous:v1"].some(
      (key) => st.getItem(key) !== null,
    );
  } catch {
    return false;
  }
}

export const UPDATE_WARNING =
  "Reloading for the new version closes the audit or report open in this tab. Download or share the report first if you want to keep it. Reload now?";
