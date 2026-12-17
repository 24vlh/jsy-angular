import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyReview } from "@24vlh/jsy-angular/operations";
import { Component, inject, type OnDestroy, signal } from "@angular/core";
import { labels, Schedule } from "./report-schedule.service";

@Component({
  selector: "report-schedule",
  imports: [JsyField, JsyFieldControl, JsyReview],
  providers: [{ provide: Schedule, useFactory: () => new Schedule() }],
  templateUrl: "./report-schedule.component.html",
})
export class ReportSchedule implements OnDestroy {
  readonly labels = labels;
  readonly schedule = inject(Schedule);
  readonly view = signal(this.schedule.view());

  constructor() {
    this.schedule.changed = () => this.view.set(this.schedule.view());
  }

  ngOnDestroy() {
    this.schedule.dispose();
  }
}
