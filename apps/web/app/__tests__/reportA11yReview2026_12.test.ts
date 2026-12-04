import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";

/**
 * Adversarial review, 2026-12: what a report looked like on the LIGHT theme
 * with every disclosure open, at 320 px, and from a keyboard. Each block
 * below is one finding; the browser measurements are in the release notes,
 * these hold the source to the fix.
 */
const APP = resolve(__dirname, "..");
const read = (rel: string) => readFileSync(resolve(APP, rel), "utf-8");
const css = read("assets/css/main.css");

function vueFiles(dir = APP, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "__tests__" || name === "node_modules") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) vueFiles(full, out);
    else if (name.endsWith(".vue")) out.push(full);
  }
  return out;
}
const ALL_VUE = vueFiles().map((f) => ({
  file: f.replace(APP, ""),
  src: readFileSync(f, "utf-8"),
}));

// WCAG relative luminance / contrast ratio.
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const f = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(bl!);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe("1.4.3 contrast on the light theme", () => {
  const issues = read("components/IssuesSummary.vue");
  const lightTokens = css.slice(
    css.indexOf("html.light {"),
    css.indexOf("}", css.indexOf("html.light {")),
  );
  const lightYellow = /--status-warning-yellow:\s*(#[0-9a-f]{6})/i.exec(lightTokens)?.[1] ?? "";

  it("'How to fix in Adobe Acrobat' and its step numbers use a theme token, not a fixed amber", () => {
    expect(issues).toMatch(
      /\.acrobat-block \.block-title \{\s*color: var\(--status-warning-yellow\);/,
    );
    expect(issues).toMatch(/\.step-num \{[^}]*color: var\(--status-warning-yellow\);/);
    // The two fixed colours that measured 1.39:1 and 1.86:1.
    expect(issues).not.toContain("rgb(252, 211, 77)");
    expect(issues).not.toContain("rgba(245, 158, 11, 0.85)");
  });

  it("that token passes on the light block it sits in (it was 1.39:1)", () => {
    expect(lightYellow).toMatch(/^#/);
    // #fffbf5: the amber-tinted block composited over the white card.
    expect(contrast(lightYellow, "#fffbf5")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#fcd34d", "#fffbf5")).toBeLessThan(1.5); // the old pair, for the record
  });

  it("every pale text class WITH an opacity suffix has a light-theme colour", () => {
    // "Fix:" was text-emerald-300/80: the plain .text-emerald-300 override
    // does not match a class with a suffix, and it stayed at 1.4:1.
    const used = new Set<string>();
    for (const { src } of ALL_VUE) {
      for (const m of src.matchAll(
        /\btext-(sky|purple|emerald|amber|red|blue|indigo|teal)-(100|200|300|400)\/\d+/g,
      )) {
        used.add(m[0]);
      }
    }
    expect(used.has("text-emerald-300/80")).toBe(true);
    for (const cls of used) {
      const base = cls.slice(0, cls.indexOf("/") + 1); // "text-emerald-300/"
      const escaped = cls.replace("/", "\\/");
      const covered =
        css.includes(`html.light [class*="${base}"]`) || css.includes(`html.light .${escaped}`);
      expect(covered, `no html.light rule reaches ${cls}`).toBe(true);
    }
  });

  it("the colours those rules set pass on white and on the light card grounds", () => {
    for (const hex of ["#065f46", "#78350f", "#075985", "#6b21a8", "#991b1b", "#1e40af"]) {
      expect(css).toContain(hex);
      for (const ground of ["#ffffff", "#f9fafb", "#eef2f7"]) {
        expect(contrast(hex, ground), `${hex} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast("#7eeec4", "#ffffff")).toBeLessThan(1.5); // "Fix:" as it was
  });

  it("every dark tint used as a background has a light counterpart", () => {
    // A 40% sky-700 composites to #99c3dc on white; the light-theme sky text
    // on it measured 4.03:1.
    const missing: string[] = [];
    for (const { file, src } of ALL_VUE) {
      // trust.vue carries its own stylesheet and is not a report surface.
      if (file === "/pages/trust.vue") continue;
      for (const m of src.matchAll(
        /\bbg-(sky|purple|emerald|amber|red|blue|indigo|teal)-(700|800|900|950)\/\d+/g,
      )) {
        const escaped = m[0].replace("/", "\\/");
        if (!css.includes(`html.light .${escaped}`)) missing.push(`${m[0]} (${file})`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
    expect(contrast("#075985", "#e0f2fe")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("1.4.10 reflow: long unbroken text does not widen the page", () => {
  it("report content breaks a string that cannot fit", () => {
    expect(css).toMatch(/\[data-report-content\],\s*\.report-wrap \{\s*overflow-wrap: anywhere;/);
    // Tables keep whole words; each has its own scrolling box.
    expect(css).toMatch(
      /\[data-report-content\] table,\s*\.report-wrap table \{\s*overflow-wrap: break-word;/,
    );
  });

  it("the report components carry the rule themselves, so no page can leave it off", () => {
    // /sample-report has no [data-report-content] wrapper: a long address in
    // "What this checks" made it 375px wide at 320.
    expect(read("components/ReportVisualView.vue")).toMatch(/<div class="@container report-wrap">/);
    expect(read("components/ReportContent.vue")).toMatch(
      /<template>\s*(<!--[\s\S]*?-->\s*)?<div class="report-wrap">/,
    );
    expect(read("pages/remediate/[jobId].vue")).toMatch(/<div class="report-wrap /);
  });

  it("the technical signal lines (font-mono) may break", () => {
    const content = read("components/ReportContent.vue");
    expect(content).toMatch(
      /class="text-xs font-mono text-\[var\(--text-muted\)\] pl-3 break-words \[overflow-wrap:anywhere\]"/,
    );
  });

  it("the veraPDF clause line is kept on one line only where there is room", () => {
    for (const file of ["components/ReportContent.vue", "components/ActionPlan.vue"]) {
      const src = read(file);
      expect(src, file).toMatch(
        /<span class="sm:whitespace-nowrap">\s*&mdash; ISO 14289-1, clause/,
      );
      expect(src, file).not.toMatch(/<span class="whitespace-nowrap">\s*&mdash; ISO 14289-1/);
    }
  });

  it("an issue row wraps on a narrow screen instead of running off it", () => {
    const issues = read("components/IssuesSummary.vue");
    const narrow = /@media \(max-width: 480px\) \{([\s\S]*?)\n\}/.exec(issues)?.[1] ?? "";
    expect(narrow).toMatch(/\.row \{\s*flex-wrap: wrap;/);
    expect(narrow).toMatch(/\.summary \{[^}]*white-space: normal;/);
  });

  it("a best-practice row wraps on a narrow screen", () => {
    const bp = read("components/BestPracticesSection.vue");
    const header = /class="(bp-row-header[^"]*)"/.exec(bp)?.[1] ?? "";
    expect(header).toContain("flex-wrap");
    expect(header).toContain("sm:flex-nowrap");
    // The Show/Hide end has its fixed width only where there is room for it.
    expect(bp).toMatch(/whitespace-nowrap sm:w-\[72px\]/);
    expect(bp).not.toMatch(/whitespace-nowrap w-\[72px\]/);
  });

  it("flex children that hold report text can shrink (min-w-0)", () => {
    for (const file of ["components/PdfUaVerdict.vue", "components/WcagMachineChecks.vue"]) {
      const src = read(file);
      expect(src, file).not.toMatch(/class="flex-1 text-sm"/);
      expect(src, file).toMatch(/class="flex-1 min-w-0 text-sm"/);
    }
  });
});

describe("2.1.1 keyboard: a box that scrolls can take focus and has a name", () => {
  const FILES = [
    "components/TechnicalExplainer.vue",
    "components/ReportContent.vue",
    "components/BestPracticesSection.vue",
    "components/BatchProgress.vue",
    "components/DropZone.vue",
    "components/BatchSummaryTable.vue",
    "components/ReportComparison.vue",
    "pages/wcag-2-2.vue",
    "pages/remediate/[jobId].vue",
  ];

  it("every scrolling element in these files is focusable; a <div> or <ul> is also named", () => {
    let seen = 0;
    for (const file of FILES) {
      const template = read(file)
        .split("<script")[0]!
        .replace(/<!--[\s\S]*?-->/g, "");
      for (const m of template.matchAll(
        /<(div|ul|ol|pre)\b[^>]*\boverflow-(?:x|y)-auto\b[^>]*>/g,
      )) {
        seen++;
        const tag = m[0];
        const where = `${file}: ${tag.replace(/\s+/g, " ").slice(0, 110)}`;
        expect(tag, where).toMatch(/tabindex="0"/);
        if (m[1] !== "pre" || /role=/.test(tag)) {
          expect(tag, where).toMatch(/aria-label(ledby)?=/);
        }
        if (m[1] === "div") expect(tag, where).toMatch(/role="(region|group)"/);
      }
    }
    expect(seen).toBeGreaterThanOrEqual(12);
  });

  it("names the three tables on /technical-details and the one on /wcag-2-2", () => {
    const tech = read("components/TechnicalExplainer.vue");
    for (const label of [
      "What QPDF extracts (table)",
      "What PDF.js extracts (table)",
      "Supplementary analysis checks (table)",
    ]) {
      expect(tech).toContain(`aria-label="${label}"`);
    }
    expect(read("pages/wcag-2-2.vue")).toContain('aria-label="The six new WCAG 2.2 rules (table)"');
  });

  it("the batch progress list has a role to go with its label", () => {
    const tag = /<div\s+class="[^"]*max-h-\[50vh\] overflow-y-auto[^"]*"[^>]*>/.exec(
      read("components/BatchProgress.vue"),
    )?.[0];
    expect(tag).toMatch(/role="group"/);
    expect(tag).toMatch(/aria-label="Files in this batch"/);
  });

  it("a best-practice evidence block is a named group, not a second landmark of the same name", () => {
    const tag = /<pre\s+v-if="row\.block"[^>]*>/.exec(
      read("components/BestPracticesSection.vue"),
    )?.[0];
    expect(tag).toMatch(/role="group"/);
    expect(tag).not.toMatch(/role="region"/);
  });
});

describe("headings that were styled paragraphs", () => {
  it("the technical report's two box titles are <h3>", () => {
    const tech = read("components/TechnicalReport.vue");
    expect(tech).toMatch(/<h3 class="[^"]*">\s*Executive summary\s*<\/h3>/);
    expect(tech).not.toMatch(/<p class="text-sm font-semibold[^"]*">Executive summary<\/p>/);
    expect(tech).toMatch(
      /<h3\s+class="text-sm font-semibold tracking-normal"[\s\S]{0,260}conformanceHeading\(result\.conformance, wcagVersion\)\s*\}\}\s*<\/h3>/,
    );
  });

  it("the two veraPDF panels are titled by a heading", () => {
    const ua = read("components/PdfUaVerdict.vue");
    expect((ua.match(/<h3[\s>]/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(ua).not.toMatch(/<p[^>]*class="font-medium mb-1/);
    const wcag = read("components/WcagMachineChecks.vue");
    expect((wcag.match(/<h3[\s>]/g) ?? []).length).toBeGreaterThanOrEqual(4);
    expect(wcag).not.toMatch(/<p[^>]*class="font-medium mb-1/);
  });

  it("the 'Don't Panic' button is not alone in a paragraph", () => {
    const ua = read("components/PdfUaVerdict.vue");
    expect(ua).toMatch(/<div class="mb-2">[\s\S]{0,400}data-testid="pdfua-adams-toggle"/);
  });
});

// Found on the repair page and the web-page report while scanning for the
// items above (neither was in the review's list).
describe("the repair page and the web-page report, same scan", () => {
  const repair = read("pages/remediate/[jobId].vue");

  it("the palest emerald has a light-theme colour (it was 1.07:1 on the green cards)", () => {
    expect(css).toMatch(
      /html\.light \.text-emerald-100,\s*html\.light \.hover\\:text-emerald-100:hover \{\s*color: #065f46;/,
    );
    expect(contrast("#065f46", "#ecfdf5")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#d0fae5", "#ecfdf5")).toBeLessThan(1.2);
  });

  it("the palest amber has one too ('Not ready to publish' was 1.00:1)", () => {
    expect(css).toMatch(/html\.light \.text-amber-100 \{\s*color: #78350f;/);
    expect(contrast("#78350f", "#fef3c7")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#fef3c6", "#fef3c7")).toBeLessThan(1.05);
  });

  it("the footer's separators are decoration, hidden from assistive technology", () => {
    const layout = read("layouts/default.vue");
    const pipes = layout.match(/<span[^>]*>\s*\|\s*<\/span/g) ?? [];
    expect(pipes.length).toBeGreaterThanOrEqual(9);
    for (const p of pipes) expect(p).toContain('aria-hidden="true"');
  });

  it("the PDF/UA badge link is named by its visible words (WCAG 2.5.3)", () => {
    const link = repair.slice(repair.indexOf('href="#verapdf-detail"'));
    const tag = link.slice(0, link.indexOf(">"));
    expect(tag).not.toMatch(/aria-label/);
    expect(link.slice(0, 1800)).toMatch(
      /<span class="sr-only">\{\{ veraBadge\.aria \}\}\.<\/span>/,
    );
    // "details" is no longer faded to 70%: 3.9:1 at 10px on the light theme.
    expect(link.slice(0, 2200)).not.toMatch(/opacity-70/);
  });

  it("each automation-limit band has its own id, and the page shows the band once", () => {
    const band = read("components/AutomationLimitBand.vue");
    expect(band).not.toMatch(/id="automation-limit-h"/);
    expect(band).toMatch(/:id="headId"/);
    expect(band).toMatch(/:aria-labelledby="headId"/);
    expect(band).toMatch(/const headId = `automation-limit-h-\$\{useId\(\)\}`/);
    expect(repair).toMatch(
      /<ScoreCard :result="receipt\.inputAudit" :heading-level="4" :limit-band="false" \/>/,
    );
    expect(read("components/ScoreCard.vue")).toMatch(/<AutomationLimitBand\s+v-if="limitBand"/);
  });
});
