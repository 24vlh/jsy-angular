import { JsyDateTime } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "delivery-hours",
  imports: [JsyDateTime],
  template: `
    <jsy-date-time label="Delivery" hint="The gate is open from 9:00 AM to 5:00 PM."
      minTime="09:00" maxTime="17:00" [(value)]="arrival" />
  `,
})
export class DeliveryHours {
  readonly arrival = signal<string | null>(null);
}
