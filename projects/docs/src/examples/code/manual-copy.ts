import { JsyCodeBlock } from "@24vlh/jsy-angular/developer";
import { Component } from "@angular/core";

@Component({
  selector: "manual-copy",
  imports: [JsyCodeBlock],
  template: `<jsy-code-block caption="export.ini" [source]="settings" [copyWith]="refuse"/>`,
})
export class ManualCopy {
  readonly settings =
    "[export]\ntitle = North pier\n\n[columns]\ninclude = station,time,temperature\n";
  /** Put your own way to the clipboard here. This one always fails. */
  readonly refuse = async (_text: string) => {
    throw new Error("No clipboard");
  };
}
