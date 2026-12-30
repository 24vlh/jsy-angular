import { JsyButton } from "@24vlh/jsy-angular";
import { JsyDateField } from "@24vlh/jsy-angular/calendar";
import { Component, signal, viewChild } from "@angular/core";

const TAKEN = new Set(["2027-04-07", "2027-04-14"]);

@Component({
  selector: "publication-day",
  imports: [JsyButton, JsyDateField],
  template: `
    <form class="jsy-stack" novalidate (submit)="$event.preventDefault(); plan()">
      <jsy-date-field label="The film appears on" required earliest="2027-04-05" latest="2027-05-28"
        [touched]="checked()" [closed]="closed" [(value)]="day"/>
      <div class="jsy-cluster">
        <button jsyButton type="submit" variant="primary">Plan</button>
        <output>{{ planned() }}</output>
      </div>
    </form>
  `,
})
export class PublicationDay {
  private readonly field = viewChild.required(JsyDateField);
  readonly day = signal<string | null>(null);
  readonly checked = signal(false);
  readonly planned = signal("");
  /** The calendar and a typed day get the same answer. */
  readonly closed = (day: string) => {
    if (new Date(day).getUTCDay() % 6 === 0) return "Nobody is in the studio on weekends.";
    return TAKEN.has(day) ? "Another film appears on this day." : null;
  };

  plan() {
    this.checked.set(true);
    if (!this.field().accepted()) return this.field().focus();
    this.planned.set(`Planned for ${this.day()}.`);
  }
}
