import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  JsyQuantity,
  JsySearchSelect,
} from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
import { FormField, FormRoot, form, max, maxLength, min, required } from "@angular/forms/signals";

interface Booking {
  readonly name: string;
  readonly seats: number | null;
  readonly arrival: string | null;
  readonly station: string | null;
}

@Component({
  selector: "booking-form",
  imports: [
    FormField,
    FormRoot,
    JsyButton,
    JsyDateTime,
    JsyField,
    JsyFieldControl,
    JsyQuantity,
    JsySearchSelect,
  ],
  templateUrl: "./booking-form.component.html",
})
export class BookingForm {
  readonly stations = [
    { id: "north", label: "North basin" },
    { id: "outer", label: "Outer pier" },
    { id: "south", label: "South quay" },
  ];
  readonly booked = signal("");
  readonly booking = form(
    signal<Booking>({ name: "", seats: 1, arrival: null, station: null }),
    (path) => {
      required(path.name);
      maxLength(path.name, 40);
      required(path.seats);
      min(path.seats, 1);
      max(path.seats, 8);
      required(path.arrival, { message: "Choose a day and a time." });
    },
    {
      submission: {
        action: async (field) => {
          // Send field().value() to your server here.
          await new Promise((done) => setTimeout(done, 400));
          const { name, seats } = field().value();
          this.booked.set(`${name} · ${seats === 1 ? "1 seat" : `${seats} seats`}`);
          return undefined;
        },
        onInvalid: (field) => {
          this.booked.set("");
          field().errorSummary()[0]?.fieldTree().focusBoundControl();
        },
      },
    },
  );
}
