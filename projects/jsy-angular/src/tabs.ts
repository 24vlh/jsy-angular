import { NgTemplateOutlet } from "@angular/common";
import {
  afterRenderEffect,
  Component,
  computed,
  contentChild,
  ElementRef,
  type InputSignal,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChildren,
} from "@angular/core";

type TabActivation = "automatic" | "manual";

export interface JsyTab {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
}

/** One keyboard stop per list. The host supplies the accepted tab and the panel template. */
@Component({
  selector: "jsy-tabs",
  imports: [NgTemplateOutlet],
  host: { "(focusout)": "leave($event)" },
  template: `
    <div class="jsy-tabs">
      <div class="jsy-tabs__list" role="tablist" [attr.aria-label]="label()"
        [attr.aria-orientation]="orientation()">
        @for (item of items(); track item.id; let i = $index) {
          <button #tab type="button" class="jsy-tabs__tab" role="tab"
            [id]="idPrefix() + '-tab-' + item.id"
            [attr.aria-controls]="idPrefix() + '-panel-' + item.id"
            [attr.aria-selected]="item.id === selected()"
            [tabIndex]="item.id === stop() ? 0 : -1" [disabled]="!!item.disabled"
            (focus)="remember(item.id, i)" (click)="request(item.id)"
            (keydown)="navigate($event, item.id)">{{ item.label }}</button>
        }
      </div>
      @for (item of items(); track item.id; let i = $index) {
        <div class="jsy-tabs__panel" role="tabpanel" tabindex="0"
          [id]="idPrefix() + '-panel-' + item.id"
          [attr.aria-labelledby]="idPrefix() + '-tab-' + item.id"
          [hidden]="item.id !== selected()" (focusin)="remember(item.id, i)">
          @if (item.id === selected()) {
            <ng-container [ngTemplateOutlet]="panel()" [ngTemplateOutletContext]="{ $implicit: item }"/>
          }
        </div>
      }
    </div>
  `,
})
export class JsyTabs {
  readonly idPrefix = input.required<string>();
  readonly label = input.required<string>();
  readonly items = input.required<readonly JsyTab[]>();
  readonly activeId = input.required<string | null>();
  readonly activation: InputSignal<TabActivation> = input<TabActivation>("automatic");
  readonly orientation = input<"horizontal" | "vertical">("horizontal");
  readonly returnTarget = input<HTMLElement | null>(null);
  readonly selectionRequested = output<string>();

  protected readonly panel = contentChild.required(TemplateRef);
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>("tab");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly enabled = computed(() => this.items().filter((item) => !item.disabled));
  private readonly focused = signal<string | null>(null);
  protected readonly selected = computed(
    () => this.enabled().find((item) => item.id === this.activeId())?.id ?? null,
  );
  protected readonly stop = computed(
    () =>
      this.enabled().find((item) => item.id === this.focused())?.id ??
      this.selected() ??
      this.enabled()[0]?.id,
  );
  private focusIndex = 0;
  private selectedIndex = 0;
  private missing: string | null = null;

  constructor() {
    afterRenderEffect(() => {
      const items = this.items();
      const selected = this.selected();
      const active = this.activeId();
      const buttons = this.buttons();
      // Only recover from structural changes. A declined request is not a new selection.
      untracked(() => {
        if (selected !== null) {
          this.selectedIndex = items.findIndex((item) => item.id === selected);
          this.missing = null;
        } else if (active !== null && active !== this.missing) {
          const candidate = this.neighbour(this.selectedIndex);
          if (candidate) {
            this.missing = active;
            this.selectionRequested.emit(candidate.id);
          }
        }
        const focused = this.focused();
        if (focused === null) return;
        const index = items.findIndex((item) => item.id === focused && !item.disabled);
        if (index >= 0) {
          this.focusIndex = index;
          return;
        }
        this.focused.set(null);
        const doc = this.host.ownerDocument;
        if (doc.activeElement !== doc.body && !this.host.contains(doc.activeElement)) return;
        const next = this.neighbour(this.focusIndex);
        const button = buttons[items.findIndex((item) => item.id === next?.id)];
        (button?.nativeElement ?? this.returnTarget())?.focus();
      });
    });
  }

  private neighbour(index: number) {
    const items = this.items();
    return (
      items.slice(index).find((item) => !item.disabled) ??
      items
        .slice(0, index)
        .reverse()
        .find((item) => !item.disabled)
    );
  }

  protected remember(id: string, index: number) {
    this.focusIndex = index;
    this.focused.set(id);
  }

  protected leave(event: FocusEvent) {
    const target = event.relatedTarget as Node | null;
    if (target) {
      if (!this.host.contains(target)) this.focused.set(null);
    } else {
      // Preserve the disappearing tab until the list can move focus to a neighbour.
      const origin = event.target as HTMLElement;
      queueMicrotask(() => {
        if (
          origin.isConnected &&
          !origin.matches(":disabled") &&
          !this.host.matches(":focus-within")
        ) {
          this.focused.set(null);
        }
      });
    }
  }

  protected request(id: string) {
    if (id !== this.selected()) this.selectionRequested.emit(id);
  }

  protected navigate(event: KeyboardEvent, id: string) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tabs = this.enabled();
    const index = tabs.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    const vertical = this.orientation() === "vertical";
    const rtl = this.host.matches(":dir(rtl)");
    const forward = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
    const backward = vertical ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else if (event.key === forward) next = (index + 1) % tabs.length;
    else if (event.key === backward) next = (index + tabs.length - 1) % tabs.length;
    else return;
    event.preventDefault();
    const target = tabs[next];
    this.buttons()[this.items().indexOf(target)].nativeElement.focus();
    if (this.activation() === "automatic") this.request(target.id);
  }
}
