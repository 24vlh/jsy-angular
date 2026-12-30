import { computed, linkedSignal, signal, untracked } from "@angular/core";
import { holdOwnRows } from "./hold-rows";
import { newestRows, readRows, SPARE_ROWS } from "./row-range";

/** The part of the window in which rows can be read. */
export interface RowView {
  readonly top: number;
  readonly bottom: number;
  /**
   * The page around the list scrolls and not the list itself. That can change with its rows: a list
   * of three has no place to scroll, and the page takes its part.
   */
  readonly outside?: boolean;
}

/** What a long list tells about itself. Everything about places is asked in a browser only. */
export interface LongList {
  /** All rows, also those that are not in the page. */
  readonly count: () => number;
  /** Changes when the space before the drawn rows has to be counted anew. */
  readonly fresh: () => unknown;
  /** The newest rows are on show and nobody reads. */
  readonly following?: () => boolean;
  /** The drawn rows from the first to the last. */
  readonly rows: () => readonly Element[];
  readonly view: () => RowView;
  /** What holds the rows and the space for the others. */
  readonly content: () => HTMLElement | null | undefined;
  /** Where the content begins in the window, however far it has moved. */
  readonly origin: () => number;
  readonly scroll: (by: number) => void;
  /** The rows outside of these are about to leave the page. */
  readonly leaving?: (first: number, last: number) => void;
}

/** A row keeps its place in the content, stands at a distance from the edge or comes into view. */
type Anchor = { readonly index: number } & (
  | { readonly place: number }
  | { readonly offset: number; readonly hidden: number; readonly view: RowView }
  | { readonly come: "near" | "reading" }
);

/**
 * Decides which rows of a long list are in the page: the visible ones and some before and after.
 * An empty space stands for the others. Rows have different heights, so the space is an estimate,
 * and it gives way when the real rows come. What someone reads never moves.
 */
export class RowWindow {
  private readonly list: LongList;
  /** The usual height of a row and how many of them fit, once a browser has drawn some. */
  private readonly size = signal(24);
  private readonly fit = signal(10);
  readonly start = signal(0);
  /** What the space before takes more or less than usual. */
  private readonly lead;
  readonly range;
  /** What the page shows now. The signals can already be ahead of it. */
  private shown = { first: 0, last: 0, before: 0, after: 0 };
  private anchor: Anchor | null = null;
  /** What could be read last. Once another width reports itself, the rows stand elsewhere already. */
  private place: ReturnType<RowWindow["visible"]> = null;
  /**
   * The next rows are not measured yet and can be lower than the space that stood for them. Without
   * more room at the end the list would then get shorter for a moment, and the browser would move
   * whoever reads near its end and end the movement of a wheel.
   */
  private readonly unmeasured = signal(false);
  /** Counts the rows that were asked for, so that every one of them leads to settle(). */
  private readonly asked = signal(0);

  constructor(list: LongList) {
    this.list = list;
    this.lead = linkedSignal(() => {
      list.fresh();
      return 0;
    });
    this.range = computed(() => {
      const count = list.count();
      const fit = this.fit();
      const following = !!list.following?.();
      const first = following
        ? newestRows(count, fit)
        : Math.min(this.start(), Math.max(0, count - fit - SPARE_ROWS));
      const last = following ? count : Math.min(count, first + fit + 2 * SPARE_ROWS);
      const before = first && Math.max(0, first * this.size() + this.lead());
      const more = this.unmeasured() ? last - first : 0;
      return { first, last, before, after: (count - last + more) * this.size() };
    });
  }

  /** Learns how many rows fit, and gives their usual height. A list in a closed tab has none. */
  private measure() {
    holdOwnRows(this.list.content());
    const rows = this.boxes();
    const { top, bottom } = this.list.view();
    const height = rows.length ? (rows[rows.length - 1].bottom - rows[0].top) / rows.length : 0;
    if (!height || bottom <= top) return 0;
    this.fit.set(Math.ceil((bottom - top) / height));
    return height;
  }

  /**
   * Call it when the rows can have another height, as with another width or size of the text. The
   * first row that somebody reads then stays where it was. Without rows it gives 0.
   */
  resize() {
    const { place } = this;
    const height = this.measure();
    if (!height) return 0;
    this.size.set(height);
    // A row that was asked for comes with the next render and stays the wish.
    if (place && !this.waits() && !this.hold(place.first, place.offset, place.hidden, place.view))
      this.settle();
    return height;
  }

  /** Call it in an effect after each render. It puts the row that must not move back to its place. */
  settle() {
    this.asked();
    this.shown = this.range();
    this.put();
    if (!this.list.following?.()) this.remember();
  }

  /**
   * Notes what a change of width has to keep. A browser moves a list by whole pixels, so a row can
   * stand a part of one beside its place. That place stays the wish, or a row would slip away while
   * someone pulls at the edge of the window.
   */
  private remember() {
    const { place } = this;
    const row = place && this.boxes()[place.first - this.shown.first];
    if (
      !row ||
      place.view.outside !== this.list.view().outside ||
      Math.abs(this.away(row, place)) >= 1
    )
      this.place = this.visible();
  }

  /** How far a row stands from the distance to the edge that it had. */
  private away(row: DOMRect, place: { offset: number; hidden: number; view: RowView }) {
    const { offset, hidden, view } = place;
    const now = this.list.view();
    // Most rows left, and the list has no place to scroll any more. A move would take the page away.
    if (now.outside && !view.outside && row.top >= now.top && row.bottom <= now.bottom) return 0;
    // Many rows came, and the list scrolls again. The row stays where it was in the window.
    const edge = view.outside && !now.outside ? view.top : now.top;
    return row.top - edge - (hidden ? -hidden * row.height : offset);
  }

  private put() {
    const { first, before } = this.shown;
    untracked(() => this.unmeasured.set(false));
    const { anchor } = this;
    this.anchor = null;
    const row = anchor && this.boxes()[anchor.index - first];
    if (!row) return;
    const view = this.list.view();
    if ("offset" in anchor) {
      const by = this.away(row, anchor);
      this.move(by);
      // The wish stays, not where the browser put the row. Two changes in a row would add up otherwise.
      const { index, hidden } = anchor;
      const offset = row.top - by - view.top;
      this.place = { first: index, last: index, offset, hidden, view };
      return;
    }
    if ("come" in anchor) {
      if (row.top < view.top || row.bottom > view.bottom) {
        const free = view.bottom - view.top - row.height;
        const near = row.top < view.top || free < 0 ? 0 : free;
        this.move(row.top - view.top - (anchor.come === "near" ? near : Math.max(0, free / 3)));
      }
      // The list itself can hang out of the window, so the page comes along as far as it has to.
      this.list.rows()[anchor.index - first].scrollIntoView({ block: "nearest" });
      return;
    }
    // The rows before have another height than the space that stood for them.
    const moved = row.top - this.list.origin() - anchor.place;
    if (Math.abs(moved) < 1) return;
    const given = Math.min(moved, before);
    if (first && Math.abs(given) >= 1) {
      // The space gives way. Moving the list would end a movement that the browser still makes.
      this.anchor = anchor;
      untracked(() => this.lead.set(before - given - first * this.size()));
      return;
    }
    this.list.scroll(moved);
  }

  /** A row was asked for and is not drawn yet. A movement of the list until then means nothing. */
  waits() {
    return !!this.anchor && !("place" in this.anchor);
  }

  /** Call it when the list has scrolled. It draws other rows as soon as few spare ones are left. */
  follow() {
    if (this.waits()) return;
    this.remember();
    const { first, last, before } = this.shown;
    const count = this.list.count();
    const rows = this.boxes();
    if (!rows.length || (first === 0 && last === count)) return;
    const { top: edge, bottom } = this.list.view();
    const visible = rows.findIndex((row) => row.bottom > edge);
    const start = rows[0].top;
    let top = first + visible;
    let expected = rows[Math.max(0, visible)].top;
    // Someone jumped past the drawn rows. The space there stands for the rows by its share.
    if (edge < start && before) {
      const from = start - before;
      top = Math.max(0, Math.floor((first * (edge - from)) / before));
      const share = (top / first) * before;
      const usual = top * this.size();
      // All rows are new here, so a small difference ends. The first row then stands at the top.
      expected = from + (Math.abs(share - usual) < bottom - edge ? usual : share);
    } else if (visible < 0) {
      const from = rows[rows.length - 1].bottom;
      top = Math.min(count - 1, last + Math.floor((edge - from) / this.size()));
      expected = from + (top - last) * this.size();
    }
    const next = readRows(first, count, top, this.fit());
    if (next === this.range().first) return;
    this.anchor = { index: top, place: expected - this.list.origin() };
    this.list.leaving?.(next, next + this.fit() + 2 * SPARE_ROWS);
    this.unmeasured.set(true);
    this.start.set(next);
  }

  /**
   * Brings a row into view after the next render, also one that is not in the page yet. What is drawn
   * together with it, such as "Match 1 of 20", can still move the list.
   */
  show(index: number, come: "near" | "reading" = "near") {
    const { first, last } = this.shown;
    const here = index >= first && index < last && this.range().first === first;
    if (!here) this.draw(index);
    this.anchor = { index, come };
    this.asked.update((times) => times + 1);
  }

  /**
   * Draws the rows around this one and gives it a distance from the upper edge once they are there.
   * With `hidden`, a share from 0 to 1, that part of the row stays above the edge, whatever height
   * it gets. `view` is the one from which that distance was taken. False means that these rows are
   * drawn already, so nobody else calls settle().
   */
  hold(index: number, offset: number, hidden = 0, view = this.list.view()) {
    this.draw(index);
    this.anchor = { index, offset, hidden, view };
    const { first, last, before, after } = untracked(this.range);
    const { shown } = this;
    return (
      first !== shown.first ||
      last !== shown.last ||
      before !== shown.before ||
      after !== shown.after
    );
  }

  /** Draws the rows around this one. The space before them is then the usual one. */
  draw(index: number) {
    this.anchor = null;
    this.lead.set(0);
    this.start.set(readRows(this.range().first, this.list.count(), index, this.fit()));
  }

  /**
   * The first and the last row that can be read now, how far the first one is from the edge, and
   * which share of it is above.
   */
  visible() {
    const view = this.list.view();
    const { top, bottom } = view;
    const { first } = this.shown;
    const rows = this.boxes();
    const start = rows.findIndex((row) => row.bottom > top + 1);
    if (start < 0) return null;
    const after = rows.findIndex((row) => row.top >= bottom - 1);
    return {
      first: first + start,
      last: first + Math.max(start, (after < 0 ? rows.length : after) - 1),
      offset: rows[start].top - top,
      hidden: Math.max(0, (top - rows[start].top) / rows[start].height),
      view,
    };
  }

  private boxes() {
    return this.list.rows().map((row) => row.getBoundingClientRect());
  }

  private move(by: number) {
    if (Math.abs(by) >= 1) this.list.scroll(by);
  }
}
