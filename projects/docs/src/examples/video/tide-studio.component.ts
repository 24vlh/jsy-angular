import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyPlayer } from "@24vlh/jsy-angular/media";
import { Component, inject } from "@angular/core";
import { TideStudioService } from "./tide-studio.service";

@Component({
  selector: "tide-studio",
  imports: [JsyPlayer, JsyButton, JsyField, JsyFieldControl],
  providers: [TideStudioService],
  templateUrl: "./tide-studio.component.html",
})
export class TideStudio {
  readonly studio = inject(TideStudioService);
}
