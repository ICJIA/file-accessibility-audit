// Every visit starts empty: a tab that was away from this site for more than
// a minute loses the report it was keeping. The rule and its reasons are in
// utils/visitFreshness.ts.
//
// A plugin, not code in pages/index.vue, for two reasons. The check has to
// run once per page LOAD and before the home page mounts and reads the stored
// report. And the leaving time has to be written whichever page of the site
// the tab is on when it goes away, not only the home page.
//
// `pagehide` is the event that fires for a reload, a link to another
// document and a closing tab alike. It does not stop the browser keeping the
// page for the Back button, which an `unload` listener would.
import { BROWSER_SESSION } from "../../../../audit.config";
import { markLeft, startVisit } from "~/utils/visitFreshness";

export default defineNuxtPlugin(() => {
  startVisit({ now: Date.now(), limitMs: BROWSER_SESSION.AWAY_LIMIT_MS });
  window.addEventListener("pagehide", () => markLeft(Date.now()));
});
