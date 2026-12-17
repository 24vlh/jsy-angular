export interface JsyBookmark {
  readonly id: string;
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

function validate(item: JsyBookmark) {
  if (
    !item.id.trim() ||
    !item.version.trim() ||
    !item.label.trim() ||
    (item.href !== undefined && !item.href.trim()) ||
    (item.seconds !== undefined && (!Number.isFinite(item.seconds) || item.seconds < 0))
  )
    throw new Error("Provide a bookmark ID, version, label and a valid destination.");
}

export function bookmarkIndex(items: readonly JsyBookmark[]) {
  const index = new Map<string, JsyBookmark>();
  for (const item of items) {
    validate(item);
    if (index.has(item.id)) throw new Error("Expected distinct bookmark IDs.");
    index.set(item.id, item);
  }
  return index;
}

export function sameDestination(a: JsyBookmark, b: JsyBookmark) {
  return a.id === b.id && a.version === b.version && a.href === b.href && a.seconds === b.seconds;
}

export function bookmarkScope(collection: JsyBookmarkCollection): JsyBookmarkScope {
  const { profileId, revision } = collection;
  if (!profileId.trim() || !Number.isSafeInteger(revision) || revision < 0)
    throw new Error("Expected a profile ID and non-negative bookmark revision.");
  return { profileId, revision };
}

export function saveRequest(
  collection: JsyBookmarkCollection,
  item: JsyBookmark,
  saved: boolean,
): JsySaveRequest {
  validate(item);
  return { ...bookmarkScope(collection), item: { ...item }, saved };
}

/** Apply an accepted toggle to its original list only. A stale request requires a fresh decision. */
export function applyBookmarkChange(
  collection: JsyBookmarkCollection,
  request: JsySaveRequest,
): JsyBookmarkCollection | null {
  const { profileId, revision } = bookmarkScope(collection);
  if (
    request.profileId !== profileId ||
    request.revision !== revision ||
    !Number.isSafeInteger(revision + 1)
  )
    return null;
  const items = bookmarkIndex(collection.items);
  const item = request.item;
  validate(item);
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
    validate(item);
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
