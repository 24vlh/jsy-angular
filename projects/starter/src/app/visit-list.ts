import { JsyButton, JsyState, resourceState } from "@24vlh/jsy-angular";
import {
  JsyPanelLayout,
  JsyResultWindow,
  JsySidePanel,
  JsySidePanelActions,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { pageHead } from "@24vlh/jsy-angular/site";
import { DatePipe } from "@angular/common";
import { Component, computed, inject, input, resource } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { Visits } from "./visits";
import { words } from "./words";

const SIZE = 10;

/** Search, order, page and the open visit stand in the address. A link or a reload shows the same. */
@Component({
  selector: "app-visit-list",
  imports: [
    DatePipe,
    JsyButton,
    JsyField,
    JsyFieldControl,
    JsyPanelLayout,
    JsyResultWindow,
    JsySidePanel,
    JsySidePanelActions,
    JsySort,
    JsyState,
    RouterLink,
  ],
  host: { class: "jsy-stack" },
  template: `
    <div class="jsy-cluster jsy-cluster--between">
      <h1>{{ words.visits }}</h1>
      <a jsyButton variant="primary" routerLink="/visits/new">{{ words.newVisit }}</a>
    </div>
    <jsy-panel-layout [listLabel]="words.visits">
      <jsy-field label="Search" hint="By group or place">
        <input #text jsyFieldControl type="search" class="jsy-text-input" autocomplete="off"
          [value]="q()" (input)="show({ q: text.value || null, page: null })">
      </jsy-field>
      <jsy-state skeleton="table" [count]="size" [state]="list.state()" (actionRequested)="found.reload()">
        <ng-template>
          <jsy-result-window [label]="words.visits" [total]="list.value()?.total ?? 0" [pageSize]="size"
            [page]="page()" [href]="address" [sort]="order()" (sortChange)="sortBy($event)">
            <table class="jsy-table">
              <thead>
                <tr>
                  <th jsySort="group">{{ words.group }}</th>
                  <th jsySort="place">{{ words.place }}</th>
                  <th jsySort="start">{{ words.start }}</th>
                  <th jsySort="people" class="jsy-table__number">{{ words.people }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of list.value()?.rows; track row.id) {
                  <tr>
                    <th scope="row">
                      <a class="jsy-link" routerLink="." queryParamsHandling="merge"
                        [queryParams]="{ open: row.id }">{{ row.group }}</a>
                    </th>
                    <td>{{ row.place }}</td>
                    <td>{{ row.start | date: "EEE, MMM d, HH:mm" }}</td>
                    <td class="jsy-table__number">{{ row.people }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </jsy-result-window>
        </ng-template>
      </jsy-state>

      <section jsySidePanel [heading]="visit.value()?.group ?? 'Visit'" [headingLevel]="2" [subject]="open()"
        [opened]="open() !== null" (closeRequested)="show({ open: null })">
        <jsy-state skeleton="card" [headingLevel]="3" [state]="visit.state()" (actionRequested)="chosen.reload()">
          <ng-template>
            <dl class="jsy-facts">
              <div><dt>{{ words.place }}</dt><dd>{{ visit.value()?.place }}</dd></div>
              <div><dt>{{ words.start }}</dt><dd>{{ visit.value()?.start | date: "EEE, MMM d, HH:mm" }}</dd></div>
              <div><dt>{{ words.people }}</dt><dd>{{ visit.value()?.people }}</dd></div>
              @if (visit.value()?.note; as note) { <div><dt>{{ words.note }}</dt><dd>{{ note }}</dd></div> }
            </dl>
          </ng-template>
        </jsy-state>
        <div jsySidePanelActions>
          <a jsyButton [routerLink]="['/visits', open()]">Change the visit</a>
        </div>
      </section>
    </jsy-panel-layout>
  `,
})
export class VisitList {
  private readonly router = inject(Router);
  private readonly visits = inject(Visits);
  protected readonly words = words;
  protected readonly size = SIZE;

  // The router writes these from the address. An address can hold anything.
  readonly q = input("", { transform: (text?: string) => text ?? "" });
  readonly page = input(1, { transform: (page?: string) => Math.max(1, Number(page) || 1) });
  readonly sort = input("start", { transform: (sort?: string) => sort ?? "start" });
  readonly open = input<string | null, string | undefined>(null, { transform: (id) => id ?? null });

  /** "-people" is the order from the largest group to the smallest. */
  protected readonly order = computed<JsySortState>(() => {
    const sort = this.sort();
    const descending = sort.startsWith("-");
    return {
      field: descending ? sort.slice(1) : sort,
      direction: descending ? "descending" : "ascending",
    };
  });
  protected readonly found = resource({
    params: () => ({ search: this.q(), page: this.page(), size: SIZE, order: this.order() }),
    loader: ({ params: { order, ...query }, abortSignal }) =>
      this.visits.find(
        { ...query, field: order.field, descending: order.direction === "descending" },
        abortSignal,
      ),
  });
  protected readonly list = resourceState(this.found, {
    empty: (found) => !found.total,
    filtered: () => !!this.q(),
  });
  protected readonly chosen = resource({
    params: () => this.open() ?? undefined,
    loader: ({ params }) => this.visits.read(params),
  });
  protected readonly visit = resourceState(this.chosen);

  constructor() {
    pageHead(() => ({ title: words.visits, address: "/visits" }));
  }

  protected readonly address = (page: number) =>
    this.router.serializeUrl(
      this.router.createUrlTree(["/visits"], {
        queryParams: { page: page > 1 ? page : null },
        queryParamsHandling: "merge",
      }),
    );

  protected sortBy({ field, direction }: JsySortState) {
    this.show({ sort: direction === "descending" ? `-${field}` : field, page: null });
  }

  protected show(change: Readonly<Record<string, string | null>>) {
    void this.router.navigate(["/visits"], {
      queryParams: change,
      queryParamsHandling: "merge",
      // Letters in the search are not steps to go back through.
      replaceUrl: "q" in change,
    });
  }
}
