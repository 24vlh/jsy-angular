import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyPlayer, type JsyPlayerLabels } from "@24vlh/jsy-angular/media";
import { Component, inject } from "@angular/core";
import { TideStudioService } from "./tide-studio.service";

@Component({
  selector: "tide-studio",
  imports: [JsyPlayer, JsyButton, JsyField, JsyFieldControl],
  providers: [TideStudioService],
  templateUrl: "./tide-studio.component.html",
})
export class TideStudio {
  readonly studio = inject(TideStudioService);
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
