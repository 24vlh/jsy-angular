import { JsyCopy } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "station-address",
  imports: [JsyCopy],
  template: `<jsy-copy value="https://station.example/readings" label="Copy the address"/>`,
})
export class StationAddress {}
