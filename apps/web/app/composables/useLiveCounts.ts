import { onBeforeUnmount, onMounted, onServerPrefetch } from "vue";
import { liveCounts, type LiveCounts } from "~/utils/liveNumbers";

const EVERY_MS = 15_000;
/** The page is not held up for a status answer that is slow (its engine checks
 *  can start a JVM); the visitor's browser asks again straight away. */
const SERVER_WAIT_MS = 1_000;
const BROWSER_WAIT_MS = 10_000;

export interface LiveReading {
  counts: LiveCounts | null;
  /** "reading" = not asked successfully yet; "unavailable" = asked, no answer. */
  state: "reading" | "live" | "unavailable";
}

/**
 * The counts /status publishes, from /status itself: read while the page is
 * rendered, again when it opens, and every 15 seconds while it is in view. A
 * reading that fails clears the figure — an old number is never left standing
 * as the count.
 */
export function useLiveCounts() {
  const reading = useState<LiveReading>("live-counts", () => ({ counts: null, state: "reading" }));
  const request = useRequestFetch();

  async function read(ms: number): Promise<LiveCounts | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return liveCounts(
        await Promise.race([
          // Plain GET of this site's own page; a 503 still carries the body.
          request<unknown>("/status?format=json", {
            ignoreResponseError: true,
            retry: 0,
            cache: "no-store",
          }),
          new Promise<null>((resolve) => {
            timer = setTimeout(() => resolve(null), ms);
          }),
        ]),
      );
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  onServerPrefetch(async () => {
    const counts = await read(SERVER_WAIT_MS);
    if (counts) reading.value = { counts, state: "live" };
  });

  let timer: ReturnType<typeof setInterval> | undefined;
  let asked = 0;
  async function refresh() {
    if (document.visibilityState === "hidden") return;
    const mine = ++asked;
    const counts = await read(BROWSER_WAIT_MS);
    // A later question has been asked since: its answer is the one that counts.
    if (mine !== asked) return;
    reading.value = { counts, state: counts ? "live" : "unavailable" };
  }

  onMounted(() => {
    void refresh();
    timer = setInterval(() => void refresh(), EVERY_MS);
    document.addEventListener("visibilitychange", refresh);
  });
  onBeforeUnmount(() => {
    clearInterval(timer);
    asked += 1;
    document.removeEventListener("visibilitychange", refresh);
  });

  return { reading };
}
