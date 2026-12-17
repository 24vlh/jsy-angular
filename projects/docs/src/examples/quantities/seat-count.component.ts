import { JsyQuantity, type JsyQuantityEdit } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "seat-count",
  imports: [JsyQuantity],
  templateUrl: "./seat-count.component.html",
})
export class SeatCount {
  readonly seats = signal<number | null>(1);
  change(edit: JsyQuantityEdit) {
    this.seats.set(edit.issue ? null : edit.value);
  }
}
