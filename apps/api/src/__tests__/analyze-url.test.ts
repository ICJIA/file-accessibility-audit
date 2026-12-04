import { describe, it, expect } from "vitest";
import { isAllowedUrl } from "../services/urlPolicy.js";

// ---------------------------------------------------------------------------
// Unit tests for the URL policy the URL routes share
// ---------------------------------------------------------------------------
// URL-policy assertions run against the REAL implementation in
// services/urlPolicy.ts. (They used to be re-implemented inline here because
// importing the route dragged in the router/auth/db chain; the urlPolicy
// extraction fixed that, so a drifting copy can no longer pass while the
// production allowlist regresses.) The route itself is exercised over HTTP in
// urlRoutesReal.test.ts.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Tests: URL validation (isAllowedUrl)
// ---------------------------------------------------------------------------

describe("isAllowedUrl: scheme validation", () => {
  it("rejects ftp:// scheme", () => {
    const r = isAllowedUrl("ftp://icjia.illinois.gov/a.pdf");
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/http/);
  });

  it("rejects file:// scheme", () => {
    const r = isAllowedUrl("file:///etc/passwd");
    expect(r.ok).toBe(false);
  });

  it("accepts https://", () => {
    const r = isAllowedUrl("https://icjia.illinois.gov/a.pdf");
    expect(r.ok).toBe(true);
  });

  it("accepts http://", () => {
    const r = isAllowedUrl("http://icjia.illinois.gov/a.pdf");
    expect(r.ok).toBe(true);
  });
});

describe("isAllowedUrl: malformed URL", () => {
  it("rejects empty string", () => {
    const r = isAllowedUrl("");
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/malformed/);
  });

  it("rejects plain text that is not a URL", () => {
    const r = isAllowedUrl("not-a-url");
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/malformed/);
  });
});

describe("isAllowedUrl: SSRF prevention — private/local addresses", () => {
  const cases = [
    "http://localhost/a.pdf",
    "http://127.0.0.1/a.pdf",
    "http://0.0.0.0/a.pdf",
    "http://[::1]/a.pdf",
    "http://machine.local/a.pdf",
    "http://service.internal/a.pdf",
    "http://10.0.0.1/a.pdf",
    "http://192.168.1.1/a.pdf",
    "http://172.16.0.1/a.pdf",
    "http://172.31.255.255/a.pdf",
    "http://169.254.169.254/a.pdf", // AWS metadata
  ];

  for (const url of cases) {
    it(`rejects ${url}`, () => {
      const r = isAllowedUrl(url);
      expect(r.ok).toBe(false);
      expect(r.reason).toMatch(/private|local/);
    });
  }
});

describe("isAllowedUrl: allowlist enforcement", () => {
  it("rejects a public but non-ICJIA host", () => {
    const r = isAllowedUrl("https://example.com/a.pdf");
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/allowlist/);
  });

  it("accepts icjia.illinois.gov (exact match)", () => {
    expect(isAllowedUrl("https://icjia.illinois.gov/a.pdf").ok).toBe(true);
  });

  it("accepts subdomain of icjia-api.cloud", () => {
    expect(isAllowedUrl("https://dvfr.icjia-api.cloud/a.pdf").ok).toBe(true);
  });

  it("accepts a deep subdomain of icjia-api.cloud", () => {
    expect(isAllowedUrl("https://docs.dvfr.icjia-api.cloud/a.pdf").ok).toBe(true);
  });

  it("rejects a hostname that only contains an allowed host as a substring (no subdomain)", () => {
    // 'icjia-api.cloud.evil.com' must not match 'icjia-api.cloud'
    const r = isAllowedUrl("https://icjia-api.cloud.evil.com/a.pdf");
    expect(r.ok).toBe(false);
  });

  it("accepts a host added via the env-var extension", () => {
    const OLD = process.env.ANALYZE_URL_ALLOWED_HOSTS;
    process.env.ANALYZE_URL_ALLOWED_HOSTS = "partner.org";
    try {
      expect(isAllowedUrl("https://partner.org/a.pdf").ok).toBe(true);
    } finally {
      if (OLD === undefined) delete process.env.ANALYZE_URL_ALLOWED_HOSTS;
      else process.env.ANALYZE_URL_ALLOWED_HOSTS = OLD;
    }
  });

  it("accepts any *.illinois.gov subdomain (covers state agencies)", () => {
    expect(isAllowedUrl("https://idph.illinois.gov/file.pdf").ok).toBe(true);
    expect(isAllowedUrl("https://www.illinois.gov/file.pdf").ok).toBe(true);
    expect(isAllowedUrl("https://illinois.gov/file.pdf").ok).toBe(true);
  });

  it("accepts any *.icjia.cloud and *.icjia.app subdomain", () => {
    expect(isAllowedUrl("https://admin.icjia.cloud/file.pdf").ok).toBe(true);
    expect(isAllowedUrl("https://audit.icjia.app/file.pdf").ok).toBe(true);
  });

  it("accepts ilheals.com and its subdomains", () => {
    expect(isAllowedUrl("https://ilheals.com/file.pdf").ok).toBe(true);
    expect(isAllowedUrl("https://www.ilheals.com/file.pdf").ok).toBe(true);
  });

  it("rejects look-alike domains that only contain illinois.gov as a substring", () => {
    // 'illinois.gov.evil.com' must NOT match 'illinois.gov'
    expect(isAllowedUrl("https://illinois.gov.evil.com/file.pdf").ok).toBe(false);
    // 'fakeillinois.gov' must NOT match 'illinois.gov' (no subdomain dot)
    expect(isAllowedUrl("https://fakeillinois.gov/file.pdf").ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// What used to follow (removed 2026-12-04)
// ---------------------------------------------------------------------------
// Eleven tests that "simulated" the route: a boolean computed from a local
// `undefined`, a slice of a local buffer, res.status(502) followed by
// expect(502), a file-name expression retyped in the test. Several described
// behaviour the route no longer has (a 100 MB cap, "not a valid PDF"). The
// real route is exercised over HTTP in urlRoutesReal.test.ts: a missing url,
// a remote 404, an oversized document, a non-document, and the file name
// taken from the final address.
// ---------------------------------------------------------------------------
