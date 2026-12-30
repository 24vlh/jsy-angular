import { arrowLeftIcon, closeIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  contentChildren,
  Directive,
  ElementRef,
  inject,
  input,
  isDevMode,
  numberAttribute,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { composes } from "../composing";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsySidePanelLabels } from "../labels";

/** Back is shown in a narrow window, where the panel covers the list. */
export type JsyPanelCloseReason = "back" | "button" | "escape";

/** Controls below the panel's scrolling content. Omit the element when there are none. */
@Directive({
  selector: "[jsySidePanelActions]",
  host: { class: "jsy-side-panel__actions" },
})
export class JsySidePanelActions {}

/**
 * One panel of a `jsy-panel-layout`. It stays mounted while closed, so a form keeps what was typed.
 * The host accepts a request to close by setting `opened` to false.
 */
@Component({
  selector: "section[jsySidePanel], form[jsySidePanel]",
  imports: [JsyButton, JsyIcon],
  exportAs: "jsySidePanel",
  host: {
    class: "jsy-side-panel",
    "[attr.aria-labelledby]": "titleId()",
    "[hidden]": "!opened()",
  },
  template: `
    <header class="jsy-side-panel__header">
      <button jsyButton variant="quiet" class="jsy-button--icon jsy-side-panel__back" type="button"
        [attr.aria-label]="words().back" (click)="ask('back')">
        <svg [jsyIcon]="backIcon"></svg>
      </button>
      @if (icon(); as sign) { <svg [jsyIcon]="sign"></svg> }
      <h3 #title class="jsy-side-panel__title" tabindex="-1" [attr.aria-level]="headingLevel()" [id]="titleId()">{{ heading() }}</h3>
      <button jsyButton variant="quiet" class="jsy-button--icon jsy-side-panel__close" type="button"
        [attr.aria-label]="words().close" (click)="ask('button')">
        <svg [jsyIcon]="closeIcon"></svg>
      </button>
    </header>
    <div class="jsy-side-panel__body jsy-stack"><ng-content/></div>
    <ng-content select="[jsySidePanelActions]"/>
  `,
})
export class JsySidePanel {
  protected readonly backIcon: JsyIconData = arrowLeftIcon;
  protected readonly closeIcon: JsyIconData = closeIcon;
  readonly opened = input.required<boolean>();
  readonly titleId = input(uniqueId("panel"));
  readonly heading = input.required<string>();
  /** A sign for the kind of item, before the title. */
  readonly icon = input<JsyIconData | null>(null);
  readonly labels = input<Partial<JsySidePanelLabels>>({});
  /** Fits the outline of the page around it. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** Stable identity of the record in the panel. A change counts as opening it again. */
  readonly subject = input<string | null>(null);
  readonly closeRequested = output<JsyPanelCloseReason>();
  /** Use [(opened)] when nothing has to be checked before closing. */
  readonly openedChange = output<boolean>();

  protected readonly words = injectLabels(
    "sidePanel",
    { back: "Back to the list", close: "Close" },
    this.labels,
  );

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly title = viewChild.required<ElementRef<HTMLElement>>("title");

  ask(reason: JsyPanelCloseReason) {
    this.closeRequested.emit(reason);
    this.openedChange.emit(false);
  }

  /** Move to the panel from a row that is open already. */
  focusHeading() {
    untracked(() => this.title().nativeElement.focus());
  }

  contains(target: Element | null) {
    return this.element.contains(target);
  }
}

/** A list beside the panel for its chosen item or for a form. A narrow window shows one of the two. */
@Component({
  selector: "jsy-panel-layout",
  template: `
    <div class="jsy-panel-layout" [class.jsy-panel-layout--fill]="fill()" (keydown.escape)="escape($event)">
      <div class="jsy-panel-layout__panes" (click)="remember($event)">
        <section class="jsy-panel-layout__list jsy-stack" [attr.aria-label]="listLabel()">
          <ng-content/>
        </section>
        <ng-content select="[jsySidePanel]"/>
      </div>
    </div>
  `,
})
export class JsyPanelLayout {
  readonly listLabel = input.required<string>();
  /** The list and the panel scroll on their own. The page gives the height. */
  readonly fill = input(false, { transform: booleanAttribute });
  /** A mounted element that receives focus when the control that opened the panel is gone. */
  readonly focusFallback = input<HTMLElement | null>(null);

  private readonly panels = contentChildren(JsySidePanel);
  private readonly current = computed(() => {
    const opened = this.panels().filter((panel) => panel.opened());
    if (opened.length > 1 && isDevMode())
      throw new RangeError("A panel layout shows one side panel at a time.");
    return opened[0];
  });
  private readonly document =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.ownerDocument;
  private shown?: { readonly panel?: JsySidePanel; readonly subject?: string | null };
  private clicked: HTMLElement | null = null;
  private opener: HTMLElement | null = null;

  constructor() {
    afterRenderEffect(() => {
      const panel = this.current();
      const subject = panel?.subject();
      untracked(() => this.follow(panel, subject));
    });
  }

  private follow(panel?: JsySidePanel, subject?: string | null) {
    const last = this.shown;
    this.shown = { panel, subject };
    // A page that starts with an open panel keeps the reader's place.
    if (!last || (last.panel === panel && last.subject === subject)) return;
    const { activeElement, body } = this.document;
    const lost = !activeElement || activeElement === body;
    if (panel) {
      const inside = panel.contains(activeElement);
      // Some browsers leave a clicked button without focus, and the host may be in the panel already.
      if (!lost && !inside && !last.panel?.contains(activeElement))
        this.opener = activeElement as HTMLElement;
      // A control inside the panel can replace its subject. The way back stays the same.
      else if (this.clicked) this.opener = this.clicked;
      this.clicked = null;
      if (!inside) panel.focusHeading();
      return;
    }
    const opener = this.opener;
    this.opener = null;
    // Leave a reader alone who moved on while the panel closed.
    if (!lost && !last.panel?.contains(activeElement)) return;
    if (opener?.isConnected) opener.focus();
    if (!opener || this.document.activeElement !== opener) this.focusFallback()?.focus();
  }

  /** The control in the list that was pressed last. A press in the panel ends its turn. */
  protected remember(event: Event) {
    const target = event.target as Element;
    // The button of a menu leads back, not the command in it.
    if (target.closest("[popover]")) return;
    const row = target.closest(".jsy-panel-layout__list");
    this.clicked = row && target.closest<HTMLElement>("a, button");
  }

  protected escape(event: Event) {
    const panel = this.current();
    if (!panel || event.defaultPrevented || composes(event as KeyboardEvent)) return;
    // A filled search field clears itself with Escape.
    if (
      event.target instanceof HTMLInputElement &&
      event.target.type === "search" &&
      event.target.value
    )
      return;
    // An open menu or dialog closes first.
    if (this.document.querySelector(":popover-open:not([popover='manual']), dialog:modal")) return;
    event.preventDefault();
    panel.ask("escape");
  }
}
