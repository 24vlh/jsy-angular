import { JsyDateTime, type JsyDateTimeEdit } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "opening-time",
  imports: [JsyDateTime],
  templateUrl: "./opening-time.component.html",
})
export class OpeningTime {
  readonly summary = signal("2027-05-01 · 09:00");
  update({ date, time, dateIssue, timeIssue }: JsyDateTimeEdit) {
    this.summary.set(
      date && time && !dateIssue && !timeIssue
        ? `${date} · ${time}`
        : "Complete the date and time.",
    );
  }
}
