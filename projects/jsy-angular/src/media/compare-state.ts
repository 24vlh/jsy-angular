export interface JsyComparedPicture {
  readonly src: string;
  /** Its name among the two, such as "Before". */
  readonly label: string;
  /** What it shows. */
  readonly alt: string;
}

/** Beside each other, one over the other with a line to move, or in turn at the same place. */
export type JsyCompareForm = "beside" | "over" | "turn";

/** Where a pointer stands on a picture, in percent from its left side. */
export function placeAt(x: number, box: { readonly left: number; readonly width: number }) {
  if (!(box.width > 0)) return 50;
  return Math.round(Math.min(Math.max((x - box.left) / box.width, 0), 1) * 100);
}

/** A finger that moves along the line moves it. One that moves up or down scrolls the page. */
export function movesLine(across: number, down: number): boolean | null {
  if (Math.max(Math.abs(across), Math.abs(down)) < 6) return null;
  return Math.abs(across) > Math.abs(down);
}
