import { inject, LOCALE_ID } from "@angular/core";
import { durationParts, numberFormat, sizeText, withUnit } from "./amounts";
import { FORMATS } from "./format-options";
import { injectLabels } from "./labels";
import { NO_BREAK_SPACE } from "./no-break-space";
import { calendarTime, timeOf } from "./time-state";

/** A word for each plural form of the language. English has "one" and "other". */
export type JsyPlural = Readonly<Partial<Record<Intl.LDMLPluralRule, string>>> & {
  readonly other: string;
};

/** Nobody knows the value. It is never written as 0. */
type Unknown = null | undefined;

/** Times and numbers as people read them. Every method says "unknown" when there is no value. */
export interface JsyFormatter {
  /** 12,450 or 0.5. */
  number(value: number | Unknown, options?: Intl.NumberFormatOptions): string;
  /** A share between 0 and 1, as 42%. */
  percent(share: number | Unknown): string;
  /** Bytes, as 360 kB or 2.4 GB. */
  size(bytes: number | Unknown): string;
  /** Degrees Celsius, in the unit of the application. */
  temperature(celsius: number | Unknown): string;
  /** Seconds, as 40 seconds, 1 hour 20 minutes or 3 days 4 hours. The two largest units are enough. */
  duration(seconds: number | Unknown): string;
  /** "1 backup" or "3 backups". */
  count(value: number | Unknown, words: JsyPlural): string;
  /** "Roof, Mast, and Quay", as the language joins them. */
  list(words: readonly string[]): string;
  /** "today at 03:15" in a sentence. A `time` element with `show="calendar"` keeps it right for a page that stays open. */
  moment(time: Date | string | number | Unknown, now?: number): string;
}

/** The formats of this place, for a template or a sentence. */
export function injectFormats(): JsyFormatter {
  const locale = inject(LOCALE_ID);
  const formats = inject(FORMATS);
  const words = injectLabels("formats", { unknown: "unknown" });
  const say = (value: number | Unknown, write: (value: number) => string) =>
    value !== null && value !== undefined && Number.isFinite(value)
      ? write(value)
      : words().unknown;
  return {
    number: (value, options) => say(value, (known) => numberFormat(locale, options).format(known)),
    percent: (share) =>
      say(share, (known) => numberFormat(locale, { style: "percent" }).format(known)),
    size: (bytes) => say(bytes, (known) => sizeText(known, locale)),
    temperature: (celsius) =>
      say(celsius, (known) => {
        const unit = formats().temperature ?? "celsius";
        const degrees = unit === "celsius" ? known : (known * 9) / 5 + 32;
        // Just below zero is 0 and not -0.
        return withUnit(Math.round(degrees) || 0, unit, locale);
      }),
    duration: (seconds) =>
      say(seconds, (known) => {
        const parts = durationParts(shortened(known), locale, "day");
        const none = withUnit(0, "second", locale, { unitDisplay: "long" });
        return parts.join(" ") || none;
      }),
    count: (value, forms) =>
      say(value, (known) => {
        const word = forms[new Intl.PluralRules(locale).select(known)] ?? forms.other;
        return `${numberFormat(locale).format(known)}${NO_BREAK_SPACE}${word}`;
      }),
    list: (entries) => new Intl.ListFormat(locale).format(entries),
    moment: (time, now = Date.now()) =>
      say(timeOf(time), (known) => calendarTime(known, now, locale, formats().timeZone).text),
  };
}

/** Beside days the minutes say nothing, and beside hours the seconds. */
function shortened(seconds: number) {
  const step = seconds < 3600 ? 1 : seconds < 86_400 ? 60 : 3600;
  return Math.max(0, Math.round(seconds / step) * step);
}
