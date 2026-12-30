import { NgTemplateOutlet } from "@angular/common";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  contentChild,
  contentChildren,
  Directive,
  ElementRef,
  type InputSignal,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChildren,
} from "@angular/core";
import { injectDrawNow } from "./draw-now";
import { JsyIcon, type JsyIconData } from "./icon";
import { uniqueId } from "./ids";
import { SafariFocus } from "./safari-focus";

type TabActivation = "automatic" | "manual";

/** One tab of a list that comes from data. */
export interface JsyTabItem {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  /** Decorative drawing before the label. */
  readonly icon?: JsyIconData;
  /** A number or another short addition after the label. */
  readonly count?: number | string;
}

/** One tab together with its panel. */
@Directive({ selector: "ng-template[jsyTab]" })
export class JsyTab {
  readonly id = input.required<string>({ alias: "jsyTab" });
  readonly label = input.required<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Decorative drawing before the label. */
  readonly icon = input<JsyIconData>();
  /** A number or another short addition after the label. */
  readonly count = input<number | string>();
  /** @internal */
  readonly panel = inject<TemplateRef<unknown>>(TemplateRef);
}

/** One keyboard stop per list. Write one jsyTab template per tab, or one template for all "items". */
@Component({
  selector: "jsy-tabs",
  imports: [NgTemplateOutlet, JsyIcon],
  host: { "(focusout)": "leave($event)" },
  template: `
    <div class="jsy-tabs">
      <div class="jsy-tabs__list" role="tablist" [attr.aria-label]="label()"
        [attr.aria-orientation]="orientation()">
        @for (item of tabs(); track item.id; let i = $index) {
          <button #tab type="button" class="jsy-tabs__tab" role="tab"
            [id]="idPrefix() + '-tab-' + item.id"
            [attr.aria-controls]="idPrefix() + '-panel-' + item.id"
            [attr.aria-selected]="item.id === selected()"
            [tabIndex]="item.id === stop() ? 0 : -1" [disabled]="!!item.disabled"
            (focus)="remember(item.id, i)" (click)="request(item.id)"
            (keydown)="navigate($event, item.id)">
            @if (item.icon; as icon) { <svg [jsyIcon]="icon"></svg> }
            {{ item.label }}
            @if (item.count !== undefined) { <small>{{ item.count }}</small> }
          </button>
        }
      </div>
      @for (item of tabs(); track item.id; let i = $index) {
        <div class="jsy-tabs__panel" role="tabpanel" tabindex="0"
          [id]="idPrefix() + '-panel-' + item.id"
          [attr.aria-labelledby]="idPrefix() + '-tab-' + item.id"
          [hidden]="item.id !== selected()" (focusin)="remember(item.id, i)">
          @if (item.id === selected() || kept(item.id)) {
            <ng-container [ngTemplateOutlet]="item.panel ?? panel()" [ngTemplateOutletContext]="{ $implicit: item }"/>
          }
        </div>
      }
    </div>
  `,
})
export class JsyTabs {
  readonly idPrefix = input(uniqueId("tabs"));
  readonly label = input.required<string>();
  /** Tabs that come from data. All of them share one template, which gets the item. */
  readonly items = input<readonly JsyTabItem[]>([]);
  /** The accepted tab. The first available one when the host names none. */
  readonly activeId = input<string | null>();
  readonly activation: InputSignal<TabActivation> = input<TabActivation>("automatic");
  readonly orientation = input<"horizontal" | "vertical">("horizontal");
  /** Which panels stay in the page. "visited" keeps entries, "all" also serves search engines. */
  readonly keep = input<"active" | "visited" | "all">("active");
  readonly returnTarget = input<HTMLElement | null>(null);
  /** Asks for another tab. Use [(activeId)] when every tab may open. */
  readonly activeIdChange = output<string>();

  protected readonly panel = contentChild(TemplateRef);
  private readonly written = contentChildren(JsyTab);
  protected readonly tabs = computed<readonly (JsyTabItem & { panel?: TemplateRef<unknown> })[]>(
    () => {
      const written = this.written();
      if (!written.length) return this.items();
      return written.map((tab) => ({
        id: tab.id(),
        label: tab.label(),
        disabled: tab.disabled(),
        icon: tab.icon(),
        count: tab.count(),
        panel: tab.panel,
      }));
    },
  );
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>("tab");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly enabled = computed(() => this.tabs().filter((item) => !item.disabled));
  private readonly focused = signal<string | null>(null);
  // Without a host the control keeps the open tab itself.
  private readonly own = signal<string | null>(null);
  protected readonly selected = computed(() => {
    const active = this.activeId();
    const enabled = this.enabled();
    if (active !== undefined) return enabled.find((item) => item.id === active)?.id ?? null;
    return enabled.find((item) => item.id === this.own())?.id ?? enabled[0]?.id ?? null;
  });
  protected readonly stop = computed(
    () =>
      this.enabled().find((item) => item.id === this.focused())?.id ??
      this.selected() ??
      this.enabled()[0]?.id,
  );
  private readonly visited = linkedSignal<string | null, ReadonlySet<string>>({
    source: this.selected,
    computation: (id, previous) => new Set([...(previous?.value ?? []), ...(id ? [id] : [])]),
  });
  private readonly drawNow = injectDrawNow();
  private focusIndex = 0;
  private selectedIndex = 0;
  private missing: string | null = null;

  constructor() {
    inject(SafariFocus);
    afterRenderEffect(() => {
      const items = this.tabs();
      const selected = this.selected();
      const active = this.activeId();
      const buttons = this.buttons();
      // Only recover from structural changes. A declined request is not a new selection.
      untracked(() => {
        if (selected !== null) {
          this.selectedIndex = items.findIndex((item) => item.id === selected);
          this.missing = null;
        } else if (active && active !== this.missing) {
          const candidate = this.neighbour(this.selectedIndex);
          if (candidate) {
            this.missing = active;
            this.activeIdChange.emit(candidate.id);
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

  protected kept(id: string) {
    const keep = this.keep();
    return keep === "all" || (keep === "visited" && this.visited().has(id));
  }

  private neighbour(index: number) {
    const items = this.tabs();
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
    if (id === this.selected()) return;
    this.own.set(id);
    this.activeIdChange.emit(id);
  }

  protected navigate(event: KeyboardEvent, id: string) {
    // The way back leads to this tab, also when the page is not drawn yet.
    if (event.key === "Tab") return this.drawNow();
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
    this.buttons()[this.tabs().indexOf(target)].nativeElement.focus();
    if (this.activation() === "automatic") this.request(target.id);
  }
}
