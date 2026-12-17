export interface JsyCodeFile {
  readonly id: string;
  readonly name: string;
  readonly label?: string;
  readonly source: string;
  readonly revision: string;
  readonly copyAllowed?: boolean;
}

export interface JsyCodeCopyRequest {
  readonly id: string;
  readonly revision: string;
  readonly source: string;
  readonly complete: (result: "copied" | "denied") => void;
}

export function codeTabs(files: readonly JsyCodeFile[]) {
  const ids = new Set<string>();
  return files.map(({ id, name, label }) => {
    if (!id || /\s/.test(id) || ids.has(id))
      throw new Error("Expected unique file IDs without whitespace");
    ids.add(id);
    return { id, label: label ?? name };
  });
}

export function chooseFile(files: readonly JsyCodeFile[], preferred: string | null) {
  return files.find((file) => file.id === preferred) ?? files.at(0);
}

// Bind text nodes only. The source is never parsed as HTML or run by the viewer.
export function highlight(line: string) {
  const tokens =
    /(<!--.*?-->|\/\/.*$)|("[^"]*"|'[^']*')|(<\/?[\w-]+|\b(?:const|let|function|return|if|else|for|of|true|false|null|new|import|from|class|export|async|await|readonly|private|type|this|void)\b)/g;
  const parts: { text: string; tokenClass: string }[] = [];
  let at = 0;
  for (const token of line.matchAll(tokens)) {
    if (at < token.index) parts.push({ text: line.slice(at, token.index), tokenClass: "" });
    const tokenClass = token[1] ? "comment" : token[2] ? "literal" : "keyword";
    parts.push({ text: token[0], tokenClass: `jsy-code__${tokenClass}` });
    at = token.index + token[0].length;
  }
  if (at < line.length) parts.push({ text: line.slice(at), tokenClass: "" });
  return parts;
}
