import { JsyButton, JsyHint, JsyIcon, JsyPopover } from "@24vlh/jsy-angular";
import { bookmarkIcon, zoomInIcon, zoomOutIcon } from "@24vlh/jsy-css/icons/core.js";
import { Component, computed, signal } from "@angular/core";

const readings = [
  {
    time: "06:00",
    height: 3.6,
    station: "North basin",
    checked: "Compared with the staff at 07:10.",
  },
  { time: "05:00", height: 3.1, station: "North basin", checked: "Not compared yet." },
  {
    time: "04:00",
    height: 2.4,
    station: "Outer pier",
    checked: "North basin sent nothing at 04:00.",
  },
  { time: "03:00", height: 1.8, station: "North basin", checked: "Not compared yet." },
];

@Component({
  selector: "chart-tools",
  imports: [JsyButton, JsyHint, JsyIcon, JsyPopover],
  templateUrl: "./chart-tools.component.html",
})
export class ChartTools {
  readonly icons = { fewer: zoomInIcon, more: zoomOutIcon, keep: bookmarkIcon };
  readonly hours = signal(2);
  readonly kept = signal<string | null>(null);
  readonly sent = signal("");
  readonly shown = computed(() => readings.slice(0, this.hours()));
  readonly most = readings.length;

  send() {
    this.sent.set(`Sent the reading from ${this.kept()}.`);
  }
}
