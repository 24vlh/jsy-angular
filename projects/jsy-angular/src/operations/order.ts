/** IDs are stable and unique. Omit movableIds to allow every item to move. */
export interface JsyOrderSnapshot {
  readonly revision: number;
  readonly orderedIds: readonly string[];
  readonly movableIds?: readonly string[];
}

export interface JsyMoveRequest {
  readonly revision: number;
  readonly id: string;
  /** Next movable item, or null at the end of the movable sequence. */
  readonly beforeId: string | null;
}

export interface JsyOrderProposal {
  readonly revision: number;
  readonly orderedIds: readonly string[];
}

export function sameIds(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

export function readOrder(snapshot: JsyOrderSnapshot) {
  const ids = [...snapshot.orderedIds];
  if (new Set(ids).size !== ids.length) throw new Error("Reordering requires unique IDs.");
  const allowed = new Set(snapshot.movableIds ?? ids);
  return {
    revision: snapshot.revision,
    ids,
    movable: new Set(ids.filter((id) => allowed.has(id))),
  };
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
  const orderedIds = ids.map((key) => (movable.has(key) ? sequence[i++] : key));
  return { orderedIds, beforeId: sequence[to + 1] ?? null };
}
