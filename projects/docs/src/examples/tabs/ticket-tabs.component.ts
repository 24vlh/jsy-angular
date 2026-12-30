import { JsyTab, JsyTabs } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "ticket-tabs",
  imports: [JsyTab, JsyTabs],
  templateUrl: "./ticket-tabs.component.html",
})
export class TicketTabs {}
