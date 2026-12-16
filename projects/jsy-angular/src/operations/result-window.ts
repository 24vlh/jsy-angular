import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  output,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";

/** Navigation targets and the range description belong to the accepted rows. */
export interface JsyResultSnapshot {
  readonly summary: string;
  readonly description?: string;
  readonly total: number;
  readonly sort: { readonly field: string; readonly direction: "ascending" | "descending" } | null;
  readonly page: number;
  readonly pages: readonly number[];
  readonly previous: number | null;
  readonly next: number | null;
}

export type JsyResultState<Request> =
  | { readonly kind: "ready" }
  | { readonly kind: "loading" | "failed"; readonly message: string; readonly request: Request };

/** Project a native table. Only a new snapshot replaces the displayed range and sort. */
@Component({
  selector: "jsy-result-window",
  imports: [JsyButton],
  host: { class: "jsy-stack", "(focusout)": "leave($event)" },
  template: `
    <div class="jsy-cluster">
      <div #summary tabindex="-1" role="status" aria-atomic="true">
        <strong>{{ snapshot()?.summary }}</strong>
        @if (message()) { <div><small>{{ message() }}</small></div> }
      </div>
      @if (state().kind !== "ready") {
        <button type="button" jsyButton (focus)="remember('request')" (click)="respond()">
          {{ state().kind === "loading" ? cancelLabel() : retryLabel() }}
        </button>
      }
    </div>
    <section class="jsy-table-scroll" [attr.aria-label]="regionLabel()" tabindex="0"
      [hidden]="!snapshot()?.total" [attr.aria-busy]="state().kind === 'loading'">
      <ng-content select="table"/>
    </section>
    @if (snapshot(); as result) {
      @if (result.total && (result.pages.length > 1 || result.previous !== null || result.next !== null)) {
        <nav class="jsy-pagination" [attr.aria-label]="navigationLabel()" (focusin)="remember('page')">
          <button type="button" jsyButton [attr.aria-disabled]="result.previous === null"
            (click)="navigate(result.previous)">{{ previousLabel() }}</button>
          @for (page of result.pages; track page) {
            <button type="button" #number class="jsy-pagination__page" [attr.aria-label]="pageLabel()(page)"
              [attr.aria-current]="page === result.page ? 'page' : null" (click)="navigate(page)">
              {{ page }}
            </button>
          }
          <button type="button" jsyButton [attr.aria-disabled]="result.next === null"
            (click)="navigate(result.next)">{{ nextLabel() }}</button>
        </nav>
      }
    }
  `,
})
export class JsyResultWindow<Request> {
  readonly snapshot = input.required<JsyResultSnapshot | null>();
  readonly state = input.required<JsyResultState<Request>>();
  readonly regionLabel = input.required<string>();
  readonly navigationLabel = input.required<string>();
  readonly pageLabel = input.required<(page: number) => string>();
  readonly previousLabel = input.required<string>();
  readonly nextLabel = input.required<string>();
  readonly retryLabel = input.required<string>();
  readonly cancelLabel = input.required<string>();
  readonly sortRequested = output<string>();
  readonly pageRequested = output<number>();
  readonly retryRequested = output<Request>();
  readonly cancelRequested = output<Request>();

  protected readonly message = computed(() => {
    const state = this.state();
    return state.kind === "ready" ? this.snapshot()?.description : state.message;
  });
  private readonly summary = viewChild.required<ElementRef<HTMLElement>>("summary");
  private readonly numbers = viewChildren<ElementRef<HTMLButtonElement>>("number");
  private focused?: "page" | "request";

  constructor() {
    let previous: JsyResultSnapshot | null = null;
    afterRenderEffect(() => {
      const current = this.snapshot();
      const changed = current !== previous;
      previous = current;
      const done = this.state().kind === "ready";
      const numbers = this.numbers();
      const summary = this.summary().nativeElement;
      if (this.focused === "page" && changed) {
        const index = current?.pages.indexOf(current.page) ?? -1;
        (numbers[index]?.nativeElement ?? summary).focus();
      } else if (this.focused === "request" && done) {
        summary.focus();
      }
    });
  }

  protected remember(control: "page" | "request") {
    this.focused = control;
  }

  protected leave(event: FocusEvent) {
    if (event.relatedTarget) {
      this.focused = undefined;
      return;
    }
    const from = event.target as HTMLElement;
    queueMicrotask(() => {
      if (from.ownerDocument.activeElement === from.ownerDocument.body) this.focused = undefined;
    });
  }

  protected navigate(page: number | null) {
    if (page !== null && page !== this.snapshot()?.page) this.pageRequested.emit(page);
  }

  protected respond() {
    const state = this.state();
    if (state.kind === "loading") this.cancelRequested.emit(state.request);
    if (state.kind === "failed") this.retryRequested.emit(state.request);
  }
}

/** Place text inside the column header. The button requests a sort by field. */
@Component({
  selector: "th[jsySort]",
  host: { scope: "col", "[attr.aria-sort]": "direction()" },
  template: `
    <button type="button" class="jsy-table__sort" (click)="results.sortRequested.emit(field())">
      <ng-content/>
      <span aria-hidden="true">{{ direction() === "ascending" ? "↑" : direction() === "descending" ? "↓" : "↕" }}</span>
    </button>
  `,
})
export class JsySort {
  readonly field = input.required<string>({ alias: "jsySort" });
  protected readonly results = inject(JsyResultWindow);
  protected readonly direction = computed(() => {
    const sort = this.results.snapshot()?.sort;
    return sort?.field === this.field() ? sort.direction : null;
  });
}
