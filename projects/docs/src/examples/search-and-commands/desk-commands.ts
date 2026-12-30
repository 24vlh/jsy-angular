import {
  JsyCommandDialog,
  JsyOpenCommands,
  type JsySuggestion,
  pageCommands,
} from "@24vlh/jsy-angular/find";
import { Component, signal } from "@angular/core";

@Component({
  selector: "desk-commands",
  imports: [JsyCommandDialog, JsyOpenCommands],
  template: `
    <div class="jsy-stack">
      <button type="button" jsyOpenCommands>Go to a page or do something</button>
      <jsy-command-dialog shortcut="Alt+K" [options]="pages"/>
      <p role="status">{{ done() }}</p>
    </div>
  `,
})
export class DeskCommands {
  readonly unit = signal("metres");
  readonly done = signal("Nothing done yet.");
  /** Belongs to the whole application. */
  readonly pages: readonly JsySuggestion[] = [
    { id: "filters", label: "Filters", href: "/filters", words: "narrow facets" },
    { id: "header", label: "Site header", href: "/site-header", words: "menu navigation" },
  ];

  constructor() {
    // Belongs to this page and goes away with it.
    pageCommands(() => [
      { id: "report", label: "Start a report", run: () => this.done.set("Report started.") },
      {
        id: "unit",
        label: this.unit() === "metres" ? "Show feet" : "Show metres",
        words: "height unit",
        run: () => this.change(),
      },
    ]);
  }

  private change() {
    this.unit.update((unit) => (unit === "metres" ? "feet" : "metres"));
    this.done.set(`Heights are in ${this.unit()}.`);
  }
}
