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
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import {
  type JsyRangeRequest,
  type JsySampleRequest,
  type JsyTrendLabels,
  type JsyTrendSample,
  type JsyTrendSnapshot,
  nearestSample,
  plotTrend,
  retainSample,
} from "./trend-state";

@Component({
  selector: "jsy-trend",
  imports: [JsyButton],
  template: `
    @let source = snapshot();
    @let words = labels();
    @let graph = plot();
    @let current = selected();
    @let cursor = shown();
    <figure class="jsy-trend jsy-stack" (keydown.escape)="preview.set(null)">
      <figcaption class="jsy-cluster" #caption tabindex="-1">
        <div class="jsy-cluster">
          <strong>{{source.title}}</strong>
          @if (cursor) {
            <span>{{preview() === null ? '' : words.preview}} {{cursor.sample.label}}</span>
          }
        </div>
        @if (cursor) {
          <div class="jsy-cluster">
            <span>
              <svg class="jsy-trend__key" viewBox="0 0 28 16" aria-hidden="true">
                <path class="jsy-trend__line" d="M2 8H24"/>
              </svg>
              {{source.primary}} <strong dir="auto">{{reading(cursor.sample.value)}}</strong>
            </span>
            @if (source.comparison) {
              <span>
                <svg class="jsy-trend__key" viewBox="0 0 28 16" aria-hidden="true">
                  <path class="jsy-trend__line jsy-trend__line--comparison" d="M2 8H24"/>
                </svg>
                {{source.comparison}} <strong dir="auto">{{reading(cursor.sample.comparison)}}</strong>
              </span>
            }
          </div>
        }
      </figcaption>
      @if (graph.hasData && cursor) {
        <div class="jsy-trend__plot" aria-hidden="true">
          <div class="jsy-trend__scale"><span>{{source.max}}</span><span>{{source.min}}</span></div>
          <svg class="jsy-trend__chart" aria-hidden="true"
            (pointermove)="$event.pointerType !== 'touch' && point($event, false)"
            (pointerleave)="preview.set(null)" (pointercancel)="preview.set(null)"
            (click)="point($event, true)">
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">
              <path class="jsy-trend__grid" d="M0 0H100 M0 50H100 M0 100H100"/>
              <path class="jsy-trend__line" [attr.d]="graph.primary.path"/>
              @if (source.comparison) {
                <path class="jsy-trend__line jsy-trend__line--comparison" [attr.d]="graph.secondary.path"/>
              }
            </svg>
            @for (dot of graph.primary.isolated; track dot.x) {
              <circle class="jsy-trend__point" [attr.cx]="dot.x+'%'" [attr.cy]="dot.y+'%'" r="1"/>
            }
            @for (dot of graph.secondary.isolated; track dot.x) {
              <rect class="jsy-trend__point" [attr.x]="dot.x+'%'" [attr.y]="dot.y+'%'"
                width="2" height="2" transform="translate(-1 -1)"/>
            }
            <line class="jsy-trend__cursor" [attr.x1]="cursor.x+'%'" [attr.x2]="cursor.x+'%'" y1="0%" y2="100%"/>
            @if (cursor.y !== null) {
              <circle class="jsy-trend__point" [attr.cx]="cursor.x+'%'" [attr.cy]="cursor.y+'%'" r="3"/>
            }
            @if (cursor.other !== null) {
              <rect class="jsy-trend__point" [attr.x]="cursor.x+'%'" [attr.y]="cursor.other+'%'"
                width="6" height="6" transform="translate(-3 -3)"/>
            }
          </svg>
          <div class="jsy-trend__period">
            <span>{{graph.rows[0].sample.label}}</span>
            @if (graph.rows.length > 1) { <span>{{graph.rows[graph.rows.length - 1].sample.label}}</span> }
          </div>
        </div>
      }
      <div role="status" aria-atomic="true" [class.jsy-sr-only]="graph.hasData && !selection().expired">
        @if (!graph.hasData) { {{words.empty}} }
        @if (selection().expired && current) { {{words.expired}} {{current.sample.label}} }
      </div>
      <div class="jsy-cluster">
        @if (current && graph.rows.length > 1) {
          <!-- Resetting an enclosing form must keep the thumb on the inspected sample. -->
          <input #slider class="jsy-range" type="range" dir="ltr" min="0" [max]="graph.rows.length - 1"
            step="1" [attr.value]="current.index" [value]="current.index" [attr.aria-label]="words.inspect"
            [attr.aria-valuetext]="describe(current.sample)"
            (focus)="preview.set(null)" (input)="slide(slider)"/>
        }
        @if (source.range; as range) {
          <button jsyButton type="button" [attr.aria-disabled]="!range.canGoEarlier || !current || null"
            (click)="move('earlier')">{{range.earlier}}</button>
          <button jsyButton type="button" [attr.aria-disabled]="!range.canGoLater || !current || null"
            (click)="move('later')">{{range.later}}</button>
        }
        <ng-content select="[jsyTrendActions]"/>
      </div>
      @if (current) {
        <details class="jsy-disclosure">
          <summary>{{words.table}}</summary>
          <div class="jsy-disclosure__body">
            <div class="jsy-table-scroll">
              <table class="jsy-table jsy-table--stacked jsy-table--actions" [attr.aria-label]="source.title">
                <thead>
                  <tr>
                    <th scope="col">{{words.time}}</th>
                    <th scope="col" class="jsy-table__number">{{source.primary}} ({{source.unit}})</th>
                    @if (source.comparison) {
                      <th scope="col" class="jsy-table__number">{{source.comparison}} ({{source.unit}})</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of graph.rows; track row.sample.id) {
                    <tr [attr.aria-current]="row === current || null">
                      <th scope="row">
                        <button jsyButton type="button" variant="quiet" [attr.aria-pressed]="row === current"
                          (click)="choose(row.index)">{{row.sample.label}}</button>
                      </th>
                      <td class="jsy-table__number">
                        <span class="jsy-table__label" aria-hidden="true">{{source.primary}} ({{source.unit}})</span>
                        <bdi>{{row.sample.value ?? words.missing}}</bdi>
                      </td>
                      @if (source.comparison) {
                        <td class="jsy-table__number">
                          <span class="jsy-table__label" aria-hidden="true">{{source.comparison}} ({{source.unit}})</span>
                          <bdi>{{row.sample.comparison ?? words.missing}}</bdi>
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </details>
      }
    </figure>
  `,
})
export class JsyTrend implements OnChanges {
  readonly snapshot = input.required<JsyTrendSnapshot>();
  readonly labels = input.required<JsyTrendLabels>();
  readonly sampleRequested = output<JsySampleRequest>();
  readonly rangeRequested = output<JsyRangeRequest>();

  protected readonly plot = computed(() => plotTrend(this.snapshot()));
  protected readonly selection = linkedSignal({
    source: this.snapshot,
    computation: retainSample,
  });
  protected readonly selected = computed(() => {
    const id = this.selection().id;
    return this.plot().rows.find((row) => row.sample.id === id);
  });
  // Replacing a snapshot always ends the pointer preview, even if the IDs match.
  protected readonly preview = linkedSignal({
    source: this.snapshot,
    computation: (): number | null => null,
  });
  protected readonly shown = computed(() => {
    const index = this.preview();
    return index === null ? this.selected() : this.plot().rows[index];
  });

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

  protected reading(value: number | null | undefined) {
    return value == null ? this.labels().missing : `${value} ${this.snapshot().unit}`;
  }

  protected describe(sample: JsyTrendSample) {
    const { primary, comparison } = this.snapshot();
    const values = [sample.label, `${primary} ${this.reading(sample.value)}`];
    if (comparison) values.push(`${comparison} ${this.reading(sample.comparison)}`);
    return values.join(" · ");
  }

  /** Select a known sample from another control, without echoing a user request. */
  selectSample(request: JsySampleRequest): boolean {
    const { seriesId, samples } = this.snapshot();
    if (request.seriesId !== seriesId || !samples.some((row) => row.id === request.sampleId))
      return false;
    this.preview.set(null);
    this.selection.set({ id: request.sampleId, expired: false });
    return true;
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
    this.choose(slider.valueAsNumber);
  }

  protected choose(index: number) {
    const sample = this.snapshot().samples[index];
    if (!sample) return;
    const request = { seriesId: this.snapshot().seriesId, sampleId: sample.id };
    if (this.selectSample(request)) this.sampleRequested.emit(request);
  }

  protected point(event: MouseEvent, commit: boolean) {
    const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    const index = nearestSample(
      (event.clientX - rect.left) / rect.width,
      this.snapshot().samples.length,
    );
    if (index < 0) return;
    if (commit) this.choose(index);
    else this.preview.set(index === this.selected()?.index ? null : index);
  }

  protected move(direction: JsyRangeRequest["direction"]) {
    const { seriesId, samples, range } = this.snapshot();
    if (!samples.length || !(direction === "earlier" ? range?.canGoEarlier : range?.canGoLater))
      return;
    this.preview.set(null);
    this.rangeRequested.emit({
      seriesId,
      direction,
      firstId: samples[0].id,
      lastId: samples[samples.length - 1].id,
    });
  }
}
