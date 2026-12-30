import { inject, LOCALE_ID, type Signal } from "@angular/core";
import { numberFormat } from "../amounts";
import type { JsyChartLabels } from "../labels";
import { NO_BREAK_SPACE } from "../no-break-space";

export const CHART_WORDS: JsyChartLabels = {
  inspect: (heading) => `${heading}, one by one`,
  period: "Period",
  name: "Name",
  value: "Value",
  share: "Share",
  total: "Total",
  below: "Less than zero",
  above: "Zero or more",
  table: "All values",
  missing: "No value",
  empty: "No values yet",
  none: "Nothing is drawn. Choose at least one.",
  unknown: "A value is missing, so nobody knows the shares.",
  others: (count) => (count === 1 ? "1 other" : `${count} others`),
  choose: (drawn, all) => `Choose what is drawn (${drawn} of ${all})`,
  most: (count) => `At most ${count} at once. Take one away to add another.`,
};

/** Numbers of a picture with their unit, and the word for a gap. */
export function injectValues(
  words: Signal<JsyChartLabels>,
  unit: Signal<string>,
  format: Signal<((value: number) => string) | null>,
) {
  const locale = inject(LOCALE_ID);
  const number = (value: number) => format()?.(value) ?? numberFormat(locale).format(value);
  return {
    number,
    text: (value: number | null) => {
      if (value === null) return words().missing;
      const after = unit();
      return after ? `${number(value)}${NO_BREAK_SPACE}${after}` : number(value);
    },
    /** Two digits say enough, and a small part never reads as nothing. */
    percent: (share: number) =>
      numberFormat(locale, { style: "percent", maximumSignificantDigits: 2 }).format(share),
  };
}
