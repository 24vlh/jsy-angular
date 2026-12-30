import { filmIcon, playIcon, warningIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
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
import { injectLabels, type JsyEmbedLabels } from "../labels";
import { plainPress } from "../links";
import {
  type JsyEmbedAdapter,
  type JsyEmbedCommand,
  type JsyEmbedFilm,
  type JsyEmbedReport,
  playerAddress,
  youtubeFilms,
} from "./embed-state";
import {
  clock,
  type JsyPlayback,
  type JsyPlaybackState,
  type JsyPlaybackTime,
  reportStates,
  spokenLength,
  validTime,
} from "./playback";
import { JsyPlaybackGroup } from "./playback-group";

type Stage = "poster" | "loading" | "playing" | "blocked" | "missing";

interface Run {
  readonly film: string;
  readonly player: HTMLIFrameElement;
  readonly origin: string;
  readonly stop: () => void;
}

/** A blocked frame says nothing, so silence for this long means no. */
const PATIENCE = 8000;

/**
 * A film from another site. Its picture shows first. Nothing is asked of the other site
 * before a press on the picture or a consent that this site has stored.
 */
@Component({
  selector: "figure[jsyEmbed]",
  imports: [JsyButton, JsyIcon, NgTemplateOutlet],
  host: { class: "jsy-embed", "[attr.data-jsy-state]": "stage()" },
  template: `
    @let text = words();
    @let item = film();
    @let site = adapter().site;
    <ng-template #heading let-look="look">
      @switch (headingLevel()) {
        @case (1) { <h1 [class]="look"><bdi>{{ item.title }}</bdi></h1> }
        @case (2) { <h2 [class]="look"><bdi>{{ item.title }}</bdi></h2> }
        @case (4) { <h4 [class]="look"><bdi>{{ item.title }}</bdi></h4> }
        @case (5) { <h5 [class]="look"><bdi>{{ item.title }}</bdi></h5> }
        @default { <h3 [class]="look"><bdi>{{ item.title }}</bdi></h3> }
      }
    </ng-template>
    @if (titled()) {
      <div class="jsy-scene jsy-scene--fold">
        <div class="jsy-scene__media"><img alt="" [src]="item.poster"></div>
        <div class="jsy-scene__content">
          <ng-container [ngTemplateOutlet]="heading" [ngTemplateOutletContext]="{ look: 'jsy-scene__title' }"/>
          @if (measured(); as seconds) { <p><time [attr.datetime]="'PT'+seconds+'S'">{{ clock(seconds) }}</time></p> }
          <a #start jsyButton variant="primary" colour="neutral" [href]="item.href" [attr.role]="playable() ? 'button' : null"
            [attr.aria-label]="text.enable(item.title, site, spoken())" (click)="press($event)" (keydown.space)="space($event)">
            <svg [jsyIcon]="playIcon"></svg>{{ text.play }}
          </a>
        </div>
      </div>
    }
    <div #frame class="jsy-embed__frame" [hidden]="titled()" [attr.aria-busy]="stage() === 'loading' || null">
      @if (stage() === "blocked") {
        <div class="jsy-state__message">
          <span class="jsy-state__sign jsy-state__sign--warning"><svg [jsyIcon]="warningIcon"></svg></span>
          <h4 [attr.aria-level]="headingLevel() + 1">{{ text.blocked }}</h4>
          <p>{{ text.blockedReason(site) }}</p>
          <div class="jsy-state__actions">
            <button type="button" jsyButton (click)="load(true)">{{ text.retry }}</button>
            <a class="jsy-link jsy-link--action" [href]="item.href">{{ text.watch(site) }}</a>
          </div>
        </div>
      } @else if (stage() === "missing") {
        <div class="jsy-state__message">
          <span class="jsy-state__sign"><svg [jsyIcon]="filmIcon"></svg></span>
          <h4 [attr.aria-level]="headingLevel() + 1">{{ text.missing }}</h4>
          <p>{{ text.missingReason(site) }}</p>
          <div class="jsy-state__actions">
            <ng-content select="[jsyEmbedInstead]"/>
            <a class="jsy-link jsy-link--action" [href]="item.href">{{ text.watch(site) }}</a>
          </div>
        </div>
      } @else {
        <a class="jsy-poster" [href]="item.href" [attr.role]="playable() ? 'button' : null"
          [attr.inert]="stage() === 'playing' ? '' : null" (click)="press($event)" (keydown.space)="space($event)">
          @if (item.poster) { <img [src]="item.poster" alt=""> }
          <span class="jsy-poster__play">
            <svg [jsyIcon]="playIcon"></svg><span class="jsy-spinner jsy-embed__wait" aria-hidden="true"></span>
          </span>
          <span class="jsy-sr-only">{{ text.enable(item.title, site, spoken()) }}</span>
          @if (measured(); as seconds) {
            <span class="jsy-on-picture" aria-hidden="true">{{ clock(seconds) }}</span>
          }
        </a>
      }
    </div>
    <output class="jsy-sr-only">{{ said() }}</output>
    <figcaption class="jsy-stack jsy-stack--tight">
      @if (!titled()) {
        <ng-container [ngTemplateOutlet]="heading" [ngTemplateOutletContext]="{ look: 'jsy-embed__title' }"/>
      }
      <p class="jsy-embed__source">
        @if (!measured() && item.duration; as seconds) { <time [attr.datetime]="'PT'+seconds+'S'">{{ clock(seconds) }}</time> · }
        {{ text.source(site, !!allowed()) }}
        <a class="jsy-link" [href]="item.href">{{ text.watch(site) }}</a></p>
      @if (allowed() !== undefined) {
        <label class="jsy-choice">
          <input #always class="jsy-checkbox" type="checkbox" [checked]="allowed()" (change)="decide(always)">
          {{ text.always(site) }}
        </label>
      }
      <ng-content/>
    </figcaption>
  `,
})
export class JsyEmbed implements JsyPlayback {
  protected readonly filmIcon: JsyIconData = filmIcon;
  protected readonly playIcon: JsyIconData = playIcon;
  protected readonly warningIcon: JsyIconData = warningIcon;
  protected readonly clock = clock;
  readonly film = input.required<JsyEmbedFilm>({ alias: "jsyEmbed" });
  readonly adapter = input<JsyEmbedAdapter>(youtubeFilms);
  /** The stored consent. Without a value the site keeps no answer and does not offer the choice. */
  readonly allowed = input<boolean>();
  /** The level of the title, from 1 to 5. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  /**
   * Puts the title on the picture, with a button to play below it. After the press the title stands below, so
   * it covers nothing of the player. Needs a poster.
   */
  readonly titleOnPicture = input(false, { transform: booleanAttribute });
  /** Puts the length on the picture. After the press it stands below. */
  readonly lengthOnPicture = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyEmbedLabels>>({});
  protected readonly words = injectLabels(
    "embed",
    {
      enable: (title, site, length) => `Play ${title}${length && `, ${length}`}, from ${site}`,
      play: "Play",
      player: (title, site) => `${title}, player of ${site}`,
      loading: "Loading the player",
      ready: "The player is ready",
      source: (site, allowed) =>
        allowed
          ? `The film plays from ${site}. That site learns your address when this page loads the player.`
          : `The film plays from ${site}. That site learns your address as soon as you press Play, not before.`,
      watch: (site) => `Watch it on ${site}`,
      always: (site) => `Always load films from ${site} on this site`,
      blocked: "The player did not start",
      blockedReason: (site) =>
        `A filter in your browser or your network may block ${site}, or the film plays only there.`,
      retry: "Try again",
      missing: "This film is no longer available",
      missingReason: (site) => `${site} does not show it any more.`,
    },
    this.labels,
  );
  /** Someone gives or withdraws the consent for this site. The application stores the answer. */
  readonly allowedChange = output<boolean>();
  readonly timeObserved = output<JsyPlaybackTime>();
  readonly playbackStateChanged = output<JsyPlaybackState>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly locale = inject(LOCALE_ID);
  private readonly group = inject(JsyPlaybackGroup, { optional: true });
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>("frame");
  private readonly start = viewChild<ElementRef<HTMLElement>>("start");

  readonly filmId = computed(() => this.film().id);
  private readonly key = computed(() => `${this.film().id} ${this.film().href}`);
  protected readonly stage = linkedSignal<Stage>(() => {
    this.key();
    return "poster";
  });
  private readonly reported = signal<JsyPlaybackState>("ready");
  readonly playbackState = computed<JsyPlaybackState>(() => {
    const stage = this.stage();
    if (stage === "poster") return "idle";
    if (stage === "loading") return "loading";
    return stage === "playing" ? this.reported() : "failed";
  });
  private readonly observed = linkedSignal<number | null>(() => {
    this.key();
    return null;
  });
  readonly seconds = this.observed.asReadonly();
  protected readonly titled = computed(
    () => this.titleOnPicture() && this.stage() === "poster" && !!this.film().poster,
  );
  /** The length that lies on the picture now. */
  protected readonly measured = computed(() =>
    this.lengthOnPicture() && this.stage() === "poster" ? this.film().duration : undefined,
  );
  protected readonly spoken = computed(() => spokenLength(this.film().duration ?? 0, this.locale));

  /** The other site is known, and a script is there to load its player. */
  protected readonly playable = computed(() => this.awake() && !!this.address(false));
  private readonly awake = signal(false);
  private readonly pressed = signal(false);
  protected readonly said = computed(() => {
    if (!this.pressed()) return "";
    const { loading, ready, blocked, missing } = this.words();
    return { poster: "", loading, playing: ready, blocked, missing }[this.stage()];
  });

  private run?: Run;
  /** What was asked for while the player could not answer yet. */
  private place: number | null = null;
  private playLater = false;

  constructor() {
    afterNextRender(() => this.awake.set(true));
    afterRenderEffect((cleanup) => {
      const key = this.key();
      cleanup(() => {
        if (this.run?.film === key) this.unload();
      });
    });
    let before = false;
    afterRenderEffect(() => {
      const allowed = !!this.allowed();
      if (before && !allowed) {
        this.stage.set("poster");
        this.unload();
      }
      before = allowed;
    });
    // With a consent the player loads when the reader comes near it.
    afterRenderEffect((cleanup) => {
      if (!this.allowed() || this.stage() !== "poster") return;
      const near = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) this.load(false);
        },
        { rootMargin: "50%" },
      );
      near.observe(this.host);
      cleanup(() => near.disconnect());
    });
    reportStates(this.playbackState, this.playbackStateChanged);
  }

  /** Without a consent the picture stays and waits for a press. */
  play() {
    untracked(() => {
      const stage = this.stage();
      if (stage === "playing") this.send("play");
      else if (stage === "loading") this.playLater = true;
      else if (stage !== "missing" && this.allowed()) this.load(true);
    });
  }

  pause() {
    untracked(() => {
      this.playLater = false;
      if (this.stage() === "playing") this.send("pause");
    });
  }

  seek(seconds: number) {
    untracked(() => {
      if (!validTime(seconds)) return;
      if (this.stage() === "playing") this.send("seek", seconds);
      else this.place = seconds;
    });
  }

  focus() {
    afterNextRender(
      () => {
        const frame = this.frame().nativeElement;
        const target = this.stage() === "playing" ? this.run?.player : null;
        const first = this.start()?.nativeElement ?? frame.querySelector<HTMLElement>("a,button");
        (target ?? first)?.focus();
      },
      { injector: this.injector },
    );
  }

  protected press(event: MouseEvent) {
    // A link of a site without an adapter opens there.
    if (!plainPress(event) || !this.playable()) return;
    event.preventDefault();
    if (this.stage() === "poster") this.load(true);
  }

  /** A link does not follow the space bar by itself. */
  protected space(event: Event) {
    event.preventDefault();
    (event.currentTarget as HTMLElement).click();
  }

  protected decide(control: HTMLInputElement) {
    this.allowedChange.emit(control.checked);
    // A native checkbox toggles even when the host declines the request.
    afterNextRender(
      {
        write: () => {
          control.checked = !!this.allowed();
        },
      },
      { injector: this.injector },
    );
  }

  private address(play: boolean) {
    const { origin, href } = this.host.ownerDocument.location;
    const start = { play, seconds: this.place ?? 0, origin, locale: this.locale };
    return playerAddress(this.adapter().player(this.film().href, start), href);
  }

  protected load(pressed: boolean) {
    this.unload();
    const page = this.host.ownerDocument;
    const adapter = this.adapter();
    const { title } = this.film();
    // After a failure the film goes on where it stopped.
    this.place ??= this.observed();
    const address = this.address(pressed);
    if (!address) return;
    const stop = new AbortController();
    const { signal } = stop;
    const player = page.createElement("iframe");
    player.title = this.words().player(title, adapter.site);
    player.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    player.referrerPolicy = "strict-origin-when-cross-origin";
    player.src = address.href;

    const patience = setTimeout(() => this.give("blocked"), PATIENCE);
    let greeting: ReturnType<typeof setInterval> | undefined;
    const settle = () => {
      clearTimeout(patience);
      clearInterval(greeting);
    };
    const hear = (report: JsyEmbedReport | null | undefined) => {
      if (!report) return;
      settle();
      this.hear(report);
    };
    page.defaultView?.addEventListener(
      "message",
      ({ source, origin, data }) => {
        if (source === player.contentWindow && origin === address.origin)
          hear(adapter.read?.(data));
      },
      { signal },
    );
    player.addEventListener(
      "load",
      () => {
        if (!adapter.read) hear({ state: "ready" });
        const greet = () => {
          for (const message of adapter.greeting ?? [])
            player.contentWindow?.postMessage(message, address.origin);
        };
        greet();
        clearInterval(greeting);
        if (this.stage() === "loading") greeting = setInterval(greet, 500);
      },
      { signal },
    );
    this.run = {
      film: this.key(),
      player,
      origin: address.origin,
      stop: () => {
        settle();
        stop.abort();
        player.remove();
      },
    };
    this.pressed.set(pressed);
    this.reported.set("ready");
    // The address carries this place already.
    this.place = null;
    this.playLater = false;
    this.show("loading");
    this.frame().nativeElement.append(player);
  }

  private hear({ state, seconds }: JsyEmbedReport) {
    if (state === "missing" || state === "failed") {
      this.give(state === "failed" ? "blocked" : "missing");
      return;
    }
    if (state) this.reported.set(state);
    if (this.stage() === "loading") {
      this.show("playing");
      if (this.place !== null) this.send("seek", this.place);
      if (this.playLater) this.send("play");
      this.place = null;
    }
    if (validTime(seconds) && seconds !== this.observed()) {
      this.observed.set(seconds);
      this.timeObserved.emit({ id: this.film().id, revision: "", seconds });
    }
    if (state === "playing") this.group?.take(this, this.host);
    else if (state === "paused" || state === "ended") this.group?.stopped(this);
  }

  private give(stage: "blocked" | "missing") {
    this.show(stage);
    this.unload();
  }

  private send(name: JsyEmbedCommand, seconds = 0) {
    const message = this.adapter().command?.(name, seconds);
    if (this.run && message !== undefined)
      this.run.player.contentWindow?.postMessage(message, this.run.origin);
  }

  private unload() {
    this.run?.stop();
    this.run = undefined;
    this.group?.stopped(this);
  }

  // The focus follows from the picture into the player and to the next action after a failure.
  private show(stage: Stage) {
    const { activeElement, body } = this.host.ownerDocument;
    const held =
      this.frame().nativeElement.contains(activeElement) ||
      (!!activeElement && this.start()?.nativeElement === activeElement) ||
      (this.pressed() && activeElement === body);
    this.stage.set(stage);
    if (held) this.focus();
  }
}
