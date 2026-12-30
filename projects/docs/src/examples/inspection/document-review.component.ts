import { JsyButton, JsyDialog, JsyDialogTitle, JsyIcon } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyInspection } from "@24vlh/jsy-angular/operations";
import { pdfIcon } from "@24vlh/jsy-css/icons/core.js";
import { Component, inject } from "@angular/core";
import { DocumentReviewService } from "./document-review.service";

@Component({
  selector: "document-review",
  imports: [
    JsyButton,
    JsyDialog,
    JsyDialogTitle,
    JsyField,
    JsyFieldControl,
    JsyIcon,
    JsyInspection,
  ],
  providers: [DocumentReviewService],
  templateUrl: "./document-review.component.html",
})
export class DocumentReview {
  readonly icon = pdfIcon;
  readonly review = inject(DocumentReviewService);
}
