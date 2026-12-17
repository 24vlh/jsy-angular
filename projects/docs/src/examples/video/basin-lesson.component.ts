import { JsyPlayer, type JsyPlayerLabels, type JsyVideoSource } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";

@Component({
  selector: "basin-lesson",
  imports: [JsyPlayer],
  templateUrl: "./basin-lesson.component.html",
})
export class BasinLesson {
  readonly film: JsyVideoSource = {
    id: "north",
    revision: "1",
    title: "Two equal peaks",
    src: "films/north-basin.webm",
    poster: "films/north-basin.png",
    width: 960,
    height: 540,
    duration: 12,
    captions: { language: "en", label: "English" },
    cues: [
      { seconds: 0, text: "The water rises from its lowest point." },
      { seconds: 3, text: "[Chime] The morning tide reaches its crest." },
      { seconds: 6, text: "The tide falls and starts rising again." },
      { seconds: 9, text: "[Chime] The second crest matches the first." },
    ],
  };
  readonly labels: JsyPlayerLabels = {
    loading: "Loading…",
    ready: "Ready",
    playing: "Playing",
    paused: "Paused",
    ended: "Finished",
    blocked: "Playback did not start. Choose Play to try again.",
    failed: "Video unavailable",
    enable: "Load preview",
    play: "Play",
    retry: "Retry video",
    download: "Download video",
    transcript: "Transcript",
    seek: (time) => `Seek to ${time}`,
    noCaptions: "Captions unavailable. Read the transcript below.",
  };
}
