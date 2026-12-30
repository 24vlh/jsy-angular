import { momentIn } from "../forms/date-time-state";
import { daysBetween } from "../time-state";

/** From one day to another. Both belong to it. A day is written like 2027-03-01 and has no zone. */
export interface JsyPeriod {
  readonly from: string;
  readonly to: string;
}

/** What somebody has chosen so far. */
export interface JsyChosenDays {
  readonly from: string | null;
  readonly to: string | null;
}

/** A period with a name, such as "Last 7 days". It counts from the day that is today for the person. */
export interface JsyReadyPeriod {
  readonly name: string;
  readonly period: (today: string) => JsyPeriod;
}

/** Words for a day, or null when there is nothing to say about it. */
export type JsyDayWords = (day: string) => string | null;

export interface JsyDayMove {
  readonly days?: number;
  readonly months?: number;
  readonly years?: number;
}

const dateOf = (day: string) => new Date(`${day}T00:00:00Z`);
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/** Another day, such as six days before. One month after 31 January is the last day of February. */
export function moveDay(day: string, { days = 0, months = 0, years = 0 }: JsyDayMove) {
  const date = dateOf(day);
  const wanted = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months + 12 * years);
  const end = new Date(date);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(wanted, end.getUTCDate()) + days);
  return dayOf(date);
}

/** A day that exists. 30 February does not. */
export const isDay = (day: string | null | undefined): day is string =>
  !!day &&
  /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day) &&
  !Number.isNaN(+dateOf(day)) &&
  dayOf(dateOf(day)) === day;

export const monthOf = (day: string) => day.slice(0, 7);
/** Sunday is 0. */
const weekday = (day: string) => dateOf(day).getUTCDay();
/** The place of a day in its week. */
export const placeInWeek = (day: string, weekStart: number) => (weekday(day) - weekStart + 7) % 7;

/** Where a week begins on another day than Monday, from the Unicode CLDR 48. */
const WEEK_BEGINS: readonly (readonly [number, string])[] = [
  [
    0,
    "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW",
  ],
  [5, "MV"],
  [6, "AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY"],
];

/** The first day of the week where this language is spoken. Sunday is 0. */
export function weekStart(locale: string) {
  const place = new Intl.Locale(locale) as Intl.Locale & {
    getWeekInfo?: () => { readonly firstDay: number };
    readonly weekInfo?: { readonly firstDay: number };
  };
  const known = place.getWeekInfo?.() ?? place.weekInfo;
  if (known) return known.firstDay % 7;
  // Firefox knows it since version 153.
  const region = place.maximize().region ?? "";
  return WEEK_BEGINS.find(([, regions]) => regions.split(" ").includes(region))?.[0] ?? 1;
}

/** The weeks of a month. A day of another month is null. */
export function weeksOf(month: string, weekStart: number) {
  const first = `${month}-01`;
  const weeks: (string | null)[][] = [];
  let day = moveDay(first, { days: -placeInWeek(first, weekStart) });
  do {
    weeks.push(
      Array.from({ length: 7 }, (_, at) => moveDay(day, { days: at })).map((one) =>
        monthOf(one) === month ? one : null,
      ),
    );
    day = moveDay(day, { days: 7 });
  } while (monthOf(day) === month);
  return weeks;
}

export interface DayLimits {
  readonly min?: string;
  readonly max?: string;
}

/** The nearest day inside the limits. */
export function within(day: string, { min, max }: DayLimits) {
  if (min && day < min) return min;
  return max && day > max ? max : day;
}

/** How a day belongs to what is chosen, in the words of JSY CSS. */
export function rangePart(day: string, { from, to }: JsyChosenDays, pointed: string) {
  if (!from) return null;
  const end = to ?? from;
  if (day === from || day === end)
    return [day === from && "start", day === end && "end"].filter(Boolean).join(" ");
  if (day > from && day < end) return "middle";
  // Before the second choice, the days up to the pointer show what would be chosen.
  const [first, last] = pointed < from ? [pointed, from] : [from, pointed];
  return !to && day >= first && day <= last ? "preview" : null;
}

/** The first choice begins a period and the second one ends it, in any order. */
export function nextChoice({ from, to }: JsyChosenDays, day: string): JsyChosenDays {
  const known = from ?? to;
  if (!known || (from && to)) return { from: day, to: null };
  return day < known ? { from: day, to: known } : { from: known, to: day };
}

/** The part of a period that lies inside the limits, or null when nothing of it does. */
export function insideLimits({ from, to }: JsyPeriod, limits: DayLimits): JsyPeriod | null {
  const [first, last] = [within(from, limits), within(to, limits)];
  return to < first || from > last ? null : { from: first, to: last };
}

/** How many days a period has. The first and the last one count. */
export const periodDays = ({ from, to }: JsyPeriod) => daysBetween(from, to) + 1;

/**
 * The moments of a period in one place, for a server or a log. "until" is the first moment that no
 * longer belongs to it. A day on which the clocks change has 23 or 25 hours, and so has its period.
 */
export function periodMoments({ from, to }: JsyPeriod, timeZone: string) {
  const start = momentIn(`${from}T00:00`, timeZone);
  const until = isDay(to) ? momentIn(`${moveDay(to, { days: 1 })}T00:00`, timeZone) : null;
  return start && until ? { from: start, until } : null;
}
