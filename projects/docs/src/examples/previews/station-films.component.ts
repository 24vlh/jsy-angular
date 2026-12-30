import { JsyPreview, JsyPreviewFrame } from "@24vlh/jsy-angular/people";
import { Component } from "@angular/core";

interface Card {
  readonly title: string;
  readonly detail: string;
  readonly picture: string;
  readonly film?: string;
  readonly second?: string;
  readonly note?: string;
  readonly href: string;
}

@Component({
  selector: "station-films",
  imports: [JsyPreview, JsyPreviewFrame],
  templateUrl: "./station-films.component.html",
})
export class StationFilms {
  readonly cards: readonly Card[] = [
    {
      title: "First light",
      detail: "Film · 0:12 · North basin",
      picture: "films/north-basin.png",
      film: "films/north-basin.webm",
      href: "video",
    },
    {
      title: "The long tide",
      detail: "Series of 4 parts · Outer pier",
      picture: "films/outer-pier.png",
      film: "films/outer-pier.webm",
      // Only this one stands on its picture, on purpose.
      note: "4 parts",
      href: "queue",
    },
    {
      title: "Two cranes, one wind",
      detail: "Article · 6 minutes",
      picture: "films/south-quay.png",
      second: "films/north-basin.png",
      href: "reading",
    },
  ];
}
