import { Component, computed, Directive, inject, input } from "@angular/core";

/** One visible label and the active descriptions for one projected native control. */
@Component({
  selector: "jsy-field",
  host: { class: "jsy-field" },
  template: `
    <label class="jsy-field__label" [for]="controlId()">{{ label() }}</label>
    <ng-content select="[jsyFieldControl]" />
    @if (hint()) {
      <span class="jsy-field__hint" [id]="hintId()">{{ hint() }}</span>
    }
    @if (error()) {
      <p class="jsy-field__error" role="alert" [id]="errorId()">{{ error() }}</p>
    }
  `,
})
export class JsyField {
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly hintId = computed(() => `${this.controlId()}-hint`);
  readonly errorId = computed(() => `${this.controlId()}-error`);
}

/** Bind relationships without taking over native value, validity, events or focus. */
@Directive({
  selector: "input[jsyFieldControl],select[jsyFieldControl],textarea[jsyFieldControl]",
  host: {
    "[id]": "field.controlId()",
    "[attr.aria-describedby]": "descriptions()",
    "[attr.aria-invalid]": "field.error() ? 'true' : null",
  },
})
export class JsyFieldControl {
  protected readonly field = inject(JsyField);
  readonly describedBy = input<string | null>(null, { alias: "aria-describedby" });
  protected readonly descriptions = computed(() => {
    const ids = new Set(this.describedBy()?.trim().split(/\s+/).filter(Boolean));
    if (this.field.hint()) ids.add(this.field.hintId());
    if (this.field.error()) ids.add(this.field.errorId());
    return [...ids].join(" ") || null;
  });
}
