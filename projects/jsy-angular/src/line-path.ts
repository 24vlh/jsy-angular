export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Both in percent of the picture, from the left and from the top. Without a value there is no height. */
export interface LinePoint {
  readonly x: number;
  readonly y: number | null;
}

/** More points than this fall into the same column of the screen. */
const COLUMNS = 800;

/** A number that can be drawn. Everything else is a gap. */
export const known = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const round = (value: number) => Math.round(value * 100) / 100;

/** Of many points keep the lowest and the highest in each column. A peak never gets lost. */
function reduced(points: readonly LinePoint[]) {
  if (points.length <= COLUMNS * 2) return points;
  const kept: LinePoint[] = [];
  for (let column = 0; column < COLUMNS; column += 1) {
    const start = Math.floor((column * points.length) / COLUMNS);
    const end = Math.floor(((column + 1) * points.length) / COLUMNS);
    let low = -1;
    let high = -1;
    for (let index = start; index < end; index += 1) {
      const y = points[index].y;
      if (y === null) continue;
      if (low < 0 || y < (points[low].y ?? y)) low = index;
      if (high < 0 || y > (points[high].y ?? y)) high = index;
    }
    if (low < 0) kept.push({ x: points[start].x, y: null });
    else for (const index of new Set([low, high].sort((a, b) => a - b))) kept.push(points[index]);
  }
  return kept;
}

/** A line with gaps. A lone reading has no line, so it becomes a point. */
export function traceLine(points: readonly LinePoint[]) {
  const commands: string[] = [];
  const areas: string[] = [];
  const isolated: Point[] = [];
  let run: Point[] = [];
  for (const { x, y } of [...reduced(points), { x: 0, y: null }]) {
    if (y !== null) {
      run.push({ x: round(x), y: round(y) });
      continue;
    }
    if (run.length === 1) isolated.push(run[0]);
    const line = run.map((point, index) => `${index ? "L" : "M"}${point.x} ${point.y}`);
    commands.push(...line);
    if (run.length > 1) areas.push(...line, `V100 H${run[0].x} Z`);
    run = [];
  }
  return { path: commands.join(" "), area: areas.join(" "), isolated };
}
