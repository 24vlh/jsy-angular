import { NO_BREAK_SPACE } from "./no-break-space";

// Every size, speed and duration of the library is formed here, so all of them read alike.

const formats = new Map<string, Intl.NumberFormat>();

/** The same format is asked for in every row of a list, and building one is slow. */
export function numberFormat(locale: string, options: Intl.NumberFormatOptions = {}) {
  const key = JSON.stringify([locale, options]);
  const known = formats.get(key) ?? new Intl.NumberFormat(locale, options);
  formats.set(key, known);
  return known;
}

/** "20,000" in the English words of a control. Another language brings its own words and numbers. */
export const counted = (count: number) => numberFormat("en").format(count);

/** "3 minutes" or "2.4 MB". The number and its unit never end up on two lines. */
export function withUnit(
  value: number,
  unit: string,
  locale: string,
  options: Intl.NumberFormatOptions = {},
) {
  return numberFormat(locale, { style: "unit", unit, ...options })
    .formatToParts(value)
    .map(({ type, value: text }) =>
      type === "literal" ? text.replaceAll(" ", NO_BREAK_SPACE) : text,
    )
    .join("");
}

const SIZES = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

const sizePlaces = (step: number) => (step > 1 ? 1 : 0);

/** Which unit fits, in steps of a thousand. What would be rounded to 1,000 kB is 1 MB. */
export function sizeStep(bytes: number, last = SIZES.length - 1) {
  let step = bytes < 1000 ? 0 : Math.min(last, Math.floor(Math.log10(bytes) / 3));
  const shown = Number((bytes / 1000 ** step).toFixed(sizePlaces(step)));
  if (shown >= 1000 && step < last) step++;
  return step;
}

/** "360 kB" or "2.4 MB". `step` names the unit when two sizes stand beside each other. */
export function sizeText(
  bytes: number,
  locale: string,
  step = sizeStep(bytes),
  options: Intl.NumberFormatOptions = {},
) {
  const unitDisplay = step ? "short" : "long";
  const maximumFractionDigits = sizePlaces(step);
  const digits = { unitDisplay, maximumFractionDigits, ...options } as const;
  return withUnit(bytes / 1000 ** step, SIZES[step] ?? "byte", locale, digits);
}

/** "5.8 MB/s" */
export function speedText(bytes: number, locale: string) {
  const step = sizeStep(bytes, 3);
  const maximumFractionDigits = sizePlaces(step);
  return withUnit(bytes / 1000 ** step, `${SIZES[step]}-per-second`, locale, {
    maximumFractionDigits,
  });
}

const TIMES = [
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
] as const;

/** "3 minutes 20 seconds". Without a day in `largest` 30 hours stay hours. */
export function durationParts(
  seconds: number,
  locale: string,
  largest: "day" | "hour" = "hour",
): string[] {
  let rest = Math.round(seconds);
  const units = largest === "day" ? TIMES : TIMES.slice(1);
  return units.flatMap(([unit, size]) => {
    const count = Math.floor(rest / size);
    rest -= count * size;
    return count ? [withUnit(count, unit, locale, { unitDisplay: "long" })] : [];
  });
}
