import { JsyEmbed, type JsyPlayback, JsyPlayer, JsyProgrammeQueue } from "@24vlh/jsy-angular/media";
import { Component, inject, viewChild } from "@angular/core";
import { FilmEveningService } from "./film-evening.service";

@Component({
  selector: "film-evening",
  imports: [JsyEmbed, JsyPlayer, JsyProgrammeQueue],
  providers: [FilmEveningService],
  templateUrl: "./film-evening.component.html",
})
export class FilmEvening {
  readonly evening = inject(FilmEveningService);
  // Both players answer to play, pause, seek and time.
  readonly screen = viewChild<JsyPlayback>("screen");
}
