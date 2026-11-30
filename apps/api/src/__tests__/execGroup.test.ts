/**
 * Red/blue review 2026-11-30, finding 6: a launcher script's child (veraPDF's
 * JVM) could outlive the timeout that stopped the launcher. Real processes.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile, execFileSync as execFileSyncReal } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { execFileKillingGroup } from "../services/execGroup.js";

const execFileAsync = promisify(execFile);
let dir: string;
let launcher: string;
let pidFile: string;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
async function waitFor(cond: () => boolean, ms = 3000): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (cond()) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return cond();
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "exec-group-"));
  pidFile = path.join(dir, "child.pid");
  launcher = path.join(dir, "launcher.sh");
  // A launcher that starts its real program WITHOUT exec, like a JVM wrapper.
  fs.writeFileSync(launcher, `#!/bin/sh\nsleep 60 &\necho $! > "${pidFile}"\nwait\n`, {
    mode: 0o755,
  });
});
afterEach(() => {
  try {
    process.kill(Number(fs.readFileSync(pidFile, "utf8")), "SIGKILL");
  } catch {
    /* already gone */
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("execFileKillingGroup", () => {
  it("the scan works: plain execFile's timeout leaves the launcher's child running", async () => {
    await expect(
      execFileAsync(launcher, [], { timeout: 400, killSignal: "SIGKILL" }),
    ).rejects.toBeTruthy();
    const pid = Number(fs.readFileSync(pidFile, "utf8"));
    expect(alive(pid)).toBe(true);
  });

  it("on timeout, the launcher's child is killed too", async () => {
    await expect(
      execFileKillingGroup(launcher, [], { timeoutMs: 400, maxBuffer: 1024, env: process.env }),
    ).rejects.toBeTruthy();
    const pid = Number(fs.readFileSync(pidFile, "utf8"));
    expect(await waitFor(() => !alive(pid))).toBe(true);
  });

  it("on abort, the launcher's child is killed too", async () => {
    const ac = new AbortController();
    const p = execFileKillingGroup(launcher, [], {
      timeoutMs: 30_000,
      maxBuffer: 1024,
      env: process.env,
      signal: ac.signal,
    });
    await waitFor(() => fs.existsSync(pidFile) && fs.readFileSync(pidFile, "utf8").trim() !== "");
    const pid = Number(fs.readFileSync(pidFile, "utf8"));
    ac.abort();
    await expect(p).rejects.toBeTruthy();
    expect(await waitFor(() => !alive(pid))).toBe(true);
  });

  // The remediation worker is killed as ONE process group; a command it
  // starts must stay in that group, or the worker's kill would miss it.
  it("ownGroup:false keeps the command in the caller's group, and still kills the launcher's child on timeout", async () => {
    const pgidOf = (pid: number): string =>
      execFileSyncReal("ps", ["-o", "pgid=", "-p", String(pid)], { encoding: "utf8" }).trim();
    const p = execFileKillingGroup(launcher, [], {
      timeoutMs: 700,
      maxBuffer: 1024,
      env: process.env,
      ownGroup: false,
    });
    await waitFor(() => fs.existsSync(pidFile) && fs.readFileSync(pidFile, "utf8").trim() !== "");
    const pid = Number(fs.readFileSync(pidFile, "utf8"));
    expect(pgidOf(pid)).toBe(pgidOf(process.pid));
    await expect(p).rejects.toBeTruthy();
    expect(await waitFor(() => !alive(pid))).toBe(true);
  });

  it("the default puts the command in a group of its own", async () => {
    const p = execFileKillingGroup(launcher, [], {
      timeoutMs: 700,
      maxBuffer: 1024,
      env: process.env,
    });
    await waitFor(() => fs.existsSync(pidFile) && fs.readFileSync(pidFile, "utf8").trim() !== "");
    const pid = Number(fs.readFileSync(pidFile, "utf8"));
    const pgid = execFileSyncReal("ps", ["-o", "pgid=", "-p", String(pid)], {
      encoding: "utf8",
    }).trim();
    const mine = execFileSyncReal("ps", ["-o", "pgid=", "-p", String(process.pid)], {
      encoding: "utf8",
    }).trim();
    expect(pgid).not.toBe(mine);
    await expect(p).rejects.toBeTruthy();
  });

  it("the remediation worker turns the own-group behaviour off for veraPDF", () => {
    const worker = fs.readFileSync(path.resolve(__dirname, "../jobs/remediate.ts"), "utf8");
    expect(worker).toMatch(/keepVeraPdfInCallersGroup\(\);/);
    const vera = fs.readFileSync(path.resolve(__dirname, "../services/veraPdf.ts"), "utf8");
    expect(vera).toMatch(/ownGroup: veraPdfOwnGroup/);
  });

  it("an ordinary command's output and exit status come through unchanged", async () => {
    const ok = await execFileKillingGroup("/bin/sh", ["-c", "echo hello"], {
      timeoutMs: 5000,
      maxBuffer: 1024,
      env: process.env,
    });
    expect(ok.stdout.trim()).toBe("hello");
    await expect(
      execFileKillingGroup("/bin/sh", ["-c", "echo out; exit 1"], {
        timeoutMs: 5000,
        maxBuffer: 1024,
        env: process.env,
      }),
    ).rejects.toMatchObject({ code: 1, stdout: "out\n" });
    await expect(
      execFileKillingGroup("/nonexistent/binary", [], {
        timeoutMs: 5000,
        maxBuffer: 1024,
        env: process.env,
      }),
    ).rejects.toMatchObject({ code: "ENOENT" });
    await expect(
      execFileKillingGroup("/bin/sh", ["-c", "yes | head -c 100000"], {
        timeoutMs: 5000,
        maxBuffer: 1000,
        env: process.env,
      }),
    ).rejects.toMatchObject({ code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" });
  });
});
