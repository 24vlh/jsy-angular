import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import { DestroyRef, Injectable, inject, PLATFORM_ID } from "@angular/core";

/**
 * Safari 17 and 18.0 do nothing when a button inside a form should open or close its popover. So
 * this looks after each press whether the browser did it, and does it otherwise. Inject it where a
 * control has such a button.
 */
@Injectable({ providedIn: "root" })
export class PopoverInForm {
  constructor() {
    const view = inject(DOCUMENT).defaultView;
    if (!view || !isPlatformBrowser(inject(PLATFORM_ID))) return;
    const press = (event: Event) => {
      const button = event.target instanceof Element ? event.target.closest("button") : null;
      if (!button?.form || button.type !== "button") return;
      const panel = () => button.popoverTargetElement as HTMLElement | null;
      const open = () => !!panel()?.matches(":popover-open");
      const before = open();
      // The browser acts after the last listener.
      view.setTimeout(() => {
        if (event.defaultPrevented || !panel()?.isConnected || open() !== before) return;
        const wanted = { show: true, hide: false }[button.popoverTargetAction] ?? !before;
        if (wanted !== before) panel()?.togglePopover(wanted);
      });
    };
    // Before all others, because a listener may keep the press to itself.
    view.addEventListener("click", press, true);
    inject(DestroyRef).onDestroy(() => view.removeEventListener("click", press, true));
  }
}
