/**
 * The tool scores files; it does not repair them (owner's decision,
 * 2026-12-23). The PDF repair was switched off in v1.203.0 and its code was
 * removed in v1.208.0. What stays is the deletion of its old records.
 */
import "./test-helpers";
import fs from "node:fs";
import path from "node:path";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import * as config from "../../../../audit.config";
import TechnicalExplainer from "../components/TechnicalExplainer.vue";
import MethodologyCard from "../components/MethodologyCard.vue";

const ROOT = path.resolve(__dirname, "../../../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

describe("automatic repair is gone", () => {
  it("has no switch, no page, no route and no library", () => {
    expect(config).not.toHaveProperty("REMEDIATION");
    for (const f of [
      "apps/web/app/pages/remediate",
      "apps/web/app/components/RemediateButton.vue",
      "apps/api/src/routes/remediate.ts",
      "apps/api/src/jobs",
    ]) {
      expect(fs.existsSync(path.join(ROOT, f)), f).toBe(false);
    }
    expect(read("apps/api/package.json")).not.toContain("opendataloader");
    for (const f of ["audit.config.ts", "rebuild.sh", "ecosystem.config.cjs"]) {
      expect(read(f), f).not.toMatch(/REMEDIATION_ENABLED|REMEDIATION_JAVA_PATH/);
    }
  });

  it("the technical page does not describe it", () => {
    const w = mount(TechnicalExplainer, {
      props: { open: true },
      global: { stubs: { DiagramFigure: true, NuxtLink: true } },
    });
    expect(w.text()).not.toMatch(/auto-remediation|remediation pipeline|OpenDataLoader/i);
    // The rest of the page is still there, before and after the hidden part.
    expect(w.text()).toContain("Scanned Document Detection");
    expect(w.text()).toContain("Privacy & Security");
  });

  it("neither do the home page, the sample report or the scoring note", () => {
    const template = (p: string) =>
      read(p)
        .split("<script setup")[0]!
        .replace(/<!--[\s\S]*?-->/g, "");
    expect(template("apps/web/app/pages/sample-report.vue")).not.toMatch(/repair/i);
    expect(template("apps/web/app/pages/index.vue")).not.toMatch(/repaired|automatic repair/i);
    expect(template("apps/web/app/components/MethodologyCard.vue")).not.toMatch(/remediation/i);
    expect(MethodologyCard).toBeTruthy();
  });
});
