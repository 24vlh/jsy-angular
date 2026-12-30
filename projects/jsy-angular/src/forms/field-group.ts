import { Component, computed, input } from "@angular/core";
import { uniqueId } from "../ids";
import { JsyFieldBase } from "./field";
import type { JsyFieldTree } from "./field-state";

/** One question with several boxes or radio buttons. */
@Component({
  selector: "fieldset[jsyFieldGroup]",
  host: {
    class: "jsy-choices",
    "[id]": "controlId()",
    "[attr.aria-describedby]": "descriptions().join(' ') || null",
  },
  template: `
    <legend>{{ label() }} @if (optional()) { <small>{{ words().optional }}</small> }</legend>
    @if (hint(); as hint) { <span class="jsy-field__hint" [id]="hintId()">{{ hint }}</span> }
    <ng-content/>
    @if (caution(); as warning) {
      <span class="jsy-status jsy-status--warning" [id]="warningId()">{{ warning }}</span>
    }
    @if (messages().length) {
      <div role="alert" [id]="errorId()">
        @for (message of messages(); track $index) { <p class="jsy-field__error">{{ message }}</p> }
      </div>
    }
  `,
})
export class JsyFieldGroup extends JsyFieldBase {
  readonly controlId = input(uniqueId("group"));
  /** The Signal Forms field with the answer, to show its errors. */
  readonly field = input<JsyFieldTree | null>(null);
  readonly anchor = this.controlId;
  protected readonly failing = computed(() => {
    const state = this.field()?.();
    return state?.touched() ? state.errors() : [];
  });
}
