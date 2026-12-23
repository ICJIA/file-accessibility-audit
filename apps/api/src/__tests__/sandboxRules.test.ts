/**
 * Isolation (packages/analyzer/src/sandbox.ts): the rules that can be checked
 * on any machine. What it really keeps out is tested in sandbox.test.ts, on
 * Linux.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  bwrap: true,
  answer: (() => "isolated") as () => string,
  runs: 0,
}));
vi.mock("node:child_process", async (importActual) => ({
  ...(await importActual<typeof import("node:child_process")>()),
  execFileSync: () => {
    h.runs++;
    return Buffer.from(h.answer());
  },
}));
vi.mock("node:fs", async (importActual) => {
  const actual = await importActual<typeof import("node:fs")>();
  return {
    ...actual,
    lstatSync: (p: string) => {
      if (p !== "/usr/bin/bwrap") return actual.lstatSync(p);
      if (!h.bwrap) throw new Error("ENOENT");
      return {};
    },
  };
});

import {
  BWRAP_PATH,
  bwrapArgs,
  programPaths,
  resetSandboxState,
  sandboxState,
  sandboxed,
} from "@file-audit/analyzer/sandbox";
import { collectEngines, degradedList, cacheTtlFor, isCoreFailure } from "../services/status.js";
import { STATUS } from "#config";

const REPO = path.resolve(fileURLToPath(new URL("../../../../", import.meta.url)));
const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
const onPlatform = (value: string) =>
  Object.defineProperty(process, "platform", { ...platform, value });

/** Every path the arguments make visible. */
function shown(args: string[]): string[] {
  const out: string[] = [];
  args.forEach((a, i) => {
    if (/^--(ro-)?bind(-try)?$/.test(a)) out.push(args[i + 1]!);
  });
  return out;
}

describe("what a program is shown", () => {
  it("never the whole repository, the applications, /etc or /", () => {
    for (const view of [{}, { engine: true }, { engine: true, network: true }]) {
      const paths = shown(bwrapArgs(view));
      for (const p of ["/", "/etc", "/home", "/var", "/tmp", "/etc/environment", REPO]) {
        expect(paths, JSON.stringify(view)).not.toContain(p);
      }
      expect(paths.filter((p) => p.startsWith(path.join(REPO, "apps")))).toEqual([]);
      expect(paths.filter((p) => p.startsWith(path.join(REPO, "logs")))).toEqual([]);
    }
  });

  it("the network only when asked, and names and certificates only then", () => {
    expect(bwrapArgs({ engine: true })).toContain("--unshare-net");
    expect(shown(bwrapArgs({ engine: true }))).not.toContain("/etc/hosts");
    expect(bwrapArgs({ network: true })).not.toContain("--unshare-net");
  });

  it("nothing writable except what the caller names", () => {
    const args = bwrapArgs({ engine: true, readOnly: ["/a"], readWrite: ["/b"] });
    const writable = args.flatMap((a, i) =>
      /^--(dev-)?bind(-try)?$/.test(a) ? [args[i + 1]] : [],
    );
    expect(writable).toEqual(["/b"]);
  });

  it("a program's own folder, but not a folder that also holds this application", () => {
    expect(programPaths("/opt/verapdf-none/verapdf")).toEqual([
      "/opt/verapdf-none/verapdf",
      "/opt/verapdf-none",
    ]);
    const beside = path.join(path.dirname(REPO), "verapdf-none");
    expect(programPaths(beside)).toEqual([beside, beside]);
  });
});

describe("when it is used", () => {
  beforeEach(() => {
    onPlatform("linux");
    h.bwrap = true;
    h.answer = () => "isolated";
    h.runs = 0;
    resetSandboxState();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    Object.defineProperty(process, "platform", platform);
    resetSandboxState();
    vi.restoreAllMocks();
  });

  it("wraps the command when the self-test says isolated", () => {
    const cmd = sandboxed("/usr/bin/tool", ["a"], {});
    expect(cmd.file).toBe(BWRAP_PATH);
    expect(cmd.args.slice(-3)).toEqual(["--", "/usr/bin/tool", "a"]);
  });

  it("leaves the command alone on a Mac, and where bubblewrap is not installed", () => {
    onPlatform("darwin");
    expect(sandboxed("/usr/bin/tool", ["a"], {})).toEqual({ file: "/usr/bin/tool", args: ["a"] });
    onPlatform("linux");
    h.bwrap = false;
    resetSandboxState();
    expect(sandboxState()).toBe("absent");
    expect(h.runs).toBe(0);
  });

  it("says so once when it is installed and refused, and looks again a minute later", () => {
    h.answer = () => {
      throw Object.assign(new Error("exit 1"), { stderr: "bwrap: setting up uid map: denied\n" });
    };
    const start = Date.now();
    expect(sandboxState(start)).toBe("broken");
    expect(sandboxed("/usr/bin/tool", [], {}).file).toBe("/usr/bin/tool");
    expect(console.error).toHaveBeenCalledTimes(1);
    h.answer = () => "isolated";
    expect(sandboxState(start + 30_000)).toBe("broken");
    expect(sandboxState(start + 61_000)).toBe("on");
  });

  it("does not count as working when it started and hid nothing", () => {
    h.answer = () => "NOT ISOLATED";
    expect(sandboxState()).toBe("broken");
  });

  it("is never skipped again once it has worked: a busy machine cannot switch it off", () => {
    expect(sandboxState(1_000_000)).toBe("on");
    h.answer = () => {
      throw new Error("timed out");
    };
    expect(sandboxState(9_000_000)).toBe("on");
    expect(h.runs).toBe(1);
  });
});

describe("/status", () => {
  const probes = (isolation?: () => Promise<any>) => ({
    qpdf: async () => ({ ok: true }),
    verapdf: async () => ({ ok: true }),
    chromium: async () => ({ ok: true }),
    ...(isolation ? { isolation } : {}),
  });
  const list = (e: any) => degradedList(e, "ok", "ok", "ok", "on");

  it("degrades, without calling it an outage, when isolation is installed and not working", async () => {
    const engines = await collectEngines(
      probes(async () => ({ ok: false, reason: "error" })),
      0,
    );
    expect(list(engines)).toEqual(["isolation"]);
    expect(isCoreFailure(engines, "ok")).toBe(false);
    expect(cacheTtlFor(engines)).toBe(STATUS.ENGINE_PROBE_FAILURE_TTL_MS);
  });

  it("says nothing where there is nothing to isolate with", async () => {
    for (const p of [probes(), probes(async () => null)]) {
      const engines = await collectEngines(p, 0);
      expect(engines).not.toHaveProperty("isolation");
      expect(list(engines)).toEqual([]);
    }
  });

  it("a test that throws counts as not working", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const engines = await collectEngines(
      probes(async () => {
        throw new Error("no");
      }),
      0,
    );
    expect(list(engines)).toEqual(["isolation"]);
    vi.restoreAllMocks();
  });
});

describe("WIRING", () => {
  it("no instruction installs the package that would also change php-fpm", () => {
    // `apparmor-profiles` brings profiles for php-fpm, dnsmasq and Samba; the
    // server hosts other sites. The setup script takes one file out of it.
    for (const f of ["rebuild.sh", "README.md", "scripts/setup-isolation.sh", "docs/runbook.md"]) {
      expect(readFileSync(path.join(REPO, f), "utf8"), f).not.toMatch(
        /apt(-get)? install[^\n]*apparmor-profiles/,
      );
    }
    expect(readFileSync(path.join(REPO, "rebuild.sh"), "utf8")).toContain(
      "sudo bash scripts/setup-isolation.sh",
    );
  });

  it("every program started on a document goes through it", () => {
    for (const f of [
      "packages/analyzer/src/pdfRunner.ts",
      "packages/analyzer/src/ooxmlRunner.ts",
      "apps/api/src/services/veraPdf.ts",
      "apps/api/src/services/pageAuditor.ts",
    ]) {
      expect(readFileSync(path.join(REPO, f), "utf8"), f).toMatch(/= sandboxed\(/);
    }
  });
});
