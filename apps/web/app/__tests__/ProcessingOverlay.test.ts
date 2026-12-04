import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ProcessingOverlay from "../components/ProcessingOverlay.vue";
// Imported here, not inside the tests that use them (2026-12-04). A dynamic
// import() in a test body puts the transform of the whole module graph (the
// config file is some 3,000 lines) on that test's 5-second clock, and with
// several suites running at once it ran out. Loaded here, a test's clock
// measures only the test.
import { ANALYSIS } from "../../../../audit.config";
import { pagesProgressLine } from "~/utils/analyzeJob";

// ---------------------------------------------------------------------------
// v1.99.0 (user request): a ~26-second production audit showed one frozen
// line the whole time ("Extracting PDF structure…" — even for Word files),
// which read as "stuck". The overlay now rotates through the REAL check
// suite with an elapsed timer and escalating, truthful reassurance.
//
// The honesty shape under test: the server reports nothing until it's done,
// so the queue must CYCLE (never fake completion of a step), the elapsed
// line must say the checks run together, and screen readers must get a
// sparse cadence — not a 2.5-second firehose.
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("ProcessingOverlay — legacy static mode (URL audits)", () => {
  it("renders the explicit stage string in a live region when rotate is off", () => {
    const w = mount(ProcessingOverlay, { props: { stage: "Fetching https://x…" } });
    const el = w.find('[data-testid="overlay-static-stage"]');
    expect(el.text()).toBe("Fetching https://x…");
    expect(el.attributes("aria-live")).toBe("polite");
    expect(w.find('[data-testid="overlay-rotating-stage"]').exists()).toBe(false);
  });
});

describe("ProcessingOverlay — the rotating check queue", () => {
  it("rotates through the PDF check list every 2.5s and CYCLES rather than stopping (no faked completion)", async () => {
    const w = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "pdf" } });
    const line = () => w.find('[data-testid="overlay-rotating-stage"]').text();
    const first = line();
    expect(first).toContain("Uploading and validating");
    await vi.advanceTimersByTimeAsync(2_500);
    expect(line()).not.toBe(first);
    // Walk far past one full cycle: it must come back around to the start.
    await vi.advanceTimersByTimeAsync(2_500 * 30);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      seen.add(line());
      await vi.advanceTimersByTimeAsync(2_500);
    }
    expect(seen.has(first)).toBe(true);
  });

  it("the PDF queue names both veraPDF passes; the Office queue names OOXML and never veraPDF", async () => {
    const pdf = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "pdf" } });
    const collect = async (w: ReturnType<typeof mount>) => {
      const out: string[] = [];
      for (let i = 0; i < 12; i++) {
        out.push(w.find('[data-testid="overlay-rotating-stage"]').text());
        await vi.advanceTimersByTimeAsync(2_500);
      }
      return out.join("\n");
    };
    const pdfText = await collect(pdf);
    // v1.99.1 (user question "should it say pass 2 of 2?"): enumerated as a
    // pair, with the concurrency stated in the same breath — a bare
    // "pass 2 of 2" would claim sequential progress the client cannot know
    // (the two passes run together and report nothing until done).
    expect(pdfText).toContain("pass 1 of 2, both run together): PDF/UA conformance");
    expect(pdfText).toContain("pass 2 of 2, both run together): WCAG machine checks");

    const docx = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "docx" } });
    const docxText = await collect(docx);
    expect(docxText).toContain("OOXML");
    expect(docxText).toContain("contrast");
    expect(docxText).not.toContain("veraPDF");
  });

  it("shows a live elapsed counter that states the checks run together", async () => {
    const w = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "pdf" } });
    await vi.advanceTimersByTimeAsync(7_000);
    const el = w.find('[data-testid="overlay-elapsed"]');
    expect(el.text()).toContain("7s elapsed");
    expect(el.text()).toContain("run together on the server");
  });

  it("reassurance escalates truthfully: nothing early, the wait expectation at 15s, the hard-timeout promise at 60s", async () => {
    const w = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "pdf" } });
    expect(w.find('[data-testid="overlay-reassurance"]').exists()).toBe(false);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(w.find('[data-testid="overlay-reassurance"]').text()).toContain("two minutes");
    await vi.advanceTimersByTimeAsync(45_000);
    const late = w.find('[data-testid="overlay-reassurance"]').text();
    expect(late).toContain("hard timeouts");
    expect(late).toContain("never hangs forever");
  });

  // The waiting copy is a promise about how long the server will keep trying.
  // It must not outlive the budget that actually enforces it: on 2026-08-28
  // the overlay told visitors "30–60 seconds" while the analysis budget was
  // 60s and a 246-page report needed more, so the honest wait and the real
  // ceiling disagreed. Read the ceiling from the config rather than restating
  // it, so raising one without the other fails here.
  it("never promises a shorter wait than the analysis budget actually allows", async () => {
    const budgetMinutes = ANALYSIS.PDFJS_TIMEOUT_MS / 60_000;
    expect(budgetMinutes).toBe(2);

    const w = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "pdf" } });
    await vi.advanceTimersByTimeAsync(15_000);

    expect(w.find('[data-testid="overlay-reassurance"]').text()).toContain("two minutes");
  });

  it("screen readers get a SPARSE cadence: the rotating line is aria-hidden and the live region updates on ~15s milestones only", async () => {
    const w = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "pdf" } });
    expect(w.find('[data-testid="overlay-rotating-stage"]').attributes("aria-hidden")).toBe("true");
    const live = () => w.find('[data-testid="overlay-live-region"]').text();
    // The first announcement is put in shortly after the region exists.
    await vi.advanceTimersByTimeAsync(200);
    const initial = live();
    expect(initial).toBe("Analysis running.");
    // Many rotations later but before the first milestone: unchanged.
    await vi.advanceTimersByTimeAsync(13_800);
    expect(live()).toBe(initial);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(live()).not.toBe(initial);
    expect(live()).toContain("15 seconds");
  });
});

// A live region announces a CHANGE. Inserted already holding its message,
// many screen readers say nothing: the start of an analysis was silent.
describe("the live region is rendered empty, then filled", () => {
  for (const props of [
    { stage: "", rotate: true, fileType: "pdf" as const },
    { stage: "", steps: [{ key: "a", label: "Reading", state: "running" as const }] },
  ]) {
    it(`${"steps" in props ? "real steps" : "rotating"} mode: empty on the first render, "Analysis running." a moment later`, async () => {
      const w = mount(ProcessingOverlay, { props });
      const region = w.find('[data-testid="overlay-live-region"]');
      expect(region.exists()).toBe(true);
      expect(region.attributes("aria-live")).toBe("polite");
      // In the DOM, and empty.
      expect(region.text()).toBe("");
      await vi.advanceTimersByTimeAsync(100);
      expect(region.text()).toBe("");
      await vi.advanceTimersByTimeAsync(100);
      expect(region.text()).toBe("Analysis running.");
      w.unmount();
    });
  }

  it("does not overwrite a later announcement, and clears its timer when removed", async () => {
    const w = mount(ProcessingOverlay, { props: { stage: "", rotate: true, fileType: "pdf" } });
    w.unmount();
    // Nothing is left to fire after unmount.
    await vi.advanceTimersByTimeAsync(1_000);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("wiring — index.vue's single-file path drives the rotation", () => {
  const index = readFileSync(resolve(__dirname, "../pages/index.vue"), "utf8");
  it("the overlay receives rotate + file-type, uploads turn rotation on, and the URL path keeps its real milestone strings", () => {
    expect(index).toContain(':rotate="processingRotate"');
    expect(index).toContain(':file-type="processingFileType"');
    expect(index).toContain("processingRotate.value = true");
    // URL audits still narrate real milestones (legacy mode).
    expect(index).toMatch(/processingStage\.value = `Fetching \$\{url\}…`/);
    // The frozen, sometimes-wrong hand-set stage is gone for uploads.
    expect(index).not.toContain("Extracting PDF structure…");
  });
});

describe("DropZone — the timing expectation (v1.99.0, user request)", () => {
  it("tells users up front that analysis is not instantaneous and can take up to two minutes", () => {
    const src = readFileSync(resolve(__dirname, "../components/DropZone.vue"), "utf8");
    // A <span>, not a <p>, since the drop area became a <button> (2026-09-16):
    // a button may hold only phrasing content.
    const m = src.match(/data-testid="dropzone-timing-note"[\s\S]{0,400}?<\/span>/);
    expect(m).toBeTruthy();
    expect(m![0]).toContain("isn't instant");
    // Same ceiling the overlay promises and the analysis budget enforces.
    expect(m![0]).toContain("up to two minutes");
  });
});

describe("the document being analysed is named above the spinner (2026-08-31)", () => {
  // A person who queued a file, switched tabs and came back had no way to tell
  // WHICH document the spinner belonged to: "Analyzing your document" is true
  // of any of them.
  it("shows the filename, in the heading colour, before the spinner", () => {
    const w = mount(ProcessingOverlay, {
      props: { stage: "", filename: "2022 SFS Process Evaluation Report.pdf" },
    });
    const name = w.find('[data-testid="overlay-filename"]');
    expect(name.exists()).toBe(true);
    expect(name.text()).toBe("2022 SFS Process Evaluation Report.pdf");
    // High contrast, not muted — it is the thing the reader is looking for.
    expect(name.classes().join(" ")).toContain("text-[var(--text-heading)]");
    // ABOVE the spinner: the name has to be readable before the eye settles
    // on the animation, and DOM order is what a screen reader announces.
    const html = w.html();
    expect(html.indexOf("overlay-filename")).toBeLessThan(html.indexOf("animate-spin"));
  });

  it("renders no filename line at all for a URL audit, which has no file", () => {
    const w = mount(ProcessingOverlay, { props: { stage: "Fetching https://example.gov…" } });
    expect(w.find('[data-testid="overlay-filename"]').exists()).toBe(false);
  });

  it("treats the filename as text — it is the one string an attacker controls", () => {
    // Arrives from a file picker, so it is user-supplied. Vue interpolation
    // escapes it; this pins that no one swaps in v-html later.
    const hostile = '<img src=x onerror=alert(1)>"><script>alert(2)</script>.pdf';
    const w = mount(ProcessingOverlay, { props: { stage: "", filename: hostile } });
    const el = w.find('[data-testid="overlay-filename"]');
    // The name survives verbatim as TEXT…
    expect(el.text()).toBe(hostile);
    // …and produced no elements. Asserting on ELEMENTS, not on the serialized
    // string: html() prints the title attribute's raw "<", which is harmless
    // inside a quoted attribute (Vue escapes the quote to &quot;, so it cannot
    // break out) but would fail a naive string match and teach the wrong
    // lesson to whoever reads this next.
    expect(w.findAll("script")).toHaveLength(0);
    expect(w.findAll("img")).toHaveLength(0);
    expect(el.element.innerHTML).toContain("&lt;script&gt;");
    expect(el.attributes("title")).toBe(hostile);
  });

  it("wraps a long unbroken filename instead of overflowing the card", () => {
    const w = mount(ProcessingOverlay, {
      props: { stage: "", filename: `${"a".repeat(180)}.pdf` },
    });
    const cls = w.find('[data-testid="overlay-filename"]').classes().join(" ");
    expect(cls).toContain("break-all");
    expect(cls).toMatch(/max-w-/);
  });
});

describe("a long PDF's page count under the step reading it (2026-12-03)", () => {
  it("says which page, in which pass, and only what can be true", () => {
    expect(pagesProgressLine({ pass: 1, page: 140, of: 200 })).toBe(
      "Reading the text: page 140 of 200",
    );
    expect(pagesProgressLine({ pass: 2, page: 1200, of: 1500 })).toBe(
      "Checking images and layout: page 1,200 of 1,500",
    );
    for (const bad of [
      undefined,
      null,
      "x",
      { pass: 3, page: 1, of: 2 },
      { pass: 1, page: 5, of: 2 },
      { pass: 1, page: 0, of: 2 },
      { pass: 1, page: 1.5, of: 2 },
    ]) {
      expect(pagesProgressLine(bad)).toBeNull();
    }
  });

  it("shows it under the running step, not under a finished one", () => {
    const w = mount(ProcessingOverlay, {
      props: {
        stage: "",
        rotate: true,
        fileType: "pdf",
        steps: [
          {
            key: "analysis",
            label: "Audit engine",
            state: "running",
            startedAt: Date.now(),
            detail: "Reading the text: page 140 of 200",
          },
          { key: "veraPdfUa", label: "veraPDF", state: "done", detail: "never shown" },
        ],
      },
    });
    const details = w.findAll('[data-testid="overlay-step-detail"]');
    expect(details.map((d) => d.text())).toEqual(["Reading the text: page 140 of 200"]);
  });

  it("the home page passes the server's pages to the analysis step", () => {
    const page = readFileSync(resolve(__dirname, "../pages/index.vue"), "utf8");
    expect(page).toMatch(/pagesProgressLine\(status\.pages\)/);
    expect(page).toMatch(/key === "analysis" && pages \? \{ detail: pages \}/);
  });
});
