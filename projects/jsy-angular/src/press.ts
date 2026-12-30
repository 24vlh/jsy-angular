import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import {
  DestroyRef,
  Injectable,
  inject,
  linkedSignal,
  PLATFORM_ID,
  type Signal,
  signal,
  untracked,
} from "@angular/core";
import { SafariFocus } from "./safari-focus";

/** After this time a press that nobody saw end no longer holds anything back. */
const LONGEST = 10_000;

/**
 * Knows whether someone holds a button of the mouse, a finger or a pen down. A press only counts
 * when it ends where it began. So whatever would move the page then waits until it is over.
 */
@Injectable({ providedIn: "root" })
export class Press {
  private readonly held = signal(false);
  readonly on = this.held.asReadonly();
  private readonly tasks = new Set<() => void>();
  private end = () => {};

  constructor() {
    inject(SafariFocus);
    const view = inject(DOCUMENT).defaultView;
    if (!view || !isPlatformBrowser(inject(PLATFORM_ID))) return;
    const begin = ({ isPrimary, pointerId }: PointerEvent) => {
      if (isPrimary) this.begin(view, pointerId);
    };
    view.addEventListener("pointerdown", begin, { capture: true });
    inject(DestroyRef).onDestroy(() => {
      view.removeEventListener("pointerdown", begin, { capture: true });
      this.end();
    });
  }

  /** The same value, but a change waits until the press is over. */
  steady<T>(value: () => T): Signal<T> {
    return linkedSignal<{ readonly held: boolean; readonly value: T }, T>({
      source: () => ({ held: this.on(), value: value() }),
      computation: ({ held, value }, last) => (held && last ? last.value : value),
    }).asReadonly();
  }

  /** Does it now, or as soon as the press is over. */
  after(task: () => void) {
    if (untracked(this.on)) this.tasks.add(task);
    else task();
  }

  private begin(view: Window, pointer: number) {
    this.end();
    const listening = new AbortController();
    const early = { capture: true, signal: listening.signal };
    const over = ({ pointerId }: PointerEvent) => {
      if (pointerId === pointer) this.end();
    };
    view.addEventListener("pointerup", over, early);
    view.addEventListener("pointercancel", over, early);
    // The rest is for an end that the page was not told, for example behind a menu of the browser.
    view.addEventListener("pointermove", (event) => event.buttons || over(event), early);
    // Ctrl and Shift belong to the press. Another key means that someone went on with the keyboard.
    view.addEventListener(
      "keydown",
      (event) => event.repeat || event.getModifierState(event.key) || this.end(),
      early,
    );
    // Only of the window itself. A field that loses the focus is the case that has to wait.
    view.addEventListener("blur", () => this.end(), { signal: listening.signal });
    const timer = setTimeout(() => this.end(), LONGEST);
    this.end = () => {
      this.end = () => {};
      clearTimeout(timer);
      listening.abort();
      this.held.set(false);
      const tasks = [...this.tasks];
      this.tasks.clear();
      for (const task of tasks) task();
    };
    this.held.set(true);
  }
}
