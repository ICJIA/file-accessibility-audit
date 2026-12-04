import "./test-helpers";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ref, nextTick, defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { usePrefill } from "../composables/usePrefill";
import { useReportExport } from "../composables/useReportExport";
import { useReportView } from "../composables/useReportView";
import IndexPage from "../pages/index.vue";
import DropZone from "../components/DropZone.vue";
import RemediateButton from "../components/RemediateButton.vue";
import ReportViewToggle from "../components/ReportViewToggle.vue";

(globalThis as any).usePrefill = usePrefill;
(globalThis as any).useReportExport = useReportExport;
(globalThis as any).useReportView = useReportView;

// The PDF repair pipeline (qpdf → OpenDataLoader → veraPDF) must be offered
// ONLY for a PDF result. The old guard (fileType !== 'docx') offered it for
// PowerPoint and Excel results too.
//
// Until 2026-12-04 this file asserted that pages/index.vue CONTAINED the
// string `v-if="result?.fileType === 'pdf'"`. That string occurs four times
// in the page (two of them on the PDF/UA panels), so changing the repair
// control's own guard to `v-if="result"` passed everything. These tests mount
// the page, hand it a result of each type, and look for the control in both
// report views, each of which has its own copy of the guard.

const fetchMock = vi.fn();

// The Visual view is a component with named slots; the page puts the repair
// control in its #cta slot and the view switch in #actions. A shallow stub
// drops named slots, so this stand-in renders them.
const ReportVisualView = defineComponent({
  name: "ReportVisualView",
  setup(_p, { slots }) {
    return () =>
      h("div", { "data-testid": "visual-view" }, [
        slots.actions?.(),
        slots.notice?.(),
        slots.cta?.(),
      ]);
  },
});

function mountIndex() {
  return mount(IndexPage, {
    shallow: true,
    attachTo: document.body,
    global: {
      provide: { resetSignal: ref(0) },
      components: { DropZone, RemediateButton },
      stubs: { ReportVisualView },
    },
  });
}

const TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;
type FileType = keyof typeof TYPES;

/** Upload one file and let the page receive its report. A low score, so
 *  nothing about "already accessible" can be what hides the control. */
async function analyze(wrapper: ReturnType<typeof mountIndex>, fileType: FileType) {
  const filename = `document.${fileType}`;
  const result = {
    filename,
    pageCount: 3,
    overallScore: 41,
    grade: "F",
    isScanned: false,
    executiveSummary: "Summary.",
    categories: [],
    fileType,
    seal: "v1.abc123",
  };
  fetchMock.mockImplementation(async (url: string) => {
    if (url === "/api/analyze-job") throw Object.assign(new Error("nf"), { status: 404 });
    if (url === "/api/analyze") return result;
    return {};
  });
  await wrapper
    .findComponent(DropZone)
    .vm.$emit("file-selected", new File(["x"], filename, { type: TYPES[fileType] }));
  await flushPromises();
  await nextTick();
}

async function switchToDetailed(wrapper: ReturnType<typeof mountIndex>) {
  wrapper.findComponent(ReportViewToggle).vm.$emit("update:modelValue", "detailed");
  await nextTick();
  await flushPromises();
  // The Visual view is gone, so what is found now belongs to the Detailed one.
  expect(wrapper.find('[data-testid="visual-view"]').exists()).toBe(false);
}

beforeEach(() => {
  fetchMock.mockReset();
  (globalThis as any).$fetch = fetchMock;
  try {
    sessionStorage.clear();
  } catch {
    /* not available */
  }
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("index.vue — the repair control is offered for PDF results only", () => {
  it("a PDF result offers it in the Visual view, with that report's score", async () => {
    const wrapper = mountIndex();
    await analyze(wrapper, "pdf");
    expect(wrapper.find('[data-testid="visual-view"]').exists()).toBe(true);
    const buttons = wrapper.findAllComponents(RemediateButton);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.props("inputScore")).toBe(41);
    wrapper.unmount();
  });

  it("a PDF result offers it in the Detailed view", async () => {
    const wrapper = mountIndex();
    await analyze(wrapper, "pdf");
    await switchToDetailed(wrapper);
    expect(wrapper.findAllComponents(RemediateButton)).toHaveLength(1);
    wrapper.unmount();
  });

  it.each(["docx", "pptx", "xlsx"] as const)(
    "a .%s result shows the report and no repair control, in either view",
    async (fileType) => {
      const wrapper = mountIndex();
      await analyze(wrapper, fileType);
      // The report IS on the page — an absent control must not be an absent report.
      expect(wrapper.find('[data-testid="visual-view"]').exists()).toBe(true);
      expect(wrapper.findComponent(ReportViewToggle).exists()).toBe(true);
      expect(wrapper.findComponent(RemediateButton).exists()).toBe(false);

      await switchToDetailed(wrapper);
      expect(wrapper.findComponent(RemediateButton).exists()).toBe(false);
      wrapper.unmount();
    },
  );
});
