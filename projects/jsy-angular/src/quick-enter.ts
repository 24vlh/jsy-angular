import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import { DestroyRef, Injectable, inject, PLATFORM_ID } from "@angular/core";
import { injectDrawNow } from "./draw-now";

/**
 * Enter in a field presses the first send button of its form, and the browser does nothing when that
 * button cannot be used. Right after the last letter the page may not have said yet that it can. With
 * this service it is drawn before the browser looks. Inject it where a button can send a form.
 */
@Injectable({ providedIn: "root" })
export class QuickEnter {
  readonly drawNow = injectDrawNow();

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    if (!view || !isPlatformBrowser(inject(PLATFORM_ID))) return;
    const press = ({ key, target }: KeyboardEvent) => {
      // Every control knows its form. Drawing once more than needed changes nothing.
      const { form } = target as HTMLInputElement;
      const sender = Array.from(form?.elements ?? []).find(sends);
      if (key === "Enter" && sender?.matches(":disabled")) this.drawNow();
    };
    view.addEventListener("keydown", press, true);
    inject(DestroyRef).onDestroy(() => view.removeEventListener("keydown", press, true));
  }
}

const sends = (control: Element) => (control as HTMLButtonElement).type === "submit";
