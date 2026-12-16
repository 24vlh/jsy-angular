import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton, type JsyButtonVariant } from "./button";

export interface JsyCommand {
  readonly id: string;
  readonly label: string;
  readonly disabledReason?: string;
  readonly children?: readonly JsyCommand[];
}

/** Project a separate primary button when the command group has a frequent action. */
@Component({
  selector: "jsy-command-menu",
  imports: [JsyButton],
  template: `
    <div [class.jsy-split-button]="split()">
      <ng-content select="button"/>
      <button jsyButton #trigger type="button" [variant]="variant()" [disabled]="!commands().length"
        [attr.popovertarget]="menuId()" aria-haspopup="menu" [attr.aria-expanded]="opened()"
        [attr.aria-controls]="menuId()" [attr.aria-label]="label()" (keydown)="triggerKey($event)">
        <ng-content select="[triggerIcon]">{{ label() }}</ng-content>
      </button>
    </div>
    <div class="jsy-popover jsy-menu" popover="auto" #popup [id]="menuId()"
      (beforetoggle)="toggle($event)" (keydown)="navigate($event)" (focusout)="leave($event)">
      <div role="menu" [attr.aria-label]="level()?.label ?? label()">
        @if (path().length) {
          <button role="menuitem" type="button" tabindex="-1" (click)="back()">{{ backLabel() }}</button>
        }
        @for (command of rows(); track command.id) {
          <button #option role="menuitem" type="button" tabindex="-1"
            [attr.aria-haspopup]="command.children?.length ? 'menu' : null"
            [attr.aria-disabled]="command.disabledReason ? 'true' : null"
            [attr.aria-label]="command.label"
            [attr.aria-describedby]="command.disabledReason ? menuId() + '-reason-' + $index : null"
            (focus)="active.set(command.id)" (click)="choose(command.id)">
            <span>{{ command.label }}
              @if (command.disabledReason) {
                <br><small [id]="menuId() + '-reason-' + $index">{{ command.disabledReason }}</small>
              }
            </span>
          </button>
        }
      </div>
    </div>
  `,
})
export class JsyCommandMenu {
  readonly menuId = input.required<string>();
  readonly label = input.required<string>();
  readonly backLabel = input.required<string>();
  readonly commands = input.required<readonly JsyCommand[]>();
  readonly split = input(false);
  readonly variant = input<JsyButtonVariant>("default");
  readonly commandRequested = output<string>();
  readonly openChanged = output<boolean>();

  protected readonly opened = signal(false);
  protected readonly path = signal<readonly string[]>([]);
  protected readonly active = signal<string | null>(null);
  protected readonly level = computed(() => {
    let list = this.commands();
    let parent: JsyCommand | undefined;
    for (const id of this.path()) {
      parent = list.find((item) => item.id === id);
      if (!parent?.children?.length || parent.disabledReason) return null;
      list = parent.children;
    }
    return parent;
  });
  protected readonly rows = computed(() =>
    this.path().length ? (this.level()?.children ?? []) : this.commands(),
  );
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>("trigger");
  private readonly popup = viewChild.required<ElementRef<HTMLElement>>("popup");
  private readonly options = viewChildren<ElementRef<HTMLButtonElement>>("option");
  private last = false;
  private prefix = "";
  private typed = 0;

  constructor() {
    afterRenderEffect(() => {
      if (!this.opened()) return;
      const rows = this.rows();
      const id = this.active();
      const index =
        id === null ? (this.last ? rows.length - 1 : 0) : rows.findIndex((row) => row.id === id);
      // A replacement row must never inherit an in-flight command.
      const option = this.options()[index]?.nativeElement;
      if (!option) return this.close();
      if (!this.popup().nativeElement.matches(":focus-within")) option.focus();
    });
  }

  protected toggle(event: Event) {
    const open = (event as ToggleEvent).newState === "open";
    this.opened.set(open);
    this.path.set([]);
    this.active.set(null);
    this.prefix = "";
    if (!open) this.last = false;
    this.openChanged.emit(open);
  }

  protected triggerKey(event: KeyboardEvent) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    this.last = event.key === "ArrowUp";
    if (!this.opened()) this.trigger().nativeElement.click();
  }

  protected leave(event: FocusEvent) {
    const target = event.relatedTarget as Node | null;
    const popup = this.popup().nativeElement;
    if (
      target &&
      !popup.contains(target) &&
      target !== this.trigger().nativeElement &&
      this.opened()
    )
      popup.hidePopover();
  }

  private close() {
    this.popup().nativeElement.hidePopover();
    this.trigger().nativeElement.focus();
  }

  protected back() {
    const parent = this.path().at(-1);
    if (parent === undefined) return this.close();
    this.path.update((path) => path.slice(0, -1));
    this.active.set(parent);
    this.prefix = "";
  }

  protected choose(id: string) {
    const item = this.rows().find((row) => row.id === id);
    if (!this.opened() || !item || item.disabledReason) return;
    if (item.children?.length) {
      this.last = false;
      this.prefix = "";
      this.active.set(null);
      this.path.update((path) => [...path, id]);
    } else {
      this.close();
      this.commandRequested.emit(id);
    }
  }

  protected navigate(event: KeyboardEvent) {
    if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return;
    const target = event.target as HTMLButtonElement;
    const rtl = target.matches(":dir(rtl)");
    const key = event.key;
    if (key === "Tab") {
      this.close();
      return;
    }
    const items = Array.from(this.popup().nativeElement.querySelectorAll("button"));
    const index = items.indexOf(target);
    if (key === "Escape" || (this.path().length && key === (rtl ? "ArrowRight" : "ArrowLeft"))) {
      event.stopPropagation();
      this.back();
    } else if (target.hasAttribute("aria-haspopup") && key === (rtl ? "ArrowLeft" : "ArrowRight")) {
      const row = this.rows()[this.options().findIndex((item) => item.nativeElement === target)];
      if (row) this.choose(row.id);
    } else if (["Home", "End", "ArrowDown", "ArrowUp"].includes(key)) {
      this.prefix = "";
      if (key === "Home") items[0].focus();
      if (key === "End") items.at(-1)?.focus();
      if (key === "ArrowDown") items[(index + 1) % items.length].focus();
      if (key === "ArrowUp") items.at(index - 1)?.focus();
    } else if (key.length === 1 && key.trim()) {
      const letter = key.toLowerCase();
      const now = performance.now();
      this.prefix =
        now - this.typed < 650 && this.prefix !== letter ? this.prefix + letter : letter;
      this.typed = now;
      const ordered = [...items.slice(index + 1), ...items.slice(0, index + 1)];
      ordered
        .find((item) =>
          (item.getAttribute("aria-label") ?? item.textContent)
            .trim()
            .toLowerCase()
            .startsWith(this.prefix),
        )
        ?.focus();
    } else return;
    event.preventDefault();
  }
}
