import {
  type JsyOutcomeSnapshot,
  JsyOutcomes,
  JsyReview,
  type JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "pause-alerts",
  imports: [JsyOutcomes, JsyReview],
  template: `
    <div class="jsy-stack">
      <p>Alerts by email and on the desktop are {{ paused() ? "paused" : "active" }}.</p>
      <jsy-review [snapshot]="plan()" [labels]="{ open: paused() ? 'Resume both' : 'Pause both' }"
        (confirmRequested)="apply()"/>
      @if (result(); as result) { <jsy-outcomes label="Alerts" [snapshot]="result"/> }
    </div>
  `,
})
export class PauseAlerts {
  readonly paused = signal(false);
  readonly result = signal<JsyOutcomeSnapshot | null>(null);
  private readonly changes = signal(0);

  readonly plan = computed<JsyReviewSnapshot>(() => ({
    reviewId: this.changes(),
    target: "Alerts",
    changes: ["Email", "Desktop"].map((label) => ({
      label,
      current: this.paused() ? "Paused" : "Active",
      proposed: this.paused() ? "Active" : "Paused",
    })),
  }));

  apply() {
    const { target, changes } = this.plan();
    this.changes.update((count) => count + 1);
    this.paused.update((paused) => !paused);
    this.result.set({
      target,
      attemptId: String(this.changes()),
      revision: 1,
      items: changes.map(({ label, current, proposed }) => ({
        id: label,
        label,
        status: proposed,
        tone: "positive",
        evidence: `It was ${current.toLowerCase()} before.`,
      })),
    });
  }
}
