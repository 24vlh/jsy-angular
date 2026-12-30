import { JsyLiveLog, JsyLogBuffer, type JsyLogLine } from "@24vlh/jsy-angular/operations";
import { Component, DestroyRef, inject, signal } from "@angular/core";

const START = Date.UTC(2027, 2, 28, 0, 59, 50);
const SOURCES = ["Copy", "Check", "Index"];
const line = (number: number): JsyLogLine => {
  const moment = START + number * 100;
  return {
    time: `L${number}`,
    source: SOURCES[number % 3],
    // Two lines in one, because a program writes what it wants.
    message: number % 50 ? `Block ${number} is written` : `Block ${number} failed\nand came again`,
    moment,
    tone: number % 50 ? undefined : "warning",
  };
};
const lines = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => line(from + index));

/** A search in a log that never stops, and its lines as a file. The buffer keeps 2,000 of them. */
@Component({
  selector: "parts-log",
  imports: [JsyLiveLog],
  template: `
    <h1>Log</h1>
    <p>
      <button type="button" id="run" (click)="run()">A hundred a second</button>
      <button type="button" id="stop" (click)="stop()">Stop</button>
      <button type="button" id="more" (click)="add(1)">One more</button>
      <button type="button" id="many" (click)="add(1500)">Many more</button>
      <button type="button" id="filter" (click)="matches.set(matches() ? null : checks)">Only checks</button>
      <button type="button" id="clear" (click)="buffer.clear()">Another log</button>
    </p>
    <jsy-live-log label="Backup" searchable selectable saveAs="Harbour gateway" timeZone="Europe/Helsinki"
      [snapshot]="buffer.snapshot()" [matches]="matches()" [(query)]="query"/>
    <output id="query">{{ query() }}</output>
    <h2>A short one</h2>
    <jsy-live-log label="Steps" saveAs="Steps" [snapshot]="steps"/>
  `,
})
export class Logs {
  readonly buffer = new JsyLogBuffer({ capacity: 2000 });
  readonly query = signal("");
  readonly checks = ({ source }: JsyLogLine) => source === "Check";
  readonly matches = signal<typeof this.checks | null>(null);
  readonly steps: readonly JsyLogLine[] = [
    { time: "Step 1", source: "Setup", message: "Ready" },
    { time: "Step 2", source: "Setup", message: "Done" },
  ];
  private next = 1;
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    this.add(1000);
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  add(count: number) {
    this.buffer.append(lines(this.next, count));
    this.next += count;
  }

  run() {
    this.timer ??= setInterval(() => this.add(5), 50);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
