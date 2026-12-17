import {
  afterNextRender,
  Component,
  computed,
  Injector,
  inject,
  input,
  linkedSignal,
  output,
} from "@angular/core";
import { JsyButton } from "../button";
import {
  checkMetric,
  type JsyFindingRequest,
  type JsyMetricRequest,
  type JsyMetricSnapshot,
  metricRequest,
  sameMetric,
} from "./metric-state";

@Component({
  selector: "jsy-metric",
  imports: [JsyButton],
  template: `
    @let item = metric();
    <dl class="jsy-metric" [class.jsy-metric--warning]="item.availability === 'stale'"
      [attr.aria-busy]="item.refresh?.busy || null">
      <dt>{{item.label}} · {{item.source}}</dt>
      @if (item.reading; as sample) {
        <dd dir="auto">{{sample.value}} @if (sample.unit) {<small>{{sample.unit}}</small>}</dd>
        <dd class="jsy-cluster">
          <span class="jsy-status" [class.jsy-status--warning]="item.availability === 'stale'">{{item.status}}</span>
          <time dir="auto" [attr.datetime]="sample.observedAt">{{sample.time}}</time>
          <span dir="auto">{{sample.age}}</span>
        </dd>
      } @else {
        <dd>{{item.status}}</dd>
      }
      @if (item.reason) { <dd>{{item.reason}}</dd> }
      @if (item.refresh || item.finding) {
        <dd class="jsy-cluster">
          @if (item.refresh; as command) {
            <button type="button" jsyButton [attr.aria-disabled]="command.busy || null"
              (click)="refresh()">{{command.busy ? command.pending : command.label}}<span class="jsy-sr-only"> · {{item.label}} · {{item.source}}</span></button>
          }
          @if (item.finding; as action) {
            <button type="button" jsyButton variant="quiet" (click)="inspect()">{{action.label}}<span class="jsy-sr-only"> · {{item.label}} · {{item.source}}</span></button>
          }
        </dd>
      }
    </dl>
    <span role="status" aria-atomic="true" class="jsy-sr-only">
      @if (announcement(); as change) {
        <span>{{change.source}} · {{change.label}}.
          @if (change.refresh?.busy) { {{change.refresh?.pending}} }
          @else {
            {{change.status}}.
            @if (change.reading; as reading) { {{reading.value}} {{reading.unit}} · {{reading.time}}. }
            {{change.reason}}
          }
        </span>
      }
    </span>
  `,
})
export class JsyMetric {
  readonly snapshot = input.required<JsyMetricSnapshot>();
  readonly refreshRequested = output<JsyMetricRequest>();
  readonly findingRequested = output<JsyFindingRequest>();

  protected readonly metric = computed(() => checkMetric(this.snapshot()));
  protected readonly announcement = linkedSignal<JsyMetricSnapshot, JsyMetricSnapshot | null>({
    source: this.metric,
    computation: (next, previous) => {
      if (!previous) return null;
      return sameMetric(previous.source, next) ? previous.value : next;
    },
  });

  private readonly injector = inject(Injector);
  private requested = false;

  protected refresh() {
    const item = this.metric();
    if (!item.refresh || item.refresh.busy || this.requested) return;
    // Keep focus on the native button. Block a second activation until the host renders.
    this.requested = true;
    afterNextRender(
      () => {
        this.requested = false;
      },
      { injector: this.injector },
    );
    this.refreshRequested.emit(metricRequest(item));
  }

  protected inspect() {
    const item = this.metric();
    if (item.finding)
      this.findingRequested.emit({ ...metricRequest(item), findingId: item.finding.id });
  }
}
