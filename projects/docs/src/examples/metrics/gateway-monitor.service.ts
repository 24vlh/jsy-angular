import type { JsyMetricSnapshot } from "@24vlh/jsy-angular/operations";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

interface Reading {
  readonly at: number;
  readonly rate: number;
}

const minute = 60_000;

/** The timer stands for a request. Cancel the real one in the same places. */
@Injectable()
export class GatewayMonitorService {
  readonly reply = signal("silent");
  private readonly source = signal("Studio");
  private readonly readings = signal<Readonly<Record<string, Reading>>>({
    Studio: { rate: 12.4, at: Date.now() - 2 * minute },
  });
  private readonly problem = signal("");
  private readonly busy = signal(false);
  private request?: ReturnType<typeof setTimeout>;

  readonly metric = computed<JsyMetricSnapshot>(() => {
    const source = this.source();
    const reading = this.readings()[source];
    return {
      sourceId: source,
      source,
      label: "Incoming traffic",
      reading: reading && {
        value: reading.rate,
        unit: "Mbit/s",
        observedAt: new Date(reading.at).toISOString(),
      },
      availability: this.problem() ? "stale" : "current",
      reason: this.problem() || (reading ? undefined : "This gateway has not sent a reading yet."),
      refresh: { busy: this.busy() },
      finding: { id: "rate" },
    };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.request));
  }

  /** The reply for the gateway before must not show up under the new name. */
  open(source: string) {
    clearTimeout(this.request);
    this.busy.set(false);
    this.problem.set("");
    this.source.set(source);
  }

  refresh() {
    this.busy.set(true);
    this.request = setTimeout(() => this.receive(this.reply()), 600);
  }

  private receive(reply: string) {
    const source = this.source();
    const last = this.readings()[source];
    this.busy.set(false);
    if (reply === "silent") return this.problem.set("The gateway did not answer.");
    const at = reply === "new" ? Date.now() : (last?.at ?? 0) - minute;
    if (last && at <= last.at) return this.problem.set("The gateway sent an older reading.");
    this.problem.set("");
    this.readings.update((all) => ({
      ...all,
      [source]: { at, rate: source === "Studio" ? 18.6 : 0 },
    }));
  }
}
