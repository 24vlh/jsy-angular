import { ApplicationRef, inject } from "@angular/core";

/**
 * Draws what the application has accepted already. Keys can come faster than the page is drawn,
 * and the next one would still work with the day, the choice or the order from before.
 */
export function injectDrawNow(): () => void {
  const application = inject(ApplicationRef);
  return () => application.tick();
}
