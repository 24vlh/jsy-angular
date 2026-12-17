import { JsyButton } from "@24vlh/jsy-angular";
import { JsyPlayer, type JsyPlayerLabels, type JsyVideoSource } from "@24vlh/jsy-angular/media";
import { Component, signal } from "@angular/core";

@Component({
  selector: "preview-gate",
  imports: [JsyPlayer, JsyButton],
  template: `
    <div class="jsy-stack">
      <jsy-player #player titleId="preview-title" [source]="film" [labels]="labels"
        [startAllowed]="enabled()" [requestedTime]="4" (playRequested)="enabled.set(true)"/>
      @if (enabled()) {
        <div><button jsyButton type="button" (click)="enabled.set(false); player.focus()">Close preview</button></div>
      }
    </div>
  `,
})
export class PreviewGate {
  readonly enabled = signal(false);
  // A malformed caption file demonstrates the independent transcript.
  readonly film: JsyVideoSource = {
    id: "quay",
    revision: "1",
    title: "Uneven peaks",
    src: "films/south-quay.webm",
    poster: "films/south-quay.png",
    width: 960,
    height: 540,
    duration: 16,
    captions: { language: "en", label: "English", src: "data:text/vtt,invalid" },
    cues: [
      { seconds: 0, text: "The line dips before it starts rising." },
      { seconds: 4, text: "[Chime] A low crest marks the morning tide." },
      { seconds: 8, text: "The water drops below its starting level." },
      { seconds: 11, text: "The climb becomes steeper." },
      { seconds: 13, text: "[Higher chime] The second peak is taller." },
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
