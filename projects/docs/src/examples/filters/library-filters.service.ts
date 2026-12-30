import { applyFilters, type JsyFilterGroup, type JsyFilters } from "@24vlh/jsy-angular/find";
import { Injectable } from "@angular/core";

export const GROUPS = [
  {
    id: "kind",
    label: "Kind",
    choices: [
      { value: "article", label: "Articles" },
      { value: "film", label: "Films" },
      { value: "report", label: "Reports" },
    ],
  },
  {
    id: "station",
    label: "Station",
    choices: [
      { value: "north-basin", label: "North basin" },
      { value: "south-quay", label: "South quay" },
      { value: "outer-pier", label: "Outer pier" },
    ],
  },
  {
    id: "year",
    label: "Year",
    single: true,
    any: "Any year",
    choices: [
      { value: "2026", label: "2026" },
      { value: "2025", label: "2025" },
    ],
  },
] satisfies readonly JsyFilterGroup[];

const ENTRIES = [
  { title: "Morning report, 16 May", kind: "report", station: "north-basin", year: "2026" },
  { title: "How to read a tide chart", kind: "article", station: "north-basin", year: "2026" },
  { title: "Spring tide at South quay", kind: "film", station: "south-quay", year: "2026" },
  { title: "Draw your own tide curve", kind: "article", station: "outer-pier", year: "2026" },
  { title: "Storm report, 20 November", kind: "report", station: "outer-pier", year: "2025" },
  { title: "One day on the steps", kind: "film", station: "south-quay", year: "2025" },
  { title: "How big is the bay?", kind: "article", station: "south-quay", year: "2025" },
];

const label = (group: number, value: string) =>
  GROUPS[group].choices.find((choice) => choice.value === value)?.label ?? value;

/** Stands in for your server, which answers with the entries and a number for every choice. */
@Injectable({ providedIn: "root" })
export class HarbourLibrary {
  private readonly entries = ENTRIES.map((entry) => ({
    ...entry,
    kindLabel: label(0, entry.kind),
    stationLabel: label(1, entry.station),
  }));

  find(filters: JsyFilters, order: string) {
    const { items, groups } = applyFilters(
      this.entries,
      GROUPS,
      filters,
      (entry, id) => entry[id as "kind" | "station" | "year"],
    );
    if (order !== "title") return { items, groups };
    return { items: [...items].sort((a, b) => a.title.localeCompare(b.title)), groups };
  }
}
