import { JsyButton } from "@24vlh/jsy-angular";
import { JsyFileChooser } from "@24vlh/jsy-angular/forms";
import { Component, type OnDestroy, signal } from "@angular/core";
import { attachments, initialSelection } from "./attachments.js";

@Component({
  selector: "report-attachments",
  imports: [JsyButton, JsyFileChooser],
  templateUrl: "./angular.html",
})
export class ReportAttachments implements OnDestroy {
  readonly state = signal(initialSelection());
  readonly selection = attachments((state) => this.state.set(state));

  ngOnDestroy() {
    this.selection.dispose();
  }
}
