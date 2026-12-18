import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import { JsyFileChooser } from "@24vlh/jsy-angular/forms";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, inject } from "@angular/core";
import { ReportAttachmentsService } from "./report-attachments.service";

@Component({
  selector: "report-attachments",
  imports: [JsyIcon, JsyButton, JsyFileChooser],
  providers: [ReportAttachmentsService],
  templateUrl: "./report-attachments.component.html",
})
export class ReportAttachments {
  readonly icons = core;
  private readonly store = inject(ReportAttachmentsService);
  readonly state = this.store.state;
  readonly selection = this.store.selection;
}
