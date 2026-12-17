/** Display text belongs to the host. The machine time identifies the observation. */
export interface JsyMeasurement {
  readonly value: number | string;
  readonly unit?: string;
  readonly observedAt: string;
  readonly time: string;
  readonly age: string;
}

export type JsyMetricSnapshot = {
  /** Identify one measurement on one source, including its access scope. */
  readonly sourceId: string;
  readonly source: string;
  readonly label: string;
  readonly status: string;
  readonly refresh?: { readonly label: string; readonly pending: string; readonly busy: boolean };
  readonly finding?: { readonly id: string; readonly label: string };
} & (
  | { readonly availability: "current"; readonly reading: JsyMeasurement; readonly reason?: string }
  | { readonly availability: "stale"; readonly reading: JsyMeasurement; readonly reason: string }
  | { readonly availability: "missing"; readonly reading: null; readonly reason: string }
);

export interface JsyMetricRequest {
  readonly sourceId: string;
  readonly observedAt: string | null;
}

export interface JsyFindingRequest extends JsyMetricRequest {
  readonly findingId: string;
}

export function checkMetric(metric: JsyMetricSnapshot) {
  const { sourceId, source, label, status, reading, availability, reason, refresh, finding } =
    metric;
  if (![sourceId, source, label, status].every((text) => text.trim()))
    throw new Error("A metric requires a source, label and status.");
  if (availability !== "current" && availability !== "stale" && availability !== "missing")
    throw new Error("Unknown measurement availability.");
  if (availability !== "current" && !reason?.trim())
    throw new Error("Explain stale or missing readings.");
  if (availability === "missing" ? reading !== null : !reading)
    throw new Error("Only a missing measurement has a null reading.");
  if (reading) {
    const { value, observedAt, time, age } = reading;
    if (typeof value === "string" ? !value.trim() : !Number.isFinite(value))
      throw new Error("Expected a finite value or formatted measurement.");
    if (!observedAt.trim() || !time.trim() || !age.trim())
      throw new Error("Give the observation time and age.");
  }
  if (refresh && (!refresh.label.trim() || !refresh.pending.trim()))
    throw new Error("Label both refresh states.");
  if (finding && (!finding.id.trim() || !finding.label.trim()))
    throw new Error("Provide a finding ID and action label.");
  return metric;
}

export function metricRequest({ sourceId, reading }: JsyMetricSnapshot): JsyMetricRequest {
  return { sourceId, observedAt: reading?.observedAt ?? null };
}

/** A clock tick alone must not interrupt someone reading the rest of the panel. */
export function sameMetric(a: JsyMetricSnapshot, b: JsyMetricSnapshot) {
  return (
    a.sourceId === b.sourceId &&
    a.source === b.source &&
    a.label === b.label &&
    a.availability === b.availability &&
    a.status === b.status &&
    a.reason === b.reason &&
    a.reading?.observedAt === b.reading?.observedAt &&
    a.reading?.value === b.reading?.value &&
    a.reading?.unit === b.reading?.unit &&
    !!a.refresh?.busy === !!b.refresh?.busy
  );
}
