import "./test-helpers";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useReportExport, withoutFontFaces } from "../composables/useReportExport";
import type { ReportResult } from "../composables/useReportExport";

// ---------------------------------------------------------------------------
// Final-review Fix 1 (2026-08-06): snapshotReport() used to click every
// collapsed `[aria-expanded="false"]` toggle to "expand all" before cloning
// the live report DOM. The action plan's accordion is exclusive-open
// (opening one step closes whichever step was open), so clicking through the
// full list left every `.plan-step-body` `display: none` except the last one
// clicked — and the downloaded HTML file ships no JS, so those steps could
// never be revealed by the reader. This test drives the REAL snapshotReport()
// path (via the public exportHtml()) against a DOM fixture shaped like
// ActionPlan.vue's exclusive accordion (step A open, step B closed) plus a
// closed, non-exclusive TechnicalReport toggle, and asserts the fix's three
// parts together: plan-step buttons are never clicked (so the live accordion
// is never scrambled), the forced-visible CSS rule ships in the exported
// document, and the exported markup's aria-expanded is normalized to match
// what that CSS forces visible.
// ---------------------------------------------------------------------------

function minimalResult(): ReportResult {
  return {
    filename: "report.pdf",
    pageCount: 1,
    overallScore: 62,
    grade: "D",
    isScanned: false,
    executiveSummary: "sum",
    categories: [],
  };
}

describe("useReportExport — snapshotReport neutralizes the exclusive plan-step accordion (Fix 1)", () => {
  let capturedBlob: Blob | null;

  beforeEach(() => {
    capturedBlob = null;
    (URL as any).createObjectURL = vi.fn((b: Blob) => {
      capturedBlob = b;
      return "blob:mock-url";
    });
    (URL as any).revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  /**
   * Mirrors the DOM shape ActionPlan.vue + TechnicalReport.vue actually
   * render: two `.plan-step-body` elements behind an exclusive accordion
   * (step A open, step B closed — exactly what's left after a user opens a
   * step, or never touches step B at all) plus a closed `.tech-report-body`,
   * a normal (non-exclusive) collapsed section — the kind the expand-all
   * loop is still supposed to click open.
   */
  function mountFixture(): HTMLElement {
    const el = document.createElement("div");
    el.setAttribute("data-report-content", "");
    el.innerHTML = `
      <section>
        <button aria-expanded="true" aria-controls="plan-step-a">Step A</button>
        <div id="plan-step-a" class="plan-step-body">Body A content</div>
        <button aria-expanded="false" aria-controls="plan-step-b">Step B</button>
        <div id="plan-step-b" class="plan-step-body" style="display: none;">Body B content</div>
      </section>
      <section>
        <button aria-expanded="false" aria-controls="technical-report-body">Full technical report</button>
        <div id="technical-report-body" class="tech-report-body" style="display: none;">Tech body content</div>
      </section>
    `;
    document.body.appendChild(el);
    // The technical-report toggle behaves like the real one: a click flips
    // its aria-expanded. (The plan-step buttons get no handler — they must
    // never be clicked at all.)
    const tech = el.querySelector('[aria-controls="technical-report-body"]')!;
    tech.addEventListener("click", () => {
      tech.setAttribute(
        "aria-expanded",
        tech.getAttribute("aria-expanded") === "true" ? "false" : "true",
      );
    });
    return el;
  }

  it("never clicks the plan-step accordion buttons, so the live page's accordion state is untouched", async () => {
    const el = mountFixture();
    const planA = el.querySelector('[aria-controls="plan-step-a"]')!;
    const planB = el.querySelector('[aria-controls="plan-step-b"]')!;
    const tech = el.querySelector('[aria-controls="technical-report-body"]')!;
    const planASpy = vi.fn();
    const planBSpy = vi.fn();
    const techSpy = vi.fn();
    planA.addEventListener("click", planASpy);
    planB.addEventListener("click", planBSpy);
    tech.addEventListener("click", techSpy);

    const { exportHtml } = useReportExport();
    await exportHtml(minimalResult());

    expect(planASpy).not.toHaveBeenCalled();
    expect(planBSpy).not.toHaveBeenCalled();
    // The non-exclusive technical-report toggle is still clicked open before
    // cloning, then clicked again afterward to restore the live page's state.
    expect(techSpy).toHaveBeenCalledTimes(2);
    // Untouched: step A is still open, step B is still closed on the LIVE page.
    expect(planA.getAttribute("aria-expanded")).toBe("true");
    expect(planB.getAttribute("aria-expanded")).toBe("false");
    // …and the toggle that WAS clicked is back where the visitor left it.
    expect(tech.getAttribute("aria-expanded")).toBe("false");
  });

  it("forces every plan-step body and the technical report visible in the exported document, regardless of captured inline styles", async () => {
    mountFixture();
    const { exportHtml } = useReportExport();
    await exportHtml(minimalResult());

    expect(capturedBlob).not.toBeNull();
    const html = await capturedBlob!.text();

    // (i) the forced-visible style rule ships in the exported document.
    expect(html).toMatch(
      /\.plan-step-body,\s*\.tech-report-body\s*\{\s*display:\s*block\s*!important;?\s*\}/,
    );

    // The closed step's (and the tech report's) own inline display:none
    // survive the clone verbatim — proving this exercises the real bug
    // scenario — but nothing is left un-overridden: the rule above lives in
    // the SAME document, so neither is actually hidden once rendered.
    expect(html).toMatch(/id="plan-step-b"[^>]*style="display: none;"/);
    expect(html).toContain("Body B content");
    expect(html).toContain("Tech body content");

    // (ii) ARIA state is normalized: nothing in the export still claims to be
    // collapsed while the CSS forces its content open.
    // (Since the static-export pass, the disclosure state is removed outright
    // along with the dead buttons that owned it — see the next describe.)
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelectorAll('[aria-expanded="false"]').length).toBe(0);
    expect(doc.querySelectorAll("[aria-expanded], [aria-controls]").length).toBe(0);
    expect(html).toContain("Step B");
  });
});

// ---------------------------------------------------------------------------
// The exported file is honest about being static, and the live page is put
// back. The download ships no script, yet it used to keep every disclosure
// button: focusable, announced as "button, expanded", and doing nothing. And
// the expand-all pass clicked the live page's toggles with no guarantee of
// clicking them back.
// ---------------------------------------------------------------------------
describe("useReportExport — the exported HTML has no dead controls", () => {
  let capturedBlob: Blob | null;

  beforeEach(() => {
    capturedBlob = null;
    (URL as any).createObjectURL = vi.fn((b: Blob) => {
      capturedBlob = b;
      return "blob:mock-url";
    });
    (URL as any).revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  function mount(html: string): HTMLElement {
    const el = document.createElement("div");
    el.setAttribute("data-report-content", "");
    el.innerHTML = html;
    document.body.appendChild(el);
    return el;
  }

  async function exported(): Promise<Document> {
    const { exportHtml } = useReportExport();
    await exportHtml(minimalResult());
    expect(capturedBlob).not.toBeNull();
    return new DOMParser().parseFromString(await capturedBlob!.text(), "text/html");
  }

  const FIXTURE = `
    <h2><button type="button" class="row-header flex" aria-expanded="true" aria-controls="b1"><span>Alt text</span> <span class="pill">Critical</span></button></h2>
    <div id="b1">Body one</div>
    <div role="button" tabindex="0" aria-pressed="false" class="chip">Chip</div>
    <button type="button" aria-label="Copy link"><svg aria-hidden="true"></svg></button>
    <span class="relative group"><button type="button" aria-describedby="na-tip" aria-label="Why?"><span aria-hidden="true">i</span></button><span id="na-tip" role="tooltip">Because.</span></span>
    <div data-export-exclude><button type="button">Switch view</button></div>
    <details><summary>More</summary><p>Details body</p></details>
    <a href="https://www.w3.org/WAI/">W3C</a>
    <input type="text" value="x">
    <div tabindex="0" class="scroller">Scrollable</div>
  `;

  it("turns script-dependent buttons into static text, keeping their content and classes", async () => {
    mount(FIXTURE);
    const doc = await exported();
    const header = doc.querySelector(".row-header")!;
    expect(header.tagName).toBe("SPAN");
    expect(header.classList.contains("flex")).toBe(true);
    expect(header.textContent).toContain("Alt text");
    expect(header.textContent).toContain("Critical");
    expect(header.hasAttribute("aria-expanded")).toBe(false);
    expect(header.hasAttribute("aria-controls")).toBe(false);
    expect(header.hasAttribute("type")).toBe(false);
    // Still inside its heading: the outline of the file is unchanged.
    expect(header.parentElement!.tagName).toBe("H2");
    expect(doc.body.textContent).toContain("Body one");
  });

  it("leaves nothing focusable that does nothing", async () => {
    mount(FIXTURE);
    const doc = await exported();
    const report = doc.querySelector(".report-export")!;
    // The only button left is the CSS-tooltip trigger, which still works.
    const buttons = Array.from(report.querySelectorAll("button"));
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.getAttribute("aria-describedby")).toBe("na-tip");
    expect(report.querySelector("#na-tip")!.getAttribute("role")).toBe("tooltip");

    expect(report.querySelectorAll('[role="button"]')).toHaveLength(0);
    expect(
      report.querySelectorAll("[aria-pressed], [aria-expanded], [aria-controls]"),
    ).toHaveLength(0);
    expect(report.querySelector(".chip")!.hasAttribute("tabindex")).toBe(false);
    expect(report.querySelector(".scroller")!.hasAttribute("tabindex")).toBe(false);
    expect(report.querySelector("input")!.hasAttribute("disabled")).toBe(true);
    // Every remaining focusable element is one that works with no script.
    for (const n of Array.from(
      report.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]"),
    )) {
      const works =
        n.tagName === "A" ||
        n.tagName === "SUMMARY" ||
        n.hasAttribute("disabled") ||
        (n.tagName === "BUTTON" && n.hasAttribute("aria-describedby"));
      expect(works, n.outerHTML).toBe(true);
    }
  });

  it("drops export-excluded controls, keeps links, and opens native details", async () => {
    mount(FIXTURE);
    const doc = await exported();
    expect(doc.body.textContent).not.toContain("Switch view");
    expect(doc.querySelector('a[href="https://www.w3.org/WAI/"]')).not.toBeNull();
    expect(doc.querySelector("details")!.hasAttribute("open")).toBe(true);
    expect(doc.querySelector("summary")).not.toBeNull();
  });

  it("does not alter the live page's controls", async () => {
    const el = mount(FIXTURE);
    const before = el.innerHTML;
    await exported();
    expect(el.innerHTML).toBe(before);
    expect(el.querySelectorAll("button")).toHaveLength(4);
  });

  it("clicks back only a toggle that actually opened", async () => {
    const el = mount(`
      <button id="works" aria-expanded="false" aria-controls="w">Works</button>
      <button id="inert" aria-expanded="false" aria-controls="i">Inert</button>
    `);
    const works = el.querySelector<HTMLElement>("#works")!;
    const inert = el.querySelector<HTMLElement>("#inert")!;
    works.addEventListener("click", () =>
      works.setAttribute(
        "aria-expanded",
        works.getAttribute("aria-expanded") === "true" ? "false" : "true",
      ),
    );
    const worksSpy = vi.fn();
    const inertSpy = vi.fn();
    works.addEventListener("click", worksSpy);
    inert.addEventListener("click", inertSpy);

    await exported();

    expect(worksSpy).toHaveBeenCalledTimes(2);
    expect(works.getAttribute("aria-expanded")).toBe("false");
    // It ignored the first click; a second would be a stray click, not a restore.
    expect(inertSpy).toHaveBeenCalledTimes(1);
  });

  it("restores the page even when building the file fails, and returns focus", async () => {
    const el = mount(`
      <button id="t" aria-expanded="false" aria-controls="x">Toggle</button>
      <a id="keep" href="#x">Focused link</a>
    `);
    const t = el.querySelector<HTMLElement>("#t")!;
    t.addEventListener("click", () => {
      t.setAttribute(
        "aria-expanded",
        t.getAttribute("aria-expanded") === "true" ? "false" : "true",
      );
      // A real disclosure can pull focus when it opens.
      t.focus();
    });
    const keep = el.querySelector<HTMLElement>("#keep")!;
    keep.focus();
    (URL as any).createObjectURL = vi.fn(() => {
      throw new Error("blob store full");
    });

    const { exportHtml } = useReportExport();
    await expect(exportHtml(minimalResult())).rejects.toThrow("blob store full");

    expect(t.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(keep);
  });

  it("no longer exposes an `exporting` flag nothing ever read", () => {
    expect(useReportExport()).not.toHaveProperty("exporting");
  });
});

// ---------------------------------------------------------------------------
// Adversarial review 2026-12: the downloaded file had no <h1>, a "Go to the
// fixes" link to an id that was not in it, and @font-face addresses
// (/_fonts/…) that fail when the file is opened from a disk.
// ---------------------------------------------------------------------------
describe("useReportExport — the exported HTML stands on its own", () => {
  let capturedBlob: Blob | null;

  beforeEach(() => {
    capturedBlob = null;
    (URL as any).createObjectURL = vi.fn((b: Blob) => {
      capturedBlob = b;
      return "blob:mock-url";
    });
    (URL as any).revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
    document.body.innerHTML = "";
    document.head.querySelectorAll("style[data-test]").forEach((n) => n.remove());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    document.head.querySelectorAll("style[data-test]").forEach((n) => n.remove());
  });

  function mount(html: string): HTMLElement {
    const el = document.createElement("div");
    el.setAttribute("data-report-content", "");
    el.innerHTML = html;
    document.body.appendChild(el);
    return el;
  }

  async function exportedText(result = minimalResult()): Promise<string> {
    const { exportHtml } = useReportExport();
    await exportHtml(result);
    expect(capturedBlob).not.toBeNull();
    return capturedBlob!.text();
  }
  const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

  it("makes the file-name line the one <h1>, keeping its classes", async () => {
    mount(`
      <p class="pk-label">ACCESSIBILITY REPORT FOR</p>
      <p data-report-filename class="pk-display text-3xl">report.pdf</p>
      <h2>Issues to fix</h2>
    `);
    const doc = parse(await exportedText());
    const h1s = doc.querySelectorAll("h1");
    expect(h1s.length).toBe(1);
    expect(h1s[0]!.textContent).toBe("report.pdf");
    expect(h1s[0]!.className).toBe("pk-display text-3xl");
    expect(doc.querySelector("p[data-report-filename]")).toBeNull();
  });

  it("leaves one <h1> when the page already had one (the shared-report page)", async () => {
    const live = mount(`
      <p data-report-filename class="name">report.pdf</p>
      <h1 class="title">File Accessibility Report</h1>
    `);
    const doc = parse(await exportedText());
    expect(doc.querySelectorAll("h1").length).toBe(1);
    expect(doc.querySelector("h1")!.textContent).toBe("report.pdf");
    expect(doc.querySelector("p.title")!.textContent).toBe("File Accessibility Report");
    // The page on screen is not changed.
    expect(live.querySelector("h1")!.textContent).toBe("File Accessibility Report");
    expect(live.querySelector("p[data-report-filename]")).not.toBeNull();
  });

  it("turns a same-page link with no target in the file into plain text", async () => {
    mount(`
      <p><a href="#action-plan" class="underline">Go to the fixes</a>.</p>
      <p><a href="#by-hand">Checks by hand</a></p>
      <section id="by-hand">By hand</section>
      <a href="https://www.w3.org/WAI/">W3C</a>
    `);
    const doc = parse(await exportedText());
    expect(doc.querySelector('a[href="#action-plan"]')).toBeNull();
    expect(doc.body.textContent).toContain("Go to the fixes");
    expect(doc.querySelector("span.underline")!.textContent).toBe("Go to the fixes");
    // A link whose target IS in the file, and an outside link, are kept.
    expect(doc.querySelector('a[href="#by-hand"]')).not.toBeNull();
    expect(doc.querySelector('a[href="https://www.w3.org/WAI/"]')).not.toBeNull();
  });

  it("every same-page link left in the file has its target in the file", async () => {
    mount(`
      <div id="action-plan"><h2>Issues to fix</h2></div>
      <a href="#action-plan">Go to the fixes</a>
      <a href="#gone">Nowhere</a>
    `);
    const doc = parse(await exportedText());
    const links = Array.from(doc.querySelectorAll('a[href^="#"]'));
    expect(links.length).toBe(1);
    for (const a of links) {
      expect(doc.getElementById(a.getAttribute("href")!.slice(1))).not.toBeNull();
    }
  });

  it("ships no @font-face rule and no root-relative address", async () => {
    const style = document.createElement("style");
    style.setAttribute("data-test", "");
    style.textContent = `
      @font-face { font-family: "Archivo"; src: url("/_fonts/archivo-400.woff2") format("woff2"); font-weight: 400; }
      .pk-display { font-family: Archivo, system-ui, sans-serif; }
    `;
    document.head.appendChild(style);
    mount(`<p data-report-filename>report.pdf</p>`);
    const html = await exportedText();
    expect(html).not.toMatch(/@font-face/);
    expect(html).not.toMatch(/\/_fonts\//);
    expect(html).not.toMatch(/url\(["']?\//);
  });

  it("withoutFontFaces removes every @font-face block and nothing else", () => {
    const css =
      '@font-face { font-family: "A"; src: url("/_fonts/a.woff2"); }\n' +
      ".x { color: red; }\n" +
      "@media print { .y { display: none; } }\n" +
      "@font-face{font-family:B;src:url(/_fonts/b.woff2)}\n" +
      ".z { font-family: A, sans-serif; }";
    const out = withoutFontFaces(css);
    expect(out).not.toContain("@font-face");
    expect(out).not.toContain("/_fonts/");
    expect(out).toContain(".x { color: red; }");
    expect(out).toContain("@media print { .y { display: none; } }");
    expect(out).toContain(".z { font-family: A, sans-serif; }");
  });

  it("escapes the file name in the title", async () => {
    mount(`<p data-report-filename>x</p>`);
    const hostile = `"><img src=x onerror=alert(1)>.pdf`;
    const html = await exportedText({ ...minimalResult(), filename: hostile });
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;.pdf</title>");
  });

  it("wraps long unbroken text instead of widening the page", async () => {
    mount(`<p data-report-filename>report.pdf</p>`);
    const html = await exportedText();
    expect(html).toMatch(/\.report-export \{[^}]*overflow-wrap: anywhere/);
  });

  it("keeps a labelled scrolling region in the tab order", async () => {
    mount(`
      <div tabindex="0" role="region" aria-label="Table of scores" class="overflow-x-auto"><table></table></div>
      <div tabindex="0" class="scroller">not a region</div>
    `);
    const doc = parse(await exportedText());
    expect(doc.querySelector('[role="region"]')!.getAttribute("tabindex")).toBe("0");
    expect(doc.querySelector(".scroller")!.hasAttribute("tabindex")).toBe(false);
  });
});
