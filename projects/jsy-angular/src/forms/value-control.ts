import {
  booleanAttribute,
  computed,
  Directive,
  input,
  numberAttribute,
  output,
  signal,
} from "@angular/core";
import { uniqueId } from "../ids";
import type { JsyFieldError } from "./field-state";

/** A limit that may be missing. */
export const optionalNumber = (value: unknown) =>
  value === null || value === undefined ? undefined : numberAttribute(value);

/**
 * What every control of this entry has in common. Together with a "value" model it is the contract
 * of Angular Signal Forms. Reactive forms and ngModel accept the same control.
 */
@Directive()
export abstract class JsyValueControl {
  readonly controlId = input(uniqueId("control"));
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly warning = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly optional = input(false, { transform: booleanAttribute });
  readonly name = input("");
  readonly required = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Show what is wrong, also before the reader has been in the control. */
  readonly touched = input(false, { transform: booleanAttribute });
  readonly errors = input<readonly JsyFieldError[]>([]);
  /** The reader has left the control. */
  readonly touch = output<void>();

  /** What the control itself cannot read, such as letters in a number. */
  protected readonly unread = signal<JsyFieldError | null>(null);
  private readonly left = signal(false);
  /** True when the entry is complete and within the limits of the control. */
  readonly accepted = computed(() => !this.unread() && !this.broken().length);
  protected readonly failing = computed(() => {
    const seen = this.left() || this.touched();
    const unread = this.unread();
    if (unread) return seen ? [unread] : [];
    if (this.errors().length) return this.touched() ? this.errors() : [];
    // Without a form the control checks its own limits.
    return seen ? this.broken() : [];
  });

  /** The limits of this control that its value breaks. */
  protected broken(): readonly JsyFieldError[] {
    return [];
  }

  protected leave() {
    this.left.set(true);
    this.touch.emit();
  }

  protected restart() {
    this.left.set(false);
    this.unread.set(null);
  }
}
