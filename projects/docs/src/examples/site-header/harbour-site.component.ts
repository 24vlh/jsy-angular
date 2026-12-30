import { JsyButton } from "@24vlh/jsy-angular";
import { JsySiteHeader, JsySiteSlot } from "@24vlh/jsy-angular/site";
import { Component, inject } from "@angular/core";
import { SiteMap } from "./harbour-site.service";

@Component({
  selector: "harbour-site",
  imports: [JsyButton, JsySiteHeader, JsySiteSlot],
  templateUrl: "./harbour-site.component.html",
})
export class HarbourSite {
  readonly map = inject(SiteMap);
}
