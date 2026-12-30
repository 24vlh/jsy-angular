import type { JsyIconData } from "../icon";
import type { JsyPersonData } from "../person";
import { plainText, searchWords } from "../search-text";

/** One entry of a search: a page, a command or words to search for. */
export interface JsySuggestion {
  readonly id: string;
  readonly label: string;
  /** One quiet line that tells two similar entries apart. */
  readonly detail?: string;
  /** Entries with the same group stand together under its name. */
  readonly group?: string;
  /** More words that find the entry, such as "dark night" for the appearance. */
  readonly words?: string;
  /** A real link. It opens in a new tab like any other. */
  readonly href?: string;
  /** What the entry does when it is no link. */
  readonly run?: () => void;
  /** Keys that do the same, such as "Alt+N" or "Mod+Shift+P". Mod is Ctrl, or Cmd on a Mac. */
  readonly shortcut?: string;
  /** Puts these words into the field instead of opening something. */
  readonly query?: string;
  readonly icon?: JsyIconData;
  readonly picture?: string;
  readonly person?: JsyPersonData;
  readonly disabled?: boolean;
}

/** Find entries for a query. Stop the request when the signal says so. */
export type JsySuggestionSource = (
  query: string,
  signal: AbortSignal,
) => readonly JsySuggestion[] | Promise<readonly JsySuggestion[]>;

/** One stop of the arrow keys: an entry, or the way to the rest of its group. */
export interface SuggestionRow {
  readonly key: string;
  readonly place: number;
  /** Null for the row that shows the whole group. */
  readonly option: JsySuggestion | null;
}

export interface SuggestionGroup {
  readonly name: string;
  readonly total: number;
  readonly rows: readonly SuggestionRow[];
}

/** Every word must occur. In each group the names that begin with the first word come first. */
export function matchSuggestions(options: readonly JsySuggestion[], query: string) {
  const words = searchWords(query);
  if (!words.length) return options;
  const found = options.flatMap((option) => {
    if (option.query !== undefined) return [];
    const label = plainText(option.label);
    const text = `${label} ${plainText(`${option.detail ?? ""} ${option.words ?? ""}`)}`;
    if (!words.every((word) => text.includes(word))) return [];
    return [{ option, begins: label.startsWith(words[0]) }];
  });
  const groups = new Set(found.map(({ option }) => option.group ?? ""));
  return [...groups].flatMap((name) => {
    const group = found.filter(({ option }) => (option.group ?? "") === name);
    return [...group.filter(({ begins }) => begins), ...group.filter(({ begins }) => !begins)].map(
      ({ option }) => option,
    );
  });
}

/** The rows on screen. A group that is too long ends with a row that shows the rest. */
export function groupSuggestions(
  options: readonly JsySuggestion[],
  limit: number,
  unfolded: ReadonlySet<string> = new Set(),
): readonly SuggestionGroup[] {
  const groups = new Map<string, Map<string, JsySuggestion>>();
  const known = new Set<string>();
  for (const option of options) {
    // A server may send an entry that the page has already.
    if (known.has(option.id)) continue;
    known.add(option.id);
    const name = option.group ?? "";
    const group = groups.get(name) ?? new Map<string, JsySuggestion>();
    groups.set(name, group.set(option.id, option));
  }
  let place = 0;
  return Array.from(groups, ([name, entries]) => {
    const all = [...entries.values()];
    // The row for the rest would take the room of the one entry that it hides.
    const cut = !unfolded.has(name) && all.length > Math.max(1, limit) + 1;
    const rows: SuggestionRow[] = (cut ? all.slice(0, Math.max(1, limit)) : all).map((option) => ({
      key: `entry ${option.id}`,
      place: place++,
      option,
    }));
    if (cut) rows.push({ key: `rest ${name}`, place: place++, option: null });
    return { name, total: all.length, rows };
  });
}

/** The stop that an arrow leads to. The field itself is a stop too, unless the list needs a choice. */
export function stepRow(
  rows: readonly SuggestionRow[],
  current: string | null,
  step: 1 | -1,
  field: boolean,
): string | null {
  const keys: (string | null)[] = rows.filter((row) => !row.option?.disabled).map((row) => row.key);
  if (!keys.length) return null;
  if (field) keys.unshift(null);
  const index = keys.indexOf(current);
  if (index < 0) return step > 0 ? keys[0] : keys[keys.length - 1];
  return keys[(index + step + keys.length) % keys.length];
}

const KEPT = 5;

export function readRecent(text: string | null): readonly string[] {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(list)
      ? list.filter((entry) => typeof entry === "string" && entry.trim() !== "").slice(0, KEPT)
      : [];
  } catch {
    return [];
  }
}

/** The newest search stands first and never twice. */
export function addRecent(list: readonly string[], query: string): readonly string[] {
  const text = query.trim();
  if (!text) return list;
  const same = plainText(text);
  return [text, ...list.filter((entry) => plainText(entry) !== same)].slice(0, KEPT);
}
