import "./test-helpers";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref, h, defineComponent, Suspense } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { useReportView } from "../composables/useReportView";
import ReportIdPage from "../pages/report/[id].vue";
import ReportVisualView from "../components/ReportVisualView.vue";
import ReportGradeHero from "../components/ReportGradeHero.vue";

/**
 * pages/report/[id].vue — Visual view prop wiring, real mount (closes the
 * gap noted in reportSectionOrder.test.ts: that file pins the exact
 * `:result="data.report"` / `:verapdf-url="..."` strings in the page's
 * *source*, which catches a literal edit but proves nothing about what
 * actually reaches the rendered DOM. This file mounts the real page,
 * mocks useFetch to resolve a realistic stored-report payload, and asserts
 * the payload's own score/grade actually appear. If `:result="data.report"`
 * ever regressed to `:result="data"` (the fetch envelope —
 * `{report, createdAt, expiresAt}` — whose `.overallScore`/`.grade` are
 * undefined; only `.report.overallScore`/`.report.grade` exist), the hero
 * would render a blank score and this test fails instead of silently
 * passing like the rest of the suite.
 *
 * Why the <Suspense> wrapper: `[id].vue`'s <script setup> has a top-level
 * `await useFetch(...)`, which the SFC compiler turns into an async
 * setup(). Verified empirically while building this test: Vue's runtime
 * only ever resolves an async-setup component that has a <Suspense>
 * ancestor — with no parentSuspense, `instance.asyncDep` is set but
 * nothing ever calls back into setupRenderEffect, so the component stays a
 * permanent `<!---->` comment placeholder (this is also why Vue logs "A
 * component with async setup() must be nested in a <Suspense>" in dev).
 * Nuxt's real app always wraps page components in a <Suspense> (via
 * <NuxtPage>); this recreates that minimally with h() rather than a
 * `template:` string, since this project's vitest config resolves "vue" to
 * the runtime-only build with no runtime template compiler (same reason
 * usePaginatedReports.test.ts's host component uses h()).
 *
 * useFetch/useRoute/useColorMode/useReportView are the bare-global
 * (Nuxt auto-import) composables `[id].vue` calls without an explicit
 * import. test-helpers.ts doesn't stub the first three — most tests never
 * mount a page that needs them — so they're stubbed locally here, the same
 * way indexA11y.test.ts locally attaches index.vue's bare-global
 * composables to globalThis. useReportView is the real composable (just
 * imported, not reinvented), so viewMode genuinely defaults to "visual",
 * matching production.
 */

const REPORT: Record<string, unknown> = {
  filename: "acme-benefits-guide.pdf",
  pageCount: 9,
  overallScore: 83,
  grade: "B",
  isScanned: false,
  executiveSummary: "Mostly accessible; a few moderate issues remain.",
  fileType: "pdf",
  warnings: [],
  categories: [
    {
      id: "text_extractability",
      label: "Text Extractability",
      score: 70,
      grade: "C",
      severity: "Moderate",
      findings: ["Some text is not extractable"],
    },
  ],
  conformance: {
    status: "fail",
    headline: "Some failures found",
    failures: [],
    notAssessed: [],
  },
};

// Mirrors the res.json() shape built by GET /api/reports/:id (see
// apps/api/src/routes/reports.ts, and the identical SharedReportResponse
// interface declared in [id].vue itself).
const PAYLOAD = {
  report: REPORT,
  createdAt: "2026-01-01T00:00:00.000Z",
  expiresAt: "2027-01-01T00:00:00.000Z",
};

const useFetchMock = vi.fn(async (_url: string) => ({
  data: ref(PAYLOAD),
  pending: ref(false),
  error: ref(null),
}));

function mountSharedReportPage() {
  const Host = defineComponent({
    name: "SuspenseHost",
    setup() {
      return () => h(Suspense, null, { default: () => h(ReportIdPage) });
    },
  });
  return mount(Host);
}

// useHead is called with a getter; resolve it so tests read the head the
// page would actually set.
type Head = {
  title: string;
  meta: Array<Record<string, string>>;
  link: Array<Record<string, string>>;
};
let lastHead: (() => Head) | null = null;

beforeEach(() => {
  useFetchMock.mockClear();
  lastHead = null;
  (globalThis as any).useHead = (input: () => Head) => {
    lastHead = input;
  };
  (globalThis as any).useFetch = useFetchMock;
  (globalThis as any).useRoute = () => ({ params: { id: "shared-id-123" } });
  (globalThis as any).useColorMode = () => ({ value: "dark", preference: "dark" });
  (globalThis as any).useReportView = useReportView;
});

describe("pages/report/[id].vue — fetch wiring", () => {
  it("fetches the report for this route's id", async () => {
    mountSharedReportPage();
    await flushPromises();
    await flushPromises();

    expect(useFetchMock).toHaveBeenCalledWith("/api/reports/shared-id-123");
  });
});

describe("pages/report/[id].vue — Visual view prop wiring (real mount)", () => {
  it("passes the fetched report itself — not the {report, createdAt, expiresAt} envelope — to ReportVisualView", async () => {
    const wrapper = mountSharedReportPage();
    await flushPromises();
    await flushPromises();

    const visual = wrapper.findComponent(ReportVisualView);
    expect(visual.exists()).toBe(true);
    expect(visual.props("result")).toEqual(REPORT);
  });

  it("passes the configured verapdf URL through to the visual view", async () => {
    const wrapper = mountSharedReportPage();
    await flushPromises();
    await flushPromises();

    const visual = wrapper.findComponent(ReportVisualView);
    // From test-helpers.ts' useRuntimeConfig stub (public.verapdfUrl).
    expect(visual.props("verapdfUrl")).toBe("https://verapdf.org/");
  });

  it("renders this report's own score and grade in the hero — the observable symptom of a wrong :result binding", async () => {
    const wrapper = mountSharedReportPage();
    await flushPromises();
    await flushPromises();

    const hero = wrapper.findComponent(ReportGradeHero);
    expect(hero.exists()).toBe(true);
    expect(hero.props("grade")).toBe("B");
    expect(hero.props("overallScore")).toBe(83);

    // Belt-and-suspenders: the same facts, read back out of the rendered
    // DOM rather than off the component instance's resolved props.
    expect(wrapper.text()).toContain("83");
    expect(wrapper.text()).toContain("acme-benefits-guide.pdf");
  });
});

// ---------------------------------------------------------------------------
// Head, heading and export hygiene. The page used to set no head at all — it
// inherited the home page's title and canonical URL, with no robots directive
// on what is an unlisted link — and its error state had an <h2> and no <h1>.
// ---------------------------------------------------------------------------
describe("pages/report/[id].vue — head for an unlisted report", () => {
  it("titles the page with the report's filename", async () => {
    mountSharedReportPage();
    await flushPromises();
    await flushPromises();
    expect(lastHead!().title).toBe(
      "Accessibility report: acme-benefits-guide.pdf — Accessibility Audit",
    );
  });

  it("is noindex, nofollow, with its own canonical — not the home page's", async () => {
    mountSharedReportPage();
    await flushPromises();
    await flushPromises();
    const head = lastHead!();
    expect(head.meta).toContainEqual({ name: "robots", content: "noindex, nofollow" });
    expect(head.link).toEqual([
      { rel: "canonical", href: "https://audit.example.test/report/shared-id-123" },
    ]);
    expect(head.meta).toContainEqual({
      property: "og:url",
      content: "https://audit.example.test/report/shared-id-123",
    });
  });

  it("passes a hostile filename through as plain text for useHead to escape", async () => {
    const hostile = "</title><script>alert(1)</script>.pdf";
    useFetchMock.mockImplementationOnce(async () => ({
      data: ref({ ...PAYLOAD, report: { ...REPORT, filename: hostile } }) as any,
      pending: ref(false),
      error: ref(null),
    }));
    mountSharedReportPage();
    await flushPromises();
    await flushPromises();
    // A string handed to useHead's `title`, never markup of our own making.
    expect(lastHead!().title).toBe(`Accessibility report: ${hostile} — Accessibility Audit`);
    const src = readFileSync(resolve(__dirname, "../pages/report/[id].vue"), "utf-8");
    expect(src).not.toMatch(/v-html|innerHTML/);
  });

  it("the error state has an <h1>, a truthful title, and is still noindex", async () => {
    useFetchMock.mockImplementationOnce(async () => ({
      data: ref(null) as any,
      pending: ref(false),
      error: ref({ statusCode: 410 }) as any,
    }));
    const wrapper = mountSharedReportPage();
    await flushPromises();
    await flushPromises();
    expect(wrapper.find("h1").text()).toBe("Report Not Available");
    expect(wrapper.find("h2").exists()).toBe(false);
    expect(wrapper.text()).toContain("expired");
    expect(lastHead!().title).toBe("Report not available — Accessibility Audit");
    expect(lastHead!().meta).toContainEqual({ name: "robots", content: "noindex, nofollow" });
  });

  it("a mistyped link (the API answers 400) says the link may be incorrect", async () => {
    useFetchMock.mockImplementationOnce(async () => ({
      data: ref(null) as any,
      pending: ref(false),
      error: ref({ statusCode: 400 }) as any,
    }));
    const wrapper = mountSharedReportPage();
    await flushPromises();
    await flushPromises();
    expect(wrapper.find("h1").text()).toBe("Report Not Available");
    expect(wrapper.text()).toContain("link may be incorrect");
    expect(wrapper.text()).not.toContain("try again later");
  });

  // Rows saved before the v1.168 seal can hold any JSON. `findings: [123]`
  // used to throw "f.startsWith is not a function" in the middle of the
  // render: a 500 page showing the raw exception.
  it("a malformed stored report shows 'not available' instead of throwing", async () => {
    const malformed = [
      { ...REPORT, categories: [{ ...(REPORT.categories as any[])[0], findings: [123] }] },
      { ...REPORT, categories: "none" },
      { ...REPORT, filename: 7 },
      { ...REPORT, warnings: [{}] },
      "just text",
      null,
    ];
    for (const report of malformed) {
      useFetchMock.mockImplementationOnce(async () => ({
        data: ref({ ...PAYLOAD, report }) as any,
        pending: ref(false),
        error: ref(null),
      }));
      const wrapper = mountSharedReportPage();
      await flushPromises();
      await flushPromises();
      expect(wrapper.find("h1").text()).toBe("Report Not Available");
      expect(wrapper.text()).toContain("cannot be shown");
      expect(wrapper.find("[data-report-content]").exists()).toBe(false);
      expect(lastHead!().title).toBe("Report not available — Accessibility Audit");
    }
  });

  // A web-page audit lives in the same table. Opened under /report/ it
  // rendered "undefined pages ·" around an empty report.
  it("a web-page audit opened here is sent to /page-report/<id>, and draws no report", async () => {
    const navigateTo = vi.fn();
    (globalThis as any).navigateTo = navigateTo;
    useFetchMock.mockImplementationOnce(async () => ({
      data: ref({
        ...PAYLOAD,
        report: { url: "https://example.test/", pageTitle: "A page", score: 90, grade: "A" },
      }) as any,
      pending: ref(false),
      error: ref(null),
    }));
    const wrapper = mountSharedReportPage();
    await flushPromises();
    await flushPromises();
    expect(navigateTo).toHaveBeenCalledWith("/page-report/shared-id-123", {
      redirectCode: 302,
      replace: true,
    });
    expect(wrapper.text()).not.toContain("undefined");
    expect(wrapper.find("[data-report-content]").exists()).toBe(false);
    (globalThis as any).navigateTo = () => {};
  });

  it("answers 404 on the server for a stored report it cannot show", () => {
    const src = readFileSync(resolve(__dirname, "../pages/report/[id].vue"), "utf-8");
    expect(src).toMatch(
      /if \(!httpStatus && unreadable\.value\) \{[\s\S]{0,80}setResponseStatus\(e, 404\)/,
    );
  });

  // The icon and label used to read colorMode directly: on a server-rendered
  // report a reader on the light theme got the dark theme's icon and label.
  it("the theme button follows the hydration-safe scheme, not colorMode directly", () => {
    for (const page of ["report/[id].vue", "page-report/[id].vue"]) {
      const src = readFileSync(resolve(__dirname, "../pages", page), "utf-8");
      const template = src.slice(0, src.indexOf("<script setup"));
      expect(template).not.toMatch(/colorMode\.value/);
      expect(template).toMatch(/shownScheme === 'dark' \? 'Switch to light mode'/);
      expect(src).toMatch(/scheme: shownScheme \}\s*=\s*useTokenColors\(\)/);
    }
  });

  it("reads the API's zone-less timestamps as UTC before anything uses them", () => {
    const src = readFileSync(resolve(__dirname, "../pages/report/[id].vue"), "utf-8");
    expect(src).toMatch(/createdAt: storedTimeToIso\(fetched\.value\.createdAt\)/);
    expect(src).toMatch(/expiresAt: storedTimeToIso\(fetched\.value\.expiresAt\)/);
  });

  it("sets the real HTTP status on the server, and only there", () => {
    const src = readFileSync(resolve(__dirname, "../pages/report/[id].vue"), "utf-8");
    expect(src).toMatch(
      /if \(import\.meta\.server\) \{\s*const httpStatus = sharedReportErrorStatus\(error\.value\);/,
    );
    expect(src).toMatch(/setResponseStatus\(event, httpStatus\)/);
  });

  it("keeps the theme button out of the HTML export", async () => {
    const wrapper = mountSharedReportPage();
    await flushPromises();
    await flushPromises();
    const content = wrapper.find("[data-report-content]");
    const toggle = content.find('button[aria-label^="Switch to"]');
    expect(toggle.exists()).toBe(true);
    expect(toggle.attributes("type")).toBe("button");
    expect(toggle.element.closest("[data-export-exclude]")).not.toBeNull();
    for (const svg of toggle.findAll("svg")) expect(svg.attributes("aria-hidden")).toBe("true");
  });
});
