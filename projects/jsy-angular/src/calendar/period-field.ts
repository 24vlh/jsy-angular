import { calendarIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyFieldGroup } from "../forms/field-group";
import type { JsyFieldError } from "../forms/field-state";
import { halfTyped, lookAtTyped, writeTyped } from "../forms/half-typed";
import { JsyValueControl } from "../forms/value-control";
import { JsyIcon, type JsyIconData } from "../icon";
import type { JsyCalendarLabels } from "../labels";
import { JsyPopover } from "../popover";
import { JsyCalendar } from "./calendar";
import {
  insideLimits,
  type JsyChosenDays,
  type JsyDayWords,
  type JsyPeriod,
  type JsyReadyPeriod,
  moveDay,
  nextChoice,
  periodDays,
} from "./calendar-state";
import { injectCalendarWords, injectDays } from "./day-words";
import { injectToday } from "./today";

/** An error of the application can name the day that it is about. Without a name it is the first one. */
export interface JsyPeriodError extends JsyFieldError {
  readonly part?: "first" | "last";
}

const NOTHING: JsyChosenDays = { from: null, to: null };
const same = (a: JsyChosenDays | null, b: JsyChosenDays | null) =>
  a?.from === b?.from && a?.to === b?.to;

/**
 * From one day to another, typed, chosen in a month or taken from the ready periods. Both days
 * belong to it. The value is null until both are there.
 */
@Component({
  selector: "jsy-period-field",
  imports: [JsyButton, JsyCalendar, JsyFieldGroup, JsyIcon, JsyPopover],
  template: `
    <fieldset #group jsyFieldGroup [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()"
      [error]="error()" [errors]="failing()" [touched]="true" [optional]="optional()">
      <div #box class="jsy-cluster jsy-cluster--bottom" (focusout)="leaving($event)">
        <label class="jsy-field"><span class="jsy-field__label">{{ words().first }}</span>
          <input #first type="date" class="jsy-text-input" [id]="controlId() + '-first'" [attr.min]="earliest()" [attr.max]="latest()"
            [attr.name]="name() ? name() + '-from' : null" [required]="required()" [disabled]="disabled()" [readOnly]="readonly()"
            [attr.aria-invalid]="wrong() === 'first' ? 'true' : null" [attr.aria-describedby]="wrong() === 'first' ? group.errorId() : null"
            (input)="changed()" (keydown.enter)="look($event)" (blur)="settle()"></label>
        <label class="jsy-field"><span class="jsy-field__label">{{ words().last }}</span>
          <input #last type="date" class="jsy-text-input" [id]="controlId() + '-last'" [attr.min]="earliest()" [attr.max]="latest()"
            [attr.name]="name() ? name() + '-to' : null" [required]="required()" [disabled]="disabled()" [readOnly]="readonly()"
            [attr.aria-invalid]="wrong() === 'last' ? 'true' : null" [attr.aria-describedby]="wrong() === 'last' ? group.errorId() : null"
            (input)="changed()" (keydown.enter)="look($event)" (blur)="settle()"></label>
        @if (!disabled() && !readonly()) {
          <button jsyButton [jsyPopover]="panel" [jsyPopoverLabel]="words().days" (openChange)="turned($event)">
            <svg [jsyIcon]="icon"></svg> {{ words().open }}</button>
        }
      </div>
      <output [attr.aria-live]="open() ? 'off' : null">{{ complete() }}</output>
    </fieldset>
    <ng-template #panel>
      <jsy-calendar [chosen]="chosen()" [note]="summary()" [earliest]="earliest()" [latest]="latest()" [closed]="closed()" [mark]="mark()"
        [labels]="labels()" (dayRequested)="choose($event)" (monthShown)="monthShown.emit($event)">
        @if (offers().length) {
          <div class="jsy-calendar__presets" role="group" [attr.aria-label]="words().ready">
            @for (offer of offers(); track offer.name) {
              <button jsyButton variant="quiet" type="button" class="jsy-button--start" [disabled]="!offer.period"
                [attr.aria-pressed]="offer.chosen" (click)="take(offer.period)">{{ offer.name }}</button>
            }
          </div>
        }
        <button jsyButton type="button" (click)="close()">{{ words().done }}</button>
      </jsy-calendar>
    </ng-template>
  `,
})
export class JsyPeriodField extends JsyValueControl {
  protected readonly icon: JsyIconData = calendarIcon;
  readonly value = model<JsyPeriod | null>(null);
  /** The first and the last day that can be chosen, such as 2027-03-01. */
  readonly earliest = input<string>();
  readonly latest = input<string>();
  /** Says why a period cannot begin or end on a day. */
  readonly closed = input<JsyDayWords | null>(null);
  /** Says what happens on a day. */
  readonly mark = input<JsyDayWords | null>(null);
  /**
   * The periods to take with one press. Without them the field offers today, the last 7 and 30 days,
   * this month and the last one. An empty list offers none. What lies outside the limits is left out.
   */
  readonly ready = input<readonly JsyReadyPeriod[] | null>(null);
  readonly labels = input<Partial<JsyCalendarLabels>>({});
  /** The month that the open calendar shows, such as 2027-03. Load what `mark` needs. */
  readonly monthShown = output<string>();

  protected readonly words = injectCalendarWords(this.labels);
  private readonly days = injectDays(this.words);
  private readonly today = injectToday();
  private readonly limits = computed(() => ({
    min: this.earliest(),
    max: this.latest(),
    closed: this.closed(),
  }));
  private readonly box = viewChild.required<ElementRef<HTMLElement>>("box");
  private readonly first = viewChild.required<ElementRef<HTMLInputElement>>("first");
  private readonly last = viewChild.required<ElementRef<HTMLInputElement>>("last");
  private readonly popover = viewChild(JsyPopover);
  private readonly calendar = viewChild(JsyCalendar);
  protected readonly open = signal(false);
  /** Also half of a period, which is no value yet. */
  protected readonly chosen = signal<JsyChosenDays>(NOTHING);
  protected readonly wrong = computed(() => {
    const errors: readonly JsyPeriodError[] = this.failing();
    return errors.length ? (errors[0].part ?? "first") : null;
  });
  protected readonly complete = computed(() => {
    const value = this.value();
    if (!value) return "";
    const { from, to } = value;
    return this.words().period(this.days.spoken(from), this.days.spoken(to), periodDays(value));
  });
  protected readonly summary = computed(() => {
    const { chooseFirst, chooseLast } = this.words();
    return this.complete() || (this.chosen().from ? chooseLast : chooseFirst);
  });
  protected readonly offers = computed(() => {
    const [today, value, limits] = [this.today(), this.value(), this.limits()];
    return (this.ready() ?? this.usual()).map(({ name, period }) => {
      const inside = insideLimits(period(today), limits);
      return { name, period: inside, chosen: !!inside && same(inside, value) };
    });
  });
  private readonly usual = computed<readonly JsyReadyPeriod[]>(() => {
    const words = this.words();
    const month = (day: string) => `${day.slice(0, 7)}-01`;
    return [
      { name: words.today, period: (to) => ({ from: to, to }) },
      { name: words.last7, period: (to) => ({ from: moveDay(to, { days: -6 }), to }) },
      { name: words.last30, period: (to) => ({ from: moveDay(to, { days: -29 }), to }) },
      { name: words.thisMonth, period: (to) => ({ from: month(to), to }) },
      {
        name: words.lastMonth,
        period: (today) => {
          const to = moveDay(month(today), { days: -1 });
          return { from: month(to), to };
        },
      },
    ];
  });
  private own: JsyPeriod | null | undefined;
  private half = false;

  constructor() {
    super();
    afterRenderEffect(() => {
      const value = this.value();
      if (this.own === undefined || !same(value, this.own)) untracked(() => this.write(value));
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => {
      const wrong: JsyPeriodError | undefined =
        this.unread() ?? this.errors()[0] ?? this.broken()[0];
      (wrong?.part === "last" ? this.last() : this.first()).nativeElement.focus(options);
    });
  }

  reset() {
    untracked(() => {
      this.restart();
      this.write(this.value());
    });
  }

  protected override broken(): readonly JsyPeriodError[] {
    const value = this.value();
    if (!value) return this.required() ? [{ kind: "required" }] : [];
    const at = (part: "first" | "last", day: string) => {
      const fault = this.days.fault(day, this.limits());
      return fault ? [{ ...fault, part }] : [];
    };
    return [...at("first", value.from), ...at("last", value.to)].slice(0, 1);
  }

  private write(value: JsyChosenDays | null) {
    writeTyped(this.first(), value?.from);
    writeTyped(this.last(), value?.to);
    this.half = false;
    this.unread.set(null);
    this.chosen.set(value ?? NOTHING);
    this.own = value?.from && value.to ? { from: value.from, to: value.to } : null;
  }

  protected choose(day: string) {
    this.enter(nextChoice(this.chosen(), day));
  }

  protected take(period: JsyPeriod | null) {
    if (period) this.enter(period);
  }

  private enter(days: JsyChosenDays) {
    this.write(days);
    this.accept(days);
  }

  protected changed() {
    this.half = this.halfTyped();
    this.accept({
      from: this.first().nativeElement.value || null,
      to: this.last().nativeElement.value || null,
    });
  }

  private accept(days: JsyChosenDays) {
    const { from, to } = days;
    const problem = this.problem(days);
    this.chosen.set(days);
    this.unread.set(problem);
    this.own = from && to && !problem ? { from, to } : null;
    this.value.set(this.own);
  }

  // Half a period would look like an empty field to the form.
  private problem({ from, to }: JsyChosenDays): JsyPeriodError | null {
    const { unfinished, incomplete, order } = this.words();
    const at = (part: "first" | "last", message: string) => ({ kind: "incomplete", part, message });
    if (halfTyped(this.first())) return at("first", unfinished);
    if (halfTyped(this.last())) return at("last", unfinished);
    if (!from !== !to) return at(from ? "last" : "first", incomplete);
    return from && to && to < from ? { kind: "order", part: "last", message: order } : null;
  }

  private halfTyped() {
    return halfTyped(this.first()) || halfTyped(this.last());
  }

  // A browser reports no input while a date is half typed.
  protected settle() {
    if (this.halfTyped() !== this.half) this.changed();
  }

  // Enter sends a form before anybody leaves the field.
  protected look(event: Event) {
    lookAtTyped(event);
    this.settle();
  }

  protected close() {
    this.popover()?.close();
  }

  protected turned(open: boolean) {
    this.open.set(open);
    if (open) this.calendar()?.focus();
    else if (!this.holds(this.box().nativeElement.ownerDocument.activeElement)) this.leave();
  }

  protected leaving(event: FocusEvent) {
    if (!this.open() && !this.holds(event.relatedTarget)) this.leave();
  }

  // Both fields and the calendar are one control. Moving between them is not leaving.
  private holds(target: EventTarget | null) {
    return this.box().nativeElement.contains(target as Node | null);
  }
}
