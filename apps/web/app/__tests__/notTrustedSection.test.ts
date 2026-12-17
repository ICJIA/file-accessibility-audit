import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildChildSpawnEnv } from "../../../../packages/analyzer/src/childSpawnEnv";

// "What This Service Does Not Trust" (2026-12-17). "Zero trust" is a term
// security reviewers check, and this service does not meet it: no identities,
// and it trusts its own server. The section must go on saying so.
const REPO = resolve(__dirname, "../../../..");
const read = (p: string) => readFileSync(resolve(REPO, p), "utf-8");
const explainer = read("apps/web/app/components/TechnicalExplainer.vue");
const section = explainer.slice(
  explainer.indexOf('id="not-trusted"'),
  explainer.indexOf("<!-- Security / privacy -->"),
);

describe("What This Service Does Not Trust", () => {
  it("says it is not zero trust, and links the standard", () => {
    expect(section).toContain("This is not a &ldquo;zero trust&rdquo; architecture");
    expect(section).toContain("https://csrc.nist.gov/pubs/sp/800/207/final");
  });

  it("the process that opens a document is started without passwords and keys", () => {
    const env = buildChildSpawnEnv({
      PATH: "/usr/bin",
      RESEND_API_KEY: "x",
      REPORT_SEAL_SECRET: "x",
      API_PRIVILEGED_TOKEN: "x",
    });
    expect(env).toEqual({ PATH: "/usr/bin" });
    for (const f of ["pdfRunner", "ooxmlRunner"]) {
      expect(read(`packages/analyzer/src/${f}.ts`)).toContain("env: buildChildSpawnEnv()");
    }
  });

  it("the other checks it names are still in the code", () => {
    expect(read("apps/api/src/routes/reports.ts")).toContain("!verifyReportSeal(report");
    expect(read("apps/api/src/jobs/remediate.ts")).toContain("remediationRegressions(");
    expect(read("apps/api/src/db/sqlite.ts")).toContain("chmodSync(dbPath, 0o600)");
    expect(read("apps/api/src/services/remediationJobs.ts")).toContain("downloadTokenHash");
  });
});
