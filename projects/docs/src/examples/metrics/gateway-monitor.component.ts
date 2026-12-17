import { JsyAnnouncements, JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  type JsyFindingRequest,
  JsyMetric,
  type JsyMetricSnapshot,
} from "@24vlh/jsy-angular/operations";
import { DatePipe } from "@angular/common";
import { Component, inject, signal } from "@angular/core";
import { GatewayMonitorService } from "./gateway-monitor.service";

@Component({
  selector: "gateway-monitor",
  imports: [DatePipe, JsyAnnouncements, JsyButton, JsyDialog, JsyField, JsyFieldControl, JsyMetric],
  providers: [GatewayMonitorService],
  templateUrl: "./gateway-monitor.component.html",
})
export class GatewayMonitor {
  readonly monitor = inject(GatewayMonitorService);
  readonly inspection = signal<JsyMetricSnapshot | null>(null);

  inspect(request: JsyFindingRequest) {
    const current = this.monitor.metric();
    if (request.findingId === current.finding?.id && this.monitor.matches(request)) {
      this.inspection.set(current);
    }
  }
}
