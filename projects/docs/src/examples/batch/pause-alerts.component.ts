import {
  type JsyOutcomeLabels,
  type JsyOutcomeSnapshot,
  JsyOutcomes,
  JsyReview,
  type JsyReviewLabels,
  type JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "pause-alerts",
  imports: [JsyReview, JsyOutcomes],
  templateUrl: "./pause-alerts.component.html",
})
export class PauseAlerts {
  private readonly revision = signal(1);
  readonly paused = signal(false);
  readonly changes = computed(() =>
    [
      { id: "mail", label: "Email" },
      { id: "desktop", label: "Desktop" },
    ].map((channel) => ({
      ...channel,
      current: this.paused() ? "Paused" : "Active",
      proposed: this.paused() ? "Active" : "Paused",
    })),
  );
  readonly plan = computed<JsyReviewSnapshot>(() => ({
    target: "Daily digest",
    actor: "Editor",
    scope: "2 channels",
    reviewId: this.revision(),
    revision: `Version ${this.revision()}`,
    allowed: true,
    changes: this.changes(),
    consequences: ["Only this local example changes."],
    blockers: [],
  }));
  readonly labels = computed<JsyReviewLabels>(() => ({
    open: this.paused() ? "Review restart" : "Review pause",
    title: "Check digest delivery",
    confirm: this.paused() ? "Resume both" : "Pause both",
    cancel: "Cancel",
    current: "Current",
    proposed: "Proposed",
    inspect: "Check status",
    stale: "Review the new settings.",
    expired: "Review expired.",
    denied: "Editing unavailable.",
    type: (phrase) => `Type ${phrase} to confirm`,
  }));
  readonly outcomes: JsyOutcomeLabels = {
    list: () => "Digest delivery",
    inspect: "Check",
    acknowledge: "Accept",
    select: "Retry",
    retry: "Retry selected",
  };
  readonly result = signal<JsyOutcomeSnapshot | null>(null);

  apply(id: number) {
    const plan = this.plan();
    if (id !== plan.reviewId) return;
    this.result.set({
      target: plan.target,
      attemptId: String(id),
      revision: 1,
      items: this.changes().map(({ id, label, current, proposed }) => ({
        id,
        stageId: "delivery",
        label,
        status: proposed,
        tone: "positive",
        detail: "Updated locally.",
        evidence: `${current} → ${proposed}`,
      })),
    });
    this.paused.update((value) => !value);
    this.revision.update((value) => value + 1);
  }
}
