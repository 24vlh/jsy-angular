export interface JsySortState {
  readonly field: string;
  readonly direction: "ascending" | "descending";
}

/** The order after a press on a column: ascending first, then the other way round. */
export function nextSort(current: JsySortState | null, field: string): JsySortState {
  const again = current?.field === field && current.direction === "ascending";
  return { field, direction: again ? "descending" : "ascending" };
}

export const pageCount = (total: number, size: number) =>
  Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, size)));

/** First, last and the pages around the current one. A gap is a negative number. */
export function pageList(page: number, count: number, around = 1): readonly number[] {
  const shown = new Set([1, count]);
  for (let number = page - around; number <= page + around; number += 1) {
    if (number >= 1 && number <= count) shown.add(number);
  }
  const pages = [...shown].sort((a, b) => a - b);
  return pages.flatMap((number, index) => {
    const missing = number - (pages[index - 1] ?? number - 1) - 1;
    if (!missing) return [number];
    // A gap of one page takes as much room as the page itself.
    return missing === 1 ? [number - 1, number] : [-number, number];
  });
}

export function pageRange(page: number, size: number, total: number) {
  const first = Math.min(total, (page - 1) * size + 1);
  return { first, last: Math.min(total, page * size), total };
}
