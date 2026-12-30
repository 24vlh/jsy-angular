import { JsyButton } from "@24vlh/jsy-angular";
import { type JsySearchOption, JsySearchSelect } from "@24vlh/jsy-angular/forms";
import { Component, inject, signal } from "@angular/core";
import { StationSearchService } from "./station-search.service";

@Component({
  selector: "station-search",
  imports: [JsyButton, JsySearchSelect],
  providers: [StationSearchService],
  templateUrl: "./station-search.component.html",
})
export class StationSearch {
  readonly directory = inject(StationSearchService);
  readonly station = signal<JsySearchOption | null>(this.directory.nearest);
}
