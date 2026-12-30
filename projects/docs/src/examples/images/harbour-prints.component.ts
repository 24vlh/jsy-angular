import { JsyImageFigure, JsyImageViewer } from "@24vlh/jsy-angular/media";
import { Component, inject } from "@angular/core";
import { HarbourPrintsService } from "./harbour-prints.service";

@Component({
  selector: "harbour-prints",
  imports: [JsyImageFigure, JsyImageViewer],
  providers: [HarbourPrintsService],
  templateUrl: "./harbour-prints.component.html",
})
export class HarbourPrints {
  readonly prints = inject(HarbourPrintsService).prints;
}
