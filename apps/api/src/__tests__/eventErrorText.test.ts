/**
 * Error text stored in a remediation event carries no server path and is
 * bounded (data-retention review 2026-11-30). The policy says the event log
 * holds paths only as hashes; a failed command's raw message broke that.
 */
import { execFile } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { REMEDIATION } from "#config";
import { EVENT_MESSAGE_MAX_CHARS, eventErrorText } from "../services/remediationEvents.js";

const run = promisify(execFile);

describe("eventErrorText", () => {
  it("a REAL failed command's message loses its absolute paths", async () => {
    const dir = path.join(path.resolve(REMEDIATION.OUTPUT_DIR), "0000-job", "work");
    const input = path.join(dir, "input.pdf");
    let err: unknown;
    try {
      await run("ls", [input]);
    } catch (e) {
      err = e;
    }
    expect((err as Error).message).toContain(dir); // the raw message does carry it
    const text = eventErrorText(err);
    expect(text).not.toContain(dir);
    expect(text).not.toContain(path.resolve(REMEDIATION.OUTPUT_DIR));
    expect(text).toContain("input.pdf");
  });

  it("strips home, temp and working-directory paths, with or without spaces", () => {
    const samples = [
      path.join(os.homedir(), "audit.icjia.app", "apps", "api", "data", "x.pdf"),
      path.join(os.tmpdir(), "file-audit-tmp", "abc.pdf"),
      path.join(process.cwd(), "src", "jobs", "remediate.ts"),
      "/Volumes/My Drive/site folder/apps/api/data/remediation/j/work/normalized.pdf",
    ];
    for (const p of samples.slice(0, 3)) {
      const text = eventErrorText(new Error(`ENOENT: no such file or directory, open '${p}'`));
      expect(text).not.toContain(path.dirname(p));
      expect(text).toContain(path.basename(p));
    }
    const spaced = eventErrorText(new Error(`open '${samples[3]}'`));
    expect(spaced).not.toContain("apps/api");
    expect(spaced).toContain("normalized.pdf");
  });

  it("is one line and stops at the limit", () => {
    const text = eventErrorText(new Error(`line one\n${"w ".repeat(2000)}`));
    expect(text).not.toMatch(/\n/);
    expect(text.length).toBeLessThanOrEqual(EVENT_MESSAGE_MAX_CHARS);
  });

  it("leaves ordinary text alone and never throws on a non-error", () => {
    expect(eventErrorText(new Error("qpdf JSON had no objects"))).toBe("qpdf JSON had no objects");
    expect(eventErrorText(undefined)).toBe("unknown error");
    expect(eventErrorText("plain")).toBe("plain");
  });
});
