import { JsyTrend, type JsyTrendSnapshot } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "queue-depth",
  imports: [JsyTrend],
  templateUrl: "./queue-depth.component.html",
})
export class QueueDepth {
  readonly queue: JsyTrendSnapshot = {
    seriesId: "render",
    title: "Render queue",
    primary: "Waiting",
    unit: "jobs",
    min: 0,
    max: 10,
    samples: [8, 5, 0, null, 3, null, 4, 7].map((value, i) => ({
      id: String(i),
      label: `14:0${i}`,
      value,
    })),
  };
  readonly labels = {
    inspect: "Inspect render queue by minute",
    time: "Time",
    table: "All queue readings",
    missing: "No sample",
    empty: "The queue has not reported yet.",
    preview: "Preview",
    expired: "Selected minute outside this period. Showing",
  };
}
