import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyOutcomes, type JsyRetryReview } from "@24vlh/jsy-angular/operations";
import { Component, inject, type OnDestroy, signal } from "@angular/core";
import { Archive, labels, review } from "./archive-results.service";

@Component({
  selector: "archive-results",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyOutcomes],
  providers: [{ provide: Archive, useFactory: () => new Archive() }],
  templateUrl: "./archive-results.component.html",
})
export class ArchiveResults implements OnDestroy {
  readonly archive = inject(Archive);
  readonly view = signal(this.archive.view());
  readonly visible = signal(true);
  readonly labels = labels;
  readonly review: JsyRetryReview = review;

  constructor() {
    this.archive.changed = () => this.view.set(this.archive.view());
  }

  ngOnDestroy() {
    this.archive.dispose();
  }
}
