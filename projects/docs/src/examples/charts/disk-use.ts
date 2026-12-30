import { type JsyPart, JsyShares } from "@24vlh/jsy-angular/charts";
import { Component } from "@angular/core";

@Component({
  selector: "disk-use",
  imports: [JsyShares],
  template: `<jsy-shares heading="412 GB of 512 GB in use" unit="GB" [parts]="folders"/>`,
})
export class DiskUse {
  readonly folders: readonly JsyPart[] = [
    { name: "Films", value: 180 },
    { name: "Pictures", value: 94 },
    { name: "Copies", value: 61 },
    { name: "Maps", value: 32 },
    { name: "Sound", value: 22 },
    { name: "Letters", value: 12 },
    { name: "Logs", value: 8 },
    { name: "Keys", value: 3 },
    { name: "Free", value: 100, rest: true },
  ];
}
