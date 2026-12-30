import { Component, computed, input, numberAttribute } from "@angular/core";
import { injectLabels, type JsyChartLabels } from "../labels";
import { CHART_WORDS, injectValues } from "./chart-words";
import { type JsyPart, type SharePart, sharesOf } from "./share-state";

/**
 * One whole and its parts. The names stand beside the amounts, so nobody has to measure by eye. Of
 * more than six parts the smallest go together, and the table has each of them.
 */
@Component({
  selector: "jsy-shares",
  template: `
    @let text = words();
    @let picture = plot();
    <figure class="jsy-chart">
      <figcaption>
        <h3 class="jsy-chart__title" [attr.aria-level]="headingLevel()">{{ heading() }}</h3>
        @if (note(); as more) { <p class="jsy-chart__note">{{ more }}</p> }
      </figcaption>
      @if (!picture.parts.length || picture.whole === 0) {
        <p>{{ text.empty }}</p>
      } @else {
        @if (picture.whole === null) {
          <p>{{ text.unknown }}</p>
        } @else {
          <div class="jsy-share" aria-hidden="true">
            @for (part of picture.drawn; track $index) {
              @if (part.value) { <span [attr.data-jsy-series]="part.mark" [style.--jsy-value]="part.value"></span> }
            }
          </div>
        }
        <ul class="jsy-legend">
          @for (part of picture.drawn; track $index) {
            <li [attr.data-jsy-series]="part.mark">{{ nameOf(part) }} <bdi class="jsy-legend__value">{{ values.text(part.value) }}</bdi></li>
          }
        </ul>
        <details class="jsy-disclosure">
          <summary>{{ text.table }}</summary>
          <div class="jsy-disclosure__body">
            <table class="jsy-table" [attr.aria-label]="heading()">
              <thead>
                <tr>
                  <th scope="col">{{ text.name }}</th>
                  <th scope="col" class="jsy-table__number">{{ text.value }}</th>
                  <th scope="col" class="jsy-table__number">{{ text.share }}</th>
                </tr>
              </thead>
              <tbody>
                @for (part of picture.parts; track $index) {
                  <tr>
                    <th scope="row">{{ part.name }}</th>
                    <td class="jsy-table__number"><bdi>{{ values.text(part.value) }}</bdi></td>
                    <td class="jsy-table__number"><bdi>{{ part.share === null ? text.missing : values.percent(part.share) }}</bdi></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </details>
      }
    </figure>
  `,
})
export class JsyShares {
  /** Says what is divided, best with the whole in it, such as "412 GB of 512 GB in use". */
  readonly heading = input.required<string>();
  readonly note = input<string | null>(null);
  readonly parts = input.required<readonly JsyPart[]>();
  readonly unit = input("");
  /** How amounts look. By default the way of the language. */
  readonly format = input<((value: number) => string) | null>(null);
  readonly headingLevel = input(3, { transform: numberAttribute });
  readonly labels = input<Partial<JsyChartLabels>>({});

  protected readonly words = injectLabels("charts", CHART_WORDS, this.labels);
  protected readonly values = injectValues(this.words, this.unit, this.format);
  protected readonly plot = computed(() => sharesOf(this.parts()));

  protected nameOf({ name, count }: SharePart) {
    return name ?? this.words().others(count);
  }
}
