import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import { JsySearchSelect } from "@24vlh/jsy-angular/forms";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, inject } from "@angular/core";
import { StationSearchService } from "./station-search.service";

@Component({
  selector: "station-search",
  imports: [JsyIcon, JsyButton, JsySearchSelect],
  providers: [StationSearchService],
  templateUrl: "./station-search.component.html",
})
export class StationSearch {
  readonly icons = core;
  readonly store = inject(StationSearchService);
}
