import { JsySpot, JsySpots } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";
import { screen } from "./station-screen";

@Component({
  selector: "station-steps",
  imports: [JsySpot, JsySpots],
  template: `
    <div class="jsy-spots">
      <div jsySpots [width]="screen.width" [height]="screen.height">
        <img alt="The settings of a station with a name, an interval and two buttons below."
          [src]="screen.src" [width]="screen.width" [height]="screen.height">
        @for (step of steps; track step.text; let index = $index) {
          <span look="number" aria-hidden="true" [jsySpot]="step.place">{{ index + 1 }}</span>
        }
      </div>
      <ol>
        @for (step of steps; track step.text) { <li>{{ step.text }}</li> }
      </ol>
    </div>
  `,
})
export class StationSteps {
  readonly screen = screen;
  readonly steps = [
    { text: "Open Settings on the left.", place: { x: 20, y: 33 } },
    { text: "Enter how often the station sends a reading.", place: { x: 47, y: 51.6 } },
    { text: "Save. Earlier readings stay as they are.", place: { x: 44, y: 90.4 } },
  ];
}
