import {
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  LOCALE_ID,
  linkedSignal,
  viewChildren,
} from "@angular/core";
import { injectDrawNow } from "../draw-now";
import { injectLabels, type JsyDaysLabels } from "../labels";
import { dayName, daysCount, dayTone, type JsyDay } from "./days-state";

/**
 * How the last two to four weeks went, oldest day first. One Tab stop: the arrow keys move between
 * the days, and the words of one day show below the strip.
 */
@Component({
  selector: "jsy-days",
  host: { class: "jsy-stack" },
  template: `
    @if (summary() ?? words().summary(count()); as sentence) { <p>{{ sentence }}</p> }
    <ol class="jsy-days" [attr.aria-label]="label()" [style.--jsy-days-count]="days().length"
      (keydown)="move($event)">
      @for (day of shown(); track $index) {
        <li #mark [attr.data-jsy-tone]="day.tone" [tabIndex]="$index === stop() ? 0 : -1"
          (focus)="stop.set($index)">
          <span class="jsy-days__text"><time [attr.datetime]="day.date">{{ day.name }}</time> {{ day.text }}</span>
        </li>
      }
    </ol>
  `,
})
export class JsyDays {
  readonly label = input.required<string>();
  readonly days = input.required<readonly JsyDay[]>();
  /** The answer in one sentence. By default it counts the good days. Empty shows none. */
  readonly summary = input<string>();
  readonly labels = input<Partial<JsyDaysLabels>>({});

  protected readonly words = injectLabels(
    "days",
    {
      summary: ({ good, total }) =>
        total
          ? `${good} of ${total} ${total === 1 ? "day" : "days"} without a problem.`
          : "No results yet.",
    },
    this.labels,
  );
  private readonly format = new Intl.DateTimeFormat(inject(LOCALE_ID), {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  protected readonly count = computed(() => daysCount(this.days()));
  protected readonly shown = computed(() =>
    this.days().map((day) => ({
      date: day.date,
      text: day.text,
      tone: dayTone(day),
      name: dayName(day.date, this.format),
    })),
  );
  /** The newest day, until someone moves. */
  protected readonly stop = linkedSignal(() => this.days().length - 1);
  private readonly marks = viewChildren<ElementRef<HTMLElement>>("mark");
  private readonly drawNow = injectDrawNow();

  protected move(event: KeyboardEvent) {
    // The way back leads to this day, also when the page is not drawn yet.
    if (event.key === "Tab") return this.drawNow();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const forward = (event.target as HTMLElement).matches(":dir(rtl)") ? "ArrowLeft" : "ArrowRight";
    const last = this.days().length - 1;
    let next = this.stop();
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === forward) next = Math.min(last, next + 1);
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = Math.max(0, next - 1);
    else return;
    event.preventDefault();
    this.marks()[next]?.nativeElement.focus();
  }
}
