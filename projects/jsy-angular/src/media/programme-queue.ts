import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  effect,
  Injector,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyQueueLabels } from "../labels";
import { plainActivation } from "../links";
import { clock, type JsyPlayback } from "./playback";
import {
  currentChapter,
  filmChapters,
  type JsyProgrammeEntry,
  type JsyProgrammeSelection,
  type JsyQueueEdge,
  type JsyQueueRequest,
  programme,
  sameQueue,
} from "./queue-state";

/** The films of a programme and the chapters of the current one. With a player it starts what a person chooses. */
@Component({
  selector: "jsy-programme-queue",
  imports: [JsyButton],
  host: {
    class: "jsy-playlist__queue",
    role: "navigation",
    "[attr.aria-label]": "single() ? words().chapters : words().title",
  },
  template: `
    @let text = words();
    @let selected = current();
    @let busy = pending();
    @if (!single()) {
      <div class="jsy-playlist__controls">
        <h3 class="jsy-playlist__heading" [attr.aria-level]="headingLevel()">{{text.title}}</h3>
        @if (selected) {
          <button jsyButton variant="quiet" type="button" (click)="findCurrent()">{{text.findCurrent}}</button>
        }
      </div>
      @if (selected) {
        <span class="jsy-playlist__position" role="status">
          <bdi>{{text.position(index()+1,films().length)}}</bdi> · <bdi>{{selected.title}}</bdi>
        </span>
      }
    }
    @if (selected && chapters().length) {
      <h4 class="jsy-playlist__heading" [attr.aria-level]="headingLevel() + (single() ? 0 : 1)">{{text.chapters}}</h4>
      <ol class="jsy-playlist__list" [attr.aria-label]="text.chapters">
        @for (cue of chapters(); track cue.seconds) {
          <li>
            <a #chapter class="jsy-link" [href]="cue.href"
              [attr.aria-current]="$index === chapterIndex() ? 'time' : null"
              (click)="select($event,{id: selected.id, seconds: cue.seconds, href: cue.href})">
              <time dir="ltr" [attr.datetime]="'PT'+cue.seconds+'S'">{{clock(cue.seconds)}}</time> · @if ($index === chapterIndex()) { <strong><bdi>{{cue.title}}</bdi></strong> } @else { <bdi>{{cue.title}}</bdi> }
            </a>
          </li>
        }
      </ol>
    }
    @if (previousCursor()) {
      <button #earlier type="button" jsyButton [softDisabled]="!!busy" (click)="extend('before',earlier)">
        {{failure() === 'before' ? text.retryEarlier : text.earlier}}
      </button>
      @if (busy?.edge === 'before') {
        <span role="status">{{text.loading}}</span>
        <button #stop jsyButton type="button" variant="quiet" (click)="cancel()">{{text.cancel}}</button>
      } @else if (failure() === 'before') {
        <span role="status">{{text.failed}}</span>
      }
    }
    @if (!single()) {
      <ol class="jsy-playlist__list" [attr.aria-label]="text.title">
        @for (item of films(); track item.id) {
          <li>
            <a #episode class="jsy-playlist__entry" [href]="item.href"
              [attr.aria-current]="item.id === selected?.id ? 'true' : null"
              (click)="select($event,{id: item.id, seconds: 0, href: item.href})">
              <span class="jsy-playlist__thumb">
                @if (item.poster) {
                  <img #image [src]="item.poster" alt="" loading="lazy"
                    (error)="image.hidden = true" (load)="image.hidden = false">
                } @else {
                  <img alt="" hidden>
                }
                @if (lengthOnPicture() && item.duration; as seconds) {
                  <time class="jsy-on-picture" [attr.datetime]="'PT'+seconds+'S'">{{clock(seconds)}}</time>
                }
              </span>
              <span class="jsy-playlist__label">
                <span><bdi>{{item.title}}</bdi></span>
                @if (!lengthOnPicture() && item.duration; as seconds) {
                  <small><time [attr.datetime]="'PT'+seconds+'S'">{{clock(seconds)}}</time></small>
                }
              </span>
            </a>
          </li>
        }
      </ol>
    }
    @if (nextCursor()) {
      <button #later type="button" jsyButton [softDisabled]="!!busy" (click)="extend('after',later)">
        {{failure() === 'after' ? text.retryLater : text.later}}
      </button>
      @if (busy?.edge === 'after') {
        <span role="status">{{text.loading}}</span>
        <button #stop jsyButton type="button" variant="quiet" (click)="cancel()">{{text.cancel}}</button>
      } @else if (failure() === 'after') {
        <span role="status">{{text.failed}}</span>
      }
    }
  `,
})
export class JsyProgrammeQueue {
  readonly entries = input.required<readonly JsyProgrammeEntry[]>();
  /** The current film. A page that changes its address with the film sets it from there. */
  readonly activeId = input<string | null>(null);
  /** The player that shows the current film. It then follows the queue, and the queue its time. */
  readonly player = input<JsyPlayback>();
  /** The time in the film when there is no "player". */
  readonly seconds = input<number | null>(null);
  /** Starts the next film when one ends. Give people a switch for it. */
  readonly autoAdvance = input(false, { transform: booleanAttribute });
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** Puts the length on the small picture. Usually it stands below the title, and the picture stays free. */
  readonly lengthOnPicture = input(false, { transform: booleanAttribute });
  /** Names what the cursors belong to. Another value drops a request that still runs. */
  readonly programmeId = input("");
  readonly windowId = input("");
  readonly labels = input<Partial<JsyQueueLabels>>({});
  protected readonly words = injectLabels(
    "queue",
    {
      title: "Playlist",
      chapters: "Chapters",
      findCurrent: "Show the current film",
      position: (index, total) => `${index} of ${total}`,
      earlier: "Show earlier films",
      later: "Show more films",
      loading: "Loading",
      failed: "The list could not be loaded.",
      retryEarlier: "Try the earlier films again",
      retryLater: "Try again",
      cancel: "Stop",
    },
    this.labels,
  );
  readonly previousCursor = input<string | null>(null);
  readonly nextCursor = input<string | null>(null);
  readonly activeIdChange = output<string>();
  /** A film or a chapter with its time and its address, for a page that follows the link. */
  readonly selectionRequested = output<JsyProgrammeSelection>();
  readonly extendRequested = output<JsyQueueRequest>();

  protected readonly clock = clock;
  private readonly injector = inject(Injector);
  private readonly stop = viewChild<ElementRef<HTMLButtonElement>>("stop");
  private readonly episodes = viewChildren<ElementRef<HTMLAnchorElement>>("episode");
  private readonly chapterLinks = viewChildren<ElementRef<HTMLAnchorElement>>("chapter");
  protected readonly films = computed(() => programme(this.entries()));
  protected readonly index = computed(() =>
    this.films().findIndex((film) => film.id === this.activeId()),
  );
  readonly current = computed<JsyProgrammeEntry | null>(() => this.films()[this.index()] ?? null);
  /** One film alone needs only its chapters. */
  protected readonly single = computed(
    () =>
      this.films().length === 1 && !!this.current() && !this.previousCursor() && !this.nextCursor(),
  );
  protected readonly chapters = computed(() => filmChapters(this.current()));
  /** The player, once it shows the current film. */
  private readonly screen = computed(() => {
    const player = this.player();
    return player && player.filmId() === this.activeId() ? player : null;
  });
  readonly chapterIndex = computed(() =>
    currentChapter(
      this.chapters(),
      this.player() ? (this.screen()?.seconds() ?? null) : this.seconds(),
    ),
  );
  /** A film that was chosen before the player shows it. Another film in between ends the wish. */
  private readonly wanted = linkedSignal<string | null, JsyProgrammeSelection | null>({
    source: this.activeId,
    computation: (id, previous) => (previous?.value?.id === id ? previous.value : null),
  });
  private readonly finished = computed(() =>
    this.autoAdvance() && this.screen()?.playbackState() === "ended" ? this.activeId() : null,
  );
  private readonly attempt = signal<JsyQueueRequest | null>(null);
  readonly pending = this.attempt.asReadonly();
  private readonly rejected = signal<JsyQueueRequest | null>(null);
  protected readonly failure = computed(() => {
    const request = this.rejected();
    return request && this.matches(request) ? request.edge : null;
  });
  private controller: AbortController | null = null;
  private trigger: HTMLButtonElement | null = null;

  constructor() {
    effect(() => {
      const request = this.pending();
      if (request && !this.matches(request)) this.abort();
      const failed = this.rejected();
      if (failed && !this.matches(failed)) this.rejected.set(null);
    });
    afterRenderEffect(() => {
      const wanted = this.wanted();
      const player = this.screen();
      if (!wanted || player?.filmId() !== wanted.id) return;
      this.wanted.set(null);
      untracked(() => {
        if (wanted.seconds) player.seek(wanted.seconds);
        player.play();
      });
    });
    afterRenderEffect(() => {
      if (this.finished() === null) return;
      untracked(() => {
        const next = this.films()[this.index() + 1];
        if (next) this.request({ id: next.id, seconds: 0, href: next.href });
      });
    });
    inject(DestroyRef).onDestroy(() => this.abort());
  }

  findCurrent() {
    untracked(() => {
      const target = this.chapterLinks()[this.chapterIndex()] ?? this.episodes()[this.index()];
      target?.nativeElement.focus();
    });
  }

  protected select(event: MouseEvent, selection: JsyProgrammeSelection) {
    // A film on another site opens there.
    if (!plainActivation(event, event.currentTarget as HTMLAnchorElement)) return;
    event.preventDefault();
    this.request(selection);
  }

  private request(selection: JsyProgrammeSelection) {
    const player = this.screen();
    if (player && selection.id === this.activeId()) {
      player.seek(selection.seconds);
      player.play();
    } else if (this.player()) this.wanted.set(selection);
    if (selection.id !== this.activeId()) this.activeIdChange.emit(selection.id);
    this.selectionRequested.emit(selection);
  }

  private cursor(edge: JsyQueueEdge) {
    return edge === "before" ? this.previousCursor() : this.nextCursor();
  }

  private matches(request: JsyQueueRequest) {
    return sameQueue(request, this.programmeId(), this.windowId(), this.cursor(request.edge));
  }

  protected extend(edge: JsyQueueEdge, trigger: HTMLButtonElement) {
    const cursor = this.cursor(edge);
    if (!cursor || this.pending()) return;
    this.trigger = trigger;
    this.rejected.set(null);
    this.controller = new AbortController();
    const request: JsyQueueRequest = {
      edge,
      cursor,
      programmeId: this.programmeId(),
      windowId: this.windowId(),
      signal: this.controller.signal,
      finish: (outcome) => {
        if (this.pending() !== request || !this.matches(request)) return false;
        this.attempt.set(null);
        this.controller = null;
        this.trigger = null;
        const cancelling = this.stop()?.nativeElement.matches(":focus");
        if (outcome === "failed") {
          this.rejected.set(request);
          if (cancelling) this.leadBack(trigger);
        } else if (trigger.matches(":focus") || cancelling) {
          afterNextRender(
            () => {
              if (
                request.programmeId !== this.programmeId() ||
                request.windowId !== this.windowId()
              )
                return;
              const items = this.episodes();
              const target = edge === "before" ? items[0] : items.at(-1);
              target?.nativeElement.focus();
            },
            { injector: this.injector },
          );
        }
        return true;
      },
    };
    this.attempt.set(request);
    this.extendRequested.emit(request);
  }

  cancel() {
    untracked(() => {
      const { trigger } = this;
      this.abort();
      if (trigger) this.leadBack(trigger);
    });
  }

  /** The button can be used again once the page is drawn. Before that a screen reader says that it cannot. */
  private leadBack(trigger: HTMLButtonElement) {
    afterNextRender(() => trigger.focus(), { injector: this.injector });
  }

  private abort() {
    const controller = this.controller;
    this.controller = null;
    this.trigger = null;
    this.attempt.set(null);
    controller?.abort();
  }
}
