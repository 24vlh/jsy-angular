import { codeWords } from "../code-words";

/** Languages with colours. Everything else stays plain. */
export type JsyCodeLanguage = "text" | "ts" | "html" | "css" | "json" | "shell";

export interface JsyCodeFile {
  readonly id: string;
  /** Its ending also chooses the colours. */
  readonly name: string;
  /** A shorter name for the tab. */
  readonly label?: string;
  readonly source: string;
  readonly language?: JsyCodeLanguage;
  readonly copyAllowed?: boolean;
}

export interface CodeToken {
  readonly text: string;
  readonly look: "comment" | "literal" | "keyword" | null;
}

const ENDINGS: Readonly<Record<string, JsyCodeLanguage>> = {
  ts: "ts",
  js: "ts",
  mjs: "ts",
  html: "html",
  htm: "html",
  svg: "html",
  xml: "html",
  css: "css",
  json: "json",
  sh: "shell",
};

export function fileLanguage({ name, language }: Pick<JsyCodeFile, "name" | "language">) {
  return language ?? ENDINGS[name.slice(name.lastIndexOf(".") + 1).toLowerCase()] ?? "text";
}

// Each pattern has the groups comment, literal and keyword, in this order.
const PATTERNS: Readonly<Record<Exclude<JsyCodeLanguage, "text">, RegExp>> = {
  ts: /(\/\*.*?\*\/|\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b(?:as|async|await|break|case|catch|class|const|default|else|export|extends|false|finally|for|from|function|if|implements|import|in|interface|let|new|null|of|private|protected|public|readonly|return|static|switch|this|throw|true|try|type|typeof|undefined|void|while)\b)/gs,
  html: /(<!--.*?--!?>)|((?<==)(?:"[^"]*"|'[^']*'))|(<\/?[a-zA-Z][\w-]*|\/?>|@(?:if|else|for|empty|switch|case|default|let|defer|placeholder|loading|error)\b)/gs,
  css: /(\/\*.*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(@[\w-]+)/gs,
  json: /(\/\*.*?\*\/|\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*")|(\b(?:true|false|null)\b)/gs,
  shell:
    /((?<![^\s;])#[^\n]*)|("(?:[^"\\]|\\.)*"|'[^']*')|(\b(?:if|then|elif|else|fi|for|while|until|do|done|case|esac|in|function|export|return|sudo)\b)/gs,
};

/** Pieces of the source, in order and complete. It is never parsed as HTML or run. */
export function highlight(source: string, language: JsyCodeLanguage): readonly CodeToken[] {
  if (!source) return [];
  if (language === "text") return [{ text: source, look: null }];
  const tokens: CodeToken[] = [];
  let at = 0;
  const plain = (end: number) => {
    if (at < end) tokens.push({ text: source.slice(at, end), look: null });
  };
  for (const match of source.matchAll(PATTERNS[language])) {
    const [text, comment, literal] = match;
    plain(match.index);
    at = match.index + text.length;
    // The template of an Angular component is HTML.
    if (language === "ts" && text.startsWith("`") && text.includes("</"))
      tokens.push(...highlight(text, "html"));
    else tokens.push({ text, look: comment ? "comment" : literal ? "literal" : "keyword" });
  }
  plain(source.length);
  return tokens;
}

export interface CodePiece {
  /** A word that stays in one piece at the end of a line. */
  readonly whole: boolean;
  /** The tokens of each part. A word longer than a line ends between two parts first. */
  readonly parts: readonly (readonly CodeToken[])[];
}

/** The same tokens, grouped by words. One word can hold several colours, such as --name="South". */
export function codePieces(tokens: readonly CodeToken[]): readonly CodePiece[] {
  let index = 0;
  let at = 0;
  const take = (length: number) => {
    const taken: CodeToken[] = [];
    for (let left = length; left > 0; ) {
      const { text, look } = tokens[index];
      const part = text.slice(at, at + left);
      taken.push({ text: part, look });
      left -= part.length;
      at += part.length;
      if (at < text.length) continue;
      index += 1;
      at = 0;
    }
    return taken;
  };
  const source = tokens.map(({ text }) => text).join("");
  return codeWords(source).map(({ parts, whole }) => ({
    whole,
    parts: parts.map((part) => take(part.length)),
  }));
}

/** The lines to show. The line end after the last line does not begin another one. */
export function tokenLines(tokens: readonly CodeToken[]) {
  const lines: CodeToken[][] = [[]];
  for (const { text, look } of tokens) {
    text.split(`\n`).forEach((part, index) => {
      if (index) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, look });
    });
  }
  if (lines.length > 1 && !lines[lines.length - 1].length) lines.pop();
  return lines;
}

export function codeTabs(files: readonly JsyCodeFile[]) {
  return files.map(({ id, name, label }) => ({ id, label: label ?? name }));
}

/** An ID becomes part of an element ID, and each tab needs its own. */
export function fileProblem(files: readonly JsyCodeFile[]) {
  const ids = files.map(({ id }) => id);
  return ids.some((id) => !id || /\s/.test(id)) || new Set(ids).size < ids.length
    ? "Give each file its own ID without spaces."
    : null;
}

export function chooseFile(files: readonly JsyCodeFile[], preferred: string | null) {
  return files.find((file) => file.id === preferred) ?? files.at(0);
}
