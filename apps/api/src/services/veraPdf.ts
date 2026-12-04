/**
 * Wrapper around the veraPDF CLI for PDF/UA-1 conformance validation.
 *
 * veraPDF (https://verapdf.org/) is the open-source validator maintained
 * by the PDF Association and Dual Lab. Used here to provide a technical
 * conformance check on the remediated output, surfaced in the UI as part
 * of the IITAA compliance disclaimer.
 *
 * Honest framing: veraPDF tells us the machine-checkable parts of
 * PDF/UA-1 conformance — tag presence, MarkInfo, structure tree depth,
 * etc. It cannot judge alt-text quality or whether the reading order
 * makes sense to a sighted reader. Those still require manual review.
 */
import { REMEDIATION } from "#config";
import { buildChildSpawnEnv } from "./childSpawnEnv.js";
import { execFileKillingGroup } from "./execGroup.js";
import {
  javaOptionsWithTmpdir,
  makeJavaTempDir,
  removeJavaTempDir,
} from "@file-audit/analyzer/tempDir";

export interface VeraPdfRuleFailure {
  ruleId: string;
  clause: string;
  description: string;
  count: number;
}

export interface VeraPdfVerdict {
  /** veraPDF binary was found and runnable */
  available: boolean;
  /** Output is PDF/UA-1 conformant per veraPDF (only meaningful when available=true) */
  passed: boolean;
  /** Conformance flavour checked, e.g. 'ua1' */
  profile: string;
  /** Failing rules with counts; truncated to top 20 for storage compactness */
  failures: VeraPdfRuleFailure[];
  /** Total failure count across all rules (before truncation) */
  totalFailureCount: number;
  /** Distinct failing rules before the 20-item truncation (optional for legacy/mocked verdicts). */
  distinctRuleCount?: number;
  /** Human-readable error if veraPDF itself errored out */
  error?: string;
}

/**
 * Whether veraPDF is started in a process group of its own (execGroup.ts).
 * True in the API process. The remediation worker turns it off: the worker
 * is killed as one group, and veraPDF must stay inside that group.
 */
let veraPdfOwnGroup = true;
export function keepVeraPdfInCallersGroup(): void {
  veraPdfOwnGroup = false;
}

/**
 * Run veraPDF against a PDF and return a structured verdict.
 * Never throws — returns `available: false` if veraPDF isn't installed
 * or any error happens. Callers should record the verdict regardless.
 */
export async function runVeraPdf(
  pdfPath: string,
  timeoutMs: number = REMEDIATION.VERAPDF_TIMEOUT_MS,
  // v1.94.0: a PDF 2.0 document declaring PDF/UA-2 is validated against the
  // ua2 profile instead of being mis-framed by ua1 rules. Callers detect the
  // declared part (see detectPdfUaFlavour in veraPdfBuffer.ts); default
  // stays ua1 — the remediation pipeline's outputs are UA-1 territory.
  flavour: "ua1" | "ua2" = "ua1",
  // v1.97.0: when set, run a validation-profile FILE (-p/--profile) instead
  // of a built-in flavour — used for the vendored WCAG 2.2 machine profile.
  // The profileFile's label is what the verdict falls back to when veraPDF's
  // own output names no profile.
  profileFile?: { path: string; label: string },
  // Kills the JVM when the audit this check belongs to has already failed
  // (see runVeraPdfChecksOnBuffer). An aborted run reports the same generic
  // "produced no output" verdict as any other failed invocation.
  signal?: AbortSignal,
): Promise<VeraPdfVerdict> {
  const bin = REMEDIATION.VERAPDF_PATH;
  const fallbackLabel = profileFile ? profileFile.label : flavour;
  if (!bin) {
    return {
      available: false,
      passed: false,
      profile: fallbackLabel,
      failures: [],
      totalFailureCount: 0,
      distinctRuleCount: 0,
    };
  }

  let stdout: string;
  let exitWasError = false;
  // veraPDF writes pieces of the document it is checking to java.io.tmpdir.
  // Give this run a folder of its own, inside the service's owner-only temp
  // directory, and delete it whatever happens (tempDir.ts, 2026-12-04).
  let javaTmp: string | null = null;
  try {
    javaTmp = makeJavaTempDir();
    // Started in its own process group and killed as a group on timeout or
    // abort (execGroup.ts): the launcher script's JVM must not outlive it.
    // The JVM also gets a heap limit here, as it has in the remediation
    // worker — without one it sizes its heap from the machine's memory.
    const env = buildChildSpawnEnv();
    const heapFlag = `-Xmx${REMEDIATION.JVM_HEAP_MB}m`;
    if (!(env.JAVA_TOOL_OPTIONS ?? "").includes("-Xmx")) {
      env.JAVA_TOOL_OPTIONS = `${env.JAVA_TOOL_OPTIONS ?? ""} ${heapFlag}`.trim();
    }
    env.JAVA_TOOL_OPTIONS = javaOptionsWithTmpdir(env.JAVA_TOOL_OPTIONS, javaTmp);
    const result = await execFileKillingGroup(
      bin,
      profileFile
        ? ["--profile", profileFile.path, "--format", "json", pdfPath]
        : ["--flavour", flavour, "--format", "json", pdfPath],
      // Bound the veraPDF JVM so a pathological tagged output can't hang the
      // remediation pipeline. A timeout surfaces as a rejection handled by
      // the catch below (treated as "could not validate"), never blocking.
      // env: same rationale as the qpdf spawn sites (RB3-2) and the OOXML /
      // remediation workers (RB2-d) — veraPDF parses ATTACKER-CONTROLLED PDF
      // bytes and must not inherit the API's own secrets.
      { maxBuffer: 32 * 1024 * 1024, timeoutMs, env, signal, ownGroup: veraPdfOwnGroup },
    );
    stdout = result.stdout;
  } catch (e) {
    // veraPDF exits non-zero on non-compliance — that's not an error,
    // just a failed validation. Parse stdout anyway if present.
    const err = e as { stdout?: string; stderr?: string; message?: string };
    stdout = err.stdout ?? "";
    if (!stdout) {
      // execFile's message is "Command failed: <binary path> --flavour ua1 …
      // <temp path>". This field is serialized to the client by
      // routes/analyze.ts and persisted into shared reports (reportSanitize
      // does not touch it), so the detail goes to the server log and the
      // caller gets a generic string.
      // An aborted run is not a failure worth a log line: the audit it
      // belonged to was refused and the JVM was stopped on purpose.
      if (!signal?.aborted) console.error("veraPDF invocation failed:", err.message);
      return {
        available: true,
        passed: false,
        profile: fallbackLabel,
        failures: [],
        totalFailureCount: 0,
        distinctRuleCount: 0,
        error: "veraPDF exited with an error and produced no output",
      };
    }
    exitWasError = true;
  } finally {
    removeJavaTempDir(javaTmp);
  }

  // veraPDF JSON shape varies slightly between versions; we extract
  // conservatively. Both 1.x and 2.x have a top-level "report" or
  // "jobs" key with a validationResult.
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    return {
      available: true,
      passed: false,
      profile: fallbackLabel,
      failures: [],
      totalFailureCount: 0,
      distinctRuleCount: 0,
      error: "could not parse veraPDF JSON output",
    };
  }

  return extractVerdict(parsed, exitWasError, fallbackLabel);
}

// Exported for tests — pure mapping from veraPDF's JSON output (which
// varies by version) to the stable VeraPdfVerdict shape.
export function extractVerdict(
  parsed: unknown,
  fellbackToErrorStdout: boolean,
  // RB-review near-miss (v1.94.0): fallback profile label when veraPDF's
  // output names none — the flavour (or v1.97.0 profile label) that actually
  // RAN, never a hardcoded ua1 that would mislabel the panel.
  flavour: string = "ua1",
): VeraPdfVerdict {
  // Try several known shapes — be lenient about structure.
  const root = parsed as Record<string, unknown>;
  const report = (root.report ?? root) as Record<string, unknown>;
  const jobs = (report.jobs ?? root.jobs) as Array<Record<string, unknown>> | undefined;
  // veraPDF 1.30.x: validationResult is an array of per-profile results
  // (one entry per --flavour passed on the command line). Older releases
  // emit a single object. Normalize to the first element so downstream
  // extraction works against either shape.
  const validationRaw = jobs?.[0]?.validationResult;
  const validation = Array.isArray(validationRaw)
    ? (validationRaw[0] as Record<string, unknown> | undefined)
    : (validationRaw as Record<string, unknown> | undefined);

  if (!validation) {
    // Try alternate path: parsed.jobs[0].itemDetails.validationResult
    const alt = parsed as Record<string, unknown> as unknown;
    return {
      available: true,
      passed: false,
      profile: flavour,
      failures: [],
      totalFailureCount: 0,
      distinctRuleCount: 0,
      error: "veraPDF output did not include a validationResult",
      ...(typeof alt === "object" && alt !== null ? {} : {}),
    };
  }

  const isCompliant =
    validation.isCompliant === true || validation.compliant === true || validation.passed === true;

  const profileName =
    (validation.profileName as string | undefined) ??
    ((validation.profile as Record<string, unknown> | undefined)?.id as string | undefined) ??
    flavour;

  // Rule-summary location varies by veraPDF version:
  //   1.30.x: validation.details.ruleSummaries (array of per-rule objects).
  //           In this shape details.failedRules is a *count* (number), so
  //           never use it as an array fallback.
  //   1.26.x: validation.ruleSummaries (array) on the validation object.
  //   pre-1.20: validation.failedRules (array) on the validation object.
  // Try them in newest-first order.
  const details = validation.details as Record<string, unknown> | undefined;
  const ruleSummariesRaw =
    (details?.ruleSummaries as Array<Record<string, unknown>> | undefined) ??
    (validation.ruleSummaries as Array<Record<string, unknown>> | undefined) ??
    (validation.failedRules as Array<Record<string, unknown>> | undefined) ??
    [];

  const failures: VeraPdfRuleFailure[] = ruleSummariesRaw
    .map((r) => {
      // veraPDF identifies a rule by specification + clause + testNumber
      // (its GUI renders "7.1-1"). `ruleStatus` is the status string
      // ("FAILED"/"PASSED") — never use it as an identifier.
      const clause = typeof r.clause === "string" ? r.clause : "";
      const testNumber = r.testNumber;
      const composite =
        clause && testNumber !== undefined && testNumber !== null
          ? `${clause}-${testNumber}`
          : null;
      return {
        ruleId:
          composite ??
          (r.specification as string | undefined) ??
          (r.ruleId as string | undefined) ??
          (r.id as string | undefined) ??
          "unknown",
        clause,
        description:
          (r.description as string | undefined) ?? (r.message as string | undefined) ?? "",
        // Default 0, never 1: a summary carrying neither figure is not a
        // failure we can count (a `--passed`-style run or a format change
        // would otherwise list passed rules as failing) — 2026-09-02.
        count: (r.failedChecks as number | undefined) ?? (r.count as number | undefined) ?? 0,
      };
    })
    .filter((f) => f.count > 0);

  // Sort by occurrence count desc BEFORE truncating, so the stored top-20 is
  // genuinely the 20 highest-count rules — the UI lists them "most frequent
  // first" and the Pareto rollup depends on it. Array.sort is stable on Node 22.
  failures.sort((a, b) => b.count - a.count);

  // True number of distinct failing rules, captured before the slice(0, 20).
  const distinctRuleCount = failures.length;

  // Prefer the authoritative server-reported count when veraPDF exposes
  // it (1.30.x details.failedChecks). Falls back to summing the
  // displayed rule list, which is post-truncation so it under-counts on
  // wildly non-compliant PDFs.
  const reportedFailedChecks = details?.failedChecks as number | undefined;
  const totalFailureCount =
    typeof reportedFailedChecks === "number"
      ? reportedFailedChecks
      : failures.reduce((s, f) => s + f.count, 0);

  // Compliant JSON behind a non-zero exit is a contradiction, not a verdict:
  // reported as an error so every surface takes its could-not-check path
  // instead of rendering "0 occurrences across 0 failing rules" (2026-09-02).
  const contradictory = isCompliant && fellbackToErrorStdout;
  return {
    available: true,
    passed: isCompliant && !fellbackToErrorStdout,
    ...(contradictory
      ? { error: "veraPDF reported the document compliant but exited with an error" }
      : {}),
    profile: profileName,
    // Truncate to top 20 for storage compactness — DB payload stays
    // reasonable; the user can install veraPDF locally for the full
    // report if they need every rule.
    failures: failures.slice(0, 20),
    totalFailureCount,
    distinctRuleCount,
  };
}
