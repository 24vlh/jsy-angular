import { JsyListDetails } from "@24vlh/jsy-angular/data";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "tide-readings",
  imports: [JsyListDetails],
  template: `
    <jsy-list-details listLabel="Readings" detailLabel="Chosen reading">
      <ul class="jsy-collection">
        @for (reading of readings; track reading.id) {
          <li class="jsy-collection__row">
            <button type="button" class="jsy-collection__item" [attr.aria-current]="reading.id === chosen() || null"
              (click)="chosen.set(reading.id)">{{ reading.place }}</button>
          </li>
        }
      </ul>
      <ng-container jsyDetail>
        <h3>{{ open().place }}</h3>
        <p>{{ open().text }}</p>
      </ng-container>
    </jsy-list-details>
  `,
})
export class TideReadings {
  readonly readings = [
    {
      id: "harbour",
      place: "Harbour entrance",
      text: "2.41 m at 08:00, 12 cm above the forecast.",
    },
    { id: "pier", place: "Outer pier", text: "2.36 m at 08:00, as forecast." },
    { id: "basin", place: "North basin", text: "2.29 m at 08:00, 3 cm below the forecast." },
  ];
  readonly chosen = signal("harbour");
  readonly open = computed(
    () => this.readings.find(({ id }) => id === this.chosen()) ?? this.readings[0],
  );
}
