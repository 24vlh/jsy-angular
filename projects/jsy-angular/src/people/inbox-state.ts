import type { Timed } from "../by-day";
import { timeOf } from "../time-state";

/** From a hundred on the exact number helps nobody. */
export const shortCount = (count: number) => (count > 99 ? "99+" : String(Math.max(0, count)));

/**
 * What a filter for unread entries shows. An entry that is read meanwhile stays until the list is
 * opened or filtered again, so nothing moves under the pointer.
 */
export function unreadShown(
  entries: readonly { readonly id: string; readonly unread?: boolean }[],
  before: ReadonlySet<string>,
) {
  return new Set(
    entries.filter((entry) => entry.unread || before.has(entry.id)).map((entry) => entry.id),
  );
}

interface Arriving extends Timed {
  readonly id: string;
  readonly unread?: boolean;
}

/** Unread entries that came in since the last list. Older ones that were only loaded now are no news. */
export function arrivals<Entry extends Arriving>(
  before: readonly Entry[],
  now: readonly Entry[],
): readonly Entry[] {
  const known = new Set(before.map((entry) => entry.id));
  const newest = Math.max(0, ...before.map((entry) => timeOf(entry.time) ?? 0));
  return now.filter(
    (entry) => entry.unread && !known.has(entry.id) && (timeOf(entry.time) ?? 0) >= newest,
  );
}
