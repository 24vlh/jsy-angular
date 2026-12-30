import { afterRenderEffect, ElementRef, effect, inject } from "@angular/core";
import { SafariFocus } from "./safari-focus";

/**
 * A part changes its form while somebody stands in it. What had the focus goes away, and the browser
 * drops the focus. Only Chromium sends an event then, Firefox and Safari say nothing. `find` gives
 * the new place, from the address of the link that had it or from the element itself.
 */
export function keepFocus(
  form: () => unknown,
  find: (host: HTMLElement, href: string | null, before: Element) => HTMLElement | null | undefined,
) {
  inject(SafariFocus);
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  let held: Element | null = null;
  // This runs before the page changes, and the next one after it.
  effect(() => {
    form();
    const { activeElement } = host.ownerDocument;
    held = host.contains(activeElement) ? activeElement : null;
  });
  afterRenderEffect(() => {
    form();
    const before = held;
    held = null;
    if (!before || (before.isConnected && before === host.ownerDocument.activeElement)) return;
    find(host, before.getAttribute("href"), before)?.focus({ preventScroll: true });
  });
}
