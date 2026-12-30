import type { JsySelection } from "@24vlh/jsy-angular";
import type { JsySortState } from "@24vlh/jsy-angular/data";
import { computed, Injectable, signal } from "@angular/core";

export interface Crossing {
  readonly id: string;
  readonly number: number;
  readonly boat: string;
  readonly route: string;
  readonly minutes: number;
  readonly note: string;
}

const BOATS = ["Kittiwake", "Fulmar", "Razorbill", "Guillemot"];
const ROUTES = ["Harbour to North Island", "North Island to harbour", "Round the lighthouse"];
const NOTES = [
  "",
  "",
  "Fog, so the horn sounded every two minutes.",
  "",
  "A bicycle was left on board. It waits in the office at the quay until its owner comes.",
];

/** Stands in for your server. It has sent every crossing of the last years at once. */
@Injectable()
export class Crossings {
  private readonly all = signal<readonly Crossing[]>(
    Array.from({ length: 20_000 }, (_, index) => ({
      id: `c${index + 1}`,
      number: index + 1,
      boat: BOATS[index % BOATS.length],
      route: ROUTES[(index * 5) % ROUTES.length],
      minutes: 24 + ((index * 7) % 31),
      note: NOTES[(index * 3) % NOTES.length],
    })),
  );
  readonly sort = signal<JsySortState | null>(null);
  readonly rows = computed(() => {
    const sort = this.sort();
    if (!sort) return this.all();
    const way = sort.direction === "ascending" ? 1 : -1;
    const by = (a: Crossing, b: Crossing) =>
      sort.field === "minutes" ? a.minutes - b.minutes : a.boat.localeCompare(b.boat);
    return [...this.all()].sort((a, b) => way * by(a, b) || a.number - b.number);
  });

  remove(chosen: JsySelection) {
    const before = this.all();
    this.all.set(before.filter(({ id }) => !chosen.has(id)));
    return { count: before.length - this.all().length, undo: () => this.all.set(before) };
  }
}
