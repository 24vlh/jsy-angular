import { JsyTrend, type JsyTrendSnapshot } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "queue-depth",
  imports: [JsyTrend],
  template: `<jsy-trend [snapshot]="queue"/>`,
})
export class QueueDepth {
  readonly queue: JsyTrendSnapshot = {
    title: "Render queue",
    primary: "Waiting",
    unit: "jobs",
    samples: [
      { label: "14:00", value: 8 },
      { label: "14:01", value: 5 },
      { label: "14:02", value: 0 },
      { label: "14:03", value: null },
      { label: "14:04", value: 3 },
      { label: "14:05", value: 7 },
    ],
  };
}
