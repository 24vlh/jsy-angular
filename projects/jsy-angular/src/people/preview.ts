import { closeIcon, imageIcon, pauseIcon, playIcon } from "@24vlh/jsy-css/icons/core.js";
import { DOCUMENT } from "@angular/common";
import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  Injectable,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyPreviewLabels } from "../labels";
import { SafariFocus } from "../safari-focus";

/** Only one preview runs on a page. */
@Injectable({ providedIn: "root" })
class Stage {
  readonly current = signal<JsyPreview | null>(null);
}

/**
 * A card that shows a few silent seconds or a second picture while someone rests on it with the
 * pointer or the keyboard. Nothing loads before that.
 */
@Directive({
  selector: "[jsyPreview]",
  host: {
    class: "jsy-preview",
    "[attr.data-jsy-state]": "running() && ready() ? 'shown' : null",
    "(pointerenter)": "enter($event)",
    "(pointerleave)": "leave($event)",
    "(focusin)": "focus($event)",
    "(focusout)": "blur($event)",
    "(keydown.escape)": "escape($event)",
  },
})
export class JsyPreview {
  private readonly stage = inject(Stage);
  private readonly page = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** @internal */
  readonly running = computed(() => this.stage.current() === this);
  /** @internal The first picture stays until the preview is really there. */
  readonly ready = signal(false);
  private resting?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(SafariFocus);
    inject(DestroyRef).onDestroy(() => this.stop());
    afterRenderEffect((cleanup) => {
      if (!this.running()) return;
      const observer = new IntersectionObserver((entries) => {
        // Several reports can come at once. The last one holds.
        if (!entries.at(-1)?.isIntersecting) this.stop();
      });
      observer.observe(this.host);
      const hide = () => {
        if (this.page.hidden) this.stop();
      };
      this.page.addEventListener("visibilitychange", hide);
      cleanup(() => {
        observer.disconnect();
        this.page.removeEventListener("visibilitychange", hide);
      });
    });
  }

  start() {
    untracked(() => {
      clearTimeout(this.resting);
      if (this.running()) return;
      this.ready.set(false);
      this.stage.current.set(this);
    });
  }

  stop() {
    untracked(() => {
      clearTimeout(this.resting);
      if (this.running()) this.stage.current.set(null);
      this.ready.set(false);
    });
  }

  // Crossing a card on the way to another one starts nothing.
  private rest() {
    clearTimeout(this.resting);
    if (this.running() || !this.welcome()) return;
    this.resting = setTimeout(() => this.start(), 250);
  }

  /** Nothing moves or loads by itself for people who asked for less of it. */
  private welcome() {
    const view = this.page.defaultView;
    const { connection } = (view?.navigator ?? {}) as { connection?: { saveData?: boolean } };
    return (
      !connection?.saveData &&
      !this.host.closest('[data-jsy-motion="reduce"]') &&
      !view?.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  protected enter(event: PointerEvent) {
    if (event.pointerType === "mouse") this.rest();
  }

  protected leave(event: PointerEvent) {
    if (event.pointerType === "mouse" && !this.host.contains(this.page.activeElement)) this.stop();
  }

  protected focus(event: FocusEvent) {
    const target = event.target as HTMLElement;
    // The button starts it with a press.
    if (!target.closest(".jsy-preview__button") && target.matches(":focus-visible")) this.rest();
  }

  protected blur(event: FocusEvent) {
    if (!this.host.contains(event.relatedTarget as Node | null) && !this.host.matches(":hover"))
      this.stop();
  }

  protected escape(event: Event) {
    if (!this.running()) return;
    event.preventDefault();
    event.stopPropagation();
    this.stop();
  }
}

/** The picture of a card with its preview: a short silent film or a second picture. */
@Component({
  selector: "[jsyPreviewFrame]",
  imports: [JsyIcon],
  host: { class: "jsy-preview__frame" },
  template: `
    <img alt="" loading="lazy" decoding="async" [src]="picture()">
    @if (film(); as address) {
      <video #film class="jsy-preview__clip" loop playsinline preload="none" tabindex="-1" aria-hidden="true"
        [muted]="true" [attr.src]="wanted() ? address : null" (error)="card.stop()"></video>
    } @else if (second() && wanted()) {
      <img class="jsy-preview__clip" alt="" decoding="async" [src]="second()" (load)="card.ready.set(true)" (error)="card.stop()">
    }
    @if (note(); as text) { <span class="jsy-on-picture" aria-hidden="true"><bdi>{{ text }}</bdi></span> }
    @if (film() || second()) {
      <button type="button" class="jsy-button jsy-button--icon jsy-preview__button" [attr.aria-pressed]="card.running()"
        [attr.aria-label]="film() ? words().film(label()) : words().second(label())" (click)="press()">
        <svg [jsyIcon]="sign()"></svg>
      </button>
    }
  `,
})
export class JsyPreviewFrame {
  /** The first picture. It never goes away. */
  readonly picture = input.required<string>({ alias: "jsyPreviewFrame" });
  /** The title of the card, for the name of the button. */
  readonly label = input.required<string>();
  /** A clip of 5 to 10 seconds, without sound and below one megabyte. */
  readonly film = input<string | null>(null);
  /** Another picture instead of a film. */
  readonly second = input<string | null>(null);
  /** A few words on the picture, such as the running time. Usually they stand in the text of the card. */
  readonly note = input<string | null>(null);
  readonly labels = input<Partial<JsyPreviewLabels>>({});

  protected readonly card = inject(JsyPreview);
  protected readonly words = injectLabels(
    "preview",
    { film: (title) => `Preview of ${title}`, second: (title) => `Second picture of ${title}` },
    this.labels,
  );
  /** Once it was loaded, the next time needs no request. */
  protected readonly wanted = linkedSignal<boolean, boolean>({
    source: () => this.card.running(),
    computation: (running, last) => running || !!last?.value,
  });
  protected readonly sign = computed<JsyIconData>(() => {
    if (this.card.running()) return this.film() ? pauseIcon : closeIcon;
    return this.film() ? playIcon : imageIcon;
  });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private turn = 0;
  private readonly clip = viewChild<string, ElementRef<HTMLVideoElement>>("film", {
    read: ElementRef,
  });

  constructor() {
    afterRenderEffect(() => {
      const running = this.card.running();
      const film = this.clip()?.nativeElement;
      if (!film) {
        // The second picture tells when it has loaded. Later it is there at once.
        if (running) this.card.ready.set(this.loaded());
        return;
      }
      if (running) void this.play(film);
      else film.pause();
    });
  }

  protected press() {
    if (this.card.running()) this.card.stop();
    else this.card.start();
  }

  private loaded() {
    const picture = this.host.querySelector<HTMLImageElement>("img.jsy-preview__clip");
    return !!picture?.complete && picture.naturalWidth > 0;
  }

  private async play(film: HTMLVideoElement) {
    this.turn += 1;
    const { turn } = this;
    const current = () => turn === this.turn && this.card.running();
    try {
      film.currentTime = 0;
      await film.play();
      if (current()) this.card.ready.set(true);
    } catch {
      // Leaving early or a missing file. The first picture never went away.
      if (current()) this.card.stop();
    }
  }
}
