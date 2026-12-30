/** What can be done with the drawn rows of a list. The places count from 0. */
export interface RowMoves {
  readonly remove: (at: number) => void;
  readonly move: (from: number, to: number) => void;
  readonly insert: (key: string, at: number) => void;
}

/**
 * Makes the drawn rows the wanted ones. The kept row never leaves its place in the page, not even
 * for a moment, because a browser takes the focus from what it moves. The others go around it.
 * Every key appears once.
 */
export function arrange(
  drawn: readonly string[],
  wanted: readonly string[],
  kept: string | null,
  { remove, move, insert }: RowMoves,
) {
  const stay = new Set(wanted);
  const keys = [...drawn];
  for (let at = keys.length - 1; at >= 0; at -= 1) {
    if (stay.has(keys[at])) continue;
    remove(at);
    keys.splice(at, 1);
  }
  const there = new Set(keys);
  const take = (from: number, to: number) => {
    move(from, to);
    keys.splice(to, 0, ...keys.splice(from, 1));
  };
  for (const [at, key] of wanted.entries()) {
    if (keys[at] === key) continue;
    if (!there.has(key)) {
      insert(key, at);
      keys.splice(at, 0, key);
      continue;
    }
    if (key !== kept) {
      take(keys.indexOf(key, at), at);
      continue;
    }
    // Everything between belongs behind the kept row.
    while (keys[at] !== key) take(at, keys.length - 1);
  }
}
