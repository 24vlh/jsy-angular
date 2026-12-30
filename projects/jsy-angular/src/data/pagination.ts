import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  numberAttribute,
  output,
} from "@angular/core";
import { JsyButton } from "../button";
import { uniqueId } from "../ids";
import { injectLabels, type JsyResultLabels } from "../labels";
import { injectLinkFollower } from "../links";
import { pageCount, pageList } from "./pagination-state";
import { RESULT_WORDS } from "./result-words";

/** Pages as real links when they have an address, otherwise as buttons. */
@Component({
  selector: "jsy-pagination",
  imports: [JsyButton],
  host: { class: "jsy-cluster" },
  template: `
    @if (count() > 1) {
      <nav class="jsy-pagination" [attr.aria-label]="words().navigation">
        @if (href(); as address) {
          @if (page() > 1) {
            <a jsyButton rel="prev" [href]="address(page() - 1)" (click)="open($event, page() - 1)">{{ words().previous }}</a>
          }
        } @else {
          <button type="button" jsyButton [softDisabled]="page() <= 1" (click)="go(page() - 1)">{{ words().previous }}</button>
        }
        @for (number of pages(); track number) {
          @if (number < 0) { <span aria-hidden="true">…</span> }
          @else if (href(); as address) {
            <a class="jsy-pagination__page" [href]="address(number)" [attr.aria-label]="words().page(number)"
              [attr.aria-current]="number === page() ? 'page' : null" (click)="open($event, number)">{{ number }}</a>
          } @else {
            <button type="button" class="jsy-pagination__page" [attr.aria-label]="words().page(number)"
              [attr.aria-current]="number === page() ? 'page' : null" (click)="go(number)">{{ number }}</button>
          }
        }
        @if (href(); as address) {
          @if (page() < count()) {
            <a jsyButton rel="next" [href]="address(page() + 1)" (click)="open($event, page() + 1)">{{ words().next }}</a>
          }
        } @else {
          <button type="button" jsyButton [softDisabled]="page() >= count()" (click)="go(page() + 1)">{{ words().next }}</button>
        }
      </nav>
    }
    @if (pageSizes().length > 1) {
      <label class="jsy-cluster" [for]="id">{{ words().pageSize }}
        <select #size class="jsy-select jsy-select--fit" [id]="id" (change)="resize(size.value)">
          @for (option of pageSizes(); track option) {
            <option [value]="option" [attr.selected]="option === pageSize() ? '' : null" [selected]="option === pageSize()">{{ option }}</option>
          }
        </select>
      </label>
    }
  `,
})
export class JsyPagination {
  readonly total = input.required<number>();
  readonly page = input(1, { transform: numberAttribute });
  readonly pageSize = input(25, { transform: numberAttribute });
  /** Sizes to choose from. Changing the size goes back to the first page. */
  readonly pageSizes = input<readonly number[]>([]);
  /** The address of a page. Search engines and new tabs need it. */
  readonly href = input<((page: number) => string) | null>(null);
  readonly labels = input<Partial<JsyResultLabels>>({});
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected readonly id = uniqueId("page-size");
  protected readonly words = injectLabels("results", RESULT_WORDS, this.labels);
  protected readonly count = computed(() => pageCount(this.total(), this.pageSize()));
  protected readonly pages = computed(() => pageList(this.page(), this.count()));
  private readonly follow = injectLinkFollower();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private pressed: Element | null = null;

  constructor() {
    afterRenderEffect(() => {
      this.page();
      // The last page has no link to a next one. The current page keeps the place of the reader.
      if (this.pressed?.isConnected === false)
        this.host.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
      this.pressed = null;
    });
  }

  protected go(page: number) {
    if (page >= 1 && page <= this.count() && page !== this.page()) this.pageChange.emit(page);
  }

  protected open(event: MouseEvent, page: number) {
    this.follow(event);
    if (!event.defaultPrevented) return;
    this.pressed = event.currentTarget as Element;
    this.go(page);
  }

  protected resize(size: string) {
    this.pageSizeChange.emit(Number(size));
    this.go(1);
  }
}
