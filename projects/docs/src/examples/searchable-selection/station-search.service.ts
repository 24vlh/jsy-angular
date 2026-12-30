import type { JsySearchOption } from "@24vlh/jsy-angular/forms";
import { Injectable } from "@angular/core";

const STATIONS: readonly JsySearchOption[] = [
  { id: "north", label: "North basin", detail: "1.2 km" },
  { id: "east", label: "East channel", detail: "Offline", disabled: true },
  { id: "inner", label: "Inner pier", detail: "2.8 km" },
  { id: "outer", label: "Outer pier", detail: "3.1 km" },
  { id: "south", label: "South quay", detail: "4.6 km" },
  { id: "harbour", label: "Harbour entrance", detail: "5.0 km" },
];

@Injectable()
export class StationSearchService {
  readonly nearest = STATIONS[0];

  /** Replace the wait with a request, such as fetch(`/api/stations?name=${query}`, { signal }). */
  readonly find = async (query: string, signal: AbortSignal) => {
    const term = query.trim().toLowerCase();
    // A slow answer for "pier" shows that a newer search wins.
    await new Promise((done) => setTimeout(done, term === "pier" ? 1800 : 300));
    signal.throwIfAborted();
    return STATIONS.filter((station) => station.label.toLowerCase().includes(term));
  };
}
