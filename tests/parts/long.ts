import { JsySelection } from "@24vlh/jsy-angular";
import {
  JsyLongTable,
  JsyRows,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";
import { JsyMarked } from "@24vlh/jsy-angular/find";
import { Component, computed, signal, viewChild } from "@angular/core";
import { read } from "./read";

interface Reading {
  readonly id: string;
  readonly station: string;
  readonly level: number;
  readonly note: string;
}

const NOTES = [
  "Calm.",
  "The wind turned before noon and the float hung on its chain, so two values are missing here.",
  "",
  "Checked by hand.",
];
const reading = (number: number): Reading => ({
  id: `r${number}`,
  station: `Station ${number}`,
  // Neighbours are far apart, so another order really moves every row.
  level: (number * 7919) % 50_021,
  note: NOTES[number % NOTES.length].repeat(1 + (number % 3)),
});
const ALL = Array.from({ length: 50_000 }, (_, index) => reading(index + 1));

/** Fifty thousand rows of different height in a table of the application. */
@Component({
  selector: "parts-long",
  imports: [
    JsyLongTable,
    JsyMarked,
    JsyRows,
    JsySelectionTable,
    JsySelectRow,
    JsySelectShown,
    JsySort,
  ],
  template: `
    <h1>Readings</h1>
    <p>
      <button type="button" id="new" (click)="add()">A new one on top</button>
      <button type="button" id="drop" (click)="drop()">Delete the first chosen one</button>
      <button type="button" id="turn" (click)="turn()">Turn the order</button>
      <button type="button" id="later" (click)="sort.set(next())">Ask for another order</button>
      <button type="button" id="arrive" (click)="order.set(sort())">Its rows arrive</button>
      <button type="button" id="change" (click)="change()">Change r2</button>
      <button type="button" id="none" (click)="rows.set([])">No rows</button>
      <button type="button" id="few" (click)="rows.set(all.slice(0, 1000))">A thousand</button>
      <button type="button" id="end" (click)="rows.set(all.slice(-2))">The last two</button>
      <button type="button" id="some" (click)="rows.set(two)">Two of them</button>
      <button type="button" id="every" (click)="rows.set(all)">All of them</button>
      <button type="button" id="return" (click)="table().show('r31000')">Return to 31,000</button>
      <button type="button" id="again" (click)="again()">Another table</button>
      <button type="button" id="slow" (click)="slow.set(true)">New rows with each choice</button>
    </p>
    <output id="chosen">{{ chosen().count(rows().length) }}</output>
    @if (here()) {
    <jsy-long-table label="Readings" [sort]="sort()" (sortChange)="turn($event)" [(query)]="query">
      <table class="jsy-table jsy-table--pinned" [(jsySelection)]="chosen">
        <thead><tr>
          <th jsySelectShown></th>
          <th jsySort="station">Station</th>
          <th jsySort="level">Level</th>
          <th scope="col">Note</th>
        </tr></thead>
        <tbody>
          <tr *jsyRows="let row of sorted(); id: idOf; text: textOf; closed: isClosed; let place = index">
            <td [jsySelectRow]="row.id" [label]="row.station" [disabled]="isClosed(row)"></td>
            <th scope="row" [jsyMarked]="row.station" [query]="query()"></th>
            <td class="jsy-table__number">{{ row.level }}</td>
            <td [jsyMarked]="row.note" [query]="query()"></td>
          </tr>
        </tbody>
      </table>
      @if (!rows().length) { <p jsyNoResults>Nothing was measured.</p> }
    </jsy-long-table>
    }
    <button type="button" id="after">After</button>
  `,
})
export class Long {
  protected readonly table = viewChild.required(JsyLongTable);
  readonly all: readonly Reading[] = ALL;
  readonly two = ALL.filter((_, index) => index % 25_000 === 4_999);
  readonly rows = signal(this.all);
  readonly here = signal(true);
  readonly sort = signal<JsySortState | null>(null);
  /** The order in which the rows are here. A server gives them later than the heading was pressed. */
  readonly order = signal<JsySortState | null>(null);
  readonly query = signal("");
  readonly chosen = signal(JsySelection.none);
  readonly idOf = ({ id }: Reading) => read(id);
  readonly textOf = ({ station, level, note }: Reading) => read(`${station} ${level} ${note}`);
  readonly isClosed = ({ id }: Reading) => read(id === "r3");
  readonly slow = signal(false);
  readonly sorted = computed(() => {
    if (this.slow() && this.chosen()) return [...this.rows()];
    const sort = this.order();
    if (!sort) return this.rows();
    const way = sort.direction === "ascending" ? 1 : -1;
    const by: (a: Reading, b: Reading) => number =
      sort.field === "level"
        ? (a, b) => a.level - b.level
        : (a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1));
    return [...this.rows()].sort((a, b) => way * by(a, b));
  });

  add() {
    this.rows.update((rows) => [reading(60_000 + rows.length), ...rows]);
  }

  drop() {
    const [first] = this.chosen().ids;
    this.rows.update((rows) => rows.filter(({ id }) => id !== first));
  }

  turn(sort = this.next()) {
    this.sort.set(sort);
    this.order.set(sort);
  }

  next(): JsySortState {
    const direction = this.sort()?.direction === "ascending" ? "descending" : "ascending";
    return { field: "station", direction };
  }

  again() {
    this.here.set(false);
    setTimeout(() => this.here.set(true), 50);
  }

  change() {
    this.rows.update((rows) => rows.map((row) => (row.id === "r2" ? { ...row, level: -1 } : row)));
  }
}
