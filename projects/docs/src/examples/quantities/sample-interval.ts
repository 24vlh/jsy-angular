import { JsyQuantity } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "sample-interval",
  imports: [JsyQuantity],
  template: `
    <jsy-quantity controlId="interval" label="Sample interval" unit="s" [step]="0.5"
      [min]="0.5" [max]="5" [value]="1" decreaseLabel="Shorter" increaseLabel="Longer"
      hint="0.5 to 5 seconds in steps of 0.5." (valueChanged)="interval.set($event.issue ? null : $event.value)" />
    <output>{{interval() ? (60 / (interval() ?? 1)).toFixed(1) + ' samples per minute' : 'Check interval'}}</output>
  `,
})
export class SampleInterval {
  readonly interval = signal<number | null>(1);
}
