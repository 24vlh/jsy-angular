/** Rows drawn before and after the visible ones, so scrolling never meets an empty place. */
export const SPARE_ROWS = 30;

/** A window that ends with the newest row. */
export const newestRows = (count: number, visible: number) =>
  Math.max(0, count - visible - SPARE_ROWS);

/** The first row to draw while someone reads. It only moves when few spare rows are left. */
export function readRows(first: number, count: number, top: number, visible: number) {
  const size = visible + 2 * SPARE_ROWS;
  const furthest = Math.max(0, count - size);
  const enoughBefore = first === 0 || top - first >= SPARE_ROWS / 3;
  const enoughAfter = first >= furthest || first + size - top - visible >= SPARE_ROWS / 3;
  return enoughBefore && enoughAfter && first <= furthest
    ? first
    : Math.min(furthest, Math.max(0, top - SPARE_ROWS));
}

/** The place of this number in a sorted list, or of the next one after it. */
export function placeIn(numbers: readonly number[], number: number, from = 0, to = numbers.length) {
  let low = from;
  let high = to;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (numbers[middle] < number) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Numbers in their order, such as the lines that a search found. */
export interface Places {
  readonly length: number;
  number(index: number): number;
  /** The place of this number, or of the next one after it. */
  find(number: number): number;
}

export const placesOf = (numbers: readonly number[]): Places => ({
  length: numbers.length,
  number: (index) => numbers[index],
  find: (number) => placeIn(numbers, number),
});

/** The next or the previous one, seen from a number. After the last comes the first. */
export function nextPlace(places: Places, from: number, step: 1 | -1) {
  const place = step > 0 ? places.find(from + 1) : places.find(from) - 1;
  if (place < 0) return places.length - 1;
  return place < places.length ? place : 0;
}
