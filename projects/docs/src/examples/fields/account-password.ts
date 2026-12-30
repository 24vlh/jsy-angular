import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyShowPassword } from "@24vlh/jsy-angular/forms";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component } from "@angular/core";

@Component({
  selector: "account-password",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyIcon, JsyShowPassword],
  template: `
    <jsy-field label="Password" controlId="account-password" hint="At least 14 characters.">
      <div class="jsy-field__group">
        <input jsyFieldControl #password class="jsy-text-input" type="password" autocomplete="new-password">
        <button jsyButton variant="quiet" class="jsy-button--icon" aria-label="Show password"
          [jsyShowPassword]="password" #show="jsyShowPassword">
          <svg [jsyIcon]="show.shown() ? icons.eyeOff : icons.eye"></svg>
        </button>
      </div>
    </jsy-field>
  `,
})
export class AccountPassword {
  readonly icons = core;
}
