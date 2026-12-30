import { JsyLogBuffer, type JsyLogLine } from "@24vlh/jsy-angular/operations";
import { DestroyRef, Injectable, inject } from "@angular/core";

const tasks: readonly Omit<JsyLogLine, "time">[] = [
  { source: "Read", message: "Opened the list" },
  { source: "Copy", message: "Copied the cover image" },
  { source: "Test", message: "Checked the cover image" },
  { source: "Copy", message: "Copied the captions" },
  { source: "Test", message: "Captions differ, copying again", tone: "warning" },
];

/** The timer stands for the connection to a machine. */
@Injectable()
export class TransferFeed {
  readonly log = new JsyLogBuffer({ capacity: 500 });
  private readonly timer = setInterval(() => this.receive(), 3000);

  constructor() {
    this.open("Studio");
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  /** Another machine is another stream. The lines and the selection of the last one go away. */
  open(machine: string) {
    this.log.clear();
    this.log.append([{ time: now(), source: "Link", message: `Connected to ${machine}` }]);
    for (let count = 0; count < 10; count += 1) this.receive();
  }

  private receive() {
    const { total } = this.log.snapshot();
    this.log.append([{ ...tasks[total % tasks.length], time: now() }]);
  }
}

const now = () => new Date().toTimeString().slice(0, 8);
