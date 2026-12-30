import { DOCUMENT } from "@angular/common";
import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  signal,
  untracked,
} from "@angular/core";
import { FocusPlace } from "./focus-place";
import { PopoverInForm } from "./popover-in-form";
import { SafariFocus } from "./safari-focus";

/**
 * The menu or the search of an application, which folds away in a narrow window. With room it stands
 * in its place and this directive rests. Put it on the element with `popover` and open it with a
 * button that has `popovertarget`.
 */
@Directive({
  selector: "[popover][jsyFolded]",
  exportAs: "jsyFolded",
  host: {
    "(beforetoggle)": "prepare($event)",
    "(toggle)": "settle($event)",
    "(click)": "follow($event)",
  },
})
export class JsyFolded {
  private readonly covers = signal(false);
  /** True while it lies above the page. */
  readonly opened = this.covers.asReadonly();

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer?: ResizeObserver;
  private focus?: FocusPlace;

  constructor() {
    inject(PopoverInForm);
    inject(SafariFocus);
    afterNextRender(() => {
      this.focus = new FocusPlace(this.host);
      this.observer = new ResizeObserver(() => this.fit());
      this.watch();
    });
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
  }

  close() {
    untracked(() => {
      if (!this.open()) return;
      const place = this.document.activeElement as HTMLElement | null;
      this.host.hidePopover();
      // Safari 17 gives the focus to the button outside, also to one that goes because the words of a
      // search stay in view.
      if (this.host.contains(place) && !this.opener()?.checkVisibility())
        place?.focus({ preventScroll: true });
    });
  }

  /**
   * Closes it and gives the focus to its button. With room there is no button to go to. Then it
   * says false, and the focus stays where it is.
   */
  leave(): boolean {
    this.close();
    const opener = this.opener();
    if (!opener?.checkVisibility()) return false;
    opener.focus();
    return true;
  }

  private open() {
    return this.host.matches(":popover-open");
  }

  /** The button outside. One inside with the same target closes it. */
  private opener() {
    return [...this.document.querySelectorAll<HTMLElement>("[popovertarget]")].find(
      (button) =>
        button.getAttribute("popovertarget") === this.host.id && !this.host.contains(button),
    );
  }

  // The button is only there while the window is narrow, so its size says which of both it is.
  private watch() {
    const opener = this.opener();
    if (opener) this.observer?.observe(opener);
  }

  protected prepare(event: Event) {
    if (event.target !== this.host || (event as ToggleEvent).newState !== "open") return;
    this.watch();
    // The browser moves the focus while it opens, so a phone shows its keyboard at once.
    const field = this.host.querySelector<HTMLInputElement>(".jsy-search__input");
    if (field) field.autofocus = true;
  }

  protected settle(event: Event) {
    if (event.target !== this.host) return;
    this.covers.set((event as ToggleEvent).newState === "open");
    // It closed and the focus went elsewhere. A later change of the window leaves it there.
    if (!this.covers() && !this.host.contains(this.document.activeElement)) this.focus?.leave();
  }

  /** The page changes without a new document, so what lies above it goes. */
  protected follow(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if ((event.target as Element).closest("a[href]")) this.close();
  }

  /** The button that closes the menu goes with the room. Its neighbour takes the focus then. */
  private visible(place: HTMLElement) {
    if (place.checkVisibility()) return place;
    const others = this.host.querySelectorAll<HTMLElement>("a[href], button, input, select");
    return [...others].find((one) => one.checkVisibility());
  }

  // The focus never gets lost when the window changes its size.
  private fit() {
    const opener = this.opener();
    if (!opener) return;
    const roomy = !opener.checkVisibility();
    const place = this.focus?.current;
    if (roomy && this.open()) {
      this.host.hidePopover();
      if (place) this.visible(place)?.focus();
    } else if (!roomy && place && !this.open()) {
      this.focus?.leave();
      opener.focus();
    }
  }
}
