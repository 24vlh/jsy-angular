import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyReview } from "@24vlh/jsy-angular/operations";
import { Component, type OnDestroy, signal } from "@angular/core";
import { labels, Schedule } from "./schedule.js";

@Component({
  selector: "report-schedule",
  imports: [JsyField, JsyFieldControl, JsyReview],
  templateUrl: "./angular.html",
})
export class ReportSchedule implements OnDestroy {
  readonly labels = labels;
  readonly schedule = new Schedule();
  readonly view = signal(this.schedule.view());

  constructor() {
    this.schedule.changed = () => this.view.set(this.schedule.view());
  }

  ngOnDestroy() {
    this.schedule.dispose();
  }
}
