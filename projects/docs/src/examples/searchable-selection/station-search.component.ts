import { JsyButton } from "@24vlh/jsy-angular";
import { JsySearchSelect } from "@24vlh/jsy-angular/forms";
import { Component, inject } from "@angular/core";
import { StationSearchService } from "./station-search.service";

@Component({
  selector: "station-search",
  imports: [JsyButton, JsySearchSelect],
  providers: [StationSearchService],
  templateUrl: "./station-search.component.html",
})
export class StationSearch {
  readonly store = inject(StationSearchService);
}
