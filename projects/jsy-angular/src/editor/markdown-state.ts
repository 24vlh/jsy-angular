import { type LinePiece, readPieces } from "./markdown-line";

/** One part of a text in Markdown. */
export type MarkdownBlock =
  | { readonly kind: "paragraph"; readonly content: readonly LinePiece[] }
  | { readonly kind: "heading"; readonly depth: number; readonly content: readonly LinePiece[] }
  | { readonly kind: "code"; readonly text: string }
  | { readonly kind: "quote"; readonly blocks: readonly MarkdownBlock[] }
  | {
      readonly kind: "list";
      /** The first number, or null for a list with points. */
      readonly start: number | null;
      /** Empty lines between the entries make each of them a paragraph of its own. */
      readonly loose: boolean;
      readonly entries: readonly (readonly MarkdownBlock[])[];
    }
  | { readonly kind: "rule" };

/** Deeper than this nobody writes, and a hostile text could end the page. */
const DEEPEST = 8;

const HEADING = /^ {0,3}(#{1,6})(?:[ \t]|$)/;
const UNDERLINE = /^ {0,3}(?:(=+)|-+)[ \t]*$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const QUOTE = /^ {0,3}> ?/;
const ENTRY = /^( {0,3})(?:([-*+])|([0-9]{1,9})([.)]))( {1,4}(?=\S)|[ \t]|$)/;

const empty = (line: string | undefined) => !line?.trim();

function fenceOf(line: string) {
  const [, signs] = FENCE.exec(line) ?? [];
  // A grave accent after the signs means code inside a line.
  return signs && !(signs[0] === "`" && line.trim().slice(signs.length).includes("`"))
    ? signs
    : null;
}

function closes(line: string, signs: string) {
  const last = line.trim();
  return last.length >= signs.length && !last.replaceAll(signs[0], "");
}

/** Which list a line belongs to, or null when it begins no entry. */
function entryOf(line: string) {
  const found = RULE.test(line) ? null : ENTRY.exec(line);
  if (!found) return null;
  const [all, , point, number, after] = found;
  return { width: all.length, type: point ?? after, start: number ? Number(number) : null };
}

/** Whether a line ends the paragraph before it without an empty line between them. */
function interrupts(line: string) {
  if (HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || fenceOf(line)) return true;
  const entry = entryOf(line);
  return !!entry && (entry.start ?? 1) === 1 && !empty(line.slice(entry.width));
}

function endOfParagraph(lines: readonly string[], from: number) {
  let end = from + 1;
  while (end < lines.length && !empty(lines[end])) {
    if (UNDERLINE.test(lines[end])) return end + 1;
    if (interrupts(lines[end])) break;
    end++;
  }
  return end;
}

function endOfCode(lines: readonly string[], from: number, signs: string) {
  const last = lines.findIndex((line, at) => at > from && closes(line, signs));
  return last < 0 ? lines.length : last + 1;
}

function endOfQuote(lines: readonly string[], from: number) {
  let end = from + 1;
  while (end < lines.length && !empty(lines[end])) {
    if (!QUOTE.test(lines[end]) && interrupts(lines[end])) break;
    end++;
  }
  return end;
}

const indent = (line: string) => line.length - line.trimStart().length;

/** Where the entry ends that begins here. Its lines stand below its words. */
function endOfEntry(lines: readonly string[], from: number, width: number) {
  let end = from + 1;
  while (end < lines.length) {
    const line = lines[end];
    if (empty(line)) {
      // An empty line belongs to the entry only when something of it follows.
      let next = end + 1;
      while (next < lines.length && empty(lines[next])) next++;
      if (next >= lines.length || indent(lines[next]) < width) return end;
      end = next;
    } else if (indent(line) < width && (interrupts(line) || entryOf(line) || empty(lines[end - 1])))
      return end;
    end++;
  }
  return end;
}

function readList(lines: readonly string[], deep: number): MarkdownBlock {
  const first = entryOf(lines[0]);
  const entries: (readonly MarkdownBlock[])[] = [];
  let [at, loose] = [0, false];
  while (at < lines.length) {
    const width = entryOf(lines[at])?.width ?? 0;
    const end = endOfEntry(lines, at, width);
    const own = lines.slice(at, end);
    const inside = own.map((line, i) => line.slice(i ? Math.min(width, indent(line)) : width));
    const blocks = readLines(inside, deep + 1);
    loose ||= blocks.length > 1 && own.some(empty) && blocks[1]?.kind === "paragraph";
    entries.push(blocks);
    at = end;
    while (at < lines.length && empty(lines[at])) {
      at++;
      loose ||= at < lines.length;
    }
  }
  return { kind: "list", start: first?.start ?? null, loose, entries };
}

function endOfList(lines: readonly string[], from: number) {
  const first = entryOf(lines[from]);
  let [at, end] = [from, from];
  while (at < lines.length) {
    const entry = entryOf(lines[at]);
    if (entry?.type !== first?.type || !entry) break;
    end = endOfEntry(lines, at, entry.width);
    at = end;
    while (at < lines.length && empty(lines[at])) at++;
  }
  return end;
}

function endOfBlock(lines: readonly string[], from: number, deep: number) {
  const line = lines[from];
  const signs = fenceOf(line);
  if (signs) return endOfCode(lines, from, signs);
  if (HEADING.test(line) || RULE.test(line)) return from + 1;
  if (deep < DEEPEST && QUOTE.test(line)) return endOfQuote(lines, from);
  if (deep < DEEPEST && entryOf(line)) return endOfList(lines, from);
  return endOfParagraph(lines, from);
}

function readBlock(lines: readonly string[], deep: number): MarkdownBlock {
  const [line] = lines;
  const signs = fenceOf(line);
  if (signs) {
    const closed = lines.length > 1 && closes(lines[lines.length - 1], signs);
    const space = indent(line);
    const inside = lines.slice(1, closed ? -1 : undefined);
    const text = inside.map((one) => one.slice(Math.min(space, indent(one)))).join(`\n`);
    return { kind: "code", text };
  }
  const [found, marks] = HEADING.exec(line) ?? [];
  if (found) {
    const words = line
      .slice(found.length)
      .trim()
      .replace(/(?:^|[ \t])#+$/, "");
    return { kind: "heading", depth: marks.length, content: readPieces(words.trim()) };
  }
  if (RULE.test(line)) return { kind: "rule" };
  if (deep < DEEPEST && QUOTE.test(line)) {
    const inside = lines.map((one) => one.replace(QUOTE, ""));
    return { kind: "quote", blocks: readLines(inside, deep + 1) };
  }
  if (deep < DEEPEST && entryOf(line)) return readList(lines, deep);
  const under = lines.length > 1 ? UNDERLINE.exec(lines.at(-1) ?? "") : null;
  const words = lines.slice(0, under ? -1 : undefined).map((one) => one.trimStart());
  const content = readPieces(words.join(`\n`).trimEnd());
  return under
    ? { kind: "heading", depth: under[1] ? 1 : 2, content }
    : { kind: "paragraph", content };
}

function readLines(
  lines: readonly string[],
  deep: number,
  read: (lines: readonly string[]) => MarkdownBlock = (own) => readBlock(own, deep),
) {
  const blocks: MarkdownBlock[] = [];
  let at = 0;
  while (at < lines.length) {
    if (empty(lines[at])) {
      at++;
      continue;
    }
    const end = endOfBlock(lines, at, deep);
    blocks.push(read(lines.slice(at, end)));
    at = end;
  }
  return blocks;
}

/**
 * Reads a text again and again while somebody writes it. A part that did not change stays the same
 * object, so the page draws only the part that did.
 */
export function markdownReader() {
  let known = new Map<string, MarkdownBlock[]>();
  return (text: string): readonly MarkdownBlock[] => {
    const now = new Map<string, MarkdownBlock[]>();
    const blocks = readLines(text.split(/\r?\n|\r/), 0, (lines) => {
      const words = lines.join(`\n`);
      // The same words can stand in two places, and each needs a part of its own.
      const block = known.get(words)?.shift() ?? readBlock(lines, 0);
      const same = now.get(words);
      if (same) same.push(block);
      else now.set(words, [block]);
      return block;
    });
    known = now;
    return blocks;
  };
}

/** The depth of the largest heading, wherever it stands. Most texts begin with the second one. */
export function largestHeading(blocks: readonly MarkdownBlock[]): number {
  let largest = 6;
  for (const block of blocks) {
    if (block.kind === "heading") largest = Math.min(largest, block.depth);
    else if (block.kind === "quote") largest = Math.min(largest, largestHeading(block.blocks));
    else if (block.kind === "list")
      for (const entry of block.entries) largest = Math.min(largest, largestHeading(entry));
  }
  return largest;
}
