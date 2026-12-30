import { Directive, ElementRef, effect, inject, input, untracked } from "@angular/core";
import type { JsyDescribedForm } from "./described-form-state";

/**
 * Shows the number of a described form in its field, and writes only a number that came from
 * elsewhere. "1." and "1.0" count as 1 already. Written again, "1." would lose its point and the
 * cursor would stand at the start, so that "1.50" typed in one go became "501".
 */
@Directive({ selector: "input[jsyEnteredNumber]", host: { "(input)": "read()" } })
export class JsyEnteredNumber {
  readonly name = input.required<string>({ alias: "jsyEnteredNumber" });
  readonly form = input.required<JsyDescribedForm>({ alias: "of" });
  private readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  constructor() {
    effect(() => {
      const form = this.form();
      const entered = form.entered()[this.name()];
      const value = typeof entered === "number" ? entered : null;
      // What nobody can read as a number stays, so that a person can correct it.
      if (form.readable(this.name()) && value !== untracked(() => this.held()))
        this.field.value = value === null ? "" : String(value);
    });
  }

  protected read() {
    const held = this.held();
    if (held === undefined) this.form().unread(this.name());
    else this.form().set(this.name(), held);
  }

  /** Undefined stands for something that is no number. A server knows no `validity`. */
  private held() {
    const { value, validity } = this.field;
    if (value) return Number(value);
    return validity?.badInput ? undefined : null;
  }
}
