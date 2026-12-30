import { safeAddress } from "./markdown-line";

/** Put these words in the place of a part of the text, and choose what a person goes on with. */
export interface TextChange {
  readonly from: number;
  readonly to: number;
  readonly words: string;
  readonly start: number;
  readonly end: number;
}

export type JsyEditorTool =
  "heading" | "bold" | "italic" | "bullets" | "numbers" | "quote" | "link" | "picture" | "code";

export type LineTool = "heading" | "bullets" | "numbers" | "quote";
export type WordTool = "bold" | "italic" | "code";

/** What stands before the words of a line: the quote, the space and the sign of a list or heading. */
const LINE = /^((?:> ?)*)([ \t]*)((?:#{1,6}|[-*+]|[0-9]{1,9}[.)])(?: +|$))?/;
const KINDS: Readonly<Record<LineTool, RegExp>> = {
  heading: /^#/,
  bullets: /^[-*+]/,
  numbers: /^[0-9]/,
  quote: /^>/,
};
const FENCE = "```";
const WORD = /[\p{L}\p{M}\p{N}]/u;
/** Languages without spaces between the words are counted by their signs, as people do there. */
const WORDS =
  /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]|(?:(?![\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])[\p{L}\p{M}\p{N}])+(?:['’-](?:(?![\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])[\p{L}\p{M}\p{N}])+)*/gu;
const PER_MINUTE = 200;

const lineStart = (text: string, at: number) => text.lastIndexOf(`\n`, at - 1) + 1;
const lineEnd = (text: string, at: number) => {
  const end = text.indexOf(`\n`, at);
  return end < 0 ? text.length : end;
};

/** The words of a text without the addresses of its links and pictures. */
export function countWords(text: string) {
  let count = 0;
  for (const _ of text.replaceAll(/\]\([^)\n]*\)/g, "]").matchAll(WORDS)) count++;
  return count;
}

export const minutesToRead = (words: number) => Math.max(1, Math.round(words / PER_MINUTE));

function wrapLines(text: string, start: number, end: number, mark: string): TextChange {
  const [from, to] = [lineStart(text, start), lineEnd(text, end)];
  const lines = text
    .slice(from, to)
    .split(`\n`)
    .map((line) => {
      const { 0: before } = LINE.exec(line) ?? [""];
      return { before, words: line.slice(before.length).trim() };
    });
  const inside = (words: string) =>
    words.length > 2 * mark.length && words.startsWith(mark) && words.endsWith(mark);
  const on = lines.every(({ words }) => !words || inside(words));
  const words = lines
    .map(({ before, words }) => {
      if (!words) return before;
      return before + (on ? words.slice(mark.length, -mark.length) : mark + words + mark);
    })
    .join(`\n`);
  return { from, to, words, start: from, end: from + words.length };
}

/** Lines of code stay as they are between two lines of signs. */
function wrapCode(text: string, start: number, end: number): TextChange {
  const [from, to] = [lineStart(text, start), lineEnd(text, end)];
  const inside = text.slice(from, to);
  const [before, after] = [`${FENCE}\n`, `\n${FENCE}`];
  if (text.slice(0, from).endsWith(before) && text.startsWith(after, to)) {
    const first = from - before.length;
    const last = first + inside.length;
    return { from: first, to: to + after.length, words: inside, start: first, end: last };
  }
  const first = from + before.length;
  return { from, to, words: before + inside + after, start: first, end: first + inside.length };
}

/** Bold, italic or code on the chosen words. A second press takes it away again. */
export function markWords(text: string, start: number, end: number, tool: WordTool): TextChange {
  const chosen = text.slice(start, end);
  // A sign beside a space does nothing, and a double click often chooses the space too.
  const from = start + (chosen.trim() ? chosen.length - chosen.trimStart().length : 0);
  const to = chosen.trim() ? from + chosen.trim().length : start;
  const words = text.slice(from, to);
  const inWord = WORD.test(text[from - 1] ?? "") || WORD.test(text[to] ?? "");
  const mark = { bold: "**", italic: words && inWord ? "*" : "_", code: "`" }[tool];
  if (words.includes(`\n`))
    return tool === "code" ? wrapCode(text, from, to) : wrapLines(text, from, to, mark);
  const size = mark.length;
  if (text.slice(from - size, from) === mark && text.slice(to, to + size) === mark && from >= size)
    return { from: from - size, to: to + size, words, start: from - size, end: to - size };
  if (words.length > 2 * size && words.startsWith(mark) && words.endsWith(mark)) {
    const inner = words.slice(size, -size);
    return { from, to, words: inner, start: from, end: from + inner.length };
  }
  return { from, to, words: mark + words + mark, start: from + size, end: to + size };
}

/** A heading, a list or a quote on every chosen line. A second press takes it away again. */
export function markLines(text: string, start: number, end: number, tool: LineTool): TextChange {
  const from = lineStart(text, start);
  // A choice that ends at the beginning of a line does not mean that line.
  const to = lineEnd(text, end > start && text[end - 1] === `\n` ? end - 1 : end);
  const lines = text.slice(from, to).split(`\n`);
  const read = lines.map((line) => {
    const [all = "", quote = "", space = "", sign = ""] = LINE.exec(line) ?? [];
    return { quote, space, sign, words: line.slice(all.length) };
  });
  // Empty lines between the chosen ones stay empty.
  const used = (i: number) => lines.length === 1 || !!lines[i].trim();
  const has = ({ quote, sign }: (typeof read)[number]) =>
    KINDS[tool].test(tool === "quote" ? quote : sign);
  const on = read.every((line, i) => !used(i) || has(line));
  let number = 0;
  const changed = read.map((line, i) => {
    if (!used(i)) return lines[i];
    const { quote, space, sign, words } = line;
    if (tool === "quote")
      return (on ? quote.replace(/^> ?/, "") : `> ${quote}`) + space + sign + words;
    number++;
    const next = { heading: "## ", bullets: "- ", numbers: `${number}. ` }[tool];
    return quote + space + (on ? "" : next) + words;
  });
  const words = changed.join(`\n`);
  if (lines.length > 1) return { from, to, words, start: from, end: from + words.length };
  // The place in the words stays, wherever it was.
  const place = (at: number) => Math.max(from, at + words.length - lines[0].length);
  return { from, to, words, start: place(start), end: place(end) };
}

/** Enter in a list or a quote goes on with it, and on an empty line it ends it. */
export function continueLine(text: string, at: number): TextChange | null {
  const from = lineStart(text, at);
  const line = text.slice(from, lineEnd(text, at));
  const [all, quote = "", space = "", sign = ""] = LINE.exec(line) ?? [];
  const listed = sign && !sign.startsWith("#");
  if (all === undefined || !(quote || listed) || at < from + all.length) return null;
  if (!line.slice(all.length).trim()) {
    const kept = listed ? quote : "";
    const start = from + kept.length;
    return { from, to: from + line.length, words: kept, start, end: start };
  }
  const number = Number.parseInt(sign, 10);
  const next = Number.isNaN(number) ? sign : sign.replace(/^[0-9]+/, String(number + 1));
  const words = `\n${quote}${listed ? space + next : ""}`;
  return { from: at, to: at, words, start: at + words.length, end: at + words.length };
}

const HELD: Readonly<Record<string, string>> = {
  " ": "%20",
  "(": "%28",
  ")": "%29",
  "<": "%3C",
  ">": "%3E",
};

/** A link, or a picture with its description, in the place of the chosen words. */
export function placeAddress(
  from: number,
  to: number,
  { words, address, picture }: { words: string; address: string; picture?: boolean },
): TextChange {
  const shown = words
    .trim()
    .replaceAll(/\s+/g, " ")
    .replaceAll(/[\\[\]]/g, "\\$&");
  const target = address.trim().replaceAll(/[ ()<>]/g, (sign) => HELD[sign]);
  const made = `${picture ? "!" : ""}[${shown}](${target})`;
  return { from, to, words: made, start: from + made.length, end: from + made.length };
}

/** What a person typed as an address, or null when it opens nothing. */
export function readAddress(typed: string, picture = false) {
  const address = typed.trim();
  // Most people leave the beginning out.
  const whole = /^www\./i.test(address) ? `https://${address}` : address;
  const known = /^(?:https?:\/\/[^/]|mailto:.|tel:.|\.{0,2}\/|[#?].)/i.test(whole);
  return known && safeAddress(whole, picture) ? whole : null;
}

/** The same in a field for an address. The name of a file may hold spaces there, the name of a site not. */
export function typedAddress(typed: string, picture = false) {
  const address = readAddress(typed.trim().replaceAll(" ", "%20"), picture);
  return address && URL.canParse(address, "https://example.com") ? address : null;
}

/** Text from a page or a word processor without signs that nobody sees, and with lists as lists. */
export function cleanPaste(text: string) {
  return (
    text
      .replaceAll(/[\p{Zl}\p{Zp}]/gu, `\n`)
      // Khmer, Lao, Burmese and Thai need the space without a width between their words.
      .replaceAll(/\u00ad|\ufeff|(?<![\p{sc=Khmr}\p{sc=Laoo}\p{sc=Mymr}\p{sc=Thai}])\u200b/gu, "")
      .replaceAll(/^([ \t]*)(?:[•·▪◦‣⁃○●■\uf0b7♦\uf0a7]|o(?=\t))[\t \u00a0]+/gmu, "$1- ")
      .replaceAll(/^([ \t]*)([0-9]{1,9})[.)]\t+/gm, "$1$2. ")
  );
}

/** What a paste should do, or null when the browser does the right thing by itself. */
export function pasteChange(
  text: string,
  start: number,
  end: number,
  pasted: string,
): TextChange | null {
  const plain = pasted.replaceAll(/\r?\n|\r/g, `\n`);
  const chosen = text.slice(start, end);
  const address = /^https?:\/\/\S+$/i.test(plain.trim()) ? readAddress(plain) : null;
  if (address && chosen.trim() && !chosen.includes(`\n`) && !readAddress(chosen))
    return placeAddress(start, end, { words: chosen, address });
  const words = cleanPaste(plain);
  const after = start + words.length;
  return words === plain ? null : { from: start, to: end, words, start: after, end: after };
}
