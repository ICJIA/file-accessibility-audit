/**
 * Isolation of the programs that open documents (2026-12-23), for real: each
 * test runs a program through it and tries to do what a hijacked document
 * reader would. Linux with bubblewrap only; CI requires it.
 *
 * The rules that need no Linux are in sandboxRules.test.ts.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const { box } = vi.hoisted(() => {
  const box = `${process.env.TMPDIR ?? "/tmp"}/sandbox-test-${process.pid}-${Date.now()}`;
  process.env.REMEDIATION_VERAPDF_PATH = `${box}/verapdf/verapdf`;
  return { box };
});

import { buildChildSpawnEnv } from "@file-audit/analyzer/childSpawnEnv";
import { runPdfInWorker, defaultPdfRunLimits } from "@file-audit/analyzer/pdfRunner";
import { runOoxmlInWorker } from "@file-audit/analyzer/ooxmlRunner";
import { WATCHDOG_SOURCE } from "@file-audit/analyzer/pdfWorker";
import { BWRAP_PATH, sandboxState, sandboxed, probeSandbox } from "@file-audit/analyzer/sandbox";
import { launchCommand } from "../services/pageAuditor.js";
import { runVeraPdf } from "../services/veraPdf.js";
import { skipUnlessAvailable } from "./helpers/requiredTools.js";

const available = process.platform === "linux" && sandboxState() === "on";
const REPO = fileURLToPath(new URL("../../../../", import.meta.url));

/** Run JavaScript the way the PDF and Office workers are run. */
function inside(script: string, args: string[] = [], view = {}): { out: string; code: number } {
  const cmd = sandboxed(process.execPath, ["-e", script, ...args], { engine: true, ...view });
  expect(cmd.file).toBe(BWRAP_PATH);
  const r = spawnSync(cmd.file, cmd.args, { env: buildChildSpawnEnv(), encoding: "utf8" });
  return { out: r.stdout.trim() + r.stderr.trim(), code: r.status ?? -1 };
}

const commandLines = (): string[] =>
  readdirSync("/proc")
    .filter((n) => /^\d+$/.test(n))
    .map((n) => {
      try {
        return readFileSync(`/proc/${n}/cmdline`, "utf8").replace(/\0/g, " ");
      } catch {
        return "";
      }
    });

async function until(check: () => boolean, ms = 5000): Promise<boolean> {
  for (const end = Date.now() + ms; Date.now() < end;) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return check();
}

describe.skipIf(skipUnlessAvailable("bwrap", available))("a program that opens a document", () => {
  let secret = "";
  let server: http.Server;
  let port = 0;

  beforeAll(async () => {
    mkdirSync(path.join(box, "verapdf"), { recursive: true });
    secret = path.join(box, "audit.db");
    writeFileSync(secret, "every report");
    server = http.createServer((_req, res) => res.end("reached"));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => {
    server?.close();
    rmSync(box, { recursive: true, force: true });
  });

  it("cannot see the database, settings, other sites or the accounts", () => {
    const hidden = [
      secret,
      path.join(REPO, "apps"),
      path.join(REPO, "logs"),
      path.join(REPO, ".git"),
      "/etc/environment",
      "/etc/passwd",
      "/var",
      "/root",
      "/run",
    ];
    // Real on this machine, or the test would prove nothing.
    expect(hidden.filter((p) => existsSync(p)).length).toBeGreaterThan(5);
    const { out } = inside(
      `const fs=require("fs");console.log(JSON.stringify(process.argv.slice(1).filter(p=>fs.existsSync(p))))`,
      hidden,
    );
    expect(out).toBe("[]");
  });

  it("finds an empty home folder", () => {
    const { out } = inside(
      `const fs=require("fs");let n=0;try{n=fs.readdirSync(process.argv[1]).filter(f=>!process.argv[2].includes(f)&&!process.execPath.includes(f)).length}catch{}console.log(n)`,
      [homedir(), REPO],
    );
    expect(out).toBe("0");
  });

  it("cannot reach the network, not even this machine's own services", async () => {
    const script = `require("http").get("http://127.0.0.1:"+process.argv[1],r=>r.on("data",d=>console.log(String(d)))).on("error",e=>console.log("refused"))`;
    // Asynchronous: the server answers from this very process.
    const run = (view: object): Promise<string> =>
      new Promise((resolve) => {
        const cmd = sandboxed(process.execPath, ["-e", script, String(port)], {
          engine: true,
          ...view,
        });
        const child = spawn(cmd.file, cmd.args, { env: buildChildSpawnEnv() });
        let out = "";
        child.stdout.on("data", (d) => (out += d));
        child.on("close", () => resolve(out.trim()));
      });
    expect(await run({})).toBe("refused");
    // The control: the same program with the network left on does reach it.
    expect(await run({ network: true })).toBe("reached");
  });

  it("cannot write to the checker's own code, or anywhere but its private /tmp", () => {
    const { out } = inside(
      `const fs=require("fs");const r=process.argv.slice(1).map(p=>{try{fs.writeFileSync(p,"x");return "wrote"}catch(e){return e.code}});console.log(r.join())`,
      [path.join(REPO, "packages/planted.ts"), "/usr/planted", "/planted", "/tmp/note"],
    );
    expect(out).toMatch(/^E(ROFS|ACCES),E(ROFS|ACCES),EROFS,wrote$/);
    expect(existsSync("/tmp/note")).toBe(false);
    expect(existsSync(path.join(REPO, "packages/planted.ts"))).toBe(false);
  });

  it("cannot fill the machine's memory through /tmp", () => {
    const { out } = inside(
      `const fs=require("fs");const f=fs.openSync("/tmp/big","w");const b=Buffer.alloc(16*1048576);let n=0;try{for(;n<64;n++)fs.writeSync(f,b)}catch(e){console.log(e.code,n*16<=336)}`,
    );
    expect(out).toBe("ENOSPC true");
  });

  it("cannot see or signal another process", () => {
    const { out } = inside(
      `const fs=require("fs");let k;try{process.kill(Number(process.argv[1]),0);k="found"}catch(e){k=e.code}console.log(fs.readdirSync("/proc").filter(n=>/^\\d+$/.test(n)).length<=3,k)`,
      [String(process.pid)],
    );
    expect(out).toBe("true ESRCH");
  });

  it("works right now, by a fresh test", async () => {
    expect(await probeSandbox()).toBe("on");
  });

  describe("WIRING", () => {
    // Enough of a PDF to be opened: one page with one word on it.
    const pdf = Buffer.from(
      "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
        "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>endobj\n" +
        "4 0 obj<</Length 36>>stream\nBT /F 12 Tf 20 100 Td (Hello) Tj ET  \nendstream endobj\n" +
        "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R/Size 6>>\n%%EOF",
    );

    it("a PDF is read inside it, by qpdf and pdf.js, and gets its result", async () => {
      let line = "";
      const result = await runPdfInWorker(pdf, defaultPdfRunLimits(), (pid) => {
        // Between fork and exec it is still a copy of this process.
        void until(() => {
          try {
            line = readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ");
          } catch {}
          return line.startsWith(BWRAP_PATH);
        });
      });
      expect(line.startsWith(BWRAP_PATH)).toBe(true);
      expect(line).toContain("--unshare-net");
      expect(result.pageCount).toBe(1);
      // qpdf was heard from: without it nothing about the tags is assessed.
      expect(result.scoring.categories.find((c) => c.id === "reading_order")!.score).toBe(0);
      expect(result.scoring.warnings).toEqual([]);
    }, 30_000);

    it("a Word file is read inside it", async () => {
      // Not a Word file at all: the answer must be the parser's own, sent
      // back over the message channel, not a failure to start.
      let seen = false;
      const run = runOoxmlInWorker("docx", Buffer.from("not a zip"), 30_000).catch((e) => e);
      await until(() => {
        seen ||= commandLines().some(
          (l) => l.startsWith(BWRAP_PATH) && l.includes("ooxmlWorker.ts"),
        );
        return seen;
      });
      expect((await run).code).toBe("DOCX_PARSE_FAILED");
      expect(seen).toBe(true);
    }, 30_000);

    it("a PDF stopped at its time limit leaves nothing running", async () => {
      let pid = 0;
      const err = await runPdfInWorker(pdf, { ...defaultPdfRunLimits(), qpdfPhaseMs: 150 }, (p) => {
        pid = p;
      }).catch((e) => e);
      expect(err.code).toBe("ETIMEDOUT");
      expect(await until(() => !existsSync(`/proc/${pid}`))).toBe(true);
    }, 30_000);

    it("one killed for its memory use is reported as that, not as a fault", async () => {
      const err = await runPdfInWorker(pdf, {
        ...defaultPdfRunLimits(),
        maxRssBytes: 1024 * 1024,
      }).catch((e) => e);
      // The watchdog looks four times a second; a fast machine may finish.
      if (err instanceof Error) expect((err as { code?: string }).code).toBe("PDF_RESOURCE_LIMIT");
      const word = await runOoxmlInWorker("docx", Buffer.from("not a zip"), 30_000, 1).catch(
        (e) => e,
      );
      expect(["OOXML_RESOURCE_LIMIT", "DOCX_PARSE_FAILED"]).toContain(word.code);
    }, 30_000);

    it("veraPDF sees the one document, not the ones beside it, and no network", async () => {
      const doc = path.join(box, "mine.pdf");
      writeFileSync(doc, pdf);
      writeFileSync(path.join(box, "someone-elses.pdf"), pdf);
      const fake = path.join(box, "verapdf", "verapdf");
      // Answers in veraPDF's format; the profile's name carries what it found.
      writeFileSync(
        fake,
        [
          "#!/bin/bash",
          `seen=$(ls ${box} | tr '\\n' ' ')`,
          'for a in "$@"; do f="$a"; done',
          '[ -s "$f" ] && seen="$seen| document"',
          '[ -e /etc/environment ] && seen="$seen| settings"',
          "grep -qv 'lo:\\||' /proc/net/dev && seen=\"$seen| network\"",
          'dir=$(printf "%s\\n" $JAVA_TOOL_OPTIONS | sed -n "s/^-Djava.io.tmpdir=//p")',
          'echo x > "$dir/piece" && seen="$seen| scratch"',
          'echo "{\\"jobs\\":[{\\"validationResult\\":{\\"isCompliant\\":true,\\"profileName\\":\\"$seen\\"}}]}"',
        ].join("\n") + "\n",
      );
      chmodSync(fake, 0o755);
      const verdict = await runVeraPdf(doc);
      expect(verdict.profile).toBe("mine.pdf verapdf | document| scratch");
    }, 30_000);
  });

  it("the page audit's browser is started inside it, with the network and only its own profile", async () => {
    const profile = path.join(box, "chromium-profile");
    mkdirSync(profile);
    const { executablePath, args, ignoreDefaultArgs } = await launchCommand(
      ["--no-sandbox"],
      profile,
    );
    expect(executablePath).toBe(BWRAP_PATH);
    expect(ignoreDefaultArgs).toBe(true);
    const own = args!.slice(0, args!.indexOf("--"));
    expect(own).not.toContain("--unshare-net");
    expect(own.flatMap((a, i) => (a === "--bind" ? [own[i + 1]] : []))).toEqual([profile]);
    // The browser's own arguments come after its name, or it would not start.
    expect(args!.slice(own.length + 2)).toContain(`--user-data-dir=${profile}`);

    // And it is a browser that works: started for real, it draws a page.
    const puppeteer = (await import("puppeteer")).default;
    const browser = await puppeteer.launch({
      headless: true,
      pipe: true,
      userDataDir: profile,
      executablePath,
      args,
      ignoreDefaultArgs,
      // Set on GitHub's machines and by some login shells, naming a folder
      // that does not exist inside: Chrome crashed on it.
      env: { ...buildChildSpawnEnv(), XDG_CONFIG_HOME: path.join(box, "config") },
    });
    try {
      const page = await browser.newPage();
      await page.setContent("<h1>Hello</h1>");
      expect(await page.$eval("h1", (h) => h.textContent)).toBe("Hello");
    } finally {
      await browser.close();
    }
  }, 60_000);

  it("dies with the process that started it", async () => {
    const mark = `mark-${process.pid}-${Date.now()}`;
    const cmd = sandboxed(process.execPath, ["-e", "setInterval(()=>{},1000)", mark], {
      engine: true,
    });
    // A parent that starts it and is then killed outright, as PM2 or the
    // kernel's out-of-memory killer would.
    const parent = spawn(
      process.execPath,
      [
        "-e",
        `require("child_process").spawn(${JSON.stringify(cmd.file)}, ${JSON.stringify(cmd.args)}, {detached:true,stdio:"ignore"});setInterval(()=>{},1000)`,
      ],
      { stdio: "ignore" },
    );
    const lines = () =>
      commandLines().filter((l) => l.includes(mark) && !l.includes("child_process"));
    // Wait for the program itself, not only for bubblewrap: a parent killed
    // while bubblewrap is still setting up leaves it running (its two
    // processes ask to die with their parent one after the other, 2026-12-23).
    // The next test is what ends such a program.
    expect(await until(() => lines().some((l) => l.startsWith(process.execPath)), 10_000)).toBe(
      true,
    );
    await new Promise((r) => setTimeout(r, 250));
    parent.kill("SIGKILL");
    expect(await until(() => lines().length === 0, 10_000)).toBe(true);
  }, 30_000);

  it("a worker left behind is ended by its own watchdog", async () => {
    // Inside, the parent is always process 1, so the watchdog cannot see that
    // the API is gone. Its deadline is what bounds a worker left behind.
    const data = { parentPid: 1, maxRssBytes: 2 ** 40, hardDeadlineMs: 1000 };
    const program = `
      const { Worker } = require("node:worker_threads");
      if (process.ppid !== 1) process.exit(7);
      new Worker(${JSON.stringify(WATCHDOG_SOURCE)}, { eval: true, workerData: ${JSON.stringify(data)} });
      setInterval(() => {}, 1000);`;
    const cmd = sandboxed(process.execPath, ["-e", program], { engine: true });
    const child = spawn(cmd.file, cmd.args, { stdio: "ignore", detached: true });
    const code = await new Promise((r) => child.once("exit", (c, sig) => r(c ?? sig)));
    expect(code).toBe(137);
  }, 20_000);

  it("the deploy check's own test agrees", () => {
    // rebuild.sh asks with a shorter command; it must not say "not working"
    // on a server where this works.
    const line = readFileSync(path.join(REPO, "rebuild.sh"), "utf8").match(
      /elif (\/usr\/bin\/bwrap .+?) 2>\/dev\/null; then/,
    );
    expect(() => execFileSync("bash", ["-c", line![1]!])).not.toThrow();
  });
});
