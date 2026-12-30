import { JsyChart } from "@24vlh/jsy-angular/charts";
import { Component } from "@angular/core";

@Component({
  selector: "lock-passages",
  imports: [JsyChart],
  template: `
    <jsy-chart heading="Boats through the locks" note="Nobody counted at the upper lock in March."
      periodName="Month" unit="boats" [periods]="months" [series]="locks"/>
  `,
})
export class LockPassages {
  readonly months = ["January", "February", "March", "April", "May", "June"];
  readonly locks = [
    { name: "Lower lock", values: [42, 51, 78, 120, 164, 181] },
    { name: "Upper lock", values: [30, 38, null, 95, 118, 140] },
  ];
}
