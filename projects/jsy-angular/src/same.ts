// A signal compares by identity, so a new list with the same entries counts as a change. State that
// holds a list or a record says here what the same means. Then no method can announce a change that
// did not happen.

/** The same entries in the same order. */
export function sameList(a: readonly unknown[], b: readonly unknown[]) {
  return a.length === b.length && a.every((entry, index) => Object.is(entry, b[index]));
}

/** The same values under the same names. */
export function sameRecord<Value extends object | null>(a: Value, b: Value) {
  if (!a || !b) return a === b;
  const values = Object.entries(a);
  const others = new Map<string, unknown>(Object.entries(b));
  return (
    values.length === others.size &&
    values.every(([name, value]) => others.has(name) && Object.is(value, others.get(name)))
  );
}

/** The same plain data, for values that a server or a storage could hold. */
export const sameValue = (a: unknown, b: unknown) =>
  Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);
