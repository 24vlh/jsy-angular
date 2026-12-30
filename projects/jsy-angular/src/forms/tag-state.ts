import { plainText } from "../search-text";

/** Says why a value does not fit, or null when it does. */
export type JsyTagCheck = (tag: string) => string | null;

/** A value that stays in the field, and why. */
export interface LeftTag {
  readonly tag: string;
  readonly kind: "again" | "wrong" | "full";
  /** The words of the application for a wrong one. */
  readonly why?: string;
}

const tidyTag = (text: string) => text.normalize("NFC").trim().replace(/\s+/g, " ");

/** Commas, semicolons, tabs and line ends separate the values of a list. */
const SEPARATORS = /[,;\p{Cc}]+/u;
export const splitTags = (text: string) => text.split(SEPARATORS).map(tidyTag).filter(Boolean);
export const separates = (text: string | null) => !!text && SEPARATORS.test(text);

/** Capitals do not make another value. Accents do, because they can change the word. */
const keyOf = (tag: string) => tidyTag(tag).toLowerCase();
export const sameTag = (one: string, other: string) => keyOf(one) === keyOf(other);

export interface TagRules {
  /** The spelling of a known value wins over the typed one. */
  readonly known: readonly string[];
  readonly limit?: number;
  readonly check?: JsyTagCheck | null;
}

/** Adds what fits in the order of typing. Everything else comes back with its reason. */
export function addTags(
  present: readonly string[],
  typed: readonly string[],
  { known, limit = Number.POSITIVE_INFINITY, check }: TagRules,
) {
  const spelling = new Map(known.map((tag) => [keyOf(tag), tag]));
  const there = new Map(present.map((tag) => [keyOf(tag), tag]));
  const added: string[] = [];
  const left: LeftTag[] = [];
  for (const word of typed) {
    const key = keyOf(word);
    const tag = spelling.get(key) ?? tidyTag(word);
    const why = check?.(tag);
    if (there.has(key)) left.push({ tag: there.get(key) ?? tag, kind: "again" });
    else if (why) left.push({ tag, kind: "wrong", why });
    else if (there.size >= limit) left.push({ tag, kind: "full" });
    else {
      there.set(key, tag);
      added.push(tag);
    }
  }
  return { tags: [...present, ...added], added, left };
}

/** One sentence for each reason, in the order in which the values came. */
export function leftReasons(
  left: readonly LeftTag[],
  words: {
    readonly again: (tags: readonly string[]) => string;
    readonly refused: (tags: readonly string[], why: string) => string;
    readonly full: string;
  },
) {
  const groups = new Map<string, LeftTag[]>();
  for (const one of left) {
    const key = one.why ?? one.kind;
    groups.set(key, [...(groups.get(key) ?? []), one]);
  }
  return Array.from(groups.values(), (group) => {
    const [{ kind, why }] = group;
    const tags = [...new Set(group.map(({ tag }) => tag))];
    if (kind === "again") return words.again(tags);
    if (kind === "full") return words.full;
    // Alone in the field, everybody sees which one is meant.
    return left.length === 1 ? (why ?? "") : words.refused(tags, why ?? "");
  });
}

/** The known values that fit the words and are not chosen yet. Those that begin with the words come first. */
export function suggestTags(known: readonly string[], chosen: readonly string[], query: string) {
  const taken = new Set(chosen.map(keyOf));
  const words = plainText(query).split(/\s+/).filter(Boolean);
  const left = known.filter((tag) => !taken.has(keyOf(tag)));
  if (!words.length) return left;
  const found = left.filter((tag) => {
    const plain = plainText(tag);
    return words.every((word) => plain.includes(word));
  });
  const begins = (tag: string) => plainText(tag).startsWith(words[0]);
  return [...found.filter(begins), ...found.filter((tag) => !begins(tag))];
}
