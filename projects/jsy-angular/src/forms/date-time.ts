import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  LOCALE_ID,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { injectZone } from "../format-options";
import { injectLabels, type JsyDateTimeLabels } from "../labels";
import { dateText } from "../time-state";
import { dateTimeFault, momentIn, splitLocal } from "./date-time-state";
import { JsyField, JsyFieldControl } from "./field";
import type { JsyFieldError } from "./field-state";
import { halfTyped, lookAtTyped, writeTyped } from "./half-typed";
import { JsyValueControl } from "./value-control";

/** What the two fields hold now. An empty part is null. */
export interface JsyDateTimeParts {
  readonly date: string | null;
  readonly time: string | null;
}

/** An error of the application can name the half that it is about. Without a name it is the date. */
export interface JsyDateTimeError extends JsyFieldError {
  readonly part?: "date" | "time";
}

/**
 * A day and a clock time in the pickers of the browser. The value is local, such as
 * 2027-03-01T09:00, and null until both parts are there. Where the time may stay open, the day
 * alone is a value too, such as 2027-03-01. Name a time zone when it matters.
 */
@Component({
  selector: "jsy-date-time",
  imports: [JsyField, JsyFieldControl],
  template: `
    <div class="jsy-field">
      <div class="jsy-date-time" role="group" [attr.aria-label]="label()" [attr.data-jsy-state]="open() ? 'open' : null"
        [attr.aria-describedby]="description()">
        <jsy-field [controlId]="controlId()" [label]="words().date" [warning]="warning()" [error]="error()"
          [errors]="failingAt().date" [touched]="true" [optional]="optional()">
          <input jsyFieldControl #day type="date" class="jsy-text-input" [attr.min]="first().date" [attr.max]="last().date"
            [attr.name]="name() ? name() + '-date' : null" [required]="required()" [disabled]="disabled()"
            [readOnly]="readonly()" (input)="changed()" (keydown.enter)="look($event)" (blur)="leavePart($event)">
        </jsy-field>
        <jsy-field [controlId]="controlId() + '-time'" [label]="words().time" [error]="timeError()"
          [errors]="failingAt().time" [touched]="true" [hint]="timeOptional() ? words().open : null">
          <input jsyFieldControl #clock type="time" class="jsy-text-input" [attr.step]="step()"
            [attr.min]="minTime()" [attr.max]="maxTime()"
            [attr.name]="name() ? name() + '-time' : null" [required]="required() && !timeOptional()" [disabled]="disabled()"
            [readOnly]="readonly()" (input)="changed()" (keydown.enter)="look($event)" (blur)="leavePart($event)">
        </jsy-field>
      </div>
      @if (hint(); as hint) { <p class="jsy-field__hint" [id]="controlId() + '-note'">{{ hint }}</p> }
      @if (zoneNote(); as note) { <p class="jsy-field__hint" [id]="controlId() + '-zone'">{{ note }}</p> }
    </div>
  `,
})
export class JsyDateTime extends JsyValueControl {
  readonly value = model<string | null>(null);
  /** Earliest and latest local value, such as 2027-03-01T09:00, or a day alone. */
  readonly earliest = input<string>();
  readonly latest = input<string>();
  /** The hours that hold on every day, such as 09:00 and 17:00. From 22:00 to 06:00 is a night. */
  readonly minTime = input<string>();
  readonly maxTime = input<string>();
  /** The day alone is a complete entry. The control says that an empty time is an open one. */
  readonly timeOptional = input(false, { transform: booleanAttribute });
  /** What is wrong with the time. "error" stands at the date. */
  readonly timeError = input<string | null>(null);
  /** Seconds between two offered times. */
  readonly step = input<number | null>(null);
  /**
   * The zone the time counts in, such as Europe/Helsinki. It is shown with the time for the reader.
   * By default the zone of the application, which is shown only to a reader whose clock differs.
   */
  readonly timeZone = input<string>();
  readonly labels = input<Partial<JsyDateTimeLabels>>({});
  readonly partsChange = output<JsyDateTimeParts>();

  protected readonly words = injectLabels(
    "dateTime",
    {
      date: "Date",
      time: "Time",
      incomplete: "Fill in both the date and the time.",
      open: "Leave it empty while the time is open.",
      dateMissing: "Fill in the date too.",
      timeUnfinished: "Finish the time or leave it empty.",
      hours: (from, to) => {
        if (from && to) return `Choose a time from ${from} to ${to}.`;
        return from ? `Choose ${from} or later.` : `Choose ${to} or earlier.`;
      },
      earliest: (limit) => `Choose ${limit} or later.`,
      latest: (limit) => `Choose ${limit} or earlier.`,
    },
    this.labels,
  );
  protected readonly first = computed(() => splitLocal(this.earliest() ?? null));
  protected readonly last = computed(() => splitLocal(this.latest() ?? null));
  protected readonly open = computed(() => {
    const { date, time } = splitLocal(this.value());
    return this.timeOptional() && !!date && !time;
  });
  protected readonly failingAt = computed(() => {
    const errors: readonly JsyDateTimeError[] = this.failing();
    const time = errors.filter(({ part }) => part === "time");
    return { date: errors.filter(({ part }) => part !== "time"), time };
  });
  protected readonly description = computed(
    () =>
      [this.hint() && `${this.controlId()}-note`, this.zoneNote() && `${this.controlId()}-zone`]
        .filter(Boolean)
        .join(" ") || null,
  );
  private readonly locale = inject(LOCALE_ID);
  private readonly place = injectZone();
  // The server does not know the zone of the reader.
  private readonly home = signal<string | null>(null);
  protected readonly zoneNote = computed(() => {
    const own = this.timeZone();
    const timeZone = own ?? this.place();
    const home = this.home();
    if (!timeZone || (!own && !home)) return null;
    const value = this.value();
    const moment = value ? momentIn(value, timeZone) : null;
    const show = (zone: string) =>
      dateText(
        new Intl.DateTimeFormat(this.locale, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: zone,
        }),
        moment ?? new Date(),
      );
    const there = show(timeZone);
    const here = home ? show(home) : there;
    // The zone of the application needs a word only where the clock of the reader differs.
    if (!own && here === there) return null;
    if (!moment) return timeZone;
    return here === there ? `${there}, ${timeZone}` : `${there}, ${timeZone} · ${here}, ${home}`;
  });
  private readonly day = viewChild.required<ElementRef<HTMLInputElement>>("day");
  private readonly clock = viewChild.required<ElementRef<HTMLInputElement>>("clock");
  private own: string | null | undefined;
  private half = false;

  constructor() {
    super();
    afterRenderEffect(() => {
      this.home.set(Intl.DateTimeFormat().resolvedOptions().timeZone);
    });
    afterRenderEffect(() => {
      const value = this.value();
      if (value !== this.own) this.write(value);
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => {
      const wrong: JsyDateTimeError | undefined =
        this.unread() ?? this.errors()[0] ?? this.broken()[0];
      const late = wrong ? wrong.part === "time" : !!this.timeError();
      const clock = late && !this.error();
      (clock ? this.clock() : this.day()).nativeElement.focus(options);
    });
  }

  reset() {
    untracked(() => {
      this.restart();
      this.write(this.value());
    });
  }

  read(): JsyDateTimeParts {
    return {
      date: this.day().nativeElement.value || null,
      time: this.clock().nativeElement.value || null,
    };
  }

  protected override broken(): readonly JsyDateTimeError[] {
    const value = this.value();
    if (!value) return this.required() ? [{ kind: "required" }] : [];
    const words = this.words();
    const { date, time } = splitLocal(value);
    // The application can hand in a day alone too.
    if (date && !time && !this.timeOptional())
      return [{ kind: "incomplete", part: "time", message: words.incomplete }];
    const [min, max] = [this.earliest(), this.latest()];
    const [minTime, maxTime] = [this.minTime(), this.maxTime()];
    const fault = dateTimeFault(value, { min, max, minTime, maxTime });
    if (!fault) return [];
    const { part, limit } = fault;
    const message = {
      min: () => words.earliest(this.spoken(min ?? "")),
      max: () => words.latest(this.spoken(max ?? "")),
      hours: () => words.hours(this.clockText(minTime), this.clockText(maxTime)),
    }[limit]();
    return [{ kind: limit, part, message }];
  }

  // A local value has no zone, so it is read and written in the same one.
  private spoken(limit: string) {
    const { date, time } = splitLocal(limit);
    const moment = momentIn(`${date}T${time ?? "00:00"}`, "UTC");
    const timeStyle = time ? "short" : undefined;
    const format = { dateStyle: "medium", timeStyle, timeZone: "UTC" } as const;
    return moment ? dateText(new Intl.DateTimeFormat(this.locale, format), moment) : limit;
  }

  private clockText(time: string | undefined) {
    const moment = time ? momentIn(`2027-01-01T${time}`, "UTC") : null;
    const format = { timeStyle: "short", timeZone: "UTC" } as const;
    return moment ? dateText(new Intl.DateTimeFormat(this.locale, format), moment) : (time ?? null);
  }

  private write(value: string | null) {
    this.own = value;
    this.half = false;
    this.unread.set(null);
    const { date, time } = splitLocal(value);
    writeTyped(this.day(), date);
    writeTyped(this.clock(), time);
  }

  protected changed() {
    const parts = this.read();
    const { date, time } = parts;
    const problem = this.problem(parts);
    this.half = this.halfTyped();
    this.own = date && !problem ? (time ? `${date}T${time}` : date) : null;
    this.unread.set(problem);
    this.value.set(this.own);
    this.partsChange.emit(parts);
  }

  private halfTyped() {
    return halfTyped(this.day()) || halfTyped(this.clock());
  }

  // A browser reports no input while an entry is half typed, because the field stays empty for it.
  // Without a second look a time that somebody began would pass as an open one.
  protected settle() {
    if (this.halfTyped() !== this.half) this.changed();
  }

  // Enter sends a form before anybody leaves the field.
  protected look(event: Event) {
    lookAtTyped(event);
    this.settle();
  }

  // One part alone would look like an empty field to the form.
  private problem({ date, time }: JsyDateTimeParts): JsyDateTimeError | null {
    const words = this.words();
    const open = this.timeOptional();
    const at = (part: "date" | "time", message: string) => ({ kind: "incomplete", part, message });
    if (halfTyped(this.day()) || (!date && time))
      return at("date", open ? words.dateMissing : words.incomplete);
    if (halfTyped(this.clock())) return at("time", open ? words.timeUnfinished : words.incomplete);
    return date && !time && !open ? at("time", words.incomplete) : null;
  }

  // The two fields are one control. Moving between them is not leaving.
  protected leavePart(event: FocusEvent) {
    this.settle();
    const fields = [this.day().nativeElement, this.clock().nativeElement];
    if (!fields.includes(event.relatedTarget as HTMLInputElement)) this.leave();
  }
}
