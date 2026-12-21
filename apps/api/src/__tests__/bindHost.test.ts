import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { resolveBindHost } from "../bindHost.js";

// The network interface each app process listens on. The 2026-08-20 audit
// found the API (5103) and web (5102) bound to 0.0.0.0 — reachable on every
// interface, with only the host firewall between them and the internet. nginx
// proxies to 127.0.0.1, and nothing legitimate hits the raw ports from
// off-host (the fleet goes through https://audit.icjia.app), so production can
// bind loopback and drop the exposure entirely.
describe("resolveBindHost", () => {
  it("binds the configured loopback host in production", () => {
    expect(resolveBindHost(true, "127.0.0.1")).toBe("127.0.0.1");
  });

  it("binds loopback in development too, whatever production is set to", () => {
    // It bound every interface until 2026-12-21, which put a developer's API
    // on the local network. The Nuxt dev proxy names 127.0.0.1, so it needs
    // nothing wider.
    expect(resolveBindHost(false, "127.0.0.1")).toBe("127.0.0.1");
    expect(resolveBindHost(false, "0.0.0.0")).toBe("127.0.0.1");
    const nuxt = readFileSync(join(__dirname, "../../../web/nuxt.config.ts"), "utf8");
    expect(nuxt).toContain("proxy: { to: `http://127.0.0.1:${DEPLOY.API_PORT}/api/**` }");
  });

  it("passes through whatever loopback value is configured", () => {
    // If BIND_HOST were ever set to 0.0.0.0 (a containerized deploy behind a
    // proxy on another interface), production honors it rather than hardcoding.
    expect(resolveBindHost(true, "0.0.0.0")).toBe("0.0.0.0");
  });
});
