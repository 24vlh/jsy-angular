import { JsyButton, type JsyReviewLabels } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyReview } from "@24vlh/jsy-angular/operations";
import { Component, inject } from "@angular/core";
import { ReportScheduleService } from "./report-schedule.service";

@Component({
  selector: "report-schedule",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyReview],
  providers: [ReportScheduleService],
  templateUrl: "./report-schedule.component.html",
})
export class ReportSchedule {
  readonly schedule = inject(ReportScheduleService);
  readonly labels: Partial<JsyReviewLabels> = {
    open: "Change the schedule",
    title: "Change the schedule",
    confirm: "Change it",
  };
}
