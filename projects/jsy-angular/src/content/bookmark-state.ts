import { usableRows } from "../rows";

export interface JsyBookmark {
  readonly id: string;
  /** Changes when the content behind the bookmark changes. */
  readonly version: string;
  readonly label: string;
  readonly href?: string;
  readonly seconds?: number;
  readonly unavailable?: string;
}

export interface JsyBookmarkScope {
  readonly profileId: string;
  readonly revision: number;
}

export interface JsyBookmarkCollection extends JsyBookmarkScope {
  readonly items: readonly JsyBookmark[];
}

export interface JsySaveRequest extends JsyBookmarkScope {
  readonly item: JsyBookmark;
  readonly saved: boolean;
}

export interface JsyResumeRequest extends JsyBookmarkScope {
  readonly item: JsyBookmark;
  readonly source: "saved" | "history";
}

export interface JsyBookmarkComparison {
  readonly additions: readonly JsyBookmark[];
  readonly existing: readonly JsyBookmark[];
  readonly conflicts: readonly {
    readonly current?: JsyBookmark;
    readonly incoming: readonly JsyBookmark[];
  }[];
}

function usable(item: JsyBookmark) {
  const { version, label, href, seconds } = item;
  return (
    !!version?.trim() &&
    !!label?.trim() &&
    (href === undefined || !!href.trim()) &&
    (seconds === undefined || (Number.isFinite(seconds) && seconds >= 0))
  );
}

/** A page can hold a hundred save buttons for the same list. */
const indexes = new WeakMap<readonly JsyBookmark[], ReadonlyMap<string, JsyBookmark>>();

export function bookmarkIndex(items: readonly JsyBookmark[]): ReadonlyMap<string, JsyBookmark> {
  let index = indexes.get(items);
  if (!index) {
    index = new Map(usableRows("bookmarks", items, usable).map((item) => [item.id, item]));
    indexes.set(items, index);
  }
  return index;
}

export function sameDestination(a: JsyBookmark, b: JsyBookmark) {
  return a.id === b.id && a.version === b.version && a.href === b.href && a.seconds === b.seconds;
}

export function bookmarkScope({ profileId, revision }: JsyBookmarkScope): JsyBookmarkScope {
  return { profileId, revision };
}

export function saveRequest(
  collection: JsyBookmarkCollection,
  item: JsyBookmark,
  saved: boolean,
): JsySaveRequest {
  return { ...bookmarkScope(collection), item: { ...item }, saved };
}

/** Apply an accepted toggle to its original list only. A stale request requires a fresh decision. */
export function applyBookmarkChange(
  collection: JsyBookmarkCollection,
  request: JsySaveRequest,
): JsyBookmarkCollection | null {
  const { profileId, revision } = bookmarkScope(collection);
  const item = request.item;
  if (request.profileId !== profileId || request.revision !== revision || !usable(item))
    return null;
  const items = new Map(bookmarkIndex(collection.items));
  const current = items.get(item.id);
  if (request.saved) {
    if (current || item.unavailable) return null;
    items.set(item.id, { ...item });
  } else {
    if (!current || !sameDestination(current, item)) return null;
    items.delete(item.id);
  }
  return { profileId, revision: revision + 1, items: [...items.values()] };
}

/** Compare without mutating either side. Never pick a winner among competing versions. */
export function compareBookmarks(
  collection: JsyBookmarkCollection,
  incoming: readonly JsyBookmark[],
): JsyBookmarkComparison {
  const saved = bookmarkIndex(collection.items);
  const candidates = new Map<string, JsyBookmark[]>();
  for (const item of incoming) {
    if (!item.id?.trim() || !usable(item)) continue;
    const group = candidates.get(item.id) ?? [];
    if (!group.some((candidate) => sameDestination(candidate, item))) group.push(item);
    candidates.set(item.id, group);
  }
  const additions: JsyBookmark[] = [];
  const existing: JsyBookmark[] = [];
  const conflicts: { current?: JsyBookmark; incoming: readonly JsyBookmark[] }[] = [];
  for (const [id, group] of candidates) {
    const current = saved.get(id);
    const first = group[0];
    if (group.length > 1 || (current && !sameDestination(current, first))) {
      conflicts.push({ current, incoming: group });
    } else if (current) existing.push(current);
    else additions.push(first);
  }
  return { additions, existing, conflicts };
}
