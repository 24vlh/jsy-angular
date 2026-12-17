import { JsyDateTime } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "delivery-hours",
  imports: [JsyDateTime],
  template: `
    <jsy-date-time idPrefix="delivery" dateLabel="Delivery date" timeLabel="Arrival"
      minTime="09:00" maxTime="17:00" hint="Arrivals from 09:00 through 17:00."
      [timeError]="error()" (partsChanged)="error.set($event.timeIssue ? 'Choose a time inside the delivery window.' : null)" />
  `,
})
export class DeliveryHours {
  readonly error = signal<string | null>(null);
}
