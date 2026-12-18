/**
 * `pnpm security-index` — write the README's index of security reviews and
 * the two lists of review files. `--check` writes nothing and exits 1 when
 * any of them is out of date. See scripts/securityIndexLib.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SECURITY_AUDIT_ENTRIES } from "../apps/web/app/data/securityAudits";
import { isSecurityReview, reviewDate, reviewScope } from "../apps/web/app/utils/securityLog";
import {
  buildFilesList,
  buildSecurityIndex,
  replaceBlock,
  type ReviewFile,
} from "./securityIndexLib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = "docs/security-reviews";
const README = "README.md";
const FOLDER_README = `${DIR}/README.md`;

const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), "utf8");

const files: ReviewFile[] = fs
  .readdirSync(path.join(ROOT, DIR))
  .filter((n) => /^v\d+\.\d+-v\d+\.\d+\.md$/.test(n))
  .map((n) => ({ path: `${DIR}/${n}`, text: read(`${DIR}/${n}`) }));

const reviews = SECURITY_AUDIT_ENTRIES.filter(isSecurityReview)
  .filter((e) => /^v\d+\.\d+\.\d+$/.test(e.version))
  .map((e) => ({
    version: e.version,
    date: reviewDate(e.meta),
    scope: reviewScope(e.meta),
  }));

const next: Record<string, string> = {};
let readme = replaceBlock(
  read(README),
  "security-index",
  buildSecurityIndex(reviews, files, `${DIR}/`),
);
readme = replaceBlock(readme, "security-files", buildFilesList(files, `${DIR}/`));
next[README] = readme;
next[FOLDER_README] = replaceBlock(
  read(FOLDER_README),
  "security-files",
  buildFilesList(files, ""),
);

const stale = Object.entries(next).filter(([rel, text]) => read(rel) !== text);
if (process.argv.includes("--check")) {
  if (stale.length) {
    console.error(
      `security-index: out of date: ${stale.map(([rel]) => rel).join(", ")}. Run \`pnpm security-index\`.`,
    );
    process.exit(1);
  }
  console.log(`security-index: up to date (${reviews.length} reviews, ${files.length} files).`);
} else {
  for (const [rel, text] of stale) fs.writeFileSync(path.join(ROOT, rel), text);
  console.log(
    `security-index: ${reviews.length} reviews, ${files.length} files; ` +
      (stale.length ? `wrote ${stale.map(([rel]) => rel).join(", ")}.` : "nothing to change."),
  );
}
