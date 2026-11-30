import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CORE_SYSTEMS, resolveHealthz, type ApiHealthPayload } from "../../server/utils/health";

// /healthz is the single uptime-monitor URL covering both tiers: the Nuxt
// process serves it, and it reports 200 only when the Express API can audit:
// /api/health answers ok, or degraded in something that is not core (2026-11-30).
// The monitoring-critical property is that any real API-side failure —
// unreachable, timeout, unreadable body, database or qpdf down — yields HTTP 503
// so the monitor flags the site down, while the JSON body still names the
// failing tier for whoever investigates.

describe("resolveHealthz", () => {
  it("returns 200 with both tiers ok and the API uptime when the API answers ok", async () => {
    const result = await resolveHealthz(async () => ({
      status: "ok",
      uptime: "3d 4h 5m 6s",
    }));
    expect(result.httpStatus).toBe(200);
    expect(result.body).toEqual({
      status: "ok",
      web: "ok",
      api: "ok",
      apiUptime: "3d 4h 5m 6s",
    });
  });

  it("returns 503 with api down when the probe rejects (API unreachable or timed out)", async () => {
    const result = await resolveHealthz(async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:5103");
    });
    expect(result.httpStatus).toBe(503);
    expect(result.body).toEqual({ status: "down", web: "ok", api: "down" });
  });

  it("treats a 429 from the API's own rate limiter as alive (a flood at /healthz must not fake an outage)", async () => {
    const rateLimited = Object.assign(new Error("429 Too Many Requests"), {
      statusCode: 429,
    });
    const result = await resolveHealthz(async () => {
      throw rateLimited;
    });
    expect(result.httpStatus).toBe(200);
    expect(result.body).toEqual({ status: "ok", web: "ok", api: "ok" });
  });

  it("still treats a non-429 HTTP error from the probe as down", async () => {
    const serverError = Object.assign(new Error("500 Internal Server Error"), {
      statusCode: 500,
    });
    const result = await resolveHealthz(async () => {
      throw serverError;
    });
    expect(result.httpStatus).toBe(503);
    expect(result.body).toEqual({ status: "down", web: "ok", api: "down" });
  });

  // rebuild.sh gates every deploy on this route and rolls back on a 503. A late
  // backup used to be enough to undo a healthy release (found 2026-11-30).
  it.each([
    ["backup"],
    ["disk"],
    ["privileged_tier"],
    ["verapdf"],
    ["chromium"],
    ["backup", "disk", "privileged_tier", "verapdf", "chromium"],
  ])("stays 200 when only non-core systems are degraded: %s %s %s %s %s", async (...degraded) => {
    const result = await resolveHealthz(async () => ({
      status: "degraded",
      uptime: "1m 0s",
      degraded: degraded.filter((id) => typeof id === "string"),
    }));
    expect(result.httpStatus).toBe(200);
    expect(result.body).toEqual({ status: "ok", web: "ok", api: "ok", apiUptime: "1m 0s" });
  });

  it.each([[["database"]], [["qpdf"]], [["backup", "qpdf"]], [["database", "disk"]]])(
    "returns 503 when a core system is among the degraded: %j",
    async (degraded) => {
      const result = await resolveHealthz(async () => ({ status: "degraded", degraded }));
      expect(result.httpStatus).toBe(503);
      expect(result.body).toEqual({ status: "down", web: "ok", api: "down" });
    },
  );

  it.each([[[]], ["backup"], [null], [[1]]])(
    "fails closed when the degraded list is unusable: %j",
    async (degraded) => {
      const result = await resolveHealthz(
        async () => ({ status: "degraded", degraded }) as unknown as ApiHealthPayload,
      );
      expect(result.httpStatus).toBe(503);
    },
  );

  it("calls the same systems core that the API does", () => {
    const src = readFileSync(resolve(__dirname, "../../../api/src/services/status.ts"), "utf-8");
    const list = /export const CORE_ENGINES = \[([^\]]*)\]/.exec(src)?.[1] ?? "";
    const engines = [...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(engines.length).toBeGreaterThan(0);
    expect([...CORE_SYSTEMS].sort()).toEqual(["database", ...engines].sort());
    expect(src).toContain('id: "database"');
  });

  it("returns 503 when the API says degraded without naming anything", async () => {
    const result = await resolveHealthz(async () => ({ status: "degraded" }));
    expect(result.httpStatus).toBe(503);
    expect(result.body).toEqual({ status: "down", web: "ok", api: "down" });
  });

  it("returns 503 when the API responds with an empty body", async () => {
    const result = await resolveHealthz(async () => ({}));
    expect(result.httpStatus).toBe(503);
    expect(result.body.status).toBe("down");
  });

  it("returns 503 when the API responds with a null body", async () => {
    const result = await resolveHealthz(async () => null as unknown as ApiHealthPayload);
    expect(result.httpStatus).toBe(503);
    expect(result.body.status).toBe("down");
  });

  it("omits apiUptime when the API is down", async () => {
    const result = await resolveHealthz(async () => {
      throw new Error("timeout");
    });
    expect("apiUptime" in result.body).toBe(false);
  });
});
