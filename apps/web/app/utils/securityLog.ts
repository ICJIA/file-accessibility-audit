/**
 * Helpers for the /security page.
 *
 * An entry's `meta` is inline HTML ("Reviewed <strong>2026-11-25</strong>
 * &middot; scope: …"). The page puts it in a <summary>, as TEXT, so the folded
 * row reads as one plain dated line and nothing in it is interpreted as
 * markup. The strings are repository-authored (see data/securityAudits.ts);
 * this is about presentation, not trust.
 */
const ENTITIES: Record<string, string> = {
  "&middot;": "·",
  "&mdash;": "—",
  "&ndash;": "–",
  "&rarr;": "→",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&lsquo;": "‘",
  "&rsquo;": "’",
  "&nbsp;": " ",
  "&sect;": "§",
};

export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-z]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? e)
    .replace(/\s+/g, " ")
    .trim();
}

/** The review date an entry's meta names, e.g. "2026-11-25", or "". */
export function reviewDate(meta: string): string {
  return /\b(\d{4}-\d{2}-\d{2})\b/.exec(plainText(meta))?.[1] ?? "";
}

/** The scope an entry's meta names, without its label or closing full stop. */
export function reviewScope(meta: string): string {
  const text = plainText(meta);
  const at = text.toLowerCase().indexOf("scope:");
  const scope = at === -1 ? text.replace(/^Reviewed\s+\S+\s*·?\s*/i, "") : text.slice(at + 6);
  return scope.trim().replace(/\.$/, "");
}

/**
 * Which entries are security reviews or security fixes, and which are the
 * ordinary record of a release (2026-12-18).
 *
 * WHY. Every release has an entry, and by December 2026 there were 324 of
 * them. Most say, truthfully, that a release changed some wording and that
 * nothing about security moved. Listed in one run, the forty or so that
 * matter could not be found, and "323 earlier reviews" read as either
 * padding or alarm. The page now lists these first and the rest after them.
 *
 * THE RULE, so nobody has to guess what the first list means:
 *   1. an entry that lists a finding rated P1, P2 or P3, or
 *   2. an entry whose own scope line calls itself a SECURITY RELEASE or
 *      SECURITY-RELEVANT, or
 *   3. an entry named below: its release was a security review of the whole
 *      service or of a new feature, a fix for a security problem, or an
 *      update that closed known problems in third-party software.
 *
 * Rules 1 and 2 apply by themselves to future releases. For rule 3, add the
 * version here when a release is that kind of review.
 *
 * The second list is NOT described as "nothing found": it is every other
 * release, and each entry there still says what it says. Do not reword the
 * page to claim more than that.
 */
const NAMED_SECURITY_REVIEWS: ReadonlySet<string> = new Set([
  "v1.210.0",
  "v1.209.6",
  "v1.192.0",
  "v1.190.0",
  "v1.188.1",
  "v1.185.1",
  "v1.184.0",
  "v1.183.0",
  "v1.182.0",
  "v1.176.2",
  "v1.176.0",
  "v1.173.5",
  "v1.156.4",
  "v1.156.0",
  "v1.155.0",
  "v1.153.0",
  "v1.142.0",
  "v1.116.0",
  "v1.94.0",
  "v1.68.0",
  "v1.56.0",
  "v1.48.0",
  "v1.40.1",
  "v1.40.0",
  "v1.38.0",
  "v1.34.0",
  "v1.33.0",
  "v1.32.0",
  "v1.30.0",
  "v1.27.0",
]);

/** The versions named by rule 3, for the test that each still exists. */
export const namedSecurityReviews = (): string[] => [...NAMED_SECURITY_REVIEWS];

interface ReviewLike {
  version: string;
  meta: string;
  body: ReadonlyArray<{ kind: string; items?: ReadonlyArray<{ badge?: string }> }>;
}

export function isSecurityReview(entry: ReviewLike): boolean {
  if (NAMED_SECURITY_REVIEWS.has(entry.version)) return true;
  if (/SECURITY RELEASE|SECURITY-RELEVANT/.test(plainText(entry.meta))) return true;
  return entry.body.some((b) => (b.items ?? []).some((i) => /^P[1-3]$/.test(i.badge ?? "")));
}
