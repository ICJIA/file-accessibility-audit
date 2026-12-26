import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

// ---------------------------------------------------------------------------
// "Can I trust this?" — the manager-facing brief, as a REAL PAGE of the app.
//
// v1.118.0 served it as a static file at /trust.html; v1.119.0 makes it a Vue
// route at /trust so it wears the site's own header nav and footer and stays
// responsive with everything else. The page body is GENERATED — `pnpm
// build-brief` fills the template with live numbers and writes
// app/data/trustBody.ts — and the same fill also produces the emailable
// standalone twins in docs/brief/, so the sync guarantee is containment: the
// app body must appear verbatim inside the standalone page. If these fail,
// run `pnpm build-brief`.
// ---------------------------------------------------------------------------

const WEB = resolve(__dirname, "..");
const ROOT = resolve(WEB, "../../..");
const layout = readFileSync(resolve(WEB, "layouts/default.vue"), "utf8");

describe("Can I trust this? — the /trust page", () => {
  it("is a Vue page of the app, rendering the generated body", () => {
    const page = readFileSync(resolve(WEB, "pages/trust.vue"), "utf8");
    expect(page).toMatch(/from "~\/data\/trustBody"/);
    expect(page).toMatch(/fillLive\(TRUST_BODY, reading\.value\.counts\)[\s\S]*v-html="body"/);
  });

  it("sets the list of found bugs on one plain colour, so its contrast can be measured", () => {
    // On a gradient no checker can say what is behind a word: the 91 entries
    // left about 200 contrast questions for a person to answer by hand.
    const page = readFileSync(resolve(WEB, "pages/trust.vue"), "utf8");
    const card = page.match(/\.trust-page \.bugcard \{([^}]*)\}/)![1]!;
    expect(card).toMatch(/background: var\(--tp-panel\);/);
    expect(card).not.toContain("gradient");
  });

  it("opens the trap or test list named in the hash when arrived at from another page", () => {
    // The homepage "See all 255" link (/trust#all-traps) landed on the top of
    // the page with no list open: the hash was resolved before the body was in
    // place. The page re-applies it after mount as a fragment navigation.
    const page = readFileSync(resolve(WEB, "pages/trust.vue"), "utf8");
    expect(page).toMatch(/onMounted\([\s\S]*matches\(":target"\)[\s\S]*location\.replace\(/);
    const home = readFileSync(resolve(WEB, "components/HomeLiveNumbers.vue"), "utf8");
    expect(home).toContain('href="/trust#all-traps"');
    const body = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    expect(body).toContain('id=\\"all-traps\\"');
    // The dashed "…and N more" card at the end of the sample grid links the
    // full inventory too: a reader who reaches "and 246 more" wants to see them.
    expect(body).toMatch(/class=\\"trap more\\"[\s\S]*?href=\\"#all-traps\\"[\s\S]*?<\/div>/);
  });

  it("the generated body exists, carries the date stamp, and the old static file is gone", () => {
    const body = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    expect(body).toMatch(/Every number below was counted on/);
    expect(body).toMatch(/class=\\"stamp\\"|class="stamp"/);
    // The /trust.html era must not linger — two copies of one page is drift.
    expect(existsSync(resolve(WEB, "../public/trust.html"))).toBe(false);
  });

  it("stays in sync with the emailable brief: the app body appears verbatim inside it", () => {
    // Parsed from the generated module rather than imported, so a missing
    // file fails THIS assertion instead of crashing collection.
    const src = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    // First statement only — the module also exports TRUST_STAMP after it.
    const literal = src.slice(src.indexOf("= ") + 2, src.indexOf(";\n"));
    const body = JSON.parse(literal) as string;
    // The app body drops the template's own <footer> (the layout provides the
    // real one), which cuts a chunk out of the final section — so apply the
    // SAME strip to the standalone before asserting containment.
    const standalone = readFileSync(resolve(ROOT, "docs/brief/checker-brief.html"), "utf8");
    const stripped = standalone
      .replace(/\s*<footer>[\s\S]*?<\/footer>/, "")
      // The app body also drops the standalone's <script> blocks (v-html
      // would never run them; trust.vue carries the behavior CSP-legally).
      .replace(/\s*<!-- Close goes BACK[\s\S]*?<\/script>/g, "")
      .replace(/\s*<script>[\s\S]*?<\/script>/g, "");
    expect(body.length).toBeGreaterThan(5_000);
    expect(stripped).toContain(body.trim());
    // The rendered app body must stay script-free — behavior lives in the
    // page component, where the nonce-based CSP can bless it.
    expect(body).not.toContain("<script");
  });

  it("the modal Close goes back to the page it was opened from", () => {
    // In the app: a delegated handler on the v-html container (inline
    // onclick is dead under the nonce-based CSP). In the standalone brief:
    // a real <script> with the same referrer-gated history.back().
    const page = readFileSync(resolve(WEB, "pages/trust.vue"), "utf8");
    expect(page).toMatch(/onTrustBodyClick/);
    expect(page).toMatch(/a\.tm-close/);
    expect(page).toMatch(/history\.back\(\)/);
    const standalone = readFileSync(resolve(ROOT, "docs/brief/checker-brief.html"), "utf8");
    expect(standalone).toMatch(/tm-close[\s\S]*history\.back\(\)/);
  });

  it("the trap-inventory modal lists every document the stats claim", () => {
    // The trust page says "we built N documents designed to fool it" and
    // offers a modal listing all of them. The modal must carry exactly N
    // cards — a page that claims 100 and lists 60 is the kind of gap a
    // skeptic is right to pounce on. N comes from brief-stats.json, the same
    // number the hero stat is filled from.
    const stats = JSON.parse(
      readFileSync(resolve(WEB, "../../../scripts/brief-stats.json"), "utf8"),
    );
    const body = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    const cards = body.match(/class=\\"trapm\\"/g) ?? [];
    expect(cards.length).toBe(stats.traps);
    expect(body).toContain('id=\\"all-traps\\"');
    expect(body).toMatch(/FOUND A REAL BUG/);
    // The second modal: how the app is tested. Its cards wear "trapm testm"
    // (never bare "trapm") so the trap count above stays exact.
    expect(body).toContain('id=\\"all-tests\\"');
    const testCards = body.match(/class=\\"trapm testm\\"/g) ?? [];
    expect(testCards.length).toBeGreaterThanOrEqual(12);
    expect(body).toMatch(/golden score ledger/i);
    expect(body).toMatch(/re-save test/i);
  });

  it("the self-check figure it prints matches brief-stats.json, everywhere", () => {
    // The COUNTERPART of the trap-inventory test above, and the drift it
    // exists to stop actually happened: a task added 21 web tests, updated
    // brief-stats.json to 3,323 and the CHANGELOG with it, and the page kept
    // rendering 3,302 for want of a `pnpm build-brief` — with nothing in the
    // suite to notice. The trap count was pinned; the test count was not.
    //
    // The figure appears four times in the generated body, in three different
    // shapes, and a stale one anywhere is the same broken promise: the page
    // says "all N must pass" about a battery that no longer has N in it.
    const stats = JSON.parse(
      readFileSync(resolve(WEB, "../../../scripts/brief-stats.json"), "utf8"),
    );
    const body = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    const n = Number(stats.tests).toLocaleString("en-US");
    // The hero stat, where the number and its label sit in sibling divs.
    expect(body).toContain(`mono\\">${n}</div><div class=\\"l\\">self-checks`);
    // Every place it is spelled out in prose beside the words themselves.
    const inline = [...body.matchAll(/([\d,]+) self-checks/g)].map((m) => m[1]);
    expect(inline.length).toBeGreaterThan(0);
    for (const found of inline) expect(found).toBe(n);
    // And the two prose sentences that carry the number without the noun.
    expect(body).toContain(`all ${n} must pass`);
    expect(body).toContain(`to ${n} today`);
  });

  it("every count of a thousand or more is written with its comma (2026-12-03)", () => {
    // The changes figure read "1000" beside "13,044" the day the history passed
    // 999: it was filled with String(), the others with toLocaleString.
    const body = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    const figures = [...body.matchAll(/class=\\"n [a-z]+ mono\\">(?:<span[^>]*>)?([^<]+)</g)].map(
      (m) => m[1]!,
    );
    expect(figures.length).toBeGreaterThanOrEqual(4);
    for (const f of figures) expect(f).not.toMatch(/\d{4}/);
  });

  it("the header nav links it — a NuxtLink now, because /trust is a real route", () => {
    const headerNav = layout.slice(0, layout.indexOf("</nav>"));
    expect(headerNav).toMatch(/<NuxtLink[^>]*to="\/trust"/);
    expect(headerNav).toMatch(/Can I trust this\?/);
  });

  it("the footer links it like its neighbors", () => {
    const footer = layout.slice(layout.indexOf("<footer"));
    expect(footer).toMatch(/href="\/trust"/);
    expect(footer).toMatch(/Can I trust this\?/);
  });
});

describe("nav rows never wrap mid-label", () => {
  // Reported 2026-08-28 with a screenshot: at laptop widths the footer showed
  // "What's / New", "Can I trust / this?", "Data Retention / Policy". A row
  // may wrap as WHOLE items; a label may not break in half.
  it("every footer nav label is whitespace-nowrap, and the row is allowed to wrap as items", () => {
    const footer = layout.slice(layout.indexOf("<footer"));
    const row = footer.slice(0, footer.indexOf("</div>"));
    expect(row).toMatch(/flex-wrap/);
    const anchors = footer.match(/<a[\s\S]*?<\/a>/g) ?? [];
    const navAnchors = anchors.filter((a) =>
      /Changelog|What's New|Can I trust|Data Retention|Technical Details|Scoring|GitHub/.test(a),
    );
    expect(navAnchors.length).toBeGreaterThanOrEqual(5);
    for (const a of navAnchors) expect(a).toMatch(/whitespace-nowrap/);
  });

  it("header and footer get the wider container; reading content keeps its measure", () => {
    const headerBlock = layout.slice(0, layout.indexOf("</header>"));
    const footerBlock = layout.slice(layout.indexOf("<footer"));
    expect(headerBlock).toMatch(/max-w-6xl/);
    expect(footerBlock).toMatch(/max-w-6xl/);
    // main stays at the comfortable reading width
    const mainTag = layout.slice(layout.indexOf("<main"), layout.indexOf("</main>"));
    expect(mainTag).toMatch(/max-w-4xl/);
  });
});

describe("the trap modal's cards ascend numerically across both batteries (v1.139.2)", () => {
  // The PDF battery resumed numbering at 116 after the Office traps took
  // 101–115, and a plain concatenation ended the modal at "synthetic-115" —
  // read by a scroller as the total. The order must end on the highest trap.
  it("card order is strictly ascending and ends on the highest-numbered trap", () => {
    const body = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    const nums = [...body.matchAll(/class=\\"trapm\\"><div class=\\"name\\">synthetic-(\d+)/g)].map(
      (m) => Number(m[1]),
    );
    expect(nums.length).toBeGreaterThan(0);
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    expect(nums[nums.length - 1]).toBe(Math.max(...nums));
  });
});

describe("the bug transparency list matches the bug chips (v1.140.0)", () => {
  // "The battery caught one real bug" sat above five bug chips — the prose
  // was hand-written history, the chips were data. Now the trust page
  // details every bug (class="bugrow"), build-brief fails if the list count
  // drifts from the chips, and this test holds the same line from the app
  // side, reading the MANIFESTS as the source of truth.
  it("renders exactly one detail row per bug-chipped trap", () => {
    const body = readFileSync(resolve(WEB, "data/trustBody.ts"), "utf8");
    const rows = (body.match(/class=\\"bugrow\\"/g) ?? []).length;
    const manifests = ["trap-manifest.json", "trap-manifest-office.json"].map((f) =>
      JSON.parse(readFileSync(resolve(WEB, "../../../scripts", f), "utf8")),
    );
    const chips = manifests
      .flatMap((m) => m.items as Array<{ chip: string }>)
      .filter((i) => i.chip === "bug").length;
    expect(chips).toBeGreaterThan(0);
    expect(rows).toBe(chips);
  });
});
