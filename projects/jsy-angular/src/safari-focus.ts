import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import { DestroyRef, Injectable, inject, PLATFORM_ID } from "@angular/core";

// A slider is missing here, because it follows the pointer only when the browser hears the press.
const PRESSED = `button, input:is(${["checkbox", "radio", "button", "submit", "reset"]
  .map((type) => `[type="${type}"]`)
  .join()})`;
const CONTROL = "button, input, a[href]";

/**
 * Safari gives no focus to a button, a box or a link that somebody presses. It takes the focus from
 * the field before and gives it to nothing, or to a part of the page around the button. A dialog
 * would have no place to return to, and a field would think that somebody has left it for its own
 * button. With this service a pressed control has the focus, as in every other browser. Inject it
 * where people press something or where a part asks what has the focus.
 */
@Injectable({ providedIn: "root" })
export class SafariFocus {
  constructor() {
    const page = inject(DOCUMENT);
    const view = page.defaultView;
    // Only Safari has this event, and every browser on an iPhone or iPad, which is Safari inside.
    if (!view || !isPlatformBrowser(inject(PLATFORM_ID)) || !("GestureEvent" in view)) return;
    const stopped = new AbortController();
    const { signal } = stopped;
    inject(DestroyRef).onDestroy(() => stopped.abort());
    // Last of all, so whoever holds the focus elsewhere during a press has said so.
    view.addEventListener(
      "mousedown",
      (event) => {
        const control = around(event, `${PRESSED}, ${CONTROL}`);
        if (event.defaultPrevented || event.button || !control?.matches(PRESSED)) return;
        // A control with a place in the order of its own gets the focus in Safari too.
        if (control.matches("[tabindex], :disabled")) return;
        event.preventDefault();
        give(control);
      },
      { signal },
    );
    // Before all others. This is for links, for the words beside a box and for sliders.
    view.addEventListener(
      "click",
      (event) => {
        const control = around(event, CONTROL);
        const { activeElement } = page;
        const nowhere = !activeElement || activeElement.contains(control);
        if (event.isTrusted && control && control !== activeElement && nowhere) give(control);
      },
      { capture: true, signal },
    );
  }
}

const around = ({ target }: Event, wanted: string) =>
  target instanceof Element ? target.closest<HTMLElement>(wanted) : null;

/** It was no key, so the control gets no frame. */
const give = (control: HTMLElement) => control.focus({ preventScroll: true, focusVisible: false });
