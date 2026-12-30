import type { JsyIconData } from "../icon";

export interface JsySegment {
  readonly value: string;
  readonly label: string;
  readonly icon?: JsyIconData;
  readonly count?: number;
  /** Why it cannot be chosen now. */
  readonly disabledReason?: string;
}

/** Signs that take a whole square, such as Chinese ones. */
const WIDE = /\p{sc=Han}|\p{sc=Hira}|\p{sc=Kana}|\p{sc=Hang}/u;

/** About how much room the options need beside each other, in the size of their text. */
export function roomFor(options: readonly JsySegment[]) {
  let room = 0.5;
  for (const { label, icon, count } of options) {
    let own = 0;
    for (const sign of label) own += WIDE.test(sign) ? 1 : 0.56;
    if (icon) own += 1.65;
    if (count !== undefined) own += 0.5 + `${count}`.length * 0.5;
    // The space at its sides, and a target for a finger when the word is short.
    room += Math.max(own + 1.5, 2.75) + 0.2;
  }
  return Math.ceil(room);
}
