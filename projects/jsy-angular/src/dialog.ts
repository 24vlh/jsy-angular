import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  contentChild,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  inject,
  input,
  output,
  untracked,
} from "@angular/core";
import { uniqueId } from "./ids";
import { Modals } from "./modals";
import { SafariFocus } from "./safari-focus";
import { scroller } from "./scroller";

export type JsyCloseReason = "cancel" | "button" | "outside";

const CONTROLS = "a[href], button, input, select, textarea, summary, [contenteditable], [tabindex]";

/** Whether a person sees enough of a control to use it. The first lines of a high field are enough. */
function inView(control: HTMLElement, part: Element) {
  const { top, height } = control.getBoundingClientRect();
  return top + Math.min(height, 64) <= part.getBoundingClientRect().bottom;
}

/** What people can use first in the part that scrolls, if they see it without scrolling. */
function firstInView(part: HTMLElement) {
  const first = Array.from(part.querySelectorAll<HTMLElement>(CONTROLS)).find(
    (control) =>
      control.tabIndex >= 0 &&
      !control.matches(":disabled") &&
      control.checkVisibility({ visibilityProperty: true }),
  );
  return first && inView(first, part) ? first : null;
}

/** Shows a text from its first line. The focus goes to it, so the arrow keys read on. */
function beginAt(part: HTMLElement) {
  part.scrollTop = 0;
  part.focus({ preventScroll: true });
  if (part.ownerDocument.activeElement === part) return () => {};
  // In Safari a part that scrolls has no place for the focus by itself.
  part.tabIndex = 0;
  part.focus({ preventScroll: true });
  return () => part.removeAttribute("tabindex");
}

/**
 * Chromium moves the cursor of a text field to its start when a dialog gives the focus back while
 * another text field has it, as after Enter in a form.
 */
function keepCursor(field: Element | null) {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return () => {};
  const { selectionStart: start, selectionEnd: end, selectionDirection: direction } = field;
  // A field for a number or an address of mail does not tell where its cursor is.
  return () => start !== null && field.setSelectionRange(start, end, direction ?? undefined);
}

/** The title of the dialog around it. */
@Directive({
  selector: "[jsyDialogTitle]",
  host: { class: "jsy-dialog__title", "[id]": "id" },
})
export class JsyDialogTitle {
  readonly id = uniqueId("dialog-title");
}

/** The host accepts a request by setting opened to false. */
@Directive({
  selector: "dialog[jsyDialog]",
  exportAs: "jsyDialog",
  host: {
    class: "jsy-dialog",
    "[attr.aria-labelledby]": "titleId() ?? title()?.id",
    "[attr.aria-describedby]": "descriptionId()",
    "(cancel)": "cancel($event)",
    "(close)": "reconcile()",
    "(pointerdown)": "press($event)",
    "(click)": "release($event)",
  },
})
export class JsyDialog {
  readonly opened = input.required<boolean>();
  /** The ID of the title. Not needed with jsyDialogTitle. */
  readonly titleId = input<string>();
  readonly descriptionId = input<string | null>(null);
  /** Where the dialog begins. Without it, the first control that people see. */
  readonly initialFocus = input<HTMLElement | null>(null);
  readonly returnTarget = input<HTMLElement | null>(null);
  /** Also ask to close when someone presses beside the dialog. Leave it off while entries can be lost. */
  readonly closeOutside = input(false, { transform: booleanAttribute });
  readonly closeRequested = output<JsyCloseReason>();
  /** Use [(opened)] when nothing has to be checked before closing. */
  readonly openedChange = output<boolean>();
  readonly closed = output<void>();

  private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  protected readonly title = contentChild(JsyDialogTitle, { descendants: true });
  private readonly injector = inject(Injector);
  private readonly modals = inject(Modals);
  private opener: HTMLElement | null = null;
  /** Puts the cursor of the field that opened the dialog back to its place. */
  private cursor: () => void = () => {};
  /** Takes the place for the focus away from a text that no longer needs it. */
  private plain: () => void = () => {};
  private pressedOutside = false;

  constructor() {
    inject(SafariFocus);
    // Defer native dialog operations until the projected content is rendered in a browser.
    afterRenderEffect(() => {
      const open = this.opened();
      untracked(() => {
        if (open && !this.dialog.open) {
          const active = this.dialog.ownerDocument.activeElement;
          this.opener = active instanceof HTMLElement ? active : null;
          this.cursor = keepCursor(active);
          this.show();
        } else if (!open && this.dialog.open) {
          this.dismiss();
          this.closed.emit();
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.opener || this.dialog.open) this.dismiss();
    });
  }

  private show() {
    // Where a text stood the last time, a field can stand now. Safari would begin beside it.
    this.plain();
    this.plain = () => {};
    this.dialog.showModal();
    this.modals.look();
    const target = this.initialFocus();
    if (target && this.dialog.contains(target)) return target.focus();
    // A browser can begin on the part that scrolls, and then nobody can type at once. It is the
    // right place only when the first control lies further down, behind a text to read.
    const start = this.dialog.ownerDocument.activeElement;
    if (!(start instanceof HTMLElement) || start === this.dialog) return;
    if (!this.dialog.contains(start)) return;
    if (!start.matches(CONTROLS)) return firstInView(start)?.focus();
    // Firefox and Safari go to that control all the same and jump over the text.
    const part = start.autofocus ? null : this.scrolled(start);
    if (part) this.plain = beginAt(part);
  }

  /** The part of the dialog that the browser moves to show this control. Safari does so a moment later. */
  private scrolled(control: HTMLElement) {
    for (let part = scroller(control); part && this.dialog.contains(part); part = scroller(part))
      if (part.scrollTop > 0 || !inView(control, part)) return part as HTMLElement;
    return null;
  }

  protected cancel(event: Event) {
    // A file picker inside the dialog sends the same event when someone leaves it.
    if (event.target !== this.dialog || !event.cancelable) return;
    event.preventDefault();
    if (this.opened()) this.ask("cancel");
  }

  // A browser closes a dialog on the second Escape in a row, whatever the host decided.
  protected reconcile() {
    if (!this.opened() || this.dialog.open) return;
    this.ask("cancel");
    afterNextRender(
      () => {
        if (!this.opened()) {
          this.restoreFocus();
          this.closed.emit();
        } else if (!this.dialog.open) this.show();
      },
      { injector: this.injector },
    );
  }

  private outside(event: MouseEvent) {
    const box = this.dialog.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    return (
      event.target === this.dialog &&
      (x < box.left || x > box.right || y < box.top || y > box.bottom)
    );
  }

  protected press(event: PointerEvent) {
    this.pressedOutside = this.outside(event);
  }

  // Selecting text can end outside. Only a press that also began there counts.
  protected release(event: MouseEvent) {
    const both = this.pressedOutside && this.outside(event);
    this.pressedOutside = false;
    if (both && this.closeOutside() && this.opened()) this.ask("outside");
  }

  private ask(reason: JsyCloseReason) {
    this.closeRequested.emit(reason);
    this.openedChange.emit(false);
  }

  requestClose() {
    untracked(() => {
      if (this.opened() && this.dialog.open) this.ask("button");
    });
  }

  private dismiss() {
    this.cursor = keepCursor(this.opener);
    this.dialog.close();
    this.modals.look();
    this.restoreFocus();
  }

  private restoreFocus() {
    const opener = this.opener;
    this.opener = null;
    const document = this.dialog.ownerDocument;
    if (opener?.isConnected && document.activeElement !== opener) opener.focus();
    if (opener && document.activeElement === opener) this.cursor();
    if (!opener || opener === document.body || document.activeElement !== opener) {
      this.returnTarget()?.focus();
    }
  }
}
