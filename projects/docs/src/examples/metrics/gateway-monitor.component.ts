import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyMetric } from "@24vlh/jsy-angular/operations";
import { Component, inject, signal } from "@angular/core";
import { GatewayMonitorService } from "./gateway-monitor.service";

@Component({
  selector: "gateway-monitor",
  imports: [JsyField, JsyFieldControl, JsyMetric],
  providers: [GatewayMonitorService],
  templateUrl: "./gateway-monitor.component.html",
})
export class GatewayMonitor {
  readonly monitor = inject(GatewayMonitorService);
  readonly details = signal(false);

  open(source: string) {
    this.details.set(false);
    this.monitor.open(source);
  }
}
