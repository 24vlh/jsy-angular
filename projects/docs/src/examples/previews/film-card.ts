import { JsyPreview, JsyPreviewFrame } from "@24vlh/jsy-angular/people";
import { Component } from "@angular/core";

@Component({
  selector: "film-card",
  imports: [JsyPreview, JsyPreviewFrame],
  template: `
    <article jsyPreview class="jsy-card">
      <div class="jsy-card__media" jsyPreviewFrame="films/north-basin.png" film="films/north-basin.webm"
        label="First light"></div>
      <div class="jsy-card__body">
        <h3 class="jsy-card__title"><a class="jsy-preview__open" href="video">First light</a></h3>
      </div>
    </article>
  `,
})
export class FilmCard {}
