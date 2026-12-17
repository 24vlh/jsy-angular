import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  type JsyOutcomeLabels,
  JsyOutcomes,
  type JsyRetryReview,
  JsyReview,
  type JsyReviewLabels,
  JsyScopedSelection,
  type JsySelectionCounts,
} from "@24vlh/jsy-angular/operations";
import {
  afterRenderEffect,
  Component,
  type ElementRef,
  inject,
  type OnDestroy,
  viewChild,
} from "@angular/core";
import { StationRun } from "./station-rollout.service";

@Component({
  selector: "station-rollout",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyScopedSelection, JsyReview, JsyOutcomes],
  providers: [{ provide: StationRun, useFactory: () => new StationRun() }],
  templateUrl: "./station-rollout.component.html",
})
export class StationRollout implements OnDestroy {
  readonly run = inject(StationRun);
  readonly count = ({ checked, hidden }: JsySelectionCounts) =>
    hidden ? `${checked} selected · ${hidden} hidden by filter` : `${checked} selected`;
  readonly labels: JsyReviewLabels = {
    open: "Review changes",
    title: "Check reporting intervals",
    confirm: "Apply schedule",
    cancel: "Cancel",
    current: "Current",
    proposed: "Proposed",
    inspect: "Check status",
    stale: "The selection changed. Review it again.",
    denied: "No eligible stations.",
    expired: "Open a new review.",
    type: (phrase) => `Type ${phrase} to confirm`,
  };
  readonly outcomes: JsyOutcomeLabels = {
    list: ({ attemptId }) => `Station results for attempt ${attemptId}`,
    inspect: "Check status",
    acknowledge: "Accept",
    select: "Retry",
    retry: "Retry selected",
  };
  readonly retry: JsyRetryReview = {
    idPrefix: "schedule-retry",
    labels: {
      ...this.labels,
      open: "Review retry",
      title: "Retry failed stations",
      confirm: "Retry selected",
    },
    plan: (request) => this.run.retryPlan(request),
  };

  private readonly results = viewChild<ElementRef<HTMLElement>>("results");
  private readonly search = viewChild<ElementRef<HTMLInputElement>>("search");

  constructor() {
    // Move focus only when the whole selection or results view is replaced.
    let first = true;
    afterRenderEffect(() => {
      const field = this.search();
      const heading = this.results();
      if (!first) (heading ?? field)?.nativeElement.focus();
      first = false;
    });
  }

  ngOnDestroy() {
    this.run.dispose();
  }
}
