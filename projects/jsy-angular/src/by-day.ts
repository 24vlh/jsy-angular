import { dateText, dayIn, daysBetween, timeOf } from "./time-state";

export interface Timed {
  readonly time: Date | string | number;
}

export interface Day<Entry> {
  /** The same for one day in every language. */
  readonly key: string;
  readonly label: string;
  readonly entries: readonly Entry[];
}

const upper = (text: string, locale: string) => {
  const [first = "", ...rest] = Array.from(text);
  return first.toLocaleUpperCase(locale) + rest.join("");
};

/** Newest first, with a heading for each day in this zone. Entries of one moment keep their order. */
export function entriesByDay<Entry extends Timed>(
  entries: readonly Entry[],
  /** Null while the page comes from a server, which knows neither the hour nor the zone. */
  now: number | null,
  locale: string,
  timeZone?: string,
): readonly Day<Entry>[] {
  const keyOf = dayIn(timeZone);
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const today = now === null ? null : keyOf(now);
  const label = (time: number, key: string) => {
    const distance = today === null ? null : daysBetween(today, key);
    if (distance === 0 || distance === -1) return upper(relative.format(distance, "day"), locale);
    const year = today?.slice(0, 4) === key.slice(0, 4) ? undefined : "numeric";
    const format = { timeZone, weekday: "long", day: "numeric", month: "long", year } as const;
    return dateText(new Intl.DateTimeFormat(locale, format), time);
  };
  const days = new Map<string, { label: string; entries: Entry[] }>();
  const dated = entries.flatMap((entry) => {
    const time = timeOf(entry.time);
    return time === null ? [] : [{ entry, time }];
  });
  for (const { entry, time } of dated.sort((a, b) => b.time - a.time)) {
    const key = keyOf(time);
    const known = days.get(key);
    if (known) known.entries.push(entry);
    else days.set(key, { label: label(time, key), entries: [entry] });
  }
  return Array.from(days, ([key, value]) => ({ key, ...value }));
}
