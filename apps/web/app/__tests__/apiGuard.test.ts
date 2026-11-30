import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { describe, expect, it } from "vitest";
import { cameThroughProxy } from "../../server/utils/apiGuard";

// The real server is driven end to end in scratch runs; here is the decision.
const request = (headers: Record<string, string>) =>
  Object.assign(new IncomingMessage(new Socket()), { headers });

describe("who may use the web app's own /api proxy", () => {
  it("not a request the reverse proxy forwarded", () => {
    expect(cameThroughProxy(request({ "x-real-ip": "198.51.100.1" }))).toBe(true);
    expect(cameThroughProxy(request({ "x-real-ip": "" }))).toBe(true);
  });
  it("a request made directly (development, the browser test)", () => {
    expect(cameThroughProxy(request({ host: "localhost" }))).toBe(false);
  });
  it("the page renderer's own request, even carrying the visitor's headers", () => {
    expect(cameThroughProxy({ headers: { "x-real-ip": "198.51.100.1" } })).toBe(false);
  });
});
