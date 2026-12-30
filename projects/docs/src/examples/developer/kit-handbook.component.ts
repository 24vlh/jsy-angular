import { JsyCodeBlock, JsyDeveloper } from "@24vlh/jsy-angular/developer";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, inject } from "@angular/core";
import { KitHandbookService } from "./kit-handbook.service";

@Component({
  selector: "kit-handbook",
  imports: [JsyCodeBlock, JsyDeveloper, JsyField, JsyFieldControl],
  providers: [KitHandbookService],
  templateUrl: "./kit-handbook.component.html",
})
export class KitHandbook {
  readonly kit = inject(KitHandbookService);
  readonly settings = "interval = 15\nstations = Basin, Pier\nunit = m\n";
}
