import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  numberAttribute,
  signal,
} from "@angular/core";
import { injectLabels, type JsyChartLabels } from "../labels";
import { type JsyBar, plotBars } from "./bar-state";
import { CHART_WORDS, injectValues } from "./chart-words";

/**
 * Compares a few things by one number each. It is a table with its numbers drawn, so it needs no
 * second one. Give the largest first. A negative value points to the other side.
 */
@Component({
  selector: "jsy-bars",
  template: `
    @let text = words();
    @let picture = plot();
    <figure class="jsy-chart">
      <figcaption>
        <h3 class="jsy-chart__title" [attr.aria-level]="headingLevel()">{{ heading() }}</h3>
        @if (note(); as more) { <p class="jsy-chart__note">{{ more }}</p> }
      </figcaption>
      @if (picture.rows.length) {
        <table class="jsy-bars" [attr.aria-label]="heading()" [style.--jsy-chart-max]="picture.max"
          [style.--jsy-bars-room]="picture.room">
          <thead class="jsy-sr-only">
            <tr>
              <th scope="col">{{ name() ?? text.name }}</th>
              @if (picture.below) { <th scope="col">{{ text.below }}</th> }
              <th scope="col">{{ picture.below ? text.above : text.value }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of picture.rows; track row.id) {
              @let value = row.value;
              @let negative = value !== null && value < 0;
              <tr>
                <th scope="row">{{ row.name }}</th>
                @if (picture.below) {
                  <!-- The other direction of writing lets the bar begin at zero and grow away from it. -->
                  <td [attr.dir]="back()" [style.--jsy-value]="negative ? -value : null">
                    @if (negative) { <bdi>{{ row.text }}</bdi> }
                  </td>
                }
                <td [style.--jsy-value]="value === null || negative ? null : value">
                  @if (value === null) { <span class="jsy-text-muted">{{ row.text }}</span> }
                  @else if (!negative) { <bdi>{{ row.text }}</bdi> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <p>{{ text.empty }}</p>
      }
    </figure>
  `,
})
export class JsyBars {
  /** Says what is counted. */
  readonly heading = input.required<string>();
  /** One more line, such as the period or the source. */
  readonly note = input<string | null>(null);
  readonly bars = input.required<readonly JsyBar[]>();
  /** Heads the names for people who listen to the table, such as "Station". */
  readonly name = input<string | null>(null);
  readonly unit = input("");
  /** How numbers look. By default the way of the language. */
  readonly format = input<((value: number) => string) | null>(null);
  readonly headingLevel = input(3, { transform: numberAttribute });
  readonly labels = input<Partial<JsyChartLabels>>({});

  protected readonly words = injectLabels("charts", CHART_WORDS, this.labels);
  private readonly values = injectValues(this.words, this.unit, this.format);
  protected readonly plot = computed(() => plotBars(this.bars(), this.values.text));
  /** The direction against the one of the page. A server does not know it and takes the usual one. */
  protected readonly back = signal<"ltr" | "rtl">("rtl");

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      if (getComputedStyle(host).direction === "rtl") this.back.set("ltr");
    });
  }
}
