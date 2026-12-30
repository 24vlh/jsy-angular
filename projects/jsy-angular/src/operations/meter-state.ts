export interface MeterRange {
  readonly min: number;
  readonly max: number;
  readonly warnAt?: number;
  readonly criticalAt?: number;
}

const reached = (value: number, limit: number | undefined) =>
  typeof limit === "number" && Number.isFinite(limit) && value >= limit;

/** Null when there is no reading or no scale. A value beyond the scale stays at its end. */
export function meterReading(value: number | null | undefined, range: MeterRange) {
  const { min, max } = range;
  if (typeof value !== "number" || !Number.isFinite(value) || !(max > min)) return null;
  return {
    value: Math.min(max, Math.max(min, value)),
    share: Math.min(1, Math.max(0, (value - min) / (max - min))),
    tone: reached(value, range.criticalAt)
      ? ("negative" as const)
      : reached(value, range.warnAt)
        ? ("warning" as const)
        : null,
  };
}
