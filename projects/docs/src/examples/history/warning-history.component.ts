import { JsyButton } from "@24vlh/jsy-angular";
import { JsyActivity } from "@24vlh/jsy-angular/operations";
import { Component, inject } from "@angular/core";
import { WarningChanges } from "./warning-history.service";

@Component({
  selector: "warning-history",
  imports: [JsyActivity, JsyButton],
  providers: [WarningChanges],
  templateUrl: "./warning-history.component.html",
})
export class WarningHistory {
  readonly history = inject(WarningChanges);
}
