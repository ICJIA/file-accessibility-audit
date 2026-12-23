<template>
  <!-- 3. Remediation pipeline -->
  <section id="remediation-flow" class="scroll-mt-8">
    <h2 class="text-2xl font-bold text-[var(--text-heading)] mb-3">
      3. Remediation pipeline (optional, gated)
    </h2>
    <p class="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">
      <strong v-if="!remediationEnabled">
        This feature is switched off on this server: the site offers no repair and accepts no file
        for one. This section stays because records of earlier repairs are kept until the limits in
        § 7.
      </strong>
      The remediation pipeline is off unless one line of the tool's configuration (<code
        class="text-xs font-mono"
        >REMEDIATION.ENABLED</code
      >
      in <code class="text-xs font-mono">audit.config.ts</code>) switches it on. When it is on, an
      <em>Attempt remediation</em> action appears on the audit results page. Clicking it triggers
      the following lifecycle:
    </p>
    <pre
      class="rounded-lg bg-[var(--surface-deep)] border border-[var(--border-subtle)] px-4 py-3 font-mono text-xs text-[var(--text-muted)] overflow-x-auto"
      tabindex="0"
    >
Client → HTTPS multipart upload (re-upload required by design)
  │
  ▼
[validate] magic bytes, size cap, page count cap (500 pages)
  │
  ▼
[create remediation_jobs row]
  • status: 'pending'
  • content_hash: SHA-256 of input bytes
  • download_token: 32-byte random, sha256-hashed at rest
  │
  ▼
[write input → data/remediation/&lt;jobId&gt;/work/input.pdf] (mode 0600)
[write the title + language the person typed (optional) →
   work/doc-metadata.json] (mode 0600, tool v1.174.0+)
  │
  ▼
[queue, tool v1.168.0+: when both worker slots are busy the job waits its turn
   (at most 10 waiting; input.pdf stays on disk, mode 0600). A job still
   waiting after 10 minutes is failed by the cleanup sweep, and its
   directory is deleted + fs.stat-verified]
    │
    ▼
[spawn detached worker: tsx src/jobs/remediate.ts &lt;jobId&gt;]
  │
  ▼
(API responds 202 to client; worker runs independently)
  │
[Stage 1: preparing]
  • qpdf --object-streams=disable input.pdf → normalized.pdf
  • DELETE input.pdf + fs.stat verify ENOENT
  • Emit lifecycle events: 'normalize_complete', 'input_deleted',
    'verified_absent'
  │
  ▼
[Stage 2: tagging]
  • OpenDataLoader convert(normalized.pdf) → tagged.pdf
  • DELETE normalized.pdf + fs.stat verify ENOENT
  • Emit events: 'tagging_complete', 'intermediate_deleted',
    'verified_absent'
  │
  ▼
[Stage 2b: title and language, tool v1.174.0+]
  • qpdf writes the typed title + language and "show the title"
    → with-metadata.pdf; DELETE doc-metadata.json
  • DELETE tagged.pdf + fs.stat verify ENOENT
  • Emit: 'metadata_applied' (which of the three were set — never
    the title text itself)
  │
  ▼
[Stage 3: validating]
  • qpdf --check with-metadata.pdf → must not report warnings
  • veraPDF --flavour ua1 with-metadata.pdf → conformance verdict (informational)
  • Emit: 'validation_passed' OR 'validation_failed'
    + 'verapdf_passed' / 'verapdf_failed' / 'verapdf_error' / 'verapdf_unavailable'
  │
  ▼
[Stage 4: comparing]
  • Re-audit the output → output score
  • REJECT if the total drops, any category scores lower, a scored
    category can no longer be checked, or a WCAG criterion fails
    that the original passed (tool v1.174.0+)
  │
  ▼
(success branch)
[Move with-metadata.pdf → data/remediation/&lt;jobId&gt;/output.pdf (final, mode 0600)]
[update job: status='complete', expires_at = NOW + 30 min]
[Emit: 'output_ready']
  │
  ▼
Client polls /api/remediate/&lt;jobId&gt;/status?token=…; sees 'complete'
  │
  ▼
Client downloads via single-use token:
  [stream output via createReadStream + pipe(res)]
  → once every byte has been sent: job status → 'expired' (the one
    use is spent; later requests get 410), then DELETE output.pdf +
    fs.stat verify ENOENT
  → Emit: 'downloaded', 'output_deleted', 'verified_absent'
  → a download cut off part-way does NOT use the token up: the file
    stays until its 30-minute limit. A second request while one is
    being sent gets 409
  │
  ▼
(or, if no completed download in 30 minutes)
[A check that runs every 30 seconds deletes output.pdf + fs.stat
   verify ENOENT — at the limit or up to 30 seconds before it, never
   after (tool v1.184.0)]
[Emit: 'expired', 'output_deleted', 'verified_absent']

ALL OUTCOMES → final state: zero PDF artifacts on disk.</pre>

    <div class="mt-4">
      <DiagramFigure
        name="remediation-pipeline"
        title="Remediation pipeline — visual flow"
        desc="Flowchart of the remediation pipeline. The steps from upload through final delete + verify. Every intermediate file is deleted before the next stage starts, and every delete is fs.stat-verified."
      />
    </div>

    <p class="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
      <strong>Key invariants of the remediation pipeline:</strong>
    </p>
    <ul class="text-sm text-[var(--text-secondary)] list-disc list-inside ml-2 space-y-1.5">
      <li>
        <strong>A queued upload waits at most 10 minutes</strong> (tool v1.168.0+). When both
        remediation slots are busy, a new job's uploaded PDF waits on disk for its turn; if no slot
        frees within 10 minutes, the cleanup sweep fails the job and deletes and verifies the file.
        The queue wait, a stuck worker's 10-minute window and the sweep interval are held together
        under 30 minutes, so an uploaded PDF that never produces a result is off the disk within 30
        minutes of arriving. The 30-minute limit on a finished, repaired PDF is a separate clock,
        counted from the moment that file is ready.
      </li>
      <li>
        <strong>Between stages, exactly one copy of the PDF exists on disk.</strong> While a stage
        runs, the copy it reads and the copy it writes exist together for the seconds that stage
        takes; the copy it read is then deleted, and the deletion verified, before the next stage
        starts. The finished output is deleted when its download completes or at 30 minutes,
        whichever comes first. (Earlier versions of this policy said &ldquo;at any instant, at most
        one copy&rdquo;; that overlooked the seconds in which a stage holds both its input and its
        result — corrected 2026-11-30.)
      </li>
      <li>
        The entire scratch directory (<code class="text-xs font-mono"
          >data/remediation/&lt;jobId&gt;/work/</code
        >) is removed in a <code class="text-xs font-mono">finally</code> block regardless of
        pipeline outcome — including crashes, errors, and rejected outputs. A worker crash
        mid-pipeline triggers cleanup on API restart (see § 9).
      </li>
      <li>
        The remediated output is served via a
        <strong>one-time download token</strong>. The token is generated as 32 cryptographically
        random bytes and stored on the job row only as its SHA-256 hash (the raw token is never
        stored). The token is used up by a <em>completed</em> download: once every byte has been
        sent the job is marked expired, and any later request receives
        <code class="text-xs font-mono">410 Gone</code>. A second request made while the first is
        still being sent receives <code class="text-xs font-mono">409</code>, and a download that is
        cut off part-way leaves the file available until its 30-minute limit (tool v1.176.0; this
        paragraph still described the earlier behaviour until it was corrected on 2026-11-30).
      </li>
      <li>
        The remediation pipeline <strong>does not cache the PDF</strong>
        between audit and remediation. Clicking "Remediate" triggers a fresh multipart upload — the
        just-audited buffer is not preserved. This is a deliberate UX-vs-privacy trade-off that
        costs the user one extra upload click in exchange for a stricter retention posture.
      </li>
      <li>
        The pipeline runs <strong>entirely on the ICJIA-controlled server</strong>. No PDF content
        is transmitted to external services, cloud APIs, or AI models — see § 4.
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
const remediationEnabled = Boolean(useRuntimeConfig().public.remediationEnabled);
// Static content extracted verbatim from pages/data-retention.vue
// (Phase F, task F2: section split) -- 3. Remediation pipeline. No reactive state;
// the page's own script setup (TOOL_VERSION etc.) is untouched and
// still lives in the page component per the version test's source scan.
</script>
