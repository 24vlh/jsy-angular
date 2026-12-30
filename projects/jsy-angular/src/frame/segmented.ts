import {
  booleanAttribute,
  Component,
  computed,
  input,
  model,
  numberAttribute,
} from "@angular/core";
import { JsyIcon } from "../icon";
import { uniqueId } from "../ids";
import { keepFocus } from "../keep-focus";
import { injectLabels, type JsySegmentedLabels } from "../labels";
import { injectRoom } from "./room";
import { type JsySegment, roomFor } from "./segmented-state";

/**
 * One of several values that change what the page shows. With enough room they stand side by side,
 * with less the same choice is a list. A single one is text, because there is nothing to choose.
 */
@Component({
  selector: "jsy-segmented",
  imports: [JsyIcon],
  host: {
    // The reasons stand below the choice and not at its edge.
    "[class.jsy-stack]": "reasons().length",
    "[class.jsy-stack--tight]": "reasons().length",
  },
  template: `
    @if (options().length > 1) {
      @if (beside()) {
        <div class="jsy-segmented" role="radiogroup" [attr.aria-label]="label()" [attr.aria-describedby]="reasons().length ? id : null">
          @for (option of options(); track option.value) {
            <label><input type="radio" [name]="name()" [value]="option.value" [checked]="option.value === value()"
              [disabled]="disabled() || !!option.disabledReason" (change)="value.set(option.value)">@if (option.icon; as icon) {<svg [jsyIcon]="icon"></svg>}{{ option.label }}@if (option.count !== undefined) {<small>{{ option.count }}</small>}</label>
          }
        </div>
      } @else {
        <select class="jsy-select jsy-select--fit" [name]="name()" [attr.aria-label]="label()" [attr.aria-describedby]="reasons().length ? id : null"
          [disabled]="disabled()" (change)="choose($event)">
          @if (!known()) { <option value="" disabled selected>{{ words().choose }}</option> }
          @for (option of options(); track option.value) {
            <option [value]="option.value" [attr.selected]="option.value === value() ? '' : null" [selected]="option.value === value()"
              [disabled]="!!option.disabledReason">{{ option.label }}{{ option.count === undefined ? "" : " (" + option.count + ")" }}</option>
          }
        </select>
      }
      @if (reasons().length) {
        <div [id]="id">@for (option of reasons(); track option.value) {<div><small class="jsy-text-muted">{{ words().reason(option.label, option.disabledReason!) }}</small></div>}</div>
      }
    } @else if (options()[0]; as only) {
      <span><span class="jsy-sr-only">{{ label() }}: </span>{{ only.label }}</span>
    }
  `,
})
export class JsySegmented {
  readonly options = input.required<readonly JsySegment[]>();
  readonly value = model<string | null>(null);
  readonly label = input.required<string>();
  /** The name in a form. */
  readonly name = input(uniqueId("segmented"));
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Side by side from this width on, in the size of the text. Without it the words decide. */
  readonly besideFrom = input<number | null, unknown>(null, {
    transform: (value) => (value === null || value === undefined ? null : numberAttribute(value)),
  });
  /**
   * The element around it whose room counts, such as ".jsy-shell". Name one when its own place is only
   * as wide as what stands in it. It is read once.
   */
  readonly around = input<string | null>(null);
  readonly labels = input<Partial<JsySegmentedLabels>>({});

  protected readonly words = injectLabels(
    "segmented",
    { choose: "Choose", reason: (label: string, why: string) => `${label}: ${why}` },
    this.labels,
  );
  protected readonly id = uniqueId("segmented-reasons");
  private readonly room = injectRoom(() => this.around());
  protected readonly beside = computed(
    () => this.room.width() >= (this.besideFrom() ?? roomFor(this.options())),
  );
  protected readonly known = computed(() =>
    this.options().some(({ value }) => value === this.value()),
  );
  protected readonly reasons = computed(() =>
    this.options().filter(({ disabledReason }) => disabledReason),
  );

  constructor() {
    keepFocus(
      this.beside,
      (host) =>
        host.querySelector<HTMLElement>("select, input:checked") ??
        host.querySelector<HTMLElement>("input:enabled"),
    );
  }

  protected choose(event: Event) {
    this.value.set((event.target as HTMLSelectElement).value);
  }
}
