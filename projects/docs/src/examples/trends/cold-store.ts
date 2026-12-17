import { JsyButton } from "@24vlh/jsy-angular";
import {
  type JsySampleRequest,
  JsyTrend,
  type JsyTrendSnapshot,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "cold-store",
  imports: [JsyTrend, JsyButton],
  template: `
    <div class="jsy-stack">
      <jsy-trend [snapshot]="report()" [labels]="labels" (sampleRequested)="inspect($event)">
        <button type="button" jsyTrendActions jsyButton (click)="toggle()">
          {{connected() ? 'Disconnect probe' : 'Connect probe'}}
        </button>
      </jsy-trend>
      <p role="status" [class.jsy-sr-only]="!note()">{{note()}}</p>
    </div>
  `,
})
export class ColdStore {
  readonly connected = signal(true);
  readonly note = signal("");
  readonly labels = {
    inspect: "Inspect hourly temperature",
    time: "Hour",
    table: "Temperature log",
    missing: "No sample",
    empty: "Probe offline. Connect it to read the log.",
    preview: "Preview",
    expired: "Selected hour outside this period. Showing",
  };
  private readonly events = [
    "Cooling started",
    "Delivery door opened",
    "Door closed",
    "Cooling resumed",
    "Inspection completed",
    "Cooling paused",
  ];

  readonly report = computed<JsyTrendSnapshot>(() => ({
    seriesId: this.connected() ? "room" : "offline",
    title: "Cold store · Hourly log",
    primary: "Room",
    unit: "°C",
    min: -6,
    max: 6,
    samples: this.connected()
      ? [-4, 2, 0, -3, -5, -2].map((value, i) => ({
          id: String(i),
          label: `0${i + 1}:00`,
          value,
        }))
      : [],
  }));

  inspect(request: JsySampleRequest) {
    const report = this.report();
    const row = report.samples.find((item) => item.id === request.sampleId);
    if (!row || report.seriesId !== request.seriesId) return;
    this.note.set(`${row.label} · ${this.events[Number(row.id)]}`);
  }

  toggle() {
    this.note.set("");
    this.connected.update((value) => !value);
  }
}
