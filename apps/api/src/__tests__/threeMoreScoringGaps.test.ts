/**
 * Three scoring gaps closed after v1.206.0 (2026-12-23), at the edges traps
 * 365–375 do not reach: text in another alphabet than the declared language,
 * whole PDF pages marked as decoration, and Excel colors set by a rule.
 */
import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { analyzeXlsx } from "../services/xlsxService.js";
import { analyzeDocx } from "../services/docxService.js";
import {
  ScriptCensus,
  detectScriptMismatch,
  isLatinLanguageTag,
} from "@file-audit/analyzer/scriptPlausibility";
import {
  DecorationPages,
  artifactTexts,
  hasDescribedPicture,
} from "@file-audit/analyzer/pdfjsService";
import { pagesMarkedAsArtifact, judgeDeclaredLanguage } from "@file-audit/analyzer/scoring/common";

const RUSSIAN =
  "Библиотека работает каждый день, кроме воскресенья, с девяти утра до шести вечера. Книги можно брать домой на три недели, а журналы только читать в зале. Если вы не можете прийти сами, позвоните нам, и мы привезем книги к вам домой. ";
const SAMPLES: Record<string, string> = {
  cyrillic: RUSSIAN,
  chinese:
    "图书馆每天开放，星期日除外，时间是上午九点到下午六点。所有的人都可以进来看书。图书可以借回家三个星期，杂志只能在大厅里看。如果您不能来，请给我们打电话，我们会把书送到您的家里。",
  japanese:
    "図書館は日曜日をのぞいて毎日あいています。本は三週間まで家に持って帰ることができますが、雑誌は館内で読んでください。来ることができない方は電話をしてください。私たちが本を届けます。",
  korean:
    "도서관은 일요일을 제외하고 매일 문을 엽니다. 책은 삼 주 동안 집으로 가져갈 수 있고 잡지는 안에서만 읽을 수 있습니다. 오시기 어려운 분은 전화해 주시면 저희가 책을 댁으로 가져다 드리겠습니다.",
  arabic:
    "المكتبة مفتوحة كل يوم ما عدا يوم الأحد من الساعة التاسعة صباحا حتى السادسة مساء. يمكنكم أخذ الكتب إلى البيت لمدة ثلاثة أسابيع، أما المجلات فتقرأ في القاعة فقط. إذا لم تتمكنوا من الحضور فاتصلوا بنا وسوف نحضر الكتب إلى منزلكم. الدخول من جهة الحديقة.",
  devanagari:
    "पुस्तकालय रविवार को छोड़कर हर दिन सुबह नौ बजे से शाम छह बजे तक खुला रहता है। किताबें तीन सप्ताह के लिए घर ले जाई जा सकती हैं और पत्रिकाएँ केवल यहीं पढ़ी जा सकती हैं। यदि आप नहीं आ सकते तो हमें फ़ोन करें, हम किताबें आपके घर पहुँचा देंगे। प्रवेश बगीचे की ओर से है।",
};
const dominant = (...texts: string[]) => {
  const c = new ScriptCensus();
  for (const t of texts) c.add(t);
  return c.dominant();
};

describe("the alphabet a document is written in", () => {
  it.each(Object.keys(SAMPLES))("recognizes %s", (script) => {
    expect(dominant(SAMPLES[script]!.repeat(3))?.script).toBe(script);
  });
  it("reads Arabic letters in the joined shapes a PDF can hold", () => {
    // "the books", as a font's own shapes, many times over
    expect(dominant("\ufe8d\ufedf\ufedc\ufe98\ufe8e\ufe8f ".repeat(60))?.script).toBe("arabic");
  });
  it("says nothing about a little text, or about half of a text", () => {
    expect(dominant("Библиотека открыта каждый день.")).toBeNull();
    expect(dominant(RUSSIAN, "The library is open every day except Sunday. ".repeat(4))).toBeNull();
  });
  it("counts all of a long document, not its first page", () => {
    expect(dominant("An English cover page. ".repeat(10), RUSSIAN.repeat(8))?.script).toBe(
      "cyrillic",
    );
  });
  it("does not take a broken letter map for a language", () => {
    const rare = Array.from({ length: 400 }, (_, i) => String.fromCharCode(0x9a00 + i)).join("");
    expect(dominant(rare)).toBeNull();
    expect(dominant("бвгджзклмн".repeat(40))).toBeNull(); // no vowels at all
    expect(dominant("аеиоу".repeat(80))).toBeNull(); // nothing but vowels
  });
});

describe("the declared language against the alphabet", () => {
  const cyrillic = { script: "cyrillic" as const, letters: 900, latinLetters: 20 };
  it("asserts only for a language written in the Latin alphabet", () => {
    expect(detectScriptMismatch(cyrillic, "en-US", [])).toMatchObject({ declared: "en" });
    expect(detectScriptMismatch(cyrillic, "ru", [])).toBeNull();
    expect(detectScriptMismatch(cyrillic, "xx", [])).toBeNull();
    expect(isLatinLanguageTag("en-Cyrl")).toBe(false);
    expect(isLatinLanguageTag("es-Latn-MX")).toBe(true);
  });
  it("stays silent when the file declares such a language, or that is not known", () => {
    expect(detectScriptMismatch(cyrillic, "en", ["en", "uk"])).toBeNull();
    expect(detectScriptMismatch(cyrillic, "en", null)).toBeNull();
    expect(detectScriptMismatch(cyrillic, "en", ["zh"])).not.toBeNull();
  });
  it("does not let Word's default for East Asian text excuse Spanish text", () => {
    // w:eastAsia="en-US" is in every Word file; it says nothing about Latin text.
    const words =
      "la reunión del consejo es para los vecinos y se habla de las obras en la plaza con el alcalde por la tarde ".repeat(
        4,
      );
    const declared = { textSample: words, declaredLanguages: ["en"], dominantScript: null };
    expect(judgeDeclaredLanguage("en-US", { ...declared, otherScriptLanguages: ["es"] }).kind).toBe(
      "mismatch",
    );
  });

  async function word(text: string, lang: string) {
    const zip = new JSZip();
    zip.file(
      "word/document.xml",
      `<w:document><w:body><w:p><w:r><w:rPr>${lang}</w:rPr><w:t>${text.repeat(3)}</w:t></w:r></w:p></w:body></w:document>`,
    );
    zip.file(
      "word/styles.xml",
      '<w:styles><w:docDefaults><w:rPrDefault><w:rPr><w:lang w:val="en-US" w:eastAsia="en-US"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>',
    );
    const a = await analyzeDocx(await zip.generateAsync({ type: "nodebuffer" }));
    return judgeDeclaredLanguage(a.metadata.language!, a).kind;
  }
  it("reads the language of right-to-left text where Word keeps it", async () => {
    expect(await word(SAMPLES.arabic!, '<w:lang w:bidi="ar-EG"/>')).toBe("ok");
    expect(await word(SAMPLES.arabic!, "")).toBe("script");
  });
  it("accepts Hindi marked with the ordinary language mark", async () => {
    expect(await word(SAMPLES.devanagari!, '<w:lang w:val="hi"/>')).toBe("ok");
    expect(await word(SAMPLES.devanagari!, "")).toBe("script");
  });
});

describe("whole pages marked as decoration", () => {
  const LIST = Array.from({ length: 12 }, (_, i) => `Plot ${i} was dug, raked and sown today`);
  const run = (pages: Array<[texts: string[], readable: number, described?: boolean]>) => {
    const d = new DecorationPages();
    pages.forEach(([t, r, p], i) => d.addPage(i + 1, t, r, p ?? false));
    return d.result();
  };
  it("names a page whose text is all decoration", () => {
    expect(
      run([
        [[], 2000],
        [LIST, 0],
      ]),
    ).toMatchObject({ count: 1, pages: [2] });
  });
  it("leaves a page with a tenth of its text readable", () => {
    const chars = LIST.join("").replace(/\s/g, "").length;
    expect(run([[LIST, Math.ceil(chars / 8)]])).toBeNull();
    expect(run([[LIST, Math.floor(chars / 20)]])?.pages).toEqual([1]);
  });
  it("does not count text that is decoration on another page too, whatever its page number", () => {
    const notice = (n: number) => [
      ...LIST.map((t) => `Notice: ${t.replace(/\d+/, "")}`),
      `Sheet ${n} of the notice`,
    ];
    expect(
      run([
        [notice(1), 0],
        [notice(2), 0],
      ]),
    ).toBeNull();
  });
  it("leaves a page with a described picture: chart labels are rightly decoration", () => {
    expect(run([[LIST, 0, true]])).toBeNull();
    const tree = { role: "Root", children: [{ role: "Figure", alt: "A map of the plots" }] };
    expect(hasDescribedPicture(tree)).toBe(true);
    expect(hasDescribedPicture({ role: "Root", children: [{ role: "Span", alt: "Plots" }] })).toBe(
      false,
    );
  });
  it("collects the text of nested marks, and stops where the mark ends", () => {
    const items = [
      { type: "beginMarkedContent", tag: "Artifact" },
      { type: "beginMarkedContentProps", tag: "Span" },
      { str: "in" },
      { type: "endMarkedContent" },
      { type: "endMarkedContent" },
      { str: "out" },
    ];
    expect(artifactTexts(items)).toEqual(["in"]);
  });
  it("leaves a mostly hidden document, and one without tags, to their own rules", () => {
    const decorationPages = { count: 1, pages: [2], chars: 300 };
    const some = { artifactVisibleChars: 300, taggedVisibleChars: 2700, decorationPages };
    expect(pagesMarkedAsArtifact({ hasStructTree: true }, some)?.share).toBeCloseTo(0.1);
    expect(pagesMarkedAsArtifact({ hasStructTree: false }, some)).toBeNull();
    const most = { ...some, taggedVisibleChars: 100 };
    expect(pagesMarkedAsArtifact({ hasStructTree: true }, most)).toBeNull();
  });
});

describe("Excel colors set by a rule", () => {
  const DARK = '<fill><patternFill><bgColor rgb="FF1F3864"/></patternFill></fill>';
  const PALE = '<fill><patternFill><bgColor rgb="FFFFFFCC"/></patternFill></fill>';
  const cf = (sqref: string, rule: string) =>
    `<conditionalFormatting sqref="${sqref}">${rule}</conditionalFormatting>`;
  const RULE = '<cfRule type="expression" dxfId="0" priority="1"/>';

  /** A1, B1 and A2 hold white text on no fill. */
  async function book(rules: string, dxf = DARK, cell = "") {
    const zip = new JSZip();
    const rel = (type: string, target: string) =>
      `<Relationships><Relationship Id="r1" Type="http://x/${type}" Target="${target}"/></Relationships>`;
    zip.file(
      "xl/workbook.xml",
      '<workbook><sheets><sheet name="S" r:id="r1"/></sheets></workbook>',
    );
    zip.file("xl/_rels/workbook.xml.rels", rel("worksheet", "worksheets/sheet1.xml"));
    zip.file(
      "xl/styles.xml",
      `<styleSheet><fonts><font><sz val="11"/></font><font><sz val="11"/><color rgb="FFFFFFFF"/></font></fonts><fills><fill><patternFill patternType="none"/></fill></fills><cellXfs><xf fontId="0" fillId="0"/><xf fontId="1" fillId="0"/></cellXfs><dxfs><dxf>${dxf}</dxf><dxf><font><color rgb="FF000000"/></font></dxf></dxfs></styleSheet>`,
    );
    const c = (r: string) =>
      cell && r === "A1"
        ? `<c r="A1" s="0" t="inlineStr"><is>${cell}</is></c>`
        : `<c r="${r}" s="1" t="inlineStr"><is><t>x</t></is></c>`;
    zip.file(
      "xl/worksheets/sheet1.xml",
      `<worksheet><sheetData><row r="1">${c("A1")}${c("B1")}</row><row r="2">${c("A2")}</row></sheetData>${rules}</worksheet>`,
    );
    return (await analyzeXlsx(await zip.generateAsync({ type: "nodebuffer" }))).contrast;
  }
  const cells = (c: Awaited<ReturnType<typeof book>>) =>
    c.failing.flatMap((f) => (f.places ?? []).flatMap((p) => p.cells));

  it("fails without a rule, on every cell", async () => {
    expect(cells(await book(""))).toEqual(["A1", "B1", "A2"]);
  });
  it("leaves out only the cells under the rule", async () => {
    const c = await book(cf("A1:B1", RULE));
    expect(cells(c)).toEqual(["A2"]);
    expect(c.unresolvedRuns).toBe(1);
  });
  it("reads whole rows, whole columns and several ranges", async () => {
    expect(cells(await book(cf("1:1", RULE)))).toEqual(["A2"]);
    expect(cells(await book(cf("$A:$A", RULE)))).toEqual(["B1"]);
    expect((await book(cf("A1 B1 A2", RULE))).failing).toHaveLength(0);
  });
  it("a rule that cannot make the text readable is no excuse", async () => {
    expect(cells(await book(cf("A1:B2", RULE), PALE)).sort()).toEqual(["A1", "A2", "B1"]);
    const bold = "<font><b/></font>";
    expect((await book(cf("A1:B2", RULE), bold)).failing).toHaveLength(1);
    const icons = '<cfRule type="iconSet" priority="1"><iconSet/></cfRule>';
    expect((await book(cf("A1:B2", icons))).failing).toHaveLength(1);
  });
  it("a rule that changes the text color can", async () => {
    const ink = '<cfRule type="cellIs" dxfId="1" priority="1"/>';
    expect((await book(cf("A1:B2", ink))).failing).toHaveLength(0);
  });
  it("two rules can share the work: one paints pale, the other colors the text", async () => {
    // Pale yellow alone does not help white text; black text on it does.
    const both = `${RULE}<cfRule type="cellIs" dxfId="1" priority="2"/>`;
    expect((await book(cf("A1:B2", both), PALE)).failing).toHaveLength(0);
  });
  it("makes no claim under a color scale, a data bar or a gradient", async () => {
    for (const type of ["colorScale", "dataBar"]) {
      const c = await book(cf("A1:B2", `<cfRule type="${type}" priority="1"/>`));
      expect(c.failing, type).toHaveLength(0);
    }
    const c = await book(cf("A1:B2", RULE), "<fill><gradientFill/></fill>");
    expect(c.failing).toHaveLength(0);
  });
  it("reads the rules Excel 2010 and later keep in the sheet's extension", async () => {
    const ext = `<extLst><ext><x14:conditionalFormattings><x14:conditionalFormatting><x14:cfRule type="expression" priority="1"><x14:dxf>${DARK}</x14:dxf></x14:cfRule><xm:sqref>A1:B1</xm:sqref></x14:conditionalFormatting></x14:conditionalFormattings></ext></extLst>`;
    expect(cells(await book(ext))).toEqual(["A2"]);
  });
  it("treats words colored inside a cell the same way", async () => {
    const words =
      '<r><t>Plain </t></r><r><rPr><color rgb="FFFFFFFF"/><sz val="11"/></rPr><t>white</t></r>';
    expect(cells(await book("", DARK, words))).toContain("A1");
    expect(cells(await book(cf("A1", RULE), DARK, words))).not.toContain("A1");
  });
  it("a thousand rules over a wide sheet cost seconds, not minutes", async () => {
    const zip = new JSZip();
    const row = (r: number) =>
      `<row r="${r}">${Array.from({ length: 250 }, (_, i) => {
        const n = i + 1;
        const col =
          (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : "") +
          String.fromCharCode(65 + ((n - 1) % 26));
        return `<c r="${col}${r}" s="1"><v>1</v></c>`;
      }).join("")}</row>`;
    zip.file(
      "xl/workbook.xml",
      '<workbook><sheets><sheet name="S" r:id="r1"/></sheets></workbook>',
    );
    zip.file(
      "xl/_rels/workbook.xml.rels",
      '<Relationships><Relationship Id="r1" Type="http://x/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    );
    zip.file(
      "xl/styles.xml",
      `<styleSheet><fonts><font><sz val="11"/></font><font><color rgb="FFFFFFFF"/></font></fonts><fills><fill><patternFill patternType="none"/></fill></fills><cellXfs><xf fontId="0" fillId="0"/><xf fontId="1" fillId="0"/></cellXfs><dxfs><dxf>${PALE}</dxf></dxfs></styleSheet>`,
    );
    const ranges = Array.from({ length: 999 }, (_, i) => cf(`A1:Z${100000 + i}`, RULE)).join("");
    zip.file(
      "xl/worksheets/sheet1.xml",
      `<worksheet><sheetData>${Array.from({ length: 400 }, (_, i) => row(i + 1)).join("")}</sheetData>${ranges}</worksheet>`,
    );
    const buf = await zip.generateAsync({ type: "nodebuffer" });
    const start = Date.now();
    const c = (await analyzeXlsx(buf)).contrast;
    expect(c.unresolvedRuns + c.failing.length).toBeGreaterThan(0);
    expect(Date.now() - start).toBeLessThan(15_000);
  }, 30_000);
  it("a rule it cannot place, or too many of them, silences the sheet, not the check", async () => {
    expect((await book(cf("#REF!", RULE))).failing).toHaveLength(0);
    const many = Array.from({ length: 1001 }, (_, i) => `Z${i + 1}`).join(" ");
    expect((await book(cf(many, RULE))).failing).toHaveLength(0);
  });
});
