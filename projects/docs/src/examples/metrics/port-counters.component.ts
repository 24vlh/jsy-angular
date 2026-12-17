import { JsyMetric, type JsyMetricSnapshot } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "port-counters",
  imports: [JsyMetric],
  templateUrl: "./port-counters.component.html",
})
export class PortCounters {
  readonly reporting = signal(false);
  readonly first: JsyMetricSnapshot = {
    sourceId: "port-1",
    source: "Port 1",
    label: "Dropped packets",
    availability: "current",
    status: "Measured",
    reading: { value: 0, observedAt: "10:30", time: "10:30", age: "Just now" },
  };
  readonly missing: JsyMetricSnapshot = {
    sourceId: "port-2",
    source: "Port 2",
    label: "Dropped packets",
    availability: "missing",
    status: "No data",
    reading: null,
    reason: "The counter has not reported yet.",
  };
  readonly received: JsyMetricSnapshot = {
    sourceId: "port-2",
    source: "Port 2",
    label: "Dropped packets",
    availability: "current",
    status: "Measured",
    reading: { value: 3, observedAt: "10:30", time: "10:30", age: "Just now" },
  };
}
