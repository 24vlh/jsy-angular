import type { JsySelection } from "@24vlh/jsy-angular";
import type { JsySortState } from "@24vlh/jsy-angular/data";
import { computed, Injectable, signal } from "@angular/core";

const PLACES = ["North basin", "South quay", "Outer pier", "Western inlet"];
const TIMES = ["morning", "noon", "night"];

const REPORTS = PLACES.flatMap((place, index) =>
  TIMES.map((time) => ({
    id: `${index}-${time}`,
    name: `${place}, ${time}`,
    checked: time === "morning",
  })),
);

/** Stands in for your server. It receives the choice, also for pages that nobody has opened. */
@Injectable()
export class Reports {
  readonly pageSize = 5;
  private readonly all = signal(REPORTS);
  readonly total = computed(() => this.all().length);

  page(page: number, sort: JsySortState | null) {
    const rows = [...this.all()];
    if (sort) rows.sort((a, b) => a.name.localeCompare(b.name));
    if (sort?.direction === "descending") rows.reverse();
    return rows.slice((page - 1) * this.pageSize, page * this.pageSize);
  }

  check(chosen: JsySelection) {
    this.all.update((reports) =>
      reports.map((report) => (chosen.has(report.id) ? { ...report, checked: true } : report)),
    );
    return chosen.count(this.total());
  }

  remove(chosen: JsySelection) {
    const before = this.all();
    this.all.set(before.filter(({ id }) => !chosen.has(id)));
    return { count: before.length - this.all().length, undo: () => this.all.set(before) };
  }
}
