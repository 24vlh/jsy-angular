import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyTrend, type JsyTrendLabels } from "@24vlh/jsy-angular/operations";
import { Component, inject } from "@angular/core";
import { GatewayHistoryService } from "./gateway-history.service";

@Component({
  selector: "gateway-history",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyTrend],
  providers: [GatewayHistoryService],
  templateUrl: "./gateway-history.component.html",
})
export class GatewayHistory {
  readonly history = inject(GatewayHistoryService);
  readonly labels: JsyTrendLabels = {
    inspect: "Inspect traffic by minute",
    time: "Time (UTC)",
    table: "All traffic readings",
    missing: "No sample",
    empty: "No traffic readings for this period.",
    preview: "Preview",
    expired: "Selected minute outside this period. Showing",
  };
}
