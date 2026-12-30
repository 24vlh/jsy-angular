/** Shares of the list in percent of the whole width. */
export interface JsyListWidths {
  readonly min: number;
  readonly max: number;
  readonly usual: number;
}

/** The whole percentage inside the limits. Without a choice it is the usual one. */
export function widthWithin({ min, max, usual }: JsyListWidths, share: number | null) {
  if (!(min > 0 && min <= usual && usual <= max && max < 100))
    throw new RangeError("The widths of a list need 0 < min <= usual <= max < 100.");
  return Math.min(max, Math.max(min, Math.round(share ?? usual)));
}

/** A kept width comes from outside, so only a number counts. */
export function readWidth(text: string | null) {
  return text !== null && /^\d{1,2}$/.test(text) ? Number(text) : null;
}

/** The next of four widths: the smallest, the usual one, half of the way to the largest, the largest. */
export function nextWidth({ min, max, usual }: JsyListWidths, share: number) {
  const widths = [min, usual, Math.round((usual + max) / 2), max];
  return widths.find((one) => one > share) ?? min;
}
