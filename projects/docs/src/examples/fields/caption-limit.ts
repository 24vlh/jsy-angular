import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component } from "@angular/core";

@Component({
  selector: "caption-limit",
  imports: [JsyField, JsyFieldControl],
  template: `
    <jsy-field label="Image caption" hint="Say what the picture shows." [limit]="80">
      <textarea jsyFieldControl class="jsy-textarea" rows="3"></textarea>
    </jsy-field>
  `,
})
export class CaptionLimit {}
