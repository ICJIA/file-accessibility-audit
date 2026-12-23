/**
 * POST /api/audit-url-page is for the service token only (2026-12-23).
 *
 * It opens a live web page, scripts included, in a browser on this server, and
 * that browser runs without Chromium's own sandbox. Anyone could name any page
 * on the approved list. Nothing on the site calls it: the fleet audit does,
 * and it holds the token.
 *
 * Driven over HTTP through the real app, so the order of the route's own
 * middleware is what is tested. The browser itself is replaced: the point is
 * whether it would have been started.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const auditPage = vi.fn();
vi.mock("../services/pageAuditor.js", () => ({ auditPage, closeBrowser: vi.fn() }));

const TOKEN = "test-service-token";
const PAGE = "https://icjia.illinois.gov/about";

let server: Server;
let url: string;
let root: string;
const env = { token: process.env.API_PRIVILEGED_TOKEN, db: process.env.DB_PATH };

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "page-audit-token-"));
  process.env.DB_PATH = path.join(root, "audit.db");
  const { createApp } = await import("../app.js");
  await new Promise<void>((r) => {
    server = createApp().listen(0, "127.0.0.1", r);
  });
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/audit-url-page`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  rmSync(root, { recursive: true, force: true });
  if (env.db === undefined) delete process.env.DB_PATH;
  else process.env.DB_PATH = env.db;
});

beforeEach(() => {
  process.env.API_PRIVILEGED_TOKEN = TOKEN;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  auditPage.mockReset().mockResolvedValue({
    url: PAGE,
    pageTitle: "About",
    audited: new Date().toISOString(),
    score: 100,
    grade: "A",
    violationCount: 0,
    bySeverity: { critical: 0, serious: 0, moderate: 0, minor: 0 },
    violations: [],
    incomplete: [],
  });
});

afterEach(() => {
  if (env.token === undefined) delete process.env.API_PRIVILEGED_TOKEN;
  else process.env.API_PRIVILEGED_TOKEN = env.token;
  vi.restoreAllMocks();
});

const post = (body: unknown, token?: string) =>
  fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

describe("POST /api/audit-url-page needs the service token", () => {
  it("without one: 403 FORBIDDEN, and no browser is started", async () => {
    const res = await post({ url: PAGE });
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("FORBIDDEN");
    expect(auditPage).not.toHaveBeenCalled();
  });

  it("with a wrong one: the same answer", async () => {
    const res = await post({ url: PAGE }, "not-the-token");
    expect(res.status).toBe(403);
    expect(auditPage).not.toHaveBeenCalled();
  });

  it("on a server that has no token set, the endpoint is off, whatever is presented", async () => {
    delete process.env.API_PRIVILEGED_TOKEN;
    const res = await post({ url: PAGE }, TOKEN);
    expect(res.status).toBe(403);
    expect(auditPage).not.toHaveBeenCalled();
  });

  it("a refusal says nothing about the address asked for", async () => {
    const allowed = await (await post({ url: PAGE })).json();
    const other = await (await post({ url: "https://example.com/" })).json();
    const none = await (await post({})).json();
    expect(other).toEqual(allowed);
    expect(none).toEqual(allowed);
  });

  it("with the token: the page is audited as before", async () => {
    const res = await post({ url: PAGE }, TOKEN);
    expect(res.status).toBe(200);
    expect(auditPage).toHaveBeenCalledTimes(1);
    expect((await res.json()).axe.score).toBe(100);
  });
});
