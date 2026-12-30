import { DOCUMENT } from "@angular/common";
import { effect, inject } from "@angular/core";

/** While this is true, the browser asks before somebody closes or reloads the page. */
export function askBeforeLeaving(when: () => boolean) {
  const view = inject(DOCUMENT).defaultView;
  effect((cleanup) => {
    if (!view || !when()) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    view.addEventListener("beforeunload", ask);
    cleanup(() => view.removeEventListener("beforeunload", ask));
  });
}
