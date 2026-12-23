/**
 * Is the document written in another alphabet than its declared language?
 * (2026-12-23, owner's decision: Chinese or Russian text declared as English.)
 *
 * languagePlausibility.ts compares common words, for seven languages that all
 * use the Latin alphabet. A Russian notice declared `en-US` has none of those
 * words, so nothing was said and it scored 100. The letters settle it: no
 * language written in the Latin alphabet is written mostly in Cyrillic.
 *
 * It must stay silent whenever there is honest doubt:
 *
 *   1. the declared language must be one that is written in the Latin alphabet,
 *   2. there must be enough letters, and one other script must outnumber the
 *      Latin letters three to one: a bilingual notice is not a mistake,
 *   3. the text must look like that language and not like a font with a broken
 *      character map, which turns any text into rare characters at random, and
 *   4. the file must not declare a language of that script anywhere.
 *
 * It counts the whole document, not the first page: a notice may open with a
 * page of English and go on for ten in Russian, or the other way round.
 */
import { primarySubtag } from "./languagePlausibility.js";

export type OtherScript = "cyrillic" | "chinese" | "japanese" | "korean" | "arabic" | "devanagari";

/** What a document is mostly written in, when that is not the Latin alphabet. */
export interface DominantScript {
  script: OtherScript;
  /** Letters of that script. */
  letters: number;
  latinLetters: number;
}

export interface ScriptMismatch extends DominantScript {
  /** The primary subtag declared ("en"). */
  declared: string;
}

/** Declared languages that are written in the Latin alphabet and no other. */
const LATIN_LANGUAGES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  nl: "Dutch",
  pl: "Polish",
  tl: "Tagalog",
  fil: "Filipino",
  vi: "Vietnamese",
  ht: "Haitian Creole",
};

export const latinLanguageName = (code: string): string => LATIN_LANGUAGES[code] ?? code;

interface ScriptFacts {
  /** Completes "…, but its text is written in …". */
  writtenIn: string;
  /** Completes "N of its letters are …". */
  letters: string;
  /** Fewest letters to judge by: a Chinese character is a syllable. */
  min: number;
  /** Languages written in it. One of them declared anywhere: no finding. */
  languages: string[];
}

export const SCRIPTS: Record<OtherScript, ScriptFacts> = {
  cyrillic: {
    writtenIn: "the Cyrillic alphabet, which Russian, Ukrainian and other languages use",
    letters: "Cyrillic",
    min: 200,
    languages:
      "ru uk be bg sr mk kk ky mn tg tt ba cv os ab ce av uz az tk rus ukr bel bul srp mkd kaz kir mon tgk".split(
        " ",
      ),
  },
  chinese: {
    writtenIn: "Chinese",
    letters: "Chinese",
    min: 100,
    languages: "zh yue cmn nan wuu hak zho chi ja jpn".split(" "),
  },
  japanese: {
    writtenIn: "Japanese",
    letters: "Japanese",
    min: 100,
    languages: ["ja", "jpn"],
  },
  korean: { writtenIn: "Korean", letters: "Korean", min: 100, languages: ["ko", "kor"] },
  arabic: {
    writtenIn: "the Arabic alphabet, which Arabic, Persian, Urdu and other languages use",
    letters: "Arabic",
    min: 200,
    languages: "ar fa ur ps ku ckb sd ug pa ks ara fas per prs urd pus".split(" "),
  },
  devanagari: {
    writtenIn: "the Devanagari alphabet, which Hindi, Nepali, Marathi and other languages use",
    letters: "Devanagari",
    min: 200,
    languages: "hi mr ne sa mai bho kok hin mar nep".split(" "),
  },
};

/** How many times the Latin letters the other script must be. */
const MIN_DOMINANCE = 3;

const set = (chars: string): Set<number> =>
  new Set([...chars.replace(/\s/g, "")].map((c) => c.codePointAt(0)!));

// What real text in each script is full of. A broken character map gives
// characters at random, which are almost never these.
const CYRILLIC_VOWELS = set("аеёиоуыэюяіїєАЕЁИОУЫЭЮЯІЇЄ");
const COMMON_HAN = set(
  "的一是不了在人有我他这中大来上国个到说们为子和你地出道也时年得就那要下以生会自着去之过家学对可她里后小么心多天而能好都然没日于起还发成事作当想看文无开用主行方又如前所本见经头面公同三已从动两長這來國個說們為時會過對裡後麼沒於還發當無開見經頭從動兩學",
);
const COMMON_HIRAGANA = set("のにはをたがでてとしれさるいなまりこもらす");
const COMMON_HANGUL = set("이다는은을를가의에하고도로지사한기해시어니수서대인있");
const COMMON_ARABIC = set("اليو");

/** Counts a document's letters by alphabet. Fed piece by piece, keeps no text. */
export class ScriptCensus {
  private latin = 0;
  private cyrillic = 0;
  private cyrillicVowels = 0;
  private han = 0;
  private commonHan = 0;
  private hiragana = 0;
  private commonHiragana = 0;
  private katakana = 0;
  private hangul = 0;
  private commonHangul = 0;
  private arabic = 0;
  private commonArabic = 0;
  private devanagari = 0;
  private devanagariSigns = 0;

  add(text: string): void {
    // PDFs often hold Arabic letters in their joined shapes, and Chinese ones
    // as "radicals": the same letters under other numbers.
    if (/[\u2e80-\u2fdf\uf900-\ufaff\ufb50-\ufdff\ufe70-\ufefc]/.test(text)) {
      text = text.normalize("NFKC");
    }
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c < 0x250) {
        if ((c | 32) >= 97 && (c | 32) <= 122) this.latin++;
        else if (c >= 0xc0 && c !== 0xd7 && c !== 0xf7) this.latin++;
      } else if (c >= 0x1e00 && c <= 0x1eff) this.latin++;
      else if (c >= 0x400 && c <= 0x52f) {
        this.cyrillic++;
        if (CYRILLIC_VOWELS.has(c)) this.cyrillicVowels++;
      } else if ((c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf)) {
        this.han++;
        if (COMMON_HAN.has(c)) this.commonHan++;
      } else if (c >= 0x3041 && c <= 0x3096) {
        this.hiragana++;
        if (COMMON_HIRAGANA.has(c)) this.commonHiragana++;
      } else if (c >= 0x30a1 && c <= 0x30fa) this.katakana++;
      else if (c >= 0xac00 && c <= 0xd7a3) {
        this.hangul++;
        if (COMMON_HANGUL.has(c)) this.commonHangul++;
      } else if ((c >= 0x620 && c <= 0x64a) || (c >= 0x671 && c <= 0x6d3)) {
        this.arabic++;
        if (COMMON_ARABIC.has(c)) this.commonArabic++;
      } else if (c >= 0x900 && c <= 0x963) {
        this.devanagari++;
        if (c <= 0x903 || (c >= 0x93e && c <= 0x94d)) this.devanagariSigns++;
      }
    }
  }

  /** The other script the document is mostly written in, or null. */
  dominant(): DominantScript | null {
    const kana = this.hiragana + this.katakana;
    const cjk = this.han + kana;
    const japanese = kana >= cjk * 0.15;
    const share = (part: number, whole: number) => part / Math.max(1, whole);
    const between = (v: number, low: number, high: number) => v >= low && v <= high;
    const found: Array<{ script: OtherScript; letters: number; real: boolean }> = [
      {
        script: "cyrillic",
        letters: this.cyrillic,
        real: between(share(this.cyrillicVowels, this.cyrillic), 0.3, 0.6),
      },
      {
        script: japanese ? "japanese" : "chinese",
        letters: cjk,
        real: japanese
          ? share(this.commonHiragana, this.hiragana) >= 0.5 && this.hiragana * 4 >= cjk
          : share(this.commonHan, this.han) >= 0.08,
      },
      {
        script: "korean",
        letters: this.hangul,
        real: share(this.commonHangul, this.hangul) >= 0.15,
      },
      {
        script: "arabic",
        letters: this.arabic,
        real: between(share(this.commonArabic, this.arabic), 0.2, 0.7),
      },
      {
        script: "devanagari",
        letters: this.devanagari,
        real: between(share(this.devanagariSigns, this.devanagari), 0.25, 0.6),
      },
    ];
    const top = found.reduce((a, b) => (b.letters > a.letters ? b : a));
    const others = found.reduce((n, f) => (f === top ? n : n + f.letters), this.latin);
    if (!top.real || top.letters < SCRIPTS[top.script].min) return null;
    if (top.letters < others * MIN_DOMINANCE) return null;
    return { script: top.script, letters: top.letters, latinLetters: this.latin };
  }
}

/** Whether a declared language is one this check can judge at all. */
export function isLatinLanguageTag(tag: string | null | undefined): boolean {
  const primary = primarySubtag(tag);
  if (!primary || !(primary in LATIN_LANGUAGES)) return false;
  // "sr-Cyrl": the tag names its script. Only Latin is Latin.
  const script = /-([A-Za-z]{4})(?:-|$)/.exec(tag!.trim());
  return !script || script[1]!.toLowerCase() === "latn";
}

/**
 * `declaredLanguages` is every language the file declares for any of its text,
 * or null when that could not be read, which is a reason to say nothing.
 */
export function detectScriptMismatch(
  dominant: DominantScript | null | undefined,
  declaredTag: string | null | undefined,
  declaredLanguages: readonly string[] | null | undefined,
): ScriptMismatch | null {
  if (!dominant || !declaredLanguages || !isLatinLanguageTag(declaredTag)) return null;
  const own = new Set(SCRIPTS[dominant.script].languages);
  if (declaredLanguages.some((l) => own.has(primarySubtag(l) ?? ""))) return null;
  return { ...dominant, declared: primarySubtag(declaredTag)! };
}

/** The gate's reason (3.1.1), worded once for every format. */
export function scriptMismatchGateReason(
  m: ScriptMismatch,
  declared: string,
  noun: "document" | "presentation",
): string {
  return `The ${noun} declares its language as "${declared}" (${latinLanguageName(m.declared)}), but its text is written in ${SCRIPTS[m.script].writtenIn} (${m.letters.toLocaleString()} ${SCRIPTS[m.script].letters} letters, ${m.latinLetters.toLocaleString()} Latin ones), and no such language is declared anywhere in the file. A screen reader follows the declaration, so it reads the ${noun} with the wrong rules or skips it.`;
}
