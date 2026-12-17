import { JsyImageFigure, type JsyImageLabels, JsyImageViewer } from "@24vlh/jsy-angular/media";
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
  readonly labels: JsyImageLabels = {
    title: "Harbour prints",
    enlarge: (title) => `Enlarge ${title}`,
    position: (number, total) => `${number} of ${total}`,
    previous: "Previous image",
    next: "Next image",
    close: "Close viewer",
    detail: "Full detail",
    fit: "Fit image",
    loading: "Loading image…",
    unavailable: "Image unavailable.",
    retry: "Retry image",
  };
}
