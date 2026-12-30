import { JsyState, resourceState } from "@24vlh/jsy-angular";
import { Component, resource } from "@angular/core";

@Component({
  selector: "wind-readings",
  imports: [JsyState],
  template: `
    <jsy-state [state]="readings.state()" (actionRequested)="request.reload()">
      <ng-template>
        <ul>
          @for (reading of readings.value(); track reading) { <li>{{ reading }}</li> }
        </ul>
      </ng-template>
    </jsy-state>
  `,
})
export class WindReadings {
  readonly request = resource({ loader: () => loadReadings() });
  readonly readings = resourceState(this.request);
}

/** Stands for your request. */
async function loadReadings() {
  await new Promise((done) => setTimeout(done, 1200));
  return ["06:00 West, 4 m/s", "05:00 West, 6 m/s", "04:00 South-west, 5 m/s"];
}
