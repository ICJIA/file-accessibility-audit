import { execFileSync } from "node:child_process";
import {
  ANALYTICS,
  BRANDING,
  DEPLOY,
  REMEDIATION,
  WCAG,
  ANNOUNCEMENTS,
  BATCH,
  DOCX,
  PPTX,
  XLSX,
} from "../../audit.config";
import { version } from "./package.json";

const isProd = process.env.NODE_ENV === "production";
const siteUrl = isProd ? DEPLOY.PRODUCTION_URL : `http://localhost:${DEPLOY.WEB_PORT}`;
const appName = BRANDING.APP_SHORT_NAME;
const orgName = BRANDING.ORG_NAME;
const orgUrl = BRANDING.ORG_URL;
// Kept under 160 characters — search results and share previews truncate
// beyond that (MetaPeek flagged the previous 217-char version, 2026-08-28).
const appDesc =
  "Free accessibility checker for PDF, Word, PowerPoint, and Excel: an instant WCAG 2.1 AA score with fix-it guidance for ADA Title II and Illinois IITAA.";
const datePublished = "2025-03-06";

// Derived from the last commit's date at build time, so this can't silently
// go stale on a release that forgets to bump it by hand (as the previous
// hardcoded literal repeatedly did). Falls back to the last-known-good
// literal if git isn't available — e.g. built from a source tarball with no
// .git directory, or git isn't on PATH.
let dateModified = "2026-07-03";
try {
  const gitDate = execFileSync("git", ["log", "-1", "--format=%cI"]).toString().trim();
  if (gitDate) dateModified = gitDate;
} catch {
  // Keep the fallback literal above.
}

export default defineNuxtConfig({
  modules: ["@nuxt/ui"],

  // @nuxt/icon (bundled by @nuxt/ui) defaults its data endpoint to
  // /api/_nuxt_icon — which this app's `/api/**` proxy forwards to the
  // Express backend, so icon requests 404 (e.g. the Nuxt UI `:loading`
  // spinner, lucide:loader-circle). Move the endpoint off /api, bundle the
  // icons we use into the client so they need no runtime fetch, and disable
  // the external Iconify API fallback (the CSP's `connect-src 'self'` blocks
  // it anyway, and we ship the @iconify-json/lucide collection locally).
  icon: {
    localApiEndpoint: "/_nuxt_icon",
    fallbackToApi: false,
    clientBundle: {
      scan: true,
      // Nuxt UI sets these internally, so `scan` doesn't see them in templates.
      icons: ["lucide:loader-circle"],
      sizeLimitKb: 512,
    },
  },

  colorMode: {
    preference: BRANDING.DEFAULT_COLOR_MODE,
    fallback: BRANDING.DEFAULT_COLOR_MODE,
  },

  // Workspace source package (plain TS, no build step) — transpile it into
  // both the client and the Nitro server bundle.
  build: { transpile: ["@file-audit/shared"] },

  css: ["~/assets/css/main.css"],

  // Archivo, self-hosted: @nuxt/fonts downloads the files at build time and
  // serves them from /_fonts on this origin — no request to a font CDN from
  // the visitor's browser.
  fonts: {
    families: [{ name: "Archivo", provider: "google", weights: [400, 500, 600, 700, 800] }],
  },

  // JSON-LD structured data injected via app.vue useHead()
  appConfig: {
    // Nuxt UI's primary colour: the brand cobalt scale defined in main.css.
    ui: { colors: { primary: "cobalt" } },
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: appName,
      url: siteUrl,
      description: appDesc,
      applicationCategory: "UtilityApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires a modern web browser",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      author: {
        "@type": "Organization",
        name: orgName,
        url: orgUrl,
      },
      featureList: [
        "PDF, Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) accessibility scoring across WCAG 2.1 Level AA categories",
        "Instant A-F grading with severity levels",
        "Detailed findings with remediation guidance",
        "WCAG 2.1 AA, ADA Title II, and Illinois IITAA compliance checking",
        "Export reports as text, HTML, Markdown, or JSON",
        "Shareable report links",
        "Machine-readable JSON with WCAG mappings for LLM consumption",
      ],
      screenshot: `${siteUrl}/og-image.png`,
      datePublished,
      dateModified,
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: "en" },
      title: appName,
      titleTemplate: "%s",
      meta: [
        { name: "description", content: appDesc },
        // Open Graph
        { property: "og:title", content: appName },
        { property: "og:description", content: appDesc },
        { property: "og:image", content: `${siteUrl}/og-image.png` },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: appDesc },
        { property: "og:url", content: siteUrl },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: appName },
        { property: "og:locale", content: "en_US" },
        { property: "article:published_time", content: datePublished },
        { property: "article:modified_time", content: dateModified },
        // Twitter
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: appName },
        { name: "twitter:description", content: appDesc },
        { name: "twitter:image", content: `${siteUrl}/og-image.png` },
        { name: "twitter:image:alt", content: appDesc },
        // Misc
        { name: "theme-color", content: "#0a0a0a" },
        { name: "author", content: orgName },
        {
          name: "keywords",
          content: "document accessibility, WCAG 2.1, ADA Title II, IITAA, accessibility audit",
        },
      ],
      link: [
        { rel: "icon", type: "image/png", href: "/favicon.png" },
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
        { rel: "canonical", href: siteUrl },
        { rel: "manifest", href: "/site.webmanifest" },
        // Resource hint for the one third-party origin the page contacts
        // (MetaPeek, 2026-08-28): preconnect shaves the TLS round-trip off
        // the analytics beacon. Spread-gated on the same constant as the
        // script tag below — no analytics, no hint; everything else the site
        // loads is same-origin.
        ...(ANALYTICS.PLAUSIBLE_HOST
          ? [
              {
                rel: "preconnect" as const,
                href: ANALYTICS.PLAUSIBLE_HOST,
                crossorigin: "anonymous" as const,
              },
            ]
          : []),
      ],
      // With JavaScript off the page still reads, but the drop zone, the
      // forms and the report's buttons do nothing, and nothing said why. One
      // plain line at the top of every page, shown only when scripts are off.
      // Its colours are fixed (white on near-black, 18.9:1) because the theme
      // is applied by script. Placed through the head config: a <noscript>
      // written in a Vue template does not survive hydration cleanly.
      noscript: [
        {
          innerHTML:
            '<p role="note" style="margin:0;padding:12px 16px;background:#111;color:#fff;border-bottom:3px solid #fbbf24;font:16px/1.5 system-ui,sans-serif;text-align:center">This tool needs JavaScript to check a file. Turn JavaScript on in your browser, then reload this page.</p>',
          tagPosition: "bodyOpen",
        },
      ],
      // Self-hosted, cookie-free Plausible analytics (see ANALYTICS in
      // audit.config.ts). Included in dev too: the script ignores localhost
      // by itself, and dev runs no CSP. The production CSP allows this origin
      // in script-src + connect-src (server/utils/csp.ts) — both read the
      // same constant, so the snippet and the policy cannot drift apart.
      // script.MANUAL.js: pageviews are sent by plugins/plausible.client.ts
      // with normalized, path-only URLs — /remediate/<jobId> and
      // /report/<id> report as their base routes, and query strings (the
      // remediation download token) never leave the page.
      script: ANALYTICS.PLAUSIBLE_HOST
        ? [
            {
              src: `${ANALYTICS.PLAUSIBLE_HOST}/js/script.manual.js`,
              defer: true,
              "data-domain": ANALYTICS.PLAUSIBLE_DOMAIN,
            },
          ]
        : [],
    },
  },

  runtimeConfig: {
    // Server-only (never shipped to the client): loopback URL the /healthz
    // route uses to probe the Express API directly. Deliberately NOT the
    // Nitro /api/** proxy routeRule below — that rule is a dev affordance
    // (nginx shadows it in production), so /healthz must not depend on it.
    // Overridable at deploy time via NUXT_API_INTERNAL_URL.
    apiInternalUrl: `http://127.0.0.1:${DEPLOY.API_PORT}`,
    public: {
      appName,
      siteUrl,
      orgName,
      orgUrl,
      faqsUrl: BRANDING.FAQS_URL,
      githubUrl: BRANDING.GITHUB_URL,
      appVersion: version,
      remediationEnabled: REMEDIATION.ENABLED,
      docxEnabled: DOCX.ENABLED,
      pptxEnabled: PPTX.ENABLED,
      xlsxEnabled: XLSX.ENABLED,
      iitaaUrl: BRANDING.IITAA_URL,
      verapdfUrl: BRANDING.VERAPDF_URL,
      wcagVersion: WCAG.VERSION,
      wcagLevel: WCAG.LEVEL,
      wcagUnderstandingBase: WCAG.UNDERSTANDING_BASE[WCAG.VERSION],
      wcagQuickref: WCAG.QUICKREF[WCAG.VERSION],
      // Shallow-copy out of the `as const` readonly tuple in audit.config.ts:
      // Nuxt's runtimeConfig typing (RuntimeValue, for env-var overrides)
      // needs a plain mutable array, and AnnouncementBanner.vue already
      // re-asserts its own consumption-side type regardless.
      announcements: ANNOUNCEMENTS.map((a) => ({ ...a })),
      // The most files one batch may hold — the drop zone's limit and the
      // number its copy quotes. One constant: audit.config.ts BATCH.MAX_FILES.
      batchMaxFiles: BATCH.MAX_FILES,
    },
  },

  // Proxy API requests to the local API server; in production nginx handles this
  routeRules: {
    "/api/**": {
      proxy: { to: `http://localhost:${DEPLOY.API_PORT}/api/**` },
    },
    "/publist": {
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    },
    // These three addresses are keys: the repair page's carries the job's
    // token (?t=) and a report is reachable only by its unlisted link. The
    // browser is told to send no referrer at all from them, so a link
    // followed from the page (or opened in a new tab) never passes the
    // address on (review 2026-12). Set here, not only for production, so
    // it can be checked on a development server.
    "/remediate/**": { headers: { "Referrer-Policy": "no-referrer" } },
    "/report/**": { headers: { "Referrer-Policy": "no-referrer" } },
    "/page-report/**": { headers: { "Referrer-Policy": "no-referrer" } },
  },

  // Security headers on every frontend response. Production-only so the dev
  // server's HMR (inline eval + websockets) isn't broken; in production
  // nginx routes /api directly to the Express API (which sets its own
  // Helmet headers), so these apply to the Nuxt-served HTML/asset routes.
  //
  // The Content-Security-Policy is NOT here — it needs a per-request nonce, so
  // it's built in the Nitro plugin server/plugins/csp.ts (script-src carries a
  // nonce, no 'unsafe-inline'). style-src keeps 'unsafe-inline' there (Vue
  // :style attributes can't be nonced). The remaining nonce-free headers stay
  // below.
  $production: {
    routeRules: {
      "/**": {
        headers: {
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Permissions-Policy": "geolocation=(), microphone=(), camera=(), payment=(), usb=()",
        },
      },
      // The repair page's address carries the job's one-time key (?t=), and a
      // report page is reachable only by its unlisted link: neither may be
      // kept by a browser cache or any cache placed in front of the site
      // (red/blue review 2026-11-30).
      // Referrer-Policy is repeated here so the site-wide value on "/**"
      // above can never be the one that reaches these three.
      "/remediate/**": {
        headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      },
      "/report/**": {
        headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      },
      "/page-report/**": {
        headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      },
    },
  },

  nitro: {
    esbuild: {
      options: {
        target: "es2022",
      },
    },
  },

  devtools: { enabled: false },
  compatibilityDate: "2025-03-06",
});
