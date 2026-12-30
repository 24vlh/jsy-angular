import { booleanAttribute, Component, computed, input } from "@angular/core";
import { optionalNumber } from "./format";
import { sparkline } from "./sparkline-state";

/**
 * A small line beside a written measurement. Give it a label when the numbers
 * are not in the text beside it. Without one it is hidden from screen readers.
 */
@Component({
  selector: "jsy-sparkline",
  template: `
    @let drawn = shape();
    <svg class="jsy-sparkline" [class.jsy-sparkline--wide]="wide()"
      [attr.role]="label() ? 'img' : null" [attr.aria-label]="label() || null"
      [attr.aria-hidden]="label() ? null : true">
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">
        @if (drawn.line) {
          <path class="jsy-trend__area" [attr.d]="drawn.area"/>
          <path class="jsy-trend__line" [attr.d]="drawn.line"/>
        }
      </svg>
      @for (dot of drawn.dots; track dot.x) {
        <circle class="jsy-trend__point" [attr.cx]="dot.x + '%'" [attr.cy]="dot.y + '%'"/>
      }
    </svg>
  `,
})
export class JsySparkline {
  /** Readings in order of time, equally far apart. Null where one is missing. */
  readonly values = input.required<readonly (number | null)[]>();
  /** The scale. Left out, it runs from the smallest to the largest reading. */
  readonly min = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly max = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly label = input("");
  /** As wide as its box. */
  readonly wide = input(false, { transform: booleanAttribute });

  protected readonly shape = computed(() => sparkline(this.values(), this.min(), this.max()));
}
