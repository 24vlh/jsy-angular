import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { injectLabels, type JsyQuantityLabels } from "../labels";
import { JsyField, JsyFieldControl } from "./field";
import { issueOf, type JsyInputIssue } from "./native-input";
import { JsyValueControl, optionalNumber } from "./value-control";

export interface JsyQuantityEdit {
  readonly value: number | null;
  readonly issue: JsyInputIssue;
}

/** A number with one button for less and one for more. What people type stays as they typed it. */
@Component({
  selector: "jsy-quantity",
  imports: [JsyField, JsyFieldControl],
  template: `
    <jsy-field [controlId]="controlId()" [label]="caption()" [hint]="hint()" [warning]="warning()"
      [error]="error()" [errors]="failing()" [touched]="true" [optional]="optional()">
      <div class="jsy-quantity" ngProjectAs="[jsyFieldControl]">
        <button type="button" class="jsy-quantity__step" [attr.aria-label]="words().decrease(label())"
          [attr.aria-controls]="controlId()" [disabled]="disabled() || readonly()"
          [attr.aria-disabled]="lower()" (click)="adjust(-1)">−</button>
        <input jsyFieldControl #editor class="jsy-quantity__value" type="number"
          [attr.name]="name() || null" [attr.value]="value()" [attr.min]="min()" [attr.max]="max()"
          [attr.step]="step()" [required]="required()" [readOnly]="readonly()" [disabled]="disabled()"
          (input)="changed()" (blur)="leave()">
        <button type="button" class="jsy-quantity__step" [attr.aria-label]="words().increase(label())"
          [attr.aria-controls]="controlId()" [disabled]="disabled() || readonly()"
          [attr.aria-disabled]="upper()" (click)="adjust(1)">+</button>
      </div>
    </jsy-field>
    <span role="status" class="jsy-sr-only">{{ announcement() }}</span>
  `,
})
export class JsyQuantity extends JsyValueControl {
  readonly value = model<number | null>(null);
  readonly unit = input<string>();
  readonly min = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly max = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly step = input(1, { transform: numberAttribute });
  readonly labels = input<Partial<JsyQuantityLabels>>({});
  /** Every edit with the reason why the browser does not accept it. */
  readonly edited = output<JsyQuantityEdit>();

  protected readonly words = injectLabels(
    "quantity",
    { decrease: (name) => `Less: ${name}`, increase: (name) => `More: ${name}` },
    this.labels,
  );
  protected readonly caption = computed(() =>
    this.unit() ? `${this.label()} (${this.unit()})` : this.label(),
  );
  protected readonly announcement = signal("");
  protected readonly lower = signal(false);
  protected readonly upper = signal(false);
  private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>("editor");
  /** The last value that came from the field itself. */
  private own: number | null | undefined;

  constructor() {
    super();
    // A value from the host replaces the draft. The echo of an edit must not.
    afterRenderEffect(() => {
      const value = this.value();
      if (value !== this.own) this.write(value);
    });
    afterRenderEffect(() => {
      this.value();
      this.min();
      this.max();
      this.step();
      this.required();
      this.disabled();
      this.readonly();
      untracked(() => this.refresh());
    });
    afterRenderEffect((cleanup) => {
      const field = this.editor().nativeElement;
      const form = field.form;
      // The event fires before the browser restores the fields.
      let frame = 0;
      const reset = (event: Event) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          if (event.defaultPrevented || !field.isConnected) return;
          this.announcement.set("");
          this.restart();
          this.accept();
        });
      };
      form?.addEventListener("reset", reset);
      cleanup(() => {
        cancelAnimationFrame(frame);
        form?.removeEventListener("reset", reset);
      });
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => this.editor().nativeElement.focus(options));
  }

  /** Drop a draft and show the value again. */
  reset() {
    untracked(() => {
      this.restart();
      this.write(this.value());
      this.refresh();
    });
  }

  read(): JsyQuantityEdit {
    const field = this.editor().nativeElement;
    return { value: field.value === "" ? null : field.valueAsNumber, issue: issueOf(field) };
  }

  protected override broken() {
    const value = this.value();
    const [min, max] = [this.min(), this.max()];
    if (value === null) return this.required() ? [{ kind: "required" }] : [];
    if (min !== undefined && value < min) return [{ kind: "min", min }];
    return max !== undefined && value > max ? [{ kind: "max", max }] : [];
  }

  private write(value: number | null) {
    this.own = value;
    this.unread.set(null);
    const field = this.editor().nativeElement;
    if (value !== field.valueAsNumber || field.validity.badInput)
      field.value = value === null ? "" : String(value);
  }

  private accept() {
    const edit = this.read();
    this.own = edit.value;
    this.unread.set(
      edit.issue === "badInput"
        ? { kind: "number" }
        : edit.issue === "stepMismatch"
          ? { kind: "step" }
          : null,
    );
    this.refresh();
    this.value.set(edit.value);
    return edit;
  }

  // Probe the same native step rules used for the edit, including fractional
  // steps and bounds which do not themselves fall on a valid step.
  private canStep(direction: number) {
    const field = this.editor().nativeElement;
    // From a number out of range the buttons lead back to an allowed one.
    if (field.matches(":disabled") || field.readOnly || field.validity.badInput) return false;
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
    this.edited.emit(this.accept());
  }

  protected adjust(direction: number) {
    if (!this.canStep(direction)) return;
    const field = this.editor().nativeElement;
    if (direction > 0) field.stepUp();
    else field.stepDown();
    this.announcement.set(`${this.caption()} ${field.value}`);
    this.edited.emit(this.accept());
  }
}
