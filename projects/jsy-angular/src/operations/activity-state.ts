import { type Day, entriesByDay } from "../by-day";
import type { JsyIconData } from "../icon";
import type { JsyPersonData } from "../person";
import { timeOf } from "../time-state";

/** A program that did something, such as a nightly copy. */
export interface JsyActivityProgram {
  readonly program: string;
  /** Its sign. Without one it gets the sign of an activity. */
  readonly icon?: JsyIconData;
}

/** A thing of which the sentence speaks. With an address it is a link. */
export interface JsyActivityThing {
  readonly label: string;
  readonly href?: string;
}

/**
 * One value that changed. Leave out `before` for something new and `after` for something that is
 * gone. A secret says only that it changed. `value` is a fact beside the changes.
 */
export type JsyActivityChange =
  | {
      readonly label: string;
      readonly before?: string | null;
      readonly after?: string | null;
      readonly secret?: false;
      readonly value?: undefined;
    }
  | { readonly label: string; readonly secret: true; readonly value?: undefined }
  | { readonly label: string; readonly value: string; readonly secret?: false };

export interface JsyActivityEntry {
  readonly id: string;
  readonly time: Date | string | number;
  /** The person or the program. Null when nobody knows who it was. */
  readonly by: JsyPersonData | JsyActivityProgram | null;
  /** What happened, without the name. In parts when it speaks of things that have a page. */
  readonly what: string | readonly (string | JsyActivityThing)[];
  readonly changes?: readonly JsyActivityChange[];
  /** Why it did not work. A failed attempt belongs into a history too. */
  readonly problem?: string;
}

/** What a change shows. It holds a secret value no longer, also when the application sent one. */
export type ShownChange =
  | { readonly kind: "secret"; readonly label: string }
  | { readonly kind: "value"; readonly label: string; readonly value: string }
  | {
      readonly kind: "changed" | "added" | "removed" | "unknown";
      readonly label: string;
      readonly before: string | null;
      readonly after: string | null;
    };

export function shownChange(change: JsyActivityChange): ShownChange {
  const { label } = change;
  if (change.secret) return { kind: "secret", label };
  if (change.value !== undefined) return { kind: "value", label, value: change.value };
  const { before = null, after = null } = change;
  const [had, has] = [before !== null, after !== null];
  const kind = had && has ? "changed" : has ? "added" : had ? "removed" : "unknown";
  return { kind, label, before, after };
}

/**
 * The days of a history. An entry whose time cannot be read stands at the end under words of its
 * own, because a history that leaves something out is worse than one with a gap.
 */
export function activityDays(
  entries: readonly JsyActivityEntry[],
  now: number | null,
  locale: string,
  timeZone: string | undefined,
  undated: string,
): readonly Day<JsyActivityEntry>[] {
  const without = entries.filter((entry) => timeOf(entry.time) === null);
  const days = entriesByDay(entries, now, locale, timeZone);
  return without.length ? [...days, { key: "undated", label: undated, entries: without }] : days;
}

/** How many entries stand before the newest one of the last list. They came while someone read. */
export function newerThan(shown: readonly { readonly id: string }[], newest: string | null) {
  return Math.max(
    0,
    shown.findIndex(({ id }) => id === newest),
  );
}

export interface ShownPart extends JsyActivityThing {
  /** A space stands before it. A comma or a full stop follows the word at once. */
  readonly gap: boolean;
}

/** The words after the name, one after the other. */
export function sentence(what: JsyActivityEntry["what"]): readonly ShownPart[] {
  const parts = typeof what === "string" ? [what] : what;
  return parts.map((part) => {
    const thing = typeof part === "string" ? { label: part } : part;
    return { ...thing, gap: !/^[\s,.;:!?)]/.test(thing.label) };
  });
}
