import { JsyButton } from "@24vlh/jsy-angular";
import { JsyLiveLog, JsyLogBuffer, type JsyLogLine } from "@24vlh/jsy-angular/operations";
import { Component, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "busy-router",
  imports: [JsyButton, JsyLiveLog],
  template: `
    <div class="jsy-stack">
      <jsy-live-log label="Router messages" [snapshot]="log.snapshot()"/>
      <div class="jsy-cluster">
        <button jsyButton type="button" (click)="running() ? stop() : start()">
          {{ running() ? "Stop" : "Send 50 lines a second" }}
        </button>
        <small>{{ log.snapshot().entries.length }} lines kept</small>
      </div>
    </div>
  `,
})
export class BusyRouter {
  readonly log = new JsyLogBuffer({ capacity: 100_000 });
  readonly running = signal(false);
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    this.log.append(Array.from({ length: 100_000 }, (_, index) => this.line(index + 1)));
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  start() {
    this.running.set(true);
    this.timer = setInterval(() => this.log.append([this.line(this.log.snapshot().total + 1)]), 20);
  }

  stop() {
    this.running.set(false);
    clearInterval(this.timer);
  }

  private line(number: number): JsyLogLine {
    const lost = number % 40 === 0;
    return {
      time: String(number),
      source: lost ? "radio" : "dhcp",
      message: lost ? "Client left without a word" : `Address renewed for client ${number % 24}`,
      tone: lost ? "warning" : undefined,
    };
  }
}
