import { Component, computed, input, linkedSignal } from "@angular/core";
import { JsyPagination } from "../data/pagination";
import type { ChartRow, JsyChartSeries } from "./chart-state";

const PAGE = 100;
/** In em: a name of a period, and a column with its heading. */
const FIRST = 7;
const COLUMN = 7;

/** The same numbers in words. Apart from the picture, so that reading there never touches its rows. */
@Component({
  selector: "jsy-chart-table",
  imports: [JsyPagination],
  host: { class: "jsy-stack" },
  template: `
    <!-- A keyboard stop, so that the arrow keys scroll a wide table. -->
    <section class="jsy-table-scroll" tabindex="0" [attr.aria-label]="label()">
      <table class="jsy-table" [attr.aria-label]="label()" [attr.aria-rowcount]="rows().length + 1"
        [style.--jsy-table-min]="width()">
        <thead>
          <tr>
            <th scope="col">{{ first() }}</th>
            @for (one of series(); track $index) { <th scope="col" class="jsy-table__number">{{ one.name }}</th> }
            @if (total(); as name) { <th scope="col" class="jsy-table__number">{{ name }}</th> }
          </tr>
        </thead>
        <tbody>
          @for (row of shown(); track row.index) {
            <tr [attr.aria-rowindex]="row.index + 2">
              <th scope="row">{{ row.name }}</th>
              @for (value of row.values; track $index) {
                <td class="jsy-table__number"><bdi>{{ text()(value) }}</bdi></td>
              }
              @if (total()) { <td class="jsy-table__number"><bdi>{{ text()(row.total) }}</bdi></td> }
            </tr>
          }
        </tbody>
      </table>
    </section>
    <jsy-pagination [total]="rows().length" [pageSize]="size" [(page)]="page"/>
  `,
})
export class JsyChartTable {
  readonly label = input.required<string>();
  /** Heads the column with the periods. */
  readonly first = input.required<string>();
  /** Heads a last column with the sums, or null. */
  readonly total = input.required<string | null>();
  readonly rows = input.required<readonly ChartRow[]>();
  readonly series = input.required<readonly JsyChartSeries[]>();
  readonly text = input.required<(value: number | null) => string>();

  protected readonly size = PAGE;
  protected readonly page = linkedSignal<number, number>({
    source: () => this.rows().length,
    computation: (count, previous) =>
      Math.min(previous?.value ?? 1, Math.max(1, Math.ceil(count / PAGE))),
  });
  protected readonly shown = computed(() =>
    this.rows().slice((this.page() - 1) * PAGE, this.page() * PAGE),
  );
  protected readonly width = computed(
    () => `${FIRST + COLUMN * (this.series().length + (this.total() ? 1 : 0))}em`,
  );
}
