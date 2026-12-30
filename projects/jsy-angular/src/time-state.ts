import { NO_BREAK_SPACE } from "./no-break-space";

const UNITS = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
] as const;

export interface RelativeTime {
  readonly text: string;
  /** Milliseconds until the words change. Null when they stay the same for a day or more. */
  readonly next: number | null;
}

/** "5 minutes ago" in the language of the reader. Less than a minute is "now". */
export function relativeTime(time: number, now: number, locale: string): RelativeTime {
  const words = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const seconds = Math.round((time - now) / 1000);
  const distance = Math.abs(seconds);
  for (const [unit, size] of UNITS) {
    if (distance < size) continue;
    const count = Math.trunc(seconds / size);
    // A past time changes at the next full unit, a future time when this one is used up.
    const rest = distance % size;
    const wait = seconds < 0 ? size - rest : rest + 1;
    return { text: words.format(count, unit), next: size > 86_400 ? null : wait * 1000 };
  }
  const wait = seconds < 0 ? 60 - distance : distance + 1;
  return { text: words.format(0, "second"), next: wait * 1000 };
}

const CLOCK = ["hour", "minute", "second", "fractionalSecond", "dayPeriod", "timeZoneName"];
/** What can end a line in a written moment: the name of the day, the date, the hour. */
const partOf = (type?: Intl.DateTimeFormatPartTypes) =>
  type === "weekday" ? "weekday" : CLOCK.includes(type ?? "") ? "clock" : "date";

/** A written moment, in which no line ends inside the date or inside the hour. */
export function dateText(format: Intl.DateTimeFormat, time: Date | number) {
  const parts = format.formatToParts(time);
  return parts
    .map(({ type, value }, index) => {
      const next = parts[index + 1];
      const whole =
        type !== "literal" || !next || partOf(parts[index - 1]?.type) === partOf(next.type);
      return whole ? value.replaceAll(" ", NO_BREAK_SPACE) : value;
    })
    .join("");
}

/** The day of a moment in a zone, such as 2026-12-21. */
export function dayIn(timeZone?: string) {
  const calendar = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return (time: number) => {
    const parts = new Map(calendar.formatToParts(time).map(({ type, value }) => [type, value]));
    return `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
  };
}

/** Days from one day to another. Noon, because the length of a day changes with the clocks. */
export function daysBetween(from: string, to: string) {
  const [start, end] = [from, to].map((day) => Date.parse(`${day}T12:00:00Z`)) as [number, number];
  return Math.round((end - start) / 86_400_000);
}

/** "today at 03:15", "yesterday at 03:15" or "21 December at 03:15" in the language of the reader. */
export function calendarTime(
  time: number,
  now: number,
  locale: string,
  timeZone?: string,
): RelativeTime {
  const format = (options: Intl.DateTimeFormatOptions) =>
    dateText(new Intl.DateTimeFormat(locale, { timeZone, ...options }), time);
  const keyOf = dayIn(timeZone);
  const [today, key] = [keyOf(now), keyOf(time)];
  const distance = daysBetween(today, key);
  const year = today.slice(0, 4) === key.slice(0, 4) ? undefined : "numeric";
  const name =
    Math.abs(distance) <= 1
      ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(distance, "day")
      : format({ day: "numeric", month: "long", year });
  // The language decides how a day and its hour stand together.
  const whole = format({ dateStyle: "long", timeStyle: "short" });
  const date = format({ dateStyle: "long" });
  const text = whole.includes(date)
    ? whole.replace(date, () => name)
    : `${name}, ${format({ timeStyle: "short" })}`;
  return { text, next: Math.abs(distance) <= 2 ? untilQuarter(now) : null };
}

/** When a day may end next. In every zone of the world midnight falls on a quarter of an hour. */
export const untilQuarter = (now: number) => 900_000 - (now % 900_000);

export function timeOf(value: Date | string | number | null | undefined) {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}
