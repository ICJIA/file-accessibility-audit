/**
 * The README's index of security reviews, and the list of review files.
 *
 * The technical security entries are in docs/security-reviews/, one file for
 * every 20 minor versions (scripts/releaseLib.ts says why). Two lists point
 * into them, and both are generated so that neither can go stale:
 *
 *   README.md, between the `security-index` markers: the security reviews and
 *   fixes, the same entries the site's /security page lists first. Which
 *   entries those are is decided in ONE place, `isSecurityReview` in
 *   apps/web/app/utils/securityLog.ts.
 *
 *   README.md and docs/security-reviews/README.md, between the
 *   `security-files` markers: every review file, with what it holds.
 *
 * `pnpm security-index` writes them; `pnpm security-index --check` and
 * securityIndex.test.ts fail when they are out of date. `pnpm release` runs
 * the first, `pnpm release --verify` the second.
 */

/**
 * The anchor GitHub gives a heading: lower case, everything but letters,
 * digits, spaces, hyphens and underscores removed, each space a hyphen.
 * Checked against the ids GitHub itself generated for 57 of these headings
 * (2026-12-18). Markdown emphasis inside a heading would break this; the
 * release script writes none.
 */
export function githubSlug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

export interface ReviewFile {
  /** Repo-relative path, e.g. docs/security-reviews/v1.180-v1.199.md. */
  path: string;
  text: string;
}

interface Heading {
  version: string;
  heading: string;
}

function headingsOf(text: string): Heading[] {
  return Array.from(text.matchAll(/^### ((v\d+\.\d+\.\d+) [^\n]*)$/gm), (m) => ({
    version: m[2]!,
    heading: m[1]!,
  }));
}

const rank = (v: string): number =>
  v
    .replace(/^v/, "")
    .split(".")
    .reduce((acc, n) => acc * 1000 + Number(n), 0);

/** Newest file first. */
export function sortReviewFiles(files: ReviewFile[]): ReviewFile[] {
  const low = (f: ReviewFile): number =>
    rank(/v\d+\.\d+/.exec(f.path.split("/").pop()!)![0] + ".0");
  return [...files].sort((a, b) => low(b) - low(a));
}

export interface IndexEntry {
  version: string;
  date: string;
  scope: string;
}

/**
 * The table of security reviews and fixes. `linkBase` is the path from the
 * document the table sits in to the folder of review files.
 */
export function buildSecurityIndex(
  entries: IndexEntry[],
  files: ReviewFile[],
  linkBase: string,
): string {
  const where = new Map<string, { file: string; slug: string }>();
  for (const f of files) {
    for (const h of headingsOf(f.text)) {
      where.set(h.version, { file: f.path.split("/").pop()!, slug: githubSlug(h.heading) });
    }
  }
  const rows = entries.map((e) => {
    const at = where.get(e.version);
    if (!at) throw new Error(`${e.version} is a security review with no entry in ${linkBase}`);
    const scope = e.scope.replace(/\|/g, "\\|");
    return `| [${e.version}](${linkBase}${at.file}#${at.slug}) | ${e.date} | ${scope} |`;
  });
  // Prettier would pad every cell to the width of the longest link.
  return [
    "<!-- prettier-ignore-start -->",
    "| Version | Date | What was reviewed |",
    "| --- | --- | --- |",
    ...rows,
    "<!-- prettier-ignore-end -->",
  ].join("\n");
}

/** One line per review file: what it covers and how many entries it holds. */
export function buildFilesList(files: ReviewFile[], linkBase: string): string {
  return sortReviewFiles(files)
    .map((f) => {
      const name = f.path.split("/").pop()!;
      const [from, to] = name.replace(/\.md$/, "").split("-") as [string, string];
      const all = headingsOf(f.text);
      const n = all.length;
      const span = n ? `${all[0]!.version} down to ${all[n - 1]!.version}` : "no entries yet";
      return `- [${from} to ${to}](${linkBase}${name}) — ${n} ${n === 1 ? "entry" : "entries"}, ${span}`;
    })
    .join("\n");
}

/** Replace what stands between `<!-- name:start -->` and `<!-- name:end -->`. */
export function replaceBlock(text: string, name: string, block: string): string {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  if (a === -1 || b === -1 || b < a) throw new Error(`no ${start} … ${end} block to fill`);
  return text.slice(0, a + start.length) + "\n" + block + "\n" + text.slice(b);
}
