import type { JsyStatusTone } from "./status";

export interface JsyMeasurement {
  /** A number, or text that is already formatted. */
  readonly value: number | string;
  readonly unit?: string;
  /** The moment of the reading. It identifies the reading for the application. */
  readonly observedAt: string;
  /** Words for the moment. Left out, the control says how long ago it was. */
  readonly time?: string;
  readonly age?: string;
}

/** A reading that can grow old, be asked for again or lead to a finding. */
export interface JsyMetricSnapshot {
  /** One quantity of one source. Another source needs another ID. */
  readonly sourceId: string;
  readonly source?: string;
  readonly label: string;
  /** Null when there is no reading. */
  readonly reading: JsyMeasurement | null;
  /** "stale" keeps the last reading and marks it as old. */
  readonly availability?: "current" | "stale" | "missing";
  readonly status?: string;
  /** Why the reading is old or missing. */
  readonly reason?: string;
  readonly tone?: JsyStatusTone;
  readonly refresh?: {
    readonly busy?: boolean;
    readonly label?: string;
    readonly pending?: string;
  };
  readonly finding?: { readonly id: string; readonly label?: string };
}

export interface JsyMetricRequest {
  readonly sourceId: string;
  readonly observedAt: string | null;
}

export interface JsyFindingRequest extends JsyMetricRequest {
  readonly findingId: string;
}

/** Text, or null when it is no reading, such as NaN from a sensor. */
export function readingText(value: unknown, format: (value: number) => string) {
  if (typeof value === "number") return Number.isFinite(value) ? format(value) : null;
  return typeof value === "string" && value.trim() ? value : null;
}

export function metricState(metric: JsyMetricSnapshot) {
  const { reading, availability } = metric;
  const known = !!reading && readingText(reading.value, String) !== null;
  if (!known || availability === "missing") return "missing" as const;
  return availability === "stale" ? ("stale" as const) : ("current" as const);
}

export function metricRequest({ sourceId, reading }: JsyMetricSnapshot): JsyMetricRequest {
  return { sourceId, observedAt: reading?.observedAt ?? null };
}

/** The passing of time alone is no news. */
export function sameMetric(a: JsyMetricSnapshot, b: JsyMetricSnapshot) {
  return (
    a.sourceId === b.sourceId &&
    a.label === b.label &&
    metricState(a) === metricState(b) &&
    a.status === b.status &&
    a.reason === b.reason &&
    a.reading?.observedAt === b.reading?.observedAt &&
    a.reading?.value === b.reading?.value &&
    a.reading?.unit === b.reading?.unit &&
    !!a.refresh?.busy === !!b.refresh?.busy
  );
}

/** Whether a screen reader hears about it. An answer that someone asked for is always news. */
export function metricNews(
  before: JsyMetricSnapshot,
  now: JsyMetricSnapshot,
  announce: "changes" | "all" | "off",
  asked: boolean,
) {
  if (announce === "off" || sameMetric(before, now)) return false;
  if (announce === "all") return true;
  // Another source is on show because someone chose it.
  if (before.sourceId !== now.sourceId) return false;
  return asked || metricState(before) !== metricState(now);
}
