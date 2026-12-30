import { JsyLiveEvent } from "@24vlh/jsy-angular/people";
import { Component } from "@angular/core";

@Component({
  selector: "night-watch",
  imports: [JsyLiveEvent],
  template: `
    <jsy-live-event heading="Night watch at the harbour" headingLevel="3" href="queue"
      timeZone="Europe/Helsinki" [start]="start" [end]="end"/>
  `,
})
export class NightWatch {
  // Your server sends moments such as "2027-01-16T19:00:00Z".
  readonly start = Date.now() + 2 * 86_400_000;
  readonly end = this.start + 3_600_000;
}
