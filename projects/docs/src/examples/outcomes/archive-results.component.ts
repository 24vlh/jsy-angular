import { JsyOutcomes, type JsyRetryReview } from "@24vlh/jsy-angular/operations";
import { Component, inject } from "@angular/core";
import { ArchiveResultsService } from "./archive-results.service";

@Component({
  selector: "archive-results",
  imports: [JsyOutcomes],
  providers: [ArchiveResultsService],
  templateUrl: "./archive-results.component.html",
})
export class ArchiveResults {
  readonly archive = inject(ArchiveResultsService);
  /** What the dialog says about the ticked reports. */
  readonly review: JsyRetryReview = {
    labels: { open: "Copy the selected ones again", title: "Copy again", confirm: "Copy again" },
    plan: ({ target, ids }) => ({
      target,
      changes: ids.map((id) => ({
        label: this.archive.names[id],
        current: "Failed",
        proposed: "Copy and compare",
      })),
      consequences: ["The other reports stay as they are."],
    }),
  };
}
