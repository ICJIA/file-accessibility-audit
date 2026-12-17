import { analyticsPagePath } from "~/utils/analyticsUrl";

/**
 * The one thing besides page views that ICJIA's own Plausible counts: that
 * someone started the guided tour of a report (button or link alike).
 *
 * The name and the page's plain path, nothing else. The path is
 * cut down as a page view's is (analyticsPagePath): a shared report counts as
 * /report, never as which one, and no query is sent. Without analytics configured `window.plausible` does not exist.
 *
 * The data policy (§§ 7, 8a, 9) describes this count. Counting anything more
 * means changing the policy in the same commit.
 */
export const TOUR_STARTED_EVENT = "Guided tour started";

export function countTourStart(): void {
  const w = window as unknown as { plausible?: (event: string, opts: { u: string }) => void };
  w.plausible?.(TOUR_STARTED_EVENT, {
    u: window.location.origin + analyticsPagePath(window.location.pathname),
  });
}
