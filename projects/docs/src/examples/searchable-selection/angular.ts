import { JsyButton } from "@24vlh/jsy-angular";
import {
  type JsySearchChoice,
  type JsySearchOption,
  type JsySearchQuery,
  type JsySearchResults,
  JsySearchSelect,
} from "@24vlh/jsy-angular/forms";
import { Component, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "station-search",
  imports: [JsyButton, JsySearchSelect],
  templateUrl: "./angular.html",
})
export class StationSearch {
  readonly stations: readonly JsySearchOption[] = [
    { id: "north", label: "North basin" },
    { id: "east", label: "East channel (offline)", disabled: true },
    { id: "inner", label: "Inner pier" },
    { id: "outer", label: "Outer pier" },
    { id: "south", label: "South quay" },
    { id: "harbour", label: "Harbour entrance" },
  ];
  readonly selected = signal<JsySearchOption | null>(this.stations[0]);
  readonly results = signal<JsySearchResults | null>(null);
  private latest = 0;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.timers) clearTimeout(timer);
    });
  }

  find({ query, resultId }: JsySearchQuery) {
    this.latest = resultId;
    const term = query.trim().toLowerCase();
    const options = this.stations.filter((station) => station.label.toLowerCase().includes(term));
    const status = options.some((item) => !item.disabled)
      ? `${options.length} found`
      : options.length
        ? "No available stations."
        : "No stations found.";
    if (!term) {
      this.results.set({ resultId, options, status });
      return;
    }
    // A slow search for "pier" lets a newer response arrive first.
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        if (resultId === this.latest) this.results.set({ resultId, options, status });
      },
      term === "pier" ? 1800 : 300,
    );
    this.timers.add(timer);
  }

  accept({ id, resultId }: JsySearchChoice) {
    const results = this.results();
    if (results?.resultId !== resultId || resultId !== this.latest) return;
    const station = results.options.find((item) => item.id === id && !item.disabled);
    if (station) this.selected.set(station);
  }
}
