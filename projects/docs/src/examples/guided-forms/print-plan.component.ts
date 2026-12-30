import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "print-plan",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm],
  templateUrl: "./print-plan.component.html",
})
export class PrintPlan {
  readonly step = signal("paper");
  readonly size = signal("A4");
}
