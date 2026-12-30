import { linkedSignal, type WritableSignal } from "@angular/core";
import { sameRecord, sameValue } from "../same";

export interface JsyKeptOptions {
  /** Whose value it is, such as the ID of a record. Another subject starts with what is given for it. */
  readonly subject?: () => unknown;
}

/**
 * A value that the application gives and a person can change, for a page that reads itself again and
 * again. What somebody changed stays, and what nobody changed follows. Values are compared as JSON.
 */
export function kept<Value>(
  given: () => Value,
  options: JsyKeptOptions = {},
): WritableSignal<Value> {
  return keeping(given, options, own);
}

/** The same for a record. Each field is kept for itself, so a later answer fills those that nobody touched. */
export function keptFields<Values extends object>(
  given: () => Values,
  options: JsyKeptOptions = {},
): WritableSignal<Values> {
  return keeping(given, options, (mine, before, now) => {
    const names = Object.keys(now) as (keyof Values)[];
    const next = Object.fromEntries(
      names.map((name) => [name, own(mine[name], before[name], now[name])]),
    ) as Values;
    return sameRecord(next, mine) ? mine : next;
  });
}

/**
 * One of several, such as a drive, named by its key. It stays chosen while it is offered, and also
 * while nobody knows what is offered. After that the usual one counts, or none.
 */
export function keptChoice<Key extends string | number>(
  offered: () => readonly Key[] | null | undefined,
  usual: (offered: readonly Key[]) => Key | null | undefined,
): WritableSignal<Key | null> {
  return linkedSignal<readonly Key[] | null | undefined, Key | null>({
    source: offered,
    computation: (now, last) => {
      const chosen = last?.value ?? null;
      if (!now || (chosen !== null && now.includes(chosen))) return chosen;
      const next = usual(now);
      return next !== null && next !== undefined && now.includes(next) ? next : null;
    },
  });
}

interface Given<Value> {
  readonly value: Value;
  readonly subject: unknown;
}

function keeping<Value>(
  given: () => Value,
  { subject = () => null }: JsyKeptOptions,
  reconcile: (mine: Value, before: Value, now: Value) => Value,
) {
  return linkedSignal<Given<Value>, Value>({
    source: () => ({ value: given(), subject: subject() }),
    computation: (now, last) =>
      last && sameValue(last.source.subject, now.subject)
        ? reconcile(last.value, last.source.value, now.value)
        : now.value,
  });
}

/** An answer with the same content gives back the same value, so nothing is drawn again. */
const own = <Value>(mine: Value, before: Value, now: Value) =>
  sameValue(mine, before) && !sameValue(mine, now) ? now : mine;
