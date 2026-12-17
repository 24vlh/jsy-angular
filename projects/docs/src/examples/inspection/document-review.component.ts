import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyFileChooser } from "@24vlh/jsy-angular/forms";
import { JsyInspection, type JsyInspectionLabels } from "@24vlh/jsy-angular/operations";
import { Component, inject } from "@angular/core";
import { DocumentReviewService } from "./document-review.service";

@Component({
  selector: "document-review",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl, JsyFileChooser, JsyInspection],
  providers: [DocumentReviewService],
  templateUrl: "./document-review.component.html",
})
export class DocumentReview {
  readonly desk = inject(DocumentReviewService);
  readonly labels: JsyInspectionLabels = {
    list: "Findings",
    detail: "Finding details",
    width: "List width",
    reset: "Reset width",
    hide: "Hide list",
    show: "Show list",
    back: "Back to list",
    previous: "Previous",
    next: "Next",
    empty: "No findings to inspect.",
    evidence: "Supporting evidence",
    help: "Help",
    close: "Close",
  };
}
