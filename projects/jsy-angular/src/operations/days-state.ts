import { dateText } from "../time-state";
import type { JsyStatusTone } from "./status";

export interface JsyDay {
  /** Such as "2026-05-12". */
  readonly date: string;
  /** What happened, in a few words. */
  readonly text: string;
  /** "positive", "warning" or "negative". Leave it out when nothing was planned or known. */
  readonly tone?: JsyStatusTone;
}

const RESULTS = ["positive", "warning", "negative"] as const;

export function dayTone({ tone }: JsyDay) {
  return RESULTS.find((result) => result === tone) ?? null;
}

/** Days with a result, and how many of them went well. */
export function daysCount(days: readonly JsyDay[]) {
  const results = days.filter((day) => dayTone(day));
  return { total: results.length, good: results.filter((day) => day.tone === "positive").length };
}

/** A calendar day has no time zone, so it must not move to the day before. */
export function dayName(date: string, format: Intl.DateTimeFormat) {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date) : Number.NaN;
  return Number.isNaN(time) ? date : dateText(format, time);
}
