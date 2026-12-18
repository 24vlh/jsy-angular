import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  type WritableSignal,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import {
  captionUrl,
  clock,
  type JsyPlaybackFailure,
  type JsyPlaybackState,
  type JsyPlaybackTime,
  type JsyPlayerLabels,
  type JsyVideoSource,
  validTime,
} from "./player-state";

interface Edition {
  readonly id: string;
  readonly revision: string;
}

interface Load extends Edition {
  readonly token: symbol;
  readonly src: string;
  readonly attempt: number;
}

@Component({
  selector: "jsy-player",
  imports: [JsyIcon, JsyButton],
  template: `
    @let words = labels();
    @let state = playbackState();
    @if (source(); as film) {
      <section class="jsy-video" [attr.aria-labelledby]="titleId()">
        @if (load(); as active) {
          <div class="jsy-media">
            @for (run of [active]; track run.token) {
              <video #video controls playsinline preload="metadata"
                [attr.width]="film.width" [attr.height]="film.height" [attr.poster]="film.poster ?? null"
                [src]="run.src" [attr.aria-labelledby]="titleId()"
                (loadedmetadata)="metadata(run,video)" (loadeddata)="observe(run,video)"
                (play)="started(run)" (playing)="playing(run,video)" (waiting)="waiting(run,video)"
                (canplay)="ready(run,video)" (timeupdate)="observe(run,video)"
                (pause)="pause(run,video)" (ended)="ended(run,video)"
                (seeked)="settled(run,video)" (error)="fail(run)">
                @for (url of [captions()]; track url) {
                  <track kind="captions" [attr.label]="film.captions.label" [attr.srclang]="film.captions.language"
                    [src]="url" default (error)="captionFailure(run,url)"/>
                }
                <a [href]="run.src" download>{{words.download}}</a>
              </video>
            }
          </div>
        } @else {
          <button #poster type="button" class="jsy-poster" [attr.aria-label]="words.enable" (click)="playRequested.emit(film.id); focus()">
            @if (film.poster) { <img [src]="film.poster" alt=""/> }
            <span class="jsy-poster__play">
              <svg [jsyIcon]="playIcon" context="website"></svg>
            </span>
            <span class="jsy-poster__duration" dir="ltr">{{clock(film.duration)}}</span>
          </button>
        }
        <div class="jsy-video__heading">
          <h3 class="jsy-video__title" [id]="titleId()">{{film.title}}</h3>
          <span class="jsy-video__state" role="status">{{state === 'idle' || state === 'failed' ? '' : words[state]}}</span>
          <time class="jsy-video__duration" [attr.datetime]="'PT'+film.duration+'S'" dir="ltr">{{clock(film.duration)}}</time>
        </div>
        @if (state === "failed") {
          <div class="jsy-notice jsy-notice--error" role="alert">
            <div class="jsy-notice__content">
              <strong class="jsy-notice__title">{{words.failed}}</strong>
              <button #recovery type="button" jsyButton (click)="retry()">{{words.retry}}</button>
            </div>
          </div>
        } @else if (state === "blocked") {
          <div><button #recovery type="button" jsyButton (click)="play()">{{words.play}}</button></div>
        }
        @if (noCaptions()) { <p class="jsy-video__description" role="status">{{words.noCaptions}}</p> }
        @if (film.description) { <p class="jsy-video__description">{{film.description}}</p> }
        <details class="jsy-disclosure" open>
          <summary>{{words.transcript}}</summary>
          <ol class="jsy-video__transcript">
            @for (cue of film.cues; track cue.seconds) {
              <li class="jsy-video__cue">
                <button class="jsy-video__time" type="button" dir="ltr"
                  [disabled]="!load() || state === 'failed'"
                  [attr.aria-label]="words.seek(clock(cue.seconds))"
                  [attr.aria-current]="cue.seconds === currentCue() ? 'time' : null"
                  (click)="seek(cue.seconds)">
                  <time [attr.datetime]="'PT'+cue.seconds+'S'">{{clock(cue.seconds)}}</time>
                </button>
                <span>{{cue.text}}</span>
              </li>
            }
          </ol>
        </details>
      </section>
    }
  `,
})
export class JsyPlayer {
  protected readonly playIcon: JsyIconData = core.play;
  readonly source = input.required<JsyVideoSource | null>();
  readonly labels = input.required<JsyPlayerLabels>();
  readonly titleId = input.required<string>();
  readonly startAllowed = input(true);
  readonly requestedTime = input<number | null>(null);
  readonly playRequested = output<string>();
  readonly seekRequested = output<number>();
  readonly timeObserved = output<JsyPlaybackTime>();
  readonly playbackFailed = output<JsyPlaybackFailure>();
  readonly retryRequested = output<string>();

  protected readonly clock = clock;
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>("video");
  private readonly recovery = viewChild<ElementRef<HTMLButtonElement>>("recovery");
  private readonly attempt = signal(0);
  private readonly edition = computed<Edition | null>(
    () => {
      const source = this.source();
      return source && this.startAllowed() ? { id: source.id, revision: source.revision } : null;
    },
    { equal: (a, b) => a?.id === b?.id && a?.revision === b?.revision },
  );
  protected readonly load = computed<Load | null>(
    () => {
      const edition = this.edition();
      const source = this.source();
      return edition && source
        ? { ...edition, src: source.src, attempt: this.attempt(), token: Symbol("video load") }
        : null;
    },
    {
      equal: (a, b) =>
        a?.id === b?.id &&
        a?.revision === b?.revision &&
        a?.src === b?.src &&
        a?.attempt === b?.attempt,
    },
  );
  protected readonly captions = computed(() => {
    const source = this.source();
    return source ? captionUrl(source) : "";
  });
  protected readonly noCaptions = linkedSignal(() => {
    this.load();
    this.captions();
    return false;
  });
  private readonly state: WritableSignal<JsyPlaybackState> = linkedSignal<JsyPlaybackState>(() =>
    this.load() ? "loading" : "idle",
  );
  readonly playbackState = this.state.asReadonly();
  private readonly observed = linkedSignal<number | null>(() => {
    this.edition();
    return null;
  });
  readonly seconds = this.observed.asReadonly();
  protected readonly currentCue = computed(() => {
    const position = this.seconds();
    if (position === null) return null;
    let cue: number | null = null;
    for (const entry of this.source()?.cues ?? []) {
      if (entry.seconds > position) break;
      cue = entry.seconds;
    }
    return cue;
  });

  private pending: number | null = null;
  private readonly injector = inject(Injector);
  private readonly poster = viewChild<ElementRef<HTMLButtonElement>>("poster");

  constructor() {
    // A replacement URL within an edition may resume. A new edition starts independently.
    const intent = computed(() => ({ edition: this.edition(), time: this.requestedTime() }));
    let last: ReturnType<typeof intent> | undefined;
    afterRenderEffect(() => {
      const run = this.load();
      const request = intent();
      const video = this.video()?.nativeElement;
      const changed = request !== last;
      last = request;
      untracked(() => {
        if (!video || !run) {
          this.pending = null;
          return;
        }
        if (changed && !validTime(request.time)) {
          this.pending = null;
          return;
        }
        this.pending = changed ? request.time : (this.seconds() ?? request.time);
        this.applySeek(video);
      });
    });
    afterRenderEffect((cleanup) => {
      const video = this.video()?.nativeElement;
      if (!video) return;
      cleanup(() => {
        video.pause();
        video.removeAttribute("src");
        video.querySelector("track")?.removeAttribute("src");
        video.load();
      });
    });
  }

  focus() {
    afterNextRender(
      () => {
        const target = this.recovery() ?? this.video() ?? this.poster();
        target?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  private live(run: Load) {
    return this.load() === run && this.state() !== "failed";
  }

  private applySeek(video: HTMLVideoElement) {
    if (this.pending === null || video.readyState < 1 || video.error) return;
    const target = Math.min(this.pending, video.duration);
    if (!Number.isFinite(target)) return;
    video.currentTime = target;
    this.pending = null;
  }

  seek(seconds: number) {
    const run = this.load();
    const video = this.video()?.nativeElement;
    if (!run || !video || !this.live(run) || !validTime(seconds)) return;
    this.pending = seconds;
    video.focus();
    this.applySeek(video);
    this.seekRequested.emit(seconds);
  }

  async play() {
    const run = this.load();
    const video = this.video()?.nativeElement;
    if (!run || !video || !this.live(run) || !video.paused) return;
    video.focus();
    try {
      await video.play();
    } catch (error) {
      if (
        !this.live(run) ||
        video.error ||
        !video.paused ||
        (error instanceof DOMException && error.name === "AbortError")
      )
        return;
      if (video.matches(":focus")) this.focus();
      this.state.set("blocked");
      this.report(run, "start");
    }
  }

  protected metadata(run: Load, video: HTMLVideoElement) {
    if (!this.live(run)) return;
    this.applySeek(video);
    if (video.paused && this.state() === "loading") this.state.set("ready");
  }

  protected ready(run: Load, video: HTMLVideoElement) {
    if (this.live(run) && video.paused && this.state() === "loading") this.state.set("ready");
  }

  protected started(run: Load) {
    if (this.live(run)) this.playRequested.emit(run.id);
  }

  protected playing(run: Load, video: HTMLVideoElement) {
    if (!this.live(run) || video.paused) return;
    this.state.set("playing");
    this.observe(run, video);
  }

  protected waiting(run: Load, video: HTMLVideoElement) {
    if (this.live(run) && !video.paused) this.state.set("loading");
  }

  protected pause(run: Load, video: HTMLVideoElement) {
    if (!this.live(run) || video.error || video.ended || !video.paused) return;
    this.state.set("paused");
    this.observe(run, video);
  }

  protected ended(run: Load, video: HTMLVideoElement) {
    if (!this.live(run) || !video.ended) return;
    this.state.set("ended");
    this.observe(run, video);
  }

  protected settled(run: Load, video: HTMLVideoElement) {
    if (!this.live(run)) return;
    if (video.paused && !video.ended && this.state() !== "blocked") this.state.set("paused");
    this.observe(run, video);
  }

  protected observe(run: Load, video: HTMLVideoElement) {
    const seconds = video.currentTime;
    if (
      !this.live(run) ||
      this.pending !== null ||
      video.error ||
      video.seeking ||
      video.readyState < 2 ||
      !validTime(seconds) ||
      seconds === this.observed()
    )
      return;
    this.observed.set(seconds);
    this.timeObserved.emit({ id: run.id, revision: run.revision, seconds });
  }

  private report(run: Load, stage: JsyPlaybackFailure["stage"]) {
    this.playbackFailed.emit({
      id: run.id,
      revision: run.revision,
      stage,
      seconds: this.seconds(),
    });
  }

  protected fail(run: Load) {
    if (!this.live(run)) return;
    const video = this.video()?.nativeElement;
    if (video?.matches(":focus")) this.focus();
    this.state.set("failed");
    this.report(run, this.seconds() === null ? "load" : "playback");
  }

  protected captionFailure(run: Load, url: string) {
    if (!this.live(run) || this.noCaptions() || url !== this.captions()) return;
    this.noCaptions.set(true);
    this.report(run, "captions");
  }

  protected retry() {
    const run = this.load();
    if (!run || this.state() !== "failed") return;
    this.focus();
    this.attempt.update((n) => n + 1);
    this.retryRequested.emit(run.id);
  }
}
