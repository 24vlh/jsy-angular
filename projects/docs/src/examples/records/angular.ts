import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyResultWindow, JsySort } from "@24vlh/jsy-angular/operations";
import { Component, type OnDestroy, signal } from "@angular/core";
import { StationResults } from "./stations.js";

@Component({
  selector: "station-table",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyResultWindow, JsySort],
  templateUrl: "./angular.html",
})
export class StationTable implements OnDestroy {
  readonly source = new StationResults();
  readonly view = signal(this.source.view());
  readonly pageLabel = (page: number) => `Page ${page}`;

  constructor() {
    this.source.changed = () => this.view.set(this.source.view());
  }

  ngOnDestroy() {
    this.source.dispose();
  }
}
