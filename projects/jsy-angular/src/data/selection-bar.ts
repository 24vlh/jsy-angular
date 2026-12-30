import { DOCUMENT } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  Injector,
  inject,
  input,
  numberAttribute,
  output,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyBulkLabels } from "../labels";
import { JsySelection } from "../selection";
import { BULK_WORDS } from "./bulk-words";

/** A chosen record that a tray shows by its name. */
export interface JsyTrayItem {
  readonly id: string;
  readonly label: string;
}

/**
 * What is chosen and what can be done with it. The bar stays at the edge of the window while its
 * list scrolls. Project the actions. Give it "items" and it shows the names, like a tray.
 */
@Component({
  selector: "section[jsySelectionBar]",
  imports: [JsyButton],
  host: {
    class: "jsy-selection__bar",
    "[attr.aria-label]": "label()",
    "[hidden]": "!count()",
    "(focusin)": "enter($event)",
  },
  template: `
    @if (items()) {
      <ul class="jsy-selection__items">
        @for (item of tray(); track item.id) {
          <li><button #chip type="button" class="jsy-chip" [attr.aria-label]="words().remove(item.label)"
            (click)="remove(item.id, $index)">{{ item.label }}</button></li>
        }
        @if (room(); as places) { <li class="jsy-selection__slot">{{ words().room(places) }}</li> }
      </ul>
    } @else {
      <p class="jsy-selection__count">
        <strong>{{ words().count(count()) }}</strong>
        @if (elsewhere(); as others) { <small>{{ words().elsewhere(others) }}</small> }
        @if (offered(); as all) {
          <button jsyButton type="button" variant="quiet" (click)="every()">{{ words().every(all) }}</button>
        }
        <button #clear jsyButton type="button" variant="quiet" (click)="empty()">{{ words().clear }}</button>
      </p>
    }
    <div class="jsy-selection__actions">
      @if (items()) {
        <button #clear jsyButton type="button" variant="quiet" (click)="empty()">{{ words().clear }}</button>
      }
      <ng-content/>
    </div>
  `,
})
export class JsySelectionBar {
  /** Names the bar, such as "Selected reports". */
  readonly label = input.required<string>();
  readonly selection = input.required<JsySelection>();
  /** The IDs that the list shows now. With them the bar says how many are elsewhere. */
  readonly shown = input<readonly string[] | null>(null);
  /** All matches, also on other pages. With them the bar offers to choose every match. */
  readonly matches = input<number | null>(null);
  /** The records by name. The bar shows those that are chosen and takes them out again. */
  readonly items = input<readonly JsyTrayItem[] | null>(null);
  /** The places in a tray. */
  readonly limit = input(0, { transform: numberAttribute });
  /** Where focus goes when the bar leaves and the place before it is gone. */
  readonly returnTarget = input<HTMLElement | null>(null);
  readonly labels = input<Partial<JsyBulkLabels>>({});
  readonly selectionChange = output<JsySelection>();

  protected readonly words = injectLabels("bulk", BULK_WORDS, this.labels);
  protected readonly count = computed(() =>
    this.selection().count(this.matches() ?? this.shown()?.length ?? 0),
  );
  private readonly here = computed(
    () => this.shown()?.filter((id) => this.selection().has(id)).length ?? this.count(),
  );
  protected readonly elsewhere = computed(() => Math.max(0, this.count() - this.here()));
  protected readonly offered = computed(() => {
    const matches = this.matches();
    const whole = this.selection().shown(this.shown() ?? []) === "all";
    return matches !== null && whole && this.count() < matches ? matches : null;
  });
  protected readonly tray = computed(() => {
    const { ids, everyMatch } = this.selection();
    const items = this.items() ?? [];
    if (everyMatch) return items.filter(({ id }) => !ids.has(id));
    // In the order of collecting, not in that of the list.
    const known = new Map(items.map((item) => [item.id, item]));
    return [...ids].flatMap((id) => known.get(id) ?? []);
  });
  protected readonly room = computed(() => Math.max(0, this.limit() - this.tray().length));

  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly clear = viewChild.required<unknown, ElementRef<HTMLElement>>("clear", {
    read: ElementRef,
  });
  private readonly chips = viewChildren<ElementRef<HTMLElement>>("chip");
  private origin: HTMLElement | null = null;
  /** Outside the bar, because a hidden part says nothing. */
  private status?: HTMLElement;

  constructor() {
    const destroyed = inject(DestroyRef);
    let first = true;
    effect((cleanup) => {
      const count = this.count();
      const words = this.words();
      if (first) {
        first = false;
        return;
      }
      // Several ticks in a row are one piece of news.
      const timer = setTimeout(() => {
        if (this.status) this.status.textContent = count ? words.count(count) : words.none;
      }, 600);
      cleanup(() => clearTimeout(timer));
    });
    afterRenderEffect(() => {
      const count = this.count();
      untracked(() => (count ? this.uncover(this.document.activeElement) : this.restore()));
    });
    afterNextRender(() => {
      const status = this.document.createElement("output");
      status.className = "jsy-sr-only";
      status.tabIndex = -1;
      this.host.after(status);
      this.status = status;
      const area = this.area();
      const listen = ({ target }: Event) =>
        requestAnimationFrame(() => this.uncover(target as Element));
      area?.addEventListener("focusin", listen);
      destroyed.onDestroy(() => {
        area?.removeEventListener("focusin", listen);
        status.remove();
      });
    });
  }

  protected enter(event: FocusEvent) {
    const from = event.relatedTarget as HTMLElement | null;
    if (!from || this.host.contains(from)) return;
    // A question that an action asked is no place to return to.
    const dialog = from.closest("dialog");
    if (!dialog || dialog.contains(this.host)) this.origin = from;
  }

  protected empty() {
    this.selectionChange.emit(JsySelection.none);
  }

  protected every() {
    this.selectionChange.emit(JsySelection.everything);
    // The pressed button is gone when everything is chosen.
    this.after(() => {
      if (!this.host.contains(this.document.activeElement)) this.clear().nativeElement.focus();
    });
  }

  protected remove(id: string, place: number) {
    this.selectionChange.emit(this.selection().set([id], false));
    this.after(() => {
      const chips = this.chips();
      // The next chip takes the place of the removed one.
      if (this.count()) chips[Math.min(place, chips.length - 1)]?.nativeElement.focus();
      else this.restore(true);
    });
  }

  private after(run: () => void) {
    afterNextRender(run, { injector: this.injector });
  }

  // The focus never stays on a bar that leaves.
  private restore(lost = false) {
    if (!lost && !this.host.contains(this.document.activeElement)) return;
    const targets = [
      this.origin,
      this.returnTarget(),
      this.area()?.querySelector<HTMLElement>("th.jsy-selection__cell input:enabled"),
      this.status,
    ];
    this.origin = null;
    for (const target of targets) {
      target?.focus();
      if (target && this.document.activeElement === target) return;
    }
  }

  private area() {
    return this.host.closest(".jsy-selection") ?? this.host.parentElement;
  }

  // The bar lies above the rows. Move the list when it covers what has the focus.
  private uncover(target: Element | null) {
    const area = this.area();
    if (!target || !this.count() || this.host.contains(target) || !area?.contains(target)) return;
    const bar = this.host.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const hidden = box.bottom - bar.top + 8;
    if (hidden > 0 && box.top < bar.bottom) scrollerOf(this.host).scrollBy(0, hidden);
  }
}

function scrollerOf(element: Element): Element | Window {
  const view = element.ownerDocument.defaultView as Window;
  for (let node = element.parentElement; node?.parentElement; node = node.parentElement) {
    const { overflowY } = view.getComputedStyle(node);
    if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return view;
}
