import { JsyTabs } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "ticket-tabs",
  imports: [JsyTabs],
  templateUrl: "./ticket-tabs.component.html",
})
export class TicketTabs {
  readonly active = signal("details");
  readonly tabs = [
    { id: "details", label: "Details" },
    { id: "history", label: "History" },
  ];
}
