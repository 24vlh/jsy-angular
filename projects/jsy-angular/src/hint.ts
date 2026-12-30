import { DOCUMENT } from "@angular/common";
import {
  afterRenderEffect,
  DestroyRef,
  Directive,
  ElementRef,
  effect,
  inject,
  input,
  Renderer2,
  signal,
} from "@angular/core";
import { uniqueId } from "./ids";
import { keepPlaced } from "./position";

// Only one hint is open on a page.
const open = new WeakMap<Document, () => void>();

/**
 * A short description of a button or link. It appears on hover and focus and on a long press.
 * Escape closes it. The words stay available to screen readers all the time.
 */
@Directive({
  selector: "[jsyHint]",
  host: {
    "[attr.aria-describedby]": "description()",
    "(pointerenter)": "enter($event)",
    "(pointerleave)": "leave()",
    "(pointerdown)": "press($event)",
    "(pointerup)": "endPress()",
    "(pointercancel)": "endPress()",
    "(contextmenu)": "keepPress($event)",
    "(focus)": "focus()",
    "(blur)": "close()",
    "(click)": "close()",
  },
})
export class JsyHint {
  readonly jsyHint = input.required<string | null | undefined>();
  /** Milliseconds before a resting pointer opens the hint. */
  readonly hintDelay = input(500);
  readonly describedBy = input<string | null>(null, { alias: "aria-describedby" });

  private readonly document = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly id = uniqueId("hint");
  private readonly shown = signal(false);
  private readonly placed = signal(false);
  private readonly note: HTMLElement = this.renderer.createElement("span");
  private opening?: ReturnType<typeof setTimeout>;
  private closing?: ReturnType<typeof setTimeout>;
  private pressing?: ReturnType<typeof setTimeout>;
  private pressed = false;
  private readonly shut = () => this.close();
  private readonly escape = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // The hint takes the first Escape. A dialog around it takes the next.
    event.preventDefault();
    event.stopPropagation();
    this.close();
  };

  constructor() {
    const note = this.note;
    this.renderer.setAttribute(note, "id", this.id);
    this.renderer.setAttribute(note, "role", "tooltip");
    this.renderer.setAttribute(note, "popover", "manual");
    this.renderer.addClass(note, "jsy-tooltip");
    this.renderer.listen(note, "pointerenter", () => clearTimeout(this.closing));
    this.renderer.listen(note, "pointerleave", () => this.leave());
    // Only in the browser and after the first drawing. In a page from a server the template has
    // to find exactly its own elements.
    afterRenderEffect(() => {
      const text = this.jsyHint()?.trim();
      note.textContent = text ?? "";
      if (text && !note.parentNode) this.host.after(note);
      this.placed.set(!!text);
      if (!text) this.close();
    });
    effect((cleanup) => {
      if (!this.shown()) return;
      cleanup(keepPlaced(this.host, note, this.shut));
    });
    inject(DestroyRef).onDestroy(() => {
      this.close();
      note.remove();
    });
  }

  protected description() {
    const own = this.placed() ? this.id : null;
    return [this.describedBy(), own].filter(Boolean).join(" ") || null;
  }

  protected enter(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    clearTimeout(this.closing);
    if (this.shown()) return;
    // Once one hint is open, its neighbours answer at once.
    const delay = open.has(this.document) ? 0 : this.hintDelay();
    clearTimeout(this.opening);
    this.opening = setTimeout(() => this.show(), delay);
  }

  protected leave() {
    clearTimeout(this.opening);
    clearTimeout(this.closing);
    // Time to move the pointer onto the hint, for example to read it enlarged.
    this.closing = setTimeout(() => {
      if (!this.host.matches(":focus-visible")) this.close();
    }, 150);
  }

  protected focus() {
    if (this.host.matches(":focus-visible")) this.show();
  }

  protected press(event: PointerEvent) {
    clearTimeout(this.opening);
    if (event.pointerType !== "touch") return;
    this.pressed = false;
    this.pressing = setTimeout(() => this.hold(), 500);
  }

  private hold() {
    this.endPress();
    this.pressed = true;
    this.show();
    this.closing = setTimeout(this.shut, 5000);
  }

  protected endPress() {
    clearTimeout(this.pressing);
    this.pressing = undefined;
  }

  protected keepPress(event: Event) {
    // The browser can notice the long press first. Its menu would cover the hint.
    if (this.pressing !== undefined && this.jsyHint()?.trim()) this.hold();
    if (this.pressed) event.preventDefault();
    this.pressed = false;
  }

  private show() {
    clearTimeout(this.opening);
    clearTimeout(this.closing);
    if (this.shown() || !this.note.isConnected || !this.jsyHint()?.trim()) return;
    open.get(this.document)?.();
    this.note.showPopover();
    this.shown.set(true);
    open.set(this.document, this.shut);
    this.document.addEventListener("keydown", this.escape, { capture: true });
  }

  protected close() {
    clearTimeout(this.opening);
    clearTimeout(this.closing);
    if (!this.shown()) return;
    this.shown.set(false);
    if (open.get(this.document) === this.shut) open.delete(this.document);
    this.document.removeEventListener("keydown", this.escape, { capture: true });
    if (this.note.isConnected) this.note.hidePopover();
  }
}
