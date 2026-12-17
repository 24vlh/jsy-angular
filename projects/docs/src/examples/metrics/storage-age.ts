import { JsyButton } from "@24vlh/jsy-angular";
import { JsyMetric, type JsyMetricSnapshot } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "storage-age",
  imports: [JsyButton, JsyMetric],
  template: `
    <div class="jsy-grid">
      <jsy-metric [snapshot]="space()" (refreshRequested)="checked.set(now())"/>
      <div class="jsy-cluster">
        <button type="button" jsyButton (click)="now.update(advance)">Advance 5 min</button>
        <small>Simulated time · {{time(now())}} UTC</small>
      </div>
    </div>
  `,
})
export class StorageAge {
  readonly now = signal(Date.UTC(2026, 5, 1, 9));
  readonly checked = signal(this.now());
  readonly advance = (ms: number) => ms + 5 * 60_000;

  time(ms: number) {
    return new Date(ms).toISOString().slice(11, 16);
  }

  readonly space = computed<JsyMetricSnapshot>(() => {
    const at = this.checked();
    const minutes = (this.now() - at) / 60_000;
    const shared = {
      sourceId: "archive",
      source: "Archive",
      label: "Free space",
      reading: {
        value: 24,
        unit: "GiB",
        observedAt: new Date(at).toISOString(),
        time: `${this.time(at)} UTC`,
        age: minutes ? `${minutes} min ago` : "Just now",
      },
      refresh: { label: "Check space", pending: "Checking…", busy: false },
    };
    return minutes >= 10
      ? {
          ...shared,
          availability: "stale",
          status: "Last known",
          reason: "Check again before starting a backup.",
        }
      : { ...shared, availability: "current", status: "Current" };
  });
}
