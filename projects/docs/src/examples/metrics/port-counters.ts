import { JsyMetric } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "port-counters",
  imports: [JsyMetric],
  template: `
    <div class="jsy-stack">
      <div class="jsy-grid">
        <jsy-metric label="Port 1, dropped packets" [value]="0"/>
        <jsy-metric label="Port 2, dropped packets" [value]="reporting() ? 3 : null"
          reason="The port has not answered since the restart"/>
      </div>
      <label class="jsy-choice">
        <input type="checkbox" class="jsy-checkbox" #port [checked]="reporting()"
          (change)="reporting.set(port.checked)"> Port 2 reports
      </label>
    </div>
  `,
})
export class PortCounters {
  readonly reporting = signal(false);
}
