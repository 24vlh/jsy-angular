import { inject, LOCALE_ID, type Signal } from "@angular/core";
import type { JsyFieldError } from "../forms/field-state";
import { injectLabels, type JsyCalendarLabels } from "../labels";
import { dateText } from "../time-state";
import type { DayLimits, JsyDayWords } from "./calendar-state";

const ENGLISH: JsyCalendarLabels = {
  previous: "Previous month",
  next: "Next month",
  open: "Calendar",
  pick: (label) => `${label}, choose in the calendar`,
  done: "Done",
  day: "Choose a day",
  days: "Choose a period",
  first: "First day",
  last: "Last day",
  chooseFirst: "Choose the first day",
  chooseLast: "Choose the last day",
  period: (from, to, days) => `${from} to ${to}, ${days === 1 ? "1 day" : `${days} days`}`,
  about: (day, words) => `${day}: ${words}`,
  earliest: (limit) => `Choose ${limit} or later.`,
  latest: (limit) => `Choose ${limit} or earlier.`,
  unfinished: "Finish the date.",
  incomplete: "Fill in the first and the last day.",
  order: "The last day comes before the first one.",
  ready: "Ready periods",
  today: "Today",
  last7: "Last 7 days",
  last30: "Last 30 days",
  thisMonth: "This month",
  lastMonth: "Last month",
};

/** @internal The words of the calendar and its two fields. */
export const injectCalendarWords = (labels: Signal<Partial<JsyCalendarLabels>>) =>
  injectLabels("calendar", ENGLISH, labels);

export interface DayRules extends DayLimits {
  readonly closed: JsyDayWords | null;
}

/** @internal Writes days and says why one cannot be chosen, in the language of the application. */
export function injectDays(words: Signal<JsyCalendarLabels>) {
  const locale = inject(LOCALE_ID);
  // The library writes days of the common calendar, also where another one is usual.
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, calendar: "gregory", timeZone: "UTC" });
  const long = format({ dateStyle: "long" });
  const full = format({ dateStyle: "full" });
  const month = format({ month: "long", year: "numeric" });
  const names = [format({ weekday: "short" }), format({ weekday: "long" })] as const;
  const moment = (day: string) => Date.parse(`${day}T00:00:00Z`);
  const spoken = (day: string) => dateText(long, moment(day));
  const fault = (day: string, { min, max, closed }: DayRules): JsyFieldError | null => {
    if (min && day < min) return { kind: "min", message: words().earliest(spoken(min)) };
    if (max && day > max) return { kind: "max", message: words().latest(spoken(max)) };
    const message = closed?.(day);
    return message ? { kind: "closed", message } : null;
  };
  return {
    locale,
    fault,
    /** 16 March 2027. */
    spoken,
    /** Tuesday, 16 March 2027. */
    full: (day: string) => dateText(full, moment(day)),
    /** March 2027. */
    month: (day: string) => month.format(moment(day)),
    /** "Tue" and "Tuesday". */
    weekday: (day: string) => names.map((name) => name.format(moment(day))) as [string, string],
  };
}
