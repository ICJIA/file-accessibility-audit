/**
 * The README's index of security reviews, and the lists of review files
 * (scripts/securityIndexLib.ts, `pnpm security-index`).
 *
 * The README carried every security entry until it reached 945 KB; GitHub
 * renders about the first 512 KB and drops the rest in silence. The entries
 * moved to docs/security-reviews/ on 2026-12-18 and the README kept an index.
 * An index that points at nothing is worse than none, so this holds every
 * link to a real heading, and the list to the rule the site uses.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildFilesList,
  buildSecurityIndex,
  githubSlug,
  replaceBlock,
  type ReviewFile,
} from "../../../../scripts/securityIndexLib.ts";
import { SECURITY_AUDIT_ENTRIES } from "../../../web/app/data/securityAudits.ts";
import { isSecurityReview, reviewDate, reviewScope } from "../../../web/app/utils/securityLog.ts";

const ROOT = resolve(__dirname, "../../../..");
const DIR = "docs/security-reviews";
const read = (rel: string): string => readFileSync(resolve(ROOT, rel), "utf8");
const block = (text: string, name: string): string =>
  text.slice(
    text.indexOf(`<!-- ${name}:start -->`) + `<!-- ${name}:start -->`.length,
    text.indexOf(`<!-- ${name}:end -->`),
  );

const files: ReviewFile[] = readdirSync(resolve(ROOT, DIR))
  .filter((n) => /^v\d+\.\d+-v\d+\.\d+\.md$/.test(n))
  .map((n) => ({ path: `${DIR}/${n}`, text: read(`${DIR}/${n}`) }));

const reviews = SECURITY_AUDIT_ENTRIES.filter(isSecurityReview)
  .filter((e) => /^v\d+\.\d+\.\d+$/.test(e.version))
  .map((e) => ({ version: e.version, date: reviewDate(e.meta), scope: reviewScope(e.meta) }));

describe("the anchor GitHub gives a heading", () => {
  // These three ids were read from GitHub's own rendering on 2026-12-18.
  it.each([
    [
      "v1.192.2 — 2026-12-07 · Every visit starts empty (what the browser tab keeps between page loads)",
      "v11922--2026-12-07--every-visit-starts-empty-what-the-browser-tab-keeps-between-page-loads",
    ],
    [
      "v1.175.4 — 2026-11-18 · Banner wording only (no new attack surface)",
      "v11754--2026-11-18--banner-wording-only-no-new-attack-surface",
    ],
    ["API Access & the Fleet Service Token", "api-access--the-fleet-service-token"],
  ])("%s", (heading, id) => {
    expect(githubSlug(heading)).toBe(id);
  });
});

describe("the README's index of security reviews", () => {
  const readme = read("README.md");
  const index = block(readme, "security-index");

  it("is what `pnpm security-index` would write", () => {
    expect(
      replaceBlock(readme, "security-index", buildSecurityIndex(reviews, files, `${DIR}/`)),
    ).toBe(readme);
    expect(replaceBlock(readme, "security-files", buildFilesList(files, `${DIR}/`))).toBe(readme);
    const folder = read(`${DIR}/README.md`);
    expect(replaceBlock(folder, "security-files", buildFilesList(files, ""))).toBe(folder);
  });

  it("lists exactly the entries the site's Security reviews page lists first", () => {
    const listed = Array.from(index.matchAll(/^\| \[(v\d+\.\d+\.\d+)\]/gm), (m) => m[1]);
    expect(listed).toEqual(reviews.map((r) => r.version));
    expect(listed.length).toBeGreaterThanOrEqual(42);
  });

  it("every link goes to a file that exists and a heading that is in it", () => {
    const links = Array.from(index.matchAll(/\]\((docs\/security-reviews\/[^#)]+)#([^)]+)\)/g));
    expect(links).toHaveLength(reviews.length);
    for (const [, file, anchor] of links) {
      expect(existsSync(resolve(ROOT, file!)), file).toBe(true);
      const anchors = Array.from(read(file!).matchAll(/^### ([^\n]+)$/gm), (m) =>
        githubSlug(m[1]!),
      );
      expect(anchors, `${file}#${anchor}`).toContain(anchor);
      // One heading, one anchor: a repeat would send the link to the first.
      expect(anchors.filter((a) => a === anchor)).toHaveLength(1);
    }
  });

  it("every review file is listed, in the README and in the folder's own page", () => {
    for (const f of files) {
      const name = f.path.split("/").pop()!;
      expect(block(readme, "security-files")).toContain(`(${DIR}/${name})`);
      expect(block(read(`${DIR}/README.md`), "security-files")).toContain(`(${name})`);
    }
  });

  it("fails loudly when a review has no technical entry to link to", () => {
    expect(() =>
      buildSecurityIndex([{ version: "v9.9.9", date: "2030-01-01", scope: "x" }], files, ""),
    ).toThrow(/v9\.9\.9/);
  });
});

describe("the README's own contents list", () => {
  // Checked against GitHub's rendering when it was written; this keeps every
  // in-page link pointing at a heading that still exists.
  it("links only to headings the README has, or to files that exist", () => {
    const readme = read("README.md");
    const contents = readme.slice(readme.indexOf("## Contents"), readme.indexOf("![The home page"));
    const have = new Map<string, number>();
    const ids = new Set<string>();
    for (const m of readme.matchAll(/^#{1,6} ([^\n]+)$/gm)) {
      const base = githubSlug(m[1]!.replace(/`/g, ""));
      const n = have.get(base) ?? 0;
      have.set(base, n + 1);
      ids.add(n === 0 ? base : `${base}-${n}`);
    }
    const links = Array.from(contents.matchAll(/\]\(([^)]+)\)/g), (m) => m[1]!);
    expect(links.length).toBeGreaterThan(60);
    for (const link of links) {
      if (link.startsWith("http")) continue;
      if (link.startsWith("#")) expect(ids, link).toContain(link.slice(1));
      else expect(existsSync(resolve(ROOT, link.split("#")[0]!)), link).toBe(true);
    }
  });
});
