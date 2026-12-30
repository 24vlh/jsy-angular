export interface CodeWord {
  /** One part, or several where a word that is longer than a line may end it. */
  readonly parts: readonly string[];
  readonly whole: boolean;
}

/** An address, or the name of a machine with its port. */
const ADDRESS = /:\/\/|[a-z0-9\]]:[0-9]{2,5}(?![a-z0-9])/i;
/** After a slash and before a port, a dot or a value, so that each of them stays readable. */
const SEAMS = /(?<=\/)(?!\/|$)|(?<!^)(?=[.?&#]|:\d)/;
/** Nobody reads a longer one, and each part costs an element. */
const LONGEST_ADDRESS = 2000;

/**
 * Finds the words that a browser would tear at the end of a line. It may end a line after a hyphen
 * or a question mark, and an option such as --station in two pieces reads as another command. An
 * address that is longer than a line would break anywhere, also inside its port.
 */
export function codeWords(text: string): readonly CodeWord[] {
  const words: CodeWord[] = [];
  let at = 0;
  // Word by word, so a long line without spaces takes no longer than its length.
  for (const { 0: word, index } of text.matchAll(/\S+/g)) {
    const address = word.length <= LONGEST_ADDRESS && ADDRESS.test(word);
    if (!address && !/[-?]./s.test(word)) continue;
    if (at < index) words.push({ parts: [text.slice(at, index)], whole: false });
    words.push({ parts: address ? word.split(SEAMS) : [word], whole: true });
    at = index + word.length;
  }
  if (at < text.length) words.push({ parts: [text.slice(at)], whole: false });
  return words;
}
