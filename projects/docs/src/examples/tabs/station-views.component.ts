import { JsyButton, JsyTabs } from "@24vlh/jsy-angular";
import { Component, DestroyRef, inject, signal } from "@angular/core";
import { StationViewsService } from "./station-views.service";

@Component({
  selector: "station-views",
  imports: [JsyButton, JsyTabs],
  providers: [StationViewsService],
  templateUrl: "./station-views.component.html",
})
export class StationViews {
  private readonly store = inject(StationViewsService);
  readonly items = this.store.items;
  readonly active = signal("overview");
  readonly vertical = signal(false);
  readonly manual = signal(false);
  readonly locked = signal(false);
  readonly feedback = signal("");
  readonly activity = signal("");
  private revision = 0;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.timers) clearTimeout(timer);
    });
  }

  select(id: string) {
    if (this.locked() && this.items().some((item) => item.id === this.active())) {
      this.feedback.set("Selection kept. Turn off Keep current tab to switch.");
      return;
    }
    this.feedback.set("");
    this.active.set(id);
    const requested = ++this.revision;
    if (id !== "activity") return;
    this.activity.set("Loading readings…");
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (requested === this.revision && this.active() === id) {
        this.activity.set("Three readings arrived between 10:00 and 10:30.");
      }
    }, 2400);
    this.timers.add(timer);
  }

  close() {
    this.revision++;
    this.store.closeActivity();
    // The tab list requests the next eligible view.
  }

  reset() {
    this.revision++;
    this.store.reset();
    this.active.set("overview");
    this.feedback.set("");
    this.vertical.set(false);
    this.manual.set(false);
    this.locked.set(false);
  }
}
