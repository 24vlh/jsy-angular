import { known, traceLine } from "../line-path";

/** Lines for a change over time, columns for amounts in equal periods, side by side or stacked. */
export type JsyChartKind = "lines" | "columns" | "stacked";

/** One place on the lower edge. A text is its name. */
export interface JsyChartPeriod {
  readonly name: string;
  /** Stands below the picture, where there is little room. */
  readonly short?: string;
}

export interface JsyChartSeries {
  /** Needed when two series have the same name. */
  readonly id?: string;
  readonly name: string;
  /** One for each period. Null means that nobody knows the value, which is not the same as 0. */
  readonly values: readonly (number | null)[];
}

/** The colour and the pattern of a series in JSY CSS. */
export type Mark = 1 | 2 | 3 | 4 | 5 | 6 | "rest";
export type Marks = ReadonlyMap<string, Mark>;

export interface ChartRow {
  readonly index: number;
  readonly name: string;
  /** One for each series, also for those that are not drawn. */
  readonly values: readonly (number | null)[];
  /** Null when one of the values is missing, because then nobody knows it. */
  readonly total: number | null;
  /** All series that are not drawn. */
  readonly others: number | null;
}

/** A piece of a column. Empty room below it keeps it at its height. */
export type ChartPart =
  | { readonly kind: "room"; readonly share: number }
  | { readonly kind: "bar"; readonly mark: Mark; readonly size: number }
  | { readonly kind: "gap" };

export interface ChartColumns {
  readonly stacked: boolean;
  /** The columns do not stand for the periods, so those are drawn behind them. */
  readonly apart: boolean;
  readonly columns: readonly (readonly ChartPart[])[];
}

export interface ChartScale {
  readonly min: number;
  readonly max: number;
  /** From the top down, all at the same distance. Zero is always one of them. */
  readonly steps: readonly number[];
}

const PALETTE = [1, 2, 3, 4, 5, 6] as const;

export const seriesId = ({ id, name }: { readonly id?: string; readonly name: string }) =>
  id ?? name;

/** The first of several with the same ID counts. */
export function unique<Entry extends { readonly id?: string; readonly name: string }>(
  entries: readonly Entry[],
) {
  const ids = new Set<string>();
  return entries.filter((entry) => {
    const id = seriesId(entry);
    return !ids.has(id) && ids.add(id);
  });
}

/** How many series people can tell apart in one picture. A stack also needs a mark for the others. */
export function mostSeries(kind: JsyChartKind, count: number) {
  if (kind !== "stacked") return 4;
  return count > 6 ? 5 : 6;
}

/**
 * Which series are drawn, and how. A series keeps its mark while others come and go, so nobody has
 * to learn the picture again.
 */
export function seriesMarks(
  series: readonly JsyChartSeries[],
  wanted: readonly string[] | null,
  kind: JsyChartKind,
  previous?: Marks,
): Marks {
  const ids = series.map(seriesId).filter((id) => !wanted || wanted.includes(id));
  const drawn = ids.slice(0, mostSeries(kind, series.length));
  const kept = new Map<string, Mark>();
  for (const id of drawn) {
    const mark = previous?.get(id);
    if (mark) kept.set(id, mark);
  }
  const taken = new Set(kept.values());
  const free = PALETTE.filter((mark) => !taken.has(mark));
  return new Map(drawn.map((id) => [id, kept.get(id) ?? (free.shift() as Mark)]));
}

/** The numbers of each period. A list that is too short has gaps at its end. */
export function chartRows(
  periods: readonly (string | JsyChartPeriod)[],
  series: readonly JsyChartSeries[],
  marks: Marks,
): readonly ChartRow[] {
  const sum = (values: readonly (number | null)[]) =>
    values.includes(null) ? null : values.reduce<number>((all, value) => all + (value ?? 0), 0);
  return periods.map((period, index) => {
    const values = series.map((one) => known(one.values[index]));
    return {
      index,
      name: typeof period === "string" ? period : period.name,
      values,
      total: sum(values),
      others: sum(values.filter((_, at) => !marks.has(seriesId(series[at])))),
    };
  });
}

/** Round numbers from zero on, because a picture that begins elsewhere shows a wrong proportion. */
export function chartScale(values: readonly number[]): ChartScale {
  const low = values.reduce((least, value) => Math.min(least, value), 0);
  const high = values.reduce((most, value) => Math.max(most, value), 0);
  const rough = (high - low || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const round = ([1, 2, 5, 10].find((step) => step * power >= rough * (1 - 1e-9)) ?? 10) * power;
  // Half a boat is no help to anybody.
  const step = values.every(Number.isInteger) ? Math.max(1, Math.round(round)) : round;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.max(first + 1, Math.ceil(high / step - 1e-9));
  const steps: number[] = [];
  // Multiplied and not added, so that no error grows from step to step.
  for (let at = last; at >= first; at -= 1) steps.push(Number((at * step).toPrecision(12)));
  return { min: steps[steps.length - 1], max: steps[0], steps };
}

/** Everything that has a height in the picture. In a stack that is the end of each half. */
function heights(
  kind: JsyChartKind,
  rows: readonly ChartRow[],
  series: readonly JsyChartSeries[],
  marks: Marks,
) {
  const heights: number[] = [];
  for (const row of rows) {
    const drawn = drawnValues(row, series, marks, kind).flatMap(({ value }) => value ?? []);
    if (kind !== "stacked") heights.push(...drawn);
    else if (drawn.length) {
      heights.push(drawn.reduce((all, value) => all + Math.max(0, value), 0));
      heights.push(drawn.reduce((all, value) => all + Math.min(0, value), 0));
    }
  }
  return heights;
}

/** What a period shows, in the order of the series. The others come last and only in a stack. */
export function drawnValues(
  row: ChartRow,
  series: readonly JsyChartSeries[],
  marks: Marks,
  kind: JsyChartKind,
) {
  const values = series.flatMap((one, at) => {
    const mark = marks.get(seriesId(one));
    return mark ? [{ mark, name: one.name, value: row.values[at] }] : [];
  });
  return kind === "stacked" && marks.size < series.length && marks.size
    ? [...values, { mark: "rest" as Mark, name: null, value: row.others }]
    : values;
}

function columnsOf(
  kind: "columns" | "stacked",
  rows: readonly ChartRow[],
  series: readonly JsyChartSeries[],
  marks: Marks,
  { min, max }: ChartScale,
): ChartColumns {
  const room = (end: number): ChartPart[] =>
    end > min ? [{ kind: "room", share: ((end - min) / (max - min)) * 100 }] : [];
  const bar = (mark: Mark, value: number): ChartPart => ({
    kind: "bar",
    mark,
    size: Math.abs(value),
  });
  // The last bar of a column has round corners at its end. Below zero that end is zero itself.
  const flat: ChartPart = { kind: "room", share: 0 };
  const apart = min < 0;
  if (kind === "stacked") {
    const columns = rows.map((row) => {
      const values = drawnValues(row, series, marks, kind);
      const parts = values.flatMap(({ mark, value }) => (value ? [{ mark, value }] : []));
      const below = parts.filter(({ value }) => value < 0);
      const end = below.reduce((all, { value }) => all + value, 0);
      return [
        ...(apart ? room(end) : []),
        // Away from zero in both directions, so the first series always lies next to it.
        ...below.reverse().map(({ mark, value }) => bar(mark, value)),
        ...(below.length ? [flat] : []),
        ...parts.filter(({ value }) => value > 0).map(({ mark, value }) => bar(mark, value)),
        // The column would look complete although a part of it is unknown.
        ...(values.some(({ value }) => value === null) ? [{ kind: "gap" } as const] : []),
      ];
    });
    return { stacked: true, apart, columns };
  }
  if (!apart) {
    const columns = rows.map((row) => {
      const values = drawnValues(row, series, marks, kind);
      return values.map(
        ({ mark, value }): ChartPart => (value === null ? { kind: "gap" } : bar(mark, value)),
      );
    });
    return { stacked: false, apart, columns };
  }
  // Bars that hang from zero need a column of their own. An empty one on each side parts the periods.
  const columns = rows.flatMap((row): ChartPart[][] => [
    [],
    ...drawnValues(row, series, marks, kind).map(({ mark, value }): ChartPart[] =>
      value === null
        ? [{ kind: "gap" }]
        : [...room(Math.min(0, value)), bar(mark, value), ...(value < 0 ? [flat] : [])],
    ),
    [],
  ]);
  return { stacked: true, apart, columns };
}

/** How far across the picture a period stands, in percent. A line begins and ends at the edges. */
export const placeOf = (kind: JsyChartKind, index: number, count: number) =>
  kind === "lines" ? (count > 1 ? (index / (count - 1)) * 100 : 0) : ((index + 0.5) / count) * 100;

/** The period under a pointer that is at this share of the width. */
export function periodAt(kind: JsyChartKind, share: number, count: number) {
  if (!Number.isFinite(share) || !count) return -1;
  const place = Math.min(1, Math.max(0, share));
  return kind === "lines"
    ? Math.round(place * (count - 1))
    : Math.min(count - 1, Math.floor(place * count));
}

/** Everything that the picture needs. Without a single known value there is none. */
export function plotChart(
  kind: JsyChartKind,
  rows: readonly ChartRow[],
  series: readonly JsyChartSeries[],
  marks: Marks,
) {
  const values = heights(kind, rows, series, marks);
  if (!values.length) return null;
  const scale = chartScale(values);
  const { min, max } = scale;
  const height = (value: number | null) =>
    value === null ? null : (1 - (value - min) / (max - min)) * 100;
  const lines =
    kind === "lines"
      ? series.flatMap((one, at) => {
          const mark = marks.get(seriesId(one));
          if (!mark) return [];
          const points = rows.map(({ index, values }) => ({
            x: placeOf(kind, index, rows.length),
            y: height(values[at]),
          }));
          const { path, isolated } = traceLine(points);
          // A line almost without length and with round ends is a dot.
          return [{ mark, path, dots: isolated.map(({ x, y }) => `M${x} ${y}h.01`).join("") }];
        })
      : [];
  return {
    scale,
    /** The height of zero from the top, when something lies below it. */
    zero: min < 0 ? (max / (max - min)) * 100 : null,
    lines,
    columns: kind === "lines" ? null : columnsOf(kind, rows, series, marks, scale),
    gaps: rows.some((row) =>
      drawnValues(row, series, marks, kind).some(({ value }) => value === null),
    ),
  };
}

/** A sign takes about half of its height, and two labels that touch read as one word. */
const SIGN = 0.55;
/** The numbers of the scale stand before the picture. */
const SCALE = 3;

/**
 * The words below the picture. The ones that would touch each other stay empty. JSY CSS hides every
 * second one in a narrow place, so the distance between two of them is always even.
 */
export function periodLabels(
  periods: readonly (string | JsyChartPeriod)[],
  kind: JsyChartKind,
  room: number,
): readonly string[] {
  const labels = periods.map((period) =>
    typeof period === "string" ? period : (period.short ?? period.name),
  );
  // Below a column a label breaks between its words, below a line it stays in one piece.
  const pieces = kind === "lines" ? labels : labels.flatMap((label) => label.split(/\s+/));
  const longest = pieces.reduce((most, piece) => Math.max(most, piece.length), 1);
  const fit = Math.max(2, Math.floor((room - SCALE) / (longest * SIGN + 1)));
  if (labels.length <= fit) return labels;
  const every = 2 * Math.ceil(labels.length / fit / 2);
  return labels.map((label, index) => (index % every ? "" : label));
}
