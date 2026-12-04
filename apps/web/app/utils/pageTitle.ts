/**
 * One form for every page's <title>: "<what this page is> — Accessibility Audit".
 *
 * The title is the first thing a screen reader says on arrival and what a
 * browser tab, a bookmark and the history list show. Half the pages ended
 * with the site's name and half did not ("Technical Details", "What's new"),
 * so a tab did not say which site it belonged to. The home page is the one
 * exception: its title is the site's name alone.
 */
export const PAGE_TITLE_SITE = "Accessibility Audit";

export function pageTitle(name: string): string {
  return `${name} — ${PAGE_TITLE_SITE}`;
}
