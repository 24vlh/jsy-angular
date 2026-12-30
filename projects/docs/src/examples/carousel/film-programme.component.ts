import { JsyCarousel, JsyCarouselItem } from "@24vlh/jsy-angular/media";
import { Location } from "@angular/common";
import { Component, DestroyRef, inject } from "@angular/core";
import { FilmProgrammeService } from "./film-programme.service";

@Component({
  selector: "film-programme",
  imports: [JsyCarousel, JsyCarouselItem],
  providers: [FilmProgrammeService],
  templateUrl: "./film-programme.component.html",
})
export class FilmProgramme {
  readonly programme = inject(FilmProgrammeService);
  private readonly location = inject(Location);
  readonly page = this.location.prepareExternalUrl(this.location.path() || "/");

  constructor() {
    const follow = () => this.programme.open(this.location.path(true).split("#film-")[1] ?? "");
    follow();
    inject(DestroyRef).onDestroy(this.location.onUrlChange(follow));
  }
}
