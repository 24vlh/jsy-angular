import { moreIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton, type JsyButtonVariant } from "./button";
import { composes } from "./composing";
import { focusShown } from "./focus-shown";
import { JsyIcon, type JsyIconData } from "./icon";
import { uniqueId } from "./ids";
import { injectLabels, type JsyMenuLabels } from "./labels";
import { injectLinkFollower } from "./links";
import { PopoverInForm } from "./popover-in-form";
import { SafariFocus } from "./safari-focus";

export interface JsyCommand {
  readonly id: string;
  readonly label: string;
  readonly disabledReason?: string;
  readonly children?: readonly JsyCommand[];
  /** Decorative drawing before the label. */
  readonly icon?: JsyIconData;
  /** Mark a command that removes something. */
  readonly negative?: boolean;
  /** Draw a line above the command. */
  readonly startsGroup?: boolean;
  /** A real link. It opens in a new tab like any other and still emits commandRequested. */
  readonly href?: string;
  /** An entry that is on or off. "radio" is for one choice out of a group. */
  readonly kind?: "check" | "radio";
  readonly checked?: boolean;
}

/** Project a separate primary button when the command group has a frequent action. */
@Component({
  selector: "jsy-menu-button",
  imports: [JsyButton, JsyIcon, NgTemplateOutlet],
  template: `
    <div [class.jsy-split-button]="split()">
      <ng-content select="button"/>
      <button jsyButton #trigger type="button" [class.jsy-button--icon]="iconOnly()"
        [variant]="variant()" [disabled]="disabled() || !commands().length"
        [attr.popovertarget]="menuId()" aria-haspopup="menu" [attr.aria-expanded]="opened()"
        [attr.aria-controls]="menuId()" [attr.aria-label]="label()" (keydown)="triggerKey($event)">
        <ng-content select="[triggerIcon]">
          @if (iconOnly()) { <svg [jsyIcon]="moreIcon"></svg> } @else { {{ label() }} }
        </ng-content>
      </button>
    </div>
    <div class="jsy-popover jsy-menu" popover="auto" #popup [id]="menuId()"
      (beforetoggle)="toggle($event)" (keydown)="navigate($event)" (focusout)="leave($event)">
      <div role="menu" [attr.aria-label]="level()?.label ?? label()">
        @if (path().length) {
          <button role="menuitem" type="button" tabindex="-1" (click)="back()">{{ words().back }}</button>
        }
        @for (command of rows(); track command.id) {
          @if (command.startsGroup && !$first) { <hr> }
          @if (command.href && !command.disabledReason) {
            <a #option class="jsy-menu__item" role="menuitem" tabindex="-1" [href]="command.href"
              [class.jsy-menu__item--negative]="command.negative" [attr.data-command]="command.id"
              (focus)="active.set(command.id)" (click)="visit($event, command.id)">
              <ng-container [ngTemplateOutlet]="entry" [ngTemplateOutletContext]="{ $implicit: command, index: $index }"/>
            </a>
          } @else {
            <button #option class="jsy-menu__item" type="button" tabindex="-1" [attr.role]="role(command)"
              [class.jsy-menu__item--negative]="command.negative" [attr.data-command]="command.id"
              [attr.aria-checked]="command.kind ? !!command.checked : null"
              [attr.aria-haspopup]="command.children?.length ? 'menu' : null"
              [attr.aria-disabled]="command.disabledReason ? 'true' : null"
              [attr.aria-label]="command.label"
              [attr.aria-describedby]="command.disabledReason ? menuId() + '-reason-' + $index : null"
              (focus)="active.set(command.id)" (click)="choose(command.id)">
              <ng-container [ngTemplateOutlet]="entry" [ngTemplateOutletContext]="{ $implicit: command, index: $index }"/>
            </button>
          }
        }
      </div>
    </div>
    <ng-template #entry let-command let-index="index">
      @if (command.icon; as icon) { <svg [jsyIcon]="icon"></svg> }
      <span>{{ command.label }}
        @if (command.disabledReason) {
          <br><small [id]="menuId() + '-reason-' + index">{{ command.disabledReason }}</small>
        }
      </span>
    </ng-template>
  `,
})
export class JsyMenuButton {
  protected readonly moreIcon: JsyIconData = moreIcon;
  readonly menuId = input(uniqueId("menu"));
  readonly label = input.required<string>();
  readonly labels = input<Partial<JsyMenuLabels>>({});
  readonly commands = input.required<readonly JsyCommand[]>();
  readonly split = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Open the menu with a square "⋯" button. The label stays available to assistive technology. */
  readonly iconOnly = input(false, { transform: booleanAttribute });
  readonly variant = input<JsyButtonVariant>("default");
  readonly commandRequested = output<string>();
  readonly openChanged = output<boolean>();

  protected readonly words = injectLabels("menu", { back: "Back" }, this.labels);
  private readonly follow = injectLinkFollower();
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
  private readonly options = viewChildren<ElementRef<HTMLElement>>("option");
  private last = false;
  private prefix = "";
  private typed = 0;

  constructor() {
    inject(PopoverInForm);
    inject(SafariFocus);
    afterRenderEffect(() => {
      if (!this.opened()) return;
      const rows = this.rows();
      const id = this.active();
      const index =
        id === null ? (this.last ? rows.length - 1 : 0) : rows.findIndex((row) => row.id === id);
      // A replacement row must never inherit an in-flight command.
      const option = this.options()[index]?.nativeElement;
      if (!option) return this.close();
      if (!this.popup().nativeElement.matches(":focus-within")) focusShown(option);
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
    // Closing is said at once. Whoever hears it can move the focus, and it stays there.
    this.trigger().nativeElement.focus();
    this.popup().nativeElement.hidePopover();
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

  protected role(command: JsyCommand) {
    if (command.kind === "check") return "menuitemcheckbox";
    return command.kind === "radio" ? "menuitemradio" : "menuitem";
  }

  // A press with Ctrl or the middle button belongs to the browser and leaves the menu open.
  protected visit(event: MouseEvent, id: string) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    this.follow(event);
    this.close();
    this.commandRequested.emit(id);
  }

  protected navigate(event: KeyboardEvent) {
    if (composes(event) || event.altKey || event.metaKey || event.ctrlKey) return;
    const target = event.target as HTMLElement;
    const rtl = target.matches(":dir(rtl)");
    const key = event.key;
    if (key === "Tab") {
      this.close();
      return;
    }
    const items = Array.from(this.popup().nativeElement.querySelectorAll<HTMLElement>("button, a"));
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
    } else if (key === " " && target.tagName === "A") {
      // A link reacts to Enter only. In a menu both keys choose.
      target.click();
    } else if (key.length === 1 && key.trim()) {
      const letter = key.toLowerCase();
      const now = performance.now();
      this.prefix =
        now - this.typed < 650 && this.prefix !== letter ? this.prefix + letter : letter;
      this.typed = now;
      // A longer word may still fit the current entry.
      const from = this.prefix.length > 1 ? index : index + 1;
      const ordered = [...items.slice(from), ...items.slice(0, from)];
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
