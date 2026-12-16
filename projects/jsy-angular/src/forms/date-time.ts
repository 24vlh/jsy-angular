import {
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  input,
  output,
  viewChild,
} from "@angular/core";
import { JsyField, JsyFieldControl } from "./field";
import { issueOf, type JsyInputIssue } from "./native-input";

/** Browser date and local clock strings. An empty part stays null. */
export interface JsyDateTimeParts {
  readonly date: string | null;
  readonly time: string | null;
}

export interface JsyDateTimeEdit extends JsyDateTimeParts {
  readonly dateIssue: JsyInputIssue;
  readonly timeIssue: JsyInputIssue;
}

@Component({
  selector: "jsy-date-time",
  imports: [JsyField, JsyFieldControl],
  template: `
    <div class="jsy-date-time">
      <jsy-field [controlId]="idPrefix() + '-date'" [label]="dateLabel()" [error]="dateError()">
        <input jsyFieldControl #day type="date" class="jsy-text-input"
          [attr.name]="dateName()" [aria-describedby]="description()"
          [attr.value]="date()" [value]="date() ?? ''" [attr.min]="minDate()" [attr.max]="maxDate()"
          [required]="dateRequired()" [disabled]="disabled()" [readOnly]="readOnly()"
          (input)="partsChanged.emit(read())" (blur)="touched.emit('date')">
      </jsy-field>
      <jsy-field [controlId]="idPrefix() + '-time'" [label]="timeLabel()" [error]="timeError()">
        <input jsyFieldControl #clock type="time" class="jsy-text-input"
          [attr.name]="timeName()" [aria-describedby]="description()"
          [attr.value]="time()" [value]="time() ?? ''" [attr.min]="minTime()" [attr.max]="maxTime()"
          [required]="timeRequired()" [disabled]="disabled()" [readOnly]="readOnly()"
          (input)="partsChanged.emit(read())" (blur)="touched.emit('time')">
      </jsy-field>
    </div>
    @if (hint()) { <small class="jsy-field__hint" [id]="description()">{{ hint() }}</small> }
  `,
})
export class JsyDateTime {
  readonly idPrefix = input.required<string>();
  readonly dateLabel = input.required<string>();
  readonly timeLabel = input.required<string>();
  readonly dateName = input<string | null>(null);
  readonly timeName = input<string | null>(null);
  readonly date = input<string | null>(null);
  readonly time = input<string | null>(null);
  readonly dateRequired = input(false, { transform: booleanAttribute });
  readonly timeRequired = input(false, { transform: booleanAttribute });
  readonly minDate = input<string | null>(null);
  readonly maxDate = input<string | null>(null);
  readonly minTime = input<string | null>(null);
  readonly maxTime = input<string | null>(null);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readOnly = input(false, { transform: booleanAttribute });
  readonly hint = input<string | null>(null);
  readonly dateError = input<string | null>(null);
  readonly timeError = input<string | null>(null);
  readonly partsChanged = output<JsyDateTimeEdit>();
  readonly touched = output<"date" | "time">();

  protected readonly description = computed(() => (this.hint() ? `${this.idPrefix()}-hint` : null));
  private readonly day = viewChild.required<ElementRef<HTMLInputElement>>("day");
  private readonly clock = viewChild.required<ElementRef<HTMLInputElement>>("clock");

  focus(part: "date" | "time") {
    const field = part === "date" ? this.day() : this.clock();
    field.nativeElement.focus();
  }

  read(): JsyDateTimeEdit {
    const day = this.day().nativeElement;
    const clock = this.clock().nativeElement;
    return {
      date: day.value || null,
      time: clock.value || null,
      dateIssue: issueOf(day),
      timeIssue: issueOf(clock),
    };
  }
}
