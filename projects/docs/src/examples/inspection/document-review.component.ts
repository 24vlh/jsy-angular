import { JsyButton, JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyFileChooser } from "@24vlh/jsy-angular/forms";
import { JsyInspection, type JsyInspectionLabels } from "@24vlh/jsy-angular/operations";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, inject } from "@angular/core";
import { DocumentReviewService } from "./document-review.service";

@Component({
  selector: "document-review",
  imports: [
    JsyIcon,
    JsyButton,
    JsyDialog,
    JsyField,
    JsyFieldControl,
    JsyFileChooser,
    JsyInspection,
  ],
  providers: [DocumentReviewService],
  templateUrl: "./document-review.component.html",
})
export class DocumentReview {
  readonly icons = core;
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
