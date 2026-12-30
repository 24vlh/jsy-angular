import { known } from "../line-path";
import { type Mark, unique } from "./chart-state";

/** A part of a whole. */
export interface JsyPart {
  /** Needed when two parts have the same name. */
  readonly id?: string;
  readonly name: string;
  /** Null means that nobody knows it. */
  readonly value: number | null;
  /** What is left over, such as free space. It has no colour of its own. */
  readonly rest?: boolean;
}

export interface SharePart {
  readonly mark: Mark;
  /** Null for all small parts together. */
  readonly name: string | null;
  /** How many parts these are. */
  readonly count: number;
  readonly value: number | null;
  /** Between 0 and 1. Null when the whole is unknown. */
  readonly share: number | null;
}

const MOST = 6;

/**
 * The parts of a whole. People can tell six of them apart, so of more parts the smallest go
 * together. A part without a value leaves the whole unknown. Nothing is drawn then, because the
 * other parts would look larger than they are.
 */
export function sharesOf(entries: readonly JsyPart[]) {
  const parts = unique(entries).map((part) => ({ ...part, value: known(part.value) }));
  const complete = parts.every(({ value }) => value !== null && value >= 0);
  const whole = complete ? parts.reduce((all, { value }) => all + (value ?? 0), 0) : null;
  const shareOf = (value: number | null) => (whole && value !== null ? value / whole : null);
  const counted = parts.filter(({ rest }) => !rest);
  const largest = new Set(
    counted.length > MOST
      ? [...counted].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).slice(0, MOST - 1)
      : counted,
  );
  const drawn: SharePart[] = [];
  for (const part of counted) {
    if (!largest.has(part)) continue;
    const { name, value } = part;
    drawn.push({
      mark: (drawn.length + 1) as Mark,
      name,
      count: 1,
      value,
      share: shareOf(value),
    });
  }
  const small = counted.filter((part) => !largest.has(part));
  if (small.length) {
    const value = small.some((part) => part.value === null)
      ? null
      : small.reduce((all, part) => all + (part.value ?? 0), 0);
    drawn.push({ mark: MOST, name: null, count: small.length, value, share: shareOf(value) });
  }
  for (const { name, value, rest } of parts)
    if (rest) drawn.push({ mark: "rest", name, count: 1, value, share: shareOf(value) });
  return {
    whole,
    drawn,
    parts: parts.map(({ name, value }) => ({ name, value, share: shareOf(value) })),
  };
}
