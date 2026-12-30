export type JsyChosen = "none" | "some" | "all";

/**
 * Which records are chosen. The value never changes, so a host can accept, refuse or store it.
 * "Everything" keeps the exceptions, because the other pages are not loaded.
 */
export class JsySelection {
  static readonly none = new JsySelection(false, new Set());
  /** Every match of the current search, also on pages that are not loaded. */
  static readonly everything = new JsySelection(true, new Set());

  static of(ids: Iterable<string>) {
    return new JsySelection(false, new Set(ids));
  }

  readonly everyMatch: boolean;
  /** The chosen records, or the exceptions when every match is chosen. */
  readonly ids: ReadonlySet<string>;

  private constructor(everyMatch: boolean, ids: ReadonlySet<string>) {
    this.everyMatch = everyMatch;
    this.ids = ids;
  }

  has(id: string) {
    return this.ids.has(id) !== this.everyMatch;
  }

  /** How many are chosen. Every match needs the number of matches. */
  count(matches: number) {
    return this.everyMatch ? Math.max(0, matches - this.ids.size) : this.ids.size;
  }

  get empty() {
    return !this.everyMatch && !this.ids.size;
  }

  set(ids: Iterable<string>, chosen: boolean) {
    const next = new Set(this.ids);
    for (const id of ids) {
      if (chosen === this.everyMatch) next.delete(id);
      else next.add(id);
    }
    // One call only adds or only takes away, so the same number means the same records.
    return next.size === this.ids.size ? this : new JsySelection(this.everyMatch, next);
  }

  toggle(id: string) {
    return this.set([id], !this.has(id));
  }

  /** Give every record between two rows the state of the last one, as with Shift. */
  range(ordered: readonly string[], from: string, to: string, chosen = !this.has(to)) {
    const start = ordered.indexOf(from);
    const end = ordered.indexOf(to);
    if (end < 0) return this;
    if (start < 0) return this.set([to], chosen);
    return this.set(ordered.slice(Math.min(start, end), Math.max(start, end) + 1), chosen);
  }

  /** The state of the box above the rows on this page. */
  shown(ids: readonly string[]): JsyChosen {
    const chosen = ids.filter((id) => this.has(id)).length;
    if (!chosen) return "none";
    return chosen === ids.length ? "all" : "some";
  }

  /** Chosen records that the current page or filter does not show. */
  hidden(ids: readonly string[]) {
    if (this.everyMatch) return [];
    const visible = new Set(ids);
    return [...this.ids].filter((id) => !visible.has(id));
  }

  /** Forget records that no longer exist. */
  without(ids: Iterable<string>) {
    const next = new Set(this.ids);
    for (const id of ids) next.delete(id);
    return next.size === this.ids.size ? this : new JsySelection(this.everyMatch, next);
  }
}
