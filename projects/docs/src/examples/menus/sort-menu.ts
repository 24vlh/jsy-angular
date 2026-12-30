import { type JsyCommand, JsyMenuButton } from "@24vlh/jsy-angular";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "sort-menu",
  imports: [JsyMenuButton],
  template: `
    <div class="jsy-cluster">
      <jsy-menu-button label="Sort by" [commands]="choices()" (commandRequested)="sort.set($event)"/>
      <output>Sorted by {{sort()}}</output>
    </div>
  `,
})
export class SortMenu {
  readonly sort = signal("Name");
  readonly choices = computed<readonly JsyCommand[]>(() => [
    { id: "Name", label: "Name", kind: "radio", checked: this.sort() === "Name" },
    { id: "Date", label: "Date", kind: "radio", checked: this.sort() === "Date" },
    { id: "Size", label: "Size", kind: "radio", disabledReason: "Sizes are still loading." },
  ]);
}
