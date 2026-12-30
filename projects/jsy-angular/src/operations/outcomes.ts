import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  type OnChanges,
  output,
  signal,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyOutcomeLabels, type JsyReviewLabels } from "../labels";
import { tellDeveloper } from "../problem";
import { type JsyOutcomeItem, offeredRetries, uniqueOutcomes } from "./outcomes-state";
import { JsyReview } from "./review";
import type { JsyReviewSnapshot } from "./review-state";
import { statusClass } from "./status";

interface Scope {
  readonly target: string;
  /** Another attempt starts with nothing ticked. */
  readonly attemptId: string;
  /** Raise it with every report, so a request says which facts were on show. */
  readonly revision: number;
}

export interface JsyOutcomeSnapshot extends Scope {
  readonly items: readonly JsyOutcomeItem[];
}

export interface JsyOutcomeRequest extends Scope {
  readonly itemId: string;
  readonly stageId?: string;
}

export interface JsyRetryRequest extends Scope {
  readonly ids: readonly string[];
}

export interface JsyRetryReview {
  readonly labels?: Partial<JsyReviewLabels>;
  /** What the dialog says about the ticked items. */
  readonly plan: (request: JsyRetryRequest) => Omit<JsyReviewSnapshot, "reviewId">;
}

/** What happened to each item, with the actions the application offers for it. */
@Component({
  selector: "jsy-outcomes",
  imports: [JsyButton, JsyReview],
  host: { class: "jsy-stack" },
  template: `
    <ul class="jsy-outcomes" [attr.aria-label]="label() ?? words().list">
      @for (row of rows(); track row.key) {
        @let item = row.item;
        <li (focusin)="place = item.id">
          <div>
            @if (item.evidence) {
              <details class="jsy-disclosure jsy-disclosure--quiet">
                <summary #name>{{item.label}}</summary>
                <div class="jsy-disclosure__body"><small>{{item.evidence}}</small></div>
              </details>
            } @else {
              <strong #name tabindex="-1">{{item.label}}</strong>
            }
            <div class="jsy-cluster">
              <span [class]="statusClass(item.tone)">{{item.status}}</span>
              @if (item.detail) { <small>{{item.detail}}</small> }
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
                    [attr.aria-label]="words().select + ' ' + item.label"
                    [checked]="selected().has(item.id)" [disabled]="sent().has(item.id)"
                    (change)="toggle(item, mark.checked)">
                  {{words().select}}
                </label>
              } @else if (item.action; as action) {
                <div>
                  <button jsyButton type="button" [attr.aria-label]="words()[action] + ' ' + item.label"
                    [softDisabled]="sent().has(item.id)" (click)="act(item)">
                    {{words()[action]}}
                  </button>
                </div>
              }
            </div>
          }
        </li>
      }
    </ul>
    @if (proposal(); as request) {
      @if (reviewPlan(); as review) {
        <jsy-review [labels]="review.labels ?? {}" [snapshot]="review.snapshot"
          (confirmRequested)="retry(request)" (cancelRequested)="restore(request)"/>
      } @else {
        <div><button jsyButton type="button" (click)="retry(request)">{{words().retry}}</button></div>
      }
    }
  `,
})
export class JsyOutcomes implements OnChanges {
  protected readonly statusClass = statusClass;
  readonly snapshot = input.required<JsyOutcomeSnapshot>();
  /** Names the list for people who jump between lists. */
  readonly label = input<string>();
  readonly labels = input<Partial<JsyOutcomeLabels>>({});
  protected readonly words = injectLabels(
    "outcomes",
    {
      list: "Results",
      inspect: "Check",
      acknowledge: "Accept",
      select: "Select",
      retry: "Try the selected ones again",
    },
    this.labels,
  );
  /** Shows what a retry does before it is sent. */
  readonly retryReview = input<JsyRetryReview | null>(null);
  readonly inspectRequested = output<JsyOutcomeRequest>();
  readonly acknowledgeRequested = output<JsyOutcomeRequest>();
  readonly retryRequested = output<JsyRetryRequest>();

  private readonly items = computed(() => {
    const { items, twice } = uniqueOutcomes(this.snapshot().items);
    if (twice !== null)
      tellDeveloper(`JSY outcomes: Two of them have the ID ${twice}. The first one shows.`);
    return items;
  });
  protected readonly rows = computed(() =>
    this.items().map((item) => ({ key: `${this.attempt()} ${item.id}`, item })),
  );
  private readonly attempt = computed(() => {
    const { target, attemptId } = this.snapshot();
    return JSON.stringify([target, attemptId]);
  });
  private readonly report = computed(() => `${this.attempt()} ${this.snapshot().revision}`);
  // Other items report while someone ticks. Only a new attempt starts afresh.
  private readonly ticked = linkedSignal<string, ReadonlySet<string>>({
    source: this.attempt,
    computation: () => new Set(),
  });
  protected readonly selected = computed(
    () => new Set(offeredRetries(this.items(), this.ticked())),
  );
  /** Commands that wait for the next report, so that nobody sends them twice. */
  protected readonly sent = linkedSignal<string, ReadonlySet<string>>({
    source: this.report,
    computation: () => new Set(),
  });
  protected readonly proposal = computed(() => {
    const { target, attemptId, revision } = this.snapshot();
    const ids = [...this.selected()].filter((id) => !this.sent().has(id));
    return ids.length ? { target, attemptId, revision, ids } : null;
  });

  protected readonly reviewPlan = computed(() => {
    const config = this.retryReview();
    const proposal = this.proposal();
    if (!config || !proposal) return null;
    // Each selection has a review of its own, so its number never has to rise.
    return { ...config, snapshot: { reviewId: 0, ...config.plan(proposal) } };
  });

  private readonly names = viewChildren<ElementRef<HTMLElement>>("name");
  private readonly returnId = signal<string | null>(null);
  protected place: string | null = null;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  constructor() {
    afterRenderEffect(() => {
      const id = this.returnId();
      if (id === null) return;
      this.returnId.set(null);
      const target = this.nameOf(id);
      // The nested dialog restores its own opener in this render. Finish on the affected row.
      if (target)
        queueMicrotask(() => {
          if (target.isConnected) target.focus();
        });
    });
  }

  ngOnChanges() {
    const page = this.host.ownerDocument;
    const before = page.activeElement;
    const place = this.place;
    if (!before || place === null || !this.host.contains(before)) return;
    // A report can take away the button that has the focus.
    afterNextRender(
      () => {
        if (!before.isConnected && page.activeElement === page.body) this.nameOf(place)?.focus();
      },
      { injector: this.injector },
    );
  }

  private nameOf(id: string) {
    const index = this.rows().findIndex(({ item }) => item.id === id);
    return this.names()[index]?.nativeElement;
  }

  protected act(item: JsyOutcomeItem) {
    if (this.sent().has(item.id)) return;
    const { target, attemptId, revision } = this.snapshot();
    const request = { target, attemptId, revision, itemId: item.id, stageId: item.stageId };
    if (item.action === "inspect") this.inspectRequested.emit(request);
    if (item.action !== "acknowledge") return;
    this.sent.update((sent) => new Set(sent).add(item.id));
    // The button goes away with the next report.
    this.nameOf(item.id)?.focus({ preventScroll: true });
    this.acknowledgeRequested.emit(request);
  }

  protected toggle(item: JsyOutcomeItem, checked: boolean) {
    const ids = new Set(this.selected());
    if (checked) ids.add(item.id);
    else ids.delete(item.id);
    this.ticked.set(ids);
  }

  protected restore(request: JsyRetryRequest) {
    this.returnId.set(request.ids[0]);
  }

  protected retry(request: JsyRetryRequest) {
    if (request !== this.proposal()) return;
    this.sent.update((sent) => new Set([...sent, ...request.ids]));
    this.ticked.set(new Set());
    this.restore(request);
    this.retryRequested.emit({ ...request, ids: [...request.ids] });
  }
}
