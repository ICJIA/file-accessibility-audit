/**
 * Detached worker for a single remediation job. Spawned by the
 * /api/remediate route with `tsx src/jobs/remediate.ts <jobId>`. The
 * API does not wait for this process — status updates flow through the
 * `remediation_jobs` and `remediation_events` tables, which the
 * frontend polls.
 *
 * Pipeline (see docs/archive/pdf-remediation-integration-plan.md):
 *   preparing  → qpdf normalize, delete input
 *   tagging    → ODL convert tagged-pdf, delete normalized
 *   validating → qpdf --check the output
 *   comparing  → re-audit, require score ≥ input
 *
 * Any failure (validation or comparison) marks the job failed and
 * removes the partial output. On EVERY exit that is not a success the job's
 * whole directory is deleted and verified (review 2026-11-12) — in the
 * finally block, and synchronously in the master kill timer, which SIGKILLs
 * the process group so `finally` never runs. A success keeps only the output
 * file. A worker killed from OUTSIDE (OOM killer, reboot) is covered by the
 * API's exit listener and the retention sweep.
 */
// FIRST, before anything else in the worker runs: the byte limit on this
// process's error output (see jobs/stderrCap.ts).
import "./stderrCap.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { promises as fs, existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { convert } from "@opendataloader/pdf";
import { REMEDIATION } from "#config";
import { analyzePDF } from "../services/pdfAnalyzer.js";
import {
  recordEvent,
  deleteAndVerify,
  purgeJobDir,
  eventErrorText,
} from "../services/remediationEvents.js";
import {
  getJob,
  getJobAuditPair,
  setComplete,
  setFailed,
  setOutputAudit,
  setRunning,
  setScores,
  setStep,
  setVeraPdfResult,
} from "../services/remediationJobs.js";
import { qpdfNormalize } from "../services/qpdfNormalize.js";
import { qpdfCommand } from "@file-audit/analyzer/qpdfService";
import {
  javaOptionsWithTmpdir,
  makeJavaTempDir,
  removeJavaTempDir,
} from "@file-audit/analyzer/tempDir";
import { keepVeraPdfInCallersGroup, runVeraPdf } from "../services/veraPdf.js";
import { veraPdfOutcome } from "./remediateVeraPdf.js";
import { killWorkerGroup } from "../services/workerGroup.js";
import {
  applyPdfDocMetadata,
  DOC_METADATA_FILE,
  parseDocMetadataRequest,
} from "../services/pdfDocMetadata.js";
import { remediationRegressions } from "./remediationGuard.js";

const execFileAsync = promisify(execFile);

const OUTPUT_ROOT = resolve(REMEDIATION.OUTPUT_DIR);

function jobPaths(jobId: string) {
  const jobDir = join(OUTPUT_ROOT, jobId);
  const workDir = join(jobDir, "work");
  return {
    jobDir,
    workDir,
    inputPath: join(workDir, "input.pdf"),
    normalizedPath: join(workDir, "normalized.pdf"),
    metadataRequestPath: join(workDir, DOC_METADATA_FILE),
    withMetadataPath: join(workDir, "with-metadata.pdf"),
    odlOutDir: join(workDir, "odl"),
    finalOutputPath: join(jobDir, "output.pdf"),
  };
}

/**
 * Configure JAVA_HOME / PATH inline so the JVM child spawned by
 * @opendataloader/pdf can find `java`. On Ubuntu with
 * `apt install openjdk-17-jre-headless`, `java` is on PATH already
 * and JAVA_PATH stays null.
 */
function setupJavaEnv(): void {
  const javaPath = REMEDIATION.JAVA_PATH;
  if (!javaPath) return;
  const javaBinDir = dirname(javaPath);
  const javaHome = dirname(javaBinDir); // .../bin/java → .../bin → ...
  if (!process.env.PATH?.includes(javaBinDir)) {
    process.env.PATH = `${javaBinDir}:${process.env.PATH ?? ""}`;
  }
  if (!process.env.JAVA_HOME) {
    process.env.JAVA_HOME = javaHome;
  }
  // Cap JVM heap as a safety rail against runaway documents
  const heapFlag = `-Xmx${REMEDIATION.JVM_HEAP_MB}m`;
  if (!(process.env.JAVA_TOOL_OPTIONS ?? "").includes(heapFlag)) {
    process.env.JAVA_TOOL_OPTIONS = `${process.env.JAVA_TOOL_OPTIONS ?? ""} ${heapFlag}`.trim();
  }
}

/**
 * OpenDataLoader's JVM is started by a library call (`convert`) that takes no
 * environment, so it reads this process's. Point its `java.io.tmpdir` at a
 * folder of this job's own inside the service's owner-only temp directory:
 * left alone, the JVM writes pieces of the document to the shared system temp
 * directory (tempDir.ts, 2026-12-04). veraPDF runs get their own folder each
 * (services/veraPdf.ts). Returns the folder, to be deleted when the job ends.
 */
function setupJavaTempDir(): string | null {
  try {
    const dir = makeJavaTempDir();
    process.env.JAVA_TOOL_OPTIONS = javaOptionsWithTmpdir(process.env.JAVA_TOOL_OPTIONS, dir);
    return dir;
  } catch {
    return null;
  }
}

// qpdf normalization lives in services/qpdfNormalize.ts — it treats qpdf
// exit 3 (repaired recoverable damage, valid output written) as success,
// matching the audit's exit-3 recovery. Damaged-but-recoverable PDFs are
// the primary remediation input and must not fail at step 1.

async function qpdfCheckPasses(path: string): Promise<{
  ok: boolean;
  reason?: string;
}> {
  try {
    const cmd = qpdfCommand(["--check", path], { bin: "qpdf" });
    const { stdout, stderr } = await execFileAsync(cmd.file, cmd.args, {
      maxBuffer: 8 * 1024 * 1024,
      timeout: REMEDIATION.WORKER_TIMEOUT_MS,
    });
    const combined = `${stdout}\n${stderr}`;
    if (/operation succeeded with warnings/i.test(combined)) {
      return { ok: false, reason: extractReason(combined) };
    }
    return { ok: true };
  } catch (e) {
    // Never the raw message: it is "Command failed: … <absolute path>" and
    // ends up in the job's failure reason and an event (eventErrorText).
    return { ok: false, reason: eventErrorText(e) };
  }
}

function extractReason(qpdfOutput: string): string {
  if (/xref not found/i.test(qpdfOutput)) return "xref damage";
  if (/Invalid object stream/i.test(qpdfOutput)) return "invalid object stream";
  if (/file is damaged/i.test(qpdfOutput)) return "file damaged";
  return "qpdf reported warnings";
}

async function cleanScratch(workDir: string): Promise<void> {
  try {
    await fs.rm(workDir, { recursive: true, force: true });
  } catch {
    // best effort
  }
}

export async function runRemediationJob(jobId: string): Promise<void> {
  const job = getJob(jobId);
  if (!job) {
    throw new Error(`remediation job ${jobId} not found`);
  }
  if (job.status !== "pending") {
    throw new Error(`remediation job ${jobId} is ${job.status}; expected pending`);
  }

  setupJavaEnv();
  const javaTmp = setupJavaTempDir();
  const paths = jobPaths(jobId);

  if (!existsSync(paths.inputPath)) {
    setFailed(jobId, "input file missing at job start");
    recordEvent(jobId, "error", {
      error_type: "input_missing",
      message: "expected input file not present in scratch dir",
    });
    purgeJobDir(jobId, paths.jobDir, "cleanup");
    removeJavaTempDir(javaTmp);
    return;
  }

  // Master wall-clock cap for the whole pipeline. WORKER_TIMEOUT_MS was
  // previously defined but never enforced: per-step execFile timeouts cover
  // qpdf/veraPDF, but OpenDataLoader's JVM (convert(), no timeout option) and
  // any wedged child could otherwise run forever. The worker is spawned
  // `detached`, so it is its own process-group leader — killing the negative
  // PID takes down the worker AND every descendant (the JVM, any qpdf child)
  // in one shot. We record the failure to the DB (synchronous better-sqlite3
  // write) before the kill so the UI shows a clean "timed out" outcome.
  //
  // ORDER (review 2026-11-12, second pass). This used to mark the job failed,
  // then SIGKILL the group including itself. Two things went wrong with that:
  // the row turned terminal — freeing its slot — while the JVM was still
  // alive, and nothing could be deleted reliably, because a JVM that outlives
  // a purge writes the document straight back. Now:
  //   1. SIGKILL every OTHER member of the group and wait until none is left;
  //   2. delete and verify the job directory (nothing can re-create it now);
  //   3. mark the job failed — the transition that releases the slot;
  //   4. exit.
  // If the children cannot be confirmed dead, steps 2–3 are skipped: the row
  // stays `running`, the group is SIGKILLed wholesale as before, and the API's
  // exit handler / reconcile / sweep finish the job once the group is gone.
  const killTimer = setTimeout(() => {
    try {
      recordEvent(jobId, "error", {
        error_type: "worker_timeout",
        message: `pipeline exceeded ${REMEDIATION.WORKER_TIMEOUT_MS}ms budget`,
      });
    } catch {
      // best effort
    }
    let childrenGone: boolean;
    try {
      childrenGone = killWorkerGroup(
        { jobId, pid: process.pid, startedAt: job.startedAt },
        { exceptPid: process.pid },
      );
    } catch {
      childrenGone = false;
    }
    if (childrenGone) {
      removeJavaTempDir(javaTmp);
      try {
        purgeJobDir(jobId, paths.jobDir, "cleanup");
      } catch {
        // best effort — the sweep deletes a failed job's directory too
      }
      try {
        setFailed(jobId, "auto-remediation timed out");
      } catch {
        // the stuck-job sweep will fail it
      }
      process.exit(1);
      return;
    }
    try {
      // Last resort: take the whole group down, this process included.
      process.kill(-process.pid, "SIGKILL");
    } catch {
      process.exit(1);
    }
  }, REMEDIATION.WORKER_TIMEOUT_MS);
  // Don't let the timer itself keep the event loop alive.
  if (typeof killTimer.unref === "function") killTimer.unref();

  setRunning(jobId);
  recordEvent(jobId, "processing_started");

  try {
    // 1. Preparing: qpdf normalize
    setStep(jobId, "preparing", 10);
    const normalizeStart = Date.now();
    let normalizeRepaired = false;
    try {
      const normalized = await qpdfNormalize(
        paths.inputPath,
        paths.normalizedPath,
        REMEDIATION.WORKER_TIMEOUT_MS,
      );
      normalizeRepaired = normalized.repairedWithWarnings;
    } catch (e) {
      recordEvent(jobId, "error", {
        error_type: "qpdf_normalize_failed",
        message: eventErrorText(e),
      });
      setFailed(jobId, "qpdf normalization failed");
      return;
    }
    recordEvent(jobId, "normalize_complete", {
      duration_ms: Date.now() - normalizeStart,
      repaired_with_warnings: normalizeRepaired,
    });

    // Delete the original input now that we have a normalized copy
    await deleteAndVerify(jobId, paths.inputPath, "cleanup");
    recordEvent(jobId, "input_deleted", { stage: "after_normalize" });

    // 2. Tagging: ODL convert
    setStep(jobId, "tagging", 35);
    const tagStart = Date.now();
    await fs.mkdir(paths.odlOutDir, { recursive: true, mode: 0o700 });
    try {
      await convert(paths.normalizedPath, {
        outputDir: paths.odlOutDir,
        format: "tagged-pdf",
        quiet: true,
      });
    } catch (e) {
      recordEvent(jobId, "error", {
        error_type: "odl_convert_failed",
        message: eventErrorText(e),
      });
      setFailed(jobId, "OpenDataLoader tagging failed");
      return;
    }
    const odlFiles = readdirSync(paths.odlOutDir).filter((f) => f.toLowerCase().endsWith(".pdf"));
    if (odlFiles.length === 0) {
      recordEvent(jobId, "error", {
        error_type: "odl_no_output",
        message: "ODL produced no tagged PDF",
      });
      setFailed(jobId, "OpenDataLoader produced no output");
      return;
    }
    let taggedPath = join(paths.odlOutDir, odlFiles[0]!);
    // OpenDataLoader is a library call, so the operating system's file-size
    // limit that holds qpdf cannot be put on it; its output is measured the
    // moment it exists instead (REMEDIATION.MAX_WORKING_FILE_MB).
    const taggedBytes = (await fs.stat(taggedPath)).size;
    if (taggedBytes > REMEDIATION.MAX_WORKING_FILE_MB * 1024 * 1024) {
      recordEvent(jobId, "error", {
        error_type: "working_file_too_large",
        size_bytes: taggedBytes,
        message: "the tagged file is larger than a remediation step may write",
      });
      setFailed(jobId, "the repaired file would be larger than the checker allows");
      return;
    }
    recordEvent(jobId, "tagging_complete", {
      duration_ms: Date.now() - tagStart,
    });

    // Delete the intermediate normalized PDF
    await deleteAndVerify(jobId, paths.normalizedPath, "cleanup");
    recordEvent(jobId, "intermediate_deleted", {
      stage: "after_tagging",
    });

    // 2b. Metadata (user decision 2026-11-18): the title and language the
    //     person supplied, plus "show the title". Auto-tagging never sets
    //     these, and they are the most common failure. One copy on disk at a
    //     time: the tagged file is deleted (and verified) once the copy with
    //     metadata exists. A failure here fails the job — a step the person
    //     asked for must not be skipped silently.
    setStep(jobId, "tagging", 60);
    try {
      let request = { title: null as string | null, language: null as string | null };
      if (existsSync(paths.metadataRequestPath)) {
        const raw = JSON.parse(await fs.readFile(paths.metadataRequestPath, "utf8")) as {
          title?: unknown;
          language?: unknown;
        };
        const parsed = parseDocMetadataRequest(raw.title, raw.language);
        if (!("error" in parsed)) request = parsed;
        await fs.rm(paths.metadataRequestPath, { force: true });
      }
      const applied = await applyPdfDocMetadata(taggedPath, paths.withMetadataPath, request);
      await deleteAndVerify(jobId, taggedPath, "cleanup");
      taggedPath = paths.withMetadataPath;
      recordEvent(jobId, "metadata_applied", {
        title_set: applied.titleSet,
        language_set: applied.languageSet,
        display_doc_title_set: applied.displayDocTitleSet,
        xmp_title_untouched: true,
      });
    } catch (e) {
      recordEvent(jobId, "error", {
        error_type: "metadata_failed",
        message: eventErrorText(e),
      });
      setFailed(jobId, "setting the title and language failed");
      return;
    }

    // 3. Validating: qpdf --check the output
    setStep(jobId, "validating", 70);
    const validity = await qpdfCheckPasses(taggedPath);
    if (!validity.ok) {
      recordEvent(jobId, "validation_failed", {
        reason: validity.reason ?? "unknown",
      });
      await deleteAndVerify(jobId, taggedPath, "cleanup");
      setFailed(jobId, `output failed validity check: ${validity.reason}`);
      return;
    }
    recordEvent(jobId, "validation_passed");

    // 3b. veraPDF PDF/UA-1 conformance check (optional — only if
    //     VERAPDF_PATH is configured). Result is informational, not
    //     blocking: even if veraPDF reports non-conformance, the
    //     remediated PDF is still served. The receipt + disclaimer
    //     surface the verdict honestly.
    try {
      const vera = await runVeraPdf(taggedPath);
      // Three states, not two: an errored run has NO verdict and must not be
      // stored or announced as a failure (see remediateVeraPdf.ts).
      const outcome = veraPdfOutcome(vera);
      setVeraPdfResult(jobId, vera.available, outcome.passed, JSON.stringify(vera));
      if (outcome.event === "verapdf_unavailable") {
        recordEvent(jobId, "verapdf_unavailable", {
          reason: "VERAPDF_PATH not configured — skipping PDF/UA conformance check",
        });
      } else if (outcome.event === "verapdf_error") {
        recordEvent(jobId, "verapdf_error", {
          profile: vera.profile,
          error: vera.error ?? "unknown",
        });
      } else {
        recordEvent(jobId, outcome.event, {
          profile: vera.profile,
          failure_count: vera.totalFailureCount,
          top_failures: vera.failures.slice(0, 5).map((f) => f.ruleId),
        });
      }
    } catch (e) {
      recordEvent(jobId, "error", {
        error_type: "verapdf_threw",
        message: eventErrorText(e),
      });
      setVeraPdfResult(
        jobId,
        false,
        false,
        JSON.stringify({
          available: false,
          passed: false,
          profile: "ua1",
          failures: [],
          totalFailureCount: 0,
          error: (e as Error).message,
        }),
      );
    }

    // 4. Comparing: re-audit and require score ≥ input
    setStep(jobId, "comparing", 90);
    let inputScore: number;
    let outputScore: number;
    let outputAudit: Awaited<ReturnType<typeof analyzePDF>>;
    try {
      // We deleted the original input — re-audit by reading from the
      // tagged output. The input score and the full input audit JSON
      // are already on the job row from the API's pre-flight audit.
      inputScore = job.inputScore ?? 0;
      const outputBuf = await fs.readFile(taggedPath);
      outputAudit = await analyzePDF(outputBuf, `${job.inputFilename} (remediated)`);
      outputScore = outputAudit.overallScore;
      // Persist the full output audit so the result page can render
      // category-level before/after without a second pass.
      setOutputAudit(jobId, JSON.stringify(outputAudit));
    } catch (e) {
      recordEvent(jobId, "error", {
        error_type: "reaudit_failed",
        message: eventErrorText(e),
      });
      await deleteAndVerify(jobId, taggedPath, "cleanup");
      setFailed(jobId, "re-audit of remediated output failed");
      return;
    }

    setScores(jobId, inputScore, outputScore, true);

    // Regression guard (user decision 2026-11-18): every category, and
    // every WCAG criterion — not only the total. See remediationGuard.ts.
    const regressions = remediationRegressions(getJobAuditPair(jobId).inputAudit, outputAudit);
    if (regressions.length > 0) {
      recordEvent(jobId, "validation_failed", {
        reason: "remediation made something worse",
        input_overall: inputScore,
        output_overall: outputScore,
        regressions,
      });
      await deleteAndVerify(jobId, taggedPath, "cleanup");
      setFailed(jobId, `auto-remediation made something worse: ${regressions.join("; ")}`);
      return;
    }

    // 5. Move tagged output to canonical location and finalize.
    // chmod 0600: the tagged file was written by the OpenDataLoader JVM
    // under the process umask, so without this the served output's mode is
    // whatever that happened to be — while § 9 of the data-retention policy
    // promises owner-only files. The 0700 job directory already gates
    // access; this makes the stated per-file guarantee true as well.
    await fs.rename(taggedPath, paths.finalOutputPath);
    await fs.chmod(paths.finalOutputPath, 0o600);
    recordEvent(jobId, "output_ready", {
      output_size_bytes: (await fs.stat(paths.finalOutputPath)).size,
      ttl_seconds: Math.floor(REMEDIATION.OUTPUT_TTL_MS / 1000),
      input_score: inputScore,
      output_score: outputScore,
    });
    setComplete(jobId, paths.finalOutputPath);
  } catch (e) {
    recordEvent(jobId, "error", {
      error_type: "unhandled_exception",
      message: eventErrorText(e),
    });
    setFailed(jobId, `worker crashed: ${eventErrorText(e)}`);
  } finally {
    // Pipeline finished within budget — disarm the master kill timer.
    clearTimeout(killTimer);
    removeJavaTempDir(javaTmp);
    // A completed job keeps exactly one thing on disk — its output, at
    // paths.finalOutputPath, outside workDir — so only the scratch dir goes.
    // Any other outcome keeps nothing: delete and verify the whole job
    // directory now, not at the next sweep.
    let completed = false;
    try {
      completed = getJob(jobId)?.status === "complete";
    } catch {
      // treat as not completed
    }
    if (completed) {
      await cleanScratch(paths.workDir);
    } else {
      try {
        purgeJobDir(jobId, paths.jobDir, "cleanup");
      } catch {
        await cleanScratch(paths.workDir);
      }
    }
  }
}

// Entry point when invoked as `tsx src/jobs/remediate.ts <jobId>`
const isMain =
  process.argv[1] &&
  (() => {
    try {
      return resolve(process.argv[1]) === resolve(import.meta.filename ?? "");
    } catch {
      return false;
    }
  })();

if (isMain) {
  // This process is killed as one group (its own timeout, the retention
  // sweep, the restart reconcile): veraPDF must stay inside that group.
  keepVeraPdfInCallersGroup();
  const jobId = process.argv[2];
  if (!jobId) {
    console.error("usage: tsx src/jobs/remediate.ts <jobId>");
    process.exit(2);
  }
  runRemediationJob(jobId).then(
    () => process.exit(0),
    (e) => {
      console.error(`remediation worker failed for ${jobId}:`, e);
      process.exit(1);
    },
  );
}
