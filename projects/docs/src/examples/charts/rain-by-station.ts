import { type JsyBar, JsyBars } from "@24vlh/jsy-angular/charts";
import { Component } from "@angular/core";

@Component({
  selector: "rain-by-station",
  imports: [JsyBars],
  template: `
    <jsy-bars heading="Rain in November" note="From the most to the least." name="Station" unit="mm" [bars]="stations"/>
  `,
})
export class RainByStation {
  readonly stations: readonly JsyBar[] = [
    { name: "Porto", value: 158 },
    { name: "Coimbra", value: 121 },
    { name: "Lisbon", value: 117 },
    { name: "Beja", value: 73 },
    { name: "Faro", value: null },
  ];
}
