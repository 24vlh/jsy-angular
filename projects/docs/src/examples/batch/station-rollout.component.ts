import { JsyButton } from "@24vlh/jsy-angular";
import { JsyScopedSelection } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyOutcomes, type JsyRetryReview, JsyReview } from "@24vlh/jsy-angular/operations";
import { afterRenderEffect, Component, type ElementRef, inject, viewChild } from "@angular/core";
import { StationRolloutService } from "./station-rollout.service";

@Component({
  selector: "station-rollout",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyScopedSelection, JsyReview, JsyOutcomes],
  providers: [StationRolloutService],
  templateUrl: "./station-rollout.component.html",
})
export class StationRollout {
  readonly run = inject(StationRolloutService);
  readonly retry: JsyRetryReview = {
    labels: { open: "Send again to the selected ones", title: "Send again", confirm: "Send again" },
    plan: ({ ids }) => this.run.planFor(ids),
  };
  private readonly heading = viewChild<ElementRef<HTMLElement>>("heading");
  private readonly search = viewChild<ElementRef<HTMLElement>>("search");

  constructor() {
    let first = true;
    // The pressed button went away with its view. The other view takes the focus.
    afterRenderEffect(() => {
      const target = this.heading() ?? this.search();
      if (!first) target?.nativeElement.focus();
      first = false;
    });
  }
}
