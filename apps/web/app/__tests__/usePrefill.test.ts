import "./test-helpers";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { usePrefill, type PrefillCallbacks } from "../composables/usePrefill";

// ---------------------------------------------------------------------------
// The usePrefill composable itself.
//
// Until 2026-12-04 this file never imported it. It tested `simulatePrefill`,
// a copy of the composable written into the test, and the copy had stayed as
// the composable was before 2026-11-24: it made the request itself, called
// onStart / onResult / onDone, and sent a 401 to /login (sign-in was removed
// in v1.68.0). Seven tests passed against code that no longer existed.
//
// What the composable does now: on mount it reads ?prefill=, removes it from
// the address, and hands the decoded address to the page (onUrl) or reports
// that it could not be read (onError). The page's own handling — approved
// hosts only, abortable — is tested on the mounted page in urlAudit.test.ts.
// ---------------------------------------------------------------------------

const replace = vi.fn((_to: unknown) => Promise.resolve());

/** A component whose setup is `setup`: a composable needs one to run in. */
function mountWith(setup: () => void) {
  return mount(
    defineComponent({
      setup() {
        setup();
        return () => h("div");
      },
    }),
  );
}

function run(search: string) {
  window.history.replaceState({}, "", `/${search}`);
  const order: string[] = [];
  replace.mockImplementation(() => {
    order.push("replace");
    return Promise.resolve();
  });
  const callbacks = {
    onUrl: vi.fn<PrefillCallbacks["onUrl"]>(() => {
      order.push("onUrl");
    }),
    onError: vi.fn<PrefillCallbacks["onError"]>(() => {
      order.push("onError");
    }),
  };
  const wrapper = mountWith(() => usePrefill(callbacks));
  return { ...callbacks, order, wrapper };
}

beforeEach(() => {
  replace.mockReset();
  (globalThis as any).useRouter = () => ({ replace, push: () => Promise.resolve() });
});
afterEach(() => {
  delete (globalThis as any).useRouter;
  window.history.replaceState({}, "", "/");
});

describe("usePrefill", () => {
  it("does nothing without the param: no callback, and the address is left alone", async () => {
    const { onUrl, onError, wrapper } = run("?other=1");
    await flushPromises();
    expect(onUrl).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("hands the decoded address to the page, once, after removing the param and keeping the others", async () => {
    const { onUrl, onError, order, wrapper } = run(
      "?prefill=https%3A%2F%2Ficjia.illinois.gov%2Fa%20b.pdf&x=1",
    );
    await flushPromises();
    expect(onUrl).toHaveBeenCalledTimes(1);
    expect(onUrl).toHaveBeenCalledWith("https://icjia.illinois.gov/a b.pdf");
    expect(onError).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith({ path: "/", query: { x: "1" } });
    // Removed FIRST: an instruction to run once must not survive a reload
    // that happens while the audit is running.
    expect(order).toEqual(["replace", "onUrl"]);
    wrapper.unmount();
  });

  it("an address that was not encoded is handed over as written", async () => {
    const { onUrl, wrapper } = run("?prefill=https://icjia.illinois.gov/a.pdf");
    await flushPromises();
    expect(onUrl).toHaveBeenCalledWith("https://icjia.illinois.gov/a.pdf");
    wrapper.unmount();
  });

  it("a param that cannot be decoded is an error, is still removed, and starts no audit", async () => {
    const { onUrl, onError, wrapper } = run("?prefill=%25E0%25A4%25A");
    await flushPromises();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith({ error: "Invalid prefill URL (could not decode)." });
    expect(onUrl).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith({ path: "/", query: {} });
    wrapper.unmount();
  });

  it("a navigation the router refuses does not stop the audit, and nothing is thrown", async () => {
    // A plain function, not a vi.fn: a mock attaches its own handlers to the
    // promise it returns (to record how it settled), which would hide the
    // very thing looked for here — a rejection nobody handles.
    let replaced = 0;
    (globalThis as any).useRouter = () => ({
      replace: () => {
        replaced++;
        return Promise.reject(new Error("navigation aborted"));
      },
    });
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const { onUrl, wrapper } = run("?prefill=https%3A%2F%2Ficjia.illinois.gov%2Fa.pdf");
    await flushPromises();
    await new Promise((r) => setTimeout(r, 0));
    process.off("unhandledRejection", unhandled);
    expect(replaced).toBe(1);
    expect(onUrl).toHaveBeenCalledWith("https://icjia.illinois.gov/a.pdf");
    expect(unhandled).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("reads the address when the component mounts, not when the composable is called", () => {
    // Nothing may run during setup: on the server there is no window.
    window.history.replaceState({}, "", "/?prefill=https%3A%2F%2Ficjia.illinois.gov%2Fa.pdf");
    const onUrl = vi.fn();
    let calledDuringSetup = -1;
    const wrapper = mountWith(() => {
      usePrefill({ onUrl, onError: vi.fn() });
      calledDuringSetup = onUrl.mock.calls.length;
    });
    expect(calledDuringSetup).toBe(0);
    expect(onUrl).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});
