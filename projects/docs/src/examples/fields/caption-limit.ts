import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "caption-limit",
  imports: [JsyField, JsyFieldControl],
  template: `
    <jsy-field controlId="photo-caption" label="Image caption" hint="Up to 80 characters.">
      <textarea jsyFieldControl #caption class="jsy-textarea" rows="3" maxlength="80"
        aria-describedby="caption-count" (input)="remaining.set(80 - caption.value.length)"></textarea>
    </jsy-field>
    <small id="caption-count">{{ remaining() }} characters left</small>
  `,
})
export class CaptionLimit {
  readonly remaining = signal(80);
}
