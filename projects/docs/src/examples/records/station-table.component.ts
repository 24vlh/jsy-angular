import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyResultWindow, JsySort } from "@24vlh/jsy-angular/operations";
import { Component, inject, type OnDestroy, signal } from "@angular/core";
import { StationResults } from "./station-table.service";

@Component({
  selector: "station-table",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyResultWindow, JsySort],
  providers: [{ provide: StationResults, useFactory: () => new StationResults() }],
  templateUrl: "./station-table.component.html",
})
export class StationTable implements OnDestroy {
  readonly source = inject(StationResults);
  readonly view = signal(this.source.view());
  readonly pageLabel = (page: number) => `Page ${page}`;

  constructor() {
    this.source.changed = () => this.view.set(this.source.view());
  }

  ngOnDestroy() {
    this.source.dispose();
  }
}
