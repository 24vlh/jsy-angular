import { JsyAnnouncements, JsyButton } from "@24vlh/jsy-angular";
import { Component, inject, signal } from "@angular/core";
import { ReportResultsService } from "./report-results.service";

@Component({
  selector: "report-results",
  imports: [JsyAnnouncements, JsyButton],
  providers: [ReportResultsService],
  templateUrl: "./report-results.component.html",
})
export class ReportResults {
  readonly store = inject(ReportResultsService);
  readonly paused = signal(false);
}
