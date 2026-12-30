import { calendarIcon, playIcon } from "@24vlh/jsy-css/icons/core.js";
import { DOCUMENT } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  Directive,
  type ElementRef,
  effect,
  inject,
  input,
  LOCALE_ID,
  linkedSignal,
  numberAttribute,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyLiveLabels } from "../labels";
import { injectLinkFollower } from "../links";
import { dateText, timeOf } from "../time-state";
import {
  calendarFile,
  calendarName,
  countdown,
  DAY,
  type JsyLiveState,
  type LivePlan,
  liveState,
  placeOf,
  untilChange,
  untilTick,
} from "./live-state";

const WORDS: JsyLiveLabels = {
  planned: "Planned",
  soon: "Starts soon",
  live: "Live",
  ended: "Ended",
  recording: "Recording",
  watching: (text, count) => (count === 1 ? "1 person watches" : `${text} watch now`),
  waiting: (text, count) => (count === 1 ? "1 person waits" : `${text} people wait`),
  untilStart: "Time until the start",
  yourTime: (place) => `Your time, ${place}.`,
  placeTime: (time, place) => `${time} in ${place}.`,
  calendar: "Add to calendar",
  enter: "Take a seat",
  watch: "Watch now",
  watchRecording: "Watch the recording",
};

/** What an event and its small label have in common: the plan, the clock and the state. */
@Directive()
abstract class LiveBase {
  readonly start = input.required<Date | string | number>();
  readonly end = input.required<Date | string | number>();
  /**
   * What the server knows, because an event can begin late and a device can have a wrong clock.
   * Without it the state follows the plan, up to "ended".
   */
  readonly state = input<JsyLiveState | null>(null);
  /** Minutes before the start that count as soon. */
  readonly soon = input(15, { transform: numberAttribute });
  readonly labels = input<Partial<JsyLiveLabels>>({});

  protected readonly words = injectLabels("live", WORDS, this.labels);
  protected readonly locale = inject(LOCALE_ID);
  protected readonly now = signal(Date.now());
  /** The zone of the reader. Null while the page comes from a server. */
  protected readonly zone = signal<string | null>(null);
  protected readonly begin = computed(() => timeOf(this.start()));
  private readonly plan = computed<LivePlan>(() => {
    const start = this.begin() ?? Number.POSITIVE_INFINITY;
    const end = timeOf(this.end()) ?? start;
    return { start, end, state: this.state(), soon: this.soon() * 60_000 };
  });
  protected readonly shown = computed(() => liveState(this.plan(), this.now()));

  constructor() {
    const page = inject(DOCUMENT);
    afterNextRender(() => {
      this.zone.set(Intl.DateTimeFormat().resolvedOptions().timeZone);
    });
    // The clock wakes only when it changes something on the page.
    afterRenderEffect((cleanup) => {
      const now = this.now();
      const waits = [untilChange(this.plan(), now), this.wake(now)].filter((wait) => wait !== null);
      const update = () => {
        if (!page.hidden) this.now.set(Date.now());
      };
      const timer = waits.length ? setTimeout(update, Math.min(DAY, ...waits)) : undefined;
      page.addEventListener("visibilitychange", update);
      cleanup(() => {
        clearTimeout(timer);
        page.removeEventListener("visibilitychange", update);
      });
    });
  }

  /** Milliseconds until something else than the state changes. */
  protected wake(_now: number): number | null {
    return null;
  }

  protected format(options: Intl.DateTimeFormatOptions) {
    const begin = this.begin();
    return begin === null ? "" : dateText(new Intl.DateTimeFormat(this.locale, options), begin);
  }
}

/** The moment of an event in one or two words, for a card or a list. */
@Component({
  selector: "jsy-live-label",
  host: {
    class: "jsy-live-label",
    "[class.jsy-on-picture]": "onPicture()",
    "[class.jsy-on-picture--top]": "onPicture()",
    "[class.jsy-on-picture--start]": "onPicture()",
    "[attr.data-jsy-state]": "shown()",
  },
  template: `{{ text() }}`,
})
export class JsyLiveLabel extends LiveBase {
  /** Puts it into the corner of the picture beside it. Usually it stands in the text of the card. */
  readonly onPicture = input(false, { transform: booleanAttribute });

  protected readonly text = computed(() => {
    const state = this.shown();
    const begin = this.begin();
    // The hour is wrong in any other zone, so it waits for the browser.
    if (state !== "planned" || !this.zone() || begin === null) return this.words()[state];
    const near = begin - this.now() < 6 * DAY;
    return this.format({
      ...(near ? { weekday: "long" } : { day: "numeric", month: "short" }),
      hour: "numeric",
      minute: "2-digit",
    });
  });
}

/**
 * One event from the plan to the recording, with the start in the zone of the reader and one main
 * action for each moment. Project more words with data-jsy-for="planned soon".
 */
@Component({
  selector: "jsy-live-event",
  imports: [JsyButton, JsyIcon],
  template: `
    <article #article class="jsy-live" tabindex="-1" [attr.data-jsy-state]="shown()" [attr.aria-labelledby]="id">
      <output class="jsy-sr-only">{{ spoken() }}</output>
      <div class="jsy-live__layout">
        @if (picture(); as address) {
          <div class="jsy-live__picture">
            <img alt="" [src]="address" (error)="lost.set(true)">
            @if (marked()) {
              <span class="jsy-live-label jsy-on-picture jsy-on-picture--top jsy-on-picture--start" [attr.data-jsy-state]="shown()">{{ words()[shown()] }}</span>
            }
          </div>
        }
        <div class="jsy-live__body">
          @if (!marked() || people() || note()) {
            <p class="jsy-live__head">
              @if (!marked()) {
                <span class="jsy-live-label" [attr.data-jsy-state]="shown()">{{ words()[shown()] }}</span>
              }
              @if (people(); as text) { <span>{{ text }}</span> }
              @if (note(); as text) { <span><bdi>{{ text }}</bdi></span> }
            </p>
          }
          <h2 class="jsy-live__title" [id]="id" [attr.aria-level]="headingLevel()"><bdi>{{ heading() }}</bdi></h2>
          <p class="jsy-live__when">
            <time [attr.datetime]="machine()">{{ when() }}</time>
            @if (elsewhere(); as text) { <small>{{ text }}</small> }
          </p>
          <ng-content/>
          @if (parts(); as units) {
            <div class="jsy-live__countdown" role="timer" [attr.aria-label]="words().untilStart">
              @for (part of units; track $index) {
                <span class="jsy-live__unit"><strong>{{ part.value }}</strong>&ngsp;<span>{{ part.unit }}</span></span>
              }
            </div>
          }
          <div class="jsy-live__actions">
            @if (action(); as next) {
              <a #main jsyButton variant="primary" [href]="next.href" [attr.download]="next.download" (click)="follow($event)">
                @if (next.icon) { <svg [jsyIcon]="next.icon"></svg> }
                {{ next.label }}
              </a>
            }
            <ng-content select="[jsyLiveActions]"/>
          </div>
        </div>
      </div>
    </article>
  `,
})
export class JsyLiveEvent extends LiveBase {
  readonly heading = input.required<string>();
  /** The page or the player of the event. */
  readonly href = input<string | null>(null);
  /** The recording, when it has an address of its own. */
  readonly recordingHref = input<string | null>(null);
  readonly picture = input<string | null>(null);
  /** Puts the state, such as Live, into the corner of the picture. Usually it stands above the title. */
  readonly stateOnPicture = input(false, { transform: booleanAttribute });
  /** People who watch, or wait shortly before the start. */
  readonly viewers = input<number | null>(null);
  /** A few words beside the state, such as "48 minutes". */
  readonly note = input<string | null>(null);
  /** The zone of the place, such as Europe/Helsinki. */
  readonly timeZone = input<string | null>(null);
  /** Stays the same when the event moves. A calendar then replaces the old entry. */
  readonly eventId = input<string | null>(null);
  readonly description = input<string | null>(null);
  readonly place = input<string | null>(null);
  readonly headingLevel = input(2, { transform: numberAttribute });

  protected readonly id = uniqueId("live");
  protected readonly follow = injectLinkFollower();
  private readonly written = Date.now();
  /** Without its picture the state goes back into the text, where nothing lies below it. */
  protected readonly lost = linkedSignal(() => {
    this.picture();
    return false;
  });
  protected readonly marked = computed(
    () => this.stateOnPicture() && !!this.picture() && !this.lost(),
  );
  private readonly waiting = computed(() => ["planned", "soon"].includes(this.shown()));

  protected readonly people = computed(() => {
    const viewers = this.viewers();
    const state = this.shown();
    if (viewers === null || (state !== "live" && state !== "soon")) return null;
    const text = new Intl.NumberFormat(this.locale).format(viewers);
    const words = this.words();
    return state === "live" ? words.watching(text, viewers) : words.waiting(text, viewers);
  });
  protected readonly machine = computed(() => {
    const begin = this.begin();
    return begin === null ? null : new Date(begin).toISOString();
  });
  protected readonly when = computed(() => {
    const own = this.zone();
    const zone = own ?? this.timeZone() ?? "UTC";
    const text = this.format({ dateStyle: "full", timeStyle: "short", timeZone: zone });
    // The server names the zone, because it does not know the one of the reader.
    return own || !text ? text : `${text} (${placeOf(zone)})`;
  });
  protected readonly elsewhere = computed(() => {
    const own = this.zone();
    if (!own || this.begin() === null) return null;
    const words = this.words();
    const reader = words.yourTime(placeOf(own));
    const zone = this.timeZone();
    if (!zone) return reader;
    const clock = (timeZone: string) =>
      this.format({ weekday: "short", hour: "numeric", minute: "2-digit", timeZone });
    if (clock(zone) === clock(own)) return reader;
    const time = this.format({ hour: "numeric", minute: "2-digit", timeZone: zone });
    return `${reader} ${words.placeTime(time, placeOf(zone))}`;
  });
  protected readonly parts = computed(() => {
    const begin = this.begin();
    // The server cannot know how long the page is on its way.
    if (begin === null || !this.zone() || !this.waiting()) return null;
    return countdown(begin - this.now(), this.locale);
  });
  protected readonly action = computed(() => {
    const words = this.words();
    const href = this.href();
    const play: JsyIconData = playIcon;
    const link = (address: string | null, label: string, icon: JsyIconData | null = null) =>
      address ? { href: address, label, icon, download: null } : null;
    switch (this.shown()) {
      case "planned":
        return this.calendar();
      case "soon":
        return link(href, words.enter);
      case "live":
        return link(href, words.watch, play);
      case "recording":
        return link(this.recordingHref() ?? href, words.watchRecording, play);
      default:
        return null;
    }
  });
  private readonly calendar = computed(() => {
    const start = this.begin();
    const end = timeOf(this.end());
    if (start === null || end === null) return null;
    const title = this.heading();
    const file = calendarFile(
      {
        id: this.eventId() ?? `${start}-${calendarName(title)}`,
        title,
        start,
        end,
        description: this.description() ?? undefined,
        place: this.place() ?? undefined,
      },
      this.written,
    );
    return {
      href: `data:text/calendar;charset=utf-8,${encodeURIComponent(file)}`,
      label: this.words().calendar,
      icon: calendarIcon as JsyIconData,
      download: calendarName(title),
    };
  });
  protected readonly spoken = linkedSignal<JsyLiveState, string>({
    source: this.shown,
    computation: (state, previous) =>
      previous && untracked(this.zone)
        ? `${untracked(this.words)[state]}: ${untracked(this.heading)}`
        : "",
  });
  private readonly article = viewChild.required<ElementRef<HTMLElement>>("article");
  private readonly main = viewChild<ElementRef<HTMLElement>>("main");

  constructor() {
    super();
    // The main action keeps its element from one moment to the next, and with it the focus.
    // Only after the end there may be none.
    let focused = false;
    effect(() => {
      this.shown();
      const main = untracked(this.main)?.nativeElement;
      focused = !!main && main === main.ownerDocument.activeElement;
    });
    afterRenderEffect(() => {
      if (this.main() || !focused) return;
      focused = false;
      this.article().nativeElement.focus({ preventScroll: true });
    });
  }

  protected override wake(now: number) {
    const begin = this.begin();
    return begin !== null && this.waiting() && begin > now ? untilTick(begin - now) : null;
  }
}
