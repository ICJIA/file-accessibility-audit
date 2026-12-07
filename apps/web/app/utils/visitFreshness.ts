/**
 * Every visit starts empty (2026-12-07).
 *
 * WHY THIS EXISTS. utils/auditSession.ts, batchSession.ts and
 * comparePrevious.ts keep the current report in this tab's sessionStorage so
 * that a reload, or a click on "Status", does not lose it. They were written
 * believing the browser empties that store when the tab closes. It does not,
 * quite: a browser KEEPS a closed tab's sessionStorage so it can give the tab
 * back — "Reopen closed tab", History → Recently closed, a restart with
 * "continue where you left off" — and a duplicated tab starts with a copy.
 * The owner closed a tab after a finished check, came back later, and was
 * shown the old report.
 *
 * THE RULE (owner, 2026-12-07). When a page of this site is left, the time is
 * written down. When a page of this site loads, that time is read: if the tab
 * was away for more than BROWSER_SESSION.AWAY_LIMIT_MS (one minute), or no
 * time was written at all, everything the tab was keeping is removed — a
 * single report, a batch of 25, the earlier report of a re-check, and the id
 * of a check still running. A reload or a short trip to another page keeps
 * the report, which is all the stores were ever for.
 *
 * NO TIME WRITTEN MEANS WIPE. A page that loads normally always follows a
 * page that was left (`pagehide`), so a stored report with no leaving time
 * beside it came from somewhere else: a duplicated tab (the original never
 * left), a crash, a browser that killed the tab without telling it.
 *
 * READ ONCE PER PAGE LOAD, never per mount. plugins/visitFreshness.client.ts
 * calls startVisit() as the app starts and the time is removed as it is read.
 * Moving between pages inside the app loads no document and leaves nothing,
 * so pages/index.vue mounting again must not be judged by an old time.
 *
 * What is stored is one number, in this tab only, sent nowhere.
 */
import { clearAuditSession, type SessionStore } from "./auditSession";
import { clearBatchSession } from "./batchSession";
import { clearPreviousResult } from "./comparePrevious";

const KEY = "fa:left-at:v1";

function store(explicit?: SessionStore): SessionStore | null {
  if (explicit) return explicit;
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** Record that the page is being left now. */
export function markLeft(now: number, s?: SessionStore): void {
  try {
    store(s)?.setItem(KEY, String(now));
  } catch {
    /* blocked or full storage: the next visit finds no time, and wipes */
  }
}

/**
 * Call once as a page loads. Returns "kept" when the tab left a page of this
 * site no more than `limitMs` ago, and otherwise removes what the tab was
 * keeping and returns "wiped".
 */
export function startVisit(
  opts: { now: number; limitMs: number },
  s?: SessionStore,
): "kept" | "wiped" {
  const st = store(s);
  if (!st) return "wiped";
  let raw: string | null = null;
  try {
    raw = st.getItem(KEY);
    st.removeItem(KEY);
  } catch {
    /* unreadable counts as absent */
  }
  // Number("") is 0, so an empty value must be refused by hand.
  const leftAt = raw ? Number(raw) : NaN;
  const away = opts.now - leftAt;
  if (Number.isFinite(away) && away >= 0 && away <= opts.limitMs) return "kept";

  clearAuditSession(st);
  clearBatchSession(st);
  clearPreviousResult(st);
  return "wiped";
}
