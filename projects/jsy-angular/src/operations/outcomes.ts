import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  output,
  signal,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyReview } from "./review";
import type { JsyReviewLabels, JsyReviewSnapshot } from "./review-state";

export interface JsyOutcomeItem {
  readonly id: string;
  readonly stageId: string;
  readonly label: string;
  readonly status: string;
  readonly tone?: "positive" | "negative" | "warning";
  readonly detail: string;
  readonly evidence: string;
  /** Omit value while the amount of completed work is unknown. */
  readonly progress?: { readonly label: string; readonly max: number; readonly value?: number };
  readonly action?: "inspect" | "retry" | "acknowledge";
}

interface Scope {
  readonly target: string;
  readonly attemptId: string;
  readonly revision: number;
}

export interface JsyOutcomeSnapshot extends Scope {
  readonly parentAttemptId?: string;
  readonly items: readonly JsyOutcomeItem[];
}

export interface JsyOutcomeRequest extends Scope {
  readonly itemId: string;
  readonly stageId: string;
}

export interface JsyRetryRequest extends Scope {
  readonly ids: readonly string[];
}

export interface JsyOutcomeLabels {
  readonly list: (snapshot: JsyOutcomeSnapshot) => string;
  readonly inspect: string;
  readonly acknowledge: string;
  readonly select: string;
  readonly retry: string;
}

export interface JsyRetryReview {
  readonly idPrefix: string;
  readonly labels: JsyReviewLabels;
  readonly plan: (request: JsyRetryRequest) => JsyReviewSnapshot;
}

/** Present only observed results and the actions the host explicitly offers. */
@Component({
  selector: "jsy-outcomes",
  imports: [JsyButton, JsyReview],
  host: { class: "jsy-stack" },
  template: `
    <ul class="jsy-outcomes" [attr.aria-label]="labels().list(snapshot())">
      @for (row of rows(); track row.key) {
        @let item = row.item;
        <li>
          <div>
            <details>
              <summary #summary><strong>{{item.label}}</strong></summary>
              <small>{{item.evidence}}</small>
            </details>
            <div class="jsy-cluster">
              <span class="jsy-status" [class.jsy-status--positive]="item.tone === 'positive'"
                [class.jsy-status--negative]="item.tone === 'negative'"
                [class.jsy-status--warning]="item.tone === 'warning'">{{item.status}}</span>
              <small>{{item.detail}}</small>
            </div>
          </div>
          @if (item.progress || item.action) {
            <div class="jsy-outcomes__progress">
              @if (item.progress; as meter) {
                <progress class="jsy-progress" [attr.max]="meter.max" [attr.value]="meter.value ?? null"
                  [attr.aria-label]="item.label + ' · ' + meter.label"></progress>
                <small>{{meter.label}}</small>
              }
              @if (item.action === 'retry') {
                <label class="jsy-choice">
                  <input #mark class="jsy-checkbox" type="checkbox"
                    [attr.aria-label]="labels().select + ' ' + item.label"
                    [checked]="selected().has(item.id)" [disabled]="sent().has(item.id)"
                    (change)="toggle(item, mark.checked)">
                  {{labels().select}}
                </label>
              } @else if (item.action; as action) {
                <button jsyButton type="button" [attr.aria-label]="labels()[action] + ' ' + item.label"
                  [attr.aria-disabled]="sent().has(item.id)" (click)="act(item,summary)">
                  {{labels()[action]}}
                </button>
              }
            </div>
          }
        </li>
      }
    </ul>
    @if (proposal(); as request) {
      @if (reviewPlan(); as review) {
        <jsy-review [idPrefix]="review.idPrefix" [labels]="review.labels" [snapshot]="review.snapshot"
          (confirmRequested)="retry(request)" (cancelRequested)="restore(request)"/>
      } @else {
        <div><button jsyButton type="button" (click)="retry(request)">{{labels().retry}}</button></div>
      }
    }
  `,
})
export class JsyOutcomes {
  readonly snapshot = input.required<JsyOutcomeSnapshot>();
  readonly labels = input.required<JsyOutcomeLabels>();
  readonly retryReview = input<JsyRetryReview | null>(null);
  readonly inspectRequested = output<JsyOutcomeRequest>();
  readonly acknowledgeRequested = output<JsyOutcomeRequest>();
  readonly retryRequested = output<JsyRetryRequest>();

  protected readonly rows = computed(() => {
    const { target, attemptId, items } = this.snapshot();
    if (new Set(items.map((item) => item.id)).size !== items.length)
      throw new Error("Outcome IDs must be unique within an attempt.");
    return items.map((item) => ({ key: JSON.stringify([target, attemptId, item.id]), item }));
  });
  private readonly scope = computed(
    () => {
      const { target, attemptId, revision } = this.snapshot();
      return { target, attemptId, revision };
    },
    {
      equal: (a, b) =>
        a.target === b.target && a.attemptId === b.attemptId && a.revision === b.revision,
    },
  );
  protected readonly selected = linkedSignal(() => {
    this.scope();
    return new Set<string>();
  });
  protected readonly sent = linkedSignal(() => {
    this.scope();
    return new Set<string>();
  });
  protected readonly proposal = computed(() => {
    const ids = this.snapshot()
      .items.filter(
        (item) =>
          item.action === "retry" && this.selected().has(item.id) && !this.sent().has(item.id),
      )
      .map((item) => item.id);
    return ids.length ? { ...this.scope(), ids } : null;
  });

  protected readonly reviewPlan = computed(() => {
    const config = this.retryReview();
    const proposal = this.proposal();
    return config && proposal ? { ...config, snapshot: config.plan(proposal) } : null;
  });

  private readonly summaries = viewChildren<ElementRef<HTMLElement>>("summary");
  private readonly returnId = signal<string | null>(null);

  constructor() {
    afterRenderEffect(() => {
      const id = this.returnId();
      if (id === null) return;
      this.returnId.set(null);
      const index = this.snapshot().items.findIndex((item) => item.id === id);
      const target = this.summaries()[index]?.nativeElement;
      // The nested dialog restores its own opener in this render. Finish on the affected row.
      if (target)
        queueMicrotask(() => {
          if (target.isConnected) target.focus();
        });
    });
  }

  protected act(item: JsyOutcomeItem, summary: HTMLElement) {
    if (!this.snapshot().items.includes(item) || this.sent().has(item.id)) return;
    if (item.action !== "inspect" && item.action !== "acknowledge") return;
    this.sent.update((sent) => new Set(sent).add(item.id));
    summary.focus({ preventScroll: true });
    const request = { ...this.scope(), itemId: item.id, stageId: item.stageId };
    if (item.action === "inspect") this.inspectRequested.emit(request);
    else this.acknowledgeRequested.emit(request);
  }

  protected toggle(item: JsyOutcomeItem, checked: boolean) {
    if (
      item.action !== "retry" ||
      !this.snapshot().items.includes(item) ||
      this.sent().has(item.id)
    )
      return;
    const ids = new Set(this.selected());
    if (checked) ids.add(item.id);
    else ids.delete(item.id);
    this.selected.set(ids);
  }

  protected restore(request: JsyRetryRequest) {
    this.returnId.set(request.ids[0]);
  }

  protected retry(request: JsyRetryRequest) {
    if (request !== this.proposal()) return;
    this.sent.update((sent) => new Set([...sent, ...request.ids]));
    this.restore(request);
    this.retryRequested.emit({ ...request, ids: [...request.ids] });
  }
}
