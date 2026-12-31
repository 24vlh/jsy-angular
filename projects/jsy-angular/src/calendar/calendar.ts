import { arrowLeftIcon, arrowRightIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectDrawNow } from "../draw-now";
import { focusShown } from "../focus-shown";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import type { JsyCalendarLabels } from "../labels";
import {
  type JsyChosenDays,
  type JsyDayMove,
  type JsyDayWords,
  monthOf,
  moveDay,
  placeInWeek,
  rangePart,
  weekStart,
  weeksOf,
  within,
} from "./calendar-state";
import { injectCalendarWords, injectDays } from "./day-words";
import { injectToday } from "./today";

const NOTHING: JsyChosenDays = { from: null, to: null };

/**
 * One month to choose from. A day stands in it as 2027-03-01, without a zone. The calendar says
 * which day somebody took, and the application decides what is chosen.
 */
@Component({
  selector: "jsy-calendar",
  imports: [JsyButton, JsyIcon],
  host: {
    class: "jsy-calendar",
    "[attr.role]": "label() ? 'group' : null",
    "[attr.aria-label]": "label()",
  },
  template: `
    <ng-content select=".jsy-calendar__presets"/>
    <div class="jsy-calendar__main">
      <div class="jsy-calendar__header">
        <strong class="jsy-calendar__title" aria-live="polite" [id]="id">{{ days.month(place()) }}</strong>
        <button jsyButton variant="quiet" type="button" class="jsy-button--icon" [attr.aria-label]="words().previous"
          [softDisabled]="first()" (click)="turnTo(-1)"><svg [jsyIcon]="backIcon"></svg></button>
        <button jsyButton variant="quiet" type="button" class="jsy-button--icon" [attr.aria-label]="words().next"
          [softDisabled]="last()" (click)="turnTo(1)"><svg [jsyIcon]="onIcon"></svg></button>
      </div>
      <table class="jsy-calendar__month" [attr.aria-labelledby]="id">
        <thead><tr>
          @for (name of names(); track $index) { <th scope="col" [attr.aria-label]="name[1]">{{ name[0] }}</th> }
        </tr></thead>
        @for (shown of [month()]; track shown) {
          <tbody [attr.data-jsy-turn]="turn()" (keydown)="walk($event)" (focusin)="enterDay($event)"
            (focusout)="inside.set(false)" (pointerover)="point($event)" (pointerleave)="pointed.set(null)">
            @for (week of weeks(); track $index) {
              <tr>
                @for (cell of week; track $index) {
                  @if (cell) {
                    <td [attr.data-jsy-range]="parts().get(cell.day)">
                      <button type="button" class="jsy-calendar__day" [attr.data-day]="cell.day" [tabIndex]="cell.day === place() ? 0 : -1"
                        [attr.aria-label]="cell.label" [attr.aria-pressed]="chosenDays().has(cell.day)"
                        [attr.aria-current]="cell.day === today() ? 'date' : null" [attr.aria-disabled]="cell.fault ? 'true' : null"
                        (click)="take(cell.day)">
                        @if (cell.fault) { <s>{{ cell.number }}</s> } @else { {{ cell.number }} }
                        @if (cell.mark) { <span class="jsy-calendar__mark"></span> }
                      </button>
                    </td>
                  } @else { <td></td> }
                }
              </tr>
            }
          </tbody>
        }
      </table>
      <div class="jsy-calendar__footer">
        <span aria-hidden="true">{{ about() ?? summary() }}</span>
        <output class="jsy-sr-only">{{ note() }}</output>
        <ng-content/>
      </div>
    </div>
  `,
})
export class JsyCalendar {
  protected readonly backIcon: JsyIconData = arrowLeftIcon;
  protected readonly onIcon: JsyIconData = arrowRightIcon;
  /** Name it when it stands in the page. A dialog around it has a name already. */
  readonly label = input<string | null>(null);
  /** One day, or a period. While its last day is null, the calendar shows what would be chosen. */
  readonly chosen = input<string | JsyChosenDays | null>(null);
  /** The first and the last day that can be chosen. */
  readonly earliest = input<string>();
  readonly latest = input<string>();
  /** Says why a day cannot be chosen, such as "Closed on Mondays". */
  readonly closed = input<JsyDayWords | null>(null);
  /** Says what happens on a day. The day gets a mark and the words. */
  readonly mark = input<JsyDayWords | null>(null);
  /** A sentence below the month. Without it the chosen day stands there. */
  readonly note = input<string | null>(null);
  readonly labels = input<Partial<JsyCalendarLabels>>({});
  /** Somebody took this day. */
  readonly dayRequested = output<string>();
  /** The month that is shown, such as 2027-03, also the first one. Load what `mark` needs. */
  readonly monthShown = output<string>();

  protected readonly words = injectCalendarWords(this.labels);
  protected readonly days = injectDays(this.words);
  protected readonly today = injectToday();
  protected readonly id = uniqueId("month");
  protected readonly inside = signal(false);
  protected readonly pointed = signal<string | null>(null);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly drawNow = injectDrawNow();
  private readonly start = weekStart(this.days.locale);
  private readonly limits = computed(() => ({
    min: this.earliest(),
    max: this.latest(),
    closed: this.closed(),
  }));
  private readonly range = computed<JsyChosenDays>(() => {
    const chosen = this.chosen();
    return typeof chosen === "string" ? { from: chosen, to: chosen } : (chosen ?? NOTHING);
  });
  /** The day where the arrow keys start. It decides which month is shown. */
  protected readonly place = linkedSignal<
    {
      readonly range: JsyChosenDays;
      readonly limits: { readonly min?: string; readonly max?: string };
    },
    string
  >({
    source: () => ({ range: this.range(), limits: this.limits() }),
    computation: ({ range: { from, to }, limits }, last) => {
      const known = last && (last.value === from || last.value === to) ? last.value : (to ?? from);
      return within(known ?? last?.value ?? untracked(this.today), limits);
    },
  });
  protected readonly month = computed(() => monthOf(this.place()));
  protected readonly turn = linkedSignal<string, "back" | "forward" | null>({
    source: this.month,
    computation: (month, last) => (last ? (month < last.source ? "back" : "forward") : null),
  });
  protected readonly first = computed(() => this.month() <= monthOf(this.earliest() ?? ""));
  protected readonly last = computed(() => {
    const latest = this.latest();
    return !!latest && this.month() >= monthOf(latest);
  });
  protected readonly names = computed(() =>
    weeksOf("2027-08", this.start)[1].map((day) => this.days.weekday(day ?? "")),
  );
  protected readonly weeks = computed(() => {
    const [limits, mark] = [this.limits(), this.mark()];
    const digits = new Intl.NumberFormat(this.days.locale);
    return weeksOf(this.month(), this.start).map((week) =>
      week.map((day) => {
        if (!day) return null;
        const fault = this.days.fault(day, limits)?.message ?? null;
        const words = mark?.(day) || null;
        const label = [this.days.full(day), fault, words].filter(Boolean).join(", ");
        return { day, number: digits.format(Number(day.slice(8))), label, fault, mark: words };
      }),
    );
  });
  protected readonly parts = computed(() => {
    const [range, pointed] = [this.range(), this.pointed() ?? this.place()];
    const days = this.weeks().flat();
    return new Map(days.map((cell) => [cell?.day, cell && rangePart(cell.day, range, pointed)]));
  });
  protected readonly chosenDays = computed(() => {
    const { from, to } = this.range();
    const end = to ?? from;
    const days = this.weeks().flat();
    return new Set(
      days.flatMap((cell) => {
        return cell && from && end && cell.day >= from && cell.day <= end ? [cell.day] : [];
      }),
    );
  });
  /** What a mark or a struck day means, for whoever points at it or stands on it. */
  protected readonly about = computed(() => {
    const day = this.pointed() ?? (this.inside() ? this.place() : null);
    const cell = this.weeks()
      .flat()
      .find((one) => one && one.day === day);
    const words = [cell?.fault, cell?.mark].filter(Boolean).join(" ");
    return cell && words ? this.words().about(this.days.spoken(cell.day), words) : null;
  });
  protected readonly summary = computed(() => {
    const { from } = this.range();
    return this.note() ?? (from ? this.days.full(from) : this.words().day);
  });

  constructor() {
    afterRenderEffect(() => {
      const month = this.month();
      untracked(() => this.monthShown.emit(month));
    });
  }

  /** Moves the focus to the day where the person is. */
  focus() {
    untracked(() => {
      afterNextRender(
        () => focusShown(this.host.querySelector<HTMLElement>(`[data-day="${this.place()}"]`)),
        { injector: this.injector },
      );
    });
  }

  protected turnTo(months: number) {
    this.go({ months });
  }

  protected take(day: string) {
    this.place.set(day);
    this.pointed.set(null);
    // Not every browser gives the focus to a button that is pressed.
    this.focus();
    if (!this.days.fault(day, this.limits())) this.dayRequested.emit(day);
  }

  protected enterDay(event: FocusEvent) {
    this.inside.set(true);
    const day = dayAt(event);
    if (day) this.place.set(day);
  }

  protected point(event: PointerEvent) {
    this.pointed.set(dayAt(event));
  }

  protected walk(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = this.host.matches(":dir(rtl)") ? -1 : 1;
    const at = placeInWeek(this.place(), this.start);
    const far = event.shiftKey ? "years" : "months";
    const moves: Readonly<Record<string, JsyDayMove>> = {
      ArrowRight: { days: step },
      ArrowLeft: { days: -step },
      ArrowDown: { days: 7 },
      ArrowUp: { days: -7 },
      Home: { days: -at },
      End: { days: 6 - at },
      PageDown: { [far]: 1 },
      PageUp: { [far]: -1 },
    };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    this.pointed.set(null);
    this.go(moves[event.key]);
    this.focus();
    // Enter takes the day that has the focus, so the focus may not come later than the next key.
    this.drawNow();
  }

  private go(move: JsyDayMove) {
    this.place.set(within(moveDay(this.place(), move), this.limits()));
  }
}

const dayAt = (event: Event) =>
  (event.target as Element).closest("[data-day]")?.getAttribute("data-day") ?? null;
