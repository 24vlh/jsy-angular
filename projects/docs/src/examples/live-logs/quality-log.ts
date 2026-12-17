import { JsyLiveLog, type JsyLogEntry } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "quality-log",
  imports: [JsyLiveLog],
  template: `
    <div class="jsy-stack">
      <label class="jsy-choice">
        <input type="checkbox" class="jsy-checkbox" #warnings
          (change)="onlyWarnings.set(warnings.checked)">
        Warnings only
      </label>
      <jsy-live-log [snapshot]="checks" [labels]="labels" [matches]="matches" />
    </div>
  `,
})
export class QualityLog {
  readonly onlyWarnings = signal(false);
  readonly matches = (entry: JsyLogEntry) => !this.onlyWarnings() || entry.source === "Warning";
  readonly labels = {
    region: "Recording checks",
    pause: "Hold checks",
    resume: "Follow checks",
    following: "Following",
    paused: (count: number) => `Held · ${count} new`,
    expired: (count: number) => `${count} older checks expired`,
    empty: "No warnings",
  };
  readonly checks = {
    streamId: "audio",
    total: 3,
    entries: [
      { sequence: 7, time: "12:04:01", source: "Audio", message: "Stereo detected" },
      { sequence: 8, time: "12:04:01", source: "Warning", message: "Left channel clipped" },
      { sequence: 9, time: "12:04:02", source: "Audio", message: "Level restored" },
    ],
  };
}
