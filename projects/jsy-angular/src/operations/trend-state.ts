/** One slot on a regular timeline. Include a slot even if neither source replied. */
export interface JsyTrendSample {
  readonly id: string;
  readonly label: string;
  readonly value: number | null;
  readonly comparison?: number | null;
}

export interface JsyTrendSnapshot {
  readonly seriesId: string;
  readonly title: string;
  readonly unit: string;
  readonly primary: string;
  readonly comparison?: string;
  readonly min: number;
  readonly max: number;
  readonly samples: readonly JsyTrendSample[];
  readonly range?: {
    readonly earlier: string;
    readonly later: string;
    readonly canGoEarlier: boolean;
    readonly canGoLater: boolean;
  };
}

export interface JsyTrendLabels {
  readonly inspect: string;
  readonly time: string;
  readonly table: string;
  readonly missing: string;
  readonly empty: string;
  readonly preview: string;
  readonly expired: string;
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

export interface Point {
  x: number;
  y: number;
}

// Build a separate path for each column. A lone value has no line to stroke.
function trace() {
  const commands: string[] = [];
  const isolated: Point[] = [];
  let previous: Point | undefined;
  let length = 0;
  function add(x: number, y: number | null) {
    if (y === null) {
      if (previous && length === 1) isolated.push(previous);
      length = 0;
      return;
    }
    commands.push(`${length ? "L" : "M"}${x} ${y}`);
    length++;
    previous = { x, y };
  }
  function finish() {
    add(0, null);
    return { path: commands.join(" "), isolated };
  }
  return { add, finish };
}

export function plotTrend(snapshot: JsyTrendSnapshot) {
  const { min, max, samples, comparison, range } = snapshot;
  const span = max - min;
  if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(span) || span <= 0)
    throw new RangeError("Give an increasing finite scale.");
  const names = [snapshot.seriesId, snapshot.title, snapshot.unit, snapshot.primary];
  if (comparison !== undefined) names.push(comparison);
  if (range) names.push(range.earlier, range.later);
  if (names.some((name) => !name.trim()) || comparison?.trim() === snapshot.primary.trim())
    throw new Error("Name the series, units and controls. Give each line a distinct label.");

  const ids = new Set<string>();
  const first = trace();
  const second = trace();
  function ordinate(value: number | null) {
    if (value === null) return null;
    if (!Number.isFinite(value) || value < min || value > max)
      throw new RangeError("A reading must be finite and inside the scale.");
    return ((max - value) / span) * 100;
  }
  const rows = samples.map((sample, index) => {
    if (!sample.id.trim() || !sample.label.trim() || ids.has(sample.id))
      throw new Error("Provide a distinct ID and a visible label for each sample.");
    ids.add(sample.id);
    if ((sample.comparison !== undefined) !== !!comparison)
      throw new Error("Supply a number or null for each named series at every interval.");
    const x = samples.length === 1 ? 50 : (index / (samples.length - 1)) * 100;
    const y = ordinate(sample.value);
    const other = ordinate(sample.comparison ?? null);
    first.add(x, y);
    second.add(x, other);
    return { sample, index, x, y, other };
  });
  const primary = first.finish();
  const secondary = second.finish();
  return { rows, primary, secondary, hasData: !!(primary.path || secondary.path) };
}

export function nearestSample(fraction: number, count: number) {
  if (!Number.isFinite(fraction) || !count) return -1;
  return Math.round(Math.max(0, Math.min(1, fraction)) * (count - 1));
}

export function retainSample(
  next: JsyTrendSnapshot,
  previous?: {
    source: JsyTrendSnapshot;
    value: { id: string | null; expired: boolean };
  },
) {
  const sameSeries = previous?.source.seriesId === next.seriesId;
  const id = sameSeries ? previous.value.id : null;
  if (previous && id && next.samples.some((sample) => sample.id === id)) return previous.value;
  return { id: next.samples.at(-1)?.id ?? null, expired: !!id };
}
