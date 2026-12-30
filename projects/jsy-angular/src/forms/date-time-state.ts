const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

function offsetAt(time: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(time);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const shown = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  return shown - Math.floor(time / 1000) * 1000;
}

/**
 * The moment of a clock time in one place, such as 2027-03-01T09:00 in Europe/Helsinki.
 * When the clock jumps forward, a time that does not exist moves on by the jump.
 * When it goes back, the first of the two moments counts.
 */
export function momentIn(local: string, timeZone: string): Date | null {
  const match = LOCAL.exec(local);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const before = wall - offsetAt(wall - 86_400_000, timeZone);
  const after = wall - offsetAt(wall + 86_400_000, timeZone);
  const fits = (time: number) => time + offsetAt(time, timeZone) === wall;
  const found = [before, after].filter(fits);
  return new Date(found.length ? Math.min(...found) : before);
}

/** The two halves of a local value. A day alone has no time. */
export function splitLocal(value: string | null) {
  const match = value ? /^(\d{4,}-\d{2}-\d{2})(?:T(\d{2}:\d{2}(?::\d{2})?))?/.exec(value) : null;
  return { date: match?.[1] ?? null, time: match?.[2] ?? null };
}

export interface DateTimeLimits {
  readonly min?: string;
  readonly max?: string;
  readonly minTime?: string;
  readonly maxTime?: string;
}

/** Which limit a value breaks, and at which of its two halves a person can correct it. */
export interface DateTimeFault {
  readonly part: "date" | "time";
  readonly limit: "min" | "max" | "hours";
}

// 09:00 and 09:00:00 are the same time, and the year 10000 comes after 9999.
const full = (time: string) => (time.length === 5 ? `${time}:00` : time);
const order = (a: string, b: string) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);

/** Both ends belong to the hours. From 22:00 to 06:00 they run through the night. */
export function withinHours(time: string, from?: string, to?: string) {
  const after = !from || full(time) >= full(from);
  const before = !to || full(time) <= full(to);
  return from && to && full(from) > full(to) ? after || before : after && before;
}

export function dateTimeFault(value: string, limits: DateTimeLimits): DateTimeFault | null {
  const { date, time } = splitLocal(value);
  if (!date) return null;
  for (const limit of ["min", "max"] as const) {
    const edge = splitLocal(limits[limit] ?? null);
    const sign = limit === "min" ? 1 : -1;
    if (!edge.date) continue;
    if (order(date, edge.date) * sign < 0) return { part: "date", limit };
    // On the first and on the last day the time decides. A limit without a time allows the whole day.
    if (date !== edge.date || !time || !edge.time) continue;
    if (order(full(time), full(edge.time)) * sign < 0) return { part: "time", limit };
  }
  if (time && !withinHours(time, limits.minTime, limits.maxTime))
    return { part: "time", limit: "hours" };
  return null;
}
