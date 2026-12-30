import type { JsyIconData } from "../icon";
import type { JsyStatusTone } from "../operations/status";

export interface JsyAppEntry {
  readonly href: string;
  readonly label: string;
  /** Fewer words for the bar below the page, such as "Add" for "Add a service". */
  readonly short?: string;
  readonly icon?: JsyIconData;
  /** Something to know about it, such as a service that stands still. Its sign takes the place of the icon. */
  readonly state?: { readonly tone: JsyStatusTone; readonly words: string };
  /** What waits there. The words say it to a screen reader, such as "3 new messages". */
  readonly count?: { readonly number: number; readonly words: string };
  /** It keeps its place in the bar when not every entry fits. */
  readonly near?: boolean;
  /** A line above it, where the menu stands beside the page. */
  readonly startsGroup?: boolean;
}

/** So many entries fit below a page. */
const FITS = 5;
/** With a button for the others, so many stay. */
const NEAR = 3;

/** What stands in the bar below a page and what moves behind "More", both in their order. */
export function barOf(entries: readonly JsyAppEntry[]) {
  if (entries.length <= FITS) return { bar: entries, rest: [] as readonly JsyAppEntry[] };
  const chosen = entries.filter((entry) => entry.near);
  const near = new Set((chosen.length ? chosen : entries).slice(0, NEAR));
  return {
    bar: entries.filter((entry) => near.has(entry)),
    rest: entries.filter((entry) => !near.has(entry)),
  };
}
