/**
 * Run a command-line tool under operating-system limits (red/blue review,
 * 2026-11-30).
 *
 * qpdf had a time limit and an output-buffer limit, and nothing else. Both
 * act too late against a file built to expand: a 1.6 MB PDF made qpdf use
 * 3.3 GB of memory before it printed a byte, and `--object-streams=disable`
 * turned a 1 MB upload into a 1 GB file on disk (in the PDF repair, since
 * removed). Neither
 * limit can be kept from Node — the memory is in another process, and a
 * file is on disk before its size can be looked at.
 *
 * The kernel can keep both. The command is started through a shell, which
 * sets the limits on ITSELF and then `exec`s the tool, so the tool is the
 * same process (same pid — a timeout still kills it directly) with:
 *
 *   ulimit -v  — address space. A request for more memory fails inside the
 *                tool, which exits with an error.
 *   ulimit -f  — largest file it may write. Past it the kernel stops the
 *                write (SIGXFSZ).
 *
 * `ulimit -v` is not supported on macOS; the failure is ignored there, which
 * leaves a developer's machine as it was and production (Linux) limited.
 * Windows has no /bin/sh: the command is returned unchanged.
 *
 * The tool's path and arguments travel as POSITIONAL PARAMETERS ("$0",
 * "$@"), never inside the script text, so nothing in them is read by the
 * shell.
 */
import * as nodeFs from "node:fs";

/**
 * Which shell sets the limits. `ulimit -f` counts in blocks, and shells do
 * not agree on the block: bash counts 1024 bytes, dash (Ubuntu's /bin/sh)
 * counts 512. bash is used where it exists so the unit is known; otherwise
 * /bin/sh with the POSIX 512. (Measured, not assumed: macOS's /bin/sh is
 * bash and counts 1024 even in sh mode.)
 */
function hasBash(): boolean {
  try {
    return nodeFs.existsSync("/bin/bash");
  } catch {
    // a test that replaces node:fs without this function — any shell will do
    return false;
  }
}
const SHELL: { path: string; fileBlocksPerMb: number } = hasBash()
  ? { path: "/bin/bash", fileBlocksPerMb: 1024 }
  : { path: "/bin/sh", fileBlocksPerMb: 2048 };

/** The shell limited commands are started through (for tests). */
export const LIMIT_SHELL = SHELL.path;

export interface CommandLimits {
  /** Address-space limit in megabytes. */
  addressSpaceMb?: number;
  /** Largest file the tool may write, in megabytes. */
  fileSizeMb?: number;
}

export function limitedCommand(
  bin: string,
  args: readonly string[],
  limits: CommandLimits,
  platform: NodeJS.Platform = process.platform,
): { file: string; args: string[] } {
  const parts: string[] = [];
  if (limits.addressSpaceMb && limits.addressSpaceMb > 0) {
    // kilobytes
    parts.push(`ulimit -v ${Math.floor(limits.addressSpaceMb * 1024)} 2>/dev/null`);
  }
  if (limits.fileSizeMb && limits.fileSizeMb > 0) {
    parts.push(`ulimit -f ${Math.floor(limits.fileSizeMb * SHELL.fileBlocksPerMb)} 2>/dev/null`);
  }
  if (platform === "win32" || parts.length === 0) return { file: bin, args: [...args] };
  return {
    file: SHELL.path,
    args: ["-c", `${parts.join("; ")}; exec "$0" "$@"`, bin, ...args],
  };
}
