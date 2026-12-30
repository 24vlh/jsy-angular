/**
 * Remembers where the focus stands inside an element. The browser takes the focus away as soon as
 * its place is hidden, and then it is too late to ask for it.
 */
export class FocusPlace {
  private place: HTMLElement | null = null;

  constructor(inside: HTMLElement) {
    inside.addEventListener("focusin", (event) => {
      this.place = event.target as HTMLElement;
    });
    // Someone who goes elsewhere leaves a visible place.
    inside.addEventListener("focusout", (event) => {
      if ((event.target as HTMLElement).checkVisibility()) this.place = null;
    });
  }

  /** The element with the focus, or the one that had it until it was hidden. */
  get current() {
    return this.place?.isConnected ? this.place : null;
  }

  /** The focus has a new place outside. */
  leave() {
    this.place = null;
  }
}
