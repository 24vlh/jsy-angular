import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import {
  computed,
  DestroyRef,
  effect,
  Injectable,
  Injector,
  inject,
  PLATFORM_ID,
  signal,
  untracked,
} from "@angular/core";
import { sameList } from "./same";

/**
 * Knows the open modal dialogs in the order in which they opened. Their place in the page says
 * nothing about that, and only the last one can be seen and used.
 */
@Injectable({ providedIn: "root" })
export class Modals {
  private readonly page = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly open = signal<readonly HTMLElement[]>([], { equal: sameList });
  readonly top = computed(() => this.open().at(-1) ?? null);

  constructor() {
    // JsyDialog tells it at once. This is for a dialog that an application opens itself. Browsers
    // from before 2025 send no event for that, but the attribute changes in all of them.
    const view = this.page.defaultView;
    if (!view || !isPlatformBrowser(inject(PLATFORM_ID))) return;
    const watch = new view.MutationObserver((changes) => {
      if (changes.some(({ target }) => (target as Element).localName === "dialog")) this.look();
    });
    watch.observe(this.page, { attributeFilter: ["open"], subtree: true });
    inject(DestroyRef).onDestroy(() => watch.disconnect());
  }

  /**
   * A modal dialog makes the page behind it silent. So this element stands at the end of the page
   * and moves into the last dialog while one is open. Returns a function that does it at once.
   */
  carry(element: HTMLElement, moved: () => void = () => {}) {
    const settle = () => {
      const home = this.top() ?? this.page.body;
      if (element.parentNode === home) return;
      home.append(element);
      untracked(moved);
    };
    // The first word may come from the effect of a control.
    untracked(() => {
      effect(settle, { injector: this.injector });
      this.look();
      settle();
    });
    return settle;
  }

  /** Look again after a dialog has opened, closed or left the page. */
  look() {
    const now = Array.from(this.page.querySelectorAll<HTMLElement>("dialog:modal"));
    this.open.update((known) => [
      ...known.filter((dialog) => now.includes(dialog)),
      ...now.filter((dialog) => !known.includes(dialog)),
    ]);
  }
}
