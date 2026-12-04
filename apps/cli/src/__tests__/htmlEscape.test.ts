/**
 * The publist report's HTML escaping, in attribute context.
 *
 * Why this file exists. Removing the double-quote replacement from `esc` in
 * lib/html.ts passed all 176 CLI tests. Without it, a value placed inside a
 * double-quoted attribute can end the attribute and start another:
 *
 *     <a href="x" onmouseover="…">
 *
 * Two functions do this job. `esc` runs when the page is generated. `h` is
 * the same four replacements written again inside the page's own script,
 * where it builds the Download and "View Full Analysis" links from each
 * row's address and title when a viewer expands a row. Both are tested here
 * by CALLING them: `esc` directly, and `h` by taking its text out of a
 * generated page (a constant from this repository, never row data) and
 * running that.
 */
import { describe, it, expect } from "vitest";
import { esc, generateHtml } from "../lib/html.js";

/** The client-side `h` exactly as the generated page ships it. */
function shippedH(): (s: unknown) => string {
  const html = generateHtml([], new Date("2026-01-02T00:00:00Z"));
  const m = /function h\(s\) \{[\s\S]*?\n {2}\}/.exec(html);
  if (!m) throw new Error("the generated page no longer defines function h(s)");
  return new Function(`${m[0]}; return h;`)() as (s: unknown) => string;
}

const ESCAPERS: Array<[string, (s: string | number | null | undefined) => string]> = [
  ["esc (generation time)", esc],
  ["h (in the page's script)", (s) => shippedH()(s)],
];

/** The attributes an HTML tag ends up with, read the way a parser reads them. */
function attributesOf(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) out[m[1]!] = m[2]!;
  return out;
}

describe.each(ESCAPERS)("%s", (_name, escape) => {
  it("escapes the four characters", () => {
    expect(escape('"')).toBe("&quot;");
    expect(escape("&")).toBe("&amp;");
    expect(escape("<")).toBe("&lt;");
    expect(escape(">")).toBe("&gt;");
  });

  it("a double quote cannot end the attribute it is written into", () => {
    const hostile = 'x" onmouseover="alert(1)';
    const tag = `<a href="${escape(hostile)}" target="_blank">`;
    expect(escape(hostile)).not.toContain('"');
    // One href and one target, and no attribute the value brought with it.
    expect(Object.keys(attributesOf(tag)).sort()).toEqual(["href", "target"]);
    expect(attributesOf(tag).href).toBe("x&quot; onmouseover=&quot;alert(1)");
  });

  it("a quote followed by a tag cannot close the element either", () => {
    const hostile = '"><script>alert(1)</script>';
    const tag = `<a title="${escape(hostile)}">`;
    expect(tag).toBe('<a title="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;">');
    expect(tag.match(/</g)).toHaveLength(1);
    expect(tag.match(/>/g)).toHaveLength(1);
  });

  it("every double quote is escaped, not only the first", () => {
    expect(escape('a"b"c"')).toBe("a&quot;b&quot;c&quot;");
  });

  it("the ampersand is escaped FIRST, so text that already looks like an entity is shown as typed", () => {
    expect(escape("&quot;")).toBe("&amp;quot;");
    expect(escape('"&"')).toBe("&quot;&amp;&quot;");
    expect(escape("Q&A <2026>")).toBe("Q&amp;A &lt;2026&gt;");
  });

  it("null and undefined become the empty string; numbers become their digits", () => {
    expect(escape(null)).toBe("");
    expect(escape(undefined)).toBe("");
    expect(escape(0)).toBe("0");
    expect(escape(42)).toBe("42");
  });

  it("ordinary text is unchanged", () => {
    expect(escape("Annual Report 2025 (final)")).toBe("Annual Report 2025 (final)");
  });
});

describe("the two escapers agree", () => {
  it("on a set of hostile and ordinary values", () => {
    const h = shippedH();
    for (const value of [
      'x" onmouseover="alert(1)',
      '"><img src=x onerror=alert(1)>',
      "&amp;&lt;",
      "plain",
      "",
      'https://example.gov/a.pdf?x=1&y="2"',
    ]) {
      expect(h(value), value).toBe(esc(value));
    }
  });
});
