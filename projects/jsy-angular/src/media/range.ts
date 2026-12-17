export type JsyCarouselEdge = "before" | "after";

export interface JsyCarouselRange {
  readonly first: number;
  readonly last: number;
  readonly total: number;
}

interface Card {
  readonly start: number;
  readonly end: number;
}

// Ignore fractional layout and snap rounding at either edge.
const tolerance = 2;

export function carouselWindow(cards: readonly Card[], width: number) {
  const first = cards.findIndex((card) => card.end > tolerance);
  let last = cards.length - 1;
  while (last >= 0 && cards[last].start >= width - tolerance) last--;
  if (width <= tolerance || first < 0 || last < first) return null;
  const previous = cards[cards[first].start < -tolerance ? first : first - 1];
  const next =
    cards[cards.length - 1].end > width + tolerance
      ? cards.find((card) => card.start > tolerance)
      : undefined;
  return {
    range: { first: first + 1, last: last + 1, total: cards.length },
    before: previous?.start ?? null,
    after: next?.start ?? null,
  };
}

export function carouselIds(ids: readonly string[]) {
  if (ids.some((id) => !id.trim()) || new Set(ids).size !== ids.length)
    throw new Error("Each carousel item needs a unique, non-empty ID.");
  return ids;
}
