import { JsyReview, type JsyReviewSnapshot } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "digest-review",
  imports: [JsyReview],
  template: `
    <div class="jsy-stack">
      <output>The digest goes out {{ daily() ? "every day" : "every week" }}.</output>
      <jsy-review [snapshot]="plan()" (confirmRequested)="apply()"/>
    </div>
  `,
})
export class DigestReview {
  private readonly applied = signal(0);
  readonly daily = computed(() => this.applied() % 2 === 1);

  readonly plan = computed<JsyReviewSnapshot>(() => ({
    reviewId: this.applied(),
    target: "Field notes",
    changes: [
      {
        label: "Digest",
        current: this.daily() ? "Daily" : "Weekly",
        proposed: this.daily() ? "Weekly" : "Daily",
      },
    ],
    consequences: ["The next email follows the new rhythm."],
  }));

  apply() {
    this.applied.update((count) => count + 1);
  }
}
