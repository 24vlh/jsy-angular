import { JsyCodeBlock } from "@24vlh/jsy-angular/developer";
import { Component } from "@angular/core";

@Component({
  selector: "command-sample",
  imports: [JsyCodeBlock],
  template: `<jsy-code-block caption="Export the readings" language="shell" [source]="command"/>`,
})
export class CommandSample {
  readonly command =
    "# Also writes the hours without a reading\ngauge report --station Basin --interval 15 --format csv --include-missing";
}
