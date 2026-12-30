import { JsyQuantity } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "seat-count",
  imports: [JsyQuantity],
  templateUrl: "./seat-count.component.html",
})
export class SeatCount {
  readonly seats = signal<number | null>(1);
  readonly total = computed(() => {
    const seats = this.seats();
    return seats && seats >= 1 && seats <= 4 ? seats * 12 : null;
  });
}
