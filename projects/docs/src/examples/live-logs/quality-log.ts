import { JsyLiveLog, type JsyLogLine } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "quality-log",
  imports: [JsyLiveLog],
  template: `
    <div class="jsy-stack">
      <label class="jsy-choice">
        <input type="checkbox" class="jsy-checkbox" #warnings
          (change)="matches.set(warnings.checked ? isWarning : null)">
        Warnings only
      </label>
      <jsy-live-log label="Recording checks" [snapshot]="checks" [matches]="matches()"/>
    </div>
  `,
})
export class QualityLog {
  readonly isWarning = (line: JsyLogLine) => line.tone === "warning";
  readonly matches = signal<((line: JsyLogLine) => boolean) | null>(null);
  readonly checks: readonly JsyLogLine[] = [
    { time: "12:04:01", source: "Audio", message: "Stereo detected" },
    { time: "12:04:01", source: "Level", message: "Left channel too loud", tone: "warning" },
    { time: "12:04:02", source: "Level", message: "Level restored" },
  ];
}
