import { plainText, searchWords } from "../search-text";

export interface JsyTextPart {
  readonly text: string;
  readonly match: boolean;
}

/** The text in parts that match a word of the query and parts that do not. Nothing is lost. */
export function markMatches(text: string, query: string): readonly JsyTextPart[] {
  const words = searchWords(query);
  if (!words.length || !text) return [{ text, match: false }];
  // A sign can become two letters or none, so every plain letter knows where it came from.
  const signs = Array.from(text);
  const places: number[] = [];
  let plain = "";
  for (const [place, sign] of signs.entries()) {
    const letters = plainText(sign);
    plain += letters;
    for (let index = 0; index < letters.length; index += 1) places.push(place);
  }
  const marked = new Set<number>();
  for (const word of words) {
    for (let at = plain.indexOf(word); at >= 0; at = plain.indexOf(word, at + word.length))
      for (const place of places.slice(at, at + word.length)) marked.add(place);
  }
  const parts: { text: string; match: boolean }[] = [];
  for (const [place, sign] of signs.entries()) {
    const last = parts.at(-1);
    // An accent that stands alone belongs to the letter before it.
    const accent = last && /^\p{Mark}$/u.test(sign);
    const match = accent ? last.match : marked.has(place);
    if (last?.match === match) last.text += sign;
    else parts.push({ text: sign, match });
  }
  return parts;
}
