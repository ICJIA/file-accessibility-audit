/** The print and interface findings of the whole-app review of 2027-01-01. */
import "./test-helpers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import DropZone from "../components/DropZone.vue";
import ProcessingOverlay from "../components/ProcessingOverlay.vue";
import BatchProgress from "../components/BatchProgress.vue";
import { useReportExport, type ReportResult } from "../composables/useReportExport";

const source = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});
const settle = async () => {
  await nextTick();
  await nextTick();
};

describe("keyboard focus when the control just used goes away", () => {
  async function staged(names: string[]) {
    const w = mount(DropZone, { attachTo: document.body });
    const input = w.find('input[type="file"]');
    Object.defineProperty(input.element, "files", {
      value: names.map((n) => new File(["x"], n)),
      configurable: true,
    });
    await input.trigger("change");
    return w;
  }
  const press = async (el: Element) => {
    (el as HTMLElement).focus();
    (el as HTMLElement).click();
    await settle();
  };

  it("removing a file moves to the next Remove button, then to the upload box", async () => {
    const w = await staged(["a.pdf", "b.pdf"]);
    await press(w.findAll('[data-testid="remove-staged"]')[0]!.element);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove b.pdf");
    await press(w.find('[data-testid="remove-staged"]').element);
    expect(document.activeElement?.getAttribute("data-testid")).toBe("dropzone");
  });

  it("Clear all moves to the upload box", async () => {
    const w = await staged(["a.pdf", "b.pdf"]);
    await press(w.findAll("button").find((b) => b.text() === "Clear all")!.element);
    expect(document.activeElement?.getAttribute("data-testid")).toBe("dropzone");
  });

  it("both progress screens take focus on their heading, and never from something in use", async () => {
    mount(ProcessingOverlay, { attachTo: document.body, props: { stage: "Checking" } });
    await settle();
    expect(document.activeElement?.textContent).toContain("Analyzing your document");

    document.body.innerHTML = '<input id="busy">';
    document.getElementById("busy")!.focus();
    mount(BatchProgress, { attachTo: document.body, props: { items: [] } });
    await settle();
    expect(document.activeElement?.id).toBe("busy");
    document.getElementById("busy")!.blur();
    mount(BatchProgress, { attachTo: document.body, props: { items: [] } });
    await settle();
    expect(document.activeElement?.getAttribute("data-testid")).toBe("progress-heading");
  });
});

describe("the HTML download is in the light theme whatever the screen shows", () => {
  it("switches for the snapshot, writes class=light, and puts the reader's theme back", async () => {
    const mode = { value: "dark", preference: "dark" };
    vi.stubGlobal("useColorMode", () => mode);
    document.documentElement.className = "dark";
    let blob: Blob | null = null;
    (URL as any).createObjectURL = (b: Blob) => ((blob = b), "blob:x");
    (URL as any).revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = vi.fn();
    document.body.innerHTML =
      '<div data-report-content><button aria-expanded="false">M</button></div>';
    let during = "";
    document.querySelector("button")!.addEventListener("click", () => (during = mode.value));
    await useReportExport().exportHtml({
      filename: "r.pdf",
      categories: [],
    } as unknown as ReportResult);
    vi.unstubAllGlobals();
    document.documentElement.className = "";
    expect(during).toBe("light");
    expect(mode).toEqual({ value: "dark", preference: "dark" });
    expect(await blob!.text()).toContain('<html lang="en" class="light">');
  });
});

describe("styles that carry meaning", () => {
  const css = source("assets/css/main.css");
  const print = css.slice(css.indexOf("@media print"), css.indexOf("LIGHT MODE: the fixed"));
  it("paper: the grade block keeps its color and sections may break across pages", () => {
    expect(print).toMatch(/\.pk-block,\s*\.action-plan,[^}]*print-color-adjust: exact/);
    expect(print).not.toMatch(/section,\s*article,[^}]*break-inside: avoid/);
  });
  it("paper: what only works on screen is left out", () => {
    for (const [file, mark] of [
      ["components/PrintPlanButton.vue", /class="print-hide [^"]*"\s+data-export-exclude/],
      ["components/ReportVisualView.vue", /pk-btn pk-btn-brand print-hide/],
      ["pages/index.vue", /print-hide mt-1 grid[^>]*>\s*<!-- Export & Share/],
      ["pages/report/[id].vue", /id="export-section"\s+class="print-hide/],
    ] as const)
      expect(source(file), file).toMatch(mark);
  });
  it("high contrast mode: the pressed button and the grade letter have rules of their own", () => {
    const forced = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.pk-btn-on[^}]*Highlight/);
    expect(forced).toMatch(/grade-letter[^}]*forced-color-adjust: none/);
  });
  it("a failed file's words use the theme's error color; the status words show at every width", () => {
    expect(source("components/BatchFileSwitcher.vue")).not.toContain("text-red-500");
    expect(source("components/ServerStatusIndicator.vue")).not.toMatch(/class="sr-only/);
  });
});
