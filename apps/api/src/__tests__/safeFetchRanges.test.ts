/**
 * The edges of every private and reserved address range safeFetch refuses,
 * the same judgement applied to an address a NAME resolves to, and the
 * redirect limit.
 *
 * Why this file exists. A reviewer changed the upper bound of 172.16.0.0/12
 * from 31 to 30 — opening 172.31.0.0/16, which is the default VPC range on
 * AWS — and the whole API suite passed: the only 172.* address any test
 * tried was 172.16.0.1. They also raised MAX_REDIRECTS and nothing noticed.
 * A range is two numbers, so each one is tested at both ends and one step
 * outside both ends.
 *
 * Real code throughout. For the redirect tests a local HTTP server stands in
 * for the remote host, exactly as safeFetchDeadline.test.ts does it: only the
 * DNS answer and the dial target are redirected, because safeFetch refuses
 * loopback by design.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { AddressInfo } from "node:net";

const { target, dnsAnswers } = vi.hoisted(() => ({
  target: { port: 0 },
  dnsAnswers: new Map<string, Array<{ address: string; family: number }>>(),
}));

vi.mock("node:dns/promises", () => ({
  default: {
    lookup: vi.fn(
      async (host: string) => dnsAnswers.get(host) ?? [{ address: "93.184.216.34", family: 4 }],
    ),
  },
}));

vi.mock("node:http", async (importActual) => {
  const actual = await importActual<typeof import("node:http")>();
  const request = (opts: any, cb: any) =>
    actual.request({ ...opts, host: "127.0.0.1", port: target.port }, cb);
  return { ...actual, default: { ...actual, request }, request };
});

import { isPrivateIP, resolvePublicIp, safeFetch, SafeFetchError } from "../services/safeFetch.js";

/**
 * [first address in the range, last address in the range,
 *  the address just below it, the address just above it]
 * A null neighbour means the neighbour is itself in another refused range.
 */
const V4_RANGES: Array<[string, string, string, string | null, string | null]> = [
  ["0.0.0.0/8 (this network)", "0.0.0.0", "0.255.255.255", null, "1.0.0.0"],
  ["10.0.0.0/8 (private)", "10.0.0.0", "10.255.255.255", "9.255.255.255", "11.0.0.0"],
  [
    "100.64.0.0/10 (carrier-grade NAT)",
    "100.64.0.0",
    "100.127.255.255",
    "100.63.255.255",
    "100.128.0.0",
  ],
  ["127.0.0.0/8 (loopback)", "127.0.0.0", "127.255.255.255", "126.255.255.255", "128.0.0.0"],
  [
    "169.254.0.0/16 (link-local, cloud metadata)",
    "169.254.0.0",
    "169.254.255.255",
    "169.253.255.255",
    "169.255.0.0",
  ],
  ["172.16.0.0/12 (private)", "172.16.0.0", "172.31.255.255", "172.15.255.255", "172.32.0.0"],
  [
    "192.0.0.0/24 (IETF protocol assignments)",
    "192.0.0.0",
    "192.0.0.255",
    "191.255.255.255",
    "192.0.1.0",
  ],
  ["192.0.2.0/24 (documentation)", "192.0.2.0", "192.0.2.255", "192.0.1.255", "192.0.3.0"],
  ["192.88.99.0/24 (6to4 relay)", "192.88.99.0", "192.88.99.255", "192.88.98.255", "192.88.100.0"],
  ["192.168.0.0/16 (private)", "192.168.0.0", "192.168.255.255", "192.167.255.255", "192.169.0.0"],
  ["198.18.0.0/15 (benchmarking)", "198.18.0.0", "198.19.255.255", "198.17.255.255", "198.20.0.0"],
  [
    "198.51.100.0/24 (documentation)",
    "198.51.100.0",
    "198.51.100.255",
    "198.51.99.255",
    "198.51.101.0",
  ],
  [
    "203.0.113.0/24 (documentation)",
    "203.0.113.0",
    "203.0.113.255",
    "203.0.112.255",
    "203.0.114.0",
  ],
  ["224.0.0.0/3 (multicast and reserved)", "224.0.0.0", "255.255.255.255", "223.255.255.255", null],
];

describe("isPrivateIP — both edges of every IPv4 range, and one step outside", () => {
  for (const [name, first, last, below, above] of V4_RANGES) {
    it(`${name}: ${first} and ${last} are refused`, () => {
      expect(isPrivateIP(first), first).toBe(true);
      expect(isPrivateIP(last), last).toBe(true);
    });
    if (below) {
      it(`${name}: ${below}, one below, is public`, () => {
        expect(isPrivateIP(below)).toBe(false);
      });
    }
    if (above) {
      it(`${name}: ${above}, one above, is public`, () => {
        expect(isPrivateIP(above)).toBe(false);
      });
    }
  }

  it("the second octet of 172.16.0.0/12 is refused at every value from 16 to 31, and at no other", () => {
    for (let b = 0; b <= 255; b++) {
      expect(isPrivateIP(`172.${b}.9.9`), `172.${b}.9.9`).toBe(b >= 16 && b <= 31);
    }
  });

  it("the second octet of 100.64.0.0/10 is refused from 64 to 127, and of 198.18.0.0/15 at 18 and 19", () => {
    for (let b = 0; b <= 255; b++) {
      expect(isPrivateIP(`100.${b}.9.9`), `100.${b}.9.9`).toBe(b >= 64 && b <= 127);
      expect(isPrivateIP(`198.${b}.9.9`), `198.${b}.9.9`).toBe(b === 18 || b === 19);
    }
  });
});

describe("isPrivateIP — the edges of the IPv6 ranges", () => {
  it.each([
    ["fc00::/7 unique local, first", "fc00::"],
    ["fc00::/7 unique local, last", "fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["fe80::/10 link-local, first", "fe80::"],
    ["fe80::/10 link-local, last", "febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["fec0::/10 site-local, first", "fec0::"],
    ["fec0::/10 site-local, last", "feff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["ff00::/8 multicast, first", "ff00::"],
    ["ff00::/8 multicast, last", "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["2001::/32 Teredo, first", "2001::"],
    ["2001::/32 Teredo, last", "2001:0:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["2001:db8::/32 documentation, first", "2001:db8::"],
    ["2001:db8::/32 documentation, last", "2001:db8:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["64:ff9b::/96 NAT64", "64:ff9b::808:808"],
    ["64:ff9b:1::/48 local NAT64", "64:ff9b:1::1"],
    ["100::/64 discard, first", "100::"],
    ["100::/64 discard, last", "100::ffff:ffff:ffff:ffff"],
    ["IPv4-mapped 172.31.255.255", "::ffff:172.31.255.255"],
    ["IPv4-mapped 172.31.255.255, written in hex", "::ffff:ac1f:ffff"],
    ["6to4 embedding 172.31.255.255", "2002:ac1f:ffff::1"],
    ["IPv4-translated", "::ffff:0:8.8.8.8"],
    ["IPv4-compatible", "::8.8.8.8"],
  ])("%s (%s) is refused", (_name, ip) => {
    expect(isPrivateIP(ip)).toBe(true);
    expect(isPrivateIP(`[${ip}]`)).toBe(true);
  });

  it.each([
    ["one below fc00::/7", "fbff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["between unique-local and link-local", "fe00::1"],
    ["one above 2001::/32", "2001:1::"],
    ["one below 2001:db8::/32", "2001:db7:ffff:ffff:ffff:ffff:ffff:ffff"],
    ["one above 2001:db8::/32", "2001:db9::"],
    ["one above 100::/64", "100:0:0:1::"],
    ["IPv4-mapped 172.32.0.0", "::ffff:172.32.0.0"],
    ["IPv4-mapped 172.15.255.255", "::ffff:172.15.255.255"],
    ["6to4 embedding 172.32.0.0", "2002:ac20:0::1"],
    ["a public address", "2606:4700:4700::1111"],
  ])("%s (%s) is public", (_name, ip) => {
    expect(isPrivateIP(ip)).toBe(false);
  });
});

describe("resolvePublicIp — the RESOLVED address is judged, not the name", () => {
  const refused = async (host: string) => {
    try {
      await resolvePublicIp(host);
    } catch (err) {
      return err as SafeFetchError;
    }
    return null;
  };

  it.each([
    ["172.31.0.1"],
    ["172.31.255.255"],
    ["172.16.0.0"],
    ["100.127.255.255"],
    ["198.19.255.255"],
    ["169.254.169.254"],
    ["::ffff:172.31.0.1"],
  ])("a public-looking name that resolves to %s is refused as private", async (address) => {
    dnsAnswers.set("internal.example", [{ address, family: address.includes(":") ? 6 : 4 }]);
    const err = await refused("internal.example");
    expect(err).toBeInstanceOf(SafeFetchError);
    expect(err!.code).toBe("private_ip");
    // Reached by a lookup: the reply must not disclose what the name
    // resolves to (sendSafeFetchError keys on this).
    expect(err!.viaLookup).toBe(true);
  });

  it.each([["172.32.0.1"], ["172.15.255.255"], ["100.128.0.1"], ["198.20.0.1"]])(
    "a name that resolves to %s, just outside a private range, is allowed",
    async (address) => {
      dnsAnswers.set("public.example", [{ address, family: 4 }]);
      await expect(resolvePublicIp("public.example")).resolves.toBe(address);
    },
  );

  it("ONE private record among public ones refuses the name", async () => {
    dnsAnswers.set("mixed.example", [
      { address: "93.184.216.34", family: 4 },
      { address: "172.31.9.9", family: 4 },
    ]);
    expect((await refused("mixed.example"))?.code).toBe("private_ip");
  });

  it("an address written in the URL is judged the same way, and is not marked as a lookup", async () => {
    const err = await refused("172.31.255.255");
    expect(err?.code).toBe("private_ip");
    expect(err?.viaLookup).toBe(false);
    await expect(resolvePublicIp("172.32.0.0")).resolves.toBe("172.32.0.0");
  });

  it("safeFetch itself refuses a name resolving to 172.31.x.x before any connection is made", async () => {
    dnsAnswers.set("vpc.example", [{ address: "172.31.4.4", family: 4 }]);
    const before = hits.length;
    await expect(
      safeFetch("http://vpc.example/doc.pdf", { validateUrl: () => {}, maxBytes: 1024 }),
    ).rejects.toMatchObject({ code: "private_ip" });
    expect(hits.length).toBe(before);
  });
});

// ---------------------------------------------------------------------------
// Redirect limit
// ---------------------------------------------------------------------------

let server: import("node:http").Server;
const hits: string[] = [];

beforeAll(async () => {
  const actual = await vi.importActual<typeof import("node:http")>("node:http");
  server = actual.createServer((req, res) => {
    hits.push(req.url ?? "");
    // /chain/<n> redirects n more times, then answers 200.
    const m = /^\/chain\/(\d+)$/.exec(req.url ?? "");
    if (m) {
      const left = Number(m[1]);
      if (left > 0) {
        res.writeHead(302, { location: `/chain/${left - 1}` });
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": "application/pdf" });
      res.end("%PDF-1.4 end of chain");
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  target.port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise((r) => server.close(r));
});

describe("safeFetch — at most three redirects are followed", () => {
  const fetchChain = (n: number) =>
    safeFetch(`http://files.example/chain/${n}`, {
      validateUrl: () => {},
      maxBytes: 1024 * 1024,
      timeoutMs: 5_000,
    });

  it.each([0, 1, 2, 3])("a chain of %i redirect(s) is followed to the document", async (n) => {
    const r = await fetchChain(n);
    expect(r.status).toBe(200);
    expect(r.buffer.toString()).toBe("%PDF-1.4 end of chain");
    expect(r.finalUrl).toBe("http://files.example/chain/0");
  });

  it("a chain of four redirects — one hop too long — is refused", async () => {
    hits.length = 0;
    let caught: unknown;
    try {
      await fetchChain(4);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(SafeFetchError);
    expect((caught as SafeFetchError).code).toBe("too_many_redirects");
    // Four requests were made (the first and three redirects followed); the
    // fifth URL was never asked for.
    expect(hits).toEqual(["/chain/4", "/chain/3", "/chain/2", "/chain/1"]);
  });

  it("every hop is validated: a redirect to a refused URL stops there", async () => {
    hits.length = 0;
    await expect(
      safeFetch("http://files.example/chain/2", {
        validateUrl: (u) => {
          if (u.pathname === "/chain/1") throw new SafeFetchError("malformed_url", "not allowed");
        },
        maxBytes: 1024,
        timeoutMs: 5_000,
      }),
    ).rejects.toMatchObject({ code: "malformed_url" });
    expect(hits).toEqual(["/chain/2"]);
  });
});
