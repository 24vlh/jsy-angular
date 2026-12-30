import { known, traceLine } from "../line-path";

/** One place on a regular time line. Include the place even when no source replied. */
export interface JsyTrendSample {
  /** Needed when two places have the same label, for example on different days. */
  readonly id?: string;
  readonly label: string;
  readonly value: number | null;
  readonly comparison?: number | null;
}

export interface JsyTrendSnapshot {
  /** Needed when the chart can switch to another source. */
  readonly seriesId?: string;
  readonly title: string;
  readonly unit?: string;
  readonly primary: string;
  /** Names a second, dashed line. */
  readonly comparison?: string;
  /** The scale. Left out, it follows the readings. */
  readonly min?: number;
  readonly max?: number;
  readonly samples: readonly JsyTrendSample[];
  /** Offers the time before and after this period. */
  readonly range?: {
    readonly canGoEarlier: boolean;
    readonly canGoLater: boolean;
    readonly earlier?: string;
    readonly later?: string;
  };
}

export interface JsySampleRequest {
  readonly seriesId: string;
  readonly sampleId: string;
}

export interface JsyRangeRequest {
  readonly seriesId: string;
  readonly firstId: string;
  readonly lastId: string;
  readonly direction: "earlier" | "later";
}

export interface TrendRow {
  readonly id: string;
  readonly index: number;
  readonly label: string;
  readonly value: number | null;
  readonly comparison: number | null;
  readonly x: number;
  readonly y: number | null;
  readonly other: number | null;
}

export const sampleId = ({ id, label }: JsyTrendSample) => id ?? label;

/** Round limits around the readings, so the scale has short numbers. */
export function trendScale({ min, max, samples }: JsyTrendSnapshot) {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const sample of samples) {
    for (const value of [known(sample.value), known(sample.comparison)]) {
      if (value === null) continue;
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  if (low > high) [low, high] = [0, 1];
  const span = high - low || Math.abs(high) || 1;
  const step = 10 ** Math.floor(Math.log10(span)) / 2;
  const least = known(min) ?? Math.floor(low / step) * step;
  const most = known(max) ?? Math.ceil(high / step) * step;
  // A level line needs room, and limits the wrong way round are of no use.
  return most > least ? { min: least, max: most } : { min: low - step, max: high + step };
}

export function plotTrend(snapshot: JsyTrendSnapshot) {
  const { min, max } = trendScale(snapshot);
  // A reading beyond the scale stays at its edge. Its number is still right.
  const height = (value: number | null) =>
    value === null ? null : (1 - Math.min(1, Math.max(0, (value - min) / (max - min)))) * 100;
  const ids = new Set<string>();
  const samples = snapshot.samples.filter((sample) => {
    const id = sampleId(sample);
    return !ids.has(id) && ids.add(id);
  });
  const rows = samples.map((sample, index): TrendRow => {
    const value = known(sample.value);
    const comparison = snapshot.comparison ? known(sample.comparison) : null;
    return {
      id: sampleId(sample),
      index,
      label: sample.label,
      value,
      comparison,
      x: samples.length === 1 ? 50 : (index / (samples.length - 1)) * 100,
      y: height(value),
      other: height(comparison),
    };
  });
  const primary = traceLine(rows);
  const secondary = traceLine(rows.map(({ x, other }) => ({ x, y: other })));
  return { min, max, rows, primary, secondary, hasData: !!(primary.path || secondary.path) };
}

export function nearestSample(fraction: number, count: number) {
  if (!Number.isFinite(fraction) || !count) return -1;
  return Math.round(Math.max(0, Math.min(1, fraction)) * (count - 1));
}

export interface TrendSelection {
  readonly id: string | null;
  /** False while nobody chose a time. The chart then follows the newest reading. */
  readonly chosen: boolean;
  /** The chosen time that is no longer in the period. */
  readonly lost: string | null;
}

export function retainSample(
  next: JsyTrendSnapshot,
  previous?: { readonly source: JsyTrendSnapshot; readonly value: TrendSelection },
): TrendSelection {
  const last = next.samples.at(-1);
  const newest = { id: last ? sampleId(last) : null, chosen: false, lost: null };
  if (!previous || previous.source.seriesId !== next.seriesId) return newest;
  const { id, chosen, lost } = previous.value;
  if (!chosen) return { ...newest, lost };
  if (next.samples.some((sample) => sampleId(sample) === id)) return previous.value;
  const old = previous.source.samples.find((sample) => sampleId(sample) === id);
  return { ...newest, lost: old?.label ?? null };
}

/** The newest reading of all means "follow again". */
export function chooseSample(snapshot: JsyTrendSnapshot, id: string): TrendSelection | null {
  const index = snapshot.samples.findIndex((sample) => sampleId(sample) === id);
  if (index < 0) return null;
  const newest = index === snapshot.samples.length - 1 && !snapshot.range?.canGoLater;
  return { id, chosen: !newest, lost: null };
}
