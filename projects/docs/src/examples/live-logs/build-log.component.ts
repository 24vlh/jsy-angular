import { JsyButton } from "@24vlh/jsy-angular";
import { JsyLiveLog, type JsyLogSnapshot } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "build-log",
  imports: [JsyButton, JsyLiveLog],
  templateUrl: "./build-log.component.html",
})
export class BuildLog {
  readonly labels = {
    region: "Build output",
    pause: "Pause",
    resume: "Resume",
    following: "Following",
    paused: (count: number) => `Paused · ${count} new`,
    expired: (count: number) => `Older lines removed from the feed · ${count}`,
    empty: "Waiting for a file",
  };
  readonly log = signal<JsyLogSnapshot>({
    streamId: "site",
    total: 2,
    entries: [
      { sequence: 1, time: "09:00:00", source: "Build", message: "Reading index" },
      { sequence: 2, time: "09:00:00", source: "Build", message: "Built page 1" },
    ],
  });

  append() {
    this.log.update(({ streamId, total, entries }) => {
      const sequence = total + 1;
      const time = new Date((9 * 3600 + sequence - 2) * 1000).toISOString().slice(11, 19);
      const line = { sequence, time, source: "Build", message: `Built page ${total}` };
      return { streamId, total: sequence, entries: [...entries, line].slice(-6) };
    });
  }
}
