import { JsyMultiSelect } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "reading-filter",
  imports: [JsyMultiSelect],
  template: `
    <div class="jsy-stack">
      <jsy-multi-select label="Stations" placeholder="All stations" [options]="stations" [(value)]="chosen"/>
      <ul>
        @for (reading of shown(); track reading.time) {
          <li>{{ reading.time }} · {{ reading.station }} · {{ reading.depth }} m</li>
        }
      </ul>
    </div>
  `,
})
export class ReadingFilter {
  readonly stations = [
    { id: "North basin", label: "North basin", group: "Harbour" },
    { id: "South quay", label: "South quay", group: "Harbour" },
    { id: "Outer pier", label: "Outer pier", group: "Coast" },
    { id: "West inlet", label: "West inlet", group: "Coast" },
  ];
  readonly chosen = signal<readonly string[]>([]);
  private readonly readings = [
    { time: "09:00", station: "North basin", depth: "2.10" },
    { time: "09:10", station: "Outer pier", depth: "4.35" },
    { time: "09:20", station: "South quay", depth: "3.05" },
    { time: "09:30", station: "West inlet", depth: "1.80" },
    { time: "09:40", station: "Outer pier", depth: "4.30" },
  ];
  readonly shown = computed(() => {
    const chosen = this.chosen();
    return this.readings.filter(({ station }) => !chosen.length || chosen.includes(station));
  });
}
