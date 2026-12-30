/** One move in an order. */
export interface JsyMove {
  readonly id: string;
  /** The next entry that can move, or null at the end. Many servers ask for exactly this. */
  readonly beforeId: string | null;
}

export function sameIds(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

/** An entry that appears twice counts once, because its rows could not be told apart. */
export function readOrder(order: readonly string[], fixed: readonly string[] = []) {
  const ids = [...new Set(order)];
  const stays = new Set(fixed);
  return { ids, movable: new Set(ids.filter((id) => !stays.has(id))) };
}

// Fixed entries keep their slots even when a move crosses them.
export function moveTo(
  ids: readonly string[],
  movable: ReadonlySet<string>,
  id: string,
  target: string,
) {
  const sequence = ids.filter((key) => movable.has(key));
  const from = sequence.indexOf(id);
  const to = sequence.indexOf(target);
  if (from < 0 || to < 0 || from === to) return null;
  sequence.splice(from, 1);
  sequence.splice(to, 0, id);
  let i = 0;
  const order = ids.map((key) => (movable.has(key) ? sequence[i++] : key));
  return { order, beforeId: sequence[to + 1] ?? null };
}

const EDGE = 48;
const FASTEST = 14;

/** Pixels to scroll per frame while a drag stays near the start or the end of a scrolling area. */
export function edgeSpeed(position: number, start: number, end: number) {
  const edge = Math.min(EDGE, (end - start) / 4);
  if (edge <= 0) return 0;
  const near = (distance: number) => Math.min(1, Math.max(0, 1 - distance / edge));
  return Math.round((near(end - position) - near(position - start)) * FASTEST);
}
