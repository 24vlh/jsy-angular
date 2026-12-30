import { JsyButton } from "@24vlh/jsy-angular";
import { JsyMeter, JsyMetric } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "host-meters",
  imports: [JsyButton, JsyMeter, JsyMetric],
  template: `
    <div class="jsy-stack">
      <div class="jsy-grid">
        <jsy-metric label="Disk" [value]="disk()" unit="GB">
          <dd><meter jsyMeter #bar="jsyMeter" label="Disk in use" [value]="disk()" unit="GB"
            max="256" warnAt="200" criticalAt="240"></meter></dd>
          <dd>{{ bar.tone() ? "Less than a fifth is free." : "256 GB in total" }}</dd>
        </jsy-metric>
        <jsy-metric label="Memory" [value]="3.2" unit="GB">
          <dd><meter jsyMeter label="Memory in use" value="3.2" max="8" unit="GB"></meter></dd>
          <dd>8 GB in total</dd>
        </jsy-metric>
        <jsy-metric label="Processor" [value]="61" unit="°C">
          <dd><meter jsyMeter label="Temperature of the processor" value="61" min="20" max="100"
            warnAt="80" unit="°C"></meter></dd>
          <dd>Slows down from 80 °C</dd>
        </jsy-metric>
      </div>
      <div><button jsyButton type="button" [disabled]="disk() > 230"
        (click)="disk.set(disk() + 30)">Copy 30 GB</button></div>
    </div>
  `,
})
export class HostMeters {
  readonly disk = signal(150);
}
