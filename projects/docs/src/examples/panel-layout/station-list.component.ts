import { JsyPanelLayout, JsySidePanel } from "@24vlh/jsy-angular/data";
import { Component, computed, signal } from "@angular/core";
@Component({
  selector: "station-list",
  imports: [JsyPanelLayout, JsySidePanel],
  templateUrl: "./station-list.component.html",
})
export class StationList {
  readonly stations = [
    { name: "North basin", every: "10 minutes", level: "1.4 m" },
    { name: "Harbour entrance", every: "15 minutes", level: "2.1 m" },
  ];
  readonly name = signal<string | null>(null);
  readonly open = computed(() => this.stations.find((station) => station.name === this.name()));
}
