import { JsyDateTime } from "@24vlh/jsy-angular/forms";
import { DatePipe } from "@angular/common";
import { Component, signal } from "@angular/core";

@Component({
  selector: "opening-time",
  imports: [DatePipe, JsyDateTime],
  templateUrl: "./opening-time.component.html",
})
export class OpeningTime {
  readonly opening = signal<string | null>("2027-05-01T09:00");
}
