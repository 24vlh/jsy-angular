/** Sequence is the stable identity within a stream. Times are display text. */
export interface JsyLogEntry {
  readonly sequence: number;
  readonly time: string;
  readonly source: string;
  readonly message: string;
}

export interface JsyLogSnapshot {
  /** Change the ID on reset, reconnect with new numbering, or change of permission. */
  readonly streamId: string;
  /** Number accepted since this stream began, including entries no longer retained. */
  readonly total: number;
  /** Immutable retained suffix, in ascending sequence order. */
  readonly entries: readonly JsyLogEntry[];
}

export interface JsyLogReview {
  readonly streamId: string;
  readonly entries: readonly JsyLogEntry[];
}

export function readLog(snapshot: JsyLogSnapshot) {
  const { streamId, total, entries } = snapshot;
  if (!streamId || !Number.isSafeInteger(total) || total < entries.length)
    throw new Error("A log requires a stream ID and a total covering its retained entries.");
  let previous = -1;
  for (const { sequence } of entries) {
    if (!Number.isSafeInteger(sequence) || sequence <= previous)
      throw new Error("Log sequences must be non-negative, unique and increasing.");
    previous = sequence;
  }
  return snapshot;
}

export function logReview(
  view: JsyLogSnapshot,
  selected: ReadonlySet<number>,
  visible: readonly JsyLogEntry[],
) {
  // Hidden selections stay in the review. A filter must never silently change its contents.
  const entries = view.entries.filter((entry) => selected.has(entry.sequence));
  const shown = visible.filter((entry) => selected.has(entry.sequence)).length;
  return { entries, hidden: entries.length - shown };
}
