// Page-audit service — render an HTML page in headless Chromium, run
// axe-core against the rendered DOM, return a normalised result.
//
// Used by POST /api/audit-url-page (the fleet-audit complement to the PDF
// scoring endpoint). filecap's per-PDF Referenced column carries one or
// more page URLs each PDF is linked from; managers ask "is that page
// itself accessible?" — this service is the answer.
//
// Scoring methodology (mirrors the strict-PDF profile shape so filecap
// can render both with the same chip pattern):
//   100 base
//   - 10 per critical violation node
//   - 5  per serious violation node
//   - 2  per moderate violation node
//   - 1  per minor violation node
//   clamped to [0, 100]
// Grade brackets: A 90-100 / B 80-89 / C 70-79 / D 60-69 / F < 60.

import { randomUUID } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import puppeteer, { type LaunchOptions, type Browser, type HTTPRequest } from "puppeteer";
import { auditTempDir } from "@file-audit/analyzer/tempDir";
import { AxePuppeteer } from "@axe-core/puppeteer";
import { resolvePublicIp, safeFetch, SafeFetchError } from "./safeFetch.js";
import { isAllowedPort } from "./urlPolicy.js";
import { shouldAllowPageRequest } from "./pageAuditGuard.js";
import { buildChildSpawnEnv } from "./childSpawnEnv.js";
import { programPaths, sandboxed, sandboxState } from "@file-audit/analyzer/sandbox";

const BASE_ARGS = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"];

/**
 * Chromium launch arguments for one page audit. When the document host has
 * been resolved and validated in Node, it is PINNED into Chromium's own
 * resolver (`--host-resolver-rules=MAP host ip`), so the browser connects to
 * exactly the address the private-IP check approved — the same
 * resolve-then-dial guarantee safeFetch gives the PDF path. Without it,
 * Chromium re-resolved on its own and a rebinding or multi-record name could
 * steer the navigation elsewhere (2026-09-02).
 *
 * --no-sandbox remains: Chromium's own sandbox needs user namespaces, which
 * Ubuntu 24.04 refuses to programs without an AppArmor profile for them. The
 * browser as a whole is isolated instead, where the server is set up for it
 * (launchCommand below; sandbox.ts): no database, no other site's files. It
 * keeps the network, so the SSRF control for this endpoint is still the pin
 * plus the per-request interceptor below.
 *
 * Only the DOCUMENT host can be pinned: the rule is a launch flag, and the
 * hosts a page will load sub-resources from are not known until it runs.
 * Sub-resources get the per-request check instead — see hardenPage for what
 * that leaves open.
 */
export function chromiumLaunchArgs(pin?: { host: string; ip: string }): string[] {
  const args = [...BASE_ARGS];
  if (pin && pin.host && pin.ip) {
    // An IPv6 address must be bracketed in a resolver rule, or Chromium
    // cannot read it and every page on an IPv6-first host fails with
    // ERR_NAME_NOT_RESOLVED (found 2026-11-18 on a dual-stack machine).
    const ip = pin.ip.includes(":") ? `[${pin.ip}]` : pin.ip;
    args.push(`--host-resolver-rules=MAP ${pin.host} ${ip}`);
  }
  return args;
}

// One browser PER AUDIT (not a shared singleton): the resolver pin is a
// launch flag, so it can only be honest per document. Launch cost (~0.5 s)
// is noise beside the 30 s navigation budget and the axe pass.
const activeBrowsers = new Set<Browser>();

// Each browser's profile folder (data-retention review 2026-11-30). Chromium
// keeps a profile on disk while it runs — including its cache of the page
// being checked. Left to itself Puppeteer makes that folder in the shared
// system temp directory and removes it when the browser closes; a browser
// that is KILLED (the API restarted mid-audit) left it there for good, and
// nothing knew to look. The folder is now `chromium-<uuid>` inside the
// service's own owner-only temp directory: removed here when the audit ends,
// and by the startup purge and the retention sweep if this never runs.
const profileDirs = new WeakMap<Browser, string>();

function removeProfileDir(browser: Browser): void {
  const dir = profileDirs.get(browser);
  if (!dir) return;
  profileDirs.delete(browser);
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // the retention sweep removes what could not be removed now
  }
}

/** Close a browser and delete its profile folder. Never throws. */
async function closeAndClean(browser: Browser): Promise<void> {
  await browser.close().catch(() => {});
  removeProfileDir(browser);
}

/**
 * How puppeteer is told to start Chromium: as usual, or, where programs are
 * isolated, through the sandbox. There puppeteer's own arguments are written
 * out here, because the sandbox's must come before the browser's name.
 */
export async function launchCommand(
  args: string[],
  userDataDir: string,
): Promise<Pick<LaunchOptions, "args" | "executablePath" | "ignoreDefaultArgs">> {
  if (sandboxState() !== "on") return { args };
  const chrome = await puppeteer.executablePath();
  const chromeArgs = await puppeteer.defaultArgs({ headless: true, args, userDataDir });
  const command = sandboxed(chrome, chromeArgs, {
    readOnly: programPaths(chrome),
    readWrite: [userDataDir],
    network: true,
  });
  return { executablePath: command.file, args: command.args, ignoreDefaultArgs: true };
}

async function launchPinnedBrowser(pin?: { host: string; ip: string }): Promise<Browser> {
  // env: the one child that loads hostile web content (and runs without
  // Chromium's sandbox) must not inherit the API's secrets — the privileged
  // token, the report-seal secret. Every other spawn already strips them;
  // this one did not (security review 2026-11-18).
  const userDataDir = path.join(auditTempDir(), `chromium-${randomUUID()}`);
  mkdirSync(userDataDir, { mode: 0o700 });
  let browser: Browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      // Talk to the browser over a pipe, not a network socket (2026-12-04).
      // When this process is killed outright (the kernel's out-of-memory
      // killer, or PM2 after its grace period) the pipe closes and Chromium
      // exits with it. Over a socket it stayed running, with its renderers,
      // until the server was restarted: nothing reconciled browsers the way
      // repair workers are reconciled.
      pipe: true,
      ...(await launchCommand(chromiumLaunchArgs(pin), userDataDir)),
      env: buildChildSpawnEnv(),
      userDataDir,
    });
  } catch (e) {
    rmSync(userDataDir, { recursive: true, force: true });
    throw e;
  }
  profileDirs.set(browser, userDataDir);
  activeBrowsers.add(browser);
  return browser;
}

// Public shutdown for tests / graceful pm2 shutdown: closes every browser
// still open from an in-flight audit.
export async function closeBrowser(): Promise<void> {
  const open = [...activeBrowsers];
  activeBrowsers.clear();
  await Promise.all(open.map((b) => closeAndClean(b)));
}

export interface PageAuditIssue {
  id: string;
  impact: string | null;
  description: string;
  helpUrl: string;
  tags: string[];
  nodeCount: number; // mirrors the score's per-node basis (max(1, nodes)) so downstream breakdowns reconcile with bySeverity
  nodes: { target: string[] }[]; // capped to MAX_NODES_PER_RULE — for stable issue identity
}

export interface PageAuditResult {
  url: string;
  pageTitle: string | null;
  audited: string;
  score: number;
  grade: string;
  violationCount: number;
  bySeverity: {
    critical: number;
    serious: number;
    moderate: number;
    minor: number;
  };
  violations: PageAuditIssue[];
  incomplete: PageAuditIssue[];
}

const SEVERITY_WEIGHTS = {
  critical: 10,
  serious: 5,
  moderate: 2,
  minor: 1,
} as const;

type Severity = keyof typeof SEVERITY_WEIGHTS;

function isSeverity(s: string): s is Severity {
  return s === "critical" || s === "serious" || s === "moderate" || s === "minor";
}

function computeScore(violations: Array<{ impact?: string | null; nodes?: unknown[] }>) {
  const bySeverity = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  let penalty = 0;
  for (const v of violations) {
    const raw = (v.impact ?? "minor").toLowerCase();
    const impact: Severity = isSeverity(raw) ? raw : "minor";
    const nodeCount = Array.isArray(v.nodes) ? Math.max(1, v.nodes.length) : 1;
    penalty += SEVERITY_WEIGHTS[impact] * nodeCount;
    bySeverity[impact] += nodeCount;
  }
  const score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  return { score, bySeverity };
}

function gradeFromScore(score: number): string {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

const MAX_NODES_PER_RULE = 25;

export function slimIssue(v: any): PageAuditIssue {
  const allNodes = Array.isArray(v?.nodes) ? v.nodes : [];
  return {
    id: String(v?.id ?? ""),
    impact: typeof v?.impact === "string" ? v.impact : null,
    description: String(v?.description ?? ""),
    helpUrl: String(v?.helpUrl ?? ""),
    tags: Array.isArray(v?.tags)
      ? v.tags.filter((t: unknown): t is string => typeof t === "string")
      : [],
    nodeCount: Math.max(1, allNodes.length),
    nodes: allNodes.slice(0, MAX_NODES_PER_RULE).map((n: any) => ({
      target: Array.isArray(n?.target) ? n.target.map((s: unknown) => String(s)) : [],
    })),
  };
}

const PAGE_NAV_TIMEOUT_MS = 30_000;
const HYDRATION_WAIT_MS = 2_000;
const MAX_VIOLATIONS_PERSISTED = 50;

// Bound concurrent headless-Chromium page renders. Each render opens a tab,
// navigates with a 30s budget, waits for hydration, and runs axe-core (~32s),
// holding memory the whole time. Without a cap, a burst of page-audit
// requests would spawn unbounded tabs and exhaust the box. Excess callers get
// a busy error (mapped to 503 by the route) rather than queueing forever.
const MAX_CONCURRENT_PAGE_AUDITS = 2;
let activePageAudits = 0;

export class PageAuditBusyError extends Error {
  readonly status = 503;
  constructor() {
    super("Server busy — too many page audits in progress. Try again shortly.");
  }
}

/**
 * The per-request SSRF decision: non-http(s) schemes and off-allowlist
 * document navigations are aborted by shouldAllowPageRequest; anything that
 * needs an IP check is resolved AFRESH on every request — the old per-page
 * cache marked a host public for the page's lifetime, which is exactly the
 * window a DNS-rebinding attack needs (2026-09-02). `isPublicHost` is
 * injectable for tests; production passes resolvePublicIp (every record).
 */
/**
 * A request to any host OTHER than the pinned document host, fetched in Node
 * and handed to Chromium — so Chromium never resolves a second hostname
 * itself (security review 2026-11-18).
 *
 * WHY. The pin (`--host-resolver-rules=MAP host ip`) covers only the document
 * host. For every other host the interceptor checked the address in Node and
 * then let Chromium look the name up AGAIN on its own: a rebinding name could
 * answer Node with a public address and Chromium with 127.0.0.1 or the cloud
 * metadata address, and the page's own script could read the response. Now
 * those requests are fulfilled from safeFetch, which resolves, checks every
 * record, connects to the checked address and re-validates every redirect —
 * the same path the document fetches use. Chromium only ever receives bytes.
 *
 * GET, HEAD, POST and the OPTIONS preflight before a POST. v1.174.0 allowed GET and HEAD only, on the belief
 * that a page audit has no reason to POST elsewhere. Wrong: ICJIA's
 * single-page sites load their content with GraphQL POSTs to another host
 * (agency.icjia-api.cloud), so from v1.174.0 to v1.175.2 those pages were
 * audited nearly empty — icjia.illinois.gov lost its <h1> (fixed
 * 2026-11-18). A POST or preflight goes the same pinned path: body ≤
 * OFF_HOST_MAX_POST_BYTES, only the content-type / accept / origin / CORS
 * request headers forwarded (never cookies or auth), never redirected, not
 * allowed for a document (a form submission navigating the page). The real
 * server's CORS answer still decides what the page may read. Every other
 * method is refused. Response bodies are capped.
 */
export interface OffHostRequest {
  method: "GET" | "POST" | "OPTIONS";
  body?: Buffer;
  headers?: Record<string, string>;
}

export type OffHostFetch = (
  url: string,
  isDocument: boolean,
  request?: OffHostRequest,
) => Promise<{ status: number; headers: Record<string, string>; body: Buffer } | null>;

/** Largest request body a page may send to another host (GraphQL queries are a few KB). */
export const OFF_HOST_MAX_POST_BYTES = 256 * 1024;

export const OFF_HOST_MAX_BYTES = 10 * 1024 * 1024;

/**
 * Bounds on what one page audit may download through Node (automated
 * review of v1.174.0, 2026-11-18). Moving other-host downloads out of
 * Chromium put their bytes in the API's own memory; without a bound a page
 * could request hundreds of 10 MB files at once. Per audit: at most
 * `maxInFlight` downloads at a time (the rest wait their turn), at most
 * `maxRequests` in all, and a byte budget that is RESERVED before each
 * download starts (min of the per-file cap and what is left) and refunded
 * after — so concurrent downloads can never overshoot it. With
 * MAX_CONCURRENT_PAGE_AUDITS = 2, the server-wide ceiling is 2 × maxBytes.
 * A request refused by the budget is aborted; the page renders without it.
 */
export class OffHostBudget {
  private inFlight = 0;
  private requests = 0;
  private reserved = 0;
  private readonly waiting: Array<() => void> = [];
  constructor(
    readonly maxInFlight = 6,
    readonly maxBytes = 32 * 1024 * 1024,
    readonly maxRequests = 300,
  ) {}

  /** Run `fetch` with a byte allowance, or return null when the budget is
   *  spent. `fetch` receives its cap and returns the body it got. */
  async run<T extends { body: Buffer }>(
    fetch: (capBytes: number) => Promise<T | null>,
  ): Promise<T | null> {
    if (this.requests >= this.maxRequests) return null;
    this.requests++;
    if (this.inFlight >= this.maxInFlight) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.inFlight++;
    const cap = Math.min(OFF_HOST_MAX_BYTES, this.maxBytes - this.reserved);
    if (cap <= 0) {
      this.release(0, 0);
      return null;
    }
    this.reserved += cap;
    let used = 0;
    try {
      const got = await fetch(cap);
      used = got ? got.body.length : 0;
      return got;
    } finally {
      this.release(cap, used);
    }
  }

  private release(cap: number, used: number): void {
    // Keep what was actually downloaded counted against the budget; give
    // back the unused part of the reservation.
    this.reserved -= cap - used;
    this.inFlight--;
    this.waiting.shift()?.();
  }

  /** For tests. */
  get bytesCommitted(): number {
    return this.reserved;
  }
}

export function createRequestHandler(
  isUrlAllowed: (url: string) => boolean,
  isPublicHost: (host: string) => Promise<boolean>,
  offHost?: { pinnedHost: string; fetch: OffHostFetch },
): (req: HTTPRequest) => Promise<void> {
  return async (req: HTTPRequest): Promise<void> => {
    try {
      const reqUrl = req.url();
      const isDocument = req.resourceType() === "document";
      // A service-worker SCRIPT fetch announces itself with this header.
      // Refuse it: an installed worker makes its own requests from a context
      // this interceptor never sees (see hardenPage).
      if (isServiceWorkerScriptRequest(req)) {
        await req.abort("blockedbyclient").catch(() => {});
        return;
      }
      const decision = shouldAllowPageRequest(reqUrl, isDocument, isUrlAllowed);
      if (!decision.allow) {
        await req.abort("blockedbyclient").catch(() => {});
        return;
      }
      if (decision.needsIpCheck && offHost) {
        const host = new URL(reqUrl).hostname;
        if (host.toLowerCase() !== offHost.pinnedHost.toLowerCase()) {
          const method = req.method().toUpperCase();
          let request: OffHostRequest | undefined;
          if (method === "POST" && !isDocument) {
            let data = req.postData();
            if (data === undefined && req.hasPostData()) data = await req.fetchPostData();
            const body = Buffer.from(data ?? "", "utf8");
            if (body.length > OFF_HOST_MAX_POST_BYTES) {
              await req.abort("blockedbyclient").catch(() => {});
              return;
            }
            request = { method: "POST", body, headers: req.headers() };
          } else if (method === "OPTIONS" && !isDocument) {
            // The CORS preflight before a POST: forwarded, so the real
            // server's own CORS answer decides, exactly as in a browser.
            request = { method: "OPTIONS", headers: req.headers() };
          } else if (method !== "GET" && method !== "HEAD") {
            await req.abort("blockedbyclient").catch(() => {});
            return;
          }
          const got = await offHost.fetch(reqUrl, isDocument, request);
          if (!got) {
            await req.abort("blockedbyclient").catch(() => {});
            return;
          }
          await req
            .respond({
              status: got.status,
              headers: got.headers,
              contentType: got.headers["content-type"],
              body: method === "HEAD" ? Buffer.alloc(0) : got.body,
            })
            .catch(() => {});
          return;
        }
      }
      if (decision.needsIpCheck) {
        const host = new URL(reqUrl).hostname;
        if (!(await isPublicHost(host))) {
          await req.abort("blockedbyclient").catch(() => {});
          return;
        }
      }
      await req.continue().catch(() => {});
    } catch {
      // Fail closed: anything unexpected aborts the request.
      await req.abort("blockedbyclient").catch(() => {});
    }
  };
}

function isServiceWorkerScriptRequest(req: HTTPRequest): boolean {
  try {
    const headers = typeof req.headers === "function" ? req.headers() : {};
    return String(headers?.["service-worker"] ?? "").toLowerCase() === "script";
  } catch {
    return false;
  }
}

/**
 * Runs in the audited page (and every frame) BEFORE any of its own script.
 * Removes the network APIs that do NOT pass through the request interceptor,
 * so the per-request SSRF decision above really is every request the page
 * can make from a document context:
 *
 *   WebSocket / WebSocketStream / WebTransport — never reach Fetch-domain
 *     interception at all; a page could open ws://10.0.0.5/ unchecked.
 *   RTCPeerConnection — ICE connectivity checks probe arbitrary addresses.
 *   SharedWorker — a separate target whose requests bypass page interception.
 *   Worker — a dedicated worker has its own global scope, which this script
 *     never runs in, so WebSocket was still there: a page could open
 *     `new Worker(...)` and, inside it, a WebSocket to any address — the
 *     loopback API included — past both this list and request interception,
 *     which never sees a WebSocket handshake (red/blue review 2026-11-30).
 *   navigator.serviceWorker.register — an installed worker fetches from its
 *     own context, outside the interceptor.
 *   window.open — a popup is a separate page with no interceptor on it.
 *
 * Each is replaced with a function that throws / rejects, which is how a
 * browser with the feature disabled by policy behaves; pages already handle
 * that. Self-contained on purpose — it is serialised into the page.
 *
 * A STRING, not a function: the API runs under tsx, whose esbuild transform
 * wraps named inner functions in a `__name(...)` helper that does not exist
 * inside the page — a serialised function would throw there on its first
 * line and silently harden nothing. Exported for tests.
 */
export const PAGE_HARDENING_SOURCE = `(() => {
  const g = globalThis;
  const names = ["WebSocket", "WebSocketStream", "WebTransport", "RTCPeerConnection",
    "webkitRTCPeerConnection", "SharedWorker", "Worker"];
  for (const name of names) {
    try {
      Object.defineProperty(g, name, {
        configurable: false,
        enumerable: false,
        writable: false,
        value: function () {
          throw new Error(name + " is disabled while this page is being audited");
        },
      });
    } catch (e) {}
  }
  try {
    // No popups: a new window is a new page target with NO request
    // interception on it. window.open returns null, as a popup blocker does.
    Object.defineProperty(g, "open", {
      configurable: false,
      writable: false,
      value: function () { return null; },
    });
  } catch (e) {}
  try {
    const container = g.navigator && g.navigator.serviceWorker;
    if (container) {
      Object.defineProperty(Object.getPrototypeOf(container), "register", {
        configurable: false,
        writable: false,
        value: function () {
          return Promise.reject(
            new Error("Service workers are disabled while this page is being audited"));
        },
      });
    }
  } catch (e) {}
})();`;

/**
 * Close the request-interception gaps for one audited page (review
 * 2026-11-12). Must run BEFORE navigation.
 *
 * RESIDUAL GAPS — each with what limits it:
 *   1. Sub-resource DNS — FIXED in v1.174.0. Was: a sub-resource host was
 *      resolved in Node for the private-address check and again by Chromium
 *      when it connected (TTL-0 rebinding). Now Chromium resolves only the
 *      pinned document host; every other host is fetched by safeFetch, pinned
 *      to the address it checked, and answered with request.respond() — see
 *      createRequestHandler and OffHostBudget.
 *   2. Dedicated Workers — FIXED 2026-11-30: `Worker` is removed with the
 *      others above.
 *   3. A script could recover a removed constructor from a fresh same-origin
 *      realm it creates before this script runs there. evaluateOnNewDocument
 *      covers every frame Chromium creates, so this is believed closed, but
 *      it is defence by script, not by network policy.
 *   4. A popup opened by means other than window.open exists for a moment
 *      before denyPopups guards and closes it; a request issued in that
 *      moment is not intercepted. (axe's own blank page is guarded but left
 *      open — see denyPopups.)
 *   Only the service token can ask for a page audit (2026-12-23), so these
 *   residual paths need content on a page the operator chose to audit.
 */
export async function hardenPage(page: import("puppeteer").Page): Promise<void> {
  // Never let a service worker answer or issue this page's requests.
  await page.setBypassServiceWorker(true);
  await page.evaluateOnNewDocument(PAGE_HARDENING_SOURCE);
}

/**
 * Deny popups for the audited page (second pass). window.open is already
 * stubbed out by the hardening script; this is the network-side backstop for
 * any other way a second page can appear (a scripted click on a
 * target="_blank" link, a form with a target): the moment a page target that
 * is not the audited page exists, it gets the SAME request guard — so even a
 * request it manages to start before it is closed is judged like any other —
 * and is then closed.
 *
 * `guard` installs interception on a page (installRequestGuard in
 * production); injectable for tests.
 *
 * THE ONE EXCEPTION — axe's own page (fixed 2026-11-18). axe-core/puppeteer
 * finishes every scan in a blank page it opens itself (`finishRun` →
 * `page.browser().newPage()`). From v1.168.0 this guard closed that page too,
 * so EVERY fresh page audit failed with "Target closed" and only reports
 * saved before v1.168.0 were ever served.
 *
 * The exemption is by IDENTITY, not by a property the audited page could
 * imitate: `allowOwnPage()` wraps `browser.newPage` for the axe call only and
 * records the exact Page that call returns. Every new page — that one too —
 * is guarded first; then it is closed unless it IS that recorded Page and is
 * still at about:blank. (A first version exempted "one page with no opener";
 * a page can open a no-opener tab by a scripted click, so that test could be
 * imitated. Replaced before deployment.) A popup the audited page opens is
 * therefore always closed, whatever it looks like.
 */
export interface PopupPolicy {
  /** Exempt the one page our own code opens until the returned function runs. */
  allowOwnPage(): () => void;
}

export function denyPopups(
  browser: Browser,
  audited: import("puppeteer").Page,
  guard: (page: import("puppeteer").Page) => Promise<void>,
): PopupPolicy {
  // Settles to the Page our own newPage call created (null if it failed).
  let ownPage: Promise<import("puppeteer").Page | null> | null = null;
  browser.on("targetcreated", (target) => {
    try {
      if (String(target.type()) !== "page") return;
    } catch {
      return;
    }
    // Captured synchronously: our wrapper sets ownPage before the call that
    // creates the target, so the event always sees it.
    const pendingOwn = ownPage;
    void (async () => {
      try {
        const popup = await target.page();
        if (!popup || popup === audited) return;
        await guard(popup).catch(() => {});
        if (pendingOwn) {
          const own = await pendingOwn;
          if (own === popup && popup.url() === "about:blank") return;
        }
        await popup.close().catch(() => {});
      } catch {
        // best effort
      }
    })();
  });
  return {
    allowOwnPage() {
      const original = browser.newPage;
      browser.newPage = ((...args: Parameters<Browser["newPage"]>) => {
        // Publish the promise BEFORE the call, so a targetcreated event
        // that fires during it still sees ours.
        let settle!: (p: import("puppeteer").Page | null) => void;
        ownPage = new Promise((r) => (settle = r));
        const created = original.apply(browser, args);
        created.then(settle, () => settle(null));
        return created;
      }) as Browser["newPage"];
      return () => {
        browser.newPage = original;
        ownPage = null;
      };
    },
  };
}

/** Target types whose network activity the page interceptor cannot see. */
const UNINTERCEPTED_TARGETS = new Set(["service_worker", "shared_worker"]);

/**
 * Belt and braces behind hardenPage: if a service worker or shared worker
 * target appears anyway, close it.
 */
export function closeUninterceptedTargets(browser: Browser): void {
  browser.on("targetcreated", (target) => {
    try {
      if (!UNINTERCEPTED_TARGETS.has(String(target.type()))) return;
      void target
        .worker()
        .then((w) => w?.close())
        .catch(() => {});
    } catch {
      // best effort
    }
  });
}

const isPublicHostViaNode = (host: string): Promise<boolean> =>
  resolvePublicIp(host).then(
    () => true,
    () => false, // resolvePublicIp throws on private/reserved or DNS failure
  );

/** The production OffHostFetch: safeFetch, which pins every connection to
 *  the address it checked. A document (a navigation or a frame) must also
 *  stay on the URL policy at every redirect hop; a sub-resource must use a
 *  standard port. Any failure → null → the request is refused. */
function offHostFetchFor(
  isUrlAllowed: (url: string) => boolean,
  budget: OffHostBudget,
): OffHostFetch {
  return (url, isDocument, request) =>
    budget.run(async (capBytes) => {
      try {
        const r = await safeFetch(url, {
          request,
          maxBytes: capBytes,
          timeoutMs: 10_000,
          totalTimeoutMs: 15_000,
          validateUrl: (u) => {
            if (!isAllowedPort(u) || (isDocument && !isUrlAllowed(u.toString()))) {
              throw new SafeFetchError("malformed_url", "request not allowed");
            }
          },
        });
        return { status: r.status, headers: r.passHeaders, body: r.buffer };
      } catch {
        return null;
      }
    });
}

async function installRequestGuard(
  page: import("puppeteer").Page,
  isUrlAllowed: (url: string) => boolean,
  pinnedHost: string,
  budget: OffHostBudget,
): Promise<void> {
  await page.setRequestInterception(true);
  const handler = createRequestHandler(isUrlAllowed, isPublicHostViaNode, {
    pinnedHost,
    fetch: offHostFetchFor(isUrlAllowed, budget),
  });
  page.on("request", (req: HTTPRequest) => {
    void handler(req);
  });
}

export async function auditPage(
  url: string,
  isUrlAllowed: (url: string) => boolean,
): Promise<PageAuditResult> {
  if (activePageAudits >= MAX_CONCURRENT_PAGE_AUDITS) {
    throw new PageAuditBusyError();
  }
  activePageAudits++;
  let browser: Browser | null = null;
  let page: import("puppeteer").Page | null = null;
  try {
    // Resolve and validate the document host in Node (every record), then
    // pin that exact address into Chromium's resolver for this audit.
    const host = new URL(url).hostname;
    const ip = await resolvePublicIp(host);
    browser = await launchPinnedBrowser({ host, ip });
    closeUninterceptedTargets(browser);
    page = await browser.newPage();
    // Before any navigation: remove the network APIs that bypass the
    // interceptor (WebSockets, service workers, …), then install it.
    await hardenPage(page);
    // ONE budget for the whole audit, popups included.
    const budget = new OffHostBudget();
    await installRequestGuard(page, isUrlAllowed, host, budget);
    // Every other page gets the request guard AND the in-page hardening
    // (no WebSocket / service worker / …) before anything else.
    const popups = denyPopups(browser, page, async (popup) => {
      await installRequestGuard(popup, isUrlAllowed, host, budget);
      await hardenPage(popup);
    });
    await page.setUserAgent("Mozilla/5.0 (compatible; ICJIA-File-Audit/audit.icjia.app)");
    await page.goto(url, {
      waitUntil: "networkidle2",
      timeout: PAGE_NAV_TIMEOUT_MS,
    });
    // Most ICJIA sites are SPAs (Strapi+Nuxt, vue-cli). networkidle2 fires
    // before Vue hydration completes — give the framework a moment to
    // render the actual content before axe-core scans the DOM.
    await new Promise((r) => setTimeout(r, HYDRATION_WAIT_MS));

    const pageTitle = await page.title().catch(() => null);
    // axe finishes in a blank page of its own — let that one page live.
    const closeWindow = popups.allowOwnPage();
    let results;
    try {
      results = await new AxePuppeteer(page).analyze();
    } finally {
      closeWindow();
    }

    const { score, bySeverity } = computeScore(results.violations);
    const grade = gradeFromScore(score);

    const violations = results.violations.slice(0, MAX_VIOLATIONS_PERSISTED).map(slimIssue);
    const incomplete = (results.incomplete ?? []).slice(0, MAX_VIOLATIONS_PERSISTED).map(slimIssue);

    return {
      url,
      pageTitle,
      audited: new Date().toISOString(),
      score,
      grade,
      violationCount: results.violations.length,
      bySeverity,
      violations,
      incomplete,
    };
  } finally {
    if (page) await page.close().catch(() => {});
    if (browser) {
      activeBrowsers.delete(browser);
      await closeAndClean(browser);
    }
    activePageAudits--;
  }
}
