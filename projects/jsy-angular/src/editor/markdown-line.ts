/** A piece of a line. What nobody knows stays text, so a text from a person never becomes code. */
export type LinePiece =
  | { readonly kind: "text" | "code"; readonly text: string }
  | { readonly kind: "strong" | "emphasis"; readonly content: readonly LinePiece[] }
  | { readonly kind: "link"; readonly address: string; readonly content: readonly LinePiece[] }
  | { readonly kind: "picture"; readonly address: string; readonly words: string }
  | { readonly kind: "break" };

/** A link or a picture between its brackets. */
interface Target {
  readonly picture: boolean;
  /** Where its words begin and end, and where the text goes on. */
  readonly from: number;
  readonly to: number;
  readonly end: number;
  readonly address: string;
}

/** Some stars or low lines in a row. */
interface Signs {
  readonly sign: string;
  readonly size: number;
  readonly opens: boolean;
  readonly closes: boolean;
  left: number;
  /** Where they stand in the pieces so far. */
  readonly at: number;
}

const PUNCTUATION = /[!-/:-@[-`{-~]/;
const APART = /[\p{P}\p{S}]/u;
const PLAIN = /[^\\`*_[\]!<\n]+/y;
const WRITTEN_ADDRESS = /<((?:https?:\/\/|mailto:)[^\s<>]+)>/y;
const TARGET =
  /\([\t \n]*(?:<([^<>\n]*)>|((?:[^\s()\\]|\\.|\((?:[^\s()\\]|\\.)*\))*))(?:[\t \n]+(?:"[^"]*"|'[^']*'))?[\t \n]*\)/y;

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const text = (words: string): LinePiece => ({ kind: "text", text: words });
const unescaped = (words: string) =>
  words.replace(/\\(.)/g, (all, sign) => (PUNCTUATION.test(sign) ? sign : all));

function matchAt(pattern: RegExp, words: string, at: number) {
  pattern.lastIndex = at;
  return pattern.exec(words);
}

/** Only addresses that open a page, a mail or a call. Everything else could run something. */
export function safeAddress(address: string, picture = false) {
  // A browser leaves such signs out before it reads the address.
  if (!address || Array.from(address).some((sign) => sign <= " " || sign === `\u007f`))
    return false;
  const [scheme] = SCHEME.exec(address) ?? [];
  if (!scheme) return true;
  return /^https?:$/i.test(scheme) || (!picture && /^(?:mailto|tel):$/i.test(scheme));
}

/** The end of the code that begins here. Each length is looked up once, also in a hostile text. */
function codeEnds(words: string) {
  const places = new Map<number, number[]>();
  for (const { 0: run, index } of words.matchAll(/`+/g)) {
    const known = places.get(run.length);
    if (known) known.push(index);
    else places.set(run.length, [index]);
  }
  for (const known of places.values()) known.reverse();
  return (at: number, size: number) => {
    const known = places.get(size) ?? [];
    while (known.length && known[known.length - 1] < at + size) known.pop();
    return known.at(-1);
  };
}

function runAt(words: string, at: number) {
  let end = at + 1;
  while (words[end] === words[at]) end++;
  return end - at;
}

/** Find the brackets that belong together before the stars, because a link wins over them. */
function findTargets(words: string) {
  const targets = new Map<number, Target>();
  if (!words.includes("](")) return targets;
  const codeEnd = codeEnds(words);
  let open: { readonly at: number; readonly picture: boolean }[] = [];
  for (let at = 0; at < words.length; at++) {
    const sign = words[at];
    if (sign === "\\") at++;
    else if (sign === "`") {
      const size = runAt(words, at);
      at = (codeEnd(at, size) ?? at) + size - 1;
    } else if (sign === "[")
      open.push({ at, picture: words[at - 1] === "!" && words[at - 2] !== "\\" });
    else if (sign === "]") {
      const start = open.pop();
      const target = start && matchAt(TARGET, words, at + 1);
      if (!target) continue;
      const address = unescaped(target[1] ?? target[2] ?? "");
      if (!safeAddress(address, start.picture)) continue;
      const end = at + 1 + target[0].length;
      targets.set(start.at, { picture: start.picture, from: start.at + 1, to: at, end, address });
      // A link inside a link has no place to go.
      if (!start.picture) open = open.filter(({ picture }) => picture);
      at = end - 1;
    }
  }
  return targets;
}

/** Whether stars and low lines can begin or end something here, by the rules of CommonMark. */
function readSigns(words: string, at: number, place: number): Signs {
  const sign = words[at];
  const size = runAt(words, at);
  const [before, after] = [words[at - 1] ?? " ", words[at + size] ?? " "];
  const [spaceBefore, spaceAfter] = [/\s/.test(before), /\s/.test(after)];
  const [apartBefore, apartAfter] = [APART.test(before), APART.test(after)];
  const left = !spaceAfter && (!apartAfter || spaceBefore || apartBefore);
  const right = !spaceBefore && (!apartBefore || spaceAfter || apartAfter);
  const inWord = sign === "_";
  return {
    sign,
    size,
    opens: left && (!inWord || !right || apartBefore),
    closes: right && (!inWord || !left || apartAfter),
    left: size,
    at: place,
  };
}

function pairs(opener: Signs, closer: Signs) {
  if (opener.sign !== closer.sign) return false;
  if (!opener.closes && !closer.opens) return true;
  return (opener.size + closer.size) % 3 !== 0 || (opener.size % 3 === 0 && closer.size % 3 === 0);
}

function joined(pieces: readonly LinePiece[]) {
  const all: LinePiece[] = [];
  for (const piece of pieces) {
    const last = all.at(-1);
    if (piece.kind !== "text") all.push(piece);
    else if (last?.kind === "text") all[all.length - 1] = text(last.text + piece.text);
    else if (piece.text) all.push(piece);
  }
  return all;
}

/** Collects the pieces of a line and closes bold and italic when their second signs arrive. */
class Pieces {
  private readonly all: LinePiece[] = [];
  private open: Signs[] = [];
  /** Below these places no opener fits any more. It keeps a hostile text from taking minutes. */
  private readonly tried = new Map<string, number>();

  add(piece: LinePiece) {
    this.all.push(piece);
  }

  signs(words: string, at: number) {
    const signs = readSigns(words, at, this.all.length);
    if (signs.closes) while (signs.left && this.close(signs));
    if (!signs.left) return signs.size;
    const rest = { ...signs, at: this.all.length };
    if (signs.opens) this.open.push(rest);
    this.add(text(signs.sign.repeat(signs.left)));
    return signs.size;
  }

  finish() {
    return joined(this.all);
  }

  private close(closer: Signs) {
    const kind = [closer.sign, closer.opens, closer.size % 3].join();
    const first = this.tried.get(kind) ?? 0;
    let place = this.open.length - 1;
    while (place >= first && !pairs(this.open[place], closer)) place--;
    if (place < first) {
      this.tried.set(kind, this.open.length);
      return false;
    }
    const opener = this.open[place];
    const size = Math.min(2, opener.left, closer.left);
    const content = joined(this.all.splice(opener.at + 1));
    opener.left -= size;
    closer.left -= size;
    this.open.length = place + (opener.left ? 1 : 0);
    this.all.length = opener.at;
    if (opener.left) this.add(text(opener.sign.repeat(opener.left)));
    this.add({ kind: size === 2 ? "strong" : "emphasis", content });
    for (const [name, limit] of this.tried) this.tried.set(name, Math.min(limit, this.open.length));
    return true;
  }
}

/** Bold, italic, code, links and pictures in the words of one paragraph. */
export function readPieces(words: string): readonly LinePiece[] {
  const targets = findTargets(words);
  const codeEnd = codeEnds(words);
  const pieces = new Pieces();
  let at = 0;
  while (at < words.length) {
    const sign = words[at];
    const target = targets.get(sign === "!" ? at + 1 : at);
    const written = sign === "<" ? matchAt(WRITTEN_ADDRESS, words, at) : null;
    if (target && target.picture === (sign === "!")) {
      const { from, to, address } = target;
      const inner = words.slice(from, to);
      if (target.picture) pieces.add({ kind: "picture", address, words: unescaped(inner) });
      else pieces.add({ kind: "link", address, content: readPieces(inner) });
      at = target.end;
    } else if (written) {
      const [all, address] = written;
      const content = [text(address.replace(/^mailto:/, ""))];
      pieces.add({ kind: "link", address, content });
      at += all.length;
    } else if (sign === "*" || sign === "_") at += pieces.signs(words, at);
    else if (sign === "`") {
      const size = runAt(words, at);
      const end = codeEnd(at, size);
      if (end === undefined) pieces.add(text("`".repeat(size)));
      else {
        const inner = words.slice(at + size, end).replaceAll(`\n`, " ");
        // The spaces only keep a grave accent apart from the signs around it.
        const padded = /^ .*\S.* $/.test(inner);
        pieces.add({ kind: "code", text: padded ? inner.slice(1, -1) : inner });
      }
      at = (end ?? at) + size;
    } else if (sign === "\\" && words[at + 1] === `\n`) {
      pieces.add({ kind: "break" });
      at += 2;
    } else if (sign === "\\" && PUNCTUATION.test(words[at + 1] ?? "")) {
      pieces.add(text(words[at + 1]));
      at += 2;
    } else {
      const [plain = sign] = matchAt(PLAIN, words, at) ?? [];
      at += plain.length;
      const last = words[at] === `\n`;
      // Two spaces at the end of a line begin a new one.
      if (last && / {2}$/.test(plain)) {
        pieces.add(text(plain.trimEnd()));
        pieces.add({ kind: "break" });
        at++;
      } else pieces.add(text(plain === `\n` ? " " : plain));
    }
  }
  return pieces.finish();
}
