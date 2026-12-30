import { JsySharing } from "@24vlh/jsy-angular/content";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, inject } from "@angular/core";
import { FilmLinksService } from "./film-links.service";

@Component({
  selector: "film-links",
  imports: [JsySharing, JsyField, JsyFieldControl],
  providers: [FilmLinksService],
  templateUrl: "./film-links.component.html",
})
export class FilmLinks {
  readonly film = inject(FilmLinksService);
}
