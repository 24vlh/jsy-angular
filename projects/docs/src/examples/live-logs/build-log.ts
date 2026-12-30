import { JsyButton } from "@24vlh/jsy-angular";
import { JsyLiveLog, JsyLogBuffer } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "build-log",
  imports: [JsyButton, JsyLiveLog],
  template: `
    <div class="jsy-stack">
      <jsy-live-log label="Build output" [snapshot]="log.snapshot()"/>
      <div><button jsyButton type="button" (click)="build()">Build the next page</button></div>
    </div>
  `,
})
export class BuildLog {
  readonly log = new JsyLogBuffer();
  private page = 0;

  constructor() {
    for (let count = 0; count < 12; count += 1) this.build();
  }

  build() {
    this.page += 1;
    const time = new Date().toTimeString().slice(0, 8);
    this.log.append([{ time, source: "Build", message: `Page ${this.page} is ready` }]);
  }
}
