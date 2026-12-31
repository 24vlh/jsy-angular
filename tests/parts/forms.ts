import { JsyButton } from "@24vlh/jsy-angular";
import {
  formSession,
  JsyConflict,
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  JsyFieldGroup,
  JsyFileChooser,
  JsyFormProblems,
  JsyMultiSelect,
  JsyQuantity,
  JsySaveStatus,
  type JsySearchOption,
  JsySearchSelect,
  type JsyStoredFile,
} from "@24vlh/jsy-angular/forms";
import { JsonPipe } from "@angular/common";
import { Component, signal } from "@angular/core";
import { FormControl, FormsModule, ReactiveFormsModule } from "@angular/forms";
import { FormField, form, max, maxLength, min, required } from "@angular/forms/signals";
import { read } from "./read";

interface Visit {
  readonly name: string;
  readonly seats: number | null;
  readonly language: string | null;
  readonly start: string | null;
  readonly kind: string;
}

const PLACES: readonly JsySearchOption[] = ["Bergen", "Brest", "Bristol", "Malmö"].map((label) => ({
  id: label.slice(0, 5).toLowerCase(),
  label,
}));

@Component({
  selector: "parts-forms",
  imports: [
    FormField,
    FormsModule,
    JsonPipe,
    JsyButton,
    JsyDateTime,
    JsyField,
    JsyFieldControl,
    JsyFieldGroup,
    JsyFileChooser,
    JsyFormProblems,
    JsyMultiSelect,
    JsyQuantity,
    JsySaveStatus,
    JsySearchSelect,
    ReactiveFormsModule,
  ],
  template: `
    <h1>Forms</h1>
    <jsy-form-problems #problems [problems]="shown() ? visit().errorSummary() : []"/>
    <form class="jsy-stack" (submit)="submit($event)">
      <jsy-field label="Name" hint="As on the door" [limit]="12">
        <input class="jsy-text-input" id="name" jsyFieldControl [formField]="visit.name">
      </jsy-field>
      <jsy-quantity label="Seats" [formField]="visit.seats"/>
      <jsy-search-select label="Language" [options]="languages" [formField]="visit.language"/>
      <jsy-date-time label="Start" timeZone="Europe/Helsinki" [formField]="visit.start"/>
      <fieldset jsyFieldGroup label="Kind" [field]="visit.kind">
        <label class="jsy-choice"><input type="radio" value="tour" [formField]="visit.kind"> Tour</label>
        <label class="jsy-choice"><input type="radio" value="talk" [formField]="visit.kind"> Talk</label>
      </fieldset>
      <button jsyButton type="submit" id="submit">Save</button>
      <button jsyButton type="button" id="fill" (click)="fill()">Fill in</button>
      <button jsyButton type="button" id="reset" (click)="visit().reset()">Reset the marks</button>
      <jsy-save-status [session]="session"/>
      <select id="answer" aria-label="Answer of the server" #answer (change)="answer$.set(answer.value)">
        <option>yes</option><option>no</option><option>conflict</option>
      </select>
    </form>
    <pre id="draft">{{ draft() | json }}</pre>
    <pre id="stored">{{ stored() | json }}</pre>
    <hr>
    <jsy-search-select label="Place" [source]="find" [(value)]="place"/>
    <span id="place">{{ place() }}</span>
    <jsy-file-chooser label="Papers" multiple accept=".pdf,.txt" [maxFiles]="2" [maxSize]="1000"
      [(value)]="papers"/>
    <span id="papers">{{ papers().length }}</span>
    <form id="contract">
      <jsy-file-chooser label="Contract" name="contract" multiple [stored]="contracts()"
        (removeRequested)="asked.set($event.id)"/>
    </form>
    <span id="asked">{{ asked() }}</span>
    <button type="button" id="agree" (click)="agree()">Agree to the removal</button>
    <hr>
    <jsy-quantity label="Copies" [formControl]="copies"/>
    <button type="button" id="copies-four" (click)="copies.setValue(4)">Four copies</button>
    <button type="button" id="copies-off" (click)="copies.disable()">No copies</button>
    <span id="copies">{{ copies.value }} {{ copies.touched }}</span>
    <jsy-quantity label="Plain" name="plain" [(ngModel)]="plain"/>
    <span id="plain">{{ plain }}</span>
    <hr>
    <jsy-search-select label="Parcel" [options]="parcels" [(value)]="parcel"/>
    <span id="parcel">{{ parcel() }}</span>
    <jsy-multi-select label="Harbours" placeholder="All harbours" maxLength="3" [options]="harbours"
      [(value)]="chosen"/>
    <span id="harbours">{{ chosen().join(" ") }}</span>
    <hr>
    <jsy-search-select label="Quay" [options]="quays()" [(value)]="quay"/>
    <span id="quay">{{ quay() }}</span>
    <button type="button" id="quays-arrive" (click)="berths(300)">The quays arrive</button>
    <button type="button" id="quays-more" (click)="berths(300, ['Quay Alma', 'Quay Boreas'])">Two come first</button>
    <button type="button" id="quays-few" (click)="berths(3)">Three stay</button>
    <button type="button" id="quays-go" (click)="berths(0)">They all go</button>
  `,
})
export class Forms {
  readonly languages = [
    { id: "ro", label: "Romanian" },
    { id: "ru", label: "Russian" },
    { id: "no", label: "Norwegian", disabled: true },
    { id: "pt", label: "Portuguese" },
  ];
  readonly draft = signal<Visit>({
    name: "",
    seats: 2,
    language: null,
    start: null,
    kind: "tour",
  });
  readonly visit = form(this.draft, (path) => {
    required(path.name);
    maxLength(path.name, 12);
    min(path.seats, 1);
    max(path.seats, 8);
    required(path.start);
  });
  readonly answer$ = signal("yes");
  readonly stored = signal<Visit | null>(null);
  readonly session = formSession({
    draft: this.draft,
    keepAs: "parts-visit",
    save: async (value, { overwrite }) => {
      await new Promise((done) => setTimeout(done, 200));
      if (this.answer$() === "no") throw new Error("The server is full.");
      if (this.answer$() === "conflict" && !overwrite)
        throw new JsyConflict<Visit>({ ...value, name: "Other" });
      this.stored.set(value);
    },
  });
  readonly shown = signal(false);
  readonly place = signal<string | null>(null);
  readonly papers = signal<readonly File[]>([]);
  readonly contracts = signal<readonly JsyStoredFile[]>([
    { id: "lease", name: "Lease.pdf", size: 1000 },
    { id: "annex", name: "Annex.pdf", size: 1000 },
    { id: "plan", name: "Plan.pdf", size: 1000 },
  ]);
  readonly asked = signal("");
  readonly copies = new FormControl<number | null>(1);
  plain: number | null = 1;
  /** Long enough to show that a list is drawn in parts. */
  readonly parcels = Array.from({ length: 5000 }, (_, index) => ({
    id: `p${index + 1}`,
    get label() {
      return read(`Parcel ${index + 1}`);
    },
  }));
  readonly parcel = signal<string | null>("p2500");
  readonly harbours = [
    { id: "bergen", label: "Bergen", group: "North" },
    { id: "oslo", label: "Oslo", group: "North" },
    { id: "brest", label: "Brest", group: "West" },
    { id: "vigo", label: "Vigo", group: "West", detail: "Galicia" },
  ];
  readonly chosen = signal<readonly string[]>(["oslo"]);
  /** A list that arrives late and changes while it is open. */
  readonly quays = signal<readonly JsySearchOption[]>([]);
  readonly quay = signal<string | null>("quay-2");

  readonly find = async (query: string, signal: AbortSignal) => {
    await new Promise((done) => setTimeout(done, query === "b" ? 900 : 60));
    if (signal.aborted) throw signal.reason;
    if (query === "x") throw new Error("Down");
    return PLACES.filter((place) => place.label.toLowerCase().includes(query.toLowerCase()));
  };

  berths(count: number, first: readonly string[] = []) {
    const names = Array.from({ length: count }, (_, index) => `Quay ${index + 1}`);
    this.quays.set(
      [...first, ...names].map((label) => ({
        id: label.toLowerCase().replaceAll(" ", "-"),
        label,
      })),
    );
  }

  agree() {
    this.contracts.update((files) => files.filter(({ id }) => id !== this.asked()));
  }

  submit(event: Event) {
    event.preventDefault();
    this.shown.set(true);
    if (this.visit().valid()) void this.session.save();
  }

  fill() {
    this.draft.set({
      name: "Ana",
      seats: 3,
      language: "pt",
      start: "2027-03-01T09:30",
      kind: "talk",
    });
  }
}
