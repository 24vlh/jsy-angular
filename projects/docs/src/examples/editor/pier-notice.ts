import { JsyEditor } from "@24vlh/jsy-angular/editor";
import { Component, signal } from "@angular/core";

@Component({
  selector: "pier-notice",
  imports: [JsyEditor],
  template: `<jsy-editor label="Notice" hint="It hangs at the entrance." [(value)]="notice"/>`,
})
export class PierNotice {
  /** Plain Markdown. Store it as it is. */
  readonly notice = signal(
    "The **north pier** is closed on Friday.\n\n- Use the ferry\n- Mind the steps",
  );
}
