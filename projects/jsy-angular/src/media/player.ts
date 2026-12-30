import { playIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  Injector,
  inject,
  input,
  LOCALE_ID,
  linkedSignal,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyPlayerLabels } from "../labels";
import {
  clock,
  type JsyPlayback,
  type JsyPlaybackState,
  type JsyPlaybackTime,
  reportStates,
  spokenLength,
  validTime,
} from "./playback";
import {
  cueAt,
  type JsyPlaybackFailure,
  type JsyVideoFile,
  type JsyVideoSource,
  videoCues,
  videoFiles,
  videoTracks,
} from "./player-state";

interface Edition {
  readonly id: string;
  readonly revision: string;
}

interface Load extends Edition {
  readonly token: symbol;
  readonly files: readonly JsyVideoFile[];
  readonly attempt: number;
}

const sameEdition = (a: Edition | null, b: Edition | null) =>
  a?.id === b?.id && a?.revision === b?.revision;
const sameLoad = (a: Load | null, b: Load | null) =>
  sameEdition(a, b) &&
  a?.attempt === b?.attempt &&
  JSON.stringify(a?.files) === JSON.stringify(b?.files);

/** A film from your own address, with its captions and a transcript that leads to each passage. */
@Component({
  selector: "jsy-player",
  imports: [JsyIcon, JsyButton, NgTemplateOutlet],
  template: `
    @let text = words();
    @let state = playbackState();
    @if (source(); as film) {
      <ng-template #heading let-look="look">
          @switch (headingLevel()) {
            @case (1) { <h1 [class]="look" [id]="titleId()"><bdi>{{film.title}}</bdi></h1> }
            @case (2) { <h2 [class]="look" [id]="titleId()"><bdi>{{film.title}}</bdi></h2> }
            @case (4) { <h4 [class]="look" [id]="titleId()"><bdi>{{film.title}}</bdi></h4> }
            @case (5) { <h5 [class]="look" [id]="titleId()"><bdi>{{film.title}}</bdi></h5> }
            @default { <h3 [class]="look" [id]="titleId()"><bdi>{{film.title}}</bdi></h3> }
          }
      </ng-template>
      <ng-template #time let-look="look">
        @if (film.live) {
          <span [class]="look">{{text.live}}</span>
        } @else if (length(); as seconds) {
          <time [class]="look" [attr.datetime]="'PT'+seconds+'S'">{{clock(seconds)}}</time>
        }
      </ng-template>
      <section class="jsy-video" [attr.aria-labelledby]="titleId()">
        @if (load(); as active) {
          <div class="jsy-media">
            @for (run of [active]; track run.token) {
              <!-- A film that failed cannot be operated, and the browser would go on showing that it loads. -->
              <video #video [attr.controls]="state === 'failed' ? null : ''" playsinline preload="metadata" [attr.crossorigin]="film.crossOrigin"
                [attr.width]="film.width" [attr.height]="film.height" [attr.poster]="film.poster"
                [attr.aria-labelledby]="titleId()"
                (loadedmetadata)="metadata(run,video)" (loadeddata)="observe(run,video)"
                (playing)="playing(run,video)" (waiting)="waiting(run,video)" (canplay)="ready(run,video)"
                (pause)="paused(run,video)" (ended)="ended(run,video)"
                (seeked)="settled(run,video)" (error)="fail(run)">
                @for (file of run.files; track $index) {
                  <source [src]="file.src" [attr.type]="file.type" (error)="$last && fail(run)">
                }
                @for (track of tracks(); track track.src) {
                  <track [attr.kind]="track.kind ?? 'captions'" [attr.label]="track.label" [attr.srclang]="track.language"
                    [attr.default]="$first ? '' : null" [src]="track.src" (error)="captionFailure(run,track.src)">
                }
                <a [href]="run.files[0].src" download>{{text.download}}</a>
              </video>
            }
          </div>
        } @else if (titled()) {
          <div class="jsy-scene jsy-scene--fold">
            <div class="jsy-scene__media"><img alt="" [src]="film.poster" [attr.width]="film.width" [attr.height]="film.height"></div>
            <div class="jsy-scene__content">
              <ng-container [ngTemplateOutlet]="heading" [ngTemplateOutletContext]="{ look: 'jsy-scene__title' }"/>
              @if (measured()) { <p><ng-container [ngTemplateOutlet]="time" [ngTemplateOutletContext]="{ look: null }"/></p> }
              <button #poster type="button" jsyButton variant="primary" colour="neutral"
                [attr.aria-label]="text.enable(film.title,spoken())" (click)="play()">
                <svg [jsyIcon]="playIcon"></svg>{{text.play}}
              </button>
            </div>
          </div>
        } @else {
          <button #poster type="button" class="jsy-poster" [attr.aria-label]="text.enable(film.title,spoken())" (click)="play()">
            @if (film.poster) { <img [src]="film.poster" alt=""> }
            <span class="jsy-poster__play"><svg [jsyIcon]="playIcon"></svg></span>
            @if (measured()) { <ng-container [ngTemplateOutlet]="time" [ngTemplateOutletContext]="{ look: 'jsy-on-picture' }"/> }
          </button>
        }
        <div class="jsy-video__heading">
          @if (!titled()) {
            <ng-container [ngTemplateOutlet]="heading" [ngTemplateOutletContext]="{ look: 'jsy-video__title' }"/>
          }
          <span class="jsy-video__state" [attr.aria-hidden]="state === 'blocked' || null">{{state === 'idle' || state === 'failed' ? '' : text[state]}}</span>
          @if (!measured()) {
            <ng-container [ngTemplateOutlet]="time" [ngTemplateOutletContext]="{ look: 'jsy-video__duration' }"/>
          }
        </div>
        <span class="jsy-sr-only" role="status">{{state === 'blocked' ? text.blocked : ''}}</span>
        @if (state === "failed") {
          <div class="jsy-notice jsy-notice--error" role="alert">
            <div class="jsy-notice__content">
              <strong class="jsy-notice__title">{{text.failed}}</strong>
              <button #recovery type="button" jsyButton (click)="retry()">{{text.retry}}</button>
            </div>
          </div>
        } @else if (state === "blocked") {
          <div><button #recovery type="button" jsyButton (click)="start()">{{text.play}}</button></div>
        }
        @if (noCaptions()) { <p class="jsy-video__description">{{text.noCaptions}}</p> }
        @if (film.description) { <p class="jsy-video__description"><bdi>{{film.description}}</bdi></p> }
        @if (cues().length) {
          <details class="jsy-disclosure" open>
            <summary>{{text.transcript}}</summary>
            <ol class="jsy-video__transcript">
              @for (cue of cues(); track cue.seconds) {
                <li class="jsy-video__cue" [attr.aria-current]="cue === cueNow() ? 'true' : null">
                  <button class="jsy-video__time" type="button" dir="ltr"
                    [attr.aria-label]="text.seek(clock(cue.seconds))" (click)="jump(cue.seconds)">
                    <time [attr.datetime]="'PT'+cue.seconds+'S'">{{clock(cue.seconds)}}</time>
                  </button>
                  <span><bdi>{{cue.text}}</bdi></span>
                </li>
              }
            </ol>
          </details>
        }
      </section>
    }
  `,
})
export class JsyPlayer implements JsyPlayback {
  protected readonly playIcon: JsyIconData = playIcon;
  readonly source = input.required<JsyVideoSource | null>();
  /** The level of the title, from 1 to 5. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  /**
   * Puts the title on the picture, with a button to play below it. The film then waits for that press. When it
   * takes the place of the picture, the title stands below and covers no control and no caption. Needs a poster.
   */
  readonly titleOnPicture = input(false, { transform: booleanAttribute });
  /** Puts the length on the picture, or the word for a broadcast that runs now. The film waits for a press. */
  readonly lengthOnPicture = input(false, { transform: booleanAttribute });
  /** Without it only the picture is there. A press asks for permission and starts the film after it. */
  readonly startAllowed = input(true, { transform: booleanAttribute });
  /** The place to start from, in seconds. */
  readonly requestedTime = input<number | null>(null);
  readonly titleId = input(uniqueId("film"));
  readonly labels = input<Partial<JsyPlayerLabels>>({});
  protected readonly words = injectLabels(
    "player",
    {
      loading: "Loading",
      ready: "Ready to play",
      playing: "Playing",
      paused: "Paused",
      ended: "Finished",
      blocked: "The browser waits for a press on Play.",
      failed: "This film could not be played.",
      live: "Live",
      enable: (title, length) => `Play ${title}${length && `, ${length}`}`,
      play: "Play",
      retry: "Try again",
      download: "Open the film file",
      transcript: "Transcript",
      seek: (time) => `Go to ${time}`,
      noCaptions: "This film has no captions.",
    },
    this.labels,
  );
  /** Someone wants to play a film that is not allowed to start yet. Carries its ID. */
  readonly playRequested = output<string>();
  /** Someone chose a passage in the transcript. */
  readonly seekRequested = output<number>();
  readonly timeObserved = output<JsyPlaybackTime>();
  readonly playbackStateChanged = output<JsyPlaybackState>();
  readonly playbackFailed = output<JsyPlaybackFailure>();
  readonly retryRequested = output<string>();

  protected readonly clock = clock;
  private readonly locale = inject(LOCALE_ID);
  private readonly injector = inject(Injector);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>("video");
  private readonly recovery = viewChild<ElementRef<HTMLButtonElement>>("recovery");
  private readonly poster = viewChild<ElementRef<HTMLButtonElement>>("poster");
  private readonly attempt = signal(0);
  readonly filmId = computed(() => this.source()?.id ?? null);
  private readonly edition = computed<Edition | null>(
    () => {
      const source = this.source();
      return source && { id: source.id, revision: source.revision ?? "" };
    },
    { equal: sameEdition },
  );
  /** Somebody asked for this film. Closing it again takes that back. */
  private readonly opened = linkedSignal<{ edition: Edition | null; allowed: boolean }, boolean>({
    source: () => ({ edition: this.edition(), allowed: this.startAllowed() }),
    computation: ({ edition, allowed }, last) =>
      !!last?.value && last.source.edition === edition && (allowed || !last.source.allowed),
  });
  /** Words can lie on a picture and never on a film, so with them the picture comes first. */
  private readonly waits = computed(
    () =>
      !this.opened() &&
      (this.lengthOnPicture() || (this.titleOnPicture() && !!this.source()?.poster)),
  );
  protected readonly load = computed<Load | null>(
    () => {
      const edition = this.edition();
      const source = this.source();
      if (!edition || !source || !this.startAllowed() || this.waits()) return null;
      return {
        ...edition,
        files: videoFiles(source),
        attempt: this.attempt(),
        token: Symbol("video load"),
      };
    },
    { equal: sameLoad },
  );
  protected readonly cues = computed(() => {
    const source = this.source();
    return source ? videoCues(source) : [];
  });
  protected readonly tracks = computed(() => {
    const source = this.source();
    return source ? videoTracks(source, this.locale) : [];
  });
  private readonly broken = linkedSignal<readonly string[]>(() => {
    this.load();
    return [];
  });
  protected readonly noCaptions = computed(
    () =>
      !this.source()?.captioned &&
      !this.source()?.wordless &&
      this.tracks().every(
        (track) => track.kind === "descriptions" || this.broken().includes(track.src),
      ),
  );
  protected readonly length = linkedSignal<number | null>(() => {
    this.edition();
    const { live, duration } = this.source() ?? {};
    return !live && validTime(duration) && duration > 0 ? duration : null;
  });
  protected readonly titled = computed(
    () => this.titleOnPicture() && !this.load() && !!this.source()?.poster,
  );
  /** The length lies on the picture now. */
  protected readonly measured = computed(
    () => this.lengthOnPicture() && !this.load() && (!!this.source()?.live || !!this.length()),
  );
  protected readonly spoken = computed(() => spokenLength(this.length() ?? 0, this.locale));

  private readonly state = linkedSignal<JsyPlaybackState>(() => (this.load() ? "loading" : "idle"));
  readonly playbackState = this.state.asReadonly();
  private readonly observed = linkedSignal<number | null>(() => {
    this.edition();
    return null;
  });
  readonly seconds = this.observed.asReadonly();
  protected readonly cueNow = computed(() => cueAt(this.cues(), this.seconds()));

  /** Where the film has to go as soon as the file allows it. */
  private readonly target = linkedSignal<
    { edition: Edition | null; time: number | null; load: Load | null },
    number | null
  >({
    source: () => ({ edition: this.edition(), time: this.requestedTime(), load: this.load() }),
    computation: ({ edition, time, load }, previous) => {
      if (previous?.source.edition !== edition || previous.source.time !== time)
        return validTime(time) ? time : null;
      if (previous.source.load === load) return previous.value;
      // Another address or a new attempt goes on where the film stopped.
      return previous.value ?? untracked(this.observed);
    },
  });
  /** A press that came before the film was there. */
  private readonly wanted = linkedSignal(() => {
    this.edition();
    return false;
  });

  private mounted?: HTMLVideoElement;

  constructor() {
    afterRenderEffect((cleanup) => {
      const video = this.video()?.nativeElement;
      if (!video) return;
      cleanup(() => {
        video.pause();
        video.replaceChildren();
        video.load();
      });
      untracked(() => {
        const run = this.load();
        if (!run) return;
        this.mounted = video;
        // A listener in the template would check a long transcript several times a second.
        video.addEventListener("timeupdate", () => this.observe(run, video));
        // A page from a server starts the film before the application listens. Files that
        // failed by then are tried again, so that their errors are heard.
        if (video.error) this.fail(run);
        else if (video.networkState === video.NETWORK_NO_SOURCE) video.load();
        else if (video.readyState) this.metadata(run, video);
        this.playing(run, video);
      });
    });
    afterRenderEffect(() => {
      const video = this.video()?.nativeElement;
      if (video && this.target() !== null) untracked(() => this.move(video));
    });
    afterRenderEffect(() => {
      const video = this.video()?.nativeElement;
      if (!video || !this.wanted()) return;
      this.wanted.set(false);
      untracked(() => {
        // The picture that had the focus is gone.
        const page = video.ownerDocument;
        if (page.activeElement === page.body) video.focus({ preventScroll: true });
        this.play();
      });
    });
    reportStates(this.state, this.playbackStateChanged);
  }

  focus() {
    afterNextRender(
      () => (this.recovery() ?? this.video() ?? this.poster())?.nativeElement.focus(),
      { injector: this.injector },
    );
  }

  seek(seconds: number) {
    untracked(() => {
      if (!validTime(seconds)) return;
      this.target.set(seconds);
      const video = this.video()?.nativeElement;
      if (video) this.move(video);
    });
  }

  pause() {
    untracked(() => {
      this.wanted.set(false);
      this.video()?.nativeElement.pause();
    });
  }

  play() {
    untracked(() => {
      const source = this.source();
      if (!source) return;
      const video = this.video()?.nativeElement;
      if (video && video === this.mounted) void this.begin();
      else {
        this.wanted.set(true);
        this.opened.set(true);
        if (!this.startAllowed()) this.playRequested.emit(source.id);
      }
    });
  }

  protected start() {
    this.video()?.nativeElement.focus();
    void this.begin();
  }

  protected jump(seconds: number) {
    this.seek(seconds);
    if (this.state() === "idle") this.play();
    else if (this.state() === "failed") this.retry();
    this.seekRequested.emit(seconds);
  }

  private async begin() {
    const run = this.load();
    const video = this.video()?.nativeElement;
    if (!run || !video?.paused || !this.live(run)) return;
    try {
      await video.play();
    } catch (error) {
      // A file that cannot be played reports that itself.
      const refused = error instanceof DOMException && error.name === "NotAllowedError";
      if (!refused || !video.paused || !this.live(run)) return;
      if (video.matches(":focus")) this.focus();
      this.state.set("blocked");
      this.report(run, "start");
    }
  }

  private live(run: Load) {
    return this.load() === run && this.state() !== "failed";
  }

  private move(video: HTMLVideoElement) {
    const target = this.target();
    if (target === null || !video.readyState || video.error) return;
    if (Number.isFinite(video.duration)) video.currentTime = Math.min(target, video.duration);
    this.target.set(null);
  }

  protected metadata(run: Load, video: HTMLVideoElement) {
    if (!this.live(run)) return;
    if (this.length() === null && Number.isFinite(video.duration)) this.length.set(video.duration);
    this.move(video);
    this.ready(run, video);
  }

  protected ready(run: Load, video: HTMLVideoElement) {
    if (this.live(run) && video.paused && this.state() === "loading") this.state.set("ready");
  }

  protected playing(run: Load, video: HTMLVideoElement) {
    if (!this.live(run) || video.paused) return;
    this.opened.set(true);
    this.state.set("playing");
    this.observe(run, video);
  }

  protected waiting(run: Load, video: HTMLVideoElement) {
    if (this.live(run) && !video.paused) this.state.set("loading");
  }

  protected paused(run: Load, video: HTMLVideoElement) {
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
      this.target() !== null ||
      video.error ||
      video.seeking ||
      video.readyState < 2 ||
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
    if (this.video()?.nativeElement.matches(":focus")) this.focus();
    this.state.set("failed");
    this.report(run, this.seconds() === null ? "load" : "playback");
  }

  protected captionFailure(run: Load, src: string) {
    if (!this.live(run) || this.broken().includes(src)) return;
    this.broken.update((broken) => [...broken, src]);
    this.report(run, "captions");
  }

  protected retry() {
    const run = this.load();
    if (!run || this.state() !== "failed") return;
    this.focus();
    this.attempt.update((attempt) => attempt + 1);
    this.retryRequested.emit(run.id);
  }
}
