import { JsyButton } from "@24vlh/jsy-angular";
import { JsyTrend, type JsyTrendSnapshot } from "@24vlh/jsy-angular/operations";
import { Component, computed, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "cold-store",
  imports: [JsyButton, JsyTrend],
  template: `
    <jsy-trend [snapshot]="report()">
      <button jsyTrendActions jsyButton type="button" (click)="running() ? stop() : start()">
        {{ running() ? "Stop the probe" : "Start the probe" }}
      </button>
    </jsy-trend>
  `,
})
export class ColdStore {
  readonly running = signal(false);
  private readonly values = signal([-4, -3.6, -3.9, -4.2, -4.4, -4.1]);
  private timer?: ReturnType<typeof setInterval>;

  /** Always the last 30 readings. */
  readonly report = computed<JsyTrendSnapshot>(() => {
    const values = this.values();
    const first = Math.max(0, values.length - 30);
    return {
      title: "Cold store",
      primary: "Temperature",
      unit: "°C",
      min: -8,
      max: 0,
      samples: values
        .slice(first)
        .map((value, index) => ({ label: `Reading ${first + index + 1}`, value })),
    };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  start() {
    this.running.set(true);
    this.timer = setInterval(() => {
      const wave = Math.sin(this.values().length / 4);
      this.values.update((values) => [...values, -4 + wave * 2]);
    }, 1000);
  }

  stop() {
    this.running.set(false);
    clearInterval(this.timer);
  }
}
