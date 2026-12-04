/**
 * The repair job's token, kept out of the address bar.
 *
 * A repair page is opened as /remediate/<jobId>?t=<token>. The token is the
 * job's only credential (it authorizes the status, the receipt and the one
 * download), and while it sits in the address it can leave the page: in a
 * Referer header, in a copied link, in the browser's history.
 *
 * So the page reads it once, keeps it for this tab in sessionStorage, and
 * rewrites the address without it. A refresh, or coming back with the Back
 * button, finds the token in sessionStorage. It is never written anywhere
 * that outlives the tab.
 */

const KEY_PREFIX = "fa:remediation-token:";

/** Keep this job's token for this tab. Storage may be unavailable (private
 *  mode, blocked site data): the page still works until it is refreshed. */
export function rememberJobToken(jobId: string, token: string): void {
  try {
    sessionStorage.setItem(KEY_PREFIX + jobId, token);
  } catch {
    /* storage unavailable */
  }
}

export function recallJobToken(jobId: string): string {
  try {
    return sessionStorage.getItem(KEY_PREFIX + jobId) ?? "";
  } catch {
    return "";
  }
}

/**
 * The token to use for this job: the one in the address when there is one
 * (and it is then remembered), otherwise the one this tab kept earlier.
 * On the server there is no tab storage, so it is the address's or nothing.
 */
export function jobToken(jobId: string, fromAddress: string): string {
  if (typeof window === "undefined") return fromAddress;
  if (fromAddress) {
    rememberJobToken(jobId, fromAddress);
    return fromAddress;
  }
  return recallJobToken(jobId);
}

/** `href` as path + query + hash with the `t` parameter removed, or null when
 *  it has none. */
export function addressWithoutToken(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (!url.searchParams.has("t")) return null;
  url.searchParams.delete("t");
  return url.pathname + url.search + url.hash;
}

/**
 * Rewrite the current address without `?t=`. No navigation happens and no
 * history entry is added.
 *
 * `state.current` is rewritten too: it is vue-router's own record of this
 * entry's address, and the router writes the address back from it when the
 * reader moves on to another page, which would put the token back.
 */
export function dropTokenFromAddress(): void {
  if (typeof window === "undefined") return;
  const clean = addressWithoutToken(window.location.href);
  if (clean === null) return;
  const state: unknown = window.history.state;
  const next =
    state && typeof state === "object" && "current" in state ? { ...state, current: clean } : state;
  try {
    window.history.replaceState(next, "", clean);
  } catch {
    /* a sandboxed frame may refuse; the token then stays where it was */
  }
}
