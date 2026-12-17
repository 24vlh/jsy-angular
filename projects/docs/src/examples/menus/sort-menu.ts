import { JsyCommandMenu } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "sort-menu",
  imports: [JsyCommandMenu],
  template: `
    <div class="jsy-cluster">
      <jsy-command-menu menuId="folder-sort" label="Sort by" backLabel="Back"
        [commands]="choices" (commandRequested)="sort.set($event)" />
      <output>Sorted by {{sort()}}</output>
    </div>
  `,
})
export class SortMenu {
  readonly sort = signal("Name");
  readonly choices = [
    { id: "Name", label: "Name" },
    { id: "Date", label: "Date" },
    { id: "Size", label: "Size", disabledReason: "Sizes are still loading." },
  ];
}
