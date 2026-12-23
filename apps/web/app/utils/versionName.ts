/**
 * Do two filenames look like versions of one document? "report.pdf" and
 * "report-v2.pdf", "Report (1).pdf", "report_final.docx".
 *
 * Decides only WHERE the offer to compare is placed (pages/index.vue). Nothing
 * is compared until the person asks: a name is a hint, not proof.
 */
const MARK =
  /[\s_.-]*(?:\(\d{1,2}\)|[\s_.-](?:v|ver|version|rev)[\s_.-]?\d{1,3}|[\s_.-](?:copy|new|final|fixed|revised|updated|edited|corrected|accessible|draft|original))$/i;

function stem(filename: string): string {
  let s = filename
    .normalize("NFC")
    .toLowerCase()
    .slice(0, 300)
    .replace(/\.(pdf|docx|pptx|xlsx)$/, "")
    .replace(/^copy of /, "");
  // "report-final-v2": take the marks off one at a time, never the whole name.
  for (let i = 0; i < 5; i++) {
    const next = s.replace(MARK, "");
    if (next === s || !next) break;
    s = next;
  }
  return s.replace(/[\s_.-]+/g, " ").trim();
}

export function looksLikeSameDocument(a: string, b: string): boolean {
  const x = stem(a);
  return x.length > 0 && x === stem(b);
}
