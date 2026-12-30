import { JsyButton, JsyDialog, JsyDialogTitle } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "sync-details",
  imports: [JsyButton, JsyDialog, JsyDialogTitle],
  templateUrl: "./sync-details.component.html",
})
export class SyncDetails {
  readonly open = signal(false);
}
