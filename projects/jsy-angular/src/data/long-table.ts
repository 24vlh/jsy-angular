import { DOCUMENT } from "@angular/common";
import {
  ApplicationRef,
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  contentChild,
  DestroyRef,
  Directive,
  type ElementRef,
  type EmbeddedViewRef,
  effect,
  forwardRef,
  Injector,
  inject,
  input,
  linkedSignal,
  model,
  output,
  Renderer2,
  type Signal,
  signal,
  TemplateRef,
  untracked,
  ViewContainerRef,
  type ViewRef,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { injectLabels, type JsyLongTableLabels } from "../labels";
import { JsyRowFind, ROW_FIND_WORDS } from "../row-find";
import { nextPlace, placeIn, placesOf } from "../row-range";
import { type RowView, RowWindow } from "../row-window";
import { scroller } from "../scroller";
import { rowSearch } from "../search-text";
import { arrange } from "./arrange";
import { SortedTable, WholeTable } from "./long-rows";
import type { JsySortState } from "./pagination-state";

/** What the template of a row gets. */
export interface JsyRowContext<Row> {
  readonly $implicit: Row;
  /** The place among all rows, from 0. */
  readonly index: number;
}

/** A row that is in the page. Its values are signals, so a change draws this row and no other. */
class DrawnRow<Row> implements JsyRowContext<Row> {
  readonly row;
  readonly place;

  constructor(row: Row, place: number) {
    this.row = signal(row);
    this.place = signal(place);
  }

  get $implicit() {
    return this.row();
  }

  get index() {
    return this.place();
  }
}

/**
 * Stands for the rows that are not in the page. One cell is enough. A cell across all columns would
 * give a table with fixed widths as many columns as it spans.
 */
@Component({
  selector: "tr[jsyRowSpace]",
  host: { "aria-hidden": "true" },
  template: `<td [attr.height]="height()"></td>`,
})
export class JsyRowSpace {
  readonly height = signal(0);
}

/** So many rows come or go at once only for paper. */
const MANY = 1000;
const SPACE = "space ";
const ROW = "row ";

/** What the table asks its rows, whatever kind of record they hold. */
interface TableRows {
  readonly rows: Signal<readonly unknown[]>;
  readonly text: Signal<unknown>;
  readonly ids: Signal<readonly string[]>;
  readonly places: Signal<ReadonlyMap<string, number>>;
  readonly choices: Signal<readonly string[]>;
  readonly textAt: (place: number) => string;
  readonly found: (query: string) => readonly number[] | null;
  readonly focused: () => string | null;
  readonly nodeOf: (id: string) => Element | null;
  readonly nodes: () => readonly Element[];
}

/**
 * Draws the rows of a long table. Only the rows around the visible ones are in the page, and the
 * row with the focus, wherever it is.
 */
@Directive({ selector: "[jsyRows]" })
export class JsyRows<Row> {
  readonly rows = input.required<readonly Row[]>({ alias: "jsyRowsOf" });
  /** Tells one row from another, also when the order or the values change. */
  readonly id = input.required<(row: Row) => string>({ alias: "jsyRowsId" });
  /** The words of a row, for the search. Without them the table has none. */
  readonly text = input<((row: Row) => string) | null>(null, { alias: "jsyRowsText" });
  /** Rows that cannot be chosen, so that "Select all" leaves them out. */
  readonly closed = input<((row: Row) => boolean) | null>(null, { alias: "jsyRowsClosed" });

  static ngTemplateContextGuard<Row>(
    _directive: JsyRows<Row>,
    context: unknown,
  ): context is JsyRowContext<Row> {
    return true;
  }

  /** @internal */
  readonly ids = computed(() => this.rows().map(this.id()));
  /** @internal */
  readonly places = computed(() => {
    const ids = this.ids();
    const places = new Map(ids.map((id, place) => [id, place]));
    if (places.size !== ids.length) throw new Error("Every row of a long table needs its own ID");
    return places;
  });
  /** @internal */
  readonly choices = computed(() => {
    const closed = this.closed();
    const rows = this.rows();
    return closed ? this.ids().filter((_, place) => !closed(rows[place])) : this.ids();
  });
  private readonly search = computed(() => {
    const text = this.text();
    return text && rowSearch(text);
  });

  /** @internal */
  textAt(place: number) {
    return this.text()?.(this.rows()[place]) ?? "";
  }

  /** @internal The places of the rows with these words, or null when nobody searches. */
  found(query: string): readonly number[] | null {
    const matches = this.search()?.(query);
    if (!matches) return null;
    const found: number[] = [];
    for (const [place, row] of this.rows().entries()) if (matches(row)) found.push(place);
    return found;
  }

  private readonly table: JsyLongTable = inject(JsyLongTable);
  private readonly template = inject<TemplateRef<JsyRowContext<Row>>>(TemplateRef);
  private readonly container = inject(ViewContainerRef);
  private readonly renderer = inject(Renderer2);
  private drawn: {
    readonly key: string;
    readonly view: ViewRef;
    readonly row?: DrawnRow<Row>;
    readonly node?: Element;
    readonly space?: JsyRowSpace;
  }[] = [];
  private first = 0;
  private last = 0;

  constructor() {
    // One effect does both, so no row is drawn for a place that is already another one.
    effect(() => {
      this.table.prepare(this);
      const range = this.table.range();
      const current = this.table.current();
      untracked(() => this.drawRange(range, current));
    });
  }

  private drawRange({ first, last, before, after }: RowRange, current: string | null) {
    const ids = this.ids();
    const kept = this.focused();
    const place = kept === null ? undefined : this.places().get(kept);
    const spaces = new Map<string, number>();
    const wanted: string[] = [];
    // A new one for every range. Browsers hold on to something visible when the page changes, and
    // after a jump this is the space. They would follow it to the end of the table.
    const space = (name: string, height: number) => {
      if (height <= 0) return;
      const key = `${SPACE}${name} ${first} ${last}`;
      spaces.set(key, height);
      wanted.push(key);
    };
    // The kept row takes its height from the space in which it stands, so nothing else moves.
    const around = (name: string, from: number, to: number, height: number) => {
      if (place === undefined || place < from || place >= to) {
        space(name, height);
        return;
      }
      const own = this.nodeOf(ids[place])?.getBoundingClientRect().height ?? 0;
      const free = Math.max(0, height - own);
      const share = to - from > 1 ? (free * (place - from)) / (to - from - 1) : 0;
      space(`${name} 1`, share);
      wanted.push(ROW + ids[place]);
      space(`${name} 2`, free - share);
    };
    around("before", 0, first, before);
    for (let index = first; index < last; index += 1) wanted.push(ROW + ids[index]);
    around("after", last, ids.length, after);
    this.first = first;
    this.last = last;
    const next = new Set(wanted);
    const staying = this.drawn.filter(({ key }) => next.has(key));
    if (staying.length < this.drawn.length)
      this.table.keepPlace(staying.map(({ node }) => node as Element));
    const draw = () => this.draw(wanted, kept === null ? null : ROW + kept);
    if (Math.abs(wanted.length - this.drawn.length) > MANY) this.apart(draw);
    else draw();
    this.describe(spaces, current);
    // The record is gone, and the focus would go with it.
    if (kept !== null && place === undefined) this.table.takeFocus();
  }

  /**
   * Browsers look at the rows of a table again for each one that comes or goes. With thousands of
   * them Firefox and Safari need minutes for that, and seconds when the rows are not in the page
   * meanwhile. Rows in which somebody works stay, because the focus would go with them.
   */
  private apart(draw: () => void) {
    const body: Element | null = this.container.element.nativeElement.parentElement;
    const table = body?.parentElement;
    if (!body || !table || body.contains(this.table.active())) return draw();
    const next = body.nextSibling;
    body.remove();
    draw();
    table.insertBefore(body, next);
  }

  /** Tells a screen reader which row of all rows this is, because most of them are not in the page. */
  private describe(spaces: ReadonlyMap<string, number>, current: string | null) {
    const body: Element | null = this.container.element.nativeElement.parentElement;
    const table = body?.closest("table");
    const lines = table?.querySelectorAll("thead tr").length ?? 0;
    const total = `${this.ids().length + lines}`;
    if (table) this.renderer.setAttribute(table, "aria-rowcount", total);
    for (const { key, space, row, node } of this.drawn) {
      space?.height.set(spaces.get(key) ?? 0);
      if (!row || !node) continue;
      this.renderer.setAttribute(node, "aria-rowindex", `${row.index + 1 + lines}`);
      if (key === ROW + current) this.renderer.setAttribute(node, "aria-current", "true");
      else this.renderer.removeAttribute(node, "aria-current");
    }
  }

  private draw(wanted: readonly string[], kept: string | null) {
    const rows = this.rows();
    const places = this.places();
    const placeOf = (key: string) => places.get(key.slice(ROW.length)) ?? 0;
    arrange(
      this.drawn.map(({ key }) => key),
      wanted,
      kept,
      {
        remove: (at) => {
          this.container.remove(at);
          this.drawn.splice(at, 1);
        },
        move: (from, to) => {
          this.container.move(this.drawn[from].view, to);
          this.drawn.splice(to, 0, ...this.drawn.splice(from, 1));
        },
        insert: (key, at) => {
          if (key.startsWith(SPACE)) {
            const { hostView, instance, location } = this.container.createComponent(JsyRowSpace, {
              index: at,
            });
            const node = location.nativeElement;
            this.drawn.splice(at, 0, { key, view: hostView, space: instance, node });
            return;
          }
          const row = new DrawnRow(rows[placeOf(key)], placeOf(key));
          const view: EmbeddedViewRef<JsyRowContext<Row>> = this.container.createEmbeddedView(
            this.template,
            row,
            at,
          );
          const node = view.rootNodes.find(({ nodeType }) => nodeType === 1);
          this.drawn.splice(at, 0, { key, view, row, node });
        },
      },
    );
    for (const { key, row } of this.drawn) {
      row?.row.set(rows[placeOf(key)]);
      row?.place.set(placeOf(key));
    }
  }

  /** @internal The ID of the row in which somebody works. */
  focused() {
    const active = this.table.active();
    const row = active && this.drawn.find(({ node }) => node?.contains(active));
    return row ? row.key.slice(ROW.length) : null;
  }

  /** @internal */
  nodeOf(id: string) {
    return this.drawn.find(({ key }) => key === ROW + id)?.node ?? null;
  }

  /** @internal The rows of the range. A kept row can stand apart from them. */
  nodes() {
    const nodes: Element[] = [];
    untracked(() => {
      for (const { row, node } of this.drawn)
        if (row && node && row.index >= this.first && row.index < this.last) nodes.push(node);
    });
    return nodes;
  }
}

/** Takes the rows of the page, or all of them for paper. */
interface RowRange {
  readonly first: number;
  readonly last: number;
  readonly before: number;
  readonly after: number;
}

/**
 * A table of your own with thousands of rows. It scrolls, sorts, counts and searches as if all rows
 * were in the page, and only the ones around the reader are.
 */
@Component({
  selector: "jsy-long-table",
  imports: [JsyRowFind],
  providers: [
    { provide: SortedTable, useExisting: forwardRef(() => JsyLongTable) },
    { provide: WholeTable, useExisting: forwardRef(() => JsyLongTable) },
  ],
  host: { class: "jsy-stack" },
  template: `
    <div class="jsy-cluster">
      <strong>{{ words().rows(seen()) }}</strong>
      @if (searchable()) {
        <jsy-row-find [words]="words()" [(query)]="query" [at]="at()" [total]="found()?.length ?? 0"
          [row]="currentText()" (moved)="seek($event)"/>
      }
      <ng-content select="[jsyResultActions]"/>
    </div>
    <section #box class="jsy-table-scroll jsy-table-scroll--sticky" tabindex="0" [attr.aria-label]="label()"
      [hidden]="!count()" (keydown)="press($event)">
      <ng-content select="table"/>
    </section>
    <ng-content select="[jsyNoResults]"/>
  `,
})
export class JsyLongTable {
  /** Names the table for people who jump between regions. */
  readonly label = input.required<string>();
  /** The words of the search. Mark them in your cells with jsyMarked. */
  readonly query = model("");
  readonly sort = input<JsySortState | null>(null);
  readonly labels = input<Partial<JsyLongTableLabels>>({});
  readonly sortChange = output<JsySortState>();

  protected readonly words = injectLabels(
    "longTable",
    {
      rows: ({ first, last, total }) => {
        const [from, to, all] = [first, last, total].map(counted);
        if (!total) return "No rows";
        if (!first) return total === 1 ? "1 row" : `${all} rows`;
        return first === last ? `Row ${from} of ${all}` : `Rows ${from} to ${to} of ${all}`;
      },
      ...ROW_FIND_WORDS,
      search: "Search the table",
    },
    this.labels,
  );

  private readonly rows = contentChild<TableRows>(JsyRows);
  protected readonly count = computed(() => this.rows()?.ids().length ?? 0);
  /** @internal */
  readonly choices = computed(() => this.rows()?.choices() ?? []);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>("box");

  protected readonly searchable = computed(() => !!this.rows()?.text());
  protected readonly found = computed(() => this.rows()?.found(this.query()) ?? null);
  /** @internal The row to which the search has gone. */
  readonly current = linkedSignal<string | null>(() => {
    this.query();
    return null;
  });
  protected readonly at = computed(() => {
    const found = this.found();
    const place = this.rows()
      ?.places()
      .get(this.current() ?? "");
    if (!found || place === undefined) return 0;
    const at = placeIn(found, place);
    return found[at] === place ? at + 1 : 0;
  });
  protected readonly currentText = computed(() => {
    const rows = this.rows();
    const place = rows?.places().get(this.current() ?? "");
    return place === undefined ? "" : (rows?.textAt(place) ?? "");
  });

  private readonly window = new RowWindow({
    count: this.count,
    fresh: this.count,
    rows: () => this.rows()?.nodes() ?? [],
    view: () => this.view(),
    content: () => this.table(),
    origin: () => this.table()?.getBoundingClientRect().top ?? 0,
    scroll: (by) => this.area().scrollBy({ top: by, behavior: "instant" }),
  });
  /** Paper has no place to scroll, so it gets every row. */
  private readonly printing = signal(false);
  /** @internal */
  readonly range = computed<RowRange>(() =>
    this.printing() ? { first: 0, last: this.count(), before: 0, after: 0 } : this.window.range(),
  );
  private readonly visible = signal<{ readonly first: number; readonly last: number } | null>(
    null,
    { equal: (a, b) => a?.first === b?.first && a?.last === b?.last },
  );
  protected readonly seen = computed(() => {
    const total = this.count();
    const visible = this.visible();
    if (!visible || visible.first >= total) return { first: 0, last: 0, total };
    return { first: visible.first + 1, last: Math.min(total, visible.last + 1), total };
  });

  private measured = false;
  /** The width, the head and the view for which the rows were measured. */
  private sizes = "";
  /** The rows and the order that are in the page. */
  private known: { ids: readonly string[]; sort: JsySortState | null } | null = null;
  /** Another order was asked for, and its rows are not here yet. */
  private resorted = false;

  constructor() {
    const stopped = new AbortController();
    inject(DestroyRef).onDestroy(() => stopped.abort());
    const application = inject(ApplicationRef);
    afterNextRender(() => {
      const page = this.document.defaultView;
      const box = this.box().nativeElement;
      const { signal } = stopped;
      const passive = { capture: true, passive: true, signal };
      // The table, a part of the page or the page itself can scroll. In the template each of these
      // events would draw the table again.
      this.document.addEventListener("scroll", (event) => this.scrolled(event), passive);
      page?.addEventListener("resize", () => this.measure(), { signal });
      let place: ReturnType<RowWindow["visible"]> = null;
      page?.addEventListener(
        "beforeprint",
        () => {
          place = this.window.visible();
          this.printing.set(true);
          // The browser takes the page as soon as this event ends.
          application.tick();
        },
        { signal },
      );
      page?.addEventListener(
        "afterprint",
        () => {
          this.printing.set(false);
          if (place) this.window.hold(place.first, place.offset, 0, place.view);
        },
        { signal },
      );
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(box);
      // A row that opens or gets more text pushes others out, and nothing scrolls then.
      const rows = new ResizeObserver(() => {
        if (!this.printing()) this.visible.set(this.window.visible());
      });
      const table = this.table();
      if (table) rows.observe(table);
      // Larger text and tighter rows leave the box as it is, but the head changes with its rows.
      if (table?.tHead) observer.observe(table.tHead);
      signal.addEventListener("abort", () => {
        observer.disconnect();
        rows.disconnect();
      });
    });
    afterRenderEffect(() => {
      this.rows()?.rows();
      this.range();
      if (this.printing()) return;
      untracked(() => {
        if (!this.measured) this.measure();
      });
      this.window.settle();
      untracked(() => this.visible.set(this.window.visible()));
    });
  }

  /** Brings a row into view, for example after a return from its page. */
  show(id: string) {
    untracked(() => {
      const place = this.rows()?.places().get(id);
      if (place !== undefined) this.window.show(place, "reading");
    });
  }

  /** @internal */
  bring(id: string, ready: () => void) {
    const place = this.rows()?.places().get(id);
    if (place === undefined) return;
    this.window.show(place);
    if (this.rows()?.nodeOf(id)) ready();
    else afterNextRender(ready, { injector: this.injector });
  }

  /**
   * Call it before drawn rows give way to others. Safari 17 measures the page in the middle of such
   * a change when the table stands in a container. The table has nothing but the rows that stay at
   * that moment, so it is low, and the browser goes to its end.
   * @internal
   */
  keepPlace(staying: readonly Element[]) {
    const area = this.area();
    const place = area.scrollTop;
    const body = this.table()?.querySelector("tbody");
    if (!this.measured || !place || !body) return;
    const height = (part: Element) => part.getBoundingClientRect().height;
    const low =
      area.scrollHeight - height(body) + staying.reduce((sum, row) => sum + height(row), 0);
    const end = Math.max(0, low - area.clientHeight) + 1;
    const back = () => {
      if (area.scrollTop <= end && end < place) area.scrollTop = place;
    };
    // The table looks for its rows right after this.
    afterNextRender({ earlyRead: back }, { injector: this.injector });
  }

  /** @internal Called before other rows are drawn, while the page still shows the earlier ones. */
  prepare(rows: TableRows) {
    const ids = rows.ids();
    const sort = this.sort();
    const { known } = this;
    this.known = { ids, sort };
    if (!known || !this.measured) return;
    if (known.sort?.field !== sort?.field || known.sort?.direction !== sort?.direction)
      this.resorted = true;
    if (known.ids === ids) return;
    const sorted = this.resorted;
    this.resorted = false;
    untracked(() => {
      const places = rows.places();
      const seen = this.window.visible();
      if (!seen) return;
      if (sorted) {
        // The person goes with the row in which they work. Everybody else begins at the top.
        const id = rows.focused();
        const node = id === null ? null : rows.nodeOf(id);
        const place = places.get(id ?? "");
        const { top, bottom } = this.view();
        const at = node?.getBoundingClientRect().top ?? top - 1;
        if (place !== undefined && at >= top && at < bottom) this.window.hold(place, at - top);
        else this.window.show(0);
        return;
      }
      // Rows came or went. The first one that somebody reads stays where it is.
      for (let index = seen.first; index <= seen.last; index += 1) {
        const place = places.get(known.ids[index]);
        if (place === undefined) continue;
        this.window.hold(place, index === seen.first ? seen.offset : 0);
        return;
      }
    });
  }

  /** @internal */
  active() {
    return this.document.activeElement;
  }

  /** @internal */
  takeFocus() {
    this.box().nativeElement.focus({ preventScroll: true });
  }

  /** To the next row that the search found, seen from the last one or from what can be read now. */
  protected seek(step: 1 | -1) {
    const rows = this.rows();
    const found = this.found();
    if (!rows || !found?.length) return;
    const seen = this.window.visible() ?? { first: 0, last: 0 };
    const from =
      rows.places().get(this.current() ?? "") ?? (step > 0 ? seen.first : seen.last) - step;
    const place = found[nextPlace(placesOf(found), from, step)];
    this.current.set(rows.ids()[place]);
    this.window.show(place, "reading");
  }

  protected press(event: KeyboardEvent) {
    const box = this.box().nativeElement;
    if (event.target !== box || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if ((event.key !== "Home" && event.key !== "End") || this.area() !== box) return;
    event.preventDefault();
    this.window.show(event.key === "Home" ? 0 : this.count() - 1);
  }

  private scrolled({ target }: Event) {
    const box = this.box().nativeElement;
    if (!(target as Node).contains(box) || this.printing()) return;
    // Rows of another height can move the list, and Safari 17 tells that before their new size.
    this.measure();
    if (this.window.waits()) return;
    // Whoever pulls the bar to its end wants the last row, whatever height the space gave the others.
    const { scrollHeight, clientHeight, scrollTop } = box;
    const end = this.area() === box && scrollHeight - clientHeight - scrollTop <= 1;
    if (end && this.range().last < this.count()) this.window.show(this.count() - 1);
    else this.window.follow();
    this.visible.set(this.window.visible());
  }

  private measure() {
    if (this.printing()) return;
    const { clientWidth, clientHeight } = this.box().nativeElement;
    const { top, bottom } = this.view();
    const head = this.table()?.tHead?.getBoundingClientRect().height ?? 0;
    // The box also grows and shrinks with its rows, and that gives none of them another height.
    const sizes = [clientWidth, head, bottom - top].map(Math.round).join(" ");
    if (sizes === this.sizes || !clientHeight || !this.window.resize()) return;
    this.measured = true;
    this.sizes = sizes;
    this.visible.set(this.window.visible());
  }

  private table() {
    return this.box().nativeElement.querySelector("table");
  }

  /** What scrolls: the box of the table, or without enough height in the window the page around it. */
  private area() {
    const box = this.box().nativeElement;
    if (box.scrollHeight > box.clientHeight + 1) return box;
    return scroller(box) ?? box;
  }

  private view(): RowView {
    const area = this.area();
    const box = this.box().nativeElement;
    const head = this.table()?.tHead;
    if (area === box) {
      const top = box.getBoundingClientRect().top + box.clientTop;
      const covers = head && getComputedStyle(head).position === "sticky";
      return {
        top: top + (covers ? head.getBoundingClientRect().height : 0),
        bottom: top + box.clientHeight,
      };
    }
    // The bars of the page cover a part of it, and JSY CSS says how much.
    const bars = Number.parseFloat(getComputedStyle(area).scrollPaddingTop) || 0;
    const top = area === this.document.scrollingElement ? 0 : area.getBoundingClientRect().top;
    return { top: top + bars, bottom: top + area.clientHeight, outside: true };
  }
}
