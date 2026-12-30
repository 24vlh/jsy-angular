import { JsyButton, JsyHint } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "save-hint",
  imports: [JsyButton, JsyHint],
  template: `<button jsyButton type="button" jsyHint="Keeps a copy on this device">Save</button>`,
})
export class SaveHint {}
