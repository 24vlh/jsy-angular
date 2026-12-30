import type { JsyChartPeriod, JsyChartSeries } from "@24vlh/jsy-angular/charts";
import { computed, Injectable, signal } from "@angular/core";

const FERRIES = ["Ajuda", "Belém", "Cacilhas", "Seixal", "Montijo", "Trafaria", "Porto Brandão"];

/** Counts the people on each ferry, week after week. The newest twelve weeks are on the page. */
@Injectable()
export class FerryTraffic {
  private readonly last = signal(28);

  readonly weeks = computed((): readonly JsyChartPeriod[] =>
    this.numbers().map((week) => ({ name: `Week ${week}`, short: String(week) })),
  );
  readonly ferries = computed((): readonly JsyChartSeries[] =>
    FERRIES.map((name, ferry) => ({
      name,
      values: this.numbers().map((week) => people(ferry, week)),
    })),
  );

  count() {
    this.last.update((week) => week + 1);
  }

  private numbers() {
    return Array.from({ length: 12 }, (_, index) => this.last() - 11 + index);
  }
}

/** The counter of the Seixal ferry was broken for two weeks. That is unknown and not zero. */
function people(ferry: number, week: number) {
  if (ferry === 3 && (week === 22 || week === 23)) return null;
  return Math.round((900 - ferry * 110) * (1 + 0.3 * Math.sin((week + ferry * 2) / 3)));
}
