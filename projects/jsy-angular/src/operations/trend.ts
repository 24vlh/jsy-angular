import {
  afterNextRender,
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
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyTrendLabels } from "../labels";
import { sameRecord } from "../same";
import { injectNumbers } from "./format";
import {
  chooseSample,
  type JsyRangeRequest,
  type JsySampleRequest,
  type JsyTrendSnapshot,
  nearestSample,
  plotTrend,
  retainSample,
  type TrendRow,
} from "./trend-state";
import { JsyTrendTable } from "./trend-table";

/**
 * One or two lines over a regular time line. Point at the chart, move the slider or open the table
 * to read the exact values. A live chart follows the newest reading until someone chooses a time.
 */
@Component({
  selector: "jsy-trend",
  imports: [JsyButton, JsyTrendTable],
  template: `
    @let source = snapshot();
    @let text = words();
    @let graph = plot();
    @let current = selected();
    @let cursor = shown();
    <figure class="jsy-trend jsy-stack" (keydown.escape)="preview.set(null)">
      <figcaption class="jsy-cluster" #caption tabindex="-1">
        <div class="jsy-cluster">
          <strong>{{source.title}}</strong>
          @if (cursor) {
            <span>{{preview() === null ? "" : text.preview}} {{cursor.label}}</span>
          }
        </div>
        @if (cursor) {
          <div class="jsy-cluster">
            <span>
              <svg class="jsy-trend__key" viewBox="0 0 28 16" aria-hidden="true">
                <path class="jsy-trend__line" d="M2 8H24"/>
              </svg>
              {{source.primary}} <strong dir="auto">{{reading(cursor.value)}}</strong>
            </span>
            @if (source.comparison) {
              <span>
                <svg class="jsy-trend__key" viewBox="0 0 28 16" aria-hidden="true">
                  <path class="jsy-trend__line jsy-trend__line--comparison" d="M2 8H24"/>
                </svg>
                {{source.comparison}} <strong dir="auto">{{reading(cursor.comparison)}}</strong>
              </span>
            }
          </div>
        }
      </figcaption>
      @if (graph.hasData && cursor) {
        <div class="jsy-chart__plot" aria-hidden="true">
          <div class="jsy-chart__scale">
            <span>{{number()(graph.max)}}</span>
            <span>{{number()((graph.max + graph.min) / 2)}}</span>
            <span>{{number()(graph.min)}}</span>
          </div>
          <svg class="jsy-trend__chart" aria-hidden="true"
            (pointermove)="$event.pointerType !== 'touch' && point($event, false)"
            (pointerleave)="preview.set(null)" (pointercancel)="preview.set(null)"
            (click)="point($event, true)">
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">
              @if (!source.comparison) { <path class="jsy-trend__area" [attr.d]="graph.primary.area"/> }
              <path class="jsy-trend__line" [attr.d]="graph.primary.path"/>
              @if (source.comparison) {
                <path class="jsy-trend__line jsy-trend__line--comparison" [attr.d]="graph.secondary.path"/>
              }
            </svg>
            @for (dot of graph.primary.isolated; track dot.x) {
              <circle class="jsy-trend__point" [attr.cx]="dot.x+'%'" [attr.cy]="dot.y+'%'"/>
            }
            @for (dot of graph.secondary.isolated; track dot.x) {
              <rect class="jsy-trend__point" [attr.x]="dot.x+'%'" [attr.y]="dot.y+'%'"
                width="9" height="9" transform="translate(-4.5 -4.5)"/>
            }
            <line class="jsy-trend__cursor" [attr.x1]="cursor.x+'%'" [attr.x2]="cursor.x+'%'" y1="0%" y2="100%"/>
            @if (cursor.y !== null) {
              <circle class="jsy-trend__point" [attr.cx]="cursor.x+'%'" [attr.cy]="cursor.y+'%'"/>
            }
            @if (cursor.other !== null) {
              <rect class="jsy-trend__point" [attr.x]="cursor.x+'%'" [attr.y]="cursor.other+'%'"
                width="9" height="9" transform="translate(-4.5 -4.5)"/>
            }
          </svg>
          <div class="jsy-chart__labels">
            <span>{{graph.rows[0].label}}</span>
            @if (graph.rows.length > 1) { <span>{{graph.rows[graph.rows.length - 1].label}}</span> }
          </div>
        </div>
      }
      <div role="status" aria-atomic="true" [class.jsy-sr-only]="graph.hasData && !selection().lost">
        @if (!graph.hasData) { {{text.empty}} }
        @else if (selection().lost; as lost) { {{text.expired(lost)}} }
      </div>
      <div class="jsy-cluster">
        @if (current && graph.rows.length > 1) {
          <!-- Resetting an enclosing form must keep the thumb on the inspected sample. -->
          <input #slider class="jsy-range" type="range" dir="ltr" min="0" [max]="graph.rows.length - 1"
            step="1" [attr.value]="current.index" [value]="current.index" [attr.aria-label]="text.inspect"
            [attr.aria-valuetext]="describe(current)"
            (focus)="preview.set(null)" (input)="slide(slider)"/>
        }
        @if (source.range; as range) {
          <button jsyButton type="button" [softDisabled]="!range.canGoEarlier || !current || null"
            (click)="move('earlier')">{{range.earlier ?? text.earlier}}</button>
          <button jsyButton type="button" [softDisabled]="!range.canGoLater || !current || null"
            (click)="move('later')">{{range.later ?? text.later}}</button>
        }
        <ng-content select="[jsyTrendActions]"/>
      </div>
      @if (current) {
        <details class="jsy-disclosure" #table (toggle)="listed.set(table.open)">
          <summary>{{text.table}}</summary>
          <div class="jsy-disclosure__body">
            @if (listed()) {
              <jsy-trend-table [snapshot]="source" [rows]="graph.rows" [currentId]="selection().id"
                [chosen]="selection().chosen" [words]="text" [format]="number()" (chosenId)="choose($event)"/>
            }
          </div>
        </details>
      }
    </figure>
  `,
})
export class JsyTrend implements OnChanges {
  readonly snapshot = input.required<JsyTrendSnapshot>();
  /** How numbers look. By default the way of the language, with at most three decimals. */
  readonly format = input<((value: number) => string) | null>(null);
  readonly labels = input<Partial<JsyTrendLabels>>({});
  /** Someone chose a time. */
  readonly sampleRequested = output<JsySampleRequest>();
  readonly rangeRequested = output<JsyRangeRequest>();

  protected readonly words = injectLabels(
    "trend",
    {
      inspect: "Show the value at",
      time: "Time",
      table: "All values",
      missing: "No value",
      empty: "No values in this period",
      preview: "Value under the pointer",
      expired: (time) => `${time} is outside this period. You see the newest value.`,
      earlier: "Earlier",
      later: "Later",
    },
    this.labels,
  );
  private readonly numbers = injectNumbers();
  protected readonly number = computed(() => this.format() ?? this.numbers);
  protected readonly plot = computed(() => plotTrend(this.snapshot()));
  protected readonly selection = linkedSignal({
    equal: sameRecord,
    source: this.snapshot,
    computation: retainSample,
  });
  protected readonly selected = computed(() => this.row(this.selection().id));
  /** The ID below the pointer. New readings leave it alone while it is still in the period. */
  protected readonly preview = linkedSignal<JsyTrendSnapshot, string | null>({
    source: this.snapshot,
    computation: (next, previous) =>
      previous?.source.seriesId === next.seriesId && this.row(previous?.value ?? null)
        ? (previous?.value ?? null)
        : null,
  });
  protected readonly shown = computed(() => this.row(this.preview()) ?? this.selected());
  protected readonly listed = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly slider = viewChild<ElementRef<HTMLInputElement>>("slider");
  private readonly caption = viewChild.required<ElementRef<HTMLElement>>("caption");

  ngOnChanges() {
    // When a focused row expires, recover focus only if the browser dropped it.
    const element = this.host.nativeElement;
    const doc = element.ownerDocument;
    const before = doc.activeElement;
    if (!before || !element.contains(before)) return;
    afterNextRender(
      () => {
        if (!before.isConnected && doc.activeElement === doc.body)
          (this.slider() ?? this.caption()).nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  private row(id: string | null) {
    return id === null ? undefined : this.plot().rows.find((row) => row.id === id);
  }

  protected reading(value: number | null) {
    if (value === null) return this.words().missing;
    const unit = this.snapshot().unit;
    return unit ? `${this.number()(value)} ${unit}` : this.number()(value);
  }

  protected describe(row: TrendRow) {
    const { primary, comparison } = this.snapshot();
    const values = [row.label, `${primary} ${this.reading(row.value)}`];
    if (comparison) values.push(`${comparison} ${this.reading(row.comparison)}`);
    return values.join(" · ");
  }

  /** Show a time that another control names. It sends no request back. */
  selectSample(request: JsySampleRequest): boolean {
    return untracked(() => {
      const snapshot = this.snapshot();
      const selection =
        request.seriesId === (snapshot.seriesId ?? "")
          ? chooseSample(snapshot, request.sampleId)
          : null;
      if (!selection) return false;
      this.preview.set(null);
      this.selection.set(selection);
      return true;
    });
  }

  protected slide(slider: HTMLInputElement) {
    // A source switch can restore the previous index before Angular renders.
    // In that case the binding is unchanged, but the native thumb has moved.
    afterNextRender(
      () => {
        const row = this.selected();
        if (row && this.slider()?.nativeElement === slider && slider.valueAsNumber !== row.index)
          slider.valueAsNumber = row.index;
      },
      { injector: this.injector },
    );
    this.choose(this.plot().rows[slider.valueAsNumber]?.id);
  }

  protected choose(id: string | undefined) {
    if (id === undefined) return;
    const request = { seriesId: this.snapshot().seriesId ?? "", sampleId: id };
    if (this.selectSample(request)) this.sampleRequested.emit(request);
  }

  protected point(event: MouseEvent, commit: boolean) {
    const { left, width } = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    const { rows } = this.plot();
    const row = rows[nearestSample((event.clientX - left) / width, rows.length)];
    if (commit) this.choose(row?.id);
    else if (row) this.preview.set(row.id === this.selection().id ? null : row.id);
  }

  protected move(direction: JsyRangeRequest["direction"]) {
    const { seriesId = "", range } = this.snapshot();
    const { rows } = this.plot();
    if (!rows.length || !(direction === "earlier" ? range?.canGoEarlier : range?.canGoLater))
      return;
    this.preview.set(null);
    this.rangeRequested.emit({
      seriesId,
      direction,
      firstId: rows[0].id,
      lastId: rows[rows.length - 1].id,
    });
  }
}
