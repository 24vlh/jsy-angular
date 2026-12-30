import { JsyMetric } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "free-space",
  imports: [JsyMetric],
  template: `<jsy-metric label="Free space" [value]="1240.5" unit="GB" [updated]="checked"/>`,
})
export class FreeSpace {
  readonly checked = new Date(Date.now() - 5 * 60_000);
}
