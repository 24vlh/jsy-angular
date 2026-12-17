import { JsyButton } from "@24vlh/jsy-angular";
import { JsyFormStep, JsyGuidedForm } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "print-plan",
  imports: [JsyButton, JsyGuidedForm, JsyFormStep],
  templateUrl: "./print-plan.component.html",
})
export class PrintPlan {
  readonly step = signal("paper");
  readonly revision = signal(0);
  readonly size = signal("A4");
  choose(value: string) {
    this.size.set(value);
    this.revision.update((n) => n + 1);
  }
}
