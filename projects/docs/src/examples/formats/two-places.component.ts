import { injectFormats, JsyTime, provideJsyFormats } from "@24vlh/jsy-angular";
import { Component, inject } from "@angular/core";
import { Place } from "./place";

@Component({
  selector: "two-places",
  imports: [JsyTime],
  templateUrl: "./two-places.component.html",
  // For this area only. An application does it once, in app.config.ts.
  providers: [Place, provideJsyFormats(() => inject(Place).formats)],
})
export class TwoPlaces {
  readonly place = inject(Place);
  readonly formats = injectFormats();
  readonly highWater = "2026-12-24T18:40:00Z";
}
