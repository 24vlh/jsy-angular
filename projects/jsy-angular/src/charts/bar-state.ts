import { known } from "../line-path";
import { seriesId, unique } from "./chart-state";

/** One thing that is compared with others. */
export interface JsyBar {
  /** Needed when two of them have the same name. */
  readonly id?: string;
  readonly name: string;
  /** Null means that nobody knows it. */
  readonly value: number | null;
}

/** A sign of a bold number takes this much of its height, and the bar ends a little before it. */
const SIGN = 0.62;
const GAP = 1;

/** One bar for each entry. Both sides of zero have the same scale, so their lengths compare. */
export function plotBars(entries: readonly JsyBar[], write: (value: number | null) => string) {
  const rows = unique(entries).map((entry) => {
    const value = known(entry.value);
    return { id: seriesId(entry), name: entry.name, value, text: write(value) };
  });
  const longest = rows.reduce(
    (most, { value, text }) => (value === null ? most : Math.max(most, text.length)),
    1,
  );
  return {
    rows,
    max: rows.reduce((most, { value }) => Math.max(most, Math.abs(value ?? 0)), 0) || 1,
    below: rows.some(({ value }) => value !== null && value < 0),
    /** Free space for the numbers in em. Without it a long number would stand below its bar. */
    room: `${Math.round((longest * SIGN + GAP) * 10) / 10}em`,
  };
}
