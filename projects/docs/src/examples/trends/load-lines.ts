import { JsyMetric, JsySparkline } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "load-lines",
  imports: [JsyMetric, JsySparkline],
  template: `
    <div class="jsy-grid">
      <jsy-metric label="Processor load" [value]="38" unit="%" detail="Highest 91 % in the last hour">
        <dd><jsy-sparkline wide min="0" max="100" [values]="load"/></dd>
      </jsy-metric>
      <p>Battery <jsy-sparkline label="Battery in the last six hours, falling from 90 to 64 percent" [values]="battery"/></p>
    </div>
  `,
})
export class LoadLines {
  readonly load = [12, 18, 15, 44, 91, 70, null, 52, 38];
  readonly battery = [90, 84, 81, 76, 70, 64];
}
