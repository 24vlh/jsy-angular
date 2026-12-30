import {
  Component,
  computed,
  input,
  linkedSignal,
  model,
  numberAttribute,
  signal,
} from "@angular/core";
import { injectRoom } from "../frame/room";
import { injectLabels, type JsyChartLabels } from "../labels";
import {
  chartRows,
  drawnValues,
  type JsyChartKind,
  type JsyChartPeriod,
  type JsyChartSeries,
  type Mark,
  type Marks,
  mostSeries,
  periodAt,
  periodLabels,
  placeOf,
  plotChart,
  seriesId,
  seriesMarks,
  unique,
} from "./chart-state";
import { JsyChartTable } from "./chart-table";
import { CHART_WORDS, injectValues } from "./chart-words";

interface MarkSource {
  readonly series: readonly JsyChartSeries[];
  readonly drawn: readonly string[] | null;
  readonly kind: JsyChartKind;
}

interface Place {
  readonly index: number;
  readonly name: string;
  /** False until someone reads another period. The picture then shows the last one. */
  readonly chosen: boolean;
}

/** The same dashes that JSY CSS takes when a page has no colours, so a line can be named without its colour. */
const DASHES: Partial<Record<Mark, string>> = { 2: "7 4", 3: "2 3", 4: "9 3 2 3" };

/**
 * Several series over the same periods, as lines, as columns side by side or stacked. Point at a
 * period, touch it or move to it with the arrow keys to read its values. The table below has all of
 * them. A value that nobody knows leaves a gap.
 */
@Component({
  selector: "jsy-chart",
  imports: [JsyChartTable],
  template: `
    @let text = words();
    @let picture = plot();
    @let reading = current();
    @let lines = kind() === "lines";
    <figure class="jsy-chart">
      <figcaption>
        <h3 class="jsy-chart__title" [attr.aria-level]="headingLevel()">{{ heading() }}</h3>
        @if (note(); as more) { <p class="jsy-chart__note">{{ more }}</p> }
      </figcaption>
      @if (picture && reading) {
        @if (lines && reading.values.length > 1) {
          <!-- The same line as in the picture stands before each name. A list item would draw a mark of its own. -->
          <div class="jsy-legend" role="list">
            @for (one of reading.values; track one.mark) {
              <span role="listitem" [attr.data-jsy-series]="one.mark">
                <svg class="jsy-trend__key" viewBox="0 0 28 16" aria-hidden="true">
                  <path class="jsy-trend__line" d="M2 8H26" [attr.data-jsy-series]="one.mark" [attr.stroke-dasharray]="dashes[one.mark]"/>
                </svg>
                {{ one.name }}
              </span>
            }
          </div>
        } @else if (!lines && (reading.values.length > 1 || picture.gaps)) {
          <ul class="jsy-legend">
            @for (one of reading.values; track one.mark) { <li [attr.data-jsy-series]="one.mark">{{ one.name }}</li> }
            @if (picture.gaps) { <li class="jsy-chart__missing">{{ text.missing }}</li> }
          </ul>
        }
        <div class="jsy-chart__plot" [style.--jsy-chart-max]="picture.scale.max - picture.scale.min"
          [style.--jsy-chart-at]="reading.at" [attr.data-jsy-active]="active() ? '' : null"
          (pointerdown)="point($event, reader, labels)" (pointermove)="point($event, reader, labels)"
          (mousedown)="$event.preventDefault()" (pointerup)="stay(reader)"
          (pointerleave)="$event.pointerType !== 'touch' && leave(reader)" (pointercancel)="leave(reader)">
          <div class="jsy-chart__scale" aria-hidden="true">
            @for (step of picture.scale.steps; track step) { <span>{{ values.number(step) }}</span> }
          </div>
          @if (picture.columns; as columns) {
            @if (columns.apart) {
              <div class="jsy-chart__columns" aria-hidden="true">
                @for (row of rows(); track row.index) { <div [attr.data-jsy-current]="isRead(row.index)"></div> }
              </div>
            }
            <div class="jsy-chart__columns" [class.jsy-chart__columns--stacked]="columns.stacked" aria-hidden="true">
              @for (column of columns.columns; track $index) {
                <div [attr.data-jsy-current]="columns.apart ? null : isRead($index)">
                  @for (part of column; track $index) {
                    @switch (part.kind) {
                      @case ("bar") {<span class="jsy-chart__bar" [attr.data-jsy-series]="part.mark" [style.--jsy-value]="part.size"></span>}
                      @case ("room") {<svg width="1" [attr.height]="part.share + '%'" aria-hidden="true"></svg>}
                      @case ("gap") {<span class="jsy-chart__missing"></span>}
                    }
                  }
                </div>
              }
            </div>
          }
          @if (lines || picture.zero !== null) {
            <svg class="jsy-chart__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              @if (picture.zero !== null) { <path class="jsy-trend__cursor" [attr.d]="'M0 ' + picture.zero + 'H100'"/> }
              @for (line of picture.lines; track line.mark) {
                <path class="jsy-trend__line" [attr.data-jsy-series]="line.mark" [attr.stroke-dasharray]="dashes[line.mark]"
                  [attr.d]="line.path"/>
                @if (line.dots) { <path class="jsy-trend__end" [attr.data-jsy-series]="line.mark" [attr.d]="line.dots"/> }
              }
            </svg>
          }
          <div class="jsy-chart__labels" #labels aria-hidden="true">
            @for (label of places(); track $index) { <span>{{ label }}</span> }
          </div>
          @if (lines) {
            <span class="jsy-chart__cursor"></span>
            @for (one of reading.values; track one.mark) {
              <span class="jsy-chart__point" [attr.data-jsy-series]="one.mark" [hidden]="one.value === null"
                [style.--jsy-value]="(one.value ?? 0) - picture.scale.min"></span>
            }
          }
          <!-- Resetting an enclosing form must keep the thumb on the period that is read. -->
          <input #reader class="jsy-chart__reader" type="range" min="0" step="1" [max]="rows().length - 1"
            [attr.value]="reading.index" [value]="reading.index" [attr.aria-label]="text.inspect(heading())"
            [attr.aria-valuetext]="reading.words" (input)="read(reader.valueAsNumber)" (focus)="active.set(true)"
            (blur)="active.set(false)" (keydown.escape)="active.set(false)"/>
          <div class="jsy-chart__reading" aria-hidden="true">
            <strong>{{ reading.title }}</strong>
            <ul class="jsy-legend jsy-legend--rows" [class.jsy-legend--lines]="lines">
              @for (one of reading.values; track one.mark) {
                <li [attr.data-jsy-series]="one.mark">{{ one.name }} <bdi class="jsy-legend__value">{{ values.text(one.value) }}</bdi></li>
              }
            </ul>
          </div>
        </div>
      } @else {
        <p>{{ listed().length && !marks().size ? text.none : text.empty }}</p>
      }
      @if (listed().length > most()) {
        <details class="jsy-disclosure">
          <summary>{{ text.choose(marks().size, listed().length) }}</summary>
          <div class="jsy-disclosure__body">
            <fieldset class="jsy-choices">
              <legend>{{ text.most(most()) }}</legend>
              @for (one of listed(); track idOf(one)) {
                @let shown = marks().has(idOf(one));
                <label class="jsy-choice">
                  <input #box type="checkbox" class="jsy-checkbox" [checked]="shown"
                    [disabled]="!shown && marks().size >= most()" (change)="draw(idOf(one), box.checked)"/>
                  {{ one.name }}
                </label>
              }
            </fieldset>
          </div>
        </details>
      }
      @if (picture) {
        <details class="jsy-disclosure" #table (toggle)="opened.set(table.open)">
          <summary>{{ text.table }}</summary>
          <div class="jsy-disclosure__body">
            @if (opened()) {
              <jsy-chart-table [label]="heading()" [first]="periodName() ?? text.period" [rows]="rows()"
                [series]="listed()" [total]="kind() === 'stacked' ? text.total : null" [text]="values.text"/>
            }
          </div>
        </details>
      }
    </figure>
  `,
})
export class JsyChart {
  /** Says what is counted. */
  readonly heading = input.required<string>();
  /** One more line, such as the source or the reason for a gap. */
  readonly note = input<string | null>(null);
  readonly periods = input.required<readonly (string | JsyChartPeriod)[]>();
  /** The most important first. More of them than people can tell apart wait below the picture. */
  readonly series = input.required<readonly JsyChartSeries[]>();
  readonly kind = input<JsyChartKind>("lines");
  /** Heads the periods in the table, such as "Month". */
  readonly periodName = input<string | null>(null);
  readonly unit = input("");
  /** How numbers look. By default the way of the language. */
  readonly format = input<((value: number) => string) | null>(null);
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** The IDs of the series in the picture, or null for the first ones. */
  readonly drawn = model<readonly string[] | null>(null);
  readonly labels = input<Partial<JsyChartLabels>>({});

  protected readonly words = injectLabels("charts", CHART_WORDS, this.labels);
  protected readonly values = injectValues(this.words, this.unit, this.format);
  protected readonly dashes = DASHES;
  protected readonly idOf = seriesId;
  private readonly room = injectRoom();

  protected readonly listed = computed(() => unique(this.series()));
  protected readonly most = computed(() => mostSeries(this.kind(), this.listed().length));
  protected readonly marks = linkedSignal<MarkSource, Marks>({
    source: () => ({ series: this.listed(), drawn: this.drawn(), kind: this.kind() }),
    computation: ({ series, drawn, kind }, previous) =>
      seriesMarks(series, drawn, kind, previous?.source.kind === kind ? previous.value : undefined),
  });
  protected readonly rows = computed(() => chartRows(this.periods(), this.listed(), this.marks()));
  protected readonly plot = computed(() =>
    plotChart(this.kind(), this.rows(), this.listed(), this.marks()),
  );
  protected readonly places = computed(() =>
    periodLabels(this.periods(), this.kind(), this.room.width()),
  );
  /** Somebody reads a value now. */
  protected readonly active = signal(false);
  protected readonly opened = signal(false);

  /** New periods leave the one that someone reads. Everybody else sees the last one. */
  private readonly place = linkedSignal<readonly string[], Place>({
    source: () => this.rows().map(({ name }) => name),
    computation: (names, previous) => {
      const last = names.length - 1;
      const newest = { index: last, name: names[last] ?? "", chosen: false };
      if (!previous?.value.chosen) return newest;
      const { index, name } = previous.value;
      if (names[index] === name) return previous.value;
      const moved = names.indexOf(name);
      return moved < 0 ? newest : { index: moved, name, chosen: true };
    },
  });
  protected readonly current = computed(() => {
    const row = this.rows()[this.place().index];
    if (!row) return null;
    const { total: sum, others } = this.words();
    const listed = this.listed();
    const kind = this.kind();
    const values = drawnValues(row, listed, this.marks(), kind).map((one) => ({
      ...one,
      name: one.name ?? others(listed.length - this.marks().size),
    }));
    const total =
      kind === "stacked" && row.total !== null ? `${sum} ${this.values.text(row.total)}` : null;
    const read = values.map(({ name, value }) => `${name} ${this.values.text(value)}`).join(", ");
    return {
      index: row.index,
      at: placeOf(kind, row.index, this.rows().length),
      values,
      title: total ? `${row.name} · ${total}` : row.name,
      words: `${row.name}. ${total ? `${total}. ` : ""}${read}`,
    };
  });

  protected isRead(index: number) {
    return this.active() && index === this.place().index ? "" : null;
  }

  protected read(index: number) {
    const row = this.rows()[index];
    if (!row) return;
    this.active.set(true);
    this.place.set({ index, name: row.name, chosen: true });
  }

  protected point(event: PointerEvent, reader: HTMLElement, labels: HTMLElement) {
    // In a narrow place the values stand below the picture. Nobody chooses a period there.
    if (event.clientY > labels.getBoundingClientRect().bottom) return;
    const { left, width } = reader.getBoundingClientRect();
    this.read(periodAt(this.kind(), (event.clientX - left) / width, this.rows().length));
  }

  /** After a press the arrow keys go on from here. */
  protected stay(reader: HTMLElement) {
    if (this.active()) reader.focus({ preventScroll: true });
  }

  protected leave(reader: HTMLElement) {
    if (reader.ownerDocument.activeElement !== reader) this.active.set(false);
  }

  protected draw(id: string, wanted: boolean) {
    this.drawn.set(
      this.listed()
        .map(seriesId)
        .filter((one) => (one === id ? wanted : this.marks().has(one))),
    );
  }
}
