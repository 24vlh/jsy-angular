import { JsyEmbed, type JsyEmbedFilm } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";

@Component({
  selector: "short-film",
  imports: [JsyEmbed],
  templateUrl: "./short-film.component.html",
})
export class ShortFilm {
  readonly film: JsyEmbedFilm = {
    id: "bunny",
    title: "Big Buck Bunny",
    href: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    duration: 635,
  };
}
