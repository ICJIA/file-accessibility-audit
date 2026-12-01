export interface LiveCounts {
  total: number;
  last30d: number;
  reaudited: number;
  reachedA: number;
  /** When the server read them, in Central time as /status prints it. */
  asOf: string;
}

/**
 * The counts out of a /status?format=json body, or null when the body does not
 * hold a reading to be trusted. Null is shown as "unavailable", never as an
 * older figure: this count is compared with the status page by auditors.
 */
export function liveCounts(body: unknown): LiveCounts | null {
  const b = body as {
    database?: unknown;
    checked_at_chicago?: unknown;
    documents_audited?: { total?: unknown; last_30d?: unknown };
    document_progress_30d?: { reaudited?: unknown; reached_a?: unknown };
  } | null;
  // A database that could not be read answers with zeros.
  if (b?.database !== "ok") return null;
  const total = b.documents_audited?.total;
  const last30d = b.documents_audited?.last_30d;
  const reaudited = b.document_progress_30d?.reaudited;
  const reachedA = b.document_progress_30d?.reached_a;
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (!whole(total) || !whole(last30d) || !whole(reaudited) || !whole(reachedA)) return null;
  const asOf = typeof b.checked_at_chicago === "string" ? b.checked_at_chicago : "";
  return { total, last30d, reaudited, reachedA, asOf };
}

/** Where the trust page's generated text takes its live figures from. */
export const LIVE_KEYS = {
  audits_total: "total",
  audits_30d: "last30d",
  reaudited: "reaudited",
  reached_a: "reachedA",
} as const satisfies Record<string, keyof LiveCounts>;

export function liveText(key: string, counts: LiveCounts | null): string {
  if (!counts || !Object.hasOwn(LIVE_KEYS, key)) return "—";
  const field = LIVE_KEYS[key as keyof typeof LIVE_KEYS];
  return counts[field].toLocaleString("en-US");
}

/** Put the live figures into `<span data-live="…">…</span>` places. */
export function fillLive(html: string, counts: LiveCounts | null): string {
  return html.replace(
    /(<span data-live="([a-z_0-9]+)">)[^<]*(<\/span>)/g,
    (_m, open: string, key: string, close: string) => open + liveText(key, counts) + close,
  );
}
