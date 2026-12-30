import { sizeText } from "../amounts";

export interface JsyFileRules {
  /** The same list as for the native field, such as ".pdf,image/*". */
  readonly accept?: string | null;
  /** Bytes. */
  readonly maxSize?: number | null;
  readonly maxFiles?: number | null;
}

/** A file that a record already has, as the application knows it. */
export interface JsyStoredFile {
  readonly id: string;
  readonly name: string;
  /** Bytes. Leave it out when nobody knows them. */
  readonly size?: number | null;
  /** Where the file opens. Without it the name is only text. */
  readonly href?: string | null;
}

export type JsyFileIssue = "type" | "size" | "count";

/** The browser offers the right files, but a drop or "All files" can bring any. */
export function fileAccepted(file: { name: string; type: string }, accept?: string | null) {
  const rules = (accept ?? "")
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (!rules.length) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith(".")) return name.endsWith(rule);
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

export function fileIssue(
  file: { name: string; type: string; size: number },
  index: number,
  { accept, maxSize, maxFiles }: JsyFileRules,
): JsyFileIssue | null {
  if (!fileAccepted(file, accept)) return "type";
  if (maxSize && file.size > maxSize) return "size";
  return maxFiles && index >= maxFiles ? "count" : null;
}

/** "1.4 MB" in the language of the reader. */
export function fileSize(bytes: number, locale: string) {
  return sizeText(bytes, locale);
}
