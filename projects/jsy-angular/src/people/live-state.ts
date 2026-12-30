export type JsyLiveState = "planned" | "soon" | "live" | "ended" | "recording";

export interface LivePlan {
  readonly start: number;
  readonly end: number;
  /** What the server says. It knows when the event really begins. */
  readonly state?: JsyLiveState | null;
  /** Milliseconds before the start that count as soon. */
  readonly soon: number;
}

/** The server decides when an event is live. Without its word the plan has to do. */
export function liveState({ start, end, state, soon }: LivePlan, now: number): JsyLiveState {
  const near = now >= start - soon ? "soon" : "planned";
  if (state === "planned" || state === "soon") return near;
  if (state) return state;
  if (now < start) return near;
  return now < end ? "live" : "ended";
}

/** Milliseconds until the clock alone can change the state. Null when it cannot. */
export function untilChange({ start, end, state, soon }: LivePlan, now: number) {
  const moments = state ? [start - soon] : [start - soon, start, end];
  if (state && state !== "planned" && state !== "soon") return null;
  const next = moments.find((moment) => moment > now);
  return next === undefined ? null : next - now;
}

export interface CountdownPart {
  readonly value: string;
  readonly unit: string;
}

export const DAY = 86_400_000;

/** Days and hours while it is far away. Close to the start the seconds count. */
export function countdown(left: number, locale: string): readonly CountdownPart[] {
  const seconds = Math.max(0, Math.floor(left / 1000));
  const days = ["day", Math.floor(seconds / 86_400)] as const;
  const hours = ["hour", Math.floor(seconds / 3600) % 24] as const;
  const minutes = ["minute", Math.floor(seconds / 60) % 60] as const;
  const parts =
    left >= DAY
      ? [days, hours, minutes]
      : [...(left >= DAY / 24 ? [hours] : []), minutes, ["second", seconds % 60] as const];
  const number = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
  return parts.map(([unit, count]) => {
    const words = new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "long",
    }).formatToParts(count);
    return {
      value: number.format(count),
      unit: words
        .filter(({ type }) => type === "unit")
        .map(({ value }) => value.trim())
        .join(" "),
    };
  });
}

/** Milliseconds until the countdown shows something else. */
export const untilTick = (left: number) =>
  left >= DAY + 60_000 ? (left % 60_000) + 1 : (left % 1000) + 1;

/** "Berlin" from Europe/Berlin. */
export const placeOf = (timeZone: string) =>
  (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ");

export interface JsyCalendarEntry {
  /** Stays the same when the event moves, so that a calendar replaces the old entry. */
  readonly id: string;
  readonly title: string;
  readonly start: Date | string | number;
  readonly end: Date | string | number;
  readonly description?: string;
  readonly place?: string;
  /** The page of the event. */
  readonly address?: string;
}

/** Carriage return and line feed, as the format asks for. */
const LINE_END = String.fromCharCode(13, 10);

const stamp = (time: Date | string | number) =>
  new Date(time)
    .toISOString()
    .replace(/\.[0-9]+/, "")
    .replaceAll(/[-:]/g, "");

const plain = (text: string) =>
  text.replaceAll(/[\\;,]/g, String.raw`\$&`).replaceAll(/\r?\n|\r/g, String.raw`\n`);

/** A line holds 75 bytes. The rest follows on lines that begin with a space. */
function folded(line: string) {
  const lines: string[] = [];
  let current = "";
  let size = 0;
  for (const letter of line) {
    const bytes = new TextEncoder().encode(letter).length;
    if (size + bytes > (lines.length ? 74 : 75)) {
      lines.push(current);
      current = "";
      size = 0;
    }
    current += letter;
    size += bytes;
  }
  return [...lines, current].join(`${LINE_END} `);
}

/** A calendar file. Every calendar opens it and no outside service learns about the reader. */
export function calendarFile(entry: JsyCalendarEntry, written: number) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//JSY Angular//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${plain(entry.id)}`,
    `DTSTAMP:${stamp(written)}`,
    `DTSTART:${stamp(entry.start)}`,
    `DTEND:${stamp(entry.end)}`,
    `SUMMARY:${plain(entry.title)}`,
    ...(entry.description ? [`DESCRIPTION:${plain(entry.description)}`] : []),
    ...(entry.place ? [`LOCATION:${plain(entry.place)}`] : []),
    ...(entry.address ? [`URL:${entry.address.replaceAll(/\s/g, "")}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map((line) => folded(line) + LINE_END).join("");
}

/** "night-watch.ics" from the title, in any script. */
export function calendarName(title: string) {
  const name = title
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${name || "event"}.ics`;
}
