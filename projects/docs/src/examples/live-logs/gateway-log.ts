import { JsyButton } from "@24vlh/jsy-angular";
import { JsyLiveLog, JsyLogBuffer, type JsyLogLine } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

const EVENTS: readonly Pick<JsyLogLine, "source" | "message" | "tone">[] = [
  { source: "Door", message: "Pier gate opened" },
  { source: "Radio", message: "Ferry Kittiwake answered" },
  { source: "Door", message: "Pier gate closed" },
  { source: "Login", message: "Password refused for guest", tone: "warning" },
  { source: "Radio", message: "Buoy 7 sent its position" },
];

@Component({
  selector: "gateway-log",
  imports: [JsyButton, JsyLiveLog],
  template: `
    <div class="jsy-stack">
      <jsy-live-log label="Gateway messages" [snapshot]="log.snapshot()" searchable
        saveAs="Harbour gateway" timeZone="Europe/Helsinki"/>
      <button jsyButton type="button" (click)="receive(100)">Receive 100 lines</button>
    </div>
  `,
})
export class GatewayLog {
  readonly log = new JsyLogBuffer({ capacity: 800 });
  private readonly begun = Date.UTC(2027, 2, 28, 0, 30);
  private readonly clock = new Intl.DateTimeFormat("en-GB", {
    timeStyle: "medium",
    timeZone: "Europe/Helsinki",
  });

  constructor() {
    this.receive(1000);
  }

  receive(count: number) {
    const { total } = this.log.snapshot();
    this.log.append(
      Array.from({ length: count }, (_, index) => {
        const number = total + index;
        const moment = this.begun + number * 5_000;
        return { ...EVENTS[number % EVENTS.length], moment, time: this.clock.format(moment) };
      }),
    );
  }
}
