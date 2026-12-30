import { computed, Directive, inject, input, LOCALE_ID, numberAttribute } from "@angular/core";
import { injectNumbers, optionalNumber } from "./format";
import { meterReading } from "./meter-state";

/**
 * How full, warm or busy something is. Write the value beside it too, because a bar alone gives
 * no number. Without a reading it is hidden.
 */
@Directive({
  selector: "meter[jsyMeter]",
  exportAs: "jsyMeter",
  host: {
    class: "jsy-meter",
    "[class.jsy-meter--warning]": 'tone() === "warning"',
    "[class.jsy-meter--negative]": 'tone() === "negative"',
    "[attr.min]": "min()",
    "[attr.max]": "max()",
    "[attr.value]": "reading()?.value ?? null",
    "[attr.high]": "limit()",
    "[attr.optimum]": "limit() === undefined ? null : min()",
    "[attr.aria-label]": "label()",
    "[attr.aria-valuetext]": "spoken()",
    "[hidden]": "!reading()",
  },
})
export class JsyMeter {
  readonly label = input.required<string>();
  readonly value = input.required<number | undefined, unknown>({ transform: optionalNumber });
  readonly min = input(0, { transform: numberAttribute });
  readonly max = input(100, { transform: numberAttribute });
  /** From here on the bar warns. */
  readonly warnAt = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  /** From here on it shows a problem. */
  readonly criticalAt = input<number | undefined, unknown>(undefined, {
    transform: optionalNumber,
  });
  readonly unit = input<string>();
  /** What a screen reader says, for example "14 of 16 GB". By default the value or the share. */
  readonly valueText = input<string>();

  protected readonly limit = computed(() => this.warnAt() ?? this.criticalAt());
  private readonly numbers = injectNumbers();
  private readonly percent = new Intl.NumberFormat(inject(LOCALE_ID), { style: "percent" });
  readonly reading = computed(() =>
    meterReading(this.value(), {
      min: this.min(),
      max: this.max(),
      warnAt: this.warnAt(),
      criticalAt: this.criticalAt(),
    }),
  );
  /** For the words beside the bar. */
  readonly tone = computed(() => this.reading()?.tone ?? null);
  protected readonly spoken = computed(() => {
    const reading = this.reading();
    const unit = this.unit();
    if (!reading) return null;
    if (this.valueText()) return this.valueText();
    return unit ? `${this.numbers(this.value() ?? 0)} ${unit}` : this.percent.format(reading.share);
  });
}
