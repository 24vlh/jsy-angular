import { JsyButton, JsyNotify, JsySelection } from "@24vlh/jsy-angular";
import {
  JsySelectionBar,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
} from "@24vlh/jsy-angular/data";
import {
  applyFilters,
  JsyCommandDialog,
  JsyFilterBar,
  type JsyFilterGroup,
  type JsyFilters,
  JsyLoadMore,
  type JsyLoadMoreState,
  JsyOpenCommands,
  JsySearch,
  type JsySuggestion,
  pageCommands,
  readFilters,
  writeFilters,
} from "@24vlh/jsy-angular/find";
import { JsySiteHeader, type JsySiteSection, JsySiteSlot } from "@24vlh/jsy-angular/site";
import { Component, computed, effect, inject, signal } from "@angular/core";
import { Router } from "@angular/router";

const STATIONS = ["North basin", "Harbour entrance", "South quay", "Outer pier", "Île d'Or"];
const wait = (time: number) => new Promise((done) => setTimeout(done, time));

@Component({
  selector: "parts-find",
  imports: [JsyButton, JsyCommandDialog, JsyFilterBar, JsyOpenCommands, JsySearch],
  template: `
    <h1>Find</h1>
    <div id="field">
      <jsy-search label="Search the harbour" action="/find" recent="parts-find" [options]="pages" [source]="find"
        (searched)="said.set('searched ' + $event)" (chosen)="said.set('chosen ' + $event.id)"/>
    </div>
    <div id="inline">
      <jsy-search inline label="Search here" limit="2" [options]="stations" (chosen)="said.set('chosen ' + $event.id)"/>
    </div>
    <span id="said">{{ said() }}</span>
    <span id="asked">{{ asked() }}</span>
    <span id="stopped">{{ stopped() }}</span>
    <button type="button" id="open" jsyOpenCommands>Go to a page or do something</button>
    <jsy-command-dialog action="/find" [options]="pages"/>
    <input id="plain" aria-label="Plain">
    <textarea id="editor" aria-label="Editor" (keydown)="link($event)"></textarea>
    <jsy-filter-bar label="Filter the entries" [groups]="shown().groups" [total]="shown().items.length"
      [(value)]="filters"><button jsyButton type="button" id="beside">Beside</button></jsy-filter-bar>
    <ul id="entries">@for (item of shown().items; track item.name) { <li>{{ item.name }}</li> }</ul>
  `,
})
export class Find {
  private readonly router = inject(Router);
  readonly said = signal("");
  readonly asked = signal(0);
  readonly stopped = signal(0);
  readonly pages: readonly JsySuggestion[] = [
    { id: "far", label: "Far page", href: "/far", detail: "Nothing else", group: "Pages" },
    { id: "data", label: "Data", href: "/data", words: "table rows", group: "Pages" },
  ];
  readonly stations: readonly JsySuggestion[] = STATIONS.map((label, index) => ({
    id: String(index),
    label,
    group: "Stations",
    disabled: index === 1,
  }));
  /** "slow" comes late, "fail" never. */
  readonly find = async (query: string, stop: AbortSignal) => {
    this.asked.update((count) => count + 1);
    stop.addEventListener("abort", () => this.stopped.update((count) => count + 1));
    await wait(query.startsWith("slow") ? 700 : 50);
    if (query === "fail") throw new Error("No answer");
    return STATIONS.map((label) => ({ id: label, label, group: "Stations" })).filter(({ label }) =>
      query.startsWith("slow") ? label === "South quay" : label.toLowerCase().includes(query),
    );
  };

  private readonly items = [
    { name: "Storm", kind: "film", year: "2026" },
    { name: "Curve", kind: "article", year: "2026" },
    { name: "Gauge", kind: "article", year: "2025" },
  ];
  private readonly groups: readonly JsyFilterGroup[] = [
    {
      id: "kind",
      label: "Kind",
      choices: [
        { value: "article", label: "Articles" },
        { value: "film", label: "Films" },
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
  readonly filters = signal<JsyFilters>(
    readFilters(this.router.url.split("?")[1] ?? "", this.groups),
  );
  readonly shown = computed(() =>
    applyFilters(
      this.items,
      this.groups,
      this.filters(),
      (item, id) => item[id as "kind" | "year"],
    ),
  );

  constructor() {
    pageCommands(() => [
      {
        id: "report",
        label: "Start a report",
        shortcut: "Alt+N",
        run: () => this.said.set("report"),
      },
      { id: "ask", label: "Ask in a dialog", words: "question", run: () => this.said.set("ask") },
    ]);
    let first = true;
    effect(() => {
      const [path, search] = this.router.url.split("?");
      const params = writeFilters(search ?? "", this.groups, this.filters());
      if (!first) void this.router.navigateByUrl(`${path}?${params}`, { replaceUrl: true });
      first = false;
    });
  }

  link(event: KeyboardEvent) {
    if (!event.ctrlKey || event.key !== "k") return;
    event.preventDefault();
    this.said.set("link");
  }
}

@Component({
  selector: "parts-rows",
  imports: [
    JsyButton,
    JsyLoadMore,
    JsySelectionBar,
    JsySelectionTable,
    JsySelectRow,
    JsySelectShown,
  ],
  template: `
    <h1>Rows</h1>
    <button type="button" id="turn" (click)="turned.set(!turned())">Turn the order</button>
    <button type="button" id="page" (click)="page.set(3 - page())">Other page</button>
    <div class="jsy-selection" id="reports">
      <table class="jsy-table" #table="jsySelection" [(jsySelection)]="chosen">
        <thead><tr><th jsySelectShown></th><th>Report</th></tr></thead>
        <tbody>
          @for (id of rows(); track id) {
            <tr><td [jsySelectRow]="id" [label]="'Report ' + id" [disabled]="id === '3'"></td>
              <th scope="row"><a href="#{{ id }}">Report {{ id }}</a></th></tr>
          }
        </tbody>
      </table>
      <section jsySelectionBar label="Selected reports" [(selection)]="chosen" [shown]="table.ids()" [matches]="matches()">
        <button jsyButton type="button" id="delete" (click)="remove()">Delete</button>
      </section>
    </div>
    <span id="chosen">{{ chosen().count(matches()) }}</span>
    <div class="jsy-selection">
      @for (item of stations; track item.id) {
        <button jsyButton type="button" [id]="'compare-' + item.id" [attr.aria-pressed]="tray().has(item.id)"
          (click)="tray.set(tray().toggle(item.id))">{{ item.label }}</button>
      }
      <section jsySelectionBar label="Stations to compare" limit="3" [items]="stations" [(selection)]="tray"></section>
    </div>
    <label>Answer <select id="answer" #answer (change)="mode.set(answer.value)">
      <option>quick</option><option>fail</option></select></label>
    <ol #list id="log">
      @for (entry of entries(); track entry) { <li><h2>Entry {{ entry }}</h2>{{ entry }}</li> }
    </ol>
    <jsy-load-more [list]="list" [shown]="entries().length" [total]="12" [state]="state()" [automatic]="automatic()"
      (requested)="more()"/>
    <button type="button" id="automatic" (click)="automatic.set(true)">Load near the end</button>
    <button type="button" id="unfilter" (click)="entries.set([1, 2, 3, 4, 5, 6])">Clear the filter</button>
    <button type="button" id="tell" (click)="notify.show({ id: 'late', title: 'A station is late', duration: 'none' })">Tell</button>
    <button type="button" id="quiet" (click)="notify.remove('late')">Take it back</button>
    <footer><a href="/far" id="footer">Footer</a></footer>
  `,
})
export class Rows {
  readonly notify = inject(JsyNotify);
  readonly chosen = signal(JsySelection.none);
  readonly gone = signal<readonly string[]>([]);
  readonly page = signal(1);
  readonly turned = signal(false);
  readonly matches = computed(() => 40 - this.gone().length);
  readonly rows = computed(() => {
    const start = (this.page() - 1) * 20;
    const ids = Array.from({ length: 20 }, (_, index) => String(start + index + 1)).filter(
      (id) => !this.gone().includes(id),
    );
    return this.turned() ? ids.reverse() : ids;
  });
  readonly stations = STATIONS.map((label, index) => ({ id: String(index), label }));
  readonly tray = signal(JsySelection.none);
  readonly mode = signal("quick");
  readonly state = signal<JsyLoadMoreState>("ready");
  readonly automatic = signal(false);
  readonly entries = signal([1, 2, 3]);

  remove() {
    this.gone.update((gone) => [...gone, ...this.chosen().ids]);
    this.chosen.set(JsySelection.none);
  }

  async more() {
    this.state.set("loading");
    await wait(80);
    if (this.mode() === "fail") return this.state.set("failed");
    this.entries.update((entries) => [
      ...entries,
      ...[1, 2, 3].map((step) => entries.length + step),
    ]);
    this.state.set("ready");
  }
}

@Component({
  selector: "parts-header",
  imports: [JsySiteHeader, JsySiteSlot],
  host: { class: "jsy" },
  template: `
    <header jsySiteHeader hideOnScroll searchAction="/header" [sections]="sections">
      <a class="jsy-identity" href="/">Harbour notes</a>
      <button type="button" id="account" jsySiteSlot="account">Nadia Berg</button>
      <a jsySiteSlot="foot" id="foot" href="/far">Your account</a>
    </header>
    <h1>Header</h1>
    @for (row of lines; track row) { <p>Line {{ row }}</p> }
    <button type="button" id="last">Last</button>
  `,
})
export class Header {
  readonly lines = Array.from({ length: 60 }, (_, index) => index);
  readonly sections: readonly JsySiteSection[] = [
    {
      label: "Stations",
      groups: [
        {
          label: "Near",
          links: [
            { label: "This page", href: "/header", detail: "Where you are" },
            { label: "Data", href: "/data" },
          ],
        },
      ],
    },
    { label: "Guides", groups: [{ links: [{ label: "Forms", href: "/forms" }] }] },
    { label: "Far page", href: "/far" },
  ];
}
