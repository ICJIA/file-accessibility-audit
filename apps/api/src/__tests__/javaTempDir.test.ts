/**
 * Where the Java tools write their scratch files (2026-12-04).
 *
 * A privacy review planted marker text in PDFs and then searched everything
 * the service can write. veraPDF's parser had written 98 pieces of one
 * document to the SHARED system temp directory (mode 0644) during an ordinary
 * audit, and a run killed on its timeout left 2,450 there for good: nothing
 * told the JVM where `java.io.tmpdir` was, and no sweep looked for the
 * files. Production had eight such leftovers.
 *
 * Each run now gets `java-<uuid>` (0700) inside the service's own temp
 * directory, named to the JVM through JAVA_TOOL_OPTIONS and deleted when the
 * run ends, however it ends.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

let box = "";
let tempDir: typeof import("@file-audit/analyzer/tempDir");
let runVeraPdf: typeof import("../services/veraPdf.js").runVeraPdf;

beforeAll(async () => {
  box = mkdtempSync(join(tmpdir(), "java-tmp-test-"));
  // A stand-in for veraPDF: records what it was told, writes a "piece of the
  // document" where the JVM would, then either answers or hangs.
  const fake = join(box, "fake-verapdf");
  writeFileSync(
    fake,
    [
      "#!/bin/bash",
      'echo "$JAVA_TOOL_OPTIONS" > "$FAKE_BOX/options"',
      'dir=$(printf "%s\\n" $JAVA_TOOL_OPTIONS | sed -n "s/^-Djava.io.tmpdir=//p")',
      'echo "$dir" > "$FAKE_BOX/dir"',
      '[ -d "$dir" ] && echo yes > "$FAKE_BOX/dir-existed"',
      'echo "piece of the document" > "$dir/tmp_pdf_file123.pdf"',
      '[ -f "$FAKE_BOX/hang" ] && sleep 30',
      'echo \'{"report":{"jobs":[]}}\'',
    ].join("\n") + "\n",
  );
  chmodSync(fake, 0o755);
  process.env.FAKE_BOX = box;
  process.env.TMP_DIR = join(box, "tmp");
  mkdirSync(process.env.TMP_DIR);
  process.env.REMEDIATION_VERAPDF_PATH = fake;
  tempDir = await import("@file-audit/analyzer/tempDir");
  ({ runVeraPdf } = await import("../services/veraPdf.js"));
});

afterAll(() => {
  if (box) rmSync(box, { recursive: true, force: true });
});

const javaFolders = (): string[] => {
  try {
    return readdirSync(tempDir.auditTempDirPath()).filter((n) => n.startsWith("java-"));
  } catch {
    return [];
  }
};

describe("a veraPDF run writes its scratch files in a folder of its own", () => {
  it("names a folder inside the service's temp directory to the JVM, and deletes it afterwards", async () => {
    rmSync(join(box, "hang"), { force: true });
    await runVeraPdf(join(box, "any.pdf"));
    const dir = readFileSync(join(box, "dir"), "utf8").trim();
    expect(dirname(dir)).toBe(tempDir.auditTempDirPath());
    expect(basename(dir)).toMatch(tempDir.AUDIT_TEMP_JAVA_PATTERN);
    expect(readFileSync(join(box, "dir-existed"), "utf8").trim()).toBe("yes");
    // The heap limit is still there beside it.
    expect(readFileSync(join(box, "options"), "utf8")).toMatch(/-Xmx\d+m/);
    // The folder, and the piece of the document written into it, are gone.
    expect(existsSync(dir)).toBe(false);
    expect(javaFolders()).toEqual([]);
  });

  it("deletes the folder when the run is killed on its timeout", async () => {
    writeFileSync(join(box, "hang"), "");
    const verdict = await runVeraPdf(join(box, "any.pdf"), 400);
    expect(verdict.passed).toBe(false);
    const dir = readFileSync(join(box, "dir"), "utf8").trim();
    expect(existsSync(dir)).toBe(false);
    expect(javaFolders()).toEqual([]);
  });
});

describe("the helpers", () => {
  it("makeJavaTempDir creates an owner-only folder", () => {
    const dir = tempDir.makeJavaTempDir();
    expect(statSync(dir).mode & 0o777).toBe(0o700);
    tempDir.removeJavaTempDir(dir);
    expect(existsSync(dir)).toBe(false);
  });

  it("removeJavaTempDir deletes nothing that is not one of these folders", () => {
    const other = join(box, "keep-me");
    mkdirSync(other);
    tempDir.removeJavaTempDir(other);
    tempDir.removeJavaTempDir(box);
    tempDir.removeJavaTempDir(null);
    expect(existsSync(other)).toBe(true);
  });

  it("javaOptionsWithTmpdir keeps other options and replaces an earlier tmpdir", () => {
    expect(tempDir.javaOptionsWithTmpdir("-Xmx768m -Djava.io.tmpdir=/tmp -Dx=1", "/a/b")).toBe(
      "-Xmx768m -Dx=1 -Djava.io.tmpdir=/a/b",
    );
    expect(tempDir.javaOptionsWithTmpdir(undefined, "/a/b")).toBe("-Djava.io.tmpdir=/a/b");
  });

  it("the sweep deletes a folder a killed process left, once it is old enough", () => {
    const left = tempDir.makeJavaTempDir();
    writeFileSync(join(left, "tmp_pdf_file1.pdf"), "piece");
    const fresh = tempDir.makeJavaTempDir();
    const old = new Date(Date.now() - 60 * 60 * 1000);
    utimesSync(left, old, old);
    expect(tempDir.purgeAuditTempFiles(20 * 60 * 1000)).toBe(1);
    expect(existsSync(left)).toBe(false);
    expect(existsSync(fresh)).toBe(true);
    tempDir.removeJavaTempDir(fresh);
  });
});

describe("what was left in the shared temp directory by earlier versions", () => {
  it("deletes only the two shapes the Java tools wrote, and a log only when it is empty", () => {
    const shared = join(box, "shared");
    mkdirSync(shared);
    writeFileSync(join(shared, "tmp_pdf_file1234567.pdf"), "piece of a document");
    writeFileSync(join(shared, "tmp_pdf_file.pdf"), "piece of a document");
    writeFileSync(join(shared, "logs42.log"), "");
    writeFileSync(join(shared, "logs43.log"), "another program's log");
    writeFileSync(join(shared, "report.pdf"), "someone else's file");
    writeFileSync(join(shared, "tmp_pdf_file1.pdf.bak"), "not ours");
    mkdirSync(join(shared, "tmp_pdf_file9.pdf.d"));
    expect(tempDir.purgeLegacyJavaTempFiles(shared)).toBe(3);
    expect(readdirSync(shared).sort()).toEqual([
      "logs43.log",
      "report.pdf",
      "tmp_pdf_file1.pdf.bak",
      "tmp_pdf_file9.pdf.d",
    ]);
    expect(tempDir.purgeLegacyJavaTempFiles(join(box, "no-such-directory"))).toBe(0);
  });
});

describe("the repair worker", () => {
  it("gives OpenDataLoader's JVM a folder of its own and removes it on every way out", () => {
    const src = readFileSync(join(__dirname, "../jobs/remediate.ts"), "utf8");
    expect(src).toContain("const javaTmp = setupJavaTempDir();");
    // input missing, the master kill timer, and the finally block
    expect(src.match(/removeJavaTempDir\(javaTmp\)/g)).toHaveLength(3);
  });
});
