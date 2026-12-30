import { type JsyPeriod, JsyPeriodField, periodMoments } from "@24vlh/jsy-angular/calendar";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "log-period",
  imports: [JsyPeriodField],
  host: { class: "jsy-stack" },
  template: `
    <jsy-period-field label="Period of the log" hint="The device keeps its time in Helsinki." [(value)]="period"/>
    <output><code>{{ request() }}</code></output>
  `,
})
export class LogPeriod {
  readonly period = signal<JsyPeriod | null>({ from: "2027-03-27", to: "2027-03-28" });
  /** The clocks change on 28 March, so these two days have 47 hours. */
  readonly request = computed(() => {
    const period = this.period();
    const moments = period && periodMoments(period, "Europe/Helsinki");
    if (!moments) return "Nothing to ask for yet.";
    const [from, until] = [moments.from.toISOString(), moments.until.toISOString()];
    return `from=${from}&until=${until}`;
  });
}
