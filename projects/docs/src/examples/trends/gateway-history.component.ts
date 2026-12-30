import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyTrend } from "@24vlh/jsy-angular/operations";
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
}
