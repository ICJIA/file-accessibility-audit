/**
 * The WCAG 2.2-only notes a verdict can carry — `conformance.notAssessedBeyond21`.
 *
 * WHY THEY HAVE A LIST OF THEIR OWN (2026-12-04). For a PDF with form fields
 * the engine notes two criteria that exist only in WCAG 2.2 (2.5.8 Target
 * Size, 3.3.7 Redundant Entry) as worth a look by hand. They used to sit
 * inside `notAssessed`, which every surface counts and labels as WCAG 2.1 —
 * "9 WCAG 2.1 criteria were not machine-checked" — so two criteria that are
 * not in WCAG 2.1 were counted as if they were. The engine now keeps them
 * apart, and every surface that lists the not-checked criteria shows them
 * under their own label, outside that count.
 *
 * A report stored before then has no such field (its notes are inside
 * `notAssessed`, as written at the time): `beyondWcag21` returns [] for it
 * and nothing new is rendered.
 *
 * NOTHING HERE MAY THROW: /report/[id] renders stored JSON through SSR, so
 * the reader takes `unknown` and keeps only entries that are what they say.
 */
export interface BeyondWcag21Criterion {
  sc: string;
  name: string;
  level: string;
  /** As stored; every link sink still passes it through safeHttpUrl. */
  url: string;
  reason?: string;
}

/** The heading every surface gives the list. */
export const BEYOND_WCAG_21_LABEL = "WCAG 2.2 criteria — not part of the WCAG 2.1 grade";

/** One plain sentence under it. */
export const BEYOND_WCAG_21_NOTE =
  "These exist only in WCAG 2.2. WCAG 2.1 is what the grade measures, so they are not counted in it or among the WCAG 2.1 criteria above. They apply to form fields and are worth a look by hand if you are aiming past the legal minimum.";

/** Most a stored report may make any surface render. */
const MAX_BEYOND_21 = 20;

export function beyondWcag21(conformance: unknown): BeyondWcag21Criterion[] {
  if (!conformance || typeof conformance !== "object") return [];
  const list = (conformance as { notAssessedBeyond21?: unknown }).notAssessedBeyond21;
  if (!Array.isArray(list)) return [];
  const out: BeyondWcag21Criterion[] = [];
  for (const raw of list) {
    if (out.length >= MAX_BEYOND_21) break;
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    if (typeof o.sc !== "string" || typeof o.name !== "string") continue;
    if (!/^\d+\.\d+\.\d+$/.test(o.sc)) continue;
    out.push({
      sc: o.sc,
      name: o.name,
      level: typeof o.level === "string" ? o.level : "",
      url: typeof o.url === "string" ? o.url : "",
      ...(typeof o.reason === "string" && o.reason ? { reason: o.reason } : {}),
    });
  }
  return out;
}
