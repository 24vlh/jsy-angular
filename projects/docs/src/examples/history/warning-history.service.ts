import type { JsyLoadMoreState } from "@24vlh/jsy-angular/find";
import type { JsyActivityEntry } from "@24vlh/jsy-angular/operations";
import { Injectable, signal } from "@angular/core";

const PEOPLE = ["Mara Oduya", "Tomas Lind", "Ines Roy"];
const PLACES = ["North basin", "Outer pier", "South quay", "West lock"];
const HOUR = 3_600_000;

/** Stands in for the history on your server. */
@Injectable()
export class WarningChanges {
  private readonly start = Date.now();
  private readonly all: readonly JsyActivityEntry[] = Array.from({ length: 48 }, (_, index) => {
    const level = 180 + ((index * 7) % 40);
    return {
      id: `s${index}`,
      time: this.start - (index * 5 + 1) * HOUR,
      by: { name: PEOPLE[index % PEOPLE.length] },
      what: `moved the warning of ${PLACES[index % PLACES.length]}`,
      changes: [{ label: "High water", before: `${level} cm`, after: `${level + 5} cm` }],
    };
  });
  readonly entries = signal(this.all.slice(0, 12));
  readonly more = signal(true);
  readonly state = signal<JsyLoadMoreState>("ready");
  readonly offline = signal(false);
  private asked = 12;

  async load() {
    if (this.state() === "loading") return;
    this.state.set("loading");
    await new Promise((done) => setTimeout(done, 600));
    if (this.offline()) return this.state.set("failed");
    const next = this.all.slice(this.asked, this.asked + 12);
    this.asked += next.length;
    this.entries.update((entries) => [...entries, ...next]);
    this.more.set(this.asked < this.all.length);
    this.state.set("ready");
  }

  /** Somebody else changes something meanwhile. */
  change() {
    this.entries.update((entries) => [
      {
        id: `n${entries.length}-${Date.now()}`,
        time: Date.now(),
        by: { name: "Ines Roy" },
        what: "closed West lock for boats",
        changes: [{ label: "Lock", before: "Open", after: "Closed" }],
      },
      ...entries,
    ]);
  }
}
