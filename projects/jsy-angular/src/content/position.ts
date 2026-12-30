import { isDevMode } from "@angular/core";

/** A new edition may omit, insert or reorder sections. Only published IDs count. */
export function readingIndex(ids: readonly string[]) {
  const index = new Map<string, number>();
  for (const id of ids) {
    if (id && !/\s/.test(id) && !index.has(id)) index.set(id, index.size);
    else if (isDevMode())
      console.error(`JSY reading: the section "${id}" needs an ID of its own without a space.`);
  }
  return index;
}

export function readSections(index: ReadonlyMap<string, number>, ids: readonly string[]) {
  return new Set(ids.filter((id) => index.has(id)));
}

/** A short last section may never reach the reading line. Honour a visible
 * fragment there, even when two headings share the final viewport. */
export function sectionAt(
  tops: readonly number[],
  inset: number,
  height: number,
  atEnd: boolean,
  target: number,
) {
  if (atEnd) {
    return target >= 0 && tops[target] >= inset && tops[target] < height ? target : tops.length - 1;
  }
  const line = inset + Math.min((height - inset) / 4, 160);
  let current = tops.length ? 0 : -1;
  for (let i = 0; i < tops.length && tops[i] <= line; i++) current = i;
  return current;
}
