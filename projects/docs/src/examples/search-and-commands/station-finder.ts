import { JsySearch, type JsySuggestion } from "@24vlh/jsy-angular/find";
import { Component, signal } from "@angular/core";

@Component({
  selector: "station-finder",
  imports: [JsySearch],
  template: `
    <div class="jsy-stack">
      <jsy-search label="Find a station" [options]="stations" (chosen)="station.set($event.label)"/>
      <p>Station: <strong>{{ station() }}</strong></p>
    </div>
  `,
})
export class StationFinder {
  readonly station = signal("None yet");
  readonly stations: readonly JsySuggestion[] = [
    { id: "north", label: "North basin", detail: "Behind the lock" },
    { id: "south", label: "South quay", detail: "At the stone steps" },
    { id: "outer", label: "Outer pier", detail: "Open water", words: "sea wind" },
  ];
}
