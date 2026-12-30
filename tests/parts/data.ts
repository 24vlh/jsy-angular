import {
  JsyAvatars,
  JsyButton,
  type JsyDataState,
  JsyPerson,
  JsySelection,
  JsyState,
} from "@24vlh/jsy-angular";
import {
  JsyPagination,
  JsyPanelLayout,
  JsyReorder,
  JsyReorderItem,
  JsyResultWindow,
  JsyScopedSelection,
  JsySidePanel,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";
import { JsyPicture } from "@24vlh/jsy-angular/media";
import { JsySparkline } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='6'%3E%3Crect width='8' height='6' fill='teal'/%3E%3C/svg%3E";

@Component({
  selector: "parts-data",
  imports: [
    JsyAvatars,
    JsyButton,
    JsyPagination,
    JsyPanelLayout,
    JsyPerson,
    JsyPicture,
    JsyReorder,
    JsyReorderItem,
    JsyResultWindow,
    JsyScopedSelection,
    JsySidePanel,
    JsySort,
    JsySparkline,
    JsyState,
  ],
  template: `
    <h1>Data</h1>
    <select id="state" #choice (change)="show(choice.value)" aria-label="State">
      @for (name of states; track name) { <option>{{ name }}</option> }
    </select>
    <jsy-state skeleton="rows" [state]="state()" (actionRequested)="asked.set($event)">
      <ng-template><p id="content">Content with a <a href="#x" id="inside">link</a></p></ng-template>
    </jsy-state>
    <span id="asked">{{ asked() }}</span>
    <jsy-result-window label="Stations" [total]="312" [(page)]="page" [(pageSize)]="size"
      [pageSizes]="[25, 50]" [(sort)]="sort">
      <table class="jsy-table"><thead><tr><th jsySort="name">Name</th><th jsySort="depth">Depth</th></tr></thead>
        <tbody>@for (row of rows(); track row) { <tr><td>Station {{ row }}</td><td>{{ row }}</td></tr> }</tbody>
      </table>
    </jsy-result-window>
    <span id="sort">{{ sort()?.field }} {{ sort()?.direction }}</span>
    <div id="links"><jsy-pagination [total]="90" [(page)]="linked" [href]="address"/></div>
    <span id="linked">{{ linked() }}</span>
    <button type="button" id="shorter" (click)="shorter.set(!shorter())">Another filter</button>
    <jsy-scoped-selection label="Files" [items]="files()" [(selection)]="chosen" [(activeId)]="active"/>
    <span id="active">{{ active() }}</span>
    <jsy-panel-layout listLabel="Basins">
      @for (basin of ['North', 'South']; track basin) {
        <button jsyButton type="button" [id]="'basin-' + basin" (click)="basin$.set(basin); open.set(true)">{{ basin }}</button>
      }
      <section jsySidePanel [heading]="basin$()" [subject]="basin$()" [(opened)]="open"><p>Depth</p></section>
    </jsy-panel-layout>
    <jsy-reorder label="Stops" [fixed]="['stop-3']" [(order)]="stops">
      <ng-template jsyReorderItem let-id let-index="index"><em>{{ id }}</em> at {{ index }}</ng-template>
    </jsy-reorder>
    <button type="button" id="turn" (click)="turn()">Turn the stops round</button>
    <span id="stops">{{ stops().slice(0, 4).join(" ") }}</span>
    <div id="review">
      <jsy-reorder label="Watches" review [order]="watches()" (orderChange)="keep($event)"
        (cancelRequested)="dropped.set(true)"/>
    </div>
    <span id="watches">{{ watches().join(" ") }} {{ dropped() }}</span>
    <div class="jsy-cluster">
      <jsy-sparkline label="Load in the last hour" [values]="[2, 5, 3, null, 8, 6]"/>
      <jsy-sparkline [values]="[4]"/>
      <jsy-sparkline [values]="[]"/>
    </div>
    <jsy-person detail="Harbour lead" [person]="{ name: 'Nadia Berg', picture: '/missing.png' }"/>
    <ul label="On this round" max="2" [jsyAvatars]="people"></ul>
    <div id="good"><jsy-picture [src]="picture" alt="A teal field" ratio="4/3"/></div>
    <div id="bad"><jsy-picture src="/missing.jpg" alt="The old pier" ratio="4/3"/></div>
  `,
})
export class Data {
  readonly picture = PICTURE;
  readonly people = ["Ana", "Bo", "Cy", "Di"].map((name) => ({ name }));
  readonly states: readonly JsyDataState[] = [
    "ready",
    "loading",
    "refreshing",
    "stale",
    "empty",
    "no-match",
    "failed",
    "offline",
    "no-access",
  ];
  readonly state = signal<JsyDataState>("ready");
  readonly asked = signal("");
  readonly page = signal(1);
  readonly size = signal(25);
  readonly sort = signal<JsySortState | null>(null);
  readonly rows = computed(() =>
    Array.from({ length: 5 }, (_, index) => (this.page() - 1) * this.size() + index + 1),
  );
  readonly linked = signal(2);
  readonly address = (page: number) => `/data?page=${page}`;
  readonly shorter = signal(false);
  readonly files = computed(() =>
    ["a", "b", "c", "d", "e"]
      .filter((id) => !this.shorter() || id < "c")
      .map((id) => ({
        id,
        label: `File ${id}`,
        disabledReason: id === "c" ? "In use" : undefined,
      })),
  );
  readonly chosen = signal(JsySelection.none);
  readonly active = signal<string | null>(null);
  readonly basin$ = signal("North");
  readonly open = signal(false);
  readonly stops = signal<readonly string[]>(
    Array.from({ length: 40 }, (_, index) => `stop-${index + 1}`),
  );
  readonly watches = signal<readonly string[]>(["dawn", "noon", "dusk"]);
  readonly dropped = signal(false);
  private refused = false;

  turn() {
    this.stops.update((stops) => [...stops].reverse());
  }

  /** Declines the first order, as a server may do. */
  keep(order: readonly string[]) {
    if (this.refused) this.watches.set(order);
    this.refused = true;
  }

  show(name: string) {
    this.state.set(name as JsyDataState);
  }
}
