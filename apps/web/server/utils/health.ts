// Aggregated health decision for GET /healthz — the single uptime-monitor URL.
// The Nuxt tier serves the route, so "web" is ok by construction whenever this
// code runs; the API tier is ok if its /api/health probe answers
// { status: "ok" }, or { status: "degraded" } naming only systems that audits
// can run without. Degradation is /status's to report. This route is liveness:
// rebuild.sh gates every deploy on it and rolls back on a 503, so a late
// backup or a low disk must not read as an outage (fixed 2026-11-30). Pure and probe-injected so it can be unit-tested without a
// live API (see app/__tests__/healthz.test.ts); the route supplies the real
// $fetch probe.

export interface ApiHealthPayload {
  status?: string;
  uptime?: string;
  /** Ids of the systems that are down — present only when degraded. */
  degraded?: string[];
}

/** Systems without which nothing can be audited: the database and the API's
 *  CORE_ENGINES (apps/api/src/services/status.ts, pinned equal by
 *  healthz.test.ts). The same line /status draws between 200 and 503. */
export const CORE_SYSTEMS: readonly string[] = ["database", "qpdf"];

/** Can the API audit? Anything unrecognizable counts as no. */
function apiCanAudit(api: ApiHealthPayload | null): boolean {
  if (api?.status === "ok") return true;
  if (api?.status !== "degraded") return false;
  const down: unknown = api.degraded;
  return (
    Array.isArray(down) &&
    down.length > 0 &&
    down.every((id) => typeof id === "string" && !CORE_SYSTEMS.includes(id))
  );
}

export interface HealthzResult {
  httpStatus: 200 | 503;
  body: {
    status: "ok" | "down";
    web: "ok";
    api: "ok" | "down";
    apiUptime?: string;
  };
}

const API_DOWN: HealthzResult = {
  httpStatus: 503,
  body: { status: "down", web: "ok", api: "down" },
};

export async function resolveHealthz(
  probeApi: () => Promise<ApiHealthPayload>,
): Promise<HealthzResult> {
  try {
    const api = await probeApi();
    if (!apiCanAudit(api)) return API_DOWN;
    return {
      httpStatus: 200,
      body: { status: "ok", web: "ok", api: "ok", apiUptime: api.uptime },
    };
  } catch (err) {
    // /healthz itself is unauthenticated and un-throttled (Nitro tier), while
    // its loopback probe shares the API's 127.0.0.1 rate bucket. A 429 from
    // the API's own limiter still proves the process is alive — without this,
    // flooding /healthz (>100 req/min) would fake an "api down" uptime alert.
    // Only 429 counts: any other HTTP error stays "down".
    if ((err as { statusCode?: number } | null)?.statusCode === 429) {
      return {
        httpStatus: 200,
        body: { status: "ok", web: "ok", api: "ok" },
      };
    }
    return API_DOWN;
  }
}
