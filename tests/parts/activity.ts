import type { JsyLoadMoreState } from "@24vlh/jsy-angular/find";
import { JsyActivity, type JsyActivityEntry } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

// 22:10 in Helsinki and 21:10 in Berlin, so the day changes between two of the entries.
const NEWEST = Date.UTC(2026, 11, 29, 22, 10);
const PEOPLE = ["Ines Roy", "Tomas Lind", "Mara Oduya"];

const entry = (number: number): JsyActivityEntry => {
  const time = NEWEST - number * 20 * 60_000;
  const by = { name: PEOPLE[number % 3] };
  const base = { id: `e${number}`, time };
  if (number === 0)
    return {
      ...base,
      by,
      what: ["changed the settings of ", { label: "North basin", href: "/far" }, ", then left"],
      changes: [
        { label: "Interval", before: "10 minutes", after: "5 minutes" },
        { label: "Contact", after: "Harbour office" },
      ],
    };
  if (number === 1)
    return {
      ...base,
      by,
      what: "renewed the access of the gateway",
      // The application sends the values by mistake. Nobody may find them in the page.
      changes: [
        { label: "Password", secret: true, before: "winter-7", after: "summer-9" } as never,
      ],
    };
  if (number === 2)
    return {
      ...base,
      by: { program: "Night copy" },
      what: "could not finish",
      problem: "The disk of the gateway is full.",
      changes: [{ label: "Copied", value: "412 of 900 files" }],
    };
  if (number === 3)
    return {
      ...base,
      by: null,
      what: "opened the lid",
      changes: [{ label: "Key", before: "Old" }],
    };
  if (number === 4)
    return {
      ...base,
      by,
      what: "moved three values",
      changes: [
        { label: "Low", before: "1", after: "2" },
        { label: "High", before: "8", after: "9" },
        { label: "Note", before: "", after: "Dry" },
      ],
    };
  return { ...base, by, what: `wrote line ${number}` };
};

/** Five hundred entries that come in parts, and a new one while somebody reads. */
@Component({
  selector: "parts-activity",
  imports: [JsyActivity],
  template: `
    <h1>History</h1>
    <p>
      <button type="button" id="new" (click)="add()">A new one</button>
      <button type="button" id="fail" (click)="fails.set(!fails())">The next part fails</button>
      <button type="button" id="zone" (click)="zone.set('Europe/Berlin')">Time of Berlin</button>
      <button type="button" id="none" (click)="none.set(!none())">Nothing</button>
    </p>
    <jsy-activity [entries]="shown()" timeZone="{{ zone() }}" [more]="count() < 500 && !none()" [state]="state()"
      headingLevel="2" (earlierRequested)="load()"/>
    <button type="button" id="after">After</button>
  `,
})
export class Activities {
  readonly zone = signal("Europe/Helsinki");
  readonly count = signal(25);
  readonly state = signal<JsyLoadMoreState>("ready");
  readonly fails = signal(false);
  readonly none = signal(false);
  private readonly fresh = signal<readonly JsyActivityEntry[]>([]);
  readonly shown = computed(() =>
    this.none()
      ? []
      : [...this.fresh(), ...Array.from({ length: this.count() }, (_, n) => entry(n))],
  );

  add() {
    this.fresh.update((fresh) => [
      {
        id: `n${fresh.length}`,
        time: NEWEST + (fresh.length + 1) * 60_000,
        by: { name: "Ines Roy" },
        what: `came back ${fresh.length + 1}`,
      },
      ...fresh,
    ]);
  }

  load() {
    this.state.set("loading");
    setTimeout(() => {
      if (this.fails()) {
        this.fails.set(false);
        this.state.set("failed");
        return;
      }
      this.count.update((count) => Math.min(500, count + 95));
      this.state.set("ready");
    }, 150);
  }
}
