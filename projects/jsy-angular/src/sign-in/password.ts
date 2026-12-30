import { Component, input } from "@angular/core";
import { JsyButton } from "../button";
import { JsyField, JsyFieldControl } from "../forms/field";
import { JsyShowPassword } from "../forms/show-password";
import { JsyIcon } from "../icon";
import { JsyPasswordControl } from "./password-control";

/** A field for a password that somebody has already. It can be read before it is sent. */
@Component({
  selector: "jsy-password",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyIcon, JsyShowPassword],
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()"
      [error]="error()" [errors]="failing()" [touched]="true" [optional]="optional()">
      <div class="jsy-field__group">
        <input #field jsyFieldControl class="jsy-text-input" type="password" [attr.autocomplete]="autocomplete()"
          autocapitalize="off" spellcheck="false"
          [attr.name]="name() || null" [required]="required()" [readOnly]="readonly()" [disabled]="disabled()"
          (input)="value.set(field.value)" (blur)="leave()">
        <button jsyButton variant="quiet" class="jsy-button--icon" [attr.aria-label]="words().show"
          [disabled]="disabled()" [jsyShowPassword]="field" #show="jsyShowPassword">
          <svg [jsyIcon]="show.shown() ? hidden : visible"></svg>
        </button>
      </div>
    </jsy-field>
  `,
})
export class JsyPassword extends JsyPasswordControl {
  /**
   * Tells the browser and a password manager what belongs here. "off" is for a secret of something
   * else, such as the key of a storage service.
   */
  readonly autocomplete = input("current-password");
}
