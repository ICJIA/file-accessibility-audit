/**
 * Resolves the network interface the API server binds to.
 *
 * In production the process binds a single loopback address so the port is
 * reachable only from the same host — nginx proxies to 127.0.0.1, and no
 * legitimate caller hits the raw port from off-host (the fleet goes through
 * https://audit.icjia.app). This removes the 2026-08-20 audit finding that the
 * app listened on 0.0.0.0 with only the host firewall in front of it.
 *
 * In development it is loopback too (2026-12-21). It used to be every
 * interface, so anyone on the same network could reach a developer's API, on
 * the reasoning that the Nuxt dev proxy's `localhost` may mean ::1. The proxy
 * now names 127.0.0.1 (apps/web/nuxt.config.ts), so nothing needs the wider
 * bind; to test from another device, expose the web app, which forwards /api.
 *
 * @param isProduction  process.env.NODE_ENV === "production"
 * @param bindHost      the configured production interface (DEPLOY.BIND_HOST)
 * @returns the host to pass to app.listen
 */
export function resolveBindHost(isProduction: boolean, bindHost: string): string {
  return isProduction ? bindHost : "127.0.0.1";
}
