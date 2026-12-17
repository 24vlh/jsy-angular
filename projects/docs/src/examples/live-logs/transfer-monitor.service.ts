import type { JsyLogEntry, JsyLogSnapshot } from "@24vlh/jsy-angular/operations";
import { Injectable, type OnDestroy, signal } from "@angular/core";

const tasks = [
  ["Read", "Opened manifest"],
  ["Copy", "Copied cover image"],
  ["Test", "Verified cover image"],
  ["Read", "Read chapter index"],
  ["Copy", "Copied captions"],
  ["Test", "Verified captions"],
] as const;

@Injectable()
export class TransferFeed implements OnDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private generation = 0;
  private readonly current = signal<JsyLogSnapshot>({ streamId: "initial", total: 0, entries: [] });
  readonly snapshot = this.current.asReadonly();
  readonly connected = signal(false);
  readonly machine = signal("Studio");

  constructor() {
    this.switchTo("Studio");
  }

  switchTo(machine: string) {
    this.stop();
    this.machine.set(machine);
    this.current.set({ streamId: `${machine}-${++this.generation}`, total: 0, entries: [] });
    for (let i = 0; i < 3; i++) this.addBatch();
  }

  start() {
    if (this.connected()) return;
    this.connected.set(true);
    this.timer = setInterval(() => this.addBatch(), 3000);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.connected.set(false);
  }

  addBatch() {
    const { streamId, total } = this.current();
    const lines = [1, 2, 3].map((offset) => {
      const sequence = total + offset;
      const [source, action] = tasks[(sequence - 1) % tasks.length];
      // The three events in each batch share one display time.
      const time = new Date((36000 + total) * 1000).toISOString().slice(11, 19);
      return { sequence, time, source, message: `#${sequence} · ${action}` };
    });
    this.receive(streamId, [lines[1], lines[0], ...lines]);
  }

  // This simulation delivers complete batches with duplicates in arbitrary order.
  private receive(streamId: string, batch: readonly JsyLogEntry[]) {
    const current = this.current();
    if (current.streamId !== streamId) return;
    const fresh = new Map<number, JsyLogEntry>();
    for (const line of batch) {
      if (line.sequence > current.total) fresh.set(line.sequence, line);
    }
    const sorted = [...fresh.values()].sort((a, b) => a.sequence - b.sequence);
    if (!sorted.length) return;
    this.current.set({
      streamId,
      total: current.total + sorted.length,
      entries: [...current.entries, ...sorted].slice(-12),
    });
  }

  ngOnDestroy() {
    this.stop();
  }
}
