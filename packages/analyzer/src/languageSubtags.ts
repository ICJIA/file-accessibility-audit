/**
 * Is a language tag's primary subtag a real language? (2026-12-04)
 *
 * A declared language is used by a screen reader to choose a voice and its
 * pronunciation rules. The shape check that came first accepted any two or
 * three letters, so "zz", "xx" and "und" ("undetermined") counted as a
 * declared language and earned full credit: the document said nothing a
 * screen reader could use, and passed WCAG 3.1.1.
 *
 * WHAT IS CHECKED, and what deliberately is not:
 *   - a TWO-letter primary subtag must be one of the ISO 639-1 codes. There
 *     are 184 of them and the list is closed, so it can be carried whole.
 *     Six codes the standard has since replaced are kept, because software
 *     still writes them ("iw" for Hebrew, "in" for Indonesian, "ji", "jw",
 *     "mo", "sh");
 *   - a THREE-letter primary subtag is accepted unless it is one of the codes
 *     the standard reserves for "not a language": "und" (undetermined),
 *     "zxx" (no linguistic content), "mis" (uncoded), "mul" (multiple), and
 *     the private-use range "qaa"–"qtz". ISO 639-3 has some 7,900 three-letter
 *     codes; carrying them all here to reject a mistyped one would trade a
 *     rare miss for a real risk of refusing a legitimate language, so a
 *     well-shaped three-letter code that is none of the above passes — "eng",
 *     "fra", "spa" and every other real one included.
 *
 * Whether a VALID code is the RIGHT one for the text is a different question,
 * answered (cautiously) by languagePlausibility.ts.
 */
const ISO_639_1 = new Set(
  (
    "aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy " +
    "da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu " +
    "hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb " +
    "lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om " +
    "or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw " +
    "ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu " +
    // Replaced by the standard, still written by software.
    "in iw ji jw mo sh"
  ).split(" "),
);

/** ISO 639-2's codes for "this is not a language". */
const NOT_A_LANGUAGE = new Set(["und", "zxx", "mis", "mul"]);

/** `primary` is the first subtag of a tag, in any case ("en" of "en-US"). */
export function isRealLanguageSubtag(primary: string): boolean {
  const p = primary.toLowerCase();
  if (/^[a-z]{2}$/.test(p)) return ISO_639_1.has(p);
  if (/^[a-z]{3}$/.test(p)) {
    if (NOT_A_LANGUAGE.has(p)) return false;
    // qaa–qtz: reserved for private use.
    return !(p[0] === "q" && p[1]! >= "a" && p[1]! <= "t");
  }
  return false;
}
