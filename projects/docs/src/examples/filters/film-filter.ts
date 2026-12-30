import {
  applyFilters,
  JsyFilterBar,
  type JsyFilterGroup,
  type JsyFilters,
} from "@24vlh/jsy-angular/find";
import { Component, computed, signal } from "@angular/core";

const FILMS = [
  { title: "Spring tide", place: "quay", year: "2026" },
  { title: "Night at the lock", place: "basin", year: "2026" },
  { title: "First frost", place: "quay", year: "2025" },
];

const GROUPS: readonly JsyFilterGroup[] = [
  {
    id: "place",
    label: "Place",
    choices: [
      { value: "quay", label: "South quay" },
      { value: "basin", label: "North basin" },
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
];

@Component({
  selector: "film-filter",
  imports: [JsyFilterBar],
  template: `
    <div class="jsy-stack">
      <jsy-filter-bar label="Filter the films" [groups]="shown().groups" [total]="shown().items.length"
        [(value)]="filters"/>
      <ul>
        @for (film of shown().items; track film.title) { <li>{{ film.title }}</li> }
      </ul>
    </div>
  `,
})
export class FilmFilter {
  readonly filters = signal<JsyFilters>({});
  readonly shown = computed(() =>
    applyFilters(FILMS, GROUPS, this.filters(), (film, id) => film[id as "place" | "year"]),
  );
}
