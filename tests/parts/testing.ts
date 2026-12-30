import {
  JSY_FOLLOW_LINK,
  JsyButton,
  JsyConfirm,
  JsyConnection,
  JsyConnectionStatus,
  type JsyDataState,
  JsyDialog,
  JsyDialogTitle,
  JsyMenuButton,
  JsyNotify,
  type JsyRetry,
  JsySelection,
  JsyState,
  JsyTabs,
} from "@24vlh/jsy-angular";
import {
  JsyCalendar,
  JsyDateField,
  type JsyPeriod,
  JsyPeriodField,
} from "@24vlh/jsy-angular/calendar";
import { JsyBars, JsyChart, JsyShares } from "@24vlh/jsy-angular/charts";
import {
  JsyListDetails,
  JsyLongTable,
  JsyPanelLayout,
  JsyResultWindow,
  JsyRows,
  JsyScopedSelection,
  JsySidePanel,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";
import { describedForm, JsyDescribedFields } from "@24vlh/jsy-angular/described";
import { JsyEditor } from "@24vlh/jsy-angular/editor";
import {
  formSession,
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  JsyFieldGroup,
  JsyFileChooser,
  JsyQuantity,
  JsySearchSelect,
  JsySetting,
  JsySettingControl,
  type JsyStoredFile,
  JsyTagField,
  setting,
} from "@24vlh/jsy-angular/forms";
import {
  type JsyAppEntry,
  JsyAppearanceButton,
  JsyAppMenu,
  JsyBreadcrumbs,
  JsySegmented,
} from "@24vlh/jsy-angular/frame";
import { JsyComparedPictures, JsyPictureGrid } from "@24vlh/jsy-angular/media";
import {
  JsyActivity,
  type JsyActivityEntry,
  JsyLiveLog,
  JsyLogBuffer,
} from "@24vlh/jsy-angular/operations";
import {
  JsyCodeApp,
  JsyNewPassword,
  JsyPassword,
  JsyProof,
  JsyRecoveryCodes,
  provideJsyProof,
} from "@24vlh/jsy-angular/sign-in";
import { Component, computed, inject, signal } from "@angular/core";
import { FormField, form, max, required } from "@angular/forms/signals";

const PLACES = ["Bergen", "Brest", "Bristol"].map((label) => ({
  id: label.toLowerCase(),
  label,
  detail: "Harbour",
}));
const STATIONS = ["Kittiwake", "Fulmar", "Gannet", "Puffin", "Razorbill"].map((name, index) => ({
  name,
  depth: 10 * (index + 1),
}));

/** One of each control that has a harness. trials.ts uses it as a person would. */
@Component({
  selector: "parts-testing",
  providers: [
    // The links of this page only say where they lead.
    { provide: JSY_FOLLOW_LINK, useValue: () => true },
    provideJsyProof(() => ({
      wanted: () => null,
      check: async ({ password, code }) => {
        if (password !== "anchor" || code !== "2468") throw new Error("That is not right.");
      },
      passkey: async () => "done",
    })),
  ],
  imports: [
    FormField,
    JsyButton,
    JsyConnectionStatus,
    JsyCalendar,
    JsyDateField,
    JsyDateTime,
    JsyPeriodField,
    JsyDialog,
    JsyDescribedFields,
    JsyNewPassword,
    JsyPassword,
    JsyRecoveryCodes,
    JsyAppMenu,
    JsyComparedPictures,
    JsyPictureGrid,
    JsyAppearanceButton,
    JsyBreadcrumbs,
    JsySegmented,
    JsyCodeApp,
    JsyDialogTitle,
    JsyField,
    JsyFieldControl,
    JsyFieldGroup,
    JsyFileChooser,
    JsyListDetails,
    JsyActivity,
    JsyBars,
    JsyChart,
    JsyEditor,
    JsyShares,
    JsyLiveLog,
    JsyLongTable,
    JsyMenuButton,
    JsyPanelLayout,
    JsyQuantity,
    JsyResultWindow,
    JsyRows,
    JsyScopedSelection,
    JsySearchSelect,
    JsySetting,
    JsySettingControl,
    JsySidePanel,
    JsySort,
    JsyState,
    JsyTabs,
    JsyTagField,
  ],
  template: `
    <div class="jsy-shell jsy-shell--framed" id="link">
      <jsy-connection class="jsy-shell__banner" [retry]="retry"/>
      <div class="jsy-shell__content">
        <button jsyButton type="button" (click)="connection.report(false)">Lose the server</button>
        <button jsyButton type="button" (click)="connection.report(true)">Find the server</button>
      </div>
    </div>
    <button jsyButton type="button" [busy]="busy()" (click)="busy.set(true)">Send</button>
    <button jsyButton type="button" aria-label="Rename the station" (click)="renaming.set(true)">Rename</button>
    <button jsyButton type="button" (click)="ask()">Delete</button>
    <button jsyButton type="button" (click)="tell()">Tell</button>
    @if (proving()) {
      <dialog jsyDialog [opened]="true" (closeRequested)="proving.set(false)">
        <header class="jsy-dialog__header"><h2 jsyDialogTitle>It is you</h2></header>
        <div class="jsy-dialog__body"><button jsyButton type="button">Prove it</button></div>
      </dialog>
    }
    <dialog jsyDialog [(opened)]="renaming">
      <header class="jsy-dialog__header"><h2 jsyDialogTitle>Rename the station</h2></header>
      <div class="jsy-dialog__body"><p>Everyone sees the new name.</p>
        <jsy-field label="New name"><input jsyFieldControl></jsy-field>
        <button jsyButton type="button" (click)="proving.set(true)">Who are you?</button>
      </div>
    </dialog>
    <jsy-menu-button label="Actions" [commands]="commands()" (commandRequested)="command($event)"/>
    <jsy-tabs label="Ticket" [items]="tabs">
      <ng-template let-tab><p>Panel {{ tab.id }}</p><button jsyButton type="button">Add</button></ng-template>
    </jsy-tabs>

    <form>
      <jsy-field label="Name" hint="As on the door" optional [limit]="12">
        <input jsyFieldControl [formField]="visit.name">
      </jsy-field>
      <jsy-field label="Season" warning="Winter visits are short">
        <select jsyFieldControl [formField]="visit.season">
          <option value="summer">In summer</option><option value="winter">In winter</option>
        </select>
      </jsy-field>
      <fieldset jsyFieldGroup label="Kind" [field]="visit.kind">
        <label class="jsy-choice"><input type="radio" value="tour" [formField]="visit.kind"> Tour</label>
        <label class="jsy-choice"><input type="radio" value="talk" [formField]="visit.kind"> Talk</label>
      </fieldset>
      <jsy-quantity label="Seats" [formField]="visit.seats"/>
      <jsy-date-time label="Start" timeZone="UTC" [formField]="visit.start"/>
      <jsy-date-time label="End" timeOptional minTime="09:00"/>
      <jsy-search-select label="Place" [options]="places" [(value)]="place"/>
      <jsy-search-select label="Harbour" required [source]="find" [(value)]="harbour"/>
      <jsy-date-field label="Appears on" required earliest="2027-03-02" [(value)]="day"/>
      <jsy-period-field label="Report period" latest="2027-04-30" [(value)]="period"/>
      <jsy-calendar label="Closed days" [chosen]="day()" [mark]="storm"/>
      <jsy-editor label="Report" maxLength="40" [session]="report" [value]="words().text" (valueChange)="words.set({ text: $event })"/>
      <jsy-tag-field label="Tags" maxLength="3" [source]="known" [(value)]="tags"/>
      <jsy-file-chooser label="Papers" multiple accept=".txt" [(value)]="papers"/>
      <jsy-file-chooser label="Cover" accept=".png" [stored]="covers()" (removeRequested)="covers.set([])"
        [(value)]="cover"/>
    </form>

    <div class="jsy-settings">
      <label jsySetting="Night light" hint="Until sunrise">
        <span class="jsy-switch"><input type="checkbox" role="switch" [jsySettingControl]="light"></span>
      </label>
      <div jsySetting="Boats"><input type="number" max="8" [jsySettingControl]="boats"></div>
      <div jsySetting="Pause">
        <select [jsySettingControl]="pause">
          <option value="5">5 minutes</option><option value="15">15 minutes</option>
        </select>
      </div>
    </div>

    <jsy-described-fields [form]="plan"/>
    <jsy-new-password label="Gate password" suggest [(value)]="gate"/>
    <jsy-password label="Your password"/>
    <jsy-recovery-codes application="Harbour desk" [codes]="['first-anchor', 'second-anchor']" [(kept)]="kept"/>
    <jsy-code-app key="ANCHORABCDEFGH" [labels]="{ code: 'Code of the app' }" [problem]="codeProblem()" [(code)]="appCode"
      (completed)="codeProblem.set('expired')" (newKeyRequested)="codeProblem.set(null)"/>

    <div (click)="go($event)">
      <jsy-app-menu [entries]="pages" [address]="at()" [labels]="{ name: 'Harbour desk' }"/>
      <nav jsyBreadcrumbs [steps]="[{ href: '/desk', label: 'Desk' }]" here="Papers" [labels]="{ name: 'The way back' }"></nav>
    </div>
    <jsy-appearance-button/>
    <jsy-compared-pictures label="The quay" [first]="{ src: picture, label: 'Before', alt: 'Empty' }"
      [second]="{ src: picture, label: 'After', alt: 'Full' }" [width]="8" [height]="6" [(place)]="quay"/>
    <jsy-picture-grid label="The boats" [pictures]="fleet" [(selection)]="caught" (openRequested)="$event.event.preventDefault(); boat.set($event.picture.title)"/>
    <jsy-segmented label="Side" besideFrom="1" [options]="sides" [(value)]="side"/>
    <jsy-segmented label="Side of the pier" besideFrom="999" [options]="sides" [(value)]="side"/>
    <jsy-segmented label="Season" [options]="[{ value: 'winter', label: 'Winter' }]" value="winter"/>

    <jsy-panel-layout listLabel="Stations">
      <jsy-state [state]="state()" [messages]="{ failed: { title: 'The stations did not load' } }"
        (actionRequested)="state.set('ready')">
        <ng-template>
          <jsy-result-window label="Stations" [total]="stations.length" [(page)]="page" [(pageSize)]="size"
            [pageSizes]="[2, 5]" [(sort)]="sort" [state]="failed() ? 'failed' : 'ready'"
            (retryRequested)="failed.set(false)">
            <table class="jsy-table">
              <thead><tr><th jsySort="name">Station</th><th jsySort="depth">Depth</th></tr></thead>
              <tbody>
                @for (row of rows(); track row.name) {
                  <tr><td><button type="button" class="jsy-link" (click)="open.set(row.name)">{{ row.name }}</button></td><td>{{ row.depth }} m</td></tr>
                }
              </tbody>
            </table>
          </jsy-result-window>
        </ng-template>
      </jsy-state>
      <section jsySidePanel [heading]="open() ?? ''" [opened]="open() !== null" (closeRequested)="open.set(null)">
        <p>Checked today</p>
      </section>
    </jsy-panel-layout>
    <jsy-scoped-selection label="Files" [items]="files" [(selection)]="chosen" [(activeId)]="active"/>
    <jsy-list-details listLabel="Boats" detailLabel="Chosen boat" hideable>
      <button type="button">Skua</button>
      <p jsyDetail>In the harbour</p>
    </jsy-list-details>
    <jsy-long-table label="Readings" [(sort)]="order" [(query)]="sought">
      <table class="jsy-table">
        <thead><tr><th jsySort="name">Station</th><th jsySort="depth">Depth</th></tr></thead>
        <tbody>
          <tr *jsyRows="let row of readings(); id: nameOfReading; text: nameOfReading">
            <th scope="row">{{ row.name }}</th><td>{{ row.depth }} m</td>
          </tr>
        </tbody>
      </table>
    </jsy-long-table>
    <jsy-live-log label="Transfer" searchable [snapshot]="transfer.snapshot()"/>
    <jsy-activity [entries]="history()" timeZone="UTC" [more]="history().length < 5" [state]="arriving()"
      (earlierRequested)="arriving.set('loading')"/>
    <jsy-chart heading="Level of the rivers" unit="m" [periods]="['May', 'June', 'July']" [series]="rivers"/>
    <jsy-bars heading="Rain by station" unit="mm" [bars]="rain"/>
    <jsy-shares heading="The disk" unit="GB" [parts]="disk"/>
  `,
})
export class Testing {
  private readonly confirm = inject(JsyConfirm);
  readonly proof = inject(JsyProof);
  private readonly notify = inject(JsyNotify);
  readonly connection = inject(JsyConnection);
  /** The next attempt is always eight seconds away until someone asks. */
  readonly asking = signal(false);
  readonly retry: JsyRetry = {
    running: this.asking,
    seconds: computed(() => (this.asking() ? null : 8)),
    failures: signal(1),
    now: async () => this.asking.set(true),
    stop: () => {},
  };

  readonly rivers = ["Tagus", "Douro", "Minho", "Sado", "Mondego"].map((name, index) => ({
    name,
    values: [index + 1, index === 1 ? null : 4, 2 * index],
  }));
  readonly rain = [
    { name: "Porto", value: 90 },
    { name: "Faro", value: null },
  ];
  readonly disk = [
    { name: "Films", value: 300 },
    { name: "Free", value: 100, rest: true },
  ];

  readonly busy = signal(false);
  readonly renaming = signal(false);
  /** A dialog that opens above the other one and stands before it in the page. */
  readonly proving = signal(false);
  readonly wind = signal(false);
  readonly said = signal("");
  readonly commands = computed(
    () =>
      [
        { id: "wind", label: "Show wind", kind: "check", checked: this.wind() },
        { id: "more", label: "More", children: [{ id: "print", label: "Print" }] },
        { id: "remove", label: "Remove", disabledReason: "In use" },
      ] as const,
  );
  readonly tabs = [
    { id: "log", label: "Log", count: 3 },
    { id: "notes", label: "Notes" },
    { id: "gone", label: "Gone", disabled: true },
  ];

  /** Answers when a trial says so. */
  readonly answers: { accept(): void; refuse(error: Error): void }[] = [];
  readonly light = setting({
    value: () => false,
    save: () =>
      new Promise<void>((accept, refuse) => {
        this.answers.push({ accept, refuse });
      }),
  });
  readonly boats = setting<number | null>({ value: () => 2, save: async () => {} });
  readonly pause = setting({ value: () => 5, save: async () => {} });

  readonly gate = signal("");
  readonly kept = signal(false);
  readonly appCode = signal("");
  readonly codeProblem = signal<"expired" | null>(null);
  readonly plan = describedForm([
    {
      kind: "choice",
      name: "way",
      label: "Way",
      options: [
        { id: "sail", label: "Under sail" },
        { id: "tow", label: "In tow" },
      ],
    },
    { kind: "number", name: "speed", label: "Speed", max: 30, when: { way: ["sail"] } },
    { kind: "search", name: "port", label: "Port", options: PLACES },
    { kind: "box", name: "night", label: "At night", hint: "With lights" },
    { kind: "file", name: "chart", label: "Chart", optional: true },
  ]);

  readonly draft = signal({
    name: "",
    season: "summer",
    kind: "tour",
    seats: 2 as number | null,
    start: null as string | null,
  });
  readonly visit = form(this.draft, (path) => {
    required(path.name);
    max(path.seats, 8);
    required(path.start);
  });
  readonly places = PLACES;
  readonly place = signal<string | null>(null);
  readonly harbour = signal<string | null>(null);
  readonly papers = signal<readonly File[]>([]);
  readonly cover = signal<readonly File[]>([]);
  readonly covers = signal<readonly JsyStoredFile[]>([{ id: "old", name: "old.png" }]);

  readonly stations = STATIONS;
  readonly state = signal<JsyDataState>("ready");
  readonly failed = signal(false);
  readonly page = signal(1);
  readonly size = signal(2);
  readonly sort = signal<JsySortState | null>(null);
  readonly open = signal<string | null>(null);
  readonly rows = computed(() => {
    const sort = this.sort();
    const rows = [...STATIONS];
    if (sort?.field === "name") rows.sort((a, b) => a.name.localeCompare(b.name));
    if (sort?.direction === "descending") rows.reverse();
    return rows.slice((this.page() - 1) * this.size(), this.page() * this.size());
  });
  readonly order = signal<JsySortState | null>(null);
  readonly sought = signal("");
  readonly readings = computed(() => {
    const rows = Array.from({ length: 3000 }, (_, index) => ({
      name: `Reading ${index + 1}`,
      depth: index % 7,
    }));
    return this.order()?.direction === "descending" ? rows.reverse() : rows;
  });
  readonly nameOfReading = ({ name }: { readonly name: string }) => name;
  readonly transfer = new JsyLogBuffer({ capacity: 500 });
  readonly files = [
    { id: "a", label: "Chart" },
    { id: "b", label: "Log book", detail: "12 pages" },
    { id: "c", label: "Survey", disabledReason: "In use" },
  ];
  readonly chosen = signal(JsySelection.none);
  readonly active = signal<string | null>(null);
  private attempts = 0;

  readonly find = async (query: string) => {
    await new Promise((done) => setTimeout(done, 30));
    return PLACES.filter((place) => place.label.startsWith(query));
  };

  readonly tags = signal<readonly string[]>([]);
  readonly words = signal({ text: "" });
  readonly saved = signal("");
  readonly full = signal(true);
  readonly report = formSession({
    draft: this.words,
    save: async ({ text }) => {
      if (this.full()) throw new Error("The server is full.");
      this.saved.set(text);
    },
  });
  readonly day = signal<string | null>(null);
  readonly period = signal<JsyPeriod | null>(null);
  readonly storm = (day: string) => (day === "2027-03-24" ? "Storm" : null);
  readonly known = async (query: string) => {
    await new Promise((done) => setTimeout(done, 30));
    return ["lock", "low tide", "storm"].filter((tag) => tag.startsWith(query));
  };
  readonly quay = signal(50);
  readonly picture = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
  readonly fleet = ["Skua", "Tern", "Gull"].map((title) => ({
    id: title,
    title,
    alt: `${title} at the quay`,
    src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
  }));
  readonly caught = signal(JsySelection.none);
  readonly boat = signal("");
  readonly at = signal("/desk/papers");
  readonly pages: readonly JsyAppEntry[] = [
    { href: "/desk", label: "Desk" },
    { href: "/desk/papers", label: "Papers", count: { number: 2, words: "2 wait" } },
    { href: "/crew", label: "Crew" },
  ];
  readonly side = signal<string | null>(null);
  readonly sides = [
    { value: "port", label: "Port" },
    { value: "starboard", label: "Starboard", disabledReason: "A boat lies there." },
    { value: "bow", label: "Bow", count: 2 },
  ];

  go(event: Event) {
    const link = (event.target as Element).closest("a");
    if (!link) return;
    event.preventDefault();
    this.at.set(link.getAttribute("href") ?? "");
  }

  command(id: string) {
    this.said.set(id);
    if (id === "wind") this.wind.update((on) => !on);
  }

  async ask() {
    const yes = await this.confirm.ask({
      title: "Delete the station?",
      message: "Nobody can read it afterwards.",
      consequences: ["The link stops working"],
      tone: "negative",
      phrase: "north",
      run: async () => {
        this.attempts += 1;
        if (this.attempts === 1) throw new Error("The harbour did not answer.");
      },
    });
    this.said.set(yes ? "deleted" : "kept");
  }

  tell() {
    this.notify.show({
      title: "Report deleted",
      message: "It is in the archive.",
      action: { label: "Undo", run: () => this.said.set("undone") },
    });
    this.notify.show({ title: "Not sent", tone: "error" });
  }

  readonly arriving = signal<"ready" | "loading" | "failed">("ready");
  readonly history = signal<readonly JsyActivityEntry[]>([
    {
      id: "h4",
      time: "2020-05-14T09:10:00Z",
      by: { name: "Ines Roy" },
      what: ["moved ", { label: "North basin", href: "/north" }],
      changes: [
        { label: "Port", before: "80", after: "443" },
        { label: "Password", secret: true },
      ],
    },
    {
      id: "h3",
      time: "2020-05-14T07:00:00Z",
      by: { program: "Copy" },
      what: "failed",
      problem: "Full.",
    },
    { id: "h2", time: "2020-05-13T23:59:00Z", by: null, what: "opened the lid" },
  ]);

  /** Lines of a program that copies. */
  log(count: number) {
    const from = this.transfer.snapshot().total + 1;
    this.transfer.append(
      Array.from({ length: count }, (_, index) => ({
        time: `T${from + index}`,
        source: "Copy",
        message: `Block ${from + index}`,
      })),
    );
  }
}
