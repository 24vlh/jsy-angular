import { JsyChart } from "@24vlh/jsy-angular/charts";
import { Component } from "@angular/core";

@Component({
  selector: "crew-changes",
  imports: [JsyChart],
  template: `
    <jsy-chart heading="Volunteers who came and left" kind="columns" periodName="Year"
      [periods]="years" [series]="moves"/>
  `,
})
export class CrewChanges {
  readonly years = ["2022", "2023", "2024", "2025", "2026"];
  /** A minus sign says that people left. Both sides of zero have the same scale. */
  readonly moves = [
    { name: "Came", values: [14, 9, 17, 6, 12] },
    { name: "Left", values: [-3, -8, -5, -11, -4] },
  ];
}
