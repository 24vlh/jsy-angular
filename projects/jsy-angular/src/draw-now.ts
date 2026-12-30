import { ApplicationRef, inject } from "@angular/core";

/**
 * Draws what the application has accepted already. Keys can come faster than the page is drawn,
 * and the next one would still work with the day, the choice or the order from before.
 */
export function injectDrawNow(): () => void {
  const application = inject(ApplicationRef);
  return () => {
    try {
      application.tick();
    } catch (error) {
      // An application can call a method of ours while the page is being drawn. Then this is under way.
      if ((error as { code?: number }).code !== DRAWING) throw error;
    }
  };
}

/** NG0101, a second drawing inside the first one. */
const DRAWING = 101;
