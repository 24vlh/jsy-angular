import { plainText } from "../search-text";

export interface JsySearchOption {
  readonly id: string;
  readonly label: string;
  /** A second line, such as an address or a role. */
  readonly detail?: string;
  /** Options with the same group follow each other under its name. */
  readonly group?: string;
  readonly disabled?: boolean;
}

// Every letter searches the whole list, so the text of an option is prepared once.
const prepared = new WeakMap<JsySearchOption, { readonly label: string; readonly all: string }>();

function textOf(option: JsySearchOption) {
  let text = prepared.get(option);
  if (!text) {
    const label = plainText(option.label);
    text = { label, all: option.detail ? `${label} ${plainText(option.detail)}` : label };
    prepared.set(option, text);
  }
  return text;
}

/** Every word must occur. Accents do not matter. Labels that begin with the query come first. */
export function matchOptions<Option extends JsySearchOption>(
  options: readonly Option[],
  query: string,
): readonly Option[] {
  const words = plainText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return options;
  const found = options.filter((option) => {
    const { all } = textOf(option);
    return words.every((word) => all.includes(word));
  });
  // Groups keep their order, so only a flat list is ranked.
  if (found.some((option) => option.group)) return found;
  const begins = (option: Option) => textOf(option).label.startsWith(words[0]);
  return [...found.filter(begins), ...found.filter((option) => !begins(option))];
}

/** Options of one group stand together, in the place of the first one. */
export function orderOptions<Option extends JsySearchOption>(
  options: readonly Option[],
): readonly Option[] {
  if (!options.some((option) => option.group)) return options;
  const groups = new Map<string, Option[]>();
  for (const option of options) {
    const name = option.group ?? "";
    const group = groups.get(name);
    if (group) group.push(option);
    else groups.set(name, [option]);
  }
  return [...groups.values()].flat();
}

/** The place of the option that a key leads to. Unavailable options are passed over. */
export function stepOption(
  options: readonly JsySearchOption[],
  current: number | null,
  key: "ArrowDown" | "ArrowUp" | "Home" | "End",
) {
  const total = options.length;
  const step = key === "ArrowUp" || key === "End" ? -1 : 1;
  const start = key === "Home" || key === "End" ? null : current;
  let place = start ?? (step > 0 ? -1 : total);
  for (let tried = 0; tried < total; tried += 1) {
    place = (place + step + total) % total;
    if (!options[place].disabled) return place;
  }
  return null;
}

/** The part of a long list that is drawn. The place at "to" is not included. */
export interface OptionPart {
  readonly from: number;
  readonly to: number;
}

const STEP = 100;

/** The part grows towards a near option and moves to a far one. */
export function optionPart(part: OptionPart, place: number, total: number): OptionPart {
  const { from, to } = part;
  // The same object, because another one would build all rows again at every key.
  if (place >= from && place < to) return part;
  if (place >= to && place < to + STEP) return { from, to: Math.min(total, to + STEP) };
  if (place < from && place >= from - STEP) return { from: Math.max(0, from - STEP), to };
  const start = Math.max(0, place - STEP / 2);
  return { from: start, to: Math.min(total, start + STEP) };
}

/** The same part of a list that has changed, or as near as the new length allows. */
export function optionPartOf(part: OptionPart, total: number): OptionPart {
  const size = Math.max(part.to - part.from, STEP);
  const from = Math.min(part.from, Math.max(0, total - size));
  return { from, to: Math.min(total, from + size) };
}

export interface OptionGroup {
  readonly name: string;
  readonly rows: readonly { readonly option: JsySearchOption; readonly place: number }[];
}

/** The rows of one part under the names of their groups. */
export function optionGroups(
  ordered: readonly JsySearchOption[],
  { from, to }: OptionPart,
): readonly OptionGroup[] {
  const groups: { name: string; rows: { option: JsySearchOption; place: number }[] }[] = [];
  for (const [index, option] of ordered.slice(from, to).entries()) {
    const name = option.group ?? "";
    if (groups.at(-1)?.name !== name) groups.push({ name, rows: [] });
    groups.at(-1)?.rows.push({ option, place: from + index });
  }
  return groups;
}
