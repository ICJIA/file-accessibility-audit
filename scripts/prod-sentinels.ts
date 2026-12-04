/**
 * scripts/prod-sentinels.ts — ask the LIVE site three questions with known
 * answers, after every deploy.
 *
 *   pnpm prod-sentinels                      (against https://audit.icjia.app)
 *   SENTINEL_URL=http://localhost:5103 pnpm prod-sentinels
 *
 * WHY (2026-08-29): CI proves the CODE judges correctly; nothing proved the
 * DEPLOYED system still does — a deploy is code plus nginx plus PM2 plus
 * the box's qpdf and Chromium, and the v1.109 timeout bug lived entirely in
 * that gap. Three sentinel traps with designed answers, uploaded for real:
 *
 *   synthetic-02  the metadata-rich scan lie      -> must score exactly 0/F
 *   synthetic-03  hollow alt (the bug it caught)  -> census must read 1 of 3
 *   synthetic-100 the perfect hundredth           -> must score exactly 100/A
 *
 * Any other answer means the LIVE checker is not the one that passed CI.
 * Traps are regenerated locally first if absent (they are gitignored).
 * Three anonymous-tier uploads — well inside the rate limit.
 *
 * ADDED 2026-12-04, after an operations review listed what this did not look
 * at. Still three uploads, no more:
 *   - the third sentinel now goes through /api/analyze-job and its poll,
 *     which is the route the WEBSITE uses; the script had only ever used the
 *     synchronous route, so a fault in the job path was invisible to it;
 *   - that result is then saved and read back (POST and GET /api/reports),
 *     which proves the seal, the database write and the stored-report read.
 *     The same result always gets the same link, so this adds no rows after
 *     the first run on each engine version;
 *   - /status must not be reporting anything degraded;
 *   - the site's certificate must have more than CERT_MIN_DAYS left. Nothing
 *     else watched its expiry (the one in use on 2026-12-04 runs out on
 *     2027-01-06), and this script runs weekly from GitHub.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import tls from "node:tls";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONTROLS = path.join(ROOT, "controls");
const BASE = (process.env.SENTINEL_URL || "https://audit.icjia.app").replace(/\/$/, "");

/** Fewer days than this left on the certificate fails the run. */
const CERT_MIN_DAYS = 14;

interface Sentinel {
  file: string;
  check: (r: any) => string | null; // null = pass
}

const SENTINELS: Sentinel[] = [
  {
    file: "synthetic-02-scanned-lie.pdf",
    check: (r) =>
      r.overallScore === 0 && r.grade === "F"
        ? null
        : `expected 0/F, got ${r.overallScore}/${r.grade}`,
  },
  {
    file: "synthetic-03-hollow-alt.pdf",
    check: (r) => {
      const text = (r.categories ?? []).flatMap((c: any) => c.findings ?? []).join("\n");
      const m = text.match(/(\d+) of (\d+) image\(s\) have alternative text/);
      if (!m) return "no image census line in the live report";
      return m[1] === "1" && m[2] === "3" ? null : `census says ${m[0]}, expected 1 of 3`;
    },
  },
  {
    file: "synthetic-100-the-hundredth.pdf",
    check: (r) =>
      r.overallScore === 100 && r.grade === "A"
        ? null
        : `expected 100/A, got ${r.overallScore}/${r.grade}`,
  },
];

/** POST /api/analyze: the result, or a sentence saying what went wrong. */
async function analyzeNow(form: FormData): Promise<any | string> {
  const res = await fetch(`${BASE}/api/analyze`, { method: "POST", body: form });
  if (!res.ok) return `HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`;
  return res.json();
}

/** POST /api/analyze-job and poll it, as the website does. */
async function analyzeAsJob(form: FormData): Promise<any | string> {
  const start = await fetch(`${BASE}/api/analyze-job`, { method: "POST", body: form });
  if (start.status !== 202) {
    return `job not accepted: HTTP ${start.status}: ${(await start.text()).slice(0, 120)}`;
  }
  const { jobId, token } = (await start.json()) as { jobId: string; token: string };
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
    const poll = await fetch(`${BASE}/api/analyze-job/${jobId}?t=${encodeURIComponent(token)}`);
    if (poll.status === 429) continue;
    if (!poll.ok) return `job poll: HTTP ${poll.status}: ${(await poll.text()).slice(0, 120)}`;
    const body = (await poll.json()) as { result?: any; error?: { error?: string } };
    if (body.result) return body.result;
    if (body.error) return `job failed: ${String(body.error.error ?? "unknown").slice(0, 120)}`;
  }
  return "job did not finish in 3 minutes";
}

/** Save the last result and read it back. null = fine. */
async function reportRoundTrip(result: any): Promise<string | null> {
  if (!result) return "skip: no result to save (the job sentinel did not pass)";
  if (typeof result.seal !== "string") return "the live result carries no seal";
  const save = await fetch(`${BASE}/api/reports`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ report: result }),
  });
  if (save.status === 429) return "skip: the hourly limit on saved reports is used up here";
  if (!save.ok) return `saving: HTTP ${save.status}: ${(await save.text()).slice(0, 120)}`;
  const { id } = (await save.json()) as { id: string };
  const read = await fetch(`${BASE}/api/reports/${id}`);
  if (!read.ok) return `reading it back: HTTP ${read.status}`;
  const stored = (await read.json()) as { report?: { overallScore?: number; grade?: string } };
  if (
    stored.report?.overallScore !== result.overallScore ||
    stored.report?.grade !== result.grade
  ) {
    return `stored report reads ${stored.report?.overallScore}/${stored.report?.grade}, saved ${result.overallScore}/${result.grade}`;
  }
  return null;
}

/** /status must not name anything degraded. */
async function statusIsClean(): Promise<string | null> {
  const res = await fetch(`${BASE}/api/status`);
  if (!res.ok) return `HTTP ${res.status}`;
  const body = (await res.json()) as { status?: string; degraded?: string[]; version?: string };
  const degraded = body.degraded ?? [];
  if (body.status !== "ok" || degraded.length > 0) {
    return `status "${body.status}", degraded: ${degraded.join(", ") || "(none named)"}`;
  }
  return `ok: v${body.version ?? "?"}`;
}

/** Days left on the site's certificate. Skipped for a plain-http target. */
function certificateDays(): Promise<string | null> {
  const url = new URL(BASE);
  if (url.protocol !== "https:") return Promise.resolve("skip: not an https address");
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: url.hostname, port: Number(url.port) || 443, servername: url.hostname },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        const until = new Date(cert.valid_to).getTime();
        if (!Number.isFinite(until)) return resolve("could not read the certificate's end date");
        const days = Math.floor((until - Date.now()) / 86_400_000);
        resolve(
          days > CERT_MIN_DAYS
            ? `ok: ${days} days (until ${cert.valid_to})`
            : `only ${days} day(s) left (until ${cert.valid_to}) — renew it (docs/runbook.md § 7.1)`,
        );
      },
    );
    socket.setTimeout(15_000, () => {
      socket.destroy();
      resolve("no answer on port 443 within 15 s");
    });
    socket.on("error", (e) => resolve(`TLS: ${e.message}`));
  });
}

async function main() {
  if (!fs.existsSync(path.join(CONTROLS, SENTINELS[0].file))) {
    console.log("sentinel traps absent — regenerating the corpus first…");
    execSync("pnpm synthetic-controls", { cwd: ROOT, stdio: "ignore" });
  }

  let failures = 0;
  let lastResult: any = null;
  for (const s of SENTINELS) {
    const buf = fs.readFileSync(path.join(CONTROLS, s.file));
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buf)], { type: "application/pdf" }), s.file);
    const started = Date.now();
    let verdict: string;
    try {
      const viaJob = s === SENTINELS[SENTINELS.length - 1];
      const got = viaJob ? await analyzeAsJob(form) : await analyzeNow(form);
      if (typeof got === "string") {
        verdict = `FAIL  ${got}`;
        failures++;
      } else {
        const r = got;
        const problem = s.check(r);
        if (problem === null) {
          verdict = `PASS  ${String(r.overallScore).padStart(3)}/${r.grade}  (${((Date.now() - started) / 1000).toFixed(1)}s${viaJob ? ", as a job" : ""})`;
          if (viaJob) lastResult = r;
        } else {
          verdict = `FAIL  ${problem}`;
          failures++;
        }
      }
    } catch (e: any) {
      verdict = `FAIL  ${e?.message ?? e}`;
      failures++;
    }
    console.log(`${verdict.padEnd(48)} ${s.file}`);
  }
  // The rest uploads nothing.
  for (const [name, run] of [
    ["a saved report can be stored and read back", () => reportRoundTrip(lastResult)],
    ["/status reports nothing degraded", statusIsClean],
    [`the certificate has more than ${CERT_MIN_DAYS} days left`, certificateDays],
  ] as const) {
    let line: string;
    try {
      const problem = await run();
      if (problem === null || problem.startsWith("ok:")) {
        line = `PASS  ${problem ? problem.slice(3).trim() : ""}`;
      } else if (problem.startsWith("skip:")) {
        line = `SKIP  ${problem.slice(5).trim()}`;
      } else {
        line = `FAIL  ${problem}`;
        failures++;
      }
    } catch (e: any) {
      line = `FAIL  ${e?.message ?? e}`;
      failures++;
    }
    console.log(`${line.padEnd(48)} ${name}`);
  }

  console.log(
    failures === 0
      ? `\nTHE LIVE CHECKER AT ${BASE} STILL JUDGES CORRECTLY`
      : `\n${failures} SENTINEL(S) FAILED against ${BASE} — the deployed checker is not answering like the one that passed CI`,
  );
  process.exit(failures === 0 ? 0 : 1);
}
main();
