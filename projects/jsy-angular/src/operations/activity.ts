import { activityIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  effect,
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
import { counted } from "../amounts";
import { JsyLoadMore, type JsyLoadMoreState } from "../find/load-more";
import { injectZone } from "../format-options";
import { uniqueId } from "../ids";
import { injectLabels, type JsyActivityLabels, type JsyLoadMoreLabels } from "../labels";
import { injectLinkFollower } from "../links";
import { JsyAvatar } from "../person";
import { scroller } from "../scroller";
import { JsyTime } from "../time";
import { untilQuarter } from "../time-state";
import {
  activityDays,
  type JsyActivityEntry,
  newerThan,
  sentence,
  shownChange,
} from "./activity-state";

/** So many changes of one entry are read at once. More of them open on demand. */
const OPEN = 2;

/**
 * Who changed what and when, newest first and by day. A new entry never moves the ones that
 * somebody reads, and earlier ones come at the end.
 */
@Component({
  selector: "jsy-activity",
  imports: [JsyAvatar, JsyLoadMore, JsyTime, NgTemplateOutlet],
  host: { class: "jsy-stack" },
  template: `
    <div #list class="jsy-activity">
      @for (day of days(); track day.key) {
        <h3 class="jsy-activity__day" [id]="id + '-' + day.key" [attr.aria-level]="headingLevel()">{{ day.label }}</h3>
        <ol class="jsy-activity__list" [attr.aria-labelledby]="id + '-' + day.key">
          @for (entry of day.entries; track entry.id) {
            <li class="jsy-activity__entry">
              <jsy-avatar size="small" [person]="entry.person" [icon]="entry.icon">{{ entry.known ? "" : "?" }}</jsy-avatar>
              <p class="jsy-activity__what"><strong>{{ entry.name }}</strong>
                @if (entry.icon) {&ngsp;<small>({{ words().program }})</small>}
                @for (part of entry.parts; track $index) {
                  @if (part.gap) {&ngsp;}
                  @if (part.href; as address) {<a class="jsy-link" [href]="address" (click)="follow($event)">{{ part.label }}</a>}
                  @else {{{ part.label }}}
                }
              </p>
              <time class="jsy-activity__time" show="clock" [jsyTime]="entry.time" [timeZone]="zone()"></time>
              @if (entry.problem; as problem) { <p class="jsy-status jsy-status--negative">{{ problem }}</p> }
              @if (entry.changes.length > open) {
                <details class="jsy-disclosure jsy-disclosure--quiet">
                  <summary>{{ words().changes(entry.changes.length) }}</summary>
                  <div class="jsy-disclosure__body">
                    <ng-container [ngTemplateOutlet]="changes" [ngTemplateOutletContext]="{ $implicit: entry }"/>
                  </div>
                </details>
              } @else if (entry.changes.length) {
                <ng-container [ngTemplateOutlet]="changes" [ngTemplateOutletContext]="{ $implicit: entry }"/>
              }
            </li>
          }
        </ol>
      } @empty {
        <p>{{ words().none }}</p>
      }
    </div>
    <ng-template #changes let-entry>
      <dl class="jsy-change">
        @for (change of changesOf(entry); track $index) {
          <div><dt>{{ change.label }}</dt><dd>
            @switch (change.kind) {
              @case ("secret") {{{ words().secret }}}
              @case ("value") {{{ change.value }}}
              @case ("changed") {<del>{{ change.before || words().blank }}</del>&ngsp;<ins>{{ change.after || words().blank }}</ins>}
              @case ("added") {<ins>{{ change.after || words().blank }}</ins>&ngsp;<small>{{ words().added }}</small>}
              @case ("removed") {<del>{{ change.before || words().blank }}</del>&ngsp;<small>{{ words().removed }}</small>}
              @default {{{ words().changed }}}
            }
          </dd></div>
        }
      </dl>
    </ng-template>
    @if (paged()) {
      <jsy-load-more [list]="older" [shown]="count()" [more]="more()" [state]="state()" [automatic]="automatic()"
        [labels]="loading()" (requested)="earlierRequested.emit()"/>
    }
    <output class="jsy-sr-only">{{ spoken() }}</output>
  `,
})
export class JsyActivity {
  /** In any order. They are shown newest first. */
  readonly entries = input.required<readonly JsyActivityEntry[]>();
  /** The level of the headings with the days. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** Decides where a day begins. By default the zone of the application, or of the reader. */
  readonly timeZone = input<string>();
  /** There are earlier entries. */
  readonly more = input(false, { transform: booleanAttribute });
  /** How the earlier entries are doing. */
  readonly state = input<JsyLoadMoreState>("ready");
  /** Also ask for earlier entries near the end. After two times it waits for a press. */
  readonly automatic = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyActivityLabels>>({});
  readonly earlierRequested = output<void>();

  protected readonly words = injectLabels(
    "activity",
    {
      unknown: "Unknown person",
      program: "program",
      changes: (count) => `${counted(count)} changes`,
      secret: "changed, not shown",
      added: "added",
      removed: "removed",
      changed: "changed",
      blank: "empty",
      undated: "Without a time",
      none: "No entries",
      fresh: (count) => (count === 1 ? "1 new entry" : `${counted(count)} new entries`),
      earlier: "Show earlier entries",
      failed: "The earlier entries did not arrive. The ones above are complete.",
    },
    this.labels,
  );
  protected readonly loading = computed<Partial<JsyLoadMoreLabels>>(() => {
    const { earlier, failed } = this.words();
    return { more: earlier, failed };
  });

  protected readonly id = uniqueId("jsy-activity");
  protected readonly open = OPEN;
  protected readonly follow = injectLinkFollower();
  private readonly locale = inject(LOCALE_ID);
  private readonly place = injectZone();
  protected readonly zone = computed(() => this.timeZone() ?? this.place());
  // A server does not know when the page is read, so its days have their dates.
  private readonly now = signal<number | null>(null);

  protected readonly days = computed(() => {
    const { unknown, undated } = this.words();
    const days = activityDays(this.entries(), this.now(), this.locale, this.zone(), undated);
    return days.map((day) => ({
      ...day,
      entries: day.entries.map((entry) => {
        const { id, time, by, what, changes = [], problem } = entry;
        const program = by && "program" in by ? by : null;
        const person = by && !("program" in by) ? by : { name: program?.program ?? "" };
        const name = person.name || unknown;
        const icon = program && (program.icon ?? activityIcon);
        return {
          ...{ id, time, changes, problem, person, icon, name },
          known: !!by,
          parts: sentence(what),
        };
      }),
    }));
  });
  private readonly shown = computed(() => this.days().flatMap(({ entries }) => entries));

  /** The newest entry at the beginning. What comes before it arrived meanwhile. */
  private readonly newest = linkedSignal<readonly { readonly id: string }[], string | null>({
    source: this.shown,
    computation: (shown, last) =>
      shown.some(({ id }) => id === last?.value) ? (last?.value ?? null) : (shown[0]?.id ?? null),
  });
  private readonly newer = computed(() => newerThan(this.shown(), this.newest()));
  protected readonly count = computed(() => this.shown().length - this.newer());
  /** The control for more stays until the focus has left its button. */
  protected readonly paged = linkedSignal<boolean, boolean>({
    source: this.more,
    computation: (more, last) => more || !!last?.value,
  });
  protected readonly spoken = signal("");
  private readonly seen = new Set<string>();

  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");
  /** The first entry that somebody can read, and how many stand before it. */
  private kept: { readonly row: Element; readonly before: number; readonly top: number } | null =
    null;

  constructor() {
    afterRenderEffect((cleanup) => {
      if (this.now() === null) this.now.set(Date.now());
      const timer = setTimeout(() => this.now.set(Date.now()), untilQuarter(Date.now()));
      cleanup(() => clearTimeout(timer));
    });
    // An effect of a component comes before its page changes, so the old places still count.
    effect(() => {
      this.shown();
      untracked(() => this.keep());
    });
    afterRenderEffect(() => {
      const shown = this.shown();
      untracked(() => {
        this.stay();
        this.tell(shown);
      });
    });
  }

  protected changesOf(entry: Pick<JsyActivityEntry, "changes">) {
    return (entry.changes ?? []).map(shownChange);
  }

  protected readonly older = () => this.rows().slice(this.newer());

  private rows() {
    return Array.from(this.list().nativeElement.querySelectorAll(".jsy-activity__entry"));
  }

  /** Before the page changes: nothing has to stay while the beginning of the history is in view. */
  private keep() {
    this.kept = null;
    if (this.now() === null) return;
    const list = this.list().nativeElement;
    const area = scroller(list);
    const edge =
      !area || area === list.ownerDocument.scrollingElement ? 0 : area.getBoundingClientRect().top;
    if (list.getBoundingClientRect().top >= edge) return;
    const rows = this.rows();
    const before = rows.findIndex((row) => row.getBoundingClientRect().bottom > edge);
    if (before >= 0)
      this.kept = { row: rows[before], before, top: rows[before].getBoundingClientRect().top };
  }

  /** Not every browser keeps the place by itself when something comes before it. */
  private stay() {
    const { kept } = this;
    this.kept = null;
    if (!kept?.row.isConnected || this.rows().indexOf(kept.row) === kept.before) return;
    const moved = kept.row.getBoundingClientRect().top - kept.top;
    if (Math.abs(moved) >= 1)
      scroller(this.list().nativeElement)?.scrollBy({ top: moved, behavior: "instant" });
  }

  private tell(shown: readonly { readonly id: string }[]) {
    const first = !this.seen.size;
    const fresh = shown.slice(0, this.newer()).filter(({ id }) => !this.seen.has(id));
    for (const { id } of shown) this.seen.add(id);
    if (!first && fresh.length) this.spoken.set(this.words().fresh(fresh.length));
  }
}
