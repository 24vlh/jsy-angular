import { DestroyRef, Directive, ElementRef, inject } from "@angular/core";

@Directive({ selector: "[appPlaybackGroup]" })
export class PlaybackGroup {
  constructor() {
    const group = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const controller = new AbortController();
    const capture = { capture: true, signal: controller.signal };
    inject(DestroyRef).onDestroy(() => controller.abort());

    let current: WeakRef<HTMLVideoElement> | undefined;
    const belongs = (element: Element) => element.closest("[appPlaybackGroup]") === group;

    // A paused player can get another play request before the next play event arrives.
    group.addEventListener(
      "pause",
      ({ target }) => {
        if (current?.deref() === target) current = undefined;
      },
      capture,
    );

    // Native play events do not bubble. A poster request or a seek may never start playback.
    group.addEventListener(
      "play",
      ({ target }) => {
        if (
          !(target instanceof HTMLVideoElement) ||
          target.paused ||
          target.error ||
          !belongs(target)
        )
          return;
        const theatre = group.querySelector("dialog.jsy-theatre[open]");
        if (theatre && belongs(theatre) && !theatre.contains(target)) {
          target.pause();
          return;
        }
        const previous = current?.deref();
        if (previous && previous !== target && belongs(previous)) previous.pause();
        current = new WeakRef(target);
      },
      capture,
    );

    // Pause before the modal makes the inline controls unreachable. Closing never resumes them.
    group.addEventListener(
      "beforetoggle",
      (event) => {
        const dialog = event.target;
        if (
          !(dialog instanceof HTMLDialogElement) ||
          !dialog.classList.contains("jsy-theatre") ||
          !belongs(dialog) ||
          event.newState !== "open"
        )
          return;
        const previous = current?.deref();
        if (previous && belongs(previous) && !dialog.contains(previous)) previous.pause();
      },
      capture,
    );
  }
}
