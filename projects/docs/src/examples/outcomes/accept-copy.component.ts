import {
  type JsyOutcomeLabels,
  type JsyOutcomeRequest,
  type JsyOutcomeSnapshot,
  JsyOutcomes,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";
@Component({
  selector: "accept-copy",
  imports: [JsyOutcomes],
  templateUrl: "./accept-copy.component.html",
})
export class AcceptCopy {
  readonly accepted = signal(false);
  readonly labels: JsyOutcomeLabels = {
    list: (s) => s.target,
    inspect: "Inspect",
    acknowledge: "Accept",
    select: "Select",
    retry: "Retry",
  };
  readonly result = computed<JsyOutcomeSnapshot>(() => ({
    target: "Media backup",
    attemptId: "copy-1",
    revision: this.accepted() ? 2 : 1,
    items: [
      {
        id: "cover",
        label: "Cover image",
        stageId: this.accepted() ? "done" : "verified",
        status: this.accepted() ? "Accepted" : "Verified",
        detail: "Copy complete",
        tone: "positive",
        evidence: "Source and copy are both 48 KB.",
        action: this.accepted() ? undefined : "acknowledge",
      },
    ],
  }));
  accept(event: JsyOutcomeRequest) {
    const current = this.result();
    const row = current.items[0];
    if (
      event.target === current.target &&
      event.attemptId === current.attemptId &&
      event.revision === current.revision &&
      event.itemId === row.id &&
      event.stageId === row.stageId
    )
      this.accepted.set(true);
  }
}
