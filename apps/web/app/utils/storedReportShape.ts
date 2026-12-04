/**
 * Shape checks for a STORED report before a page renders it.
 *
 * GET /api/reports/:id returns whatever JSON was saved. Since v1.168.0 only a
 * result carrying the server's seal can be saved, but rows saved before that
 * can hold anything a caller posted: `findings: [123]` reached a component
 * that called `.startsWith` on it and the page answered 500 with the raw
 * exception. A page-audit row opened under /report/ has no `categories` and no
 * `pageCount`, and rendered "undefined pages ·".
 *
 * These checks are deliberately loose about what may be MISSING (old reports
 * predate many optional fields) and firm about TYPES: where a field is
 * present, it must be the kind of value the components read it as.
 */

type Rec = Record<string, unknown>;

function isRecord(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const isString = (v: unknown): v is string => typeof v === "string";
const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const absent = (v: unknown) => v === undefined || v === null;
const optional = (v: unknown, check: (x: unknown) => boolean) => absent(v) || check(v);
const stringArray = (v: unknown) => Array.isArray(v) && v.every(isString);

function isCategory(c: unknown): boolean {
  if (!isRecord(c)) return false;
  return (
    isString(c.id) &&
    isString(c.label) &&
    optional(c.score, isFiniteNumber) &&
    optional(c.weight, isFiniteNumber) &&
    optional(c.grade, isString) &&
    optional(c.severity, isString) &&
    stringArray(c.findings) &&
    optional(c.explanation, isString) &&
    optional(
      c.findingDetails,
      (d) => Array.isArray(d) && d.every((x) => isRecord(x) && optional(x.text, isString)),
    ) &&
    optional(
      c.helpLinks,
      (l) =>
        Array.isArray(l) &&
        l.every((x) => isRecord(x) && optional(x.label, isString) && optional(x.url, isString)),
    ) &&
    optional(c.wcagCriteria, (w) => Array.isArray(w) && w.every(isRecord))
  );
}

/** True when `report` can be handed to the document-report components. */
export function isDocumentReport(report: unknown): boolean {
  if (!isRecord(report)) return false;
  return (
    isString(report.filename) &&
    isFiniteNumber(report.overallScore) &&
    isString(report.grade) &&
    optional(report.pageCount, isFiniteNumber) &&
    optional(report.executiveSummary, isString) &&
    optional(report.fileType, isString) &&
    optional(report.warnings, stringArray) &&
    Array.isArray(report.categories) &&
    report.categories.every(isCategory) &&
    optional(
      report.scoreProfiles,
      (p) =>
        isRecord(p) &&
        Object.values(p).every(
          (v) =>
            absent(v) ||
            (isRecord(v) && optional(v.categories, (c) => Array.isArray(c) && c.every(isCategory))),
        ),
    ) &&
    optional(report.conformance, isRecord) &&
    optional(report.pdfUa, isRecord) &&
    optional(report.pdfUaVerdict, isRecord) &&
    optional(report.wcagVerdict, isRecord) &&
    optional(report.pdfMetadata, isRecord) &&
    optional(report.docxMetadata, isRecord) &&
    optional(report.pptxMetadata, isRecord) &&
    optional(report.xlsxMetadata, isRecord)
  );
}

function isPageIssue(i: unknown): boolean {
  if (!isRecord(i)) return false;
  return (
    isString(i.id) &&
    optional(i.impact, isString) &&
    optional(i.description, isString) &&
    optional(i.helpUrl, isString) &&
    optional(i.tags, stringArray) &&
    optional(i.nodeCount, isFiniteNumber) &&
    optional(
      i.nodes,
      (n) => Array.isArray(n) && n.every((x) => isRecord(x) && optional(x.target, Array.isArray)),
    )
  );
}

/** True when `report` can be rendered by the web-page report page. */
export function isPageReport(report: unknown): boolean {
  if (!isRecord(report)) return false;
  return (
    isString(report.url) &&
    !Array.isArray(report.categories) &&
    optional(report.pageTitle, isString) &&
    isFiniteNumber(report.score) &&
    isString(report.grade) &&
    optional(report.audited, isString) &&
    optional(report.violationCount, isFiniteNumber) &&
    optional(report.bySeverity, isRecord) &&
    optional(report.violations, (v) => Array.isArray(v) && v.every(isPageIssue)) &&
    optional(report.incomplete, (v) => Array.isArray(v) && v.every(isPageIssue))
  );
}
