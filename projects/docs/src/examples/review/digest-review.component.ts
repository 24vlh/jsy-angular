import {
  JsyReview,
  type JsyReviewLabels,
  type JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";
@Component({
  selector: "digest-review",
  imports: [JsyReview],
  templateUrl: "./digest-review.component.html",
})
export class DigestReview {
  readonly revision = signal(1);
  readonly plan = computed<JsyReviewSnapshot>(() => {
    const weekly = this.revision() % 2 === 1;
    return {
      reviewId: this.revision(),
      target: "Field notes",
      actor: "Editor",
      revision: String(this.revision()),
      scope: "Subscriber digest",
      allowed: true,
      changes: [
        {
          label: "Frequency",
          current: weekly ? "Weekly" : "Daily",
          proposed: weekly ? "Daily" : "Weekly",
        },
      ],
      consequences: ["The next email follows this frequency."],
      blockers: [],
    };
  });
  readonly labels: JsyReviewLabels = {
    open: "Review frequency",
    title: "Change frequency",
    current: "Now",
    proposed: "After",
    cancel: "Cancel",
    confirm: "Apply",
    inspect: "Inspect",
    denied: "Permission required.",
    expired: "Review expired.",
    stale: "Review again.",
    type: (text) => `Type ${text}`,
  };
  apply(id: number) {
    if (id === this.plan().reviewId) this.revision.update((n) => n + 1);
  }
}
