import { cameThroughProxy } from "../utils/apiGuard";

/** Takes the proxy rule away from a request that came from outside, before it
 *  is applied. Decided by the RULE, not by the path, so no spelling of the
 *  path gets around it. middleware/apiGuard.ts then answers 404. */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("request", (event) => {
    if (import.meta.dev || !cameThroughProxy(event.node.req)) return;
    const rules = getRouteRules(event);
    if (!rules.proxy) return;
    const context = event.context as Record<string, any>;
    context._nitro.routeRules = { ...rules, proxy: undefined };
    context.apiRefused = true;
  });
});
