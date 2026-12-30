/** A place on a picture, in percent of its width and height. It counts from the left in every language. */
export interface JsyPlace {
  readonly x: number;
  readonly y: number;
  /** Leave out both sizes for a point. */
  readonly width?: number;
  readonly height?: number;
}

/** What a place is. Without a look it is something to press that shows itself under the pointer. */
export type JsySpotLook = "number" | "area" | "change" | "next";

interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * Numbers at one place would cover each other. Each one moves to the side by its own size until it
 * stands beside the others. The measures are pixels, the places percent of the picture.
 */
export function spotShifts(
  numbers: readonly (Size & Pick<JsyPlace, "x" | "y">)[],
  picture: Size,
): readonly number[] {
  const placed: { x: number; y: number; width: number; height: number }[] = [];
  return numbers.map(({ x, y, width, height }) => {
    const half = height / 2;
    // As in JSY CSS, no number leaves the picture.
    const inside = (value: number, size: number) =>
      Math.max(half, Math.min(value, Math.max(half, size - half)));
    const at = (shift: number) => ({
      x: inside((x / 100) * picture.width + shift * height, picture.width),
      y: inside((y / 100) * picture.height, picture.height),
      width,
      height,
    });
    const free = (box: (typeof placed)[number]) =>
      !placed.some(
        (other) =>
          Math.abs(other.x - box.x) < (other.width + box.width) / 2 - 1 &&
          Math.abs(other.y - box.y) < (other.height + box.height) / 2 - 1,
      );
    // Near the right edge the free side is on the left.
    const way = x > 50 ? -1 : 1;
    const most = height > 0 ? Math.ceil(picture.width / height) : 0;
    const steps = Array.from({ length: most }, (_, index) => index + 1);
    const ways = [0, ...steps.map((step) => step * way), ...steps.map((step) => -step * way)];
    // A picture that is too small for all of them keeps the number at its place.
    const shift = ways.find((step) => free(at(step))) ?? 0;
    placed.push(at(shift));
    return shift;
  });
}
