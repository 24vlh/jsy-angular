import {
  afterNextRender,
  Component,
  computed,
  effect,
  Injector,
  inject,
  input,
  output,
  signal,
  untracked,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyMetricLabels } from "../labels";
import { tellDeveloper } from "../problem";
import { JsyTime } from "../time";
import { timeOf } from "../time-state";
import { injectNumbers } from "./format";
import {
  type JsyFindingRequest,
  type JsyMetricRequest,
  type JsyMetricSnapshot,
  metricNews,
  metricRequest,
  metricState,
  readingText,
  sameMetric,
} from "./metric-state";
import { type JsyStatusTone, statusClass } from "./status";

/**
 * One value with its name. Give label and value, or a snapshot when the reading can grow old, be
 * refreshed or lead to a finding. A meter or a small line goes inside a dd element.
 */
@Component({
  selector: "jsy-metric",
  imports: [JsyButton, JsyTime],
  template: `
    @let item = metric();
    @let state = availability();
    <dl class="jsy-metric" [class.jsy-metric--positive]="look() === 'positive'"
      [class.jsy-metric--warning]="look() === 'warning'" [class.jsy-metric--negative]="look() === 'negative'"
      [attr.aria-busy]="item.refresh?.busy || null">
      <dt>{{ name() }}</dt>
      @if (state === "missing") {
        <dd>{{ item.status ?? words().missing }}</dd>
      } @else {
        <dd dir="auto">{{ text() }} @if (item.reading?.unit; as unit) { <small>{{ unit }}</small> }</dd>
      }
      <ng-content select="dd"/>
      @if (detail(); as detail) {
        <dd><span [class]="look() ? statusClass(look()) : ''">{{ detail }}</span></dd>
      }
      @if (hasFacts() && item.reading; as reading) {
        <dd class="jsy-cluster">
          @if (item.status || state === "stale") {
            <span class="jsy-status" [class.jsy-status--warning]="state === 'stale'">{{ item.status ?? words().stale }}</span>
          }
          @if (reading.time) {
            <time dir="auto" [attr.datetime]="reading.observedAt">{{ reading.time }}</time>
          } @else if (dated()) {
            <time [jsyTime]="reading.observedAt"></time>
          }
          @if (reading.age) { <span dir="auto">{{ reading.age }}</span> }
        </dd>
      }
      @if (why(); as reason) { <dd>{{ reason }}</dd> }
      @if (item.refresh || item.finding) {
        <dd class="jsy-cluster">
          @if (item.refresh; as command) {
            <button type="button" jsyButton [softDisabled]="!!command.busy" (click)="refresh()">
              {{ command.busy ? (command.pending ?? words().refreshing) : (command.label ?? words().refresh) }}<span class="jsy-sr-only"> · {{ name() }}</span>
            </button>
          }
          @if (item.finding; as finding) {
            <button type="button" jsyButton variant="quiet" (click)="inspect()">
              {{ finding.label ?? words().inspect }}<span class="jsy-sr-only"> · {{ name() }}</span>
            </button>
          }
        </dd>
      }
    </dl>
    <span role="status" aria-atomic="true" class="jsy-sr-only">{{ news() }}</span>
  `,
})
export class JsyMetric {
  readonly label = input("");
  /** Null or no number shows that there is no reading. */
  readonly value = input<number | string | null>(null);
  readonly unit = input<string>();
  readonly tone = input<JsyStatusTone>();
  /** One line below the value, for example what the number counts. */
  readonly detail = input<string>();
  readonly updated = input<Date | string | number | null>(null);
  /** Why the value is old or missing. It shows only then. */
  readonly reason = input<string>();
  /** Everything above in one object, with a source, a state and actions. It wins. */
  readonly snapshot = input<JsyMetricSnapshot | null>(null);
  readonly format = input<((value: number) => string) | null>(null);
  /**
   * What a screen reader hears: "changes" when a reading appears, grows old or goes missing and
   * the answer to Refresh, "all" also every new value.
   */
  readonly announce = input<"changes" | "all" | "off">("changes");
  readonly labels = input<Partial<JsyMetricLabels>>({});
  readonly refreshRequested = output<JsyMetricRequest>();
  readonly findingRequested = output<JsyFindingRequest>();

  protected readonly statusClass = statusClass;
  protected readonly words = injectLabels(
    "metric",
    {
      stale: "Last known",
      missing: "No data",
      unexplained: "The reason is unknown",
      refresh: "Refresh",
      refreshing: "Refreshing",
      inspect: "Details",
    },
    this.labels,
  );
  private readonly numbers = injectNumbers();
  private readonly injector = inject(Injector);

  protected readonly metric = computed<JsyMetricSnapshot>(() => {
    const value = this.value();
    const moment = this.updated();
    const time = moment === null ? null : timeOf(moment);
    return (
      this.snapshot() ?? {
        sourceId: "",
        label: this.label(),
        reading:
          value === null
            ? null
            : {
                value,
                unit: this.unit(),
                observedAt: time === null ? "" : new Date(time).toISOString(),
              },
      }
    );
  });
  protected readonly availability = computed(() => metricState(this.metric()));
  /** An old or missing value never stands there without a word about it. */
  protected readonly why = computed(() => {
    const own = this.metric().reason?.trim();
    if (own || this.availability() === "current") return own || null;
    return this.reason()?.trim() || this.words().unexplained;
  });
  protected readonly text = computed(() => {
    const value = this.metric().reading?.value;
    return readingText(value, this.format() ?? this.numbers) ?? "";
  });
  protected readonly name = computed(() => {
    const { label, source } = this.metric();
    return source ? `${label} · ${source}` : label;
  });
  protected readonly look = computed(
    () =>
      this.metric().tone ??
      this.tone() ??
      (this.availability() === "stale" ? "warning" : undefined),
  );
  protected readonly dated = computed(
    () => timeOf(this.metric().reading?.observedAt ?? "") !== null,
  );
  protected readonly hasFacts = computed(() => {
    const { status, reading } = this.metric();
    const state = this.availability();
    if (state === "missing") return false;
    return state === "stale" || !!status || !!reading?.time || !!reading?.age || this.dated();
  });
  protected readonly news = signal("");

  private last: JsyMetricSnapshot | null = null;
  private asked = false;
  private pressed = false;

  constructor() {
    effect(() => {
      if (this.why() === this.words().unexplained)
        tellDeveloper(
          `JSY metric: "${this.name()}" is ${this.availability()} without a reason. Give it with reason.`,
        );
    });
    effect(() => {
      const now = this.metric();
      const before = this.last;
      this.last = now;
      if (!before) return;
      untracked(() => {
        if (before.sourceId !== now.sourceId) {
          this.asked = false;
          this.news.set("");
        }
        if (metricNews(before, now, this.announce(), this.asked)) this.news.set(this.sentence());
        if (!now.refresh?.busy && !sameMetric(before, now)) this.asked = false;
      });
    });
  }

  private sentence() {
    const { refresh, reading, status } = this.metric();
    const words = this.words();
    if (refresh?.busy) return `${this.name()}. ${refresh.pending ?? words.refreshing}`;
    const state = this.availability();
    const value =
      state === "missing" ? null : [this.text(), reading?.unit].filter(Boolean).join(" ");
    const known = state === "current" ? null : words[state];
    return [this.name(), value, status ?? known, this.why()].filter(Boolean).join(". ");
  }

  protected refresh() {
    const item = this.metric();
    if (!item.refresh || item.refresh.busy || this.pressed) return;
    // The button keeps the focus. A second press counts only after the host had its turn.
    this.pressed = true;
    this.asked = true;
    afterNextRender(
      () => {
        this.pressed = false;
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
