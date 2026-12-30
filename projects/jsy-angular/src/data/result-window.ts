import {
  booleanAttribute,
  Component,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  numberAttribute,
  output,
  signal,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyResultLabels } from "../labels";
import { SortedTable } from "./long-rows";
import { JsyPagination } from "./pagination";
import { type JsySortState, nextSort, pageRange } from "./pagination-state";
import { RESULT_WORDS } from "./result-words";

/** Earlier rows stay readable while others load or after a failure. */
export type JsyResultState = "ready" | "loading" | "failed";

/** Project a native table. The control adds the range, the order, the pages and what is happening. */
@Component({
  selector: "jsy-result-window",
  imports: [JsyButton, JsyPagination],
  providers: [{ provide: SortedTable, useExisting: forwardRef(() => JsyResultWindow) }],
  host: { class: "jsy-stack" },
  template: `
    <div class="jsy-cluster">
      <div role="status" aria-atomic="true">
        <strong>{{ summary() ?? words().range(range()) }}</strong>
        @if (notice(); as text) { <div><small>{{ text }}</small></div> }
      </div>
      <ng-content select="[jsyResultActions]"/>
      @if (state() === "failed") {
        <button type="button" jsyButton (click)="retryRequested.emit()">{{ words().retry }}</button>
      } @else if (late() && cancellable()) {
        <button type="button" jsyButton variant="quiet" (click)="cancelRequested.emit()">{{ words().cancel }}</button>
      }
    </div>
    <section class="jsy-table-scroll" [class.jsy-table-scroll--sticky]="stickyHeader()" [attr.aria-label]="label()"
      tabindex="0" [hidden]="!total()" [attr.aria-busy]="state() === 'loading'">
      <ng-content select="table"/>
    </section>
    <ng-content select="[jsyNoResults]"/>
    <jsy-pagination [total]="total()" [page]="page()" [pageSize]="pageSize()" [pageSizes]="pageSizes()"
      [href]="href()" [labels]="labels()" (pageChange)="pageChange.emit($event)"
      (pageSizeChange)="pageSizeChange.emit($event)"/>
  `,
})
export class JsyResultWindow {
  /** Names the table for people who jump between regions. */
  readonly label = input.required<string>();
  /** All matches, also on other pages. */
  readonly total = input.required<number>();
  readonly page = input(1, { transform: numberAttribute });
  readonly pageSize = input(25, { transform: numberAttribute });
  readonly pageSizes = input<readonly number[]>([]);
  readonly href = input<((page: number) => string) | null>(null);
  readonly sort = input<JsySortState | null>(null);
  readonly state = input<JsyResultState>("ready");
  /** Replaces the range, for example "12 stations with a warning". */
  readonly summary = input<string | null>(null);
  /** Replaces the words for a failure. */
  readonly message = input<string | null>(null);
  readonly cancellable = input(false, { transform: booleanAttribute });
  readonly stickyHeader = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyResultLabels>>({});
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();
  readonly sortChange = output<JsySortState>();
  readonly retryRequested = output<void>();
  readonly cancelRequested = output<void>();

  protected readonly words = injectLabels("results", RESULT_WORDS, this.labels);
  protected readonly range = computed(() => pageRange(this.page(), this.pageSize(), this.total()));
  /** A fast answer needs no word about loading. */
  protected readonly late = signal(false);
  protected readonly notice = computed(() => {
    if (this.state() === "failed") return this.message() ?? this.words().failed;
    return this.late() ? this.words().loading : null;
  });

  constructor() {
    effect((cleanup) => {
      this.late.set(false);
      if (this.state() !== "loading") return;
      const timer = setTimeout(() => this.late.set(true), 400);
      cleanup(() => clearTimeout(timer));
    });
  }
}

/** A column header that sorts. In a result window or a long table it needs only the name of the field. */
@Component({
  selector: "th[jsySort]",
  host: { scope: "col", "[attr.aria-sort]": "direction()" },
  template: `
    <button type="button" class="jsy-table__sort" (click)="change()">
      <ng-content/>
      <span aria-hidden="true">{{ direction() === "ascending" ? "↑" : direction() === "descending" ? "↓" : "↕" }}</span>
    </button>
  `,
})
export class JsySort {
  readonly field = input.required<string>({ alias: "jsySort" });
  readonly sort = input<JsySortState | null>();
  readonly sortChange = output<JsySortState>();
  private readonly results = inject(SortedTable, { optional: true });
  private readonly current = computed(() => this.sort() ?? this.results?.sort() ?? null);
  protected readonly direction = computed(() => {
    const sort = this.current();
    return sort?.field === this.field() ? sort.direction : null;
  });

  protected change() {
    const next = nextSort(this.current(), this.field());
    this.sortChange.emit(next);
    this.results?.sortChange.emit(next);
  }
}
