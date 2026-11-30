/**
 * Run a command and, when it is stopped for time or by an abort, stop
 * EVERYTHING it started (red/blue review, 2026-11-30).
 *
 * `execFile`'s timeout kills the one process it started. veraPDF is started
 * through a launcher script, and a launcher that runs `java …` without
 * `exec` is a shell with the JVM as its child: the timeout killed the shell,
 * the promise settled, the audit moved on — and the JVM kept running, with
 * nothing left that knew about it. One stalled document per upload would
 * leave one orphaned JVM per upload.
 *
 * Here the command is started in its own process group (`detached`) and the
 * whole group is sent SIGKILL when the time limit passes, when the caller
 * aborts, or when the command fails for any other reason — the same approach
 * packages/analyzer/src/pdfRunner.ts takes for the analysis child.
 *
 * The result and the rejection have execFile's shape (stdout, stderr, code,
 * killed), so a caller written for execFile reads them unchanged. It is built
 * on spawn because execFile does not pass `detached` through.
 */
import { execFileSync, spawn } from "node:child_process";

export interface ExecGroupOptions {
  timeoutMs: number;
  maxBuffer: number;
  env: NodeJS.ProcessEnv;
  signal?: AbortSignal;
  /**
   * true (the default): start the command in a process group of its own and
   * kill that group. Right for the API process, which nothing else would
   * clean up after.
   *
   * false: stay in the CALLER's process group. The remediation worker must
   * use this — the worker is itself killed as a group (its timeout, the
   * retention sweep, the restart reconcile), and a command moved into a
   * group of its own would be out of reach of all three. Its direct children
   * are killed by parent pid instead before it is.
   */
  ownGroup?: boolean;
}

export interface ExecGroupError extends Error {
  code?: number | string | null;
  signal?: NodeJS.Signals | null;
  killed?: boolean;
  stdout: string;
  stderr: string;
}

export function execFileKillingGroup(
  bin: string,
  args: string[],
  opts: ExecGroupOptions,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const ownGroup = opts.ownGroup !== false;
    const child = spawn(bin, args, {
      env: opts.env,
      // Its own process group, so the group can be killed as one — unless the
      // caller is itself killed as a group (see ExecGroupOptions.ownGroup).
      detached: ownGroup,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let bytes = 0;
    let killed = false;
    let settled = false;

    const killGroup = (): void => {
      killed = true;
      const pid = child.pid;
      if (!pid) return;
      if (!ownGroup) {
        // The launcher's children first (the JVM), then the launcher.
        try {
          execFileSync("pkill", ["-KILL", "-P", String(pid)], { stdio: "ignore", timeout: 2000 });
        } catch {
          // no children, or no pkill: the caller's own group kill covers it
        }
        try {
          child.kill("SIGKILL");
        } catch {
          // already gone
        }
        return;
      }
      try {
        process.kill(-pid, "SIGKILL");
      } catch {
        try {
          child.kill("SIGKILL");
        } catch {
          // already gone
        }
      }
    };
    const fail = (message: string, extra: Partial<ExecGroupError>): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(Object.assign(new Error(message), { stdout, stderr, killed, ...extra }));
    };
    const onAbort = (): void => {
      killGroup();
      fail("The operation was aborted", { code: "ABORT_ERR" });
    };
    const timer = setTimeout(() => {
      killGroup();
      fail("Command timed out", { code: "ETIMEDOUT" });
    }, opts.timeoutMs);
    const cleanup = (): void => {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    };
    if (opts.signal?.aborted) {
      onAbort();
      return;
    }
    opts.signal?.addEventListener("abort", onAbort, { once: true });

    const take = (which: "out" | "err") => (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > opts.maxBuffer) {
        killGroup();
        fail("stdout maxBuffer length exceeded", { code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" });
        return;
      }
      if (which === "out") stdout += chunk.toString("utf8");
      else stderr += chunk.toString("utf8");
    };
    child.stdout?.on("data", take("out"));
    child.stderr?.on("data", take("err"));
    child.once("error", (err: NodeJS.ErrnoException) => {
      killGroup();
      fail(err.message, { code: err.code ?? null });
    });
    child.once("close", (code, signal) => {
      if (settled) return;
      if (code === 0) {
        settled = true;
        cleanup();
        resolve({ stdout, stderr });
        return;
      }
      // Failed on its own: nothing it started may outlive it either.
      killGroup();
      killed = false;
      fail(`Command failed with ${signal ? `signal ${signal}` : `exit code ${code}`}`, {
        code,
        signal,
      });
    });
  });
}
