import {
  afterRenderEffect,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  output,
  untracked,
} from "@angular/core";

export type JsyCloseReason = "cancel" | "button";

/** The host accepts a request by setting opened to false. */
@Directive({
  selector: "dialog[jsyDialog]",
  exportAs: "jsyDialog",
  host: {
    class: "jsy-dialog",
    "[attr.aria-labelledby]": "titleId()",
    "[attr.aria-describedby]": "descriptionId()",
    "(cancel)": "cancel($event)",
  },
})
export class JsyDialog {
  readonly opened = input.required<boolean>();
  readonly titleId = input.required<string>();
  readonly descriptionId = input<string | null>(null);
  readonly initialFocus = input<HTMLElement | null>(null);
  readonly returnTarget = input<HTMLElement | null>(null);
  readonly closeRequested = output<JsyCloseReason>();
  readonly closed = output<void>();

  private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  private opener: HTMLElement | null = null;

  constructor() {
    // Defer native dialog operations until the projected content is rendered in a browser.
    afterRenderEffect(() => {
      const open = this.opened();
      untracked(() => {
        if (open && !this.dialog.open) {
          const active = this.dialog.ownerDocument.activeElement;
          this.opener = active instanceof HTMLElement ? active : null;
          this.dialog.showModal();
          const target = this.initialFocus();
          if (target && this.dialog.contains(target)) target.focus();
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

  protected cancel(event: Event) {
    event.preventDefault();
    if (this.opened()) this.closeRequested.emit("cancel");
  }

  requestClose() {
    if (this.opened() && this.dialog.open) this.closeRequested.emit("button");
  }

  private dismiss() {
    const opener = this.opener;
    this.opener = null;
    this.dialog.close();
    const document = this.dialog.ownerDocument;
    if (opener?.isConnected && document.activeElement !== opener) opener.focus();
    if (!opener || opener === document.body || document.activeElement !== opener) {
      this.returnTarget()?.focus();
    }
  }
}
