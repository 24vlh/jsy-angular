import type { JsyLoadMoreState } from "@24vlh/jsy-angular/find";
import { Injectable, signal } from "@angular/core";

const DAYS = [
  ["Saturday, 16 May", "Late reading from Outer pier", "Morning report sent"],
  ["Friday, 15 May", "Spring tide", "Lock closed for one hour"],
  ["Thursday, 14 May", "New curve for South quay", "Three boats at the lock"],
  ["Wednesday, 13 May", "Gauge cleaned at North basin", "Fog until noon"],
  ["Tuesday, 12 May", "Rope removed from the gate", "Evening report sent"],
  ["Monday, 11 May", "First warm day", "Six stations report"],
].map(([name, first, second]) => ({
  name,
  events: [
    { time: "14:30", title: first },
    { time: "07:40", title: second },
  ],
}));

/** Stands in for a list on your server. */
@Injectable()
export class HarbourDays {
  readonly total = DAYS.length;
  readonly days = signal(DAYS.slice(0, 2));
  readonly state = signal<JsyLoadMoreState>("ready");
  readonly automatic = signal(false);
  readonly offline = signal(false);

  async load() {
    if (this.state() === "loading") return;
    this.state.set("loading");
    await new Promise((done) => setTimeout(done, 600));
    if (this.offline()) return this.state.set("failed");
    // Both change together, so the new days and the button always fit.
    this.days.update((days) => DAYS.slice(0, days.length + 2));
    this.state.set("ready");
  }
}
