import type { JsyRangeRequest, JsyTrendSnapshot } from "@24vlh/jsy-angular/operations";
import { computed, Injectable, signal } from "@angular/core";

// One sample per minute. The arrays share the same clock, including missed intervals.
const gateways = {
  Studio: {
    // biome-ignore format: Keep the two timelines aligned for comparison.
    incoming: [14, 21, 12, 0, null, 18, null, 31, 46, 34, 37, 25, 28, 16, 20, 33, 38, 29, 22, 18, 30, 42, 27],
    outgoing: [5, 9, 6, 8, 15, 11, null, 6, 10, 14, 9, 12, 8, 5, 4, 8, 13, 11, 12, 9, 7, 11, 9],
  },
  Workshop: {
    incoming: [
      5, 8, 4, 11, 18, 16, 14, 8, 12, 16, 22, 26, 32, 19, 13, 10, 5, 8, 11, 14, 18, 29, 36,
    ],
    outgoing: [
      9, 15, 12, 20, 31, 28, 23, 16, 21, 25, 33, 40, 35, 29, 32, 26, 17, 20, 27, 21, 17, 14, 8,
    ],
  },
};
const width = 13;
const step = 5;

@Injectable()
export class GatewayHistoryService {
  readonly gateway = signal<keyof typeof gateways>("Studio");
  private readonly start = signal(0);

  readonly window = computed<JsyTrendSnapshot>(() => {
    const name = this.gateway();
    const data = gateways[name];
    const start = this.start();
    const samples = data.incoming.slice(start, start + width).map((value, i) => {
      const minute = start + i;
      const label = `09:${String(minute).padStart(2, "0")}`;
      return { id: label, label, value, comparison: data.outgoing[minute] };
    });
    return {
      seriesId: name,
      title: `${name} traffic · UTC`,
      primary: "Incoming",
      comparison: "Outgoing",
      unit: "Mbit/s",
      min: 0,
      max: 50,
      samples,
      range: {
        earlier: "Earlier 5 min",
        later: "Later 5 min",
        canGoEarlier: start > 0,
        canGoLater: start + width < data.incoming.length,
      },
    };
  });

  changeGateway(name: string) {
    if (name === "Studio" || name === "Workshop") {
      this.gateway.set(name);
      this.start.set(0);
    }
  }

  move(request: JsyRangeRequest) {
    const { seriesId, samples, range } = this.window();
    if (
      request.seriesId !== seriesId ||
      request.firstId !== samples[0].id ||
      request.lastId !== samples.at(-1)?.id
    )
      return;
    if (request.direction === "earlier" && range?.canGoEarlier)
      this.start.update((index) => index - step);
    if (request.direction === "later" && range?.canGoLater)
      this.start.update((index) => index + step);
  }

  readonly peak = computed(() => {
    const { seriesId, samples } = this.window();
    let highest = -Infinity;
    let sampleId: string | undefined;
    for (const sample of samples) {
      if (sample.value !== null && sample.value > highest) {
        highest = sample.value;
        sampleId = sample.id;
      }
    }
    return sampleId ? { seriesId, sampleId } : null;
  });
}
