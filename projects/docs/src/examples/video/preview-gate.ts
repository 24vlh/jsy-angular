import { JsyButton } from "@24vlh/jsy-angular";
import { JsyPlayer, type JsyVideoSource } from "@24vlh/jsy-angular/media";
import { Component, signal } from "@angular/core";

@Component({
  selector: "preview-gate",
  imports: [JsyPlayer, JsyButton],
  template: `
    <div class="jsy-stack">
      <jsy-player #player [source]="film" [startAllowed]="open()" [requestedTime]="4"
        (playRequested)="open.set(true)"/>
      @if (open()) {
        <div><button jsyButton type="button" (click)="open.set(false); player.focus()">Close the preview</button></div>
      }
    </div>
  `,
})
export class PreviewGate {
  readonly open = signal(false);
  readonly film: JsyVideoSource = {
    id: "quay",
    title: "Uneven peaks",
    src: "films/south-quay.webm",
    poster: "films/south-quay.png",
    width: 960,
    height: 540,
    duration: 16,
    // This caption file is damaged on purpose. The film says so and the transcript stays.
    tracks: [{ src: "data:text/vtt,invalid", language: "en", label: "English" }],
    cues: [
      { seconds: 0, text: "The line dips before it starts rising." },
      { seconds: 4, text: "[Chime] A low crest marks the morning tide." },
      { seconds: 8, text: "The water drops below its starting level." },
      { seconds: 11, text: "The climb becomes steeper." },
      { seconds: 13, text: "[Higher chime] The second peak is taller." },
    ],
  };
}
