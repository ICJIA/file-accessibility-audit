import { IncomingMessage } from "node:http";

/**
 * Did this request come from OUTSIDE, through the reverse proxy?
 *
 * The `/api/**` proxy rule exists for development, and for this server's own
 * requests while it renders a page (useFetch in pages/report/[id].vue). In
 * production nginx sends API requests straight to the API, where its limits
 * and body guards are; this server must not be a second way in.
 *
 * A rendering request is made inside the process and is not a real Node
 * request. nginx sets X-Real-IP on everything it forwards, replacing any the
 * caller sent.
 */
export function cameThroughProxy(req: unknown): boolean {
  return req instanceof IncomingMessage && req.headers["x-real-ip"] !== undefined;
}
