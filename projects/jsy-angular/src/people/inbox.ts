import { checkIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  LOCALE_ID,
  linkedSignal,
  model,
  numberAttribute,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { entriesByDay } from "../by-day";
import { injectZone } from "../format-options";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyInboxLabels } from "../labels";
import { injectLinkFollower } from "../links";
import { JsyAvatar, type JsyPersonData } from "../person";
import { PopoverInForm } from "../popover-in-form";
import { JsyTime } from "../time";
import { untilQuarter } from "../time-state";
import { arrivals, shortCount, unreadShown } from "./inbox-state";

export interface JsyInboxEntry {
  readonly id: string;
  readonly title: string;
  /** One quiet line behind the time, such as the first words of a reply. */
  readonly detail?: string;
  readonly time: Date | string | number;
  readonly unread?: boolean;
  /** The thing that the entry speaks of. */
  readonly href?: string;
  readonly person?: JsyPersonData;
  /** A sign when no person stands behind it. */
  readonly icon?: JsyIconData;
  /** The one thing to do. Without an address it emits actionRequested. */
  readonly action?: { readonly label: string; readonly href?: string };
}

export interface JsyInboxRead {
  readonly ids: readonly string[];
  readonly read: boolean;
  /** True after "Mark all as read". It also means the entries that are not loaded. */
  readonly all: boolean;
}

export const INBOX_WORDS: JsyInboxLabels = {
  title: "Notifications",
  bell: (unread) => `Notifications, ${unread === "0" ? "none" : unread} unread`,
  unread: "Unread:",
  readAll: "Mark all as read",
  undo: "Undo",
  read: "All notifications are read",
  unreadAgain: "They are unread again",
  show: "Show",
  showAll: "All",
  showUnread: "Unread",
  none: "No notifications yet",
  noneDetail: "What concerns you appears here by itself.",
  noneUnread: "You have read everything",
  all: "Show all",
  arrived: (count, title) =>
    count === 1 ? `New: ${title}` : `${counted(count)} new notifications`,
};

/** What happened while someone was away, newest first and by day. Opening an entry reads it. */
@Component({
  selector: "section[jsyInbox]",
  imports: [JsyAvatar, JsyButton, JsyIcon, JsyTime],
  host: { class: "jsy-inbox", "[attr.aria-labelledby]": "id" },
  template: `
    <header class="jsy-inbox__header">
      <h2 [id]="id" [attr.aria-level]="headingLevel()">{{ words().title }}</h2>
      <button jsyButton type="button" variant="quiet" [hidden]="!unreadIds().length && !undo().length"
        (click)="markAll()">{{ unreadIds().length ? words().readAll : words().undo }}</button>
    </header>
    @if (filter()) {
      <fieldset class="jsy-choices">
        <legend class="jsy-sr-only">{{ words().show }}</legend>
        <div class="jsy-segmented">
          <label><input type="radio" value="all" [name]="id" [checked]="show() === 'all'" (change)="show.set('all')">{{ words().showAll }}</label>
          <label><input type="radio" value="unread" [name]="id" [checked]="show() === 'unread'" (change)="show.set('unread')">{{ words().showUnread }}</label>
        </div>
      </fieldset>
    }
    @for (day of days(); track day.key) {
      <h3 class="jsy-inbox__day" [id]="id + '-' + day.key" [attr.aria-level]="headingLevel() + 1">{{ day.label }}</h3>
      <ul class="jsy-inbox__list" [attr.aria-labelledby]="id + '-' + day.key">
        @for (entry of day.entries; track entry.id) {
          <li class="jsy-inbox__entry" [attr.data-jsy-unread]="entry.unread ? '' : null">
            <span class="jsy-dot"></span>
            <jsy-avatar [person]="entry.person ?? { name: entry.title }" [icon]="entry.person ? null : (entry.icon ?? sign)"/>
            <span class="jsy-inbox__text">
              @if (entry.href; as address) {
                <a class="jsy-inbox__open" [id]="id + '-' + day.key + '-' + $index" [href]="address"
                  (click)="open(entry, $event)" (auxclick)="aside(entry, $event)">@if (entry.unread) {<span class="jsy-sr-only">{{ words().unread }}&ngsp;</span>}{{ entry.title }}</a>
              } @else {
                <span class="jsy-inbox__open" [id]="id + '-' + day.key + '-' + $index">@if (entry.unread) {<span class="jsy-sr-only">{{ words().unread }}&ngsp;</span>}{{ entry.title }}</span>
              }
              <span class="jsy-inbox__detail"><time show="clock" [jsyTime]="entry.time" [timeZone]="zone()"></time>@if (entry.detail; as detail) { · {{ detail }}}</span>
            </span>
            @if (entry.action; as action) {
              @if (action.href; as address) {
                <a jsyButton class="jsy-inbox__action" [href]="address" [attr.aria-describedby]="id + '-' + day.key + '-' + $index"
                  (click)="open(entry, $event)" (auxclick)="aside(entry, $event)">{{ action.label }}</a>
              } @else {
                <button jsyButton type="button" class="jsy-inbox__action" [attr.aria-describedby]="id + '-' + day.key + '-' + $index"
                  (click)="act(entry)">{{ action.label }}</button>
              }
            }
          </li>
        }
      </ul>
    } @empty {
      @if (entries()) {
        <div class="jsy-state__message">
          <span class="jsy-state__sign jsy-state__sign--action"><svg [jsyIcon]="sign"></svg></span>
          <h3 [attr.aria-level]="headingLevel() + 1">{{ entries()?.length ? words().noneUnread : words().none }}</h3>
          @if (!entries()?.length) { <p>{{ words().noneDetail }}</p> }
          <div class="jsy-state__actions"><ng-content/></div>
        </div>
      }
    }
    @if (allHref(); as address) {
      <footer class="jsy-inbox__footer"><a class="jsy-link jsy-link--action" [href]="address"
        (click)="leave($event)">{{ words().all }}</a></footer>
    }
    <output class="jsy-sr-only">{{ spoken() }}</output>
  `,
})
export class JsyInbox {
  /** Null until they are loaded. An empty list says that there is nothing yet. */
  readonly entries = input.required<readonly JsyInboxEntry[] | null>({ alias: "jsyInbox" });
  /** Add the choice between all and unread entries. */
  readonly filter = input(false, { transform: booleanAttribute });
  readonly show = model<"all" | "unread">("all");
  /** The page with everything, for a short list. */
  readonly allHref = input<string | null>(null);
  readonly headingLevel = input(2, { transform: numberAttribute });
  readonly labels = input<Partial<JsyInboxLabels>>({});
  /** Entries were read, or unread again after Undo. Store it and pass the new list. */
  readonly readChange = output<JsyInboxRead>();
  /** The action of an entry that has no address. */
  readonly actionRequested = output<JsyInboxEntry>();
  /** Someone follows a link in the list, here and not in a new tab. */
  readonly followed = output<void>();

  protected readonly id = uniqueId("inbox");
  protected readonly sign: JsyIconData = checkIcon;
  protected readonly words = injectLabels("inbox", INBOX_WORDS, this.labels);
  private readonly locale = inject(LOCALE_ID);
  private readonly now = signal<number | null>(null);
  private readonly place = injectZone();
  protected readonly zone = computed(
    () => this.place() ?? (this.now() === null ? "UTC" : undefined),
  );
  protected readonly unreadIds = computed(() =>
    (this.entries() ?? []).filter((entry) => entry.unread).map((entry) => entry.id),
  );
  private readonly kept = linkedSignal<
    { readonly show: string; readonly entries: readonly JsyInboxEntry[] },
    ReadonlySet<string>
  >({
    source: () => ({ show: this.show(), entries: this.entries() ?? [] }),
    computation: ({ show, entries }, previous) =>
      unreadShown(entries, previous?.source.show === show ? previous.value : new Set()),
  });
  protected readonly days = computed(() => {
    const entries = this.entries() ?? [];
    const shown =
      this.show() === "unread" ? entries.filter((entry) => this.kept().has(entry.id)) : entries;
    return entriesByDay(shown, this.now(), this.locale, this.zone());
  });
  protected readonly undo = signal<readonly string[]>([]);
  protected readonly spoken = signal("");
  private readonly follow = injectLinkFollower();

  constructor() {
    afterRenderEffect((cleanup) => {
      this.entries();
      const now = Date.now();
      this.now.set(now);
      const timer = setTimeout(() => this.now.set(Date.now()), untilQuarter(now));
      cleanup(() => clearTimeout(timer));
    });
  }

  protected open(entry: JsyInboxEntry, event: MouseEvent) {
    this.markRead(entry);
    this.leave(event);
  }

  // The middle button opens a new tab without a click event.
  protected aside(entry: JsyInboxEntry, event: MouseEvent) {
    if (event.button === 1) this.markRead(entry);
  }

  protected act(entry: JsyInboxEntry) {
    this.markRead(entry);
    this.actionRequested.emit(entry);
  }

  protected leave(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    this.follow(event);
    this.followed.emit();
  }

  protected markAll() {
    const ids = this.unreadIds();
    if (ids.length) {
      this.undo.set(ids);
      this.spoken.set(this.words().read);
      this.readChange.emit({ ids, read: true, all: true });
    } else {
      const before = this.undo();
      this.undo.set([]);
      this.spoken.set(this.words().unreadAgain);
      this.readChange.emit({ ids: before, read: false, all: false });
    }
  }

  private markRead(entry: JsyInboxEntry) {
    this.undo.set([]);
    if (entry.unread) this.readChange.emit({ ids: [entry.id], read: true, all: false });
  }
}

/** The bell in an app bar with the number of unread entries and the newest ones in a panel. */
@Component({
  selector: "jsy-bell",
  imports: [JsyIcon, JsyInbox],
  template: `
    <button type="button" class="jsy-button jsy-button--quiet jsy-button--icon jsy-bell" [attr.popovertarget]="id"
      [attr.aria-expanded]="opened()" [attr.aria-label]="words().bell(short())">
      <svg [jsyIcon]="icon()"></svg>
      @for (arrival of count() ? [turn()] : []; track arrival) {
        <span class="jsy-count jsy-count--new" aria-hidden="true" [attr.data-jsy-arrived]="arrival ? '' : null">{{ short() }}</span>
      }
    </button>
    <section #panel class="jsy-popover jsy-inbox--popover" popover="auto" [id]="id" [jsyInbox]="entries()"
      [allHref]="allHref()" [headingLevel]="headingLevel()" [labels]="labels()"
      (toggle)="toggled($event)" (readChange)="readChange.emit($event)"
      (actionRequested)="actionRequested.emit($event)" (followed)="close()"><ng-content/></section>
    <output class="jsy-sr-only">{{ spoken() }}</output>
  `,
})
export class JsyBell {
  /** The drawing of a bell. Take notificationsIcon from the icons of JSY CSS. */
  readonly icon = input.required<JsyIconData>();
  /** The newest entries. Null until they are loaded. */
  readonly entries = input.required<readonly JsyInboxEntry[] | null>();
  /** All unread entries, when the server counts more than it sent. */
  readonly unread = input<number | null>(null);
  readonly allHref = input<string | null>(null);
  readonly headingLevel = input(2, { transform: numberAttribute });
  readonly labels = input<Partial<JsyInboxLabels>>({});
  readonly readChange = output<JsyInboxRead>();
  readonly actionRequested = output<JsyInboxEntry>();
  /** The panel opened. A good moment to load the newest entries. */
  readonly openChange = output<boolean>();

  protected readonly id = uniqueId("bell");
  protected readonly words = injectLabels("inbox", INBOX_WORDS, this.labels);
  protected readonly opened = signal(false);
  protected readonly count = computed(
    () => this.unread() ?? (this.entries() ?? []).filter((entry) => entry.unread).length,
  );
  protected readonly short = computed(() => shortCount(this.count()));
  private readonly news = linkedSignal<
    readonly JsyInboxEntry[] | null,
    { readonly entries: readonly JsyInboxEntry[]; readonly turn: number }
  >({
    source: this.entries,
    computation: (entries, previous) => {
      // The first list is already there. Only what comes later is news.
      if (!entries || !previous?.source) return { entries: [], turn: previous?.value.turn ?? 0 };
      const fresh = arrivals(previous.source, entries);
      return { entries: fresh, turn: previous.value.turn + (fresh.length ? 1 : 0) };
    },
  });
  protected readonly turn = computed(() => this.news().turn);
  protected readonly spoken = computed(() => {
    const { entries } = this.news();
    return entries.length ? this.words().arrived(entries.length, entries[0].title) : "";
  });
  private readonly panel = viewChild.required("panel", { read: ElementRef<HTMLElement> });

  constructor() {
    inject(PopoverInForm);
  }

  protected close() {
    this.panel().nativeElement.hidePopover();
  }

  protected toggled(event: Event) {
    const open = (event as ToggleEvent).newState === "open";
    this.opened.set(open);
    this.openChange.emit(open);
  }
}
