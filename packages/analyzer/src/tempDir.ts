/**
 * The one directory short-lived temp copies of documents are written to.
 *
 * qpdf and veraPDF read from a file, so an uploaded document is written to
 * disk for the seconds the tool runs and deleted in a `finally`. That delete
 * never runs when the process is killed mid-audit, and the copies used to go
 * straight into the shared system temp directory, where nothing could tell
 * them from anyone else's files. They now go into a directory of their own —
 * owner-only (0700) — so the API can delete what a killed process left behind
 * (at startup and in its retention sweep) without touching anything else.
 *
 *   TMP_DIR set   → <TMP_DIR>/file-audit-tmp
 *   otherwise     → <os.tmpdir()>/file-audit-tmp
 *
 * The files themselves are still created 0600 by their writers.
 */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const AUDIT_TEMP_DIR_NAME = "file-audit-tmp";

/**
 * The names this code gives its temp copies: `<random UUID>.pdf`. The purge
 * helpers delete ONLY files of this shape, so pointing TMP_DIR at a directory
 * that holds other things can never cost those other things.
 */
export const AUDIT_TEMP_FILE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i;

/**
 * The other thing kept here: the page-audit browser's profile folder,
 * `chromium-<random UUID>` (apps/api services/pageAuditor.ts). Headless
 * Chromium keeps a profile — its cache of the web page being checked — on
 * disk while it runs. It used to be created in the shared system temp
 * directory, where a browser killed mid-audit left it for good. Here it is
 * deleted when the audit ends and, failing that, by the same purge.
 */
export const AUDIT_TEMP_PROFILE_PATTERN =
  /^chromium-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The third thing kept here (2026-12-04): a Java tool's own scratch folder,
 * `java-<random UUID>`.
 *
 * veraPDF's parser writes every decoded stream of the PDF it is checking that
 * is larger than a few kilobytes to `java.io.tmpdir` as `tmp_pdf_file<n>.pdf`,
 * and OpenDataLoader does the same kind of thing. Nothing told either JVM
 * where that is, so pieces of uploaded documents went into the shared system
 * temp directory, readable by every account, and a JVM killed on a timeout
 * left them there until the machine restarted. Each run now gets a folder of
 * its own in here (0700), named to the JVM with `-Djava.io.tmpdir`, deleted
 * when the run ends and, failing that, by the same purge.
 */
export const AUDIT_TEMP_JAVA_PATTERN =
  /^java-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Create one Java scratch folder (0700) inside the temp directory. */
export function makeJavaTempDir(): string {
  const dir = path.join(auditTempDir(), `java-${randomUUID()}`);
  fs.mkdirSync(dir, { mode: 0o700 });
  return dir;
}

/** Delete a Java scratch folder and everything in it. Never throws. */
export function removeJavaTempDir(dir: string | null | undefined): void {
  if (!dir || !AUDIT_TEMP_JAVA_PATTERN.test(path.basename(dir))) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // the sweep deletes what is left
  }
}

/**
 * `JAVA_TOOL_OPTIONS` with `-Djava.io.tmpdir` pointing at `dir`, replacing
 * any earlier setting of it. Every JVM reads this variable, including one
 * started by a launcher script or a library, which is why it is used.
 */
export function javaOptionsWithTmpdir(existing: string | undefined, dir: string): string {
  const kept = (existing ?? "")
    .split(/\s+/)
    .filter((o) => o && !o.startsWith("-Djava.io.tmpdir="));
  return [...kept, `-Djava.io.tmpdir=${dir}`].join(" ");
}

/**
 * What the Java tools left in the SHARED system temp directory before
 * 2026-12-04: `tmp_pdf_file<n>.pdf` (pieces of documents) and veraPDF's empty
 * `logs<n>.log`. Deletes only regular files of those two shapes that this
 * account owns, and a `logs` file only when it is empty, so nothing that
 * belongs to another program is touched. Run at every start: on a server
 * updated from an older version this clears what is already there; afterwards
 * it finds nothing. Returns how many files were deleted; never throws.
 */
export function purgeLegacyJavaTempFiles(dir: string = os.tmpdir()): number {
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return 0;
  }
  const uid = typeof process.getuid === "function" ? process.getuid() : null;
  let deleted = 0;
  for (const name of names) {
    const isPiece = /^tmp_pdf_file\d*\.pdf$/.test(name);
    const isLog = /^logs\d+\.log$/.test(name);
    if (!isPiece && !isLog) continue;
    const file = path.join(dir, name);
    try {
      const st = fs.lstatSync(file);
      if (!st.isFile()) continue;
      if (uid !== null && st.uid !== uid) continue;
      if (isLog && st.size !== 0) continue;
      fs.unlinkSync(file);
      deleted++;
    } catch {
      // gone already, or not ours
    }
  }
  return deleted;
}

/** Where the directory is (or will be). Creates nothing. */
export function auditTempDirPath(): string {
  // Always our own subfolder — also when TMP_DIR is set. The shipped .env
  // examples set TMP_DIR=/tmp; using that directory itself would put the
  // copies in a folder every account on the machine can list, and the
  // data-retention policy says only the service's account can open it.
  return path.join(process.env.TMP_DIR || os.tmpdir(), AUDIT_TEMP_DIR_NAME);
}

/**
 * The temp directory, created (0700) if it does not exist yet. Called at each
 * write site, so a directory removed while the process runs comes back.
 *
 * Refuses a path that is not a real directory owned by this user: in a
 * world-writable parent (/tmp) another account could otherwise put a symlink
 * or its own directory there first and receive every document.
 */
export function auditTempDir(): string {
  const dir = auditTempDirPath();
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  } catch {
    // Not fatal here: the write that follows fails with the real reason.
  }
  // The folder is ours in every configuration, so it is always checked: a
  // folder of this name that someone else created could be read by them.
  let st: fs.Stats;
  try {
    st = fs.lstatSync(dir);
  } catch {
    return dir; // as above — the write reports it
  }
  const uid = typeof process.getuid === "function" ? process.getuid() : null;
  if (!st.isDirectory() || (uid !== null && st.uid !== uid)) {
    throw new Error("temp directory is not a directory owned by this user");
  }
  return dir;
}

/**
 * Delete temp copies in `dir` last modified more than `olderThanMs` ago
 * (0 = all of them). Only `<uuid>.pdf` regular files, `chromium-<uuid>`
 * browser-profile folders and `java-<uuid>` scratch folders are considered; a
 * missing directory is nothing to do. Never throws. Returns how many files
 * were deleted.
 */
export function purgeAuditTempFiles(
  olderThanMs: number,
  nowMs: number = Date.now(),
  dir: string = auditTempDirPath(),
): number {
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return 0;
  }
  let deleted = 0;
  for (const name of names) {
    const file = path.join(dir, name);
    if (AUDIT_TEMP_PROFILE_PATTERN.test(name) || AUDIT_TEMP_JAVA_PATTERN.test(name)) {
      // A browser profile folder, or a Java tool's scratch folder. Its own modification time moves only when
      // an entry is added directly inside it, which a running browser does
      // often enough; an audit lasts a minute or two, far under the limit.
      try {
        const st = fs.lstatSync(file);
        if (!st.isDirectory()) continue;
        if (olderThanMs > 0 && nowMs - st.mtimeMs < olderThanMs) continue;
        fs.rmSync(file, { recursive: true, force: true });
        deleted++;
      } catch {
        // as below
      }
      continue;
    }
    if (!AUDIT_TEMP_FILE_PATTERN.test(name)) continue;
    try {
      const st = fs.lstatSync(file);
      if (!st.isFile()) continue;
      if (olderThanMs > 0 && nowMs - st.mtimeMs < olderThanMs) continue;
      fs.unlinkSync(file);
      deleted++;
    } catch {
      // gone already, or not ours to delete — the next sweep looks again
    }
  }
  return deleted;
}
