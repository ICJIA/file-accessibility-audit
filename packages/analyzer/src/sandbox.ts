/**
 * Run a program that opens a document so that it can see the document and
 * nothing else (2026-12-23).
 *
 * WHY. The PDF worker, qpdf, the Office worker, veraPDF and the page audit's
 * Chrome all read bytes a stranger wrote. They had time limits, memory limits
 * and no secrets in their environment, but they ran as the service's own
 * account: a flaw in one of them, exploited by a crafted file, could have read
 * the database, the backups and every other site that account owns, and sent
 * them anywhere.
 *
 * HOW. On Linux, with bubblewrap (`bwrap`) installed, the program is started
 * in a view of the machine made for that one run:
 *
 *   - files: the system's programs and libraries, the checker's own code, and
 *     the paths the caller names, all read-only except where it says
 *     otherwise. Not the database, reports, backups, logs, home folders,
 *     /etc/environment, or other sites: those paths do not exist in there;
 *   - /tmp: private, in memory, limited in size, gone when the program ends,
 *     however it ends;
 *   - network: none, unless the caller asks for it (only Chrome does);
 *   - processes: it cannot see or signal any other;
 *   - it dies with its parent, and killing `bwrap` kills everything inside.
 *
 * WHEN IT IS NOT THERE (a Mac, or a server where it is not set up) programs
 * run as they always did, and /status says so. When it is installed but does
 * not start, documents are still checked, and /status reads `degraded` so that
 * somebody hears of it. Once it HAS worked in this process it is never
 * skipped again: a failure then fails that one check. Otherwise a visitor who
 * can make the machine slow could switch the protection off.
 *
 * Ubuntu 24.04 refuses bubblewrap until its AppArmor profile is loaded:
 * docs/runbook.md § 2.3 has the two commands.
 */
import { execFile, execFileSync } from "node:child_process";
import * as fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildChildSpawnEnv } from "./childSpawnEnv.js";
import { ISOLATION } from "#config";

/**
 * Never looked up on PATH: a program put earlier on it would become the thing
 * trusted to do the isolating. It is also the path the AppArmor profile names.
 */
export const BWRAP_PATH = "/usr/bin/bwrap";

/** The repository root: this file is packages/analyzer/src/sandbox.ts. */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

/**
 * What the Node workers need of the repository. NOT `apps/`: the database,
 * the .env files and saved reports live there. Not `logs/` or `backups/`.
 */
const ENGINE_PATHS = ["node_modules", "packages", "audit.config.ts", "package.json"];

/** Files of /etc a program needs to start. Never the folder: it holds
 *  /etc/environment, where the service's secrets are. */
const ETC_PATHS = [
  "/etc/ld.so.cache",
  "/etc/ld.so.conf",
  "/etc/ld.so.conf.d",
  "/etc/alternatives",
  "/etc/localtime",
  "/etc/fonts",
];

/** Added when a program may use the network: names and certificates. */
const NETWORK_ETC_PATHS = [
  "/etc/resolv.conf",
  "/etc/hosts",
  "/etc/nsswitch.conf",
  "/etc/host.conf",
  "/etc/gai.conf",
  "/etc/ssl",
  "/etc/pki",
  "/etc/ca-certificates",
];

/**
 * Where an isolated worker finds qpdf (it is told through QPDF_PATH).
 *
 * Not at its usual place, because Ubuntu 26.04 has an AppArmor profile for
 * /usr/bin/qpdf that does not let it write to a program started by bubblewrap:
 * qpdf ran, exited with success and its output was empty. Under another name
 * that profile does not apply, and the isolation, which is stricter, does.
 */
const INSIDE_QPDF = "/programs/qpdf";

/** The qpdf the analyzer would use (qpdfService.ts QPDF_BIN), as a real file. */
function hostQpdf(): string | null {
  const named = process.env.QPDF_PATH;
  const dirs = [...(process.env.PATH ?? "").split(":"), "/usr/bin", "/usr/local/bin"];
  for (const p of named ? [named] : dirs.filter(Boolean).map((d) => path.join(d, "qpdf"))) {
    try {
      const real = fs.realpathSync(p);
      fs.accessSync(real, fs.constants.X_OK);
      return real;
    } catch {
      // not there
    }
  }
  return null;
}

export interface SandboxView {
  /** Paths the program may read. A path that does not exist is left out. */
  readOnly?: readonly string[];
  /** Paths it may also write. */
  readWrite?: readonly string[];
  /** The checker's own code and Node, for the PDF and Office workers. */
  engine?: boolean;
  /** Leave the network reachable. */
  network?: boolean;
}

export interface SandboxCommand {
  file: string;
  args: string[];
}

function exists(p: string): boolean {
  try {
    fs.lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

/** The arguments before the program itself. Exported for the tests. */
export function bwrapArgs(view: SandboxView): string[] {
  const args = [
    "--unshare-user",
    "--unshare-pid",
    "--unshare-ipc",
    "--unshare-uts",
    "--unshare-cgroup-try",
    ...(view.network ? [] : ["--unshare-net"]),
    "--die-with-parent",
    "--new-session",
    "--proc",
    "/proc",
    "--dev",
    "/dev",
    "--size",
    String(ISOLATION.TMP_MB * 1024 * 1024),
    "--tmpfs",
    "/tmp",
    "--ro-bind",
    "/usr",
    "/usr",
  ];
  // Links into /usr on every current distribution, real folders on older ones.
  for (const dir of ["/bin", "/sbin", "/lib", "/lib32", "/lib64"]) {
    let st: fs.Stats;
    try {
      st = fs.lstatSync(dir);
    } catch {
      continue;
    }
    if (st.isSymbolicLink()) args.push("--symlink", fs.readlinkSync(dir), dir);
    else args.push("--ro-bind", dir, dir);
  }
  const readOnly = [...ETC_PATHS, ...(view.network ? NETWORK_ETC_PATHS : [])];
  try {
    // Debian keeps the settings of a Java installation in /etc/java-<n>-openjdk.
    for (const name of fs.readdirSync("/etc")) {
      if (/^java-[\w.-]+$/.test(name)) readOnly.push(`/etc/${name}`);
    }
  } catch {
    // no /etc to list
  }
  if (view.engine) {
    readOnly.push(process.execPath, ...ENGINE_PATHS.map((p) => path.join(REPO_ROOT, p)));
  }
  readOnly.push(...(view.readOnly ?? []));
  for (const p of readOnly) {
    if (p.startsWith("/usr/") || !exists(p)) continue;
    args.push("--ro-bind-try", p, p);
  }
  for (const p of view.readWrite ?? []) args.push("--bind", p, p);
  const qpdf = view.engine ? hostQpdf() : null;
  if (qpdf) args.push("--ro-bind", qpdf, INSIDE_QPDF, "--setenv", "QPDF_PATH", INSIDE_QPDF);
  if (view.engine) {
    // tsx reads the `#config` alias from a tsconfig it looks for in the
    // working directory, or in the one a script named by a relative path.
    // Neither is there; this one is, and carries the alias.
    args.push(
      "--setenv",
      "TSX_TSCONFIG_PATH",
      path.join(REPO_ROOT, "packages/analyzer/tsconfig.json"),
    );
  }
  args.push(
    // Everything not mounted above is an empty folder; keep it that way.
    "--remount-ro",
    "/",
    "--chdir",
    "/",
    // The parent's values name folders that do not exist in here.
    "--setenv",
    "HOME",
    "/tmp",
    "--setenv",
    "TMPDIR",
    "/tmp",
    "--setenv",
    "TMP_DIR",
    "/tmp",
    // Chrome stops at once when the settings folder named here is not there.
    ...["CONFIG", "CACHE", "DATA", "STATE"].flatMap((n) => ["--unsetenv", `XDG_${n}_HOME`]),
    "--unsetenv",
    "XDG_RUNTIME_DIR",
    "--",
  );
  return args;
}

/**
 * - `on`      programs that open documents are isolated;
 * - `absent`  there is nothing to isolate them with (no bubblewrap, not
 *             Linux), or it is switched off;
 * - `broken`  bubblewrap is installed and does not work.
 */
export type SandboxState = "on" | "absent" | "broken";

/**
 * What the self-test runs inside: it must be ISOLATED, not merely started,
 * and still able to do its work. Fails when it can see the application's
 * folder or a network interface other than the loopback one, or when qpdf
 * cannot be heard from.
 */
const SELF_TEST = `
const fs = require("node:fs"), os = require("node:os");
const seen = process.argv.slice(1).filter((p) => fs.existsSync(p));
const nets = Object.values(os.networkInterfaces()).flat().filter((n) => !n.internal);
let qpdf = "qpdf version";
if (process.env.QPDF_PATH === "${INSIDE_QPDF}") {
  try {
    qpdf = require("node:child_process").execFileSync(process.env.QPDF_PATH, ["--version"], { stdio: ["ignore", "pipe", "pipe"] }).toString();
  } catch (e) { qpdf = ""; }
}
process.stdout.write(
  seen.length || nets.length ? "NOT ISOLATED" : /qpdf version/.test(qpdf) ? "isolated" : "qpdf does not work inside it",
);
`;
const SELF_TEST_TIMEOUT_MS = 10_000;

function selfTestArgs(): string[] {
  const hidden = [path.join(REPO_ROOT, "apps"), "/etc/environment", "/etc/passwd"];
  return [...bwrapArgs({ engine: true }), process.execPath, "-e", SELF_TEST, ...hidden];
}

function present(): boolean {
  return ISOLATION.ENABLED && process.platform === "linux" && exists(BWRAP_PATH);
}

/** The state programs are started under; see the note on `on` in the header. */
let current: SandboxState | undefined;
let testedAt = 0;
let loggedBroken = false;
/** How soon a state other than `on` is looked at again, so that setting it up
 *  on a running server needs no restart. */
const RETEST_MS = 60_000;

function brokenMessage(err: unknown): string {
  const e = err as { stderr?: Buffer | string; message?: string };
  const said = e.stderr?.toString().trim();
  return (said || e.message || "unknown error").split("\n")[0]!.slice(0, 300);
}

function report(state: SandboxState, why = ""): SandboxState {
  if (state === "broken" && !loggedBroken) {
    loggedBroken = true;
    console.error(
      `[isolation] bubblewrap is installed but does not work: ${why}. Documents are checked without it. See docs/runbook.md § 2.3.`,
    );
  }
  return state;
}

export function sandboxState(now: number = Date.now()): SandboxState {
  if (current === "on") return current;
  if (current !== undefined && now - testedAt < RETEST_MS) return current;
  testedAt = now;
  if (!present()) return (current = "absent");
  try {
    const out = execFileSync(BWRAP_PATH, selfTestArgs(), {
      env: buildChildSpawnEnv(),
      timeout: SELF_TEST_TIMEOUT_MS,
      stdio: ["ignore", "pipe", "pipe"],
    }).toString();
    current = out === "isolated" ? "on" : report("broken", out);
  } catch (err) {
    current = report("broken", brokenMessage(err));
  }
  return current;
}

/**
 * Does it work right now? For /status: a fresh test every time, without
 * blocking, and without changing how programs are started.
 */
export function probeSandbox(): Promise<SandboxState> {
  if (!present()) return Promise.resolve(current === "on" ? "broken" : "absent");
  return new Promise((resolve) => {
    execFile(
      BWRAP_PATH,
      selfTestArgs(),
      { env: buildChildSpawnEnv(), timeout: SELF_TEST_TIMEOUT_MS },
      (err, stdout) => resolve(!err && stdout === "isolated" ? "on" : "broken"),
    );
  });
}

/** For tests: forget what was found. */
export function resetSandboxState(): void {
  current = undefined;
  testedAt = 0;
  loggedBroken = false;
}

/**
 * The command to start instead of `file args…`: the same program in its own
 * view of the machine, or the command unchanged where that is not available.
 */
export function sandboxed(
  file: string,
  args: readonly string[],
  view: SandboxView,
): SandboxCommand {
  if (sandboxState() !== "on") return { file, args: [...args] };
  return { file: BWRAP_PATH, args: [...bwrapArgs(view), file, ...args] };
}

/**
 * The folder an installed program lives in, to be shown to it, or only the
 * program itself when that folder also holds this application (a program
 * placed straight in a home folder must not bring the home folder along).
 */
export function programPaths(bin: string): string[] {
  let real = bin;
  try {
    real = fs.realpathSync(bin);
  } catch {
    // shown as named; starting it will report the reason
  }
  const dir = path.dirname(real);
  const holdsUs = REPO_ROOT === dir || REPO_ROOT.startsWith(dir === "/" ? "/" : `${dir}/`);
  return [bin, holdsUs ? real : dir];
}
