/** Two letters at most: the first and the last word. A name in one word gives one. */
export function initials(name: string) {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word));
  const first = (word: string) => {
    const start = word.replace(/^[^\p{L}\p{N}]+/u, "");
    const [letter] = new Intl.Segmenter().segment(start);
    return letter.segment.toLocaleUpperCase();
  };
  const last = words.length > 1 ? words[words.length - 1] : null;
  return [words[0], last].flatMap((word) => (word ? [first(word)] : [])).join("");
}

/** The same colour for the same person on every page. */
export function toneOf(key: string, tones = 6) {
  let sum = 0;
  for (const letter of key) sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) % 1_000_003;
  return (sum % tones) + 1;
}
