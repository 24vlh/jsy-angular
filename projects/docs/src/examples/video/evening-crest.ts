import { JsyPlayer, type JsyVideoSource } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";

@Component({
  selector: "evening-crest",
  imports: [JsyPlayer],
  template: `<jsy-player titleOnPicture lengthOnPicture [source]="film"/>`,
})
export class EveningCrest {
  readonly film: JsyVideoSource = {
    id: "evening",
    title: "2 crests in one evening",
    src: "films/north-basin.webm",
    poster: "films/north-basin.png",
    width: 960,
    height: 540,
    duration: 12,
    language: "en",
    cues: [
      { seconds: 0, text: "The water rises." },
      { seconds: 3, text: "[Chime] The tide peaks, then falls." },
      { seconds: 9, text: "[Chime] The two peaks are level." },
    ],
  };
}
