import { JsyButton } from "@24vlh/jsy-angular";
import { JsyResultWindow, JsySort, type JsySortState } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, computed, linkedSignal, resource, signal } from "@angular/core";
import {
  loadStations,
  PAGE_SIZE,
  type StationPage,
  type StationQuery,
  search,
} from "./station-table.service";

const START: StationQuery = {
  term: "",
  sort: { field: "station", direction: "ascending" },
  page: 1,
};

@Component({
  selector: "station-table",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyResultWindow, JsySort],
  templateUrl: "./station-table.component.html",
})
export class StationTable {
  readonly pageSize = PAGE_SIZE;
  readonly query = signal(START);
  /** The example lets you choose how the next request ends. */
  readonly reply = signal("normal");
  private readonly answer = resource({
    params: () => this.query(),
    loader: ({ params, abortSignal }) => {
      const reply = this.reply();
      this.reply.set("normal");
      return loadStations(params, reply, abortSignal);
    },
  });
  readonly state = computed(() => {
    if (this.answer.isLoading()) return "loading";
    return this.answer.error() ? "failed" : "ready";
  });
  /** The earlier rows stay until the next ones are here. */
  readonly shown = linkedSignal<StationPage | null, StationPage>({
    source: () => (this.answer.hasValue() ? this.answer.value() : null),
    computation: (page, previous) => page ?? previous?.value ?? search(START),
  });

  find(term: string) {
    this.query.update((query) => ({ ...query, term: term.trim(), page: 1 }));
  }

  sort(sort: JsySortState) {
    this.query.update((query) => ({ ...query, sort, page: 1 }));
  }

  go(page: number) {
    this.query.update((query) => ({ ...query, page }));
  }

  retry() {
    this.answer.reload();
  }

  /** Go back to the query of the rows that are still here. */
  stop() {
    const { term, sort, page } = this.shown();
    this.query.set({ term, sort, page });
  }
}
