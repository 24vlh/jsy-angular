import { Directive, ElementRef, effect, inject } from "@angular/core";
import { Modals } from "../modals";

interface Film {
  pause(): void;
}

const MARK = "data-jsy-playback-group";

/** One film at a time. A second one that starts inside this element pauses the first. */
@Directive({ selector: "[jsyPlaybackGroup]", host: { [MARK]: "" } })
export class JsyPlaybackGroup {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private current?: { readonly film: Film; readonly place: Element };

  constructor() {
    // Native play and pause events do not bubble.
    const early = { capture: true };
    this.host.addEventListener?.("play", ({ target }) => this.started(target), early);
    this.host.addEventListener?.("pause", ({ target }) => this.stopped(target), early);
    // The controls behind an open theatre cannot be reached, so the film there stops.
    const modals = inject(Modals);
    effect(() => {
      const theatre = modals.top();
      if (!theatre?.matches("dialog.jsy-theatre") || !this.owns(theatre)) return;
      if (this.current && !theatre.contains(this.current.place)) this.current.film.pause();
    });
  }

  /** @internal An outside player has no events of the browser. */
  take(film: Film, place: Element) {
    const theatre = this.host.querySelector("dialog.jsy-theatre[open]");
    if (theatre && this.owns(theatre) && !theatre.contains(place)) {
      film.pause();
      return;
    }
    const previous = this.current?.film;
    this.current = { film, place };
    if (previous !== film) previous?.pause();
  }

  /** @internal */
  stopped(film: unknown) {
    if (this.current?.film === film) this.current = undefined;
  }

  private owns(element: Element) {
    return element.closest(`[${MARK}]`) === this.host;
  }

  private started(target: EventTarget | null) {
    if (target instanceof HTMLMediaElement && !target.paused && !target.error && this.owns(target))
      this.take(target, target);
  }
}
