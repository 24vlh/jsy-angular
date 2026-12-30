import { JsyButton, JsySelection } from "@24vlh/jsy-angular";
import { JsySelectionBar } from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "station-tray",
  imports: [JsyButton, JsySelectionBar],
  template: `
    <div class="jsy-selection">
      <ul class="jsy-stack">
        @for (station of stations; track station.id) {
          <li class="jsy-cluster jsy-cluster--between">{{ station.label }}
            <button jsyButton type="button" variant="quiet" [attr.aria-label]="'Compare ' + station.label"
              [attr.aria-pressed]="chosen().has(station.id)"
              [disabled]="chosen().ids.size === 3 && !chosen().has(station.id)"
              (click)="chosen.set(chosen().toggle(station.id))">Compare</button></li>
        }
      </ul>
      <section jsySelectionBar label="Stations to compare" limit="3" [items]="stations" [(selection)]="chosen">
        <button jsyButton type="button" variant="primary" [softDisabled]="chosen().ids.size < 2">Compare</button>
      </section>
    </div>
  `,
})
export class StationTray {
  readonly chosen = signal(JsySelection.none);
  readonly stations = [
    { id: "north", label: "North basin" },
    { id: "south", label: "South quay" },
    { id: "outer", label: "Outer pier" },
    { id: "west", label: "Western inlet" },
  ];
}
