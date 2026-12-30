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
import { JsyField, JsyFieldControl } from "../forms/field";
import { halfTyped, lookAtTyped, writeTyped } from "../forms/half-typed";
import { JsyValueControl } from "../forms/value-control";
import { JsyIcon, type JsyIconData } from "../icon";
import type { JsyCalendarLabels } from "../labels";
import { JsyPopover } from "../popover";
import { JsyCalendar } from "./calendar";
import type { JsyDayWords } from "./calendar-state";
import { injectCalendarWords, injectDays } from "./day-words";

/** A day, typed or chosen in a month. The value is a plain day such as 2027-03-01, without a zone. */
@Component({
  selector: "jsy-date-field",
  imports: [JsyButton, JsyCalendar, JsyField, JsyFieldControl, JsyIcon, JsyPopover],
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()" [error]="error()"
      [errors]="failing()" [touched]="true" [optional]="optional()">
      <div #box class="jsy-field__group" ngProjectAs="[jsyFieldControl]" (focusout)="leaving($event)">
        <input #day jsyFieldControl type="date" class="jsy-text-input" [attr.min]="earliest()" [attr.max]="latest()"
          [attr.name]="name() || null" [required]="required()" [disabled]="disabled()" [readOnly]="readonly()"
          (input)="changed()" (keydown.enter)="look($event)" (blur)="settle()">
        @if (!disabled() && !readonly()) {
          <button jsyButton variant="quiet" class="jsy-button--icon" [jsyPopover]="panel" [jsyPopoverLabel]="words().day"
            [attr.aria-label]="words().pick(label())" (openChange)="turned($event)"><svg [jsyIcon]="icon"></svg></button>
        }
      </div>
    </jsy-field>
    <ng-template #panel>
      <jsy-calendar [chosen]="value()" [earliest]="earliest()" [latest]="latest()" [closed]="closed()" [mark]="mark()" [labels]="labels()"
        (dayRequested)="choose($event)" (monthShown)="monthShown.emit($event)"/>
    </ng-template>
  `,
})
export class JsyDateField extends JsyValueControl {
  protected readonly icon: JsyIconData = calendarIcon;
  readonly value = model<string | null>(null);
  /** The first and the last day that can be chosen, such as 2027-03-01. */
  readonly earliest = input<string>();
  readonly latest = input<string>();
  /** Says why a day cannot be chosen. A typed day gets the same answer. */
  readonly closed = input<JsyDayWords | null>(null);
  /** Says what happens on a day. */
  readonly mark = input<JsyDayWords | null>(null);
  readonly labels = input<Partial<JsyCalendarLabels>>({});
  /** The month that the open calendar shows, such as 2027-03. Load what `mark` needs. */
  readonly monthShown = output<string>();

  protected readonly words = injectCalendarWords(this.labels);
  private readonly days = injectDays(this.words);
  private readonly limits = computed(() => ({
    min: this.earliest(),
    max: this.latest(),
    closed: this.closed(),
  }));
  private readonly box = viewChild.required<ElementRef<HTMLElement>>("box");
  private readonly day = viewChild.required<ElementRef<HTMLInputElement>>("day");
  private readonly popover = viewChild(JsyPopover);
  private readonly calendar = viewChild(JsyCalendar);
  private readonly open = signal(false);
  private own: string | null | undefined;
  private half = false;

  constructor() {
    super();
    afterRenderEffect(() => {
      const value = this.value();
      if (value !== this.own) this.write(value);
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => this.day().nativeElement.focus(options));
  }

  reset() {
    untracked(() => {
      this.restart();
      this.write(this.value());
    });
  }

  protected override broken() {
    const value = this.value();
    if (!value) return this.required() ? [{ kind: "required" }] : [];
    const fault = this.days.fault(value, this.limits());
    return fault ? [fault] : [];
  }

  private write(value: string | null) {
    this.own = value;
    this.half = false;
    this.unread.set(null);
    writeTyped(this.day(), value);
  }

  protected choose(day: string) {
    this.write(day);
    this.value.set(day);
    this.popover()?.close();
  }

  protected changed() {
    const { value } = this.day().nativeElement;
    this.half = halfTyped(this.day());
    this.unread.set(this.half ? { kind: "incomplete", message: this.words().unfinished } : null);
    this.own = value || null;
    this.value.set(this.own);
  }

  // A browser reports no input while a date is half typed.
  protected settle() {
    if (halfTyped(this.day()) !== this.half) this.changed();
  }

  // Enter sends a form before anybody leaves the field.
  protected look(event: Event) {
    lookAtTyped(event);
    this.settle();
  }

  protected turned(open: boolean) {
    this.open.set(open);
    if (open) this.calendar()?.focus();
    else if (!this.holds(this.box().nativeElement.ownerDocument.activeElement)) this.leave();
  }

  protected leaving(event: FocusEvent) {
    if (!this.open() && !this.holds(event.relatedTarget)) this.leave();
  }

  // The calendar is a part of the field. Whoever is in it has not left.
  private holds(target: EventTarget | null) {
    return this.box().nativeElement.contains(target as Node | null);
  }
}
