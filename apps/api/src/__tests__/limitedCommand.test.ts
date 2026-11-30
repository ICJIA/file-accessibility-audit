/**
 * Red/blue review 2026-11-30, findings 3 and 4: qpdf ran with no memory
 * limit and no limit on the file it writes. Every qpdf call now starts under
 * operating-system limits. The file-size limit is exercised for real on any
 * platform; the address-space limit is exercised where the system supports
 * it (Linux — CI and production) and shown to be harmless where it does not.
 */
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ANALYSIS, REMEDIATION } from "#config";
import { limitedCommand, LIMIT_SHELL } from "@file-audit/analyzer/limitedCommand";
import { qpdfCommand, QPDF_BIN } from "@file-audit/analyzer/qpdfService";

const run = promisify(execFile);
let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "limited-cmd-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("limitedCommand", () => {
  it("arguments are positional parameters, never script text", async () => {
    const nasty = `a b; echo INJECTED > ${path.join(dir, "pwned")} #"'$(id)`;
    const cmd = limitedCommand("/bin/echo", [nasty, "second"], { addressSpaceMb: 4096 });
    expect(cmd.file).toBe(LIMIT_SHELL);
    expect(cmd.args[1]).not.toContain("INJECTED");
    const { stdout } = await run(cmd.file, cmd.args);
    expect(stdout.trim()).toBe(`${nasty} second`);
    expect(fs.existsSync(path.join(dir, "pwned"))).toBe(false);
  });

  it("the tool keeps its own exit status (callers read qpdf's 2 and 3)", async () => {
    const cmd = limitedCommand("/bin/sh", ["-c", "exit 3"], { addressSpaceMb: 4096 });
    await expect(run(cmd.file, cmd.args)).rejects.toMatchObject({ code: 3 });
  });

  it("a file past the size limit is stopped by the operating system", async () => {
    const out = path.join(dir, "big");
    const cmd = limitedCommand("/bin/dd", ["if=/dev/zero", `of=${out}`, "bs=1048576", "count=20"], {
      fileSizeMb: 2,
    });
    await expect(run(cmd.file, cmd.args)).rejects.toBeTruthy();
    expect(fs.statSync(out).size).toBeLessThanOrEqual(2 * 1024 * 1024);
  });

  it.runIf(process.platform === "linux")(
    "Linux: a process asking for more memory than the limit fails instead of getting it",
    async () => {
      const cmd = limitedCommand(
        process.execPath,
        ["-e", "const b = Buffer.alloc(1024 * 1024 * 1024, 1); console.log(b.length)"],
        { addressSpaceMb: 700 },
      );
      await expect(run(cmd.file, cmd.args)).rejects.toBeTruthy();
    },
  );

  it("Windows, or no limits: the command is returned unchanged", () => {
    expect(limitedCommand("qpdf", ["--json", "x"], { addressSpaceMb: 100 }, "win32")).toEqual({
      file: "qpdf",
      args: ["--json", "x"],
    });
    expect(limitedCommand("qpdf", ["x"], {})).toEqual({ file: "qpdf", args: ["x"] });
  });
});

describe("every qpdf call is limited", () => {
  it("qpdfCommand carries the configured memory limit, and a file limit when asked", () => {
    const a = qpdfCommand(["--json", "f.pdf"]);
    expect(a.file).toBe(LIMIT_SHELL);
    expect(a.args[1]).toContain(`ulimit -v ${ANALYSIS.QPDF_MAX_ADDRESS_SPACE_MB * 1024}`);
    expect(a.args.slice(2)).toEqual([QPDF_BIN, "--json", "f.pdf"]);
    const b = qpdfCommand(["in", "out"], {
      bin: "qpdf",
      fileSizeMb: REMEDIATION.MAX_WORKING_FILE_MB,
    });
    expect(b.args[1]).toMatch(/ulimit -f \d+/);
  });

  it("no source file starts qpdf any other way", () => {
    const root = path.resolve(__dirname, "../../../..");
    const files = [
      "packages/analyzer/src/qpdfService.ts",
      "apps/api/src/services/qpdfNormalize.ts",
      "apps/api/src/services/pdfDocMetadata.ts",
      "apps/api/src/jobs/remediate.ts",
    ];
    for (const f of files) {
      const src = fs.readFileSync(path.join(root, f), "utf8");
      // The only direct uses left are the `qpdf --version` probes that find
      // the binary at startup (no document is involved).
      const direct = [
        ...src.matchAll(
          /execFile(?:Sync|Async)?\(\s*(?:"qpdf"|QPDF_BIN|"\/[^"]*qpdf")\s*,\s*\[([^\]]*)\]/g,
        ),
      ]
        .map((m) => m[1]!)
        .filter((args) => !args.includes("--version"));
      expect(direct, `${f} starts qpdf without limits`).toEqual([]);
    }
  });

  it("qpdf still works through the wrapper on a real PDF", () => {
    const pdf = path.resolve(__dirname, "fixtures/accessible.pdf");
    const cmd = qpdfCommand(["--check", pdf]);
    const out = execFileSync(cmd.file, cmd.args, { encoding: "utf8" });
    expect(out).toMatch(/No syntax or stream encoding errors|checking/i);
  });

  it("a PDF that normalizes past the working-file limit is stopped while it is being written", async () => {
    // 3,000 objects of 4 KB each, packed 1000:1 in object streams.
    const src = path.join(dir, "plain.pdf");
    const packed = path.join(dir, "packed.pdf");
    const out = path.join(dir, "normalized.pdf");
    // Every string is referenced from the catalog, or qpdf would drop it.
    const refs = Array.from({ length: 3000 }, (_, i) => `${i + 4} 0 R`).join(" ");
    const objs: string[] = [
      `<< /Type /Catalog /Pages 2 0 R /Extra [${refs}] >>`,
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>",
    ];
    for (let i = 0; i < 3000; i++) objs.push(`(${"A".repeat(4096)})`);
    let body = "%PDF-1.5\n";
    const offs: number[] = [];
    objs.forEach((o, i) => {
      offs[i] = body.length;
      body += `${i + 1} 0 obj\n${o}\nendobj\n`;
    });
    const xref = body.length;
    body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (const o of offs) body += `${String(o).padStart(10, "0")} 00000 n \n`;
    body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    fs.writeFileSync(src, body, "latin1");
    execFileSync(QPDF_BIN, ["--object-streams=generate", src, packed]);
    expect(fs.statSync(packed).size).toBeLessThan(200_000); // ~12 MB of strings in well under 200 KB

    const cmd = qpdfCommand(["--object-streams=disable", packed, out], { fileSizeMb: 2 });
    await expect(run(cmd.file, cmd.args)).rejects.toBeTruthy();
    expect(fs.existsSync(out) ? fs.statSync(out).size : 0).toBeLessThanOrEqual(2 * 1024 * 1024);
  });
});
