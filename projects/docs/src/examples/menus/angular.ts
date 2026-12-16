import { JsyButton, type JsyCommand, JsyCommandMenu } from "@24vlh/jsy-angular";
import { Component, computed, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "station-commands",
  imports: [JsyButton, JsyCommandMenu],
  templateUrl: "./angular.html",
})
export class StationCommands {
  readonly stations = [
    { id: "north", label: "North basin", status: "Online" },
    { id: "east", label: "East channel", status: "Delayed" },
    { id: "pier", label: "Outer pier", status: "Online" },
  ];
  readonly selected = signal(new Set<string>());
  readonly simulate = signal(false);
  private readonly refreshing = signal(false);
  private timer?: ReturnType<typeof setTimeout>;
  readonly commands = computed<readonly JsyCommand[]>(() => [
    {
      id: "latest",
      label: "Add latest station",
      disabledReason: this.refreshing() ? "Readings are updating." : undefined,
    },
    {
      id: "status",
      label: "Add by status",
      children: [
        { id: "Online", label: "Online" },
        { id: "Delayed", label: "Delayed" },
      ],
    },
    {
      id: "clear",
      label: "Clear selection",
      disabledReason: this.selected().size ? undefined : "No stations selected.",
    },
  ]);

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  opened(open: boolean) {
    clearTimeout(this.timer);
    this.refreshing.set(false);
    if (open && this.simulate()) this.timer = setTimeout(() => this.refreshing.set(true), 1800);
  }

  toggle(id: string) {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selected.set(next);
  }

  apply(command: string) {
    const next = new Set(this.selected());
    if (command === "clear") next.clear();
    for (const station of this.stations) {
      if (
        command === "all" ||
        station.status === command ||
        (command === "latest" && station.id === "north")
      )
        next.add(station.id);
    }
    this.selected.set(next);
  }
}
