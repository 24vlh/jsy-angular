import { JsyCalendar } from "@24vlh/jsy-angular/calendar";
import { Component, computed, inject, resource, signal } from "@angular/core";
import { TideMonthService } from "./tide-month.service";

@Component({
  selector: "tide-month",
  imports: [JsyCalendar],
  providers: [TideMonthService],
  templateUrl: "./tide-month.component.html",
})
export class TideMonth {
  private readonly tides = inject(TideMonthService);
  readonly day = signal("2027-03-16");
  /** The calendar says which month it shows, also the first one. */
  readonly month = signal<string | undefined>(undefined);
  readonly loaded = resource({
    params: () => this.month(),
    loader: ({ params, abortSignal }) => this.tides.month(params, abortSignal),
  });
  /** A new function for each answer, so the calendar writes its days again. */
  readonly mark = computed(() => {
    const tides = this.loaded.hasValue() ? this.loaded.value() : new Map<string, string>();
    return (day: string) => tides.get(day) ?? null;
  });
  readonly state = computed(() => {
    if (this.loaded.isLoading()) return "Loading the tides.";
    return this.loaded.error() ? "The tides did not load." : (this.mark()(this.day()) ?? "");
  });
}
