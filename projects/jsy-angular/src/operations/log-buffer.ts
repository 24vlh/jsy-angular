import { type Signal, signal } from "@angular/core";
import {
  appendLines,
  type JsyLogLine,
  type JsyLogSnapshot,
  LogLines,
  type LogStream,
} from "./log-state";

// Never drawn, so a number that differs between the server and the browser does no harm.
let streams = 0;

function begin(): LogStream {
  streams += 1;
  return { streamId: `log-${streams}`, total: 0, entries: new LogLines() };
}

/** Keeps the newest lines of a log, counts them and tells the control about each batch. */
export class JsyLogBuffer {
  readonly snapshot: Signal<JsyLogSnapshot>;
  private readonly capacity: number;
  private readonly stream = signal(begin());

  constructor(options: { readonly capacity?: number } = {}) {
    this.capacity = Math.max(1, Math.trunc(options.capacity ?? 10_000) || 1);
    this.snapshot = this.stream.asReadonly();
  }

  append(lines: readonly JsyLogLine[]) {
    if (lines.length) this.stream.update((log) => appendLines(log, lines, this.capacity));
  }

  /** Start again, for example after a new connection or for another source. */
  clear() {
    this.stream.update((log) => (log.total ? begin() : log));
  }
}
