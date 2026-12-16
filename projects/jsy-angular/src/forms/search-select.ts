import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyField, JsyFieldControl } from "./field";

export interface JsySearchOption {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface JsySearchQuery {
  readonly resultId: number;
  readonly query: string;
}

export interface JsySearchResults {
  readonly resultId: number;
  readonly options: readonly JsySearchOption[];
  readonly status: string;
}

export interface JsySearchChoice {
  readonly id: string;
  readonly resultId: number;
}

/** The edit buffer is temporary. Only the host can change the accepted option. */
@Component({
  selector: "jsy-search-select",
  imports: [JsyButton, JsyField, JsyFieldControl],
  template: `
    <div class="jsy-stack">
      <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [error]="error()">
        <div class="jsy-combobox" ngProjectAs="[jsyFieldControl]">
          <input #editor jsyFieldControl class="jsy-text-input" role="combobox"
            autocomplete="off" aria-autocomplete="list" [disabled]="disabled()"
            [value]="request()?.query ?? selected()?.label ?? ''"
            [attr.aria-controls]="controlId() + '-options'" [attr.aria-expanded]="expanded()"
            [attr.aria-activedescendant]="activeDescendant()"
            (focus)="editor.select()" (blur)="close()" (keydown)="navigate($event)"
            (input)="search(editor.value)" />
          <button jsyButton type="button" tabindex="-1" [disabled]="disabled()"
            [attr.aria-label]="browseLabel()" [attr.aria-expanded]="expanded()"
            [attr.aria-controls]="controlId() + '-options'" aria-haspopup="listbox"
            (mousedown)="$event.preventDefault()" (click)="browse()">
            <ng-content select="[browseIcon]">{{ browseLabel() }}</ng-content>
          </button>
          <div class="jsy-combobox__list" role="listbox" #list hidden
            [id]="controlId() + '-options'" [attr.aria-label]="label()" [attr.aria-busy]="busy()"
            (pointerdown)="$event.preventDefault()">
            @for (option of options(); track option.id; let i = $index) {
              <div role="option" #row [id]="controlId() + '-option-' + i"
                [attr.aria-selected]="active()?.id === option.id"
                [attr.aria-disabled]="busy() || !!option.disabled"
                (click)="choose(option.id)">{{ option.label }}</div>
            }
          </div>
        </div>
      </jsy-field>
      <div class="jsy-cluster">
        @if (clearLabel()) {
          <button jsyButton type="button" variant="quiet" [disabled]="disabled() || !selected()"
            (click)="clear()">{{clearLabel()}}</button>
        }
        <ng-content/>
        <span role="status">{{ busy() ? loadingLabel() : snapshot()?.status }}</span>
      </div>
    </div>
  `,
})
export class JsySearchSelect {
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly browseLabel = input.required<string>();
  readonly clearLabel = input<string>();
  readonly loadingLabel = input.required<string>();
  readonly disabled = input(false);
  readonly selected = input.required<JsySearchOption | null>();
  readonly results = input.required<JsySearchResults | null>();
  readonly queryChanged = output<JsySearchQuery>();
  readonly selectionRequested = output<JsySearchChoice>();
  readonly cleared = output<void>();

  private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>("editor");
  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");
  private readonly rows = viewChildren<ElementRef<HTMLElement>>("row");
  private nextId = 0;
  protected readonly request = signal<JsySearchQuery | null>(null);
  protected readonly snapshot = linkedSignal({
    source: () => ({ request: this.request(), results: this.results() }),
    computation: ({ request, results }, previous): JsySearchResults | null => {
      if (!request) return null;
      if (results?.resultId === request.resultId) return results;
      // The old rows remain readable while loading, but cannot be chosen.
      return previous?.value ?? null;
    },
  });
  protected readonly busy = computed(
    () => !!this.request() && this.snapshot()?.resultId !== this.request()?.resultId,
  );
  protected readonly options = computed(() => this.snapshot()?.options ?? []);
  protected readonly expanded = computed(
    () => !!this.request() && this.options().length > 0 && !this.disabled(),
  );
  private readonly enabled = computed(() =>
    this.busy() ? [] : this.options().filter((item) => !item.disabled),
  );
  private readonly highlight = signal<{ id: string } | "first" | "last" | null>(null);
  protected readonly active = computed(() => {
    const key = this.highlight();
    if (key === "first") return this.enabled()[0];
    if (key === "last") return this.enabled().at(-1);
    return this.enabled().find((item) => item.id === key?.id);
  });
  protected readonly activeDescendant = computed(() => {
    const option = this.active();
    return option && this.expanded()
      ? `${this.controlId()}-option-${this.options().indexOf(option)}`
      : null;
  });

  constructor() {
    afterRenderEffect(() => {
      const list = this.list().nativeElement;
      if (this.disabled()) this.close();
      if (this.expanded()) {
        list.hidden = false;
        if (
          typeof list.showPopover === "function" &&
          CSS.supports("anchor-scope: --picker") &&
          CSS.supports("position-area: block-end") &&
          CSS.supports("position-try-fallbacks: flip-block")
        ) {
          if (!list.matches(":popover-open")) {
            list.popover = "manual";
            list.showPopover();
          }
        }
        const item = this.active();
        if (item && typeof this.highlight() === "string") this.highlight.set({ id: item.id });
        if (!item && !this.busy()) this.highlight.set(null);
        if (item)
          this.rows()[this.options().indexOf(item)]?.nativeElement.scrollIntoView({
            block: "nearest",
          });
      } else {
        if (list.popover && list.matches(":popover-open")) list.hidePopover();
        list.hidden = true;
      }
    });
  }

  close() {
    this.request.set(null);
    this.highlight.set(null);
  }

  protected search(query: string, edge: "first" | "last" | null = null) {
    const current = { query, resultId: ++this.nextId };
    this.highlight.set(edge);
    this.request.set(current);
    this.queryChanged.emit(current);
  }

  protected browse() {
    this.editor().nativeElement.focus();
    if (this.request()) this.close();
    else this.search("");
  }

  protected clear() {
    this.close();
    this.editor().nativeElement.focus();
    this.cleared.emit();
  }

  protected choose(id: string) {
    const request = this.request();
    if (!request || !this.expanded() || !this.enabled().some((item) => item.id === id)) return;
    this.close();
    this.selectionRequested.emit({ id, resultId: request.resultId });
    this.editor().nativeElement.focus();
  }

  protected navigate(event: KeyboardEvent) {
    if (event.isComposing || event.altKey || event.shiftKey || event.metaKey || event.ctrlKey)
      return;
    const key = event.key;
    if (key === "Escape" && this.request()) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (key === "Enter" && this.request()) {
      event.preventDefault();
      const item = this.active() ?? (this.enabled().length === 1 ? this.enabled()[0] : null);
      if (item) this.choose(item.id);
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      event.preventDefault();
      const down = key === "ArrowDown";
      if (!this.request()) return this.search("", down ? "first" : "last");
      const items = this.enabled();
      const active = this.active();
      const index = active ? items.indexOf(active) : -1;
      if (index === -1) this.highlight.set(down ? "first" : "last");
      else
        this.highlight.set({
          id: items[(index + (down ? 1 : -1) + items.length) % items.length].id,
        });
    }
  }
}
