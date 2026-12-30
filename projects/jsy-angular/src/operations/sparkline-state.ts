export interface SparklineShape {
  readonly line: string;
  readonly area: string;
  /** Readings with no neighbour. A line needs two. */
  readonly dots: readonly { readonly x: number; readonly y: number }[];
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Draws readings on a field of 100 by 100. A missing reading leaves a gap.
 * A reading outside the scale stays at its edge, so a live value never breaks the page.
 */
export function sparkline(
  values: readonly (number | null | undefined)[],
  smallest?: number,
  largest?: number,
): SparklineShape {
  const known = values.filter((value): value is number => Number.isFinite(value));
  const min = smallest ?? known.reduce((least, value) => Math.min(least, value), Infinity);
  const max = largest ?? known.reduce((most, value) => Math.max(most, value), -Infinity);
  const span = max - min;
  const height = (value: number) =>
    // Readings that never change are a level line in the middle.
    span > 0 ? round(100 - Math.min(1, Math.max(0, (value - min) / span)) * 100) : 50;

  const segments: { x: number; y: number }[][] = [];
  let open = false;
  for (const [index, value] of values.entries()) {
    if (!Number.isFinite(value)) {
      open = false;
      continue;
    }
    if (!open) segments.push([]);
    open = true;
    segments[segments.length - 1].push({
      x: values.length === 1 ? 50 : round((index / (values.length - 1)) * 100),
      y: height(value as number),
    });
  }

  const lines = segments.filter((points) => points.length > 1);
  const path = (points: { x: number; y: number }[]) =>
    `M${points.map(({ x, y }) => `${x} ${y}`).join(" L")}`;
  return {
    line: lines.map(path).join(" "),
    area: lines.map((points) => `${path(points)} V100 H${points[0].x} Z`).join(" "),
    dots: segments.filter((points) => points.length === 1).map(([point]) => point),
  };
}
