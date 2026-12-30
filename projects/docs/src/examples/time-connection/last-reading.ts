import { JsyTime } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "last-reading",
  imports: [JsyTime],
  template: `<p>Last reading <time [jsyTime]="readAt"></time></p>`,
})
export class LastReading {
  readonly readAt = new Date(Date.now() - 5 * 60_000);
}
