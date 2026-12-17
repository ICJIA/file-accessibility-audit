export interface PhraseLink {
  phrase: string;
  to: string;
}
export interface TextPart {
  text: string;
  to?: string;
}

/**
 * Cuts a plain text into parts, with the FIRST appearance of each phrase as a
 * link. A phrase the text does not contain is left out, so an announcement's
 * short and full texts can share one list.
 */
export function linkPhrases(text: string, links: readonly PhraseLink[] = []): TextPart[] {
  let parts: TextPart[] = [{ text }];
  for (const { phrase, to } of links) {
    const i = phrase ? parts.findIndex((p) => !p.to && p.text.includes(phrase)) : -1;
    if (i < 0) continue;
    const whole = parts[i]!.text;
    const at = whole.indexOf(phrase);
    const cut: TextPart[] = [
      { text: whole.slice(0, at) },
      { text: phrase, to },
      { text: whole.slice(at + phrase.length) },
    ];
    parts = [...parts.slice(0, i), ...cut.filter((p) => p.text), ...parts.slice(i + 1)];
  }
  return parts;
}
