import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyField, JsyFieldControl } from "./field";
import { issueOf, type JsyInputIssue } from "./native-input";

export interface JsyQuantityEdit {
  readonly value: number | null;
  readonly issue: JsyInputIssue;
}

/** Keep the browser's edit buffer intact until the host supplies a new value. */
@Component({
  selector: "jsy-quantity",
  imports: [JsyField, JsyFieldControl],
  template: `
    <jsy-field [controlId]="controlId()" [label]="caption()" [hint]="hint()" [error]="error()">
      <div class="jsy-quantity" ngProjectAs="[jsyFieldControl]">
        <button type="button" class="jsy-quantity__step" [attr.aria-label]="decreaseLabel()"
          [attr.aria-controls]="controlId()" [disabled]="disabled() || readOnly()"
          [attr.aria-disabled]="lower()" (click)="adjust(-1)">−</button>
        <input jsyFieldControl #editor class="jsy-quantity__value" type="number"
          [attr.name]="name()" [attr.value]="value()" [attr.min]="min()" [attr.max]="max()"
          [attr.step]="step()" [required]="required()" [readOnly]="readOnly()" [disabled]="disabled()"
          (input)="changed()" (blur)="touched.emit()">
        <button type="button" class="jsy-quantity__step" [attr.aria-label]="increaseLabel()"
          [attr.aria-controls]="controlId()" [disabled]="disabled() || readOnly()"
          [attr.aria-disabled]="upper()" (click)="adjust(1)">+</button>
      </div>
    </jsy-field>
    <span role="status" class="jsy-sr-only">{{ announcement() }}</span>
  `,
})
export class JsyQuantity {
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly name = input<string | null>(null);
  readonly decreaseLabel = input.required<string>();
  readonly increaseLabel = input.required<string>();
  readonly unit = input<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly value = input.required<number | null>();
  readonly min = input<number | null>(null);
  readonly max = input<number | null>(null);
  readonly step = input(1);
  readonly required = input(false, { transform: booleanAttribute });
  readonly readOnly = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly valueChanged = output<JsyQuantityEdit>();
  readonly touched = output<void>();

  protected readonly caption = computed(() =>
    this.unit() ? `${this.label()} (${this.unit()})` : this.label(),
  );
  protected readonly announcement = signal("");
  protected readonly lower = signal(false);
  protected readonly upper = signal(false);
  private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>("editor");

  constructor() {
    // Limit changes must never write the accepted value over a draft.
    afterRenderEffect(() => {
      const field = this.editor().nativeElement;
      const value = this.value();
      if (value !== field.valueAsNumber) field.value = value === null ? "" : String(value);
    });
    afterRenderEffect(() => {
      this.value();
      this.min();
      this.max();
      this.step();
      this.required();
      this.disabled();
      this.readOnly();
      this.refresh();
    });
    afterRenderEffect((cleanup) => {
      const field = this.editor().nativeElement;
      const form = field.form;
      // The reset event fires before the browser restores the form values.
      let frame = 0;
      const reset = (event: Event) => {
        if (frame) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          if (event.defaultPrevented || !field.isConnected) return;
          this.announcement.set("");
          this.refresh();
        });
      };
      form?.addEventListener("reset", reset);
      cleanup(() => {
        if (frame) cancelAnimationFrame(frame);
        form?.removeEventListener("reset", reset);
      });
    });
  }

  focus() {
    this.editor().nativeElement.focus();
  }

  read(): JsyQuantityEdit {
    const field = this.editor().nativeElement;
    return { value: field.value === "" ? null : field.valueAsNumber, issue: issueOf(field) };
  }

  // Probe the same native step rules used for the edit, including fractional
  // steps and bounds which do not themselves fall on a valid step.
  private canStep(direction: number) {
    const field = this.editor().nativeElement;
    if (
      field.matches(":disabled") ||
      field.readOnly ||
      field.validity.badInput ||
      field.validity.stepMismatch ||
      field.validity.rangeOverflow ||
      field.validity.rangeUnderflow
    )
      return false;
    const probe = field.cloneNode() as HTMLInputElement;
    if (direction > 0) probe.stepUp();
    else probe.stepDown();
    return (
      probe.value !== "" && probe.valueAsNumber !== field.valueAsNumber && probe.validity.valid
    );
  }

  private refresh() {
    this.lower.set(!this.canStep(-1));
    this.upper.set(!this.canStep(1));
  }

  protected changed() {
    this.announcement.set("");
    this.refresh();
    this.valueChanged.emit(this.read());
  }

  protected adjust(direction: number) {
    if (!this.canStep(direction)) return;
    const field = this.editor().nativeElement;
    if (direction > 0) field.stepUp();
    else field.stepDown();
    this.refresh();
    this.announcement.set(`${this.caption()} ${field.value}`);
    this.valueChanged.emit(this.read());
  }
}
