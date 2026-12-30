import { JsyTime } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "high-water",
  imports: [JsyTime],
  template: `
    <dl class="jsy-facts">
      <div><dt>In words</dt><dd><time [jsyTime]="moment"></time></dd></div>
      <div><dt>The day</dt><dd><time show="date" [jsyTime]="moment"></time></dd></div>
      <div><dt>For you</dt><dd><time show="moment" [jsyTime]="moment"></time></dd></div>
      <div><dt>In Auckland</dt><dd><time show="moment" timeZone="Pacific/Auckland" [jsyTime]="moment"></time></dd></div>
    </dl>
  `,
})
export class HighWater {
  /** Send moments with their zone. Z means UTC. */
  readonly moment = "2026-12-24T18:40:00Z";
}
